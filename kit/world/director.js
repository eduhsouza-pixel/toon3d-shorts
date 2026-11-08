// The director: turns a shot list into a film HyperFrames can seek to any frame.
// A story calls createFilm() once. Everything here is a pure function of time.
import { THREE, FPS, initRenderer, renderFrame, camera, sun, hemi, fill, lens, look, setFog, wob } from "./engine.js";
import { blinkAt } from "./rig.js";

export const WHIP = 0.167; // seconds on each side of the cut: 10 frames in total
export const WHIP_SAMPLES = 32;
export const SHUTTER = 1 / 30;
export const DEFAULT_FONTS = ["600 64px CaveatLocal", "800 64px PlayfairLocal", "600 64px OswaldLocal"];

// Ready-made light. sky names a texture of the town set and is ignored elsewhere;
// lit (0 or 1) tells the applyToWorld callback whether windows and lamps are on.
export const MOODS = {
  day: { sunC: "#fff0d2", sunI: 3.1, dir: [0.5, 1, 0.72], skyC: "#d8e8ff", gndC: "#b9a27e", hemiI: 1.3, fillI: 0.4, sky: "day", exp: 1.0, fog: ["#dbe6ee", 45, 240], lit: 0, tint: "#ffffff", vig: 0.4 },
  golden: { sunC: "#ffd29a", sunI: 3.2, dir: [-0.5, 0.62, 0.72], skyC: "#ffdcb8", gndC: "#a98f70", hemiI: 1.2, fillI: 0.35, sky: "golden", exp: 1.0, fog: ["#f2cfa6", 40, 220], lit: 0, tint: "#fff4e6", vig: 0.42 },
  dusk: { sunC: "#ff9c66", sunI: 1.15, dir: [0.8, 0.34, 0.5], skyC: "#7480c8", gndC: "#3a3350", hemiI: 1.05, fillI: 0.34, sky: "dusk", exp: 0.98, fog: ["#6d6a9c", 35, 190], lit: 1, tint: "#eef0ff", vig: 0.5 },
  night: { sunC: "#8aa6ff", sunI: 1.0, dir: [-0.4, 0.7, 0.6], skyC: "#44528f", gndC: "#241f3f", hemiI: 1.0, fillI: 0.3, sky: "night", exp: 1.06, fog: ["#2a2f5a", 30, 170], lit: 1, tint: "#e6ecff", vig: 0.5 },
  interiorWarm: { sunC: "#ffdfae", sunI: 2.7, dir: [-0.72, 0.8, 0.62], skyC: "#ffe8c8", gndC: "#7a5a3a", hemiI: 1.25, fillI: 0.5, sky: null, exp: 1.0, fog: null, lit: 0, tint: "#fff8ee", vig: 0.46 },
  interiorCool: { sunC: "#e8f2ff", sunI: 2.1, dir: [0.2, 0.95, 0.55], skyC: "#dfe9f5", gndC: "#5d6570", hemiI: 1.15, fillI: 0.45, sky: null, exp: 1.0, fog: null, lit: 0, tint: "#f1f6ff", vig: 0.5 },
  wallWarm: { sunC: "#ffe2b8", sunI: 2.4, dir: [-0.55, 0.6, 0.75], skyC: "#fff0d8", gndC: "#6b5138", hemiI: 1.2, fillI: 0.4, sky: null, exp: 1.0, fog: null, lit: 0, tint: "#fff6ea", vig: 0.5 },
};

function keepFillOnCamera() {
  fill.position.set(camera.position.x - 3, camera.position.y + 3, camera.position.z + 6);
  fill.target.position.copy(camera.position);
  fill.target.updateMatrixWorld();
}

// moodSetter(moods, applyToWorld) returns applyMood(name). Call applyMood first in
// every shot, because aimShadow() needs the sun direction it sets.
export function moodSetter(moods = MOODS, applyToWorld = () => {}) {
  return (name) => {
    const m = moods[name];
    if (!m) throw new Error(`Clima desconhecido: "${name}". Existem: ${Object.keys(moods).join(", ")}`);
    sun.color.set(m.sunC); sun.intensity = m.sunI;
    sun.userData.dir = new THREE.Vector3(...m.dir).normalize();
    hemi.color.set(m.skyC); hemi.groundColor.set(m.gndC); hemi.intensity = m.hemiI;
    fill.intensity = m.fillI;
    keepFillOnCamera();
    m.fog ? setFog(...m.fog) : setFog(null);
    applyToWorld(m);
    look.exposure = m.exp; look.vignette = m.vig; look.tint.set(m.tint);
  };
}

