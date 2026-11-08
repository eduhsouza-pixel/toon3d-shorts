// Noodle-limbed cartoon cast. A pose is a plain object of numbers, so any
// shot can key it over time and the render stays seek-safe.
import { THREE, M, mat, G, at, group, canvasTex, brass, INK, clamp, wob } from "./engine.js";

const SKIN = "#f5f2ea";
const V = THREE.Vector3;

export class Noodle {
  constructor(parent, radius, seg = 14, rad = 8) {
    this.seg = seg; this.rad = rad; this.radius = radius;
    const nv = (seg + 1) * rad;
    this.pos = new Float32Array(nv * 3);
    this.nor = new Float32Array(nv * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(this.nor, 3));
    const idx = [];
    for (let s = 0; s < seg; s++)
      for (let r = 0; r < rad; r++) {
        const a = s * rad + r, b = s * rad + ((r + 1) % rad), c = a + rad, d = b + rad;
        idx.push(a, c, b, b, c, d);
      }
    geo.setIndex(idx);
    this.geo = geo;
    this.mesh = new THREE.Mesh(geo, mat(INK, { rough: 0.6 }));
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
  update(a, c, b) {
    const { seg, rad, radius, pos, nor } = this;
    const p = new V(), t = new V(), n = new V(), bi = new V();
    const up = new V(0.31, 0.77, 0.56);
    for (let s = 0; s <= seg; s++) {
      const u = s / seg, m = 1 - u;
      p.set(m * m * a.x + 2 * m * u * c.x + u * u * b.x, m * m * a.y + 2 * m * u * c.y + u * u * b.y, m * m * a.z + 2 * m * u * c.z + u * u * b.z);
      t.set(2 * m * (c.x - a.x) + 2 * u * (b.x - c.x), 2 * m * (c.y - a.y) + 2 * u * (b.y - c.y), 2 * m * (c.z - a.z) + 2 * u * (b.z - c.z)).normalize();
      n.crossVectors(t, up).normalize();
      bi.crossVectors(t, n);
      for (let r = 0; r < rad; r++) {
        const ang = (r / rad) * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang);
        const i = (s * rad + r) * 3;
        const nx = n.x * cs + bi.x * sn, ny = n.y * cs + bi.y * sn, nz = n.z * cs + bi.z * sn;
        pos[i] = p.x + nx * radius; pos[i + 1] = p.y + ny * radius; pos[i + 2] = p.z + nz * radius;
        nor[i] = nx; nor[i + 1] = ny; nor[i + 2] = nz;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
  }
}

export function makeMitten(parent, side = 1, { ink = 4, cuff = "#ffffff" } = {}) {
  const g = group(parent);
  const white = mat("#fbf8f1", { rough: 0.7 });
  const palm = M(G.sph(0.16, 28, 20), white, { ink });
  palm.scale.set(0.98, 1.08, 0.86);
  const thumb = at(M(G.sph(0.07, 18, 14), white, { ink }), side * 0.135, 0.04, 0.05);
  thumb.scale.set(1, 1.3, 1);
  thumb.rotation.z = -side * 0.5;
  const c = at(M(G.tor(0.095, 0.035, 10, 24), mat(cuff, { rough: 0.7 }), { ink: ink * 0.7 }), 0, -0.15, 0, Math.PI / 2);
  g.add(palm, thumb, c);
  return g;
}

function faceTex(spec, ex) {
  const t = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = SKIN;
    c.fillRect(0, 0, w, h);
    const S = w / 2.4;
    c.translate(w / 2, h / 2);
    c.scale(S, S);
    c.lineCap = "round";
    c.lineJoin = "round";
    const ink = "#2a2522";
    const line = (lw, col = ink) => { c.lineWidth = lw; c.strokeStyle = col; };
    const eyeX = 0.3, eyeY = -0.08;

    if (spec.blush) {
      c.fillStyle = "rgba(226,120,120,0.42)";
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.43, 0.13, 0.11, 0.07, 0, 0, 7); c.fill(); }
    }
    for (const s of [-1, 1]) {
      const x = s * eyeX;
      c.fillStyle = ink;
      if (ex.eye === "dot" || ex.eye === "sideL" || ex.eye === "sideR") {
        const dx = ex.eye === "sideL" ? -0.05 : ex.eye === "sideR" ? 0.05 : 0;
        c.beginPath(); c.ellipse(x + dx, eyeY, 0.058, 0.09, 0, 0, 7); c.fill();
        c.fillStyle = "#fff"; c.beginPath(); c.arc(x + dx - 0.015, eyeY - 0.035, 0.016, 0, 7); c.fill();
      } else if (ex.eye === "half") {
        line(0.045); c.beginPath(); c.moveTo(x - 0.1, eyeY); c.lineTo(x + 0.1, eyeY); c.stroke();
        c.beginPath(); c.arc(x, eyeY, 0.06, 0, Math.PI); c.fill();
      } else if (ex.eye === "closed") {
        line(0.04); c.beginPath(); c.moveTo(x - 0.09, eyeY); c.quadraticCurveTo(x, eyeY + 0.05, x + 0.09, eyeY); c.stroke();
      } else if (ex.eye === "arc") {
        line(0.045); c.beginPath(); c.moveTo(x - 0.1, eyeY + 0.03); c.quadraticCurveTo(x, eyeY - 0.1, x + 0.1, eyeY + 0.03); c.stroke();
      } else if (ex.eye === "wide") {
        c.fillStyle = "#fff"; c.beginPath(); c.arc(x, eyeY, 0.16, 0, 7); c.fill();
        line(0.03); c.stroke();
        c.fillStyle = ink; c.beginPath(); c.arc(x, eyeY + 0.01, 0.05, 0, 7); c.fill();
      }
      // brows
      const [bl, br] = ex.brow;
      const dy = s < 0 ? bl : br;
      const by = eyeY - 0.2 + dy;
      const tilt = (ex.tilt || 0) * s;
      if (spec.brows === "bushy") {
        line(0.11, "#8b877e");
        c.beginPath(); c.moveTo(x - 0.13, by + tilt * 0.13); c.lineTo(x + 0.13, by - tilt * 0.13); c.stroke();
        line(0.024, "#5c5851");
        c.beginPath(); c.moveTo(x - 0.17, by + 0.05 + tilt * 0.13); c.lineTo(x + 0.17, by + 0.05 - tilt * 0.13); c.stroke();
      } else if (spec.brows !== "none") {
        line(spec.brows === "thick" ? 0.07 : 0.04);
        c.beginPath(); c.moveTo(x - 0.12, by + tilt * 0.12); c.lineTo(x + 0.12, by - tilt * 0.12); c.stroke();
      }
    }
    const my = 0.34;
    line(0.045);
    c.fillStyle = "#6e2a2a";
    if (ex.mouth === "smile") { c.beginPath(); c.moveTo(-0.18, my - 0.03); c.quadraticCurveTo(0, my + 0.14, 0.18, my - 0.03); c.stroke(); }
    else if (ex.mouth === "flat") { c.beginPath(); c.moveTo(-0.12, my); c.lineTo(0.12, my); c.stroke(); }
    else if (ex.mouth === "smirk") { c.beginPath(); c.moveTo(-0.14, my + 0.02); c.quadraticCurveTo(0.08, my + 0.05, 0.19, my - 0.08); c.stroke(); }
    else if (ex.mouth === "o") { c.beginPath(); c.ellipse(0, my + 0.04, 0.11, 0.15, 0, 0, 7); c.fill(); c.stroke(); }
    else if (ex.mouth === "grin") {
      c.beginPath(); c.moveTo(-0.22, my - 0.06); c.quadraticCurveTo(0, my + 0.28, 0.22, my - 0.06); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#fff"; c.beginPath(); c.moveTo(-0.17, my - 0.04); c.quadraticCurveTo(0, my + 0.05, 0.17, my - 0.04); c.closePath(); c.fill();
    }
    const mc = spec.mustacheColor || "#55391f";
    if (spec.mustache === "walrus") {
      c.fillStyle = mc; line(0.03);
      c.beginPath(); c.moveTo(0, my - 0.17); c.bezierCurveTo(0.2, my - 0.24, 0.34, my - 0.12, 0.34, my + 0.06);
      c.quadraticCurveTo(0.2, my - 0.03, 0, my - 0.02); c.quadraticCurveTo(-0.2, my - 0.03, -0.34, my + 0.06);
      c.bezierCurveTo(-0.34, my - 0.12, -0.2, my - 0.24, 0, my - 0.17); c.fill(); c.stroke();
    } else if (spec.mustache === "curl") {
      c.fillStyle = mc; line(0.028);
      c.beginPath(); c.moveTo(0, my - 0.14); c.bezierCurveTo(0.16, my - 0.2, 0.3, my - 0.14, 0.4, my - 0.24);
      c.bezierCurveTo(0.42, my - 0.08, 0.22, my + 0.02, 0, my - 0.05); c.bezierCurveTo(-0.22, my + 0.02, -0.42, my - 0.08, -0.4, my - 0.24);
      c.bezierCurveTo(-0.3, my - 0.14, -0.16, my - 0.2, 0, my - 0.14); c.fill(); c.stroke();
    } else if (spec.mustache === "thin") {
      line(0.05, mc); c.beginPath(); c.moveTo(-0.22, my - 0.1); c.quadraticCurveTo(0, my - 0.16, 0.22, my - 0.1); c.stroke();
    }
    // small nose
    line(0.03, "#c9c2b5"); c.beginPath(); c.moveTo(0.02, 0.05); c.quadraticCurveTo(0.08, 0.13, 0, 0.15); c.stroke();
  });
  const rx = (Math.PI * 2) / 2.4, ry = Math.PI / 2.4;
  t.repeat.set(rx, ry);
  t.offset.set(0.5 - 0.5 * rx, 0.5 - 0.5 * ry);
  return t;
}

