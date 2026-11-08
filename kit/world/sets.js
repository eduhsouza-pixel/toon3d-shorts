// The places in the story: town square, workshop bench, bank vault.
import { THREE, M, mat, G, at, group, canvasTex, texMat, brass, steel, rng, scene } from "./engine.js";
import { Clock, PocketWatch, gearGeo, makeCoin, makeArm, makeScrewdriver, makeTag, makeNote, dialTex } from "./props.js";

const TAU = Math.PI * 2;

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

const cobbleTex = (rep) => canvasTex(1024, 1024, (c, w) => {
  const r = rng(11);
  c.fillStyle = "#5a554e"; c.fillRect(0, 0, w, w);
  const rowH = 64;
  for (let row = 0; row < 16; row++) {
    let x = row % 2 ? -44 : 0;
    while (x < w) {
      const sw = 74 + r() * 40, v = r();
      c.fillStyle = `rgb(${128 + v * 34},${122 + v * 32},${112 + v * 28})`;
      rr(c, x + 3, row * rowH + 3, sw - 6, rowH - 6, 15); c.fill();
      c.fillStyle = "rgba(255,255,255,.07)";
      rr(c, x + 8, row * rowH + 7, sw - 18, 16, 8); c.fill();
      x += sw;
    }
  }
}, { repeat: rep });

const tileTex = (rep) => canvasTex(1024, 1024, (c, w) => {
  const r = rng(23);
  c.fillStyle = "#cfc9bb"; c.fillRect(0, 0, w, w);
  for (let i = 0; i < 90; i++) {
    c.fillStyle = `rgba(90,80,70,${r() * 0.05})`;
    c.beginPath(); c.ellipse(r() * w, r() * w, 20 + r() * 110, 12 + r() * 60, r() * 3, 0, TAU); c.fill();
  }
  c.strokeStyle = "#8d8778"; c.lineWidth = 6;
  for (let i = 0; i <= 2; i++) {
    c.beginPath(); c.moveTo(0, (i * w) / 2); c.lineTo(w, (i * w) / 2); c.stroke();
    c.beginPath(); c.moveTo((i * w) / 2, 0); c.lineTo((i * w) / 2, w); c.stroke();
  }
}, { repeat: rep });

const brickTex = (base, rep) => canvasTex(512, 512, (c, w) => {
  const r = rng(31);
  c.fillStyle = "#d6c7a8"; c.fillRect(0, 0, w, w);
  const bw = 64, bh = 32;
  for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) {
    const v = (r() - 0.5) * 34, col = new THREE.Color(base);
    c.fillStyle = `rgb(${col.r * 255 + v | 0},${col.g * 255 + v * 0.8 | 0},${col.b * 255 + v * 0.7 | 0})`;
    c.fillRect(x * bw + (y % 2 ? bw / 2 : 0) + 2, y * bh + 2, bw - 4, bh - 4);
  }
}, { repeat: rep });

const woodTex = (a, b, rep) => canvasTex(1024, 512, (c, w, h) => {
  const r = rng(47);
  c.fillStyle = a; c.fillRect(0, 0, w, h);
  c.strokeStyle = b;
  for (let i = 0; i < 40; i++) {
    c.lineWidth = 1 + r() * 3; c.globalAlpha = 0.18 + r() * 0.32;
    const y = r() * h;
    c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + r() * 20 - 10, w * 0.7, y + r() * 20 - 10, w, y); c.stroke();
  }
  c.globalAlpha = 1; c.fillStyle = "rgba(0,0,0,.34)";
  for (let i = 0; i <= 4; i++) c.fillRect(0, (i * h) / 4 - 2, w, 4);
}, { repeat: rep });

const skies = {
  day: ["#7fbde6", "#d9ecf3", "#f7efd8", null],
  golden: ["#7fa4cf", "#f4d0a0", "#f6b97a", null],
  dusk: ["#232a5c", "#7a568f", "#f09a6a", { x: 700, y: 330, r: 17 }],
  night: ["#0f1636", "#26305e", "#50457a", { x: 720, y: 300, r: 20 }],
  morning: ["#8dc4ea", "#e8eff0", "#fbe6c8", null],
};
const skyTex = (s) => canvasTex(1024, 1024, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h * 0.62);
  g.addColorStop(0, s[0]); g.addColorStop(0.62, s[1]); g.addColorStop(1, s[2]);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = rng(5);
  c.fillStyle = "rgba(255,255,255,.3)";
  for (let i = 0; i < 18; i++) {
    const x = r() * w, y = 200 + r() * 360;
    for (let j = 0; j < 7; j++) { c.beginPath(); c.ellipse(x + j * 34 - 90, y + r() * 12, 40 + r() * 34, 10 + r() * 12, 0, 0, TAU); c.fill(); }
  }
  if (s[3]) {
    const m = s[3];
    const gl = c.createRadialGradient(m.x, m.y, m.r * 0.6, m.x, m.y, m.r * 6);
    gl.addColorStop(0, "rgba(255,245,210,.55)"); gl.addColorStop(1, "rgba(255,245,210,0)");
    c.fillStyle = gl; c.fillRect(0, 0, w, h);
    c.fillStyle = "#fbf1cf"; c.beginPath(); c.arc(m.x, m.y, m.r, 0, TAU); c.fill();
  }
});

