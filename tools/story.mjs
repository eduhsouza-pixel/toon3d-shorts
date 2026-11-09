#!/usr/bin/env node
// One command line for the whole pipeline. Run it with no arguments to see the commands.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const KIT = path.join(ROOT, "kit");
const TEMPLATE = path.join(ROOT, "template");
const STORIES = path.join(ROOT, "stories");

const HELP = `Uso: node tools/story.mjs <comando> [história] [opções]

  doctor                       confere Node, HyperFrames, ffmpeg, Python e chave do TTS
  new <história> [--title T] [--lang pt|en]
                               cria stories/<história> a partir do modelo
  build <história>             gera index.html, composições, config.js e CREDITS.md
  check <história>             build + validação do HyperFrames
  preview <história>           build + Studio no navegador
  snapshot <história> [...]    build + quadros (ex.: --no-end --at 0.1,3,6)
  render <história> [--draft] [--software] [-- opções do hyperframes]
                               build + stories/<história>/renders/<história>.mp4
  voice <história> --approved [--style S] [--voice V]
                               gera assets/audio/narration-raw.wav (pode ter custo)
  fit <história> [--tempo 1.07] [--keep 0.16] [--min 0.22] [--last 0.42] [--last-at S]
                               encurta pausas, acelera e masteriza em narration.wav
  words <história> [--model small]
                               grava e lista os tempos de cada palavra
  kit-sync <história|--all>    atualiza a cópia do kit dentro da história
  pack [--full]                gera dist/contexto-ia.md para IA de chat sem terminal
  test                         cria uma história descartável e valida tudo
`;

function die(message) {
  console.error(`Erro: ${message}`);
  process.exit(1);
}
const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
const writeJson = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n", "utf8");
const round3 = (x) => Math.round(x * 1000) / 1000;
const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function parseFlags(args) {
  const flags = {}, positional = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--") { flags._rest = args.slice(i + 1); break; }
    if (a.startsWith("--")) {
      const next = args[i + 1];
      if (next === undefined || next.startsWith("--")) flags[a.slice(2)] = true;
      else { flags[a.slice(2)] = next; i++; }
    } else positional.push(a);
  }
  return { flags, positional };
}

function storyDir(slug) {
  if (!slug) die("informe o nome da história. Histórias existentes: " + listStories().join(", "));
  const dir = path.join(STORIES, slug);
  if (!fs.existsSync(path.join(dir, "story.json"))) die(`não existe ${path.relative(ROOT, dir)}/story.json`);
  return dir;
}
function listStories() {
  if (!fs.existsSync(STORIES)) return [];
  return fs.readdirSync(STORIES).filter((n) => fs.existsSync(path.join(STORIES, n, "story.json")));
}

// ---- external programs -------------------------------------------------------
// Runs from the repository root with the story as an argument: the CLI leaves a helper
// process alive for a few minutes, and on Windows its working folder could not be deleted.
function hyperframes(command, dir, args = []) {
  const pkgDir = path.join(ROOT, "node_modules", "hyperframes");
  const pkgFile = path.join(pkgDir, "package.json");
  if (!fs.existsSync(pkgFile)) die("HyperFrames não está instalado. Rode npm install na raiz do repositório.");
  const pkg = readJson(pkgFile);
  const bin = typeof pkg.bin === "string" ? pkg.bin : pkg.bin.hyperframes;
  const r = spawnSync(process.execPath, [path.join(pkgDir, bin), command, dir, ...args], { cwd: ROOT, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
function has(cmd, args = ["-version"]) {
  const r = spawnSync(cmd, args, { encoding: "utf8" });
  return r.status === 0;
}
function findPython() {
  const candidates = [
    process.env.TOON3D_PYTHON,
    path.join(ROOT, ".venv", "Scripts", "python.exe"),
    path.join(ROOT, ".venv", "bin", "python"),
    "python3",
    "python",
  ].filter(Boolean);
  for (const c of candidates) {
    const r = spawnSync(c, ["-c", "import sys;print(sys.version_info[0])"], { encoding: "utf8" });
    if (r.status === 0 && r.stdout.trim() === "3") return c;
  }
  return null;
}
function python(args) {
  const py = findPython();
  if (!py) die("Python 3 não encontrado. Crie .venv na raiz ou defina TOON3D_PYTHON.");
  const r = spawnSync(py, ["-I", ...args], { cwd: ROOT, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
function ffmpeg(args) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });
  if (r.status !== 0) die("o ffmpeg falhou.");
}
function probeDuration(file) {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nk=1:nw=1", file], { encoding: "utf8" });
  if (r.status !== 0) die(`não consegui medir ${file}`);
  return parseFloat(r.stdout);
}

// ---- the kit copy inside each story ------------------------------------------
const KIT_DIRS = [["world", "assets/world"], ["vendor", "assets/vendor"], ["fonts", "assets/fonts"], ["audio/sfx", "assets/audio/sfx"]];
function walk(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p, base) : [path.relative(base, p)];
  });
}
function syncKit(dir) {
  let changed = 0;
  for (const [from, to] of KIT_DIRS) {
    const src = path.join(KIT, from);
    for (const rel of walk(src)) {
      const a = path.join(src, rel), b = path.join(dir, to, rel);
      if (fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b))) continue;
      fs.mkdirSync(path.dirname(b), { recursive: true });
      fs.copyFileSync(a, b);
      changed++;
    }
  }
  return changed;
}

