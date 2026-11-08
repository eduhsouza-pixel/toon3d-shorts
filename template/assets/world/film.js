// O filme: elenco, um cenário e uma função por plano.
// Troque tudo aqui. engine.js, rig.js, props.js, sets.js e director.js são o kit: não edite a cópia.
// Tudo precisa ser função do tempo: nada de Math.random(), Date.now() ou estado entre quadros.
import { DURATION } from "./config.js";
import { E, key, wob, clamp, lerp, G, at, group, M, mat, aimShadow, scene } from "./engine.js";
import { Character, idle, walk } from "./rig.js";
import { makeNote } from "./props.js";
import { buildStage } from "./sets.js";
import { createFilm, moodSetter, cam, face } from "./director.js";

const applyMood = moodSetter();
let hero;
const TABLE_Y = 1.02;
const NOTE_Z = -1.5;

// reset() roda antes de cada plano. Esconda aqui o que só alguns planos mostram.
function reset() {
  hero.place(false);
}

// Cada plano recebe t (segundos desde o início do plano) e d (duração do plano).
// Ordem de sempre: clima, personagens e objetos, câmera, sombra.
const S = {
  // Plano aberto: o personagem entra em quadro e vai até a mesa.
  chegada(t, d) {
    applyMood("interiorWarm");
    const u = clamp(t / d);
    const w = walk(t * 1.5, 0.2, 0.12);
    hero.place(true).pose({ ...w, x: lerp(-2.1, 0.1, u), z: 0.2, yaw: Math.PI / 2, face: face("smile", t, 3, hero) });
    cam([0.1, 1.6 + u * 0.1, 14.2 - u * 0.9], [0, 2.1, -1], { t, seed: 3, fov: 28, focus: 13.6, range: 12, dead: 2, maxR: 6, hh: 0.02 });
    aimShadow(0, 1.5, -0.5, 8);
  },
  // Close: o sorriso vira malícia. Antecipação curta e pose segura.
  rosto(t, d) {
    applyMood("interiorWarm");
    hero.place(true).pose({
      ...idle(t, 5), x: 0, z: 0.2, yaw: key(t, [[0, 0.4], [0.5, 0, E.back]]),
      lean: key(t, [[0.7, 0], [0.85, 0.08, E.io], [1.05, -0.04, E.back]]),
      face: t > 0.95 ? "smug" : face("smile", t, 5, hero),
    });
    const u = clamp(t / d);
    cam([0.08, 2.02, 4.3 - u * 0.5], [0, 2.02, 0.2], { t, seed: 7, fov: 28, focus: 3.85, range: 3, dead: 0.3, maxR: 14 });
    aimShadow(0, 1.5, 0, 6);
  },
  // Detalhe de cima: o objeto que conta a virada. A câmera fica recuada em Z para o texto
  // não girar: olhar exatamente para baixo deixa a orientação da câmera instável.
  bilhete(t, d) {
    applyMood("interiorWarm");
    const u = clamp(t / d);
    cam([0.02, TABLE_Y + 3.2 - u * 0.5, NOTE_Z + 1.5], [0.01, TABLE_Y, NOTE_Z], { t, seed: 9, fov: 30, focus: 3.3 - u * 0.5, range: 1.4, dead: 0.4, maxR: 10, hh: 0.004 });
    aimShadow(0, 1.2, NOTE_Z, 3);
  },
  // Reação: agacha rápido, estica e segura o susto.
  reacao(t, d) {
    applyMood("interiorCool");
    const take = key(t, [[0, 0.2], [0.07, 1, E.io], [0.2, -1, E.out], [0.42, 0, E.io]]);
    const shocked = t > 0.09;
    hero.place(true).pose({
      ...idle(t, 11), x: 0, z: 0.2, squash: take * 0.55, face: shocked ? "shock" : "neutral",
      armL: shocked ? [-0.42, 0.95, 0.2] : [-0.52, 0.2, 0.08], armR: shocked ? [0.42, 0.95, 0.2] : [0.52, 0.2, 0.08], bendL: 0.14, bendR: 0.14,
      head: [wob(t, 11, 1.4) * 0.04, shocked ? -0.08 : 0.04, 0],
    });
    const u = clamp(t / d);
    cam([0, 1.75 + u * 0.08, 6.9 - u * 0.7], [0, 1.95, 0.2], { t, seed: 13, fov: 30, focus: 6.5, range: 6, dead: 1, maxR: 8 });
    aimShadow(0, 2, 0, 7);
  },
  // Último plano: segura no texto até o fim, sem legenda repetindo o que está escrito.
  fim(t, d) {
    applyMood("interiorCool");
    const u = clamp(t / d);
    cam([0.02, TABLE_Y + 2.45 - u * 0.12, NOTE_Z + 1.1], [0.01, TABLE_Y, NOTE_Z], { t, seed: 15, fov: 30, focus: 2.62, range: 0.9, dead: 0.3, maxR: 12, hh: 0.002 });
    aimShadow(0, 1.2, NOTE_Z, 3);
  },
};

// [plano, início em segundos, chicote de entrada: "R", "L", "U" ou null]
const CUE = [
  ["chegada", 0, null],
  ["rosto", 2.4, "R"],
  ["bilhete", 4.6, "U"],
  ["reacao", 6.6, null],
  ["fim", 8.4, "L"],
];

function build() {
  buildStage({ sign: "SUA HISTÓRIA" });
  // Um objeto novo é só primitivas com contorno: M(geometria, cor, { ink }).
  const table = group(scene);
  table.add(at(M(G.box(3.2, 0.14, 1.8, 0.04), "#8a5a30", { ink: 3 }), 0, TABLE_Y - 0.07, NOTE_Z));
  for (const [x, z] of [[-1.4, NOTE_Z - 0.7], [1.4, NOTE_Z - 0.7], [-1.4, NOTE_Z + 0.7], [1.4, NOTE_Z + 0.7]]) {
    table.add(at(M(G.cyl(0.07, 0.07, TABLE_Y - 0.14, 12), mat("#5c3519"), { ink: 2.2 }), x, (TABLE_Y - 0.14) / 2, z));
  }
  const note = makeNote("Troque isto.");
  at(note, 0, TABLE_Y + 0.008, NOTE_Z, -Math.PI / 2, 0, -0.05);
  note.scale.setScalar(0.56);
  scene.add(note);
  hero = new Character({ id: "hero", coat: "#2f7f86", outfit: "coat", hat: "flat", capColor: "#5b4a34", brows: "thick", mustache: "none", shoe: "#2c1d14", cuff: "#256a70" });
  scene.add(hero.root);
}

export const ready = createFilm({ duration: DURATION, cue: CUE, shots: S, reset, build });
