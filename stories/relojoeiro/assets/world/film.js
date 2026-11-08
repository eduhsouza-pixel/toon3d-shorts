// The film: cast, moods and one function per shot. Change the story here;
// engine.js, rig.js, props.js and sets.js are the reusable production kit.
import { DURATION } from "./config.js";
import { THREE, camera, scene, look, aimShadow, E, key, wob, clamp, lerp, G, at, group } from "./engine.js";
import { Character, idle, walk, makeMitten } from "./rig.js";
import { buildTown, buildWorkshop, buildVault, buildCalendar } from "./sets.js";
import { PocketWatch, Clock } from "./props.js";
import { createFilm, moodSetter, cam, face, MOODS as BASE } from "./director.js";

const SHOPX = 300, VAULTX = 600, CALX = 900;

let T, WS, V, CAL, keeper, dayGuard, nightGuard, folk = [], folkClocks = [];
let dayWatch, nightWatch, fg, coinG, haloRing;

const MOODS = { ...BASE, shop: BASE.interiorWarm, vault: BASE.interiorCool, cal: BASE.wallWarm };
const applyMood = moodSetter(MOODS, (m) => {
  if (m.sky) { T.sky.material.map = T.skies[m.sky]; T.sky.material.needsUpdate = true; }
  T.setLit(m.lit);
});

const shopP = (x, y, z) => [SHOPX + x, y, z];
const vaultP = (x, y, z) => [VAULTX + x, y, z];

function setSets(town, shop, vault, cal) {
  T.root.visible = town; WS.root.visible = shop; V.root.visible = vault; CAL.root.visible = cal;
}

function resetAll() {
  for (const c of [keeper, dayGuard, nightGuard, ...folk]) c.place(false);
  for (const o of [WS.watch1, WS.watch2, WS.watch3]) o.g.visible = false;
  for (const o of [WS.tagDay, WS.tagNight, coinG, WS.armCust, WS.armKeep, WS.armTool, WS.driver, fg.root]) o.visible = false;
  dayWatch.g.visible = nightWatch.g.visible = false;
  folkClocks.forEach((c) => (c.g.visible = false));
  T.wedge.visible = false;
  T.sneak.material.opacity = 0;
  T.bigSign.g.parent.scale.setScalar(1);
  T.bigSign.g.parent.position.set(0.65, 5.15, -3.35);
  T.shop.userData.sign.visible = true;
  T.sky.rotation.y = 0.3;
  haloRing.visible = false;
  T.bankDoors[0].rotation.y = 0; T.bankDoors[1].rotation.y = 0;
  T.towerClock.set(3, 0);
}

function standFolk(c, seed, t, extra) {
  c.place(true).pose({ ...idle(t, seed), face: face("smile", t, seed, c), ...extra });
}