export const glassMats = [];
function glassMat(seed, kind = 0) {
  const r = rng(seed);
  const draw = (lit) => (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w * 0.4, h);
    if (lit) { g.addColorStop(0, "#f7c977"); g.addColorStop(1, "#d98a3f"); }
    else { g.addColorStop(0, "#5f8fa8"); g.addColorStop(1, "#23404f"); }
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (!lit) {
      c.fillStyle = "rgba(255,255,255,.22)";
      c.beginPath(); c.moveTo(w * 0.1, 0); c.lineTo(w * 0.42, 0); c.lineTo(w * 0.02, h * 0.62); c.lineTo(0, h * 0.5); c.closePath(); c.fill();
    }
    if (kind === 1) {
      c.fillStyle = lit ? "rgba(120,60,20,.6)" : "rgba(10,20,30,.45)";
      for (let i = 0; i < 6; i++) { c.fillRect(w * 0.08 + i * w * 0.15, h * (0.62 + r() * 0.18), w * 0.1, h); }
    }
  };
  const day = canvasTex(256, 384, draw(false));
  const lit = canvasTex(256, 384, draw(true));
  const m = texMat(day, { rough: 0.3, env: 1.0, emissive: "#ffffff", emissiveMap: lit, ei: 0 });
  glassMats.push(m);
  return m;
}

function signTex(text, bg, fg, font = "800 120px PlayfairLocal") {
  return canvasTex(1024, 180, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = fg; c.lineWidth = 5; c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = fg; c.font = font; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(text, w / 2, h / 2 + 8);
  });
}
const faceBox = (w, h, d, tex, side = "#3a2a1c") => {
  const s = mat(side);
  return new THREE.Mesh(G.box(w, h, d, 0), [s, s, s, s, texMat(tex, { rough: 0.7 }), s]);
};

const ZF = -4.5;
function facade(parent, o) {
  const { x, w, h, wall, trim = "#efe3c8", awn, sign, signBg = "#20392f", signFg = "#f3dfae", seed, door = "#37544f", brick } = o;
  const r = rng(seed);
  const g = at(group(parent), x, 0, ZF);
  const wallMat = brick ? texMat(brickTex(wall, [w / 2.2, h / 2.2]), { rough: 0.92 }) : mat(wall, { rough: 0.92 });
  g.add(at(M(G.box(w, h, 1.3, 0.04), wallMat, { ink: 2.2 }), 0, h / 2, -0.65));
  g.add(at(M(G.box(w + 0.42, 0.36, 1.7, 0.05), mat(trim), { ink: 2.2 }), 0, h + 0.1, -0.55));
  g.add(at(M(G.box(w + 0.1, 0.34, 0.4, 0.04), mat(trim), { ink: 1.8 }), 0, 0.17, 0.06));
  // shop window
  const winW = w * 0.56, winX = -w * 0.16;
  g.add(at(M(G.box(winW + 0.3, 2.55, 0.2, 0.03), mat(trim), { ink: 2 }), winX, 1.75, 0.04));
  const glass = at(new THREE.Mesh(G.plane(winW, 2.25), glassMat(seed + 1, 1)), winX, 1.75, 0.145);
  glass.receiveShadow = true;
  g.add(glass);
  g.add(at(M(G.box(0.07, 2.25, 0.05, 0), mat(trim), { ink: 1.2 }), winX, 1.75, 0.16));
  // door
  const dx = w * 0.32;
  g.add(at(M(G.box(1.45, 3, 0.16, 0.03), mat(trim), { ink: 2 }), dx, 1.5, 0.04));
  g.add(at(M(G.box(1.2, 2.76, 0.18, 0.03), mat(door, { rough: 0.6 }), { ink: 1.8 }), dx, 1.4, 0.07));
  g.add(at(new THREE.Mesh(G.plane(0.74, 1.05), glassMat(seed + 2)), dx, 2.05, 0.17));
  g.add(at(M(G.sph(0.08, 12, 10), brass(), { ink: 1.6 }), dx + 0.44, 1.3, 0.2));
  // sign board
  if (sign) {
    const b = faceBox(w * 0.9, 0.78, 0.12, signTex(sign, signBg, signFg));
    b.castShadow = true;
    g.add(at(b, 0, 3.72, 0.2));
    g.userData.sign = b;
  }
  // awning
  if (awn) {
    const stripe = canvasTex(512, 256, (c, W2, H2) => {
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#f6efdf" : awn; c.fillRect((i * W2) / 8, 0, W2 / 8, H2); }
    });
    const a = M(G.box(winW + 0.9, 0.07, 1.5, 0.02), texMat(stripe, { rough: 0.85 }), { ink: 2 });
    at(a, winX, 3.0, 0.72, 0.5);
    g.add(a);
    g.add(at(M(G.box(winW + 0.9, 0.26, 0.05, 0.015), mat(awn), { ink: 1.6 }), winX, 2.56, 1.38));
  }
  // upper floors
  const n = Math.max(2, Math.floor(w / 2.6));
  for (let f = 0; f < Math.floor((h - 4.6) / 2.4); f++) {
    for (let i = 0; i < n; i++) {
      const wx = -w / 2 + ((i + 0.5) * w) / n, wy = 5.5 + f * 2.5;
      g.add(at(M(G.box(1.24, 1.84, 0.14, 0.02), mat(trim), { ink: 1.8 }), wx, wy, 0.02));
      g.add(at(new THREE.Mesh(G.plane(0.98, 1.56), glassMat(seed + 10 + i + f * 7)), wx, wy, 0.1));
      g.add(at(M(G.box(0.05, 1.56, 0.03, 0), mat(trim), { ink: 0.8 }), wx, wy, 0.115));
      if (r() > 0.45) {
        const box2 = at(M(G.box(1.2, 0.2, 0.32, 0.03), mat("#7a4a25"), { ink: 1.6 }), wx, wy - 1.0, 0.2);
        g.add(box2);
        for (let k = 0; k < 4; k++) g.add(at(M(G.sph(0.14, 10, 8), mat(["#c8503f", "#e8b73e", "#d97aa0", "#6f9c4e"][k % 4]), { ink: 1.2 }), wx - 0.42 + k * 0.28, wy - 0.84, 0.22));
      }
    }
  }
  return g;
}