const EX = {
  neutral: { eye: "dot", brow: [0, 0], mouth: "flat" },
  smile: { eye: "dot", brow: [-0.03, -0.03], mouth: "smile" },
  smug: { eye: "half", brow: [0.07, -0.1], mouth: "smirk" },
  blink: { eye: "closed", brow: [0, 0], mouth: "flat" },
  shock: { eye: "wide", brow: [-0.18, -0.18], tilt: 0.25, mouth: "o" },
  joy: { eye: "arc", brow: [-0.08, -0.08], mouth: "grin" },
  worry: { eye: "dot", brow: [-0.08, -0.08], tilt: 0.45, mouth: "flat" },
  sideL: { eye: "sideL", brow: [0, 0], mouth: "flat" },
  sideR: { eye: "sideR", brow: [0, 0], mouth: "smirk" },
};

export const DEFAULT_POSE = {
  x: 0, y: 0, z: 0, yaw: 0, lean: 0, tilt: 0, bob: 0, squash: 0,
  head: [0, 0, 0],
  armL: [-0.52, 0.2, 0.08], armR: [0.52, 0.2, 0.08], bendL: 0.28, bendR: 0.28,
  footL: [-0.18, 0, 0.03], footR: [0.18, 0, 0.03],
  face: "neutral", loupe: 1,
};