// Shots. t = seconds since the shot started, d = the shot's length.
const S = {
  // "A clockmaker": the eye through the loupe.
  eye(t, d) {
    setSets(false, true, false, false); applyMood("shop");
    WS.watch1.g.visible = false;
    const u = clamp(t / d);
    keeper.place(true).pose({
      ...idle(t, 2), x: SHOPX, z: -2.05, face: t > 0.95 ? "joy" : "smile", loupe: key(t, [[0.8, 0], [1.05, 1, E.back]]),
      lean: key(t, [[0, 0.12], [0.5, 0.1], [0.95, -0.03, E.back]]),
      head: [key(t, [[0, 0.1], [1, -0.08]]), key(t, [[0, 0.12], [0.5, 0.1], [0.95, -0.04, E.back]]), 0.03],
      armL: [-0.42, 0.28, 0.46], armR: [0.3, key(t, [[0, 0.32], [0.9, 0.5]]), 0.5], bendL: 0.3, bendR: 0.25,
    });
    const dist = key(u, [[0, 1.75], [1, 3.35, E.out]]);
    cam([SHOPX + lerp(0.29, 0.04, u), lerp(1.88, 2.05, u), -1.5 + dist], [SHOPX + lerp(0.24, 0.02, u), lerp(1.83, 1.97, u), -1.52], { t, seed: 3, maxR: 15, range: 3, dead: 0.3, fov: 28 });
    aimShadow(SHOPX, 1.5, -1.5, 7);
  },
  // "fixed every clock in town": a queue of people carrying clocks.
  queue(t, d) {
    setSets(true, false, false, false); applyMood("day");
    const u = clamp(t / d);
    const xs = [5.35, 4.1, 2.85, 1.6, 0.35, -0.9];
    folk.forEach((c, i) => {
      const seed = 11 + i * 3;
      const shuffle = Math.max(0, Math.sin((t + i * 0.27) * 5.2)) * 0.05;
      c.place(true).pose({
        ...idle(t, seed), x: xs[i], z: -3.2 + (i % 2) * 0.28, yaw: Math.PI / 2 + (i % 2 ? 0.12 : -0.1), bob: shuffle,
        armL: [-0.32, 0.36, 0.45], armR: [0.32, 0.36, 0.45], bendL: 0.22, bendR: 0.22,
        head: [wob(t, seed, 1) * 0.3, 0.02, 0.04], face: face(i === 4 ? "sideR" in c.faces ? "sideR" : "smile" : "smile", t, seed, c),
      });
      folkClocks[i].g.visible = true;
    });
    cam([10.1 - u * 0.9, 1.72, -1.0], [-1.5, 1.86, -3.9], { t, seed: 5, fov: 24, hh: 0.02, focus: 5.1 - u * 0.5, range: 7, dead: 1.0, maxR: 10 });
    aimShadow(2, 1, -3, 12);
  },
  // "for free."
  free(t, d) {
    setSets(true, false, false, false); applyMood("day");
    T.freeBoard.rotation.x = Math.exp(-t * 2.4) * Math.sin(t * 7.2 + 1.2) * 0.34;
    T.shop.userData.sign.visible = false;
    const u = clamp(t / d);
    const x = T.doorX;
    cam([x + 0.5 - u * 0.2, 1.7 + u * 0.1, 5.6 - u * 0.5], [x + 0.02, 2.5, -3.4], { t, seed: 7, fov: 26, focus: 8.9, maxR: 10, range: 6, dead: 0.8 });
    aimShadow(x, 2, -3, 8);
  },
  // "Wall clocks,": every hand spins and lands on the same minute.
  wall(t, d) {
    setSets(false, true, false, false); applyMood("shop");
    const settle = key(t, [[0, 1], [d * 0.72, 0, E.out]]);
    WS.clocks.forEach((c, i) => {
      const dir = i % 2 ? 1 : -1;
      c.set(10 + settle * dir * (2 + (c.seed % 3)), 10 + settle * dir * (140 + c.seed * 3.1));
    });
    const u = clamp(t / d);
    cam([SHOPX + 0.1 + u * 0.15, 5.55, 11.5 - u * 1.4], [SHOPX + 0.1, 5.5, -3.3], { t, seed: 9, fov: 30, maxR: 2, hh: 0.03 });
    aimShadow(SHOPX, 5, -3, 9);
  },
  // "pocket watches,"
  pocket(t, d) {
    setSets(false, true, false, false); applyMood("shop");
    const w = WS.watch3;
    w.g.visible = true;
    at(w.g, SHOPX + 0.1, WS.benchY + 0.11, 0.05, -Math.PI / 2 + 0.03);
    w.setLid(key(t, [[0, 0.02], [0.08, 0.02], [0.34, 2.0, E.back]]));
    w.set(key(t, [[0.2, 1], [0.8, 3.1, E.out]]), key(t, [[0.2, 0], [0.8, 126, E.out]]));
    const u = clamp(t / d);
    cam([SHOPX + 0.1, WS.benchY + 4.5 - u * 0.6, 1.0 - u * 0.1], [SHOPX + 0.02, WS.benchY + 0.1, 0.05], { t, seed: 11, fov: 28, maxR: 10, range: 1.1, dead: 0.35 });
    aimShadow(SHOPX, 1.2, 0, 3);
  },
  // "even the church tower,": riding the minute hand.
  tower(t, d) {
    setSets(true, false, false, false); applyMood("day");
    const m = key(t, [[0, 47], [0.65, 62, E.out], [0.82, 59, E.sine], [1.05, 60, E.sine]]);
    T.towerClock.set(3, m);
    const L = 3.7 * 0.78;
    const a = (m / 60) * Math.PI * 2;
    const tipZ = 8 + Math.sin(a) * L, tipY = 24.6 + Math.cos(a) * L;
    keeper.place(true).pose({
      scale: 1.7, x: 40.1, y: tipY - 2.72 * 1.7, z: tipZ, yaw: -Math.PI / 2, lean: 0.02, tilt: Math.sin(t * 4.4) * 0.12,
      armL: [-0.14, 2.02, 0.08], armR: [0.14, 2.02, 0.08], bendL: 0.1, bendR: 0.1,
      footL: [-0.22, 0.02 + Math.sin(t * 9) * 0.08, 0.1 + Math.sin(t * 9) * 0.14], footR: [0.22, 0.02 - Math.sin(t * 9) * 0.08, 0.1 - Math.sin(t * 9) * 0.14],
      head: [0.2, -0.16, 0.05], face: t < 0.6 ? "shock" : "joy",
    });
    const u = clamp(t / d);
    cam([26.2 + u * 1.0, 19.2 + u * 0.3, 8.0], [41, 26.0, 8], { t, seed: 13, fov: 25, focus: 16, range: 30, dead: 6, maxR: 4, hh: 0.05 });
    aimShadow(41, 24, 8, 12, 140);
  },
  // "he never charged": a customer's coin is sent back.
  coin(t, d) {
    setSets(false, true, false, false); applyMood("shop");
    const B = WS.benchY;
    coinG.visible = true;
    WS.coin.rotation.set(0, 0.5, 0);
    coinG.rotation.set(0, 0, 0);
    const cx = key(t, [[0, -0.95], [0.34, -0.05, E.out], [0.62, -0.05], [0.96, -0.72, E.io]]);
    at(coinG, SHOPX + cx, B + 0.03, 0.2);
    WS.armCust.visible = true;
    at(WS.armCust, SHOPX + key(t, [[0, -1.9], [0.34, -0.55, E.out], [0.62, -0.55], [0.96, -1.5, E.io]]), B + 0.28, 0.25, Math.PI / 2, 0, -Math.PI / 2);
    WS.armCust.scale.setScalar(1.5);
    WS.armKeep.visible = true;
    at(WS.armKeep, SHOPX + key(t, [[0.38, 1.9], [0.62, 0.45, E.out], [0.96, -0.2, E.io], [1.2, 0.2, E.io]]), B + 0.28, 0.12, -Math.PI / 2, 0, Math.PI / 2);
    WS.armKeep.scale.setScalar(1.5);
    const u = clamp(t / d);
    cam([SHOPX - 0.05, B + 3.9 - u * 0.3, 2.3 - u * 0.15], [SHOPX - 0.05, B + 0.05, 0.1], { t, seed: 15, fov: 26, maxR: 9, range: 1.2, dead: 0.4 });
    aimShadow(SHOPX, 1.2, 0, 3);
  },
  // "a single cent."
  spin(t, d) {
    setSets(false, true, false, false); applyMood("shop");
    const B = WS.benchY;
    coinG.visible = true;
    WS.coin.rotation.set(Math.PI / 2, 0, 0);
    const slow = key(t, [[0, 0], [d, 1, E.lin]]);
    const r = 0.26;
    const tilt = 0.05 + slow * slow * 0.22;
    const spin = t * 24 - t * t * 7;
    coinG.position.set(SHOPX, B + 0.02 + r * Math.cos(tilt), 0.25);
    coinG.rotation.set(0, spin, tilt, "YXZ");
    const u = clamp(t / d);
    cam([SHOPX + 0.04, B + 0.42 - u * 0.04, 2.15 - u * 0.5], [SHOPX, B + 0.27, 0.25], { t, seed: 17, fov: 22, maxR: 16, range: 0.9, dead: 0.25 });
    aimShadow(SHOPX, 1.2, 0, 3);
  },
  // "People called him a saint.": the street clock lines up behind his head.
  saint(t, d) {
    setSets(true, false, false, false); applyMood("golden");
    const sign = T.bigSign.g.parent;
    sign.scale.setScalar(1.75);
    sign.position.set(0.65, 3.35, -3.35);
    haloRing.visible = true;
    haloRing.material.emissiveIntensity = key(t, [[0, 2], [0.6, 4.2]]);
    const phase = t * 1.5 + 0.2;
    const w = walk(phase, 0.24, 0.12);
    const z = -0.2 + t * 0.62;
    keeper.place(true).pose({ ...w, x: 0.65, z, face: face("smile", t, 4, keeper), head: [w.head[0], key(t, [[0, 0.05], [0.8, -0.12]]), w.head[2]] });
    const hy = 1.97 + w.bob;
    const head = new THREE.Vector3(0.65, hy, z);
    const dir = head.clone().sub(sign.position).normalize();
    const p = head.clone().add(dir.multiplyScalar(key(t, [[0, 5.5], [d, 4.9]])));
    // two neighbours tip their hats on either side
    const lift = key(t, [[0.25, 0], [0.62, 1, E.back]]);
    standFolk(folk[1], 21, t, { x: -0.16, z: z - 0.55, yaw: 0.85, face: "joy", armL: [-0.56, 0.2 + lift * 1.62, 0.3], bendL: 0.15 });
    standFolk(folk[2], 24, t, { x: 1.44, z: z - 0.55, yaw: -0.85, face: "joy", armR: [0.56, 0.2 + key(t, [[0.35, 0], [0.72, 1, E.back]]) * 1.62, 0.3], bendR: 0.15 });
    cam([p.x, Math.max(0.2, p.y), p.z], [head.x, hy - 0.42, head.z], { t, seed: 19, fov: 34, hh: 0.008, focus: 5.2, range: 9, dead: 1.2, maxR: 5 });
    aimShadow(0.65, 2, -1, 8);
  },
  // "He even fixed the watches of": two watches, two tags.
  repair(t, d) {
    setSets(false, true, false, false); applyMood("shop");
    const B = WS.benchY;
    const a = WS.watch1, b = WS.watch2;
    a.g.visible = b.g.visible = true;
    at(a.g, SHOPX - 0.18, B + 0.11, -0.72, -Math.PI / 2 + 0.03);
    at(b.g, SHOPX + 0.08, B + 0.11, 0.72, -Math.PI / 2 + 0.03);
    a.setLid(2.05); b.setLid(2.05);
    a.set(4, 12); b.set(8, 44);
    WS.tagDay.visible = WS.tagNight.visible = true;
    at(WS.tagDay, SHOPX + 0.68, B + 0.06, -0.4, -Math.PI / 2, 0, 0.2);
    at(WS.tagNight, SHOPX - 0.42, B + 0.06, 1.14, -Math.PI / 2, 0, -0.14);
    const tw = Math.sin(t * 7.5) * 0.5;
    WS.armTool.visible = WS.driver.visible = true;
    at(WS.driver, SHOPX - 0.14, B + 0.74, -0.68, 0.14, tw, 0.05);
    at(WS.armTool, SHOPX + 0.34, B + 1.0, -0.42, -0.5, 0, 1.12);
    WS.armTool.scale.setScalar(1.25);
    const u = clamp(t / d);
    cam([SHOPX + 0.02, B + 5.3 - u * 0.5, 1.6], [SHOPX + 0.08, B + 0.1, 0.1 - u * 0.15], { t, seed: 21, fov: 30, maxR: 8, range: 2.0, dead: 0.8 });
    aimShadow(SHOPX, 1.2, 0, 3.5);
  },
  // "the two guards at the bank."
  bank(t, d) {
    setSets(true, false, false, false); applyMood("day");
    const u = clamp(t / d);
    const salute = key(t, [[0.45, 0], [0.8, 1, E.back]]);
    dayGuard.place(true).pose({ ...idle(t, 31), scale: 1.25, x: -9.25, y: 0.9, z: -3.25, face: face("neutral", t, 31, dayGuard), armR: [0.42 - salute * 0.14, 0.2 + salute * 1.05, 0.18 + salute * 0.22], bendR: 0.2 });
    nightGuard.place(true).pose({ ...idle(t, 37), scale: 1.3, x: -6.75, y: 0.9, z: -3.25, face: face("neutral", t, 37, nightGuard), armL: [-0.42 + salute * 0.14, 0.2 + salute * 1.05, 0.18 + salute * 0.22], bendL: 0.2 });
    cam([-8, 0.7 + u * 0.4, 12.5 - u * 1.4], [-8, key(u, [[0, 3.5], [1, 4.75]]), -3.5], { t, seed: 23, fov: 30, focus: 15, range: 40, dead: 5, maxR: 2, hh: 0.02 });
    aimShadow(-8, 3, -3, 14);
  },
  // "Every night,": the lamps come on.
  lamps(t, d) {
    setSets(true, false, false, false); applyMood("dusk");
    T.setLamp((i) => key(t, [[0.08 + i * 0.07, 0.02], [0.14 + i * 0.07, 1, E.lin]]));
    T.towerClock.set(6, 0);
    T.sky.rotation.y = 0.05;
    const u = clamp(t / d);
    cam([-3.7 - u * 0.25, 0.42, 9.4], [-3.1, 6.1, 2.3], { t, seed: 25, fov: 40, focus: 7.6, range: 12, dead: 1.6, maxR: 9 });
    aimShadow(-3, 2, 1, 12);
  },
  // "the day guard left at six"
  dayLeaves(t, d) {
    setSets(true, false, false, false); applyMood("dusk");
    T.setLamp(() => 1);
    dayWatch.set(6, 0);
    const up = key(t, [[0, 0], [0.2, 1, E.out], [0.72, 1], [0.92, 0, E.io]]);
    dayWatch.g.visible = up > 0.03;
    const turn = key(t, [[0.8, 0], [1.02, 1, E.io]]);
    const walking = turn > 0.6;
    const w = walk((t - 0.85) * 1.9, 0.3, 0.14);
    const x = -7.1 + (walking ? (t - 1.02 + 0.05) * 2.3 : 0);
    const base = idle(t, 41);
    dayGuard.place(true).pose({
      ...base, ...(walking ? w : {}), x, z: -0.9, yaw: turn * (Math.PI / 2),
      face: up > 0.5 ? (t > 0.55 ? "smile" : "sideL") : face("neutral", t, 41, dayGuard),
      head: walking ? w.head : [up * -0.12, up * 0.34, 0],
      armR: walking ? w.armR : [0.52 - up * 0.22, 0.2 + up * 0.08, 0.08 + up * 0.62], bendR: 0.22,
    });
    const u = clamp(t / d);
    cam([-7.0 + u * 0.35, 1.5, 6.2 - u * 0.3], [-6.95 + u * 0.3, 1.52, -1.2], { t, seed: 27, fov: 26, focus: 7.2, range: 11, dead: 1.1, maxR: 11 });
    aimShadow(-7, 1, -1, 7);
  },
  // "and the night guard arrived at six."
  nightArrives(t, d) {
    setSets(true, false, false, false); applyMood("dusk");
    T.setLamp(() => 1);
    nightWatch.set(6, 0);
    const walkEnd = 1.15;
    const arrived = t >= walkEnd;
    const x = -11.6 + Math.min(t, walkEnd) * 3.2;
    const w = walk(t * 1.8, 0.3, 0.14);
    const up = key(t, [[walkEnd + 0.12, 0], [walkEnd + 0.36, 1, E.out]]);
    const turn = key(t, [[walkEnd - 0.12, 0], [walkEnd + 0.15, 1, E.io]]);
    nightWatch.g.visible = up > 0.03;
    const base = idle(t, 43);
    nightGuard.place(true).pose({
      ...base, ...(arrived ? {} : w), x, z: -0.9, yaw: lerp(Math.PI / 2, 0, turn),
      face: up > 0.5 ? "smile" : face("neutral", t, 43, nightGuard),
      head: arrived ? [up * -0.12, up * 0.34, 0] : w.head,
      armR: arrived ? [0.52 - up * 0.22, 0.2 + up * 0.08, 0.08 + up * 0.62] : w.armR, bendR: 0.22,
    });
    const u = clamp(t / d);
    const cx = lerp(-9.7, -8.05, E.io(clamp(t / (walkEnd + 0.2))));
    cam([cx, 1.5, 6.1 - u * 0.35], [lerp(-9.6, -7.95, E.io(clamp(t / (walkEnd + 0.2)))), 1.55, -1.2], { t, seed: 29, fov: 26, focus: 7.1, range: 11, dead: 1.1, maxR: 11 });
    aimShadow(-8.5, 1, -1, 8);
  },
  // "But that Friday,"
  friday(t, d) {
    setSets(false, false, false, true); applyMood("cal");
    const a = key(t, [[0.1, 0], [0.5, 2.4, E.in]]);
    CAL.flip.rotation.x = -a;
    CAL.flip.visible = a < 1.95;
    const u = clamp(t / d);
    look.tint.set("#fff6ea").lerp(new THREE.Color("#d9dcff"), u);
    cam([CALX + 0.02, 2.05, 7.6 - u * 1.3], [CALX, 2.0, 0], { t, seed: 33, fov: 26, maxR: 4, range: 3, dead: 0.6 });
    aimShadow(CALX, 2, 0, 5);
  },
  // "one watch ran ten minutes fast": the watch says six, the tower says ten to.
  fast(t, d) { watchVsTower(t, d, 1); },
  // "and the other ran ten minutes slow,"
  slow(t, d) { watchVsTower(t, d, -1); },
  // "Twenty minutes,"
  twenty(t, d) {
    setSets(true, false, false, false); applyMood("dusk");
    T.setLamp(() => 1);
    const m = key(t, [[0, -10], [d * 0.9, 10, E.sine]]);
    const hour = 6 + m / 60;
    T.towerClock.hPivot.rotation.z = -((hour % 12) / 12) * Math.PI * 2;
    T.towerClock.mPivot.rotation.z = -(m / 60) * Math.PI * 2;
    const L = ((m + 10) / 60) * Math.PI * 2;
    if (T.wedge.geometry.userData.owned) T.wedge.geometry.dispose();
    T.wedge.geometry = new THREE.CircleGeometry(3.45, 40, (5 * Math.PI) / 6 - L, Math.max(0.001, L));
    T.wedge.geometry.userData.owned = true;
    T.wedge.visible = true;
    const u = clamp(t / d);
    cam([19.5 + u * 1.5, 22.4, 8], [41, 24.6, 8], { t, seed: 35, fov: 26, focus: 21, range: 60, dead: 10, maxR: 1, hh: 0.05 });
    aimShadow(41, 22, 8, 14, 140);
  },
  // "nobody at the bank.": the steps are empty, and a shadow is not.
  nobody(t, d) {
    setSets(true, false, false, false); applyMood("night");
    T.setLamp(() => 1);
    const u = clamp(t / d);
    const open = key(t, [[0.5, 0], [1.2, 0.5, E.io]]);
    T.bankDoors[0].rotation.y = open;
    T.sneak.material.opacity = key(t, [[0, 0], [0.25, 0.6], [1.0, 0.6], [1.35, 0.0]]);
    T.sneak.position.x = key(t, [[0, 6.2], [1.1, 0.1, E.io]]);
    T.sneak.scale.setScalar(key(t, [[0, 1.05], [1.1, 0.74, E.io]]));
    cam([-8, 1.1, 14 - u * 1.1], [-8, 4.15, -3.5], { t, seed: 37, fov: 28, focus: 17, range: 40, dead: 6, maxR: 2, hh: 0.015 });
    aimShadow(-8, 3, -3, 14);
  },
  // "On Monday,": the vault wheel, the door swings.
  vaultOpen(t, d) {
    setSets(false, false, true, false); applyMood("vault");
    V.wheel.rotation.z = key(t, [[0, 0], [0.32, -3.3, E.io]]);
    V.doorPivot.rotation.y = key(t, [[0.26, 0], [d, 1.3, E.in]]);
    const u = clamp(t / d);
    cam([VAULTX - 0.5, 3.0, 13 - u * 1.2], [VAULTX - 0.1, 3.3, 0], { t, seed: 39, fov: 28, focus: 13, range: 12, dead: 3, maxR: 5 });
    aimShadow(VAULTX, 3, -2, 12);
  },
  // "the vault was empty,": bare shelves running to the back wall.
  empty(t, d) {
    setSets(false, false, true, false); applyMood("vault");
    V.doorPivot.rotation.y = 1.9;
    const u = clamp(t / d);
    cam([VAULTX + 0.02, 2.4, -0.7 - u * 0.7], [VAULTX, 2.15, -9.4], { t, seed: 53, fov: 76, focus: 6, range: 12, dead: 2, maxR: 3, hh: 0.01 });
    aimShadow(VAULTX, 3, -5, 8);
  },
  // the two guards in the doorway take it in
  shock(t, d) {
    setSets(false, false, true, false); applyMood("vault");
    V.doorPivot.rotation.y = 1.9;
    const take = key(t, [[0, 0.2], [0.07, 1, E.io], [0.2, -1, E.out], [0.42, 0, E.io]]);
    const shocked = t > 0.09;
    const ex = (g, x, seed, arm) => g.place(true).pose({
      ...idle(t, seed), x, z: -1.3, yaw: Math.PI, squash: take * 0.55,
      face: shocked ? "shock" : "neutral", head: [wob(t, seed, 1.4) * 0.04, shocked ? -0.08 : 0.04, 0],
      armL: shocked ? [-0.42, 0.95 + arm * 0.1, 0.2] : [-0.52, 0.2, 0.08], armR: shocked ? [0.42, 0.95 - arm * 0.1, 0.2] : [0.52, 0.2, 0.08], bendL: 0.14, bendR: 0.14,
    });
    ex(dayGuard, VAULTX - 0.92, 51, 0.4);
    ex(nightGuard, VAULTX + 0.92, 55, -0.4);
    const u = clamp(t / d);
    cam([VAULTX, 2.05 + u * 0.08, -8.0 + u * 0.7], [VAULTX, 2.3, -1.3], { t, seed: 41, fov: 42, focus: 6.2, range: 7, dead: 1.2, maxR: 7 });
    aimShadow(VAULTX, 3, -4, 11);
  },
  // "except for a little note,"
  shelf(t, d) {
    setSets(false, false, true, false); applyMood("vault");
    V.doorPivot.rotation.y = 1.9;
    const u = clamp(t / d);
    const y = V.noteY;
    cam([VAULTX + 0.04, y + key(u, [[0, 1.35], [1, 0.82, E.io]]), -4.3 - E.io(u) * 3.0], [VAULTX, y + 0.05, -9.32], { t, seed: 43, fov: 30, focus: 5 - E.io(u) * 3, range: 4, dead: 0.6, maxR: 9 });
    aimShadow(VAULTX, 3, -8, 8);
  },
  // "Paid in full.": hold on the note, the ticking stops.
  note(t, d) {
    setSets(false, false, true, false); applyMood("vault");
    V.doorPivot.rotation.y = 1.9;
    const u = clamp(t / d);
    const y = V.noteY;
    cam([VAULTX + 0.055, y + 2.14 - u * 0.12, -8.3 - u * 0.03], [VAULTX + 0.045, y + 0.005, -9.33], { t, seed: 45, fov: 30, focus: 2.32, range: 0.8, dead: 0.3, maxR: 12, hh: 0.002 });
    aimShadow(VAULTX, 3, -8, 4);
  },
};