// ---- generated files ---------------------------------------------------------
function renderIndex(s) {
  const audio = (s.audio || []).map((a) => {
    const media = a.mediaStart != null ? ` data-media-start="${a.mediaStart}"` : "";
    const fade = a.fadeOut ? ` data-fade-out="${a.fadeOut}"` : "";
    return `      <audio id="${a.id}" class="clip" src="${a.src}" data-start="${a.start}" data-duration="${a.duration}"${media} data-track-index="${a.track ?? 12}" data-volume="${a.volume ?? 1}"${fade}></audio>`;
  }).join("\n");
  const d = s.duration, bg = s.background || "#1b1a22", W = s.width || 1080, H = s.height || 1920;
  return `<!doctype html>
<!-- Gerado por tools/story.mjs a partir de story.json. Edite story.json. -->
<html lang="${s.language || "pt"}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <script type="importmap">
      {
        "imports": {
          "three": "./assets/vendor/three/three.module.min.js",
          "three/addons/": "./assets/vendor/three/addons/"
        }
      }
    </script>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: ${bg}; }
      #root { position: relative; width: 100%; height: 100%; overflow: hidden; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${d}" data-width="${W}" data-height="${H}" data-fps="30">
      <div id="world" class="clip" data-composition-id="world" data-composition-src="compositions/world.html" data-start="0" data-duration="${d}" data-track-index="1" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="z-index:1"></div>
      <div id="captions" class="clip" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="${d}" data-track-index="2" data-track-kind="captions" data-width="${W}" data-height="${H}" style="z-index:2"></div>

${audio}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
}

function renderWorld(s) {
  const d = s.duration, bg = s.background || "#1b1a22", W = s.width || 1080, H = s.height || 1920;
  return `<!-- Gerado por tools/story.mjs. A história fica em assets/world/film.js. -->
<template>
  <style>
    @font-face { font-family: "CaveatLocal"; src: url("assets/fonts/caveat-600.woff2") format("woff2"); font-weight: 600; }
    @font-face { font-family: "PlayfairLocal"; src: url("assets/fonts/playfair-800.woff2") format("woff2"); font-weight: 800; }
    @font-face { font-family: "OswaldLocal"; src: url("assets/fonts/oswald-600.woff2") format("woff2"); font-weight: 600; }
    #root { position: absolute; inset: 0; background: ${bg}; }
    #world-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  </style>
  <div id="root" data-composition-id="world" data-width="${W}" data-height="${H}" data-duration="${d}">
    <canvas id="world-canvas" width="${W}" height="${H}"></canvas>
  </div>
  <script>
    window.__timelines = window.__timelines || {};
    window.__timelines["world"] = gsap.timeline({ paused: true }).to({}, { duration: ${d} }, 0);
    window.__hf = window.__hf || {};
    window.__hf.buildReady = window.__hf.buildReady || {};
    window.__hf.buildReady["world"] = import("./assets/world/film.js").then((m) => m.ready);
  </script>
</template>
`;
}

// A caption group is [firstWord, lastWord, "text"] from the measured words,
// or { start, end, text } when the story has no narration yet.
function captionTimes(s, dir) {
  const c = s.captions || {};
  const groups = c.groups || [];
  const usesWords = groups.some(Array.isArray);
  let words = [];
  if (usesWords) {
    const file = path.join(dir, c.words || "assets/audio/narration-words.json");
    if (!fs.existsSync(file)) die(`as legendas usam palavras, mas falta ${path.relative(ROOT, file)}. Rode o comando words.`);
    words = readJson(file).words;
  }
  const startOf = (g) => (Array.isArray(g) ? words[g[0]].start - 0.03 : g.start);
  return groups.map((g, i) => {
    if (!Array.isArray(g)) return { start: g.start, end: g.end, text: g.text };
    const [a, b, text] = g;
    if (a > b || !words[a] || !words[b]) die(`legenda "${text}": as palavras ${a} a ${b} não existem (há ${words.length}).`);
    const start = round3(Math.max(0.08, words[a].start - 0.03));
    const next = i + 1 < groups.length ? startOf(groups[i + 1]) : words[b].end + 0.25;
    return { start, end: round3(Math.min(next, words[b].end + 0.25)), text };
  });
}

function renderCaptions(s, dir) {
  const c = s.captions || {};
  const d = s.duration, W = s.width || 1080, H = s.height || 1920;
  const times = captionTimes(s, dir);
  const items = times.map((g, i) => `    <div id="cap-${i}" class="cap clip" data-start="${g.start}" data-duration="${round3(g.end - g.start)}" data-track-index="${(i % 2) + 1}"><span id="cap-${i}-t">${escapeHtml(g.text)}</span></div>`);
  const tweens = times.map((g, i) => `    tl.fromTo("#cap-${i}-t", { scale: 0.84, y: 10 }, { scale: 1, y: 0, duration: 0.11, ease: "back.out(2.4)" }, ${g.start});`);
  return `<!-- Gerado por tools/story.mjs. As legendas ficam em story.json. -->
<template>
  <style>
    #root { position: absolute; inset: 0; pointer-events: none; }
    .cap { position: absolute; left: 0; right: 0; top: ${c.top ?? (W > H ? 905 : 1300)}px; text-align: center; }
    .cap span {
      display: inline-block;
      font-family: "${c.font || "Nunito"}", sans-serif;
      font-weight: 900;
      font-size: ${c.fontSize ?? (W > H ? 60 : 66)}px;
      line-height: 1.1;
      letter-spacing: 0.005em;
      color: #ffffff;
      -webkit-text-stroke: ${c.stroke ?? (W > H ? 11 : 13)}px #0c0a0a;
      paint-order: stroke fill;
    }
  </style>
  <div id="root" data-composition-id="captions" data-width="${W}" data-height="${H}" data-duration="${d}">
${items.join("\n")}
  </div>
  <script>
    window.__timelines = window.__timelines || {};
    const tl = gsap.timeline({ paused: true });
${tweens.join("\n")}
    tl.to({}, { duration: 0.001 }, ${round3(d - 0.01)});
    window.__timelines["captions"] = tl;
  </script>
</template>
`;
}

function renderCredits(s) {
  const table = readJson(path.join(KIT, "audio", "sfx", "licenses.json"));
  const used = [...new Set((s.audio || []).map((a) => path.basename(a.src)))];
  const lines = used.filter((f) => table[f] && table[f].credit).map((f) => `- ${table[f].credit} Fonte: ${table[f].source}`);
  return `# Créditos de ${s.title}

Gerado por tools/story.mjs a partir dos sons usados em story.json.

${lines.length ? "Estes sons são CC BY: credite-os onde o vídeo for publicado, por exemplo na descrição.\n\n" + lines.join("\n") : "Nenhum som desta história exige crédito."}
`;
}

function validate(s, dir) {
  if (!(s.duration > 0)) die("story.json precisa de duration em segundos.");
  const seen = new Set();
  for (const a of s.audio || []) {
    if (!a.id || !a.src) die("cada item de audio precisa de id e src.");
    if (seen.has(a.id)) die(`id de áudio repetido: ${a.id}`);
    seen.add(a.id);
    if (!fs.existsSync(path.join(dir, a.src))) die(`áudio não encontrado: ${a.src}`);
    if (!(a.duration > 0)) die(`áudio ${a.id}: duration precisa ser maior que zero.`);
    if (a.start + a.duration > s.duration + 0.001) die(`áudio ${a.id} termina depois do fim do filme.`);
  }
}

function build(slug) {
  const dir = storyDir(slug);
  const s = readJson(path.join(dir, "story.json"));
  validate(s, dir);
  fs.mkdirSync(path.join(dir, "compositions"), { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), renderIndex(s), "utf8");
  fs.writeFileSync(path.join(dir, "compositions", "world.html"), renderWorld(s), "utf8");
  fs.writeFileSync(path.join(dir, "compositions", "captions.html"), renderCaptions(s, dir), "utf8");
  fs.writeFileSync(path.join(dir, "assets", "world", "config.js"),
    `// Gerado por tools/story.mjs a partir de story.json.\nexport const DURATION = ${s.duration};\nexport const WIDTH = ${s.width || 1080};\nexport const HEIGHT = ${s.height || 1920};\nexport const TITLE = ${JSON.stringify(s.title)};\n`, "utf8");
  fs.writeFileSync(path.join(dir, "CREDITS.md"), renderCredits(s), "utf8");
  return dir;
}