export class Character {
  constructor(spec) {
    this.spec = spec;
    const root = (this.root = new THREE.Group());
    root.scale.setScalar(spec.scale || 1);
    const ink = spec.ink ?? 4.5;
    this.hipY = 0.62;

    this.hips = group(root);
    this.hips.position.y = this.hipY;
    this.torso = group(this.hips);

    // Clothing: a bell of cloth, plus a few cut details per costume.
    const bell = spec.bell || [[0.46, -0.2], [0.45, -0.12], [0.38, 0.32], [0.3, 0.66], [0.24, 0.82], [0.0, 0.86]];
    const id = spec.id;
    const body = M(G.lathe(`body-${id}`, bell, 40), mat(spec.coat, { rough: 0.85 }), { ink });
    body.scale.z = 0.82;
    this.torso.add(body);
    this.dress(spec, ink);

    this.headPivot = group(this.torso);
    this.headPivot.position.y = 0.84;
    this.head = group(this.headPivot);
    this.head.position.y = 0.5;
    this.faces = {};
    for (const k of spec.faces || Object.keys(EX)) {
      this.faces[k] = new THREE.MeshStandardMaterial({ map: faceTex(spec, EX[k]), roughness: 0.74, envMapIntensity: 0.3 });
    }
    this.headMesh = M(G.sph(0.56, 48, 36), this.faces.neutral, { ink: ink * 1.1 });
    this.headMesh.rotation.y = -Math.PI / 2;
    this.headMesh.scale.set(1.0, 0.95, 1.02);
    this.head.add(this.headMesh);
    this.wear(spec, ink);

    const limbs = group(root);
    this.limbs = limbs;
    this.armLN = new Noodle(this.torso, 0.05);
    this.armRN = new Noodle(this.torso, 0.05);
    this.legLN = new Noodle(limbs, 0.062);
    this.legRN = new Noodle(limbs, 0.062);
    this.handL = makeMitten(this.torso, -1, { ink, cuff: spec.cuff || spec.coat });
    this.handR = makeMitten(this.torso, 1, { ink, cuff: spec.cuff || spec.coat });
    const shoe = () => {
      const g = group(limbs);
      const s = at(M(G.sph(0.16, 24, 16), mat(spec.shoe || "#4a2d1c", { rough: 0.55 }), { ink }), 0, 0.09, 0.07);
      s.scale.set(0.95, 0.72, 1.45);
      g.add(s);
      return g;
    };
    this.shoeL = shoe();
    this.shoeR = shoe();
    this.pose(DEFAULT_POSE);
  }