function watchVsTower(t, d, sign) {
  setSets(true, false, false, false); applyMood("dusk");
  T.setLamp(() => 1);
  // the tower tells the true time: ten to six, then ten past
  T.towerClock.set(sign > 0 ? 5 : 6, sign > 0 ? 50 : 10);
  fg.root.visible = true;
  fg.watch.set(6, 0);
  const u = clamp(t / d);
  const rack = E.io(clamp((t - d * 0.3) / 0.42));
  const f = Math.exp(lerp(Math.log(1.28), Math.log(57), rack));
  const x0 = sign > 0 ? -9 : -10.4;
  cam([x0 + u * 0.15, 1.55, sign > 0 ? 0.4 : 2.6], [41, 24.6, 8], { t, seed: sign > 0 ? 47 : 49, fov: 19, focus: f, range: f * 0.72, dead: f * 0.05, maxR: 13, hh: 0.006 });
  const side = sign > 0 ? 0.05 : -0.05;
  fg.root.position.set(side, -0.128 + Math.sin(t * 2.2) * 0.002, -1.28);
  fg.root.rotation.set(0.05, side * -2.4, 0);
  aimShadow(-9, 2, 2, 7);
}

// Cuts land on the word that starts each picture (see assets/audio/narration-words.json).
const CUE = [
  ["eye", 0, null], ["queue", 1.4, null], ["free", 2.8, "R"], ["wall", 3.6, "L"], ["pocket", 4.5, null], ["tower", 5.55, "U"],
  ["coin", 6.63, null], ["spin", 7.85, null], ["saint", 9.0, "R"], ["repair", 10.5, null], ["bank", 12.2, "U"], ["lamps", 13.7, null],
  ["dayLeaves", 14.43, null], ["nightArrives", 15.8, null], ["friday", 18.17, "R"], ["fast", 19.13, null], ["slow", 21.05, "L"], ["twenty", 23.4, null],
  ["nobody", 24.13, null], ["vaultOpen", 25.8, "U"], ["empty", 26.6, null], ["shock", 27.13, null], ["shelf", 27.6, null], ["note", 29.47, null],
];
const FOLK = [
  { id: "f1", coat: "#b84a3c", outfit: "dress", hat: "bun", capColor: "#6b4226", brows: "thin", mustache: "none", blush: true, faces: ["neutral", "smile", "joy", "blink"] },
  { id: "f2", coat: "#6f8f4e", outfit: "coat", hat: "derby", capColor: "#5b4a34", brows: "thick", mustache: "thin", faces: ["neutral", "smile", "joy", "blink"] },
  { id: "f3", coat: "#d9a441", outfit: "coat", hat: "flat", capColor: "#6a7a8c", brows: "thick", mustache: "none", trim: "#c58f2e", faces: ["neutral", "smile", "joy", "blink"] },
  { id: "f4", coat: "#6a4a78", outfit: "dress", hat: "bun", capColor: "#2f2622", brows: "thin", mustache: "none", blush: true, trim: "#e8d9ef", faces: ["neutral", "smile", "joy", "blink"] },
  { id: "f5", coat: "#2f7f79", outfit: "coat", hat: "flat", capColor: "#8c5a3a", brows: "thick", mustache: "walrus", mustacheColor: "#8a8680", faces: ["neutral", "smile", "joy", "blink"] },
  { id: "f6", coat: "#cc7b4c", outfit: "dress", hat: "derby", capColor: "#7a3f4f", brows: "thin", mustache: "none", blush: true, trim: "#f4e6c9", faces: ["neutral", "smile", "joy", "blink"] },
];

