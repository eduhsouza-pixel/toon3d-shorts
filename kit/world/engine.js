// Toon-3D render core: ink outlines, soft shadows, lens blur, motion blur.
// Everything is a pure function of time, so HyperFrames can seek any frame.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { WIDTH, HEIGHT } from "./config.js";

export { THREE };
export const W = WIDTH;
export const H = HEIGHT;
export const FPS = 30;
export const INK = "#17120e";

// ---- deterministic helpers -------------------------------------------------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const E = {
  lin: (x) => x,
  in: (x) => x * x * x,
  out: (x) => 1 - Math.pow(1 - x, 3),
  io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  sine: (x) => -(Math.cos(Math.PI * x) - 1) / 2,
  back: (x) => {
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
  },
  spring: (x) => 1 - Math.exp(-6.5 * x) * Math.cos(13 * x),
};
function lerpV(a, b, u) {
  if (typeof a === "number") return lerp(a, b, u);
  if (typeof a === "string") return u < 0.5 ? a : b;
  return a.map((v, i) => lerp(v, b[i], u));
}
// key(t, [[t0, v0], [t1, v1, ease], ...]): the ease belongs to the segment ending at that key.
export function key(t, k) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 0; i < k.length - 1; i++) {
    if (t < k[i + 1][0]) {
      const u = (t - k[i][0]) / (k[i + 1][0] - k[i][0]);
      return lerpV(k[i][1], k[i + 1][1], (k[i + 1][2] || E.io)(u));
    }
  }
  return k[k.length - 1][1];
}
export const wob = (t, seed = 0, f = 1) =>
  Math.sin(t * f * 1.37 + seed * 12.9) * 0.5 +
  Math.sin(t * f * 2.11 + seed * 7.1) * 0.3 +
  Math.sin(t * f * 3.7 + seed * 3.3) * 0.2;

// ---- renderer and scene ----------------------------------------------------
export let renderer;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(30, W / H, 0.08, 700);
export const sun = new THREE.DirectionalLight("#fff1d6", 3);
export const hemi = new THREE.HemisphereLight("#cfe4ff", "#b09a7a", 1.4);
export const fill = new THREE.DirectionalLight("#bcd0ff", 0.5);
scene.add(sun, sun.target, hemi, fill, fill.target);

const outlineShared = {
  uRes: { value: new THREE.Vector2(W, H) },
  uFogColor: { value: new THREE.Color("#ffffff") },
  uFogNear: { value: 40 },
  uFogFar: { value: 300 },
};
const outlines = new Map();
export function outlineMat(px) {
  if (outlines.has(px)) return outlines.get(px);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uPx: { value: px }, ...outlineShared },
    vertexShader: /* glsl */ `
      attribute vec3 aSmooth;
      uniform float uPx; uniform vec2 uRes;
      varying float vZ;
      void main() {
        vec4 p = vec4(position, 1.0);
        vec3 nn = aSmooth;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          nn = mat3(instanceMatrix) * nn;
        #endif
        vec4 mv = modelViewMatrix * p;
        vZ = -mv.z;
        vec3 n = normalize(normalMatrix * nn);
        vec4 clip = projectionMatrix * mv;
        vec2 dir = (projectionMatrix * vec4(n, 0.0)).xy * uRes;
        float L = length(dir);
        if (L > 1e-5) dir /= L;
        float scale = clamp(9.0 / max(-mv.z, 0.05), 0.32, 1.4);
        clip.xy += dir * uPx * scale * 2.0 / uRes * clip.w;
        clip.z += 0.00025 * clip.w;
        gl_Position = clip;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uFogColor; uniform float uFogNear, uFogFar;
      varying float vZ;
      void main() {
        vec3 ink = vec3(0.0086, 0.0060, 0.0044);
        float f = clamp((vZ - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
        gl_FragColor = vec4(mix(ink, uFogColor, f), 1.0);
      }`,
  });
  outlines.set(px, m);
  return m;
}