// ---- commands ----------------------------------------------------------------
function createStory(slug, flags = {}) {
  const dir = path.join(STORIES, slug);
  fs.cpSync(TEMPLATE, dir, { recursive: true });
  syncKit(dir);
  const file = path.join(dir, "story.json");
  const s = readJson(file);
  s.id = slug;
  s.title = typeof flags.title === "string" ? flags.title : slug;
  if (typeof flags.lang === "string") s.language = flags.lang;
  writeJson(file, s);
  writeJson(path.join(dir, "meta.json"), { id: slug, name: slug, createdAt: new Date().toISOString() });
  build(slug);
}
function cmdNew(slug, flags) {
  if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) die("use um nome em minúsculas, com números e hífens.");
  if (fs.existsSync(path.join(STORIES, slug))) die(`stories/${slug} já existe.`);
  createStory(slug, flags);
  console.log(`Criada: stories/${slug}\nEdite narration.txt, story.json e assets/world/film.js.`);
}

function cmdDoctor() {
  const ok = (cond, label, hint) => console.log(`${cond ? "ok  " : "FALTA"} ${label}${!cond && hint ? ` -> ${hint}` : ""}`);
  const major = parseInt(process.versions.node, 10);
  ok(major >= 22, `Node ${process.versions.node}`, "instale Node 22 ou mais novo");
  ok(fs.existsSync(path.join(ROOT, "node_modules", "hyperframes", "package.json")), "HyperFrames", "npm install");
  ok(has("ffmpeg"), "ffmpeg", "instale o ffmpeg e coloque no PATH");
  ok(has("ffprobe"), "ffprobe", "vem com o ffmpeg");
  const py = findPython();
  ok(!!py, "Python 3 (só para voz e tempos de palavra)", "crie .venv ou defina TOON3D_PYTHON");
  if (py) {
    const r = spawnSync(py, ["-I", "-c", "import faster_whisper"], { encoding: "utf8" });
    ok(r.status === 0, "faster-whisper (só para tempos de palavra)", "pip install -r requirements.txt");
  }
  const envFile = path.join(ROOT, ".env");
  const text = fs.existsSync(envFile) ? fs.readFileSync(envFile, "utf8") : "";
  const hasKey = /^\s*(?:export\s+)?GEMINI_?API_?KEY\s*=\s*\S+/m.test(text) || !!process.env.GEMINIAPIKEY || !!process.env.GEMINI_API_KEY;
  ok(hasKey, "chave do Gemini TTS (o valor não é mostrado)", "copie .env.example para .env e preencha GEMINIAPIKEY");
}