function lampPost(parent, x, z, lamps) {
  const g = at(group(parent), x, 0, z);
  const iron = mat("#20302c", { rough: 0.5 });
  g.add(at(M(G.cyl(0.11, 0.17, 0.6, 14), iron, { ink: 2 }), 0, 0.3, 0));
  g.add(at(M(G.cyl(0.055, 0.075, 4.3, 12), iron, { ink: 2 }), 0, 2.45, 0));
  g.add(at(M(G.cyl(0.26, 0.17, 0.08, 6), iron, { ink: 1.8 }), 0, 4.62, 0));
  const lens = new THREE.MeshStandardMaterial({ color: "#f6e7b4", emissive: "#ffc56a", emissiveIntensity: 0, roughness: 0.3 });
  lamps.push(lens);
  g.add(at(M(G.cyl(0.26, 0.17, 0.62, 6), lens, { ink: 1.6 }), 0, 4.98, 0));
  g.add(at(M(G.cyl(0.05, 0.34, 0.26, 6), iron, { ink: 1.8 }), 0, 5.42, 0));
  return g;
}

export function buildTown() {
  const root = group(scene);
  const T = { root, lamps: [] };
  // ground
  const street = new THREE.Mesh(G.plane(240, 60), texMat(cobbleTex([44, 11]), { rough: 0.92 }));
  at(street, 10, -0.18, 18, -Math.PI / 2);
  street.receiveShadow = true;
  root.add(street);
  const walk = new THREE.Mesh(G.box(240, 0.2, 7.5, 0), texMat(tileTex([60, 2]), { rough: 0.9 }));
  at(walk, 10, -0.1, -0.75);
  walk.receiveShadow = true;
  root.add(walk);
  root.add(at(M(G.box(240, 0.26, 0.26, 0.02), mat("#a8a292"), { ink: 1.5 }), 10, -0.13, 3.05));
  // far side of the street
  const walk2 = at(new THREE.Mesh(G.box(240, 0.2, 7.5, 0), texMat(tileTex([60, 2]), { rough: 0.9 })), 10, -0.1, 20);
  walk2.receiveShadow = true;
  root.add(walk2);

  // skies
  T.skies = {};
  const skyGeo = new THREE.SphereGeometry(420, 32, 20);
  T.sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false }));
  T.sky.frustumCulled = false;
  T.sky.rotation.y = 0.3;
  root.add(T.sky);
  for (const [k, v] of Object.entries(skies)) T.skies[k] = skyTex(v);

  // hills
  const hillCol = ["#6f8fa3", "#7fa083", "#688a6d"];
  for (let i = 0; i < 3; i++) {
    for (let k = -3; k <= 3; k++) {
      const h = at(new THREE.Mesh(G.sph(46, 20, 12), mat(hillCol[i], { rough: 1 })), 80 + i * 22, -14 + i * 3, k * 44 + i * 16);
      h.scale.set(1, 0.72, 1);
      root.add(h);
    }
  }

  // north row, west to east
  facade(root, { x: -26, w: 9, h: 8.8, wall: "#b65b45", brick: true, awn: "#2f7f79", sign: "FLOUR & CO", seed: 101 });
  facade(root, { x: -35.2, w: 9, h: 7.6, wall: "#d8b164", awn: "#a8483a", sign: "HAT SHOP", signBg: "#5a2f3a", seed: 102, door: "#7a2f2f" });
  facade(root, { x: 12, w: 7.6, h: 8.2, wall: "#7fa49c", awn: "#d9a441", sign: "BOOKS", signBg: "#27323f", seed: 103, door: "#8a5a30" });
  facade(root, { x: 19.9, w: 8, h: 9.6, wall: "#e2c9a0", awn: "#6a4a78", sign: "BAKERY", signBg: "#6a2c1f", seed: 104 });
  facade(root, { x: 28, w: 8, h: 8, wall: "#a8513d", brick: true, awn: "#d7c7a0", sign: "TAILOR", signBg: "#1f3b37", seed: 105, door: "#33445f" });

  // the clockmaker's shop
  const shop = facade(root, { x: 4, w: 7.4, h: 8.6, wall: "#d7a84d", awn: "#a8483a", sign: "THE CLOCK MENDER", signBg: "#2a3f35", seed: 106, door: "#8c3a2c" });
  T.shop = shop;
  T.doorX = 4 + 7.4 * 0.32;
  // round bracket clock, the halo in the street shot
  const bracket = at(group(root), 0.65, 5.15, ZF + 1.15);
  T.clockSign = bracket;
  const bigSign = new Clock({ r: 1.0, style: 1, frame: "#2a3f35", depth: 0.2, ink: 3 });
  bigSign.set(10, 10);
  bracket.add(bigSign.g);
  T.bigSign = bigSign;
  root.add(at(M(G.box(0.1, 0.1, 1.4, 0.02), mat("#20302c"), { ink: 1.6 }), 0.65, 6.3, ZF + 0.55));
  root.add(at(M(G.cyl(0.03, 0.03, 0.2, 8), mat("#20302c"), { ink: 1 }), 0.65, 6.2, ZF + 1.15));

  // hanging FREE sign
  const hang = at(group(root), T.doorX, 3.55, ZF + 1.1);
  T.freeSign = hang;
  const freeTex = canvasTex(1024, 760, (c, w, h) => {
    c.fillStyle = "#f3e6c4"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#2a3f35"; c.lineWidth = 16; c.strokeRect(26, 26, w - 52, h - 52);
    c.fillStyle = "#2a3f35"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = "600 128px OswaldLocal"; c.fillText("CLOCKS MENDED", w / 2, 200);
    c.fillStyle = "#b5302b"; c.font = "800 390px PlayfairLocal"; c.fillText("FREE", w / 2, 500);
  });
  const board = faceBox(1.9, 1.4, 0.12, freeTex, "#5c3519");
  board.castShadow = true;
  T.freeBoard = group(hang, at(board, 0, -0.9, 0));
  for (const s of [-1, 1]) T.freeBoard.add(at(M(G.cyl(0.018, 0.018, 0.5, 8), mat("#2a2622"), { ink: 0 }), s * 0.7, -0.05, 0));
  root.add(at(M(G.box(2.3, 0.08, 0.08, 0.02), mat("#20302c"), { ink: 1.6 }), T.doorX, 3.7, ZF + 1.1));
  root.add(at(M(G.box(0.08, 0.08, 1.1, 0.02), mat("#20302c"), { ink: 1.6 }), T.doorX - 1.1, 3.7, ZF + 0.56));
  root.add(at(M(G.box(0.08, 0.08, 1.1, 0.02), mat("#20302c"), { ink: 1.6 }), T.doorX + 1.1, 3.7, ZF + 0.56));

  // bank
  const bank = at(group(root), -8, 0, ZF);
  T.bank = bank;
  const stone = mat("#e9e0cc", { rough: 0.85 });
  const stoneD = mat("#cfc4ab", { rough: 0.9 });
  bank.add(at(M(G.box(13.4, 10, 1.6, 0.04), stoneD, { ink: 2.4 }), 0, 5, -0.8));
  for (let i = 0; i < 3; i++) bank.add(at(M(G.box(11.5 - i * 0.8, 0.3, 3.2 - i * 0.9, 0.03), stone, { ink: 2 }), 0, 0.15 + i * 0.3, 1.6 - i * 0.45));
  bank.add(at(M(G.box(11.2, 0.5, 2.2, 0.05), stone, { ink: 2.4 }), 0, 7.15, 1.1));
  const banner = faceBox(4.5, 1.1, 0.1, canvasTex(1024, 250, (c, w, h) => {
    c.fillStyle = "#e9e0cc"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#3a2f28"; c.font = "800 172px PlayfairLocal"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("CITY BANK", w / 2, h / 2 + 10);
  }), "#cfc4ab");
  bank.add(at(banner, 0, 7.95, 2.16));
  bank.add(at(M(G.box(11, 1.3, 2, 0.05), stone, { ink: 2.2 }), 0, 7.95, 1.1));
  const ped = M(G.extrude("pediment", () => {
    const s = new THREE.Shape(); s.moveTo(-6, 0); s.lineTo(6, 0); s.lineTo(0, 2.2); s.closePath(); return s;
  }, { depth: 2.2, bevelEnabled: false }), stone, { ink: 2.6 });
  bank.add(at(ped, 0, 8.6, 0));
  for (const cx of [-4.6, -2.3, 2.3, 4.6]) {
    bank.add(at(M(G.cyl(0.42, 0.5, 5.9, 28), stone, { ink: 2.4 }), cx, 3.95, 1.5));
    bank.add(at(M(G.box(1.2, 0.3, 1.2, 0.04), stone, { ink: 2 }), cx, 1.02, 1.5));
    bank.add(at(M(G.box(1.2, 0.28, 1.2, 0.04), stone, { ink: 2 }), cx, 6.86, 1.5));
  }
  // bank door: the leaves swing for the empty-square shot
  bank.add(at(M(G.box(3.2, 4.5, 0.2, 0.03), mat("#6b4a2a"), { ink: 2 }), 0, 3.15, 0.02));
  T.bankDoors = [];
  for (const s of [-1, 1]) {
    const pivot = at(group(bank), s * 1.38, 0, 0.14);
    const leaf = at(M(G.box(1.36, 4.1, 0.12, 0.025), mat("#2f4a44", { rough: 0.5 }), { ink: 2 }), -s * 0.68, 3.0, 0);
    pivot.add(leaf);
    leaf.add(at(M(G.box(0.9, 1.3, 0.04, 0.02), mat("#284039"), { ink: 1.2 }), 0, 0.9, 0.07));
    leaf.add(at(M(G.box(0.9, 1.3, 0.04, 0.02), mat("#284039"), { ink: 1.2 }), 0, -0.9, 0.07));
    leaf.add(at(M(G.tor(0.11, 0.025, 8, 20), brass(), { ink: 1.4 }), -s * -0.45, 0.05, 0.1));
    T.bankDoors.push(pivot);
  }
  for (const wx of [-5.6, 5.6]) {
    bank.add(at(M(G.box(1.4, 2.8, 0.14, 0.02), stone, { ink: 2 }), wx, 3.6, 0.02));
    bank.add(at(new THREE.Mesh(G.plane(1.1, 2.5), glassMat(150 + wx | 0)), wx, 3.6, 0.1));
    for (let b = -2; b <= 2; b++) bank.add(at(M(G.cyl(0.02, 0.02, 2.5, 6), mat("#2a2a2a"), { ink: 0.6 }), wx + b * 0.22, 3.6, 0.15));
  }

  // church tower at the east end of the street, dial facing west
  const tower = at(group(root), 46, 0, 8);
  T.tower = tower;
  const towerStone = texMat(brickTex("#b9a78a", [4, 14]), { rough: 0.95 });
  tower.add(at(M(G.box(10, 30, 10, 0.06), towerStone, { ink: 3 }), 0, 15, 0));
  tower.add(at(M(G.box(11, 0.7, 11, 0.06), mat("#e5dbc4"), { ink: 2.6 }), 0, 19, 0));
  tower.add(at(M(G.box(11, 0.7, 11, 0.06), mat("#e5dbc4"), { ink: 2.6 }), 0, 30, 0));
  tower.add(at(M(G.cyl(0.05, 7.6, 11, 4), mat("#31405c", { rough: 0.6 }), { ink: 3 }), 0, 36, 0, 0, Math.PI / 4));
  tower.add(at(M(G.sph(0.42, 14, 10), brass(), { ink: 2 }), 0, 41.8, 0));
  for (const y of [14, 8]) {
    const arch = at(M(G.box(0.1, 3.4, 1.8, 0.02), mat("#2b2632"), { ink: 1.8 }), -5.03, y, 0);
    tower.add(arch);
  }
  // dial group: local +z faces west
  const dialG = at(group(tower), -5, 24.6, 0, 0, -Math.PI / 2);
  T.dialG = dialG;
  const big = new Clock({ r: 3.7, style: 0, frame: "#e5dbc4", depth: 0.5, ink: 3.5 });
  dialG.add(big.g);
  T.towerClock = big;
  // red wedge for the twenty missing minutes
  T.wedge = at(new THREE.Mesh(G.circle(3.5, 8), new THREE.MeshStandardMaterial({ color: "#d4322c", emissive: "#d4322c", emissiveIntensity: 0.55, transparent: true, opacity: 0.7, depthWrite: false })), 0, 0, 0.29);
  dialG.add(T.wedge);
  T.wedge.visible = false;

  // rooftops behind the row, for depth in the wide shots
  const rng2 = rng(9);
  const roofG = new THREE.BoxGeometry(1, 1, 1);
  const rooftop = mat("#7d5a4a", { rough: 0.95 });
  const inst = new THREE.InstancedMesh(roofG, rooftop, 46);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 46; i++) {
    const h = 9 + rng2() * 7;
    m4.makeScale(6 + rng2() * 5, h, 6);
    m4.setPosition(-60 + i * 3.1, h / 2, -12 - rng2() * 16);
    inst.setMatrixAt(i, m4);
  }
  inst.castShadow = false;
  root.add(inst);

  // lamps, planters and litter
  for (const lx of [-16.5, -2.9, 10.6, 24]) lampPost(root, lx, 2.3, T.lamps);
  for (const lx of [-1, 16]) lampPost(root, lx, 17, T.lamps);
  for (const [px, pz] of [[-15, -3.6], [-1.2, -3.8], [8.4, -3.8]]) {
    root.add(at(M(G.cyl(0.42, 0.34, 0.6, 18), mat("#a8513d"), { ink: 2 }), px, 0.3, pz));
    for (let k = 0; k < 5; k++) root.add(at(M(G.sph(0.2, 10, 8), mat(k % 2 ? "#6f9c4e" : "#527a3c"), { ink: 1.4 }), px + Math.cos(k * 1.3) * 0.2, 0.75 + (k % 3) * 0.1, pz + Math.sin(k * 1.3) * 0.2));
  }
  const litter = rng(61);
  for (let i = 0; i < 90; i++) {
    const c = ["#e8c14d", "#d2644a", "#c9c0ae", "#5f8fa8"][i % 4];
    const leaf = at(new THREE.Mesh(G.plane(0.11 + litter() * 0.1, 0.05 + litter() * 0.05), mat(c, { rough: 1 })), -30 + litter() * 70, 0.012, -4 + litter() * 6.8, -Math.PI / 2, 0, litter() * 6);
    root.add(leaf);
  }
  // sliding shadow for the empty-square shot
  T.sneak = new THREE.Mesh(G.plane(6.4, 9.6), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, opacity: 0, fog: false,
    map: canvasTex(512, 768, (c, w, h) => {
      // side-on figure walking left: head, loupe pushed out in front, a tool bag behind
      c.filter = "blur(9px)"; c.fillStyle = "#06060c";
      c.beginPath(); c.ellipse(w * 0.52, h * 0.27, 104, 112, 0, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(w * 0.34, h * 0.215); c.lineTo(w * 0.27, h * 0.205); c.lineTo(w * 0.27, h * 0.285); c.lineTo(w * 0.34, h * 0.275); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(w * 0.34, h * 0.42); c.lineTo(w * 0.68, h * 0.42); c.lineTo(w * 0.8, h); c.lineTo(w * 0.22, h); c.closePath(); c.fill();
      rr(c, w * 0.72, h * 0.62, 126, 118, 16); c.fill();
      c.fillRect(w * 0.6, h * 0.5, 120, 14);
      c.strokeStyle = "#06060c"; c.lineWidth = 12;
      c.beginPath(); c.arc(w * 0.84, h * 0.61, 34, Math.PI, 0); c.stroke();
    }),
  }));
  at(T.sneak, 0, 4.4, 0.32);
  bank.add(T.sneak);
  T.setLit = (v) => {
    glassMats.forEach((m) => (m.emissiveIntensity = v * 1.5));
    T.lamps.forEach((m, i) => (m.emissiveIntensity = (Array.isArray(v) ? v[i] : v) * 5));
  };
  T.setLamp = (values) => T.lamps.forEach((m, i) => (m.emissiveIntensity = values(i) * 5));
  return T;
}