function ensureSmooth(geo) {
  if (geo.getAttribute("aSmooth")) return;
  const p = geo.getAttribute("position");
  const idx = geo.index ? geo.index.array : null;
  const n = idx ? idx.length : p.count;
  const acc = new Map();
  const keyOf = (i) =>
    `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), nor = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    const ia = idx ? idx[i] : i, ib = idx ? idx[i + 1] : i + 1, ic = idx ? idx[i + 2] : i + 2;
    a.fromBufferAttribute(p, ia); b.fromBufferAttribute(p, ib); c.fromBufferAttribute(p, ic);
    nor.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
    for (const v of [ia, ib, ic]) {
      const k = keyOf(v);
      if (!acc.has(k)) acc.set(k, new THREE.Vector3());
      acc.get(k).add(nor);
    }
  }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const v = acc.get(keyOf(i)) || nor.set(0, 1, 0);
    const l = v.length() || 1;
    out[i * 3] = v.x / l; out[i * 3 + 1] = v.y / l; out[i * 3 + 2] = v.z / l;
  }
  geo.setAttribute("aSmooth", new THREE.BufferAttribute(out, 3));
}

// ---- materials and meshes --------------------------------------------------
const mats = new Map();
export function mat(color, o = {}) {
  const k = [color, o.rough ?? 0.78, o.metal ?? 0, o.emissive ?? "", o.ei ?? 0, o.env ?? 0.55].join("|");
  if (mats.has(k)) return mats.get(k);
  const m = new THREE.MeshStandardMaterial({
    color, roughness: o.rough ?? 0.78, metalness: o.metal ?? 0,
    emissive: o.emissive ?? "#000000", emissiveIntensity: o.ei ?? 0, envMapIntensity: o.env ?? 0.55,
  });
  mats.set(k, m);
  return m;
}
export const brass = () => mat("#d8a93f", { rough: 0.42, metal: 0.75, env: 1.1 });
export const steel = () => mat("#9aa3ad", { rough: 0.45, metal: 0.7, env: 1.0 });

export function texMat(tex, o = {}) {
  return new THREE.MeshStandardMaterial({
    map: tex, roughness: o.rough ?? 0.82, metalness: o.metal ?? 0, envMapIntensity: o.env ?? 0.4,
    transparent: !!o.transparent, alphaTest: o.alphaTest ?? 0,
    emissive: o.emissive ?? "#000000", emissiveMap: o.emissiveMap ?? null, emissiveIntensity: o.ei ?? 0,
  });
}

export function M(geo, material, { ink = 3, cast = true, recv = true } = {}) {
  const m = new THREE.Mesh(geo, typeof material === "string" ? mat(material) : material);
  m.castShadow = cast;
  m.receiveShadow = recv;
  if (ink > 0) {
    ensureSmooth(geo);
    const o = new THREE.Mesh(geo, outlineMat(ink));
    o.castShadow = false;
    o.receiveShadow = false;
    m.add(o);
  }
  return m;
}
export function at(o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
}
export function group(parent, ...kids) {
  const g = new THREE.Group();
  if (kids.length) g.add(...kids);
  if (parent) parent.add(g);
  return g;
}

const gc = new Map();
function cached(k, make) {
  if (!gc.has(k)) gc.set(k, make());
  return gc.get(k);
}
export const G = {
  box: (w, h, d, r = 0.03, s = 3) =>
    cached(`b${w},${h},${d},${r},${s}`, () =>
      r > 0 ? new RoundedBoxGeometry(w, h, d, s, Math.min(r, Math.min(w, h, d) * 0.49)) : new THREE.BoxGeometry(w, h, d)),
  cyl: (rt, rb, h, seg = 32, hs = 1) =>
    cached(`c${rt},${rb},${h},${seg},${hs}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, hs)),
  sph: (r, ws = 32, hs = 24) => cached(`s${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs)),
  tor: (r, t, rs = 12, ts = 40) => cached(`t${r},${t},${rs},${ts}`, () => new THREE.TorusGeometry(r, t, rs, ts)),
  plane: (w, h) => cached(`p${w},${h}`, () => new THREE.PlaneGeometry(w, h)),
  circle: (r, s = 64) => cached(`ci${r},${s}`, () => new THREE.CircleGeometry(r, s)),
  lathe: (id, pts, seg = 40, start = 0, len = Math.PI * 2) =>
    cached(`l${id}`, () => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg, start, len)),
  extrude: (id, makeShape, opt) => cached(`e${id}`, () => new THREE.ExtrudeGeometry(makeShape(), opt)),
};

export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (o.repeat) t.repeat.set(o.repeat[0], o.repeat[1]);
  return t;
}

// ---- post chain ------------------------------------------------------------
const fsScene = new THREE.Scene();
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
fsQuad.frustumCulled = false;
fsScene.add(fsQuad);
function draw(material, target) {
  fsQuad.material = material;
  renderer.setRenderTarget(target);
  renderer.render(fsScene, fsCam);
}
const quadVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const hdr = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };

let rtScene, rtDof, rtAccum, rtB0, rtB1, dofMat, brightMat, blurMat, addMat, compMat;
export const lens = { focus: 6, range: 6, dead: 0.4, maxR: 14 };
export const look = { exposure: 1, vignette: 0.42, bloom: 0.2, tint: new THREE.Color("#ffffff"), lift: 0.0, grain: 0.012 };
let frameSeed = 0;

export function initRenderer(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 5;

  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pm.dispose();

  rtScene = new THREE.WebGLRenderTarget(W, H, { ...hdr, depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
  rtDof = new THREE.WebGLRenderTarget(W, H, hdr);
  rtAccum = new THREE.WebGLRenderTarget(W, H, hdr);
  rtB0 = new THREE.WebGLRenderTarget(W >> 2, H >> 2, hdr);
  rtB1 = new THREE.WebGLRenderTarget(W >> 2, H >> 2, hdr);

  dofMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      tColor: { value: rtScene.texture }, tDepth: { value: rtScene.depthTexture },
      uNear: { value: 0.1 }, uFar: { value: 700 }, uFocus: { value: 6 }, uRange: { value: 6 }, uDead: { value: 0.4 }, uMaxR: { value: 14 },
      uPx: { value: new THREE.Vector2(1 / W, 1 / H) },
    },
    vertexShader: quadVS,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D tColor, tDepth;
      uniform float uNear, uFar, uFocus, uRange, uDead, uMaxR;
      uniform vec2 uPx;
      float linZ(vec2 uv) {
        float z = texture2D(tDepth, uv).r * 2.0 - 1.0;
        return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear));
      }
      float coc(float z) {
        return uMaxR * clamp((abs(z - uFocus) - uDead) / uRange, 0.0, 1.0);
      }
      void main() {
        vec3 c0 = texture2D(tColor, vUv).rgb;
        if (uMaxR < 0.5) { gl_FragColor = vec4(c0, 1.0); return; }
        float z0 = linZ(vUv);
        float cc = coc(z0);
        vec3 sum = c0;
        float tot = 1.0;
        const int N = 44;
        const float GA = 2.39996323;
        for (int i = 1; i <= N; i++) {
          float fi = float(i);
          float r = sqrt(fi / float(N)) * uMaxR;
          vec2 d = vec2(cos(fi * GA), sin(fi * GA)) * r;
          vec2 uv2 = vUv + d * uPx;
          float zs = linZ(uv2);
          float cs = coc(zs);
          float reach = zs > z0 ? min(cs, cc * 2.0) : cs;
          float w = smoothstep(r - 1.2, r + 1.2, reach + 0.5);
          sum += texture2D(tColor, uv2).rgb * w;
          tot += w;
        }
        gl_FragColor = vec4(sum / tot, 1.0);
      }`,
  });
  brightMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { t: { value: null } },
    vertexShader: quadVS,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t;
      void main(){ vec3 c = min(texture2D(t, vUv).rgb, vec3(4.0));
        float l = max(c.r, max(c.g, c.b)); float k = smoothstep(1.05, 1.9, l);
        gl_FragColor = vec4(c * k, 1.0); }`,
  });
  blurMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
    vertexShader: quadVS,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
      void main(){ vec3 s = vec3(0.0); float w = 0.0;
        for (int i = -10; i <= 10; i++) { float fi = float(i); float g = exp(-fi * fi / 36.0);
          s += texture2D(t, vUv + d * fi).rgb * g; w += g; }
        gl_FragColor = vec4(s / w, 1.0); }`,
  });
  addMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
    uniforms: { t: { value: null }, g: { value: 1 } },
    vertexShader: quadVS,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform float g;
      void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb * g, 1.0); }`,
  });
  compMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      t: { value: null }, tB: { value: rtB0.texture }, uExp: { value: 1 }, uVig: { value: 0.42 }, uBloom: { value: 0.3 },
      uTint: { value: new THREE.Color("#ffffff") }, uLift: { value: 0 }, uGrain: { value: 0.012 }, uSeed: { value: 0 },
      uAspect: { value: W / H },
    },
    vertexShader: quadVS,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D t, tB;
      uniform float uExp, uVig, uBloom, uLift, uGrain, uSeed, uAspect;
      uniform vec3 uTint;
      vec3 neutral(vec3 color) {
        const float sc = 0.8 - 0.04;
        const float des = 0.15;
        float x = min(color.r, min(color.g, color.b));
        float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
        color -= off;
        float peak = max(color.r, max(color.g, color.b));
        if (peak < sc) return color;
        float d = 1.0 - sc;
        float np = 1.0 - d * d / (peak + d - sc);
        color *= np / peak;
        float g = 1.0 - 1.0 / (des * (peak - np) + 1.0);
        return mix(color, vec3(np), g);
      }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
      void main() {
        vec3 c = texture2D(t, vUv).rgb + texture2D(tB, vUv).rgb * uBloom;
        c = neutral(max(c * uExp * uTint, vec3(0.0)));
        vec2 q = (vUv - 0.5) * vec2(1.0, 1.0);
        q.x *= 1.25;
        float v = smoothstep(0.82, 0.30, length(q));
        c *= mix(1.0 - uVig, 1.0, v);
        c = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
        c += uLift * (1.0 - c);
        c += (hash(vUv * vec2(1080.0, 1920.0)) - 0.5) * uGrain;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

function passScene(updateShadows) {
  renderer.shadowMap.needsUpdate = updateShadows;
  renderer.setRenderTarget(rtScene);
  renderer.setClearColor("#000000", 1);
  renderer.clear();
  renderer.render(scene, camera);
  dofMat.uniforms.uNear.value = camera.near;
  dofMat.uniforms.uFar.value = camera.far;
  dofMat.uniforms.uFocus.value = lens.focus;
  dofMat.uniforms.uRange.value = lens.range;
  dofMat.uniforms.uDead.value = lens.dead;
  dofMat.uniforms.uMaxR.value = lens.maxR;
  draw(dofMat, rtDof);
}

// setup(t) must position everything for time t. samples > 1 averages sub-frames
// across the shutter, which gives real motion blur and stays a function of time.
export function renderFrame(setup, t, samples = 1, shutter = 1 / 60) {
  renderer.shadowMap.autoUpdate = false;
  let source;
  if (samples <= 1) {
    setup(t);
    passScene(true);
    source = rtDof.texture;
  } else {
    renderer.setRenderTarget(rtAccum);
    renderer.setClearColor("#000000", 1);
    renderer.clear();
    for (let i = 0; i < samples; i++) {
      setup(t + (shutter * (i + 0.5)) / samples);
      passScene(i === 0);
      addMat.uniforms.t.value = rtDof.texture;
      addMat.uniforms.g.value = 1 / samples;
      renderer.autoClear = false;
      draw(addMat, rtAccum);
      renderer.autoClear = true;
    }
    source = rtAccum.texture;
  }
  brightMat.uniforms.t.value = source;
  draw(brightMat, rtB0);
  blurMat.uniforms.t.value = rtB0.texture;
  blurMat.uniforms.d.value.set(1.2 / (W >> 2), 0);
  draw(blurMat, rtB1);
  blurMat.uniforms.t.value = rtB1.texture;
  blurMat.uniforms.d.value.set(0, 1.2 / (H >> 2));
  draw(blurMat, rtB0);

  frameSeed = Math.round(t * FPS) * 0.61803;
  const u = compMat.uniforms;
  u.t.value = source;
  u.uExp.value = look.exposure;
  u.uVig.value = look.vignette;
  u.uBloom.value = look.bloom;
  u.uTint.value.copy(look.tint);
  u.uLift.value = look.lift;
  u.uGrain.value = look.grain;
  u.uSeed.value = frameSeed;
  draw(compMat, null);
}

export function aimShadow(x, y, z, size, far = 90) {
  const c = sun.shadow.camera;
  c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 0.5; c.far = far;
  c.updateProjectionMatrix();
  const d = sun.userData.dir;
  sun.target.position.set(x, y, z);
  sun.position.set(x + d.x * far * 0.5, y + d.y * far * 0.5, z + d.z * far * 0.5);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
}

export function setFog(color, near, far) {
  if (color) {
    scene.fog = scene.fog || new THREE.Fog(color, near, far);
    scene.fog.color.set(color);
    scene.fog.near = near;
    scene.fog.far = far;
    outlineShared.uFogColor.value.set(color);
    outlineShared.uFogNear.value = near;
    outlineShared.uFogFar.value = far;
  } else {
    scene.fog = null;
    outlineShared.uFogNear.value = 1e5;
    outlineShared.uFogFar.value = 1e6;
  }
}