  dress(s, ink) {
    const t = this.torso;
    if (s.outfit === "apron") {
      const apron = M(G.lathe(`apron-${s.id}`, [[0.475, -0.19], [0.455, -0.1], [0.395, 0.32], [0.31, 0.62]], 28, -1.0, 2.0), mat("#8a5a30", { rough: 0.7 }), { ink: ink * 0.8 });
      apron.scale.z = 0.86;
      t.add(apron);
      const pocket = at(M(G.box(0.34, 0.2, 0.03, 0.02), mat("#70471f", { rough: 0.7 }), { ink: ink * 0.6 }), 0, 0.12, 0.37, -0.16);
      t.add(pocket);
      for (const sx of [-1, 1]) {
        const strap = at(M(G.box(0.05, 0.42, 0.04, 0.012), mat("#70471f"), { ink: ink * 0.5 }), sx * 0.15, 0.68, 0.205, -0.42);
        t.add(strap);
      }
      const bow = group(t);
      at(bow, 0, 0.8, 0.2);
      for (const sx of [-1, 1]) {
        const w = at(M(G.sph(0.09, 16, 12), mat("#b5302b", { rough: 0.5 }), { ink: ink * 0.7 }), sx * 0.1, 0, 0);
        w.scale.set(1.15, 0.75, 0.45);
        bow.add(w);
      }
      bow.add(M(G.sph(0.045, 12, 10), mat("#8d2420"), { ink: ink * 0.6 }));
    }
    if (s.outfit === "uniform") {
      const belt = at(M(G.lathe(`belt-${s.id}`, [[0.42, 0], [0.43, 0.05], [0.42, 0.11]], 36), mat("#2a2018", { rough: 0.5 }), { ink: ink * 0.6 }), 0, 0.09, 0);
      belt.scale.z = 0.86;
      t.add(belt);
      t.add(at(M(G.box(0.15, 0.11, 0.05, 0.015), brass(), { ink: ink * 0.6 }), 0, 0.145, 0.355));
      for (const y of [0.33, 0.47, 0.61]) t.add(at(M(G.sph(0.03, 10, 8), brass(), { ink: 2 }), 0, y, 0.335 - (y - 0.33) * 0.26));
      const star = at(M(G.cyl(0.075, 0.075, 0.02, 6), brass(), { ink: 2.2 }), 0.2, 0.55, 0.245, Math.PI / 2 - 0.3);
      t.add(star);
      for (const sx of [-1, 1]) {
        const col = at(M(G.box(0.2, 0.09, 0.14, 0.02), mat(s.trim || "#c9a23c"), { ink: ink * 0.6 }), sx * 0.13, 0.8, 0.13, 0.5, 0, sx * -0.28);
        t.add(col);
      }
    }
    if (s.outfit === "coat") {
      for (const y of [0.15, 0.38]) t.add(at(M(G.sph(0.032, 10, 8), mat("#3a2a1c"), { ink: 2 }), 0.07, y, 0.355 - (y - 0.15) * 0.1));
      for (const sx of [-1, 1]) t.add(at(M(G.box(0.2, 0.3, 0.05, 0.02), mat(s.trim || s.coat), { ink: ink * 0.7 }), sx * 0.12, 0.7, 0.18, -0.5, 0, sx * -0.3));
    }
    if (s.outfit === "dress") {
      const hem = at(M(G.lathe(`hem-${s.id}`, [[0.47, 0], [0.5, 0.05], [0.46, 0.11]], 36), mat(s.trim || "#f4f0e6"), { ink: ink * 0.6 }), 0, -0.23, 0);
      hem.scale.z = 0.84;
      t.add(hem);
      t.add(at(M(G.sph(0.06, 14, 10), mat(s.trim || "#f4f0e6"), { ink: ink * 0.6 }), 0, 0.72, 0.21));
    }
  }