export function buildWorkshop(X) {
  const root = at(group(scene), X, 0, 0);
  const W2 = { root, X };
  const floor = new THREE.Mesh(G.plane(30, 20), texMat(woodTex("#7a4f2c", "#3f2614", [3, 3]), { rough: 0.8 }));
  at(floor, 0, 0, 2, -Math.PI / 2);
  floor.receiveShadow = true;
  root.add(floor);
  const wallTex = canvasTex(512, 512, (c, w) => {
    c.fillStyle = "#3c7a72"; c.fillRect(0, 0, w, w);
    c.fillStyle = "#336a63";
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      c.beginPath(); c.arc((x + (y % 2) * 0.5 + 0.25) * 64, (y + 0.5) * 64, 13, 0, TAU); c.fill();
    }
  }, { repeat: [6, 3] });
  const back = new THREE.Mesh(G.plane(30, 11), texMat(wallTex, { rough: 0.9 }));
  at(back, 0, 5.5, -3.5);
  back.receiveShadow = true;
  root.add(back);
  root.add(at(M(G.box(30, 1.5, 0.12, 0.02), mat("#6b4526"), { ink: 2 }), 0, 0.75, -3.42));
  // warm window light on the left
  const side = at(new THREE.Mesh(G.plane(24, 11), texMat(wallTex, { rough: 0.9 })), -8, 5.5, 2, 0, Math.PI / 2);
  root.add(side);
  const side2 = at(new THREE.Mesh(G.plane(24, 11), texMat(wallTex, { rough: 0.9 })), 8, 5.5, 2, 0, -Math.PI / 2);
  root.add(side2);
  // bench
  const benchWood = texMat(woodTex("#a06b3a", "#5b3a1c", [2, 1]), { rough: 0.6 });
  root.add(at(M(G.box(9, 0.22, 3, 0.04), benchWood, { ink: 3 }), 0, 1.0, 0.1));
  for (const bx of [-4, 4]) root.add(at(M(G.box(0.3, 1, 2.4, 0.03), mat("#6b4526"), { ink: 2.4 }), bx, 0.45, 0.1));
  const felt = canvasTex(1024, 640, (c, w, h) => {
    c.fillStyle = "#3f8a63"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#e6dfc6"; c.setLineDash([26, 18]); c.lineWidth = 7; c.strokeRect(26, 26, w - 52, h - 52);
  });
  const mat3 = new THREE.Mesh(G.box(5, 0.03, 2.6, 0), [mat("#2f6b4c"), mat("#2f6b4c"), texMat(felt, { rough: 0.95 }), mat("#2f6b4c"), mat("#2f6b4c"), mat("#2f6b4c")]);
  mat3.receiveShadow = true; mat3.castShadow = true;
  root.add(at(mat3, 0, 1.125, 0.1));
  W2.benchY = 1.14;

  // clocks on the wall
  const r = rng(202);
  const shapes = ["round", "square", "octa", "cuckoo", "round", "octa", "round", "square"];
  const frames = ["#7a4a25", "#3b2618", "#8a5a30", "#a65f2e", "#4f6a57", "#2b2f3f", "#c8a064"];
  W2.clocks = [];
  const cols = 5, rows = 6;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const shape = shapes[Math.floor(r() * shapes.length)];
      const c = new Clock({ r: 0.46 + r() * 0.16, style: Math.floor(r() * 5), frame: frames[Math.floor(r() * frames.length)], shape, ink: 3.2 });
      at(c.g, -3.1 + i * 1.55 + (j % 2) * 0.3 + r() * 0.1, 2.0 + j * 1.5 + r() * 0.12, -3.33);
      c.seed = r() * 100;
      root.add(c.g);
      W2.clocks.push(c);
    }
  }
  // hooks and shelf
  root.add(at(M(G.box(6.5, 0.14, 0.5, 0.02), mat("#6b4526"), { ink: 2 }), -2, 1.6, -3.2));
  for (let i = 0; i < 6; i++) root.add(at(M(G.cyl(0.16, 0.16, 0.4, 12), mat(["#b5302b", "#d9a441", "#527a3c"][i % 3]), { ink: 2 }), -4.6 + i * 1, 1.87, -3.2));

  // lamp arm over the bench
  const lamp = at(group(root), -3.2, 1.1, -0.6);
  lamp.add(at(M(G.cyl(0.3, 0.34, 0.1, 18), mat("#2a4a44"), { ink: 2.4 }), 0, 0.05, 0));
  lamp.add(at(M(G.cyl(0.04, 0.04, 2.0, 10), mat("#2a4a44"), { ink: 1.6 }), 0, 1, 0));
  lamp.add(at(M(G.cyl(0.14, 0.5, 0.44, 20), mat("#2a7a6a"), { ink: 2.4 }), 0.24, 2.1, 0.1, 0.2, 0, -0.2));

  // bench props
  const B = W2.benchY;
  W2.watch1 = new PocketWatch({ r: 0.5, style: 0 });
  W2.watch2 = new PocketWatch({ r: 0.5, style: 1 });
  W2.watch3 = new PocketWatch({ r: 0.62, style: 0 });
  for (const w of [W2.watch1, W2.watch2, W2.watch3]) { w.g.rotation.x = -Math.PI / 2 + 0.03; root.add(w.g); }
  W2.tagDay = makeTag("DAY", "#fff0c4");
  W2.tagNight = makeTag("NIGHT", "#d7e2ff");
  for (const t of [W2.tagDay, W2.tagNight]) { t.rotation.x = -Math.PI / 2; root.add(t); }
  W2.coin = makeCoin(0.26);
  root.add(W2.coin);
  W2.armCust = makeArm(-1, { cuff: "#3f6fa8" });
  W2.armKeep = makeArm(1, { cuff: "#e9dfc7" });
  W2.armTool = makeArm(1, { cuff: "#e9dfc7" });
  root.add(W2.armCust, W2.armKeep, W2.armTool);
  W2.driver = makeScrewdriver();
  root.add(W2.driver);
  const gearM = brass();
  W2.gears = [];
  const gr = rng(404);
  for (let i = 0; i < 12; i++) {
    const R = 0.1 + gr() * 0.14;
    const m = M(gearGeo(`b${i}`, R, 9 + Math.floor(gr() * 7), R * 0.3), gearM, { ink: 2.2 });
    at(m, -1.9 + gr() * 3.9, B + 0.02, -0.95 + gr() * 0.35, -Math.PI / 2, 0, gr() * 6);
    root.add(m);
  }
  // loose clocks waiting on the bench edge
  for (const [bx, bz, s] of [[3.6, -0.7, 2], [-2.6, 0.95, 3]]) {
    const c = new Clock({ r: 0.42, style: s, frame: "#8a5a30", ink: 3 });
    at(c.g, bx, B + 0.05, bz, -Math.PI / 2, 0, 0.5);
    root.add(c.g);
  }
  return W2;
}