function cmdVoice(slug, flags) {
  const dir = storyDir(slug);
  if (!flags.approved) die("gerar voz pode ter custo. Só rode com --approved depois que a pessoa aprovar narration.txt.");
  const s = readJson(path.join(dir, "story.json"));
  const out = path.join(dir, "assets", "audio", "narration-raw.wav");
  const args = [path.join("tools", "gemini_tts.py"), path.join(dir, "narration.txt"), out];
  const style = flags.style ?? s.voice?.style;
  const voice = flags.voice ?? s.voice?.name;
  if (style) args.push("--style", style);
  if (voice) args.push("--voice", voice);
  python(args);
}

function cmdFit(slug, flags) {
  const dir = storyDir(slug);
  const audio = path.join(dir, "assets", "audio");
  const raw = path.join(audio, "narration-raw.wav"), tight = path.join(audio, "narration-tight.wav"), final = path.join(audio, "narration.wav");
  if (!fs.existsSync(raw)) die("falta assets/audio/narration-raw.wav. Rode voice ou coloque ali o WAV de outro TTS.");
  const args = [path.join("tools", "tighten_narration.py"), raw, tight];
  for (const k of ["keep", "min", "last", "last-at"]) if (typeof flags[k] === "string") args.push(`--${k}`, flags[k]);
  python(args);
  const tempo = typeof flags.tempo === "string" ? parseFloat(flags.tempo) : 1;
  const chain = `${tempo !== 1 ? `atempo=${tempo},` : ""}loudnorm=I=-15.5:TP=-1.5:LRA=9,aresample=48000`;
  ffmpeg(["-i", tight, "-af", chain, "-ac", "1", "-c:a", "pcm_s16le", final]);
  fs.rmSync(tight);
  const seconds = round3(probeDuration(final));
  const file = path.join(dir, "story.json");
  const s = readJson(file);
  s.audio = (s.audio || []).filter((a) => a.id !== "voice");
  s.audio.unshift({ id: "voice", src: "assets/audio/narration.wav", start: 0, duration: seconds, track: 10, volume: 1 });
  if (s.duration < seconds + 1) {
    s.duration = Math.ceil(seconds + 1.2);
    console.log(`A duração do filme foi ajustada para ${s.duration} s.`);
  }
  writeJson(file, s);
  console.log(`narration.wav: ${seconds} s. Duração do filme: ${s.duration} s.`);
}