// cam(position, target, options). Options: t and seed drive the handheld wobble,
// hh is its size, fov, roll, and focus, range, dead, maxR drive the lens blur.
const tmp = new THREE.Vector3();
export function cam(p, q, o = {}) {
  const t = o.t ?? 0, a = o.hh ?? 0.012, s = o.seed ?? 1;
  camera.position.set(p[0] + wob(t, s, 1.1) * a, p[1] + wob(t, s + 1, 1.3) * a, p[2] + wob(t, s + 2, 0.9) * a);
  tmp.set(q[0] + wob(t, s + 3, 1.2) * a * 0.6, q[1] + wob(t, s + 4, 1.0) * a * 0.6, q[2] + wob(t, s + 5, 1.4) * a * 0.6);
  camera.fov = o.fov ?? 30;
  camera.updateProjectionMatrix();
  const r = o.roll || 0;
  camera.up.set(Math.sin(r), Math.cos(r), 0);
  camera.lookAt(tmp);
  const d = camera.position.distanceTo(tmp);
  lens.focus = o.focus ?? d;
  lens.range = o.range ?? Math.max(0.5, lens.focus * 0.85);
  lens.dead = o.dead ?? lens.focus * 0.07;
  lens.maxR = o.maxR ?? 12;
}

// face(name, t, seed, character): the expression, closing the eyes on the blink schedule.
export const face = (name, t, seed, c) => (blinkAt(t, seed) && c.faces.blink ? "blink" : name);

function checkCue(cue, shots, duration) {
  if (!Array.isArray(cue) || cue.length === 0) throw new Error("CUE precisa ter ao menos um plano.");
  if (cue[0][1] !== 0) throw new Error("O primeiro plano do CUE precisa começar em 0.");
  cue.forEach(([name, start, whipIn], i) => {
    if (typeof shots[name] !== "function") throw new Error(`O CUE cita "${name}", mas não existe S.${name}.`);
    if (i > 0 && start <= cue[i - 1][1]) throw new Error(`O CUE está fora de ordem em "${name}".`);
    if (start >= duration) throw new Error(`"${name}" começa em ${start}, depois do fim do filme (${duration}).`);
    if (whipIn && !["R", "L", "U"].includes(whipIn)) throw new Error(`Chicote inválido em "${name}": use "R", "L", "U" ou null.`);
  });
}

// createFilm({ duration, cue, shots, reset, build, fonts }) resolves when the first frame
// is drawn. cue is [[shotName, startSeconds, whipIn], ...]; whipIn is "R", "L", "U" or null.
// shots[name](t, d) gets the seconds since the shot started and the shot's length.
// reset() runs before every shot, so a shot only has to show what it needs.
export function createFilm({ duration, cue, shots, reset = () => {}, build, fonts = DEFAULT_FONTS }) {
  checkCue(cue, shots, duration);
  const fr = (s) => Math.round(s * FPS) / FPS;
  const SHOTS = cue.map(([name, start, whipIn], i) => ({
    name, start: fr(start), end: i + 1 < cue.length ? fr(cue[i + 1][1]) : duration, whipIn,
  }));
  const shotAt = (time) => {
    let lo = 0;
    for (let i = 0; i < SHOTS.length; i++) if (time >= SHOTS[i].start) lo = i;
    return lo;
  };
  const whipOffset = (time, i) => {
    const s = SHOTS[i], next = SHOTS[i + 1];
    if (s.whipIn && time - s.start < WHIP) return { dir: s.whipIn, a: -Math.pow(1 - (time - s.start) / WHIP, 2) };
    if (next && next.whipIn && next.start - time < WHIP) return { dir: next.whipIn, a: Math.pow(1 - (next.start - time) / WHIP, 2) };
    return null;
  };
  const needsBlur = (time) => {
    const i = shotAt(time);
    return !!whipOffset(time, i) || !!whipOffset(time + 1 / FPS, i);
  };
  function setup(time) {
    const i = shotAt(time);
    const s = SHOTS[i];
    reset();
    shots[s.name](time - s.start, s.end - s.start);
    const w = whipOffset(time, i);
    if (w) {
      // about 1.25 frame widths of travel at any lens, so every whip feels the same
      const focal = 960 / Math.tan((camera.fov * Math.PI) / 360);
      const A = (1350 / focal) * w.a;
      if (w.dir === "R") camera.rotateY(-A);
      else if (w.dir === "L") camera.rotateY(A);
      else camera.rotateX(A);
    }
    keepFillOnCamera(); // so the shadow side keeps some shape
  }
  function drawAt(time) {
    renderFrame(setup, time, needsBlur(time) ? WHIP_SAMPLES : 1, SHUTTER);
  }
  window.addEventListener("hf-seek", (e) => {
    if (window.__hfFilmDraw) window.__hfFilmDraw(e.detail.time);
  });
  return (async () => {
    await Promise.all(fonts.map((f) => document.fonts.load(f)));
    initRenderer(document.getElementById("world-canvas"));
    await build();
    window.__hfFilmDraw = drawAt;
    drawAt(window.__hfThreeTime || 0);
  })();
}
