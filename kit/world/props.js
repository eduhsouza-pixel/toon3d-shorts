// Reusable story objects: clocks, pocket watches, gears, coins, the note.
import { THREE, M, mat, G, at, group, canvasTex, texMat, brass, steel, rng, INK } from "./engine.js";
import { makeMitten } from "./rig.js";

const TAU = Math.PI * 2;
const ROMAN = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

const DIALS = [
  { bg: "#f4ecd8", edge: "#c8b48a", ink: "#2b2119", font: "800 92px PlayfairLocal", nums: ROMAN },
  { bg: "#ffffff", edge: "#d6d2c6", ink: "#1e2226", font: "600 118px OswaldLocal", nums: [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  { bg: "#233a5e", edge: "#16243c", ink: "#f0d27a", font: "800 92px PlayfairLocal", nums: ROMAN },
  { bg: "#dfe7cf", edge: "#a9b794", ink: "#32402a", font: "600 118px OswaldLocal", nums: [12, "", "", 3, "", "", 6, "", "", 9, "", ""] },
  { bg: "#f7d9a8", edge: "#cf9d58", ink: "#5a2c12", font: "600 118px OswaldLocal", nums: [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
];
const dialCache = new Map();
export function dialTex(style = 0) {
  if (dialCache.has(style)) return dialCache.get(style);
  const d = DIALS[style];
  const t = canvasTex(1024, 1024, (c, w) => {
    const R = w / 2;
    c.fillStyle = d.edge; c.fillRect(0, 0, w, w);
    c.fillStyle = d.bg; c.beginPath(); c.arc(R, R, R - 8, 0, TAU); c.fill();
    c.translate(R, R);
    c.strokeStyle = d.ink; c.fillStyle = d.ink;
    c.lineWidth = 4; c.beginPath(); c.arc(0, 0, R - 38, 0, TAU); c.stroke();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU, big = i % 5 === 0;
      c.lineWidth = big ? 14 : 5;
      c.beginPath();
      c.moveTo(Math.sin(a) * (R - 44), -Math.cos(a) * (R - 44));
      c.lineTo(Math.sin(a) * (R - (big ? 88 : 66)), -Math.cos(a) * (R - (big ? 88 : 66)));
      c.stroke();
    }
    c.font = d.font; c.textAlign = "center"; c.textBaseline = "middle";
    d.nums.forEach((n, i) => {
      const a = (i / 12) * TAU;
      c.fillText(String(n), Math.sin(a) * (R - 178), -Math.cos(a) * (R - 178) + 4);
    });
  });
  dialCache.set(style, t);
  return t;
}

function handGeo(kind) {
  return G.extrude(`hand${kind}`, () => {
    const s = new THREE.Shape();
    if (kind === "hour") {
      s.moveTo(-0.07, -0.16); s.lineTo(0.07, -0.16); s.lineTo(0.09, 0.55); s.lineTo(0.2, 0.72);
      s.lineTo(0, 1); s.lineTo(-0.2, 0.72); s.lineTo(-0.09, 0.55); s.closePath();
    } else {
      s.moveTo(-0.045, -0.16); s.lineTo(0.045, -0.16); s.lineTo(0.05, 0.8); s.lineTo(0.09, 0.86);
      s.lineTo(0, 1); s.lineTo(-0.09, 0.86); s.lineTo(-0.05, 0.8); s.closePath();
    }
    return s;
  }, { depth: 0.05, bevelEnabled: false });
}

function setHands(hPivot, mPivot, h, m) {
  hPivot.rotation.z = -((((h % 12) + m / 60) / 12) * TAU);
  mPivot.rotation.z = -((m / 60) * TAU);
}

export class Clock {
  constructor({ r = 0.5, style = 0, frame = "#7a4a25", shape = "round", depth = 0.14, ink = 3, handColor = INK } = {}) {
    const g = (this.g = new THREE.Group());
    this.r = r;
    const wood = mat(frame, { rough: 0.55 });
    if (shape === "round") g.add(at(M(G.cyl(r * 1.1, r * 1.14, depth, 48), wood, { ink }), 0, 0, 0, Math.PI / 2));
    else if (shape === "octa") g.add(at(M(G.cyl(r * 1.2, r * 1.22, depth, 8), wood, { ink }), 0, 0, 0, Math.PI / 2, Math.PI / 8));
    else if (shape === "square") g.add(at(M(G.box(r * 2.3, r * 2.3, depth, r * 0.12), wood, { ink }), 0, 0, 0));
    else if (shape === "cuckoo") {
      g.add(at(M(G.box(r * 2.3, r * 2.5, depth * 1.4, r * 0.08), wood, { ink }), 0, -r * 0.14, 0));
      const roof = group(g); at(roof, 0, r * 1.2, 0);
      for (const s of [-1, 1]) roof.add(at(M(G.box(r * 1.9, r * 0.2, depth * 2.1, r * 0.05), mat("#5c3519"), { ink }), s * r * 0.75, 0, 0, 0, 0, -s * 0.62));
    } else if (shape === "tall") {
      g.add(at(M(G.box(r * 2.3, r * 4.4, depth * 1.2, r * 0.1), wood, { ink }), 0, -r * 1.05, 0));
    }
    const zf = shape === "cuckoo" ? depth * 0.72 : shape === "tall" ? depth * 0.62 : depth / 2;
    const rim = at(M(G.tor(r * 1.02, r * 0.05, 10, 48), brass(), { ink: ink * 0.6 }), 0, 0, zf + 0.002);
    g.add(rim);
    const dial = at(new THREE.Mesh(G.circle(r, 56), texMat(dialTex(style), { rough: 0.55 })), 0, 0, zf + 0.004);
    dial.receiveShadow = true;
    g.add(dial);
    this.hPivot = at(group(g), 0, 0, zf + r * 0.03);
    this.mPivot = at(group(g), 0, 0, zf + r * 0.075);
    const handM = mat(handColor, { rough: 0.45 });
    const hh = M(handGeo("hour"), handM, { ink: 0, cast: true }); hh.scale.set(r * 0.5, r * 0.52, r * 0.14);
    const mm = M(handGeo("min"), handM, { ink: 0, cast: true }); mm.scale.set(r * 0.5, r * 0.78, r * 0.14);
    this.hPivot.add(hh); this.mPivot.add(mm);
    g.add(at(M(G.sph(r * 0.075, 14, 10), brass(), { ink: 1.5 }), 0, 0, zf + r * 0.1));
    this.set(10, 10);
  }
  set(h, m) { setHands(this.hPivot, this.mPivot, h, m); return this; }
}

const engraved = () => canvasTex(512, 512, (c, w) => {
  c.fillStyle = "#c79a3a"; c.fillRect(0, 0, w, w);
  c.translate(w / 2, w / 2);
  c.strokeStyle = "rgba(90,60,12,.75)";
  for (let k = 0; k < 2; k++) {
    c.lineWidth = 7;
    c.beginPath();
    for (let a = 0; a < 26; a += 0.08) {
      const r = 8 + a * 8.4;
      const x = Math.cos(a + k * Math.PI) * r, y = Math.sin(a + k * Math.PI) * r;
      a === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.stroke();
  }
});
let lidTex;

export class PocketWatch {
  constructor({ r = 0.5, style = 0, ink = 3.5, lid = true } = {}) {
    const g = (this.g = new THREE.Group());
    this.r = r;
    const body = group(g);
    body.rotation.x = Math.PI / 2;
    const k = r / 0.5;
    const pts = [[0, -0.09], [0.42, -0.09], [0.5, -0.04], [0.52, 0.02], [0.49, 0.08], [0.45, 0.09]].map(([a, b]) => [a * k, b * k]);
    body.add(M(G.lathe(`watchcase-${k}`, pts, 56), brass(), { ink }));
    const dial = at(new THREE.Mesh(G.circle(r * 0.9, 56), texMat(dialTex(style), { rough: 0.5 })), 0, 0, r * 0.185);
    dial.receiveShadow = true;
    g.add(dial);
    this.hPivot = at(group(g), 0, 0, r * 0.2);
    this.mPivot = at(group(g), 0, 0, r * 0.225);
    const dark = mat(INK, { rough: 0.4 });
    const hh = M(handGeo("hour"), dark, { ink: 0 }); hh.scale.set(r * 0.42, r * 0.46, r * 0.06);
    const mm = M(handGeo("min"), dark, { ink: 0 }); mm.scale.set(r * 0.42, r * 0.72, r * 0.06);
    this.hPivot.add(hh); this.mPivot.add(mm);
    g.add(at(M(G.sph(r * 0.06, 12, 10), brass(), { ink: 1.2 }), 0, 0, r * 0.25));
    const crown = group(g); at(crown, 0, r * 1.04, 0);
    crown.add(M(G.cyl(r * 0.08, r * 0.1, r * 0.14, 16), brass(), { ink: ink * 0.6 }));
    crown.add(at(M(G.cyl(r * 0.14, r * 0.14, r * 0.12, 18), brass(), { ink: ink * 0.6 }), 0, r * 0.1, 0));
    crown.add(at(M(G.tor(r * 0.17, r * 0.03, 8, 28), brass(), { ink: ink * 0.5 }), 0, r * 0.3, 0));
    this.lidPivot = at(group(g), -r * 1.0, 0, r * 0.2);
    if (lid) {
      lidTex = lidTex || engraved();
      const front = [mat("#d8a93f", { rough: 0.4, metal: 0.75, env: 1.1 }), texMat(lidTex, { rough: 0.45, metal: 0.6, env: 0.9 }), mat("#c79a3a", { rough: 0.5, metal: 0.7 })];
      const disc = new THREE.Mesh(G.cyl(r * 0.98, r * 0.98, r * 0.05, 56), front);
      disc.castShadow = true;
      at(disc, r * 1.0, 0, r * 0.02, Math.PI / 2);
      this.lidPivot.add(disc);
    }
    this.setLid(2.3);
    this.set(10, 10);
  }
  set(h, m) { setHands(this.hPivot, this.mPivot, h, m); return this; }
  setLid(a) { this.lidPivot.rotation.y = -a; return this; }
}

export function gearGeo(id, R, teeth, hole) {
  return G.extrude(`gear${id}`, () => {
    const s = new THREE.Shape();
    const root = R * 0.82;
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * TAU, w = TAU / teeth;
      const P = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
      const pts = [P(root, a0), P(root, a0 + w * 0.22), P(R, a0 + w * 0.3), P(R, a0 + w * 0.6), P(root, a0 + w * 0.7)];
      pts.forEach(([x, y], j) => (i === 0 && j === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
    }
    s.closePath();
    const h = new THREE.Path();
    h.absarc(0, 0, hole, 0, TAU, true);
    s.holes.push(h);
    return s;
  }, { depth: R * 0.14, bevelEnabled: true, bevelThickness: R * 0.02, bevelSize: R * 0.02, bevelSegments: 1, curveSegments: 12 });
}

export function makeCoin(r = 0.22, label = "1¢") {
  const t = canvasTex(512, 512, (c, w) => {
    c.fillStyle = "#d9a441"; c.fillRect(0, 0, w, w);
    c.strokeStyle = "#8a6420"; c.lineWidth = 14;
    c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 34, 0, TAU); c.stroke();
    c.fillStyle = "#7a5519"; c.font = "800 240px PlayfairLocal"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(label, w / 2, w / 2 + 12);
  });
  const face = texMat(t, { rough: 0.38, metal: 0.72, env: 1.1 });
  const m = new THREE.Mesh(G.cyl(r, r, r * 0.16, 44), [brass(), face, face]);
  m.castShadow = true; m.receiveShadow = true;
  const o = M(G.cyl(r, r, r * 0.16, 44), mat(INK), { ink: 3.5, cast: false });
  o.material = new THREE.MeshBasicMaterial({ visible: false });
  m.add(o);
  return m;
}

export function makeArm(side = 1, { cuff = "#e9dfc7", ink = 5, len = 7 } = {}) {
  const g = new THREE.Group();
  const hand = makeMitten(g, side, { ink, cuff });
  g.hand = hand;
  const arm = at(M(G.cyl(0.05, 0.05, len, 12), mat(INK, { rough: 0.6 }), { ink: 0 }), 0, -0.1 - len / 2, 0);
  g.add(arm);
  return g;
}

export function makeScrewdriver() {
  const g = new THREE.Group();
  g.add(at(M(G.cyl(0.05, 0.065, 0.42, 16), mat("#b5302b", { rough: 0.35 }), { ink: 3.5 }), 0, 0.21, 0));
  g.add(at(M(G.cyl(0.015, 0.015, 0.5, 10), steel(), { ink: 2.2 }), 0, -0.25, 0));
  return g;
}

export function tagTex(text, color = "#fff7df") {
  return canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = color; c.fillRect(0, 0, w, h);
    c.fillStyle = "#3a2a1c"; c.font = "600 104px OswaldLocal"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(text, w / 2 + 26, h / 2 + 6);
    c.beginPath(); c.arc(46, h / 2, 16, 0, TAU); c.fill();
  });
}
export function makeTag(text, color) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(G.box(0.72, 0.36, 0.012, 0), [mat(color || "#fff7df"), mat(color || "#fff7df"), mat(color || "#fff7df"), mat(color || "#fff7df"), texMat(tagTex(text, color), { rough: 0.85 }), mat(color || "#fff7df")]);
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  return g;
}

export function makeNote(text = "Paid in full.", { fontSize = 260 } = {}) {
  const g = new THREE.Group();
  const paper = "#fbf4df";
  const t = canvasTex(1400, 980, (c, w, h) => {
    c.fillStyle = paper; c.fillRect(0, 0, w, h);
    const r = rng(77);
    for (let i = 0; i < 220; i++) {
      c.fillStyle = `rgba(150,120,70,${0.02 + r() * 0.04})`;
      c.fillRect(r() * w, r() * h, 2 + r() * 60, 1 + r() * 2);
    }
    c.strokeStyle = "rgba(90,120,170,.28)"; c.lineWidth = 3;
    for (let y = 250; y < h - 80; y += 150) { c.beginPath(); c.moveTo(90, y); c.lineTo(w - 90, y); c.stroke(); }
    c.fillStyle = "#26211f";
    c.font = `600 ${fontSize}px CaveatLocal`;
    c.textAlign = "center"; c.textBaseline = "middle";
    c.save(); c.translate(w / 2, h / 2 + 14); c.rotate(-0.035); c.fillText(text, 0, 0); c.restore();
    c.strokeStyle = "#26211f"; c.lineWidth = 11; c.lineCap = "round";
    c.beginPath(); c.moveTo(w * 0.17, h * 0.7); c.bezierCurveTo(w * 0.4, h * 0.655, w * 0.62, h * 0.72, w * 0.84, h * 0.635); c.stroke();
  });
  const m = new THREE.Mesh(G.box(1.4, 0.98, 0.012, 0), [mat(paper), mat(paper), mat(paper), mat(paper), texMat(t, { rough: 0.9 }), mat(paper)]);
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  return g;
}