function build() {
  T = buildTown();
  WS = buildWorkshop(SHOPX);
  V = buildVault(VAULTX);
  CAL = buildCalendar(CALX);

  coinG = group(WS.root);
  coinG.add(WS.coin);
  // coinG sits in the workshop group but shots address world coordinates
  WS.root.remove(coinG);
  scene.add(coinG);
  WS.armCust.parent.remove(WS.armCust); WS.armKeep.parent.remove(WS.armKeep); WS.armTool.parent.remove(WS.armTool);
  scene.add(WS.armCust, WS.armKeep, WS.armTool);
  for (const o of [WS.watch1.g, WS.watch2.g, WS.watch3.g, WS.tagDay, WS.tagNight, WS.driver]) { o.parent.remove(o); scene.add(o); }

  keeper = new Character({ id: "keeper", coat: "#ece2ca", outfit: "apron", hat: "tufts", brows: "bushy", mustache: "curl", mustacheColor: "#8f8a80", loupe: true, cuff: "#ece2ca", shoe: "#3b2618" });
  dayGuard = new Character({ id: "day", coat: "#2f7f86", capColor: "#2f7f86", outfit: "uniform", hat: "cap", mustache: "walrus", brows: "thick", trim: "#d9b24a", cuff: "#256a70", shoe: "#2c1d14", faces: ["neutral", "smile", "blink", "shock", "sideL"] });
  nightGuard = new Character({ id: "night", coat: "#2b3558", capColor: "#2b3558", outfit: "uniform", hat: "cap", mustache: "none", brows: "thin", trim: "#c7c9d6", cuff: "#222a47", shoe: "#1f1a18", scale: 1.05, faces: ["neutral", "smile", "blink", "shock"] });
  folk = FOLK.map((s) => new Character(s));
  for (const c of [keeper, dayGuard, nightGuard, ...folk]) scene.add(c.root);

  folk.forEach((c, i) => {
    const k = new Clock({ r: 0.36, style: i % 5, frame: ["#7a4a25", "#3b2618", "#a65f2e", "#4f6a57", "#2b2f3f", "#8a5a30"][i], shape: i % 3 === 1 ? "square" : "round", ink: 3 });
    at(k.g, 0, 0.44, 0.52, -0.15);
    k.set(2 + i * 2, 15 * i);
    c.torso.add(k.g);
    folkClocks.push(k);
  });
  dayWatch = new PocketWatch({ r: 0.3, style: 0, lid: false, ink: 3.5 });
  nightWatch = new PocketWatch({ r: 0.3, style: 1, lid: false, ink: 3.5 });
  at(dayWatch.g, 0, 0.26, 0.12);
  at(nightWatch.g, 0, 0.26, 0.12);
  dayGuard.handR.add(dayWatch.g);
  nightGuard.handR.add(nightWatch.g);

  // foreground hand with a watch, parented to the camera for the rack-focus shots
  scene.add(camera);
  const root = group(camera);
  const watch = new PocketWatch({ r: 0.063, style: 0, lid: false, ink: 3 });
  root.add(watch.g);
  const hand = makeMitten(root, 1, { ink: 3.5, cuff: "#2b3558" });
  hand.scale.setScalar(0.3);
  at(hand, 0.012, -0.075, -0.012);
  fg = { root, watch };

  haloRing = new THREE.Mesh(G.tor(1.16, 0.05, 10, 72), new THREE.MeshStandardMaterial({ color: "#ffd66b", emissive: "#ffc23d", emissiveIntensity: 3 }));
  at(haloRing, 0, 0, 0.12);
  T.bigSign.g.add(haloRing);

}

export const ready = createFilm({ duration: DURATION, cue: CUE, shots: S, reset: resetAll, build });