export function buildVault(X) {
  const root = at(group(scene), X, 0, 0);
  const V = { root, X };
  const steelW = canvasTex(1024, 1024, (c, w) => {
    c.fillStyle = "#7a8690"; c.fillRect(0, 0, w, w);
    c.strokeStyle = "#596570"; c.lineWidth = 6;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(0, i * 256); c.lineTo(w, i * 256); c.stroke(); c.beginPath(); c.moveTo(i * 256, 0); c.lineTo(i * 256, w); c.stroke(); }
    c.fillStyle = "#566069";
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) for (const [a, b] of [[20, 20], [236, 20], [20, 236], [236, 236]]) { c.beginPath(); c.arc(x * 256 + a, y * 256 + b, 9, 0, TAU); c.fill(); }
  }, { repeat: [3, 3] });
  const floor = new THREE.Mesh(G.plane(40, 30), texMat(tileTex([6, 4]), { rough: 0.7 }));
  at(floor, 0, 0, -2, -Math.PI / 2);
  floor.receiveShadow = true;
  root.add(floor);
  const wallM = texMat(steelW, { rough: 0.6, metal: 0.25 });
  // front wall with round opening
  const wallShape = () => {
    const s = new THREE.Shape(); s.moveTo(-12, 0); s.lineTo(12, 0); s.lineTo(12, 12); s.lineTo(-12, 12); s.closePath();
    const h = new THREE.Path(); h.absarc(0, 3.2, 2.9, 0, TAU, true); s.holes.push(h); return s;
  };
  const front = new THREE.Mesh(G.extrude("vaultfront", wallShape, { depth: 1.0, bevelEnabled: false, curveSegments: 48 }), mat("#7a8690", { rough: 0.55, metal: 0.3 }));
  front.receiveShadow = true;
  at(front, 0, 0, -1.0);
  root.add(front);
  root.add(at(M(G.tor(2.95, 0.22, 16, 72), steel(), { ink: 3 }), 0, 3.2, 0.04));
  // room behind
  const wall2 = texMat(steelW.clone(), { rough: 0.6, metal: 0.25 });
  wall2.map.repeat.set(1.2, 1.4);
  wall2.map.needsUpdate = true;
  root.add(at(new THREE.Mesh(G.plane(24, 12), (() => { const m = wallM; m.map.repeat.set(6, 3); return m; })()), 0, 6, -10));
  const ls = at(new THREE.Mesh(G.plane(10, 12), wall2), -5.5, 6, -5.5, 0, Math.PI / 2); root.add(ls);
  const rs = at(new THREE.Mesh(G.plane(10, 12), wall2), 5.5, 6, -5.5, 0, -Math.PI / 2); root.add(rs);
  const ceil = at(new THREE.Mesh(G.plane(12, 10), mat("#59636d")), 0, 8, -5.5, Math.PI / 2); root.add(ceil);
  // the warm lobby seen through the open door
  const lobby = at(new THREE.Mesh(G.plane(40, 14), mat("#d9bd8c", { rough: 0.9 })), 0, 7, 11, 0, Math.PI);
  lobby.receiveShadow = true;
  root.add(lobby);
  for (const lx of [-7.5, -2.6, 2.6, 7.5]) root.add(at(M(G.cyl(0.55, 0.62, 12, 24), mat("#efe3c8"), { ink: 2.2 }), lx, 6, 9.5));
  // shelves: empty on purpose, lining the aisle
  V.shelves = [];
  const shelfM = mat("#c5ccd3", { rough: 0.45, metal: 0.35 });
  for (const sx of [-1, 1]) {
    for (let f = 0; f < 4; f++) {
      root.add(at(M(G.box(1.0, 0.09, 6.6, 0.02), shelfM, { ink: 2.2 }), sx * 2.1, 1.2 + f * 1.45, -5.3));
    }
    for (const z of [-2.1, -5.3, -8.5]) root.add(at(M(G.box(0.1, 6.2, 0.1, 0.015), mat("#59636d"), { ink: 1.2 }), sx * 1.62, 3.1, z));
    root.add(at(new THREE.Mesh(G.plane(6.6, 6.4), mat("#6a7680", { rough: 0.7 })), sx * 2.62, 3.2, -5.3, 0, -sx * Math.PI / 2));
  }
  for (let f = 0; f < 4; f++) root.add(at(M(G.box(8.6, 0.09, 1, 0.02), shelfM, { ink: 2.2 }), 0, 1.2 + f * 1.45, -9.4));
  for (const x of [-3.6, 3.6]) root.add(at(M(G.box(0.1, 6.2, 0.1, 0.015), mat("#59636d"), { ink: 1.2 }), x, 3.1, -8.95));
  // the note and its gear paperweight, on the middle back shelf
  V.noteY = 1.2 + 1 * 1.45 + 0.05;
  V.note = makeNote();
  at(V.note, 0, V.noteY, -9.32, -Math.PI / 2, 0, -0.06);
  V.note.scale.setScalar(0.56);
  root.add(V.note);
  const gear = M(gearGeo("pw", 0.13, 11, 0.04), brass(), { ink: 2.6 });
  at(gear, 0.29, V.noteY + 0.01, -9.46, -Math.PI / 2, 0, 0.4);
  root.add(gear);
  // the door
  const pivot = at(group(root), 3.05, 3.2, 0.1);
  V.doorPivot = pivot;
  const door = at(group(pivot), -3.05, 0, 0);
  const sideM = mat("#8d97a1", { rough: 0.4, metal: 0.6, env: 1 });
  door.add(at(M(G.cyl(2.86, 2.86, 0.8, 72), sideM, { ink: 4 }), 0, 0, 0.45, Math.PI / 2));
  door.add(at(M(G.tor(2.45, 0.1, 10, 64), steel(), { ink: 2.2 }), 0, 0, 0.87));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    door.add(at(M(G.sph(0.13, 12, 10), steel(), { ink: 2 }), Math.cos(a) * 2.45, Math.sin(a) * 2.45, 0.92));
  }
  const wheel = at(group(door), 0, 0, 1.0);
  V.wheel = wheel;
  wheel.add(M(G.cyl(0.42, 0.42, 0.3, 28), brass(), { ink: 2.6 }).rotateX(Math.PI / 2));
  wheel.add(at(M(G.tor(1.22, 0.1, 12, 48), brass(), { ink: 3 }), 0, 0, 0.15));
  for (let i = 0; i < 3; i++) wheel.add(at(M(G.box(2.5, 0.14, 0.14, 0.03), brass(), { ink: 2.4 }), 0, 0, 0.12, 0, 0, (i / 3) * Math.PI));
  root.add(at(M(G.box(0.7, 1.6, 0.9, 0.05), steel(), { ink: 3 }), 3.1, 3.2, 0.45));
  return V;
}