  wear(s, ink) {
    const h = this.head;
    if (s.hat === "cap") {
      const crown = at(M(G.lathe(`cap-${s.id}`, [[0.4, 0], [0.44, 0.08], [0.56, 0.19], [0.56, 0.24], [0.28, 0.3], [0, 0.31]], 40), mat(s.capColor || s.coat, { rough: 0.7 }), { ink }), 0, 0.4, 0, -0.08);
      h.add(crown);
      const band = at(M(G.lathe(`band-${s.id}`, [[0.405, 0], [0.42, 0.04], [0.42, 0.08]], 40), mat("#20181a"), { ink: ink * 0.5 }), 0, 0.395, 0, -0.08);
      h.add(band);
      const visor = at(M(G.cyl(0.36, 0.42, 0.04, 32), mat("#20181a", { rough: 0.35 }), { ink: ink * 0.8 }), 0, 0.37, 0.27, 0.32);
      visor.scale.z = 0.72;
      h.add(visor);
      h.add(at(M(G.cyl(0.07, 0.07, 0.02, 6), brass(), { ink: 2 }), 0, 0.52, 0.43, Math.PI / 2 - 0.25));
    }
    if (s.hat === "derby") {
      const brim = at(M(G.cyl(0.74, 0.76, 0.05, 40), mat(s.capColor), { ink }), 0, 0.37, 0, -0.05);
      h.add(brim);
      const dome = at(M(G.lathe(`derby-${s.id}`, [[0.47, 0], [0.47, 0.18], [0.36, 0.38], [0, 0.46]], 40), mat(s.capColor), { ink }), 0, 0.38, 0, -0.05);
      h.add(dome);
      h.add(at(M(G.lathe(`dband-${s.id}`, [[0.48, 0], [0.48, 0.08]], 40), mat("#2a1c18"), { ink: ink * 0.4 }), 0, 0.4, 0, -0.05));
    }
    if (s.hat === "bun") {
      const hair = at(M(G.sph(0.585, 32, 20, ), mat(s.capColor, { rough: 0.6 }), { ink }), 0, 0.2, -0.13);
      hair.scale.set(1, 0.82, 0.9);
      h.add(hair);
      h.add(at(M(G.sph(0.25, 20, 14), mat(s.capColor, { rough: 0.6 }), { ink }), 0, 0.68, -0.18));
    }
    if (s.hat === "flat") {
      const c = at(M(G.sph(0.62, 28, 18), mat(s.capColor, { rough: 0.9 }), { ink }), 0, 0.32, -0.04);
      c.scale.set(1.06, 0.42, 1.06);
      h.add(c);
      h.add(at(M(G.cyl(0.3, 0.34, 0.035, 24), mat(s.capColor), { ink: ink * 0.7 }), 0, 0.29, 0.42, 0.3));
    }
    if (s.hat === "tufts") {
      for (const sx of [-1, 1]) {
        for (const [dx, dy, r] of [[0, 0, 0.17], [0.09, 0.14, 0.13], [0.03, -0.15, 0.13]]) {
          h.add(at(M(G.sph(r, 16, 12), mat("#efece6", { rough: 0.95 }), { ink: ink * 0.75 }), sx * (0.55 + dx), 0.1 + dy, -0.05));
        }
      }
    }
    if (s.loupe) {
      const loupe = group(h);
      this.loupe = loupe;
      at(loupe, 0.17, -0.044, 0.5, 0, 0.26);
      const strap = at(M(G.tor(0.558, 0.024, 8, 60), mat("#3a2a1c"), { ink: 2 }), 0, 0.2, 0, Math.PI / 2 - 0.16);
      strap.scale.set(1.0, 1.02, 1);
      h.add(strap);
      const barrel = at(M(G.cyl(0.22, 0.16, 0.26, 32, 1), brass(), { ink: ink * 0.85 }), 0, 0, 0.12, Math.PI / 2);
      loupe.add(barrel);
      const lip = at(M(G.tor(0.205, 0.03, 10, 36), brass(), { ink: ink * 0.5 }), 0, 0, 0.255);
      loupe.add(lip);
      const lens = at(new THREE.Mesh(G.circle(0.2, 40), new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (c, w) => {
        const g = c.createRadialGradient(w / 2, w / 2, 20, w / 2, w / 2, w / 2);
        g.addColorStop(0, "#fffef8"); g.addColorStop(0.75, "#f0ede2"); g.addColorStop(1, "#b9b09a");
        c.fillStyle = g; c.fillRect(0, 0, w, w);
        c.fillStyle = "#2b2622"; c.beginPath(); c.ellipse(w / 2, w / 2 + 6, 112, 152, 0, 0, 7); c.fill();
        c.fillStyle = "#fff"; c.beginPath(); c.arc(w / 2 - 34, w / 2 - 54, 34, 0, 7); c.fill();
        c.beginPath(); c.arc(w / 2 + 34, w / 2 + 62, 14, 0, 7); c.fill();
      }), roughness: 0.25, envMapIntensity: 1.0 })), 0, 0, 0.27);
      loupe.add(lens);
    }
  }

  place(on = true) {
    this.root.visible = on;
    return this;
  }

  pose(p0) {
    const p = { ...DEFAULT_POSE, ...p0 };
    const { root, hips, torso, head, headPivot } = this;
    root.position.set(p.x, p.y, p.z);
    root.rotation.y = p.yaw;
    root.scale.setScalar(p.scale ?? this.spec.scale ?? 1);
    if (this.loupe) {
      const u = p.loupe;
      this.loupe.position.set(0.17 * (1 - u) + 0.09 * u, -0.044 + 0.49 * u, 0.5 - 0.1 * u);
      this.loupe.rotation.set(-0.5 * u, 0.26 * (1 - u) + 0.12 * u, 0);
      this.loupe.scale.setScalar(1 - 0.34 * u);
    }
    const sq = p.squash;
    hips.position.y = this.hipY + p.bob - Math.max(0, sq) * 0.12;
    hips.scale.set(1 + sq * 0.14, 1 - sq * 0.16, 1 + sq * 0.14);
    torso.rotation.set(p.lean, 0, p.tilt);
    headPivot.rotation.set(p.head[1], p.head[0], p.head[2]);
    head.position.y = 0.5 + Math.max(0, -sq) * 0.05;
    this.headMesh.material = this.faces[p.face] || this.faces.neutral;

    const sh = 0.72;
    const shL = new V(-0.29, sh, 0.0), shR = new V(0.29, sh, 0.0);
    const wL = new V(...p.armL), wR = new V(...p.armR);
    const ctl = (a, b, side, bend) => {
      const m = a.clone().add(b).multiplyScalar(0.5);
      const len = a.distanceTo(b);
      m.add(new V(side * 0.75, -0.55, -0.35).normalize().multiplyScalar(len * bend));
      return m;
    };
    this.armLN.update(shL, ctl(shL, wL, -1, p.bendL), wL);
    this.armRN.update(shR, ctl(shR, wR, 1, p.bendR), wR);
    this.handL.position.copy(wL).add(new V(0, 0.1, 0));
    this.handR.position.copy(wR).add(new V(0, 0.1, 0));

    const ankle = (f) => new V(f[0], f[1] + 0.1, f[2]);
    const hipL = new V(-0.17, this.hipY + p.bob - 0.1, 0), hipR = new V(0.17, this.hipY + p.bob - 0.1, 0);
    const aL = ankle(p.footL), aR = ankle(p.footR);
    this.legLN.update(hipL, hipL.clone().add(aL).multiplyScalar(0.5).add(new V(-0.02, 0, 0.05)), aL);
    this.legRN.update(hipR, hipR.clone().add(aR).multiplyScalar(0.5).add(new V(0.02, 0, 0.05)), aR);
    this.shoeL.position.set(p.footL[0], p.footL[1], p.footL[2]);
    this.shoeR.position.set(p.footR[0], p.footR[1], p.footR[2]);
    this.shoeL.rotation.x = p.footL[3] || 0;
    this.shoeR.rotation.x = p.footR[3] || 0;
    return this;
  }
}