function cmdWords(slug, flags) {
  const dir = storyDir(slug);
  const s = readJson(path.join(dir, "story.json"));
  const wav = path.join(dir, "assets", "audio", "narration.wav");
  const out = path.join(dir, "assets", "audio", "narration-words.json");
  if (!fs.existsSync(wav)) die("falta assets/audio/narration.wav. Rode fit antes.");
  python([path.join("tools", "transcribe_words.py"), wav, out, "--language", s.language || "pt", "--model", typeof flags.model === "string" ? flags.model : "small"]);
  readJson(out).words.forEach((w, i) => console.log(`${String(i).padStart(3)}  ${w.start.toFixed(2).padStart(6)}  ${w.text}`));
}

function cmdRender(slug, flags) {
  const dir = build(slug);
  const quality = flags.draft ? "draft" : "delivery";
  const gpu = flags.software ? "--no-browser-gpu" : "--browser-gpu";
  hyperframes("render", dir, ["-o", path.join(dir, "renders", `${slug}.mp4`), "--workers", "2", "--quality", quality, gpu, ...(flags._rest || [])]);
}

function cmdKitSync(target) {
  const list = target === "--all" ? listStories() : [target];
  if (!list[0]) die("informe a história ou --all.");
  for (const slug of list) console.log(`${slug}: ${syncKit(storyDir(slug))} arquivo(s) atualizado(s)`);
}

function cmdPack(flags) {
  const parts = ["AGENTS.md", "docs/ESTILO.md", "docs/ROTEIRO.md", "docs/PRODUCAO.md", "docs/PLANOS.md", "docs/API.md", "docs/QA.md", "docs/HYPERFRAMES.md", "template/story.json", "template/assets/world/film.js", "stories/relojoeiro/story.json", "stories/relojoeiro/assets/world/film.js"];
  if (flags.full) parts.push("kit/world/director.js", "kit/world/engine.js", "kit/world/rig.js", "kit/world/props.js", "kit/world/sets.js");
  const out = path.join(ROOT, "dist", "contexto-ia.md");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const fence = (f) => (f.endsWith(".md") ? "" : f.endsWith(".json") ? "json" : "js");
  fs.writeFileSync(out, parts.map((f) => {
    const text = fs.readFileSync(path.join(ROOT, f), "utf8");
    return f.endsWith(".md") ? `\n\n<!-- ARQUIVO: ${f} -->\n\n${text}` : `\n\n## ARQUIVO: ${f}\n\n\`\`\`${fence(f)}\n${text}\`\`\`\n`;
  }).join(""), "utf8");
  console.log(`${path.relative(ROOT, out)}: ${Math.round(fs.statSync(out).size / 1024)} KB`);
}

function cmdTest() {
  const slug = "_teste";
  const dir = path.join(STORIES, slug);
  fs.rmSync(dir, { recursive: true, force: true });
  createStory(slug);
  try {
    for (const name of listStories()) {
      console.log(`\n== ${name}`);
      hyperframes("check", build(name));
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log("\nTudo validado.");
}

// ---- entry point -------------------------------------------------------------
const [command, ...rest] = process.argv.slice(2);
const { flags, positional } = parseFlags(rest);
const slug = positional[0];
const passthrough = rest.slice(1);
switch (command) {
  case "doctor": cmdDoctor(); break;
  case "new": cmdNew(slug, flags); break;
  case "build": build(slug); console.log(`Gerado: stories/${slug}`); break;
  case "check": hyperframes("check", build(slug), passthrough); break;
  case "preview": hyperframes("preview", build(slug), passthrough); break;
  case "snapshot": hyperframes("snapshot", build(slug), passthrough); break;
  case "render": cmdRender(slug, flags); break;
  case "voice": cmdVoice(slug, flags); break;
  case "fit": cmdFit(slug, flags); break;
  case "words": cmdWords(slug, flags); break;
  case "kit-sync": cmdKitSync(rest[0]); break;
  case "pack": cmdPack(flags); break;
  case "test": cmdTest(); break;
  default: console.log(HELP);
}