// A neutral room any story can start from. Returns { root, X, wallZ, width, depth, height }.
export function buildStage({ x = 0, floor = "#a98a63", wall = "#e3d3b5", trim = "#6b4526", width = 16, depth = 12, height = 8, sign = null } = {}) {
  const root = at(group(scene), x, 0, 0);
  const wallZ = -depth / 2;
  const plane = (w, h, color, px, py, pz, rx = 0, ry = 0) => {
    const m = new THREE.Mesh(G.plane(w, h), mat(color, { rough: 0.92 }));
    at(m, px, py, pz, rx, ry);
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  plane(width * 3, depth * 3, floor, 0, 0, 0, -Math.PI / 2);
  plane(width * 3, height, wall, 0, height / 2, wallZ);
  plane(depth * 3, height, wall, -width, height / 2, 0, 0, Math.PI / 2);
  plane(depth * 3, height, wall, width, height / 2, 0, 0, -Math.PI / 2);
  plane(width * 3, height, wall, 0, height / 2, depth * 1.4, 0, Math.PI); // reverse shots never see the void
  root.add(at(M(G.box(width * 3, 0.5, 0.18, 0.03), mat(trim), { ink: 2.5 }), 0, 0.25, wallZ + 0.09));
  if (sign) {
    const tex = canvasTex(1024, 256, (c, w, h) => {
      c.fillStyle = "#fff7df"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#3a2a1c"; c.font = "600 128px OswaldLocal"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(sign, w / 2, h / 2 + 6);
    });
    // narrow and low enough to stay inside a 9:16 wide shot
    const signY = height * 0.55;
    root.add(at(M(G.box(3.2, 0.95, 0.1, 0.04), mat(trim), { ink: 3 }), 0, signY, wallZ + 0.06));
    const face = new THREE.Mesh(G.plane(3.0, 0.75), texMat(tex, { rough: 0.8 }));
    root.add(at(face, 0, signY, wallZ + 0.12));
  }
  return { root, X: x, wallZ, width, depth, height };
}

export function buildCalendar(X) {
  const root = at(group(scene), X, 0, 0);
  const C = { root };
  const wall = new THREE.Mesh(G.plane(14, 14), mat("#c9a877", { rough: 0.95 }));
  at(wall, 0, 2, -0.2);
  wall.receiveShadow = true;
  root.add(wall);
  const page = (day, num, ink) => canvasTex(900, 1100, (c, w, h) => {
    c.fillStyle = "#fbf6e9"; c.fillRect(0, 0, w, h);
    c.fillStyle = ink; c.fillRect(0, 0, w, 230);
    c.fillStyle = "#fbf6e9"; c.font = "600 158px OswaldLocal"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(day, w / 2, 120);
    c.fillStyle = ink; c.font = "800 610px PlayfairLocal"; c.fillText(num, w / 2, 650);
  });
  const paper = mat("#fbf6e9");
  const mk = (tex) => {
    const m = new THREE.Mesh(G.box(2, 2.44, 0.012, 0), [paper, paper, paper, paper, texMat(tex, { rough: 0.9 }), paper]);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };
  root.add(at(M(G.box(2.3, 3.2, 0.1, 0.03), mat("#6b4526"), { ink: 3.5 }), 0, 2, -0.1));
  root.add(at(mk(page("FRIDAY", "13", "#b5302b")), 0, 1.72, 0.02));
  C.flip = at(group(root), 0, 2.96, 0.06);
  C.flip.add(at(mk(page("THURSDAY", "12", "#2a3f35")), 0, -1.24, 0));
  root.add(at(M(G.box(2.3, 0.42, 0.2, 0.05), mat("#b5302b"), { ink: 3.5 }), 0, 3.3, 0.04));
  return C;
}