// Blink schedule: seeded, so a character blinks at the same times in every render.
export function blinkAt(t, seed) {
  const period = 2.3 + (seed % 5) * 0.31;
  const local = (t + seed * 0.77) % period;
  return local < 0.09;
}

// Natural standing life on top of a pose: breath, weight shift, unequal arms.
export function idle(t, seed, extra = {}) {
  const breath = Math.sin(t * 2.0 + seed) * 0.012;
  const sway = wob(t, seed, 0.7);
  return {
    bob: breath,
    tilt: sway * 0.025,
    lean: wob(t, seed + 3, 0.6) * 0.018,
    head: [wob(t, seed + 1, 0.9) * 0.1, wob(t, seed + 2, 0.8) * 0.04, sway * 0.03],
    armL: [-0.52 + wob(t, seed + 4, 0.8) * 0.018, 0.2 + wob(t, seed + 5, 0.9) * 0.02, 0.08],
    armR: [0.52 + wob(t, seed + 6, 0.7) * 0.018, 0.2 + wob(t, seed + 7, 1.0) * 0.02, 0.08],
    ...extra,
  };
}

// Walk in place along the character's local +z. phase in cycles.
export function walk(phase, stride = 0.34, lift = 0.16) {
  const a = phase * Math.PI * 2;
  const fz = (x) => Math.sin(x) * stride;
  const fy = (x) => Math.max(0, Math.cos(x)) * lift;
  const roll = (x) => -Math.cos(x) * 0.35;
  return {
    footL: [-0.17, fy(a), 0.03 + fz(a), roll(a)],
    footR: [0.17, fy(a + Math.PI), 0.03 + fz(a + Math.PI), roll(a + Math.PI)],
    bob: Math.abs(Math.cos(a)) * 0.045 - 0.02,
    tilt: Math.sin(a) * 0.05,
    armL: [-0.5, 0.2 + Math.max(0, -Math.sin(a)) * 0.05, 0.08 - Math.sin(a) * 0.32],
    armR: [0.5, 0.2 + Math.max(0, Math.sin(a)) * 0.05, 0.08 + Math.sin(a) * 0.32],
    head: [Math.sin(a) * 0.05, 0, Math.sin(a) * 0.03],
  };
}
export { clamp };
