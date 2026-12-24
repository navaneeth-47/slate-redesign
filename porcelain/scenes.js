/* Porcelain · bead 3D scenes
   One offscreen WebGL renderer draws each scene, then copies it into a small 2D
   canvas inside that scene's .stage element. The stage canvases scroll natively
   with the page, so the 3D never drifts against the layout while scrolling. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const S = window.SLATE || (window.SLATE = {});
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const E = {
  out: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  in2: (t) => t * t,
  back: (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  bounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};
const wob = (t) => (t < 0 || t > 3 ? 0 : Math.exp(-5 * t) * Math.sin(18 * t));
const squash = (m, k) => { m.scale.set(1 / Math.sqrt(1 + k), 1 + k, 1 / Math.sqrt(1 + k)); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

/* ---------------- renderer ---------------- */
const old = document.getElementById('gl');
if (old) old.remove();
const canvas = document.createElement('canvas');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  document.documentElement.classList.add('no-gl');
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.setClearColor(0x000000, 0);
renderer.autoClear = false;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // shadows refresh every other frame per scene (see loop)
const pmrem = new THREE.PMREMGenerator(renderer);
const ENV = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
document.documentElement.classList.add('gl-ready');

/* ---------------- materials ---------------- */
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });
const M = {
  clay: mat(0xf6f5f2),
  shade: mat(0xe8e6e1),
  deep: mat(0xd8d5ce),
  ink: mat(0x25272d, { roughness: 0.55 }),
  blue: mat(0x3d5afe, { roughness: 0.5 }),
  blueSoft: mat(0xc9d2ff, { roughness: 0.7 }),
  violet: mat(0x9d8cff, { roughness: 0.55 }),
  glow: new THREE.MeshBasicMaterial({ color: 0x4a66ff, toneMapped: false }),
  glowSoft: new THREE.MeshBasicMaterial({ color: 0x4a66ff, transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false }),
};

/* ---------------- geometry helpers ---------------- */
const GC = new Map();
const rb = (w, h, d, r = 0.08, s = 5) => {
  const k = `${w}|${h}|${d}|${r}|${s}`;
  if (!GC.has(k)) GC.set(k, new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)));
  return GC.get(k);
};
const sph = (r, a = 40, b = 28) => new THREE.SphereGeometry(r, a, b);
const cyl = (rt, rbot, h, n = 48) => new THREE.CylinderGeometry(rt, rbot, h, n);
const tube = (pts, r, seg = 40) => new THREE.TubeGeometry(pts.length === 2 ? new THREE.LineCurve3(pts[0], pts[1]) : new THREE.QuadraticBezierCurve3(...pts), seg, r, 16, false);
function add(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

/* canvas textures (redrawable) */
const TEX = [];
function ctex(w, h, draw, state) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.state = state;
  t.redraw = (st = t.state) => { t.state = st; ctx.clearRect(0, 0, w, h); draw(ctx, w, h, st || {}); t.needsUpdate = true; };
  t.redraw(state);
  TEX.push(t);
  return t;
}
const FONT = '"Inter Tight", system-ui, -apple-system, "Segoe UI", sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function face(parent, w, h, tex, x, y, z, basic = true) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic
    ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true })
    : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, transparent: true }));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/* a website drawn into a canvas, used on every clay screen */
function drawScreen(c, w, h, o) {
  const kind = o.kind || 'site', live = o.live ?? 1, u = h / 100;
  const SK = '#E8E6E1', INK = '#1C1E23', MUT = '#B9BBC1', BL = '#3D5AFE';
  c.fillStyle = '#FCFCFB'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#F1F0ED'; c.fillRect(0, 0, w, 9 * u);
  for (let i = 0; i < 3; i++) { c.fillStyle = '#DEDCD6'; c.beginPath(); c.arc(5 * u + i * 3.8 * u, 4.5 * u, 1.25 * u, 0, TAU); c.fill(); }
  rr(c, w * 0.3, 2 * u, w * 0.4, 5 * u, 2.5 * u); c.fillStyle = '#FFFFFF'; c.fill();
  c.fillStyle = '#8B8E96'; c.font = `500 ${2.7 * u}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(o.url || 'acme-store.onslate.com', w / 2, 4.6 * u);
  const on = (a) => live >= a;
  const bar = (x, y, bw, bh, col, r = bh / 2) => { rr(c, x, y, bw, bh, r); c.fillStyle = col; c.fill(); };
  if (kind === 'site' || kind === 'preview') {
    bar(5 * u, 13 * u, 3 * u, 3 * u, on(0.05) ? BL : SK, 0.9 * u);
    bar(9.5 * u, 13.6 * u, 10 * u, 1.8 * u, on(0.05) ? INK : SK);
    [0, 1, 2].forEach((i) => bar(w - (34 - i * 10) * u, 13.6 * u, 7 * u, 1.8 * u, on(0.1) ? MUT : SK));
    bar(5 * u, 25 * u, w * 0.42, 6 * u, on(0.15) ? INK : SK, 1.5 * u);
    bar(5 * u, 33.5 * u, w * 0.32, 6 * u, on(0.2) ? INK : SK, 1.5 * u);
    bar(5 * u, 45 * u, w * 0.38, 2.4 * u, on(0.3) ? MUT : SK);
    bar(5 * u, 50 * u, w * 0.3, 2.4 * u, on(0.3) ? MUT : SK);
    bar(5 * u, 58 * u, w * 0.15, 7 * u, on(0.4) ? BL : SK, 3.5 * u);
    rr(c, 5 * u + w * 0.165, 58 * u, w * 0.13, 7 * u, 3.5 * u); c.strokeStyle = on(0.4) ? '#D0D2D8' : SK; c.lineWidth = 0.4 * u; c.stroke();
    // hero image card
    const ix = w * 0.56, iy = 19 * u, iw = w * 0.39, ih = 48 * u;
    rr(c, ix, iy, iw, ih, 3 * u);
    if (on(0.5)) {
      const g = c.createLinearGradient(ix, iy, ix + iw, iy + ih); g.addColorStop(0, '#E6EAFF'); g.addColorStop(1, '#F1ECFF'); c.fillStyle = g; c.fill();
      c.save(); c.clip();
      const blob = (x, y, r, col) => { const gg = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); gg.addColorStop(0, '#FFFFFF'); gg.addColorStop(1, col); c.fillStyle = gg; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
      c.fillStyle = 'rgba(60,70,120,.08)'; c.beginPath(); c.ellipse(ix + iw * 0.5, iy + ih * 0.86, iw * 0.3, ih * 0.05, 0, 0, TAU); c.fill();
      blob(ix + iw * 0.42, iy + ih * 0.52, ih * 0.27, '#E3E2EA');
      blob(ix + iw * 0.7, iy + ih * 0.36, ih * 0.12, '#7F95FF');
      blob(ix + iw * 0.25, iy + ih * 0.3, ih * 0.07, '#D9D6F2');
      c.restore();
    } else { c.fillStyle = SK; c.fill(); }
    for (let i = 0; i < 3; i++) {
      const cx = 5 * u + i * (w * 0.31), cw = w * 0.285;
      bar(cx, 73 * u, cw, 21 * u, on(0.65 + i * 0.1) ? '#F3F2EF' : '#F1F0EC', 2 * u);
      bar(cx + 2.5 * u, 76 * u, 4 * u, 4 * u, on(0.65 + i * 0.1) ? (i === 1 ? BL : '#DCDFEA') : SK, 1.2 * u);
      bar(cx + 2.5 * u, 83 * u, cw * 0.55, 2 * u, on(0.65 + i * 0.1) ? '#8E9199' : SK);
      bar(cx + 2.5 * u, 87.5 * u, cw * 0.4, 2 * u, on(0.65 + i * 0.1) ? '#C9CBD0' : SK);
    }
    if (kind === 'preview') {
      rr(c, 4 * u, 12 * u, 20 * u, 6 * u, 3 * u); c.fillStyle = BL; c.fill();
      c.fillStyle = '#fff'; c.font = `600 ${3 * u}px ${FONT}`; c.textAlign = 'center'; c.fillText('Preview', 14 * u, 15.2 * u);
    }
  } else if (kind === 'app') {
    bar(0, 9 * u, w * 0.2, h - 9 * u, '#F5F4F1', 0);
    bar(3 * u, 14 * u, 3.4 * u, 3.4 * u, BL, 1 * u);
    for (let i = 0; i < 5; i++) bar(3 * u, (24 + i * 7) * u, w * 0.13, 2.2 * u, i === 1 ? INK : '#CDCFD4');
    bar(w * 0.24, 15 * u, w * 0.25, 4 * u, INK, 1 * u);
    for (let i = 0; i < 3; i++) { bar(w * (0.24 + i * 0.245), 24 * u, w * 0.22, 15 * u, '#F3F2EF', 2 * u); bar(w * (0.24 + i * 0.245) + 2 * u, 33 * u, w * 0.1, 3.4 * u, INK, 1 * u); bar(w * (0.24 + i * 0.245) + 2 * u, 27 * u, w * 0.07, 1.8 * u, MUT); }
    const vals = [38, 52, 44, 61, 57, 70, 66, 82, 74, 90, 86, 96];
    vals.forEach((v2, i) => { const bh = v2 * 0.42 * u; bar(w * 0.25 + i * w * 0.058, 92 * u - bh, w * 0.04, bh, i > 8 ? BL : '#D6DBF7', 1 * u); });
  } else if (kind === 'admin') {
    bar(5 * u, 15 * u, w * 0.28, 4 * u, INK, 1 * u);
    bar(w - 22 * u, 14 * u, 17 * u, 6 * u, BL, 3 * u);
    for (let i = 0; i < 6; i++) {
      const y = (27 + i * 11.5) * u;
      bar(5 * u, y, w - 10 * u, 9 * u, i % 2 ? '#FFFFFF' : '#F5F4F1', 1.5 * u);
      bar(8 * u, y + 3.4 * u, w * 0.12, 2.2 * u, '#7D8088');
      bar(w * 0.3, y + 3.4 * u, w * 0.3, 2.2 * u, '#C9CBD0');
      bar(w * 0.78, y + 2.6 * u, w * 0.12, 3.8 * u, i % 3 === 0 ? '#FFEFD1' : '#DDF5E7', 1.9 * u);
    }
  }
  if (o.shimmer != null) {
    const x = o.shimmer * w * 1.6 - w * 0.3;
    const g = c.createLinearGradient(x - w * 0.18, 0, x + w * 0.18, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 9 * u, w, h);
  }
}

/* ---------------- scene scaffolding ---------------- */
function stage(scene, { size = 4, light = [-3, 8, 5], shadow = 0.11, ground = 0, hemi = 0.55, key = 1.9, env = 0.6, map = 1024 } = {}) {
  scene.environment = ENV;
  scene.environmentIntensity = env;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9dbe4, hemi));
  const d = new THREE.DirectionalLight(0xffffff, key);
  d.position.set(...light);
  d.castShadow = true;
  d.shadow.mapSize.set(map, map);
  d.shadow.bias = -0.0005; d.shadow.normalBias = 0.02;
  const c = d.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = 0.5; c.far = 40;
  scene.add(d, d.target);
  if (ground !== null) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: 0x2a2e3d, opacity: shadow }));
    g.rotation.x = -Math.PI / 2; g.position.y = ground; g.receiveShadow = true;
    scene.add(g);
  }
  return d;
}
const dirOf = (az, el) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
function frameCam(cam, target, dir, radius) {
  const vf = (cam.fov * Math.PI) / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
  const d = radius / Math.sin(Math.min(vf, hf) / 2);
  cam.position.copy(target).addScaledVector(dir, d);
  cam.lookAt(target);
}

const views = [];
const io = new IntersectionObserver((es) => es.forEach((e) => {
  const v = views.find((x) => x.el === e.target);
  if (v) v.visible = e.isIntersecting;
}), { rootMargin: '240px 0px' });

/* scenes are built and their shaders compiled shortly before they scroll into view,
   one per idle slot, so nothing heavy runs on the main thread while you scroll */
const queue = [];
let busy = false;
const prep = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  const v = views.find((x) => x.el === e.target);
  if (!v || v.ready) return;
  prep.unobserve(e.target);
  const i = queue.indexOf(v);
  if (i > 0) { queue.splice(i, 1); queue.unshift(v); }
  else if (i < 0 && !v.queued) { v.queued = true; queue.unshift(v); }
  pump();
}), { rootMargin: '1600px 0px' });
const idle = window.requestIdleCallback || ((f) => setTimeout(f, 16));
function pump() {
  if (busy || !queue.length) return;
  busy = true;
  idle(() => {
    const v = queue.shift();
    v.update = v.setup(v) || (() => {});
    const done = () => idle(() => {
      // one silent render into a tiny target: compiles shadow shaders and uploads buffers now, not on first view
      try {
        v.rect = v.el.getBoundingClientRect();
        v.camera.aspect = Math.max(0.3, v.rect.width / Math.max(1, v.rect.height)); v.camera.updateProjectionMatrix();
        v.update(0, 0.016, v);
        // draw to a 1px corner of the real canvas (same shader variants as the visible draw); the next frame clears it
        PU.uVH.value = 1;
        renderer.setViewport(0, 0, 1, 1); renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true);
        renderer.shadowMap.needsUpdate = true; renderer.render(v.scene, v.camera);
      } catch (e) { /* ignore */ }
      v.ready = true; busy = false;
      pump();
    }, { timeout: 300 });
    try { renderer.compileAsync(v.scene, v.camera).then(done, done); } catch (e) { done(); }
  }, { timeout: 300 });
}
function view(id, setup, opts = {}) {
  const el = document.getElementById(id);
  if (!el) return null;
  const v = {
    el, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(opts.fov || 28, 1, 0.1, 120),
    px: 0, py: 0, sx: 0, sy: 0, hover: false, visible: false, t: 0, click: -10, rect: null,
  };
  const target = opts.pointer ? $(opts.pointer) : el;
  target.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    v.px = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1.5, 1.5);
    v.py = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1.5, 1.5);
    v.hover = true;
  });
  target.addEventListener('pointerleave', () => { v.hover = false; v.px = 0; v.py = 0; });
  if (!opts.noClick) el.addEventListener('pointerdown', () => { v.click = v.t; });
  v.setup = setup; v.update = () => {}; v.ready = false; v.frame = 0;
  v.cv = document.createElement('canvas');
  v.cv.className = 'cv';
  v.cv.setAttribute('aria-hidden', 'true');
  el.prepend(v.cv);
  v.ctx = v.cv.getContext('2d');
  views.push(v);
  io.observe(el);
  prep.observe(el);
  return v;
}

/* ================================================================
   BEAD ENGINE
   Every illustration is one field of glazed porcelain beads, drawn as
   lit sphere sprites (one vertex each) with a soft contact shadow pass.
   Shapes are point sets; beads flow between them, react to the pointer
   and light up blue.
   ================================================================ */
const RES = 1.5; // relief sampling density (beads per drawing unit)
const PAL = [new THREE.Color(0xe8e6e1), new THREE.Color(0x3d5afe), new THREE.Color(0xc4c0b8), new THREE.Color(0xaebcff),
  // Slate logo: blue #396BA7, red #DC2627, and light tints of each
  new THREE.Color(0x396ba7), new THREE.Color(0xdc2627), new THREE.Color(0xb3c8e2), new THREE.Color(0xf4b4b2)];
const SOFT = PAL[3], ACC = PAL[1];
const TMP = { x: 0, y: 0, z: 0, s: 1, r: 1, g: 1, b: 1 };
const PU = { uVH: { value: 800 }, uLight: { value: new THREE.Vector3(-0.42, 0.78, 0.46).normalize() } };

const BEAD_VS = /* glsl */`
attribute float aSize;
attribute vec3 aColor;
uniform float uR;
uniform float uVH;
uniform vec3 uLight;
varying vec3 vColor;
varying vec3 vL;
varying float vD0;
varying float vD1;
varying float vAO;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  // beads behind the sculpture's centre sit in its shade
  float cz = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z;
  vAO = clamp(1.0 + (mv.z - cz) * 0.32, 0.7, 1.06);
  float r = uR * aSize;
  vColor = aColor;
  vL = normalize((viewMatrix * vec4(uLight, 0.0)).xyz);
  vec4 c0 = projectionMatrix * mv;
  vec4 c1 = projectionMatrix * (mv + vec4(0.0, 0.0, r, 0.0));
  vD0 = c0.z / c0.w; vD1 = c1.z / c1.w;
  gl_Position = c0;
  gl_PointSize = aSize <= 0.001 ? 0.0 : max(1.0, r * projectionMatrix[1][1] * uVH / -mv.z);
}`;
const BEAD_FS = /* glsl */`
varying vec3 vColor;
varying vec3 vL;
varying float vD0;
varying float vD1;
varying float vAO;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y;
  float d = length(p);
  float aa = fwidth(d) * 1.25;
  float a = 1.0 - smoothstep(1.0 - aa, 1.0, d);
  if (a < 0.02) discard;
  float r2 = min(d * d, 1.0);
  vec3 n = vec3(p, sqrt(1.0 - r2));
  float wrap = max((dot(n, vL) + 0.3) / 1.3, 0.0);
  vec3 h = normalize(vL + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, h), 0.0), 56.0);
  float hemi = 0.4 + 0.6 * (0.5 + 0.5 * n.y);
  float fres = pow(1.0 - n.z, 2.4);
  // darker terminator and a dark rim on every bead, so white-on-white forms still read
  vec3 col = vColor * (0.27 + 0.2 * hemi + 0.56 * wrap);
  col *= 0.6 + 0.4 * smoothstep(0.0, 0.8, n.z);
  col *= vAO;
  col += spec * 0.5 + fres * vec3(0.03, 0.035, 0.05);
  gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), a);
  gl_FragDepth = mix(vD0, vD1, n.z) * 0.5 + 0.5;
}`;
const SHADOW_VS = /* glsl */`
attribute float aSize;
uniform float uR;
uniform float uVH;
uniform float uGround;
uniform float uAlpha;
uniform vec3 uLight;
varying float vA;
varying float vFlat;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  float hgt = max(w.y - uGround, 0.0);
  vec3 g = vec3(w.x - uLight.x / uLight.y * hgt * 0.55, uGround + 0.002, w.z - uLight.z / uLight.y * hgt * 0.55);
  vec4 mv = viewMatrix * vec4(g, 1.0);
  gl_Position = projectionMatrix * mv;
  float r = uR * aSize * (2.4 + hgt * 1.4);
  gl_PointSize = aSize <= 0.001 ? 0.0 : r * projectionMatrix[1][1] * uVH / -mv.z;
  vA = aSize <= 0.001 ? 0.0 : uAlpha / (1.0 + hgt * 1.8);
  vFlat = max(abs((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).z), 0.18);
}`;
const SHADOW_FS = /* glsl */`
varying float vA;
varying float vFlat;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  p.y /= vFlat;
  float d2 = dot(p, p);
  if (d2 > 1.0) discard;
  float a = 1.0 - d2; a *= a;
  gl_FragColor = vec4(0.14, 0.15, 0.21, min(1.0, a * vA * 1.7));
}`;

function shape(pts, N, sort = true) {
  if (sort) pts.sort((a, b) => (a[0] * 0.8 + a[1] * 0.45 + a[2] * 0.25) - (b[0] * 0.8 + b[1] * 0.45 + b[2] * 0.25));
  N = N || pts.length;
  const M = Math.max(1, pts.length), p = new Float32Array(N * 3), s = new Float32Array(N), c = new Float32Array(N * 3);
  let prev = -1;
  for (let i = 0; i < N; i++) {
    const j = Math.min(M - 1, Math.floor((i * M) / N)), q = pts[j] || [0, 0, 0, 0], col = PAL[q[3] || 0];
    p[i * 3] = q[0]; p[i * 3 + 1] = q[1]; p[i * 3 + 2] = q[2];
    s[i] = j !== prev ? 1 : 0; prev = j;
    c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
  }
  return { p, s, c, n: Math.min(M, N) };
}
const maxLen = (...lists) => Math.max(...lists.map((l) => l.length));

/* a family of related shapes sharing bead slots: unchanged points keep their bead,
   moved points travel from the nearest vanished point, new points grow in from `enter`.
   Returns the shapes with .N = number of slots used. */
function family(list, enter = [0, 0, 0]) {
  const K = (q) => Math.round(q[0] * 400) + ',' + Math.round(q[1] * 400) + ',' + Math.round(q[2] * 400);
  const keyToSlot = new Map(), uses = [];
  let n = 0;
  list.forEach((pts, k) => {
    const use = new Map(), fresh = [];
    pts.forEach((q) => { const sl = keyToSlot.get(K(q)); if (sl !== undefined && !use.has(sl)) use.set(sl, q); else fresh.push(q); });
    const van = k > 0 ? [...uses[k - 1].keys()].filter((sl) => !use.has(sl)) : [];
    fresh.forEach((q) => {
      let best = -1, bd = Infinity;
      for (let j = 0; j < van.length; j++) {
        const o = uses[k - 1].get(van[j]), d = (o[0] - q[0]) ** 2 + (o[1] - q[1]) ** 2 + (o[2] - q[2]) ** 2;
        if (d < bd) { bd = d; best = j; }
      }
      let sl;
      if (best >= 0 && bd < 1.5) { sl = van[best]; van.splice(best, 1); } else sl = n++;
      use.set(sl, q); keyToSlot.set(K(q), sl);
    });
    uses.push(use);
  });
  const N = n;
  const out = uses.map((use, k) => {
    const p = new Float32Array(N * 3), s = new Float32Array(N), c = new Float32Array(N * 3);
    for (let sl = 0; sl < N; sl++) {
      let q = use.get(sl), vis = 1;
      if (!q) {
        vis = 0;
        for (let d = 1; d < uses.length && !q; d++) q = (uses[k - d] && uses[k - d].get(sl)) || (uses[k + d] && uses[k + d].get(sl));
        if (!q) q = [0, 0, 0, 0];
      }
      const col = PAL[q[3] || 0];
      p[sl * 3] = q[0] + (vis ? 0 : enter[0]); p[sl * 3 + 1] = q[1] + (vis ? 0 : enter[1]); p[sl * 3 + 2] = q[2] + (vis ? 0 : enter[2]);
      s[sl] = vis; c[sl * 3] = col.r; c[sl * 3 + 1] = col.g; c[sl * 3 + 2] = col.b;
    }
    return { p, s, c };
  });
  out.N = N;
  return out;
}

class Beads {
  constructor(parent, N, r, { shadow = true, ground = 0, shadowAlpha = 0.05 } = {}) {
    this.N = N; this.r = r;
    const geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos); geo.setAttribute('aSize', this.aSize); geo.setAttribute('aColor', this.aCol);
    const mat = new THREE.ShaderMaterial({ uniforms: { uR: { value: r }, uVH: PU.uVH, uLight: PU.uLight }, vertexShader: BEAD_VS, fragmentShader: BEAD_FS });
    mat.alphaToCoverage = true;
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    parent.add(pts); this.mesh = pts;
    if (shadow) {
      const sm = new THREE.ShaderMaterial({
        uniforms: { uR: { value: r }, uVH: PU.uVH, uLight: PU.uLight, uGround: { value: ground }, uAlpha: { value: shadowAlpha } },
        vertexShader: SHADOW_VS, fragmentShader: SHADOW_FS, transparent: true, depthWrite: false,
      });
      const sh = new THREE.Points(geo, sm);
      sh.frustumCulled = false; sh.renderOrder = -1;
      parent.add(sh); this.shadow = sh;
    }
    this.P = new Float32Array(N * 3); this.S = new Float32Array(N); this.C = new Float32Array(N * 3);
    this.A = { p: new Float32Array(N * 3), s: new Float32Array(N), c: new Float32Array(N * 3) };
    this.B = null; this.u = 1; this.dur = 1; this.D = new Float32Array(N); this.spread = 0.4; this.lift = 0.3;
    this.seed = new Float32Array(N); this.dir = new Float32Array(N * 3); this.rnd = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      this.seed[i] = Math.random();
      const a = Math.random() * TAU, z = Math.random() * 2 - 1, k = Math.sqrt(1 - z * z);
      this.dir[i * 3] = Math.cos(a) * k; this.dir[i * 3 + 1] = z; this.dir[i * 3 + 2] = Math.sin(a) * k;
      this.rnd[i * 3] = Math.random(); this.rnd[i * 3 + 1] = Math.random(); this.rnd[i * 3 + 2] = Math.random();
    }
  }
  jump(sh) { this.P.set(sh.p); this.S.set(sh.s); this.C.set(sh.c); this.B = sh; this.u = 1; this._a = this._b = null; }
  delays(sh, spread) {
    let mn = Infinity, mx = -Infinity;
    const k = (i) => sh.p[i * 3] * 0.8 + sh.p[i * 3 + 1] * 0.45 + sh.p[i * 3 + 2] * 0.25;
    for (let i = 0; i < this.N; i++) { const v = k(i); if (v < mn) mn = v; if (v > mx) mx = v; }
    const rg = Math.max(1e-6, mx - mn);
    for (let i = 0; i < this.N; i++) this.D[i] = spread * (0.85 * ((k(i) - mn) / rg) + 0.15 * this.seed[i]);
  }
  morph(sh, dur = 1.3, spread = 0.4, lift = 0.35) {
    if (this.B === sh) return;
    this.A.p.set(this.P); this.A.s.set(this.S); this.A.c.set(this.C);
    this.B = sh; this.u = 0; this.dur = dur; this.spread = spread; this.lift = lift; this._a = this._b = null;
    this.delays(sh, spread);
    if (reduce) { this.u = 1; this.jump(sh); }
  }
  mix(A, B, u) {
    const { P, S, C, D, N, seed } = this, sp = this.spread, lift = this.lift;
    for (let i = 0; i < N; i++) {
      const q = clamp((u - D[i]) / (1 - sp));
      const e = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
      const i3 = i * 3;
      P[i3] = A.p[i3] + (B.p[i3] - A.p[i3]) * e;
      P[i3 + 1] = A.p[i3 + 1] + (B.p[i3 + 1] - A.p[i3 + 1]) * e;
      P[i3 + 2] = A.p[i3 + 2] + (B.p[i3 + 2] - A.p[i3 + 2]) * e + Math.sin(e * Math.PI) * lift * (0.5 + seed[i]);
      S[i] = A.s[i] + (B.s[i] - A.s[i]) * e;
      C[i3] = A.c[i3] + (B.c[i3] - A.c[i3]) * e;
      C[i3 + 1] = A.c[i3 + 1] + (B.c[i3 + 1] - A.c[i3 + 1]) * e;
      C[i3 + 2] = A.c[i3 + 2] + (B.c[i3 + 2] - A.c[i3 + 2]) * e;
    }
  }
  scrub(A, B, u, spread = 0.45, lift = 0.4) {
    if (this._a !== A || this._b !== B) { this.spread = spread; this.lift = lift; this.delays(B, spread); this._a = A; this._b = B; }
    this.B = null; this.u = 1;
    this.mix(A, B, u);
  }
  step(dt) { if (this.B && this.u < 1) { this.u = Math.min(1, this.u + dt / this.dur); this.mix(this.A, this.B, this.u); } }
  write(mod) {
    const pa = this.aPos.array, sa = this.aSize.array, ca = this.aCol.array, o = TMP, { P, S, C } = this;
    for (let i = 0; i < this.N; i++) {
      const i3 = i * 3;
      o.x = P[i3]; o.y = P[i3 + 1]; o.z = P[i3 + 2]; o.s = S[i]; o.r = C[i3]; o.g = C[i3 + 1]; o.b = C[i3 + 2];
      if (mod) mod(i, o);
      pa[i3] = o.x; pa[i3 + 1] = o.y; pa[i3 + 2] = o.z;
      sa[i] = o.s > 0 ? o.s : 0;
      ca[i3] = o.r; ca[i3 + 1] = o.g; ca[i3 + 2] = o.b;
    }
    this.aPos.needsUpdate = true; this.aSize.needsUpdate = true; this.aCol.needsUpdate = true;
  }
}
const isAcc = (o) => o.b > o.r + 0.35;
const tint = (o, c, k) => { o.r += (c.r - o.r) * k; o.g += (c.g - o.g) * k; o.b += (c.b - o.b) * k; };

/* pointer → point on a plane in an object's local space */
const _rr = new THREE.Ray(), _hp = new THREE.Vector3(), _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2(), _inv = new THREE.Matrix4(), _pl = new THREE.Plane();
function hit(v, obj, axis = 'z', c = 0) {
  if (!v.hover) return null;
  _ndc.set(clamp(v.px, -1, 1), -clamp(v.py, -1, 1));
  _ray.setFromCamera(_ndc, v.camera);
  _inv.copy(obj.matrixWorld).invert();
  const r = _rr.copy(_ray.ray).applyMatrix4(_inv);
  _pl.set(axis === 'y' ? V(0, 1, 0) : V(0, 0, 1), -c);
  return r.intersectPlane(_pl, _hp);
}
/* beads near the pointer rise toward the viewer and glow */
function bulge(h, o, R = 0.6, k = 0.32, axis = 'z') {
  if (!h) return 0;
  const dx = o.x - h.x, dy = axis === 'z' ? o.y - h.y : o.z - h.z, d2 = dx * dx + dy * dy;
  if (d2 > R * R) return 0;
  const f = 1 - Math.sqrt(d2) / R, ff = f * f * (3 - 2 * f);
  if (axis === 'z') o.z += ff * k; else o.y += ff * k;
  o.s *= 1 + ff * 0.35;
  if (!isAcc(o)) tint(o, SOFT, ff * 0.6);
  return ff;
}

/* ---------- point-set builders ---------- */
const _cv = document.createElement('canvas'), _cg = _cv.getContext('2d', { willReadFrequently: true });
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function cut(g, fn) { g.save(); g.globalCompositeOperation = 'destination-out'; fn(); g.restore(); }
function sample(w, h, draw, res) {
  const W2 = Math.round(w * res), H2 = Math.round(h * res);
  _cv.width = W2; _cv.height = H2; _cg.clearRect(0, 0, W2, H2);
  _cg.save(); _cg.scale(W2 / w, H2 / h); draw(_cg, w, h); _cg.restore();
  return { d: _cg.getImageData(0, 0, W2, H2).data, W2, H2 };
}
function colOf(d, k) {
  const r = d[k], g = d[k + 1], b = d[k + 2];
  if (b > 150 && r < 120 && g < 120) return 1;
  if (g > 150 && r < 120 && b < 120) return 2;
  if (r > 150 && g < 120 && b < 120) return 3;
  return 0;
}
/* sample a drawing (black → porcelain, #00f → blue, #0f0 → grey, #f00 → soft blue) into beads.
   `base` is a flat plate; `top` is raised by `raise` and repeated `layers` deep. */
function relief({ w, h, sp = 0.07, base, top, layers = 1, dx = 0, dy = 0, dz = 0, baseCol = 0, raise = 1.3, res = RES }) {
  const pts = [], s2 = sp / res;
  const add2 = (smp, fn) => {
    const { d, W2, H2 } = smp;
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      const k = (y * W2 + x) * 4;
      if (d[k + 3] > 110) fn((x - W2 / 2 + 0.5) * s2 + dx, (H2 / 2 - y - 0.5) * s2 + dy, d, k);
    }
  };
  if (base) add2(sample(w, h, base, res), (x, y) => pts.push([x, y, dz, baseCol]));
  if (top) {
    const z0 = base ? dz + s2 * raise : dz;
    add2(sample(w, h, top, res), (x, y, d, k) => { const c = colOf(d, k); for (let l = 0; l < layers; l++) pts.push([x, y, z0 - l * s2 * 0.85, c]); });
  }
  return pts;
}
function slab(pts, cx, cy, cz, w, d, sp, col, rows = 2, rc = 2) {
  const nx = Math.round(w / sp), nz = Math.round(d / sp);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const ci = Math.min(i, nx - i), cj = Math.min(j, nz - j);
    if (ci < rc && cj < rc && Math.hypot(rc - ci, rc - cj) > rc + 0.2) continue;
    const x = cx - w / 2 + i * sp, z = cz - d / 2 + j * sp;
    pts.push([x, cy, z, col]);
    const edge = i === 0 || j === 0 || i === nx || j === nz || (ci < rc && cj < rc && Math.hypot(rc - ci, rc - cj) > rc - 0.9);
    if (edge) for (let r = 1; r <= rows; r++) pts.push([x, cy - r * sp, z, col === 1 ? 1 : 0]);
  }
}
function disc(pts, cx, cy, cz, R, sp, col, rimRows = 2, rimCol = col) {
  pts.push([cx, cy, cz, col]);
  for (let r = sp; r <= R + 1e-6; r += sp) {
    const n = Math.max(6, Math.round((TAU * r) / sp));
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; pts.push([cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r, col]); }
  }
  const n = Math.round((TAU * R) / sp);
  for (let k = 1; k <= rimRows; k++) for (let i = 0; i < n; i++) { const a = (i / n) * TAU; pts.push([cx + Math.cos(a) * R, cy - k * sp, cz + Math.sin(a) * R, rimCol]); }
}
function ringBeads(parent, n, R, y, r) {
  const b = new Beads(parent, n, r, { shadow: false });
  const pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; pts.push([Math.cos(a) * R, y, Math.sin(a) * R, 2]); }
  b.jump(shape(pts, n, false));
  return b;
}
/* a small website, drawn for relief sampling (w≈46, h≈34) */
function siteTop(kind = 'site', accentBar = false) {
  return (g, w) => {
    const u = w / 46;
    g.scale(u, u);
    g.fillStyle = '#000';
    [4, 7, 10].forEach((x) => circle(g, x, 3.2, 1.05));
    g.fillStyle = accentBar ? '#00f' : '#0f0'; rr(g, 15, 2, 16, 2.6, 1.3); g.fill();
    if (kind === 'site') {
      g.fillStyle = '#00f'; rr(g, 3, 7, 3, 3, 0.8); g.fill();
      g.fillStyle = '#000'; [30, 36].forEach((x) => { rr(g, x, 8, 4.5, 1.4, 0.7); g.fill(); });
      rr(g, 3, 12.5, 18, 2.6, 1); g.fill(); rr(g, 3, 16.5, 13, 2.6, 1); g.fill();
      g.fillStyle = '#0f0'; rr(g, 3, 21, 16, 1.3, 0.6); g.fill();
      g.fillStyle = '#00f'; rr(g, 3, 24, 9, 3.4, 1.7); g.fill();
      g.fillStyle = '#0f0'; rr(g, 24, 11, 19, 14, 2); g.fill();
      g.fillStyle = '#000'; circle(g, 32, 18, 4.2);
      g.fillStyle = '#00f'; circle(g, 38.5, 14.5, 1.8);
      g.fillStyle = '#0f0'; [3, 17, 31].forEach((x) => { rr(g, x, 28, 12, 3.6, 1.2); g.fill(); });
    } else if (kind === 'shop') {
      // storefront: logo, search, cart with badge, banner with product, four product cards
      g.fillStyle = '#00f'; rr(g, 3, 1.9, 3.2, 3.2, 0.9); g.fill();
      g.fillStyle = '#0f0'; rr(g, 18, 2.1, 15, 2.8, 1.4); g.fill();
      g.fillStyle = '#000'; rr(g, 38.4, 2.2, 3.6, 2.8, 0.8); g.fill();
      g.fillStyle = '#00f'; circle(g, 42.4, 2.2, 1.1);
      g.fillStyle = '#0f0'; rr(g, 3, 7.2, 40, 10.6, 2); g.fill();
      g.fillStyle = '#000'; rr(g, 6, 9.6, 15, 2.3, 1); g.fill(); rr(g, 6, 12.8, 10, 1.6, 0.8); g.fill();
      g.fillStyle = '#00f'; rr(g, 6, 15.1, 8, 1.6, 0.8); g.fill();
      g.fillStyle = '#000'; circle(g, 34, 12.5, 4);
      g.fillStyle = '#00f'; circle(g, 37.8, 9.4, 1.3);
      for (let i = 0; i < 4; i++) {
        const x = 3 + i * 10.3;
        g.fillStyle = '#0f0'; rr(g, x, 20, 9.1, 6.6, 1.3); g.fill();
        g.fillStyle = '#000'; rr(g, x, 27.8, 7, 1.4, 0.7); g.fill();
        g.fillStyle = i === 1 ? '#00f' : '#000'; rr(g, x, 30.2, 4.2, 1.7, 0.8); g.fill();
        g.fillStyle = '#00f'; circle(g, x + 8, 31.05, 1.05);
      }
    } else if (kind === 'learn') {
      // course site: video player with play button and progress, lesson list, progress ring
      g.fillStyle = '#00f'; circle(g, 4.6, 3.5, 1.6);
      g.fillStyle = '#000'; [9, 15, 21].forEach((x) => { rr(g, x, 2.8, 4.6, 1.4, 0.7); g.fill(); }); circle(g, 41.4, 3.5, 1.6);
      g.fillStyle = '#0f0'; rr(g, 3, 7.2, 26.5, 15.6, 2); g.fill();
      g.fillStyle = '#000'; circle(g, 16.25, 15, 3.8);
      g.fillStyle = '#00f'; g.beginPath(); g.moveTo(15, 12.8); g.lineTo(15, 17.2); g.lineTo(18.7, 15); g.closePath(); g.fill();
      g.fillStyle = '#0f0'; rr(g, 3, 24.4, 26.5, 1.5, 0.75); g.fill();
      g.fillStyle = '#00f'; rr(g, 3, 24.4, 17, 1.5, 0.75); g.fill();
      g.fillStyle = '#000'; rr(g, 3, 27.8, 19, 2.4, 1); g.fill();
      g.fillStyle = '#0f0'; rr(g, 3, 31.2, 12, 1.3, 0.65); g.fill();
      for (let i = 0; i < 5; i++) {
        const y = 8.4 + i * 3.4;
        g.fillStyle = i < 3 ? '#00f' : '#0f0'; circle(g, 33.4, y + 0.8, 1.1);
        g.fillStyle = '#000'; rr(g, 35.6, y, 7.6, 1.6, 0.8); g.fill();
      }
      g.lineWidth = 1.5; g.strokeStyle = '#0f0'; g.beginPath(); g.arc(38, 28.6, 3.1, 0, TAU); g.stroke();
      g.strokeStyle = '#00f'; g.beginPath(); g.arc(38, 28.6, 3.1, -Math.PI / 2, -Math.PI / 2 + TAU * 0.65); g.stroke();
    } else if (kind === 'app') {
      g.fillStyle = '#0f0'; rr(g, 3, 7, 9, 24, 1.5); g.fill();
      g.fillStyle = '#000'; rr(g, 15, 8, 14, 2.4, 1); g.fill();
      [15, 25, 35].forEach((x) => { rr(g, x, 13, 8, 5, 1.2); g.fill(); });
      [5, 8, 6, 10, 9, 12, 11, 14].forEach((v, i) => { g.fillStyle = i > 5 ? '#00f' : '#000'; rr(g, 15 + i * 3.4, 31 - v, 2.2, v, 0.8); g.fill(); });
    } else {
      g.fillStyle = '#000'; rr(g, 3, 8, 16, 2.4, 1); g.fill();
      g.fillStyle = '#00f'; rr(g, 34, 7.5, 9, 3.4, 1.7); g.fill();
      for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#000' : '#0f0'; rr(g, 3, 13 + i * 4, 40, 2.6, 1.1); g.fill(); }
    }
  };
}
const plate = (r = 3) => (g, w, h) => { g.fillStyle = '#000'; rr(g, 0, 0, w, h, r); g.fill(); };

/* ================================================================
   HERO · particles gather into the Slate logo, which becomes a rocket
   Loose porcelain dust spirals in and settles into the Slate mark (blue
   window, title-bar marks, cursor), all in the site's blue. The cursor clicks,
   the mark rolls up row by row into a blue rocket, ignites and lifts off.
   Timing is shared with the deploy log in app.js (S.HERO).
   ================================================================ */
const SLATE_D = {
  frame: 'M9.54234 16.5221H5.07748C4.52579 16.5221 4.03825 16.5092 3.5892 16.4323C1.2413 16.1372 0.599797 14.9055 0.599797 11.544V5.5652C0.586967 2.21656 1.22847 0.984877 3.5892 0.689786C4.02542 0.625636 4.51296 0.599976 5.07748 0.599976H13.1219C13.6736 0.599976 14.1612 0.612806 14.6102 0.689786C16.9581 0.984877 17.5996 2.21656 17.5996 5.57803V11.7108L12.66 9.95308C11.7748 9.64516 10.9023 10.4663 11.1589 11.3772L12.4548 15.9832C12.7627 17.0738 14.2766 17.1379 14.6744 16.073L15.1362 14.8285C15.2645 14.4821 15.5468 14.2127 15.8932 14.11L16.8426 13.8149',
  bar: 'M9.4541 4.73126H14.1884',
};
function rocketPts(sp, y0, C = { nose: 1, band: 1, rim: 1, glass: 3, fin: 1, bell: 2 }) {
  const pts = [], dy = sp * 0.86;
  const prof = (y) => {
    if (y < 0.26) return 0.27 + 0.065 * Math.sin((y / 0.26) * Math.PI / 2);
    if (y < 1.38) return 0.335 + 0.018 * Math.sin(((y - 0.26) / 1.12) * Math.PI);
    const q = (y - 1.38) / 0.86;
    return 0.335 * Math.pow(Math.max(0, 1 - q * q), 0.6);
  };
  let row = 0;
  for (let y = 0; y <= 2.22; y += dy, row++) {
    const r = Math.max(0.02, prof(y)), n = Math.max(1, Math.round((TAU * r) / sp)), off = (row % 2) * 0.5;
    for (let k = 0; k < n; k++) {
      const a = ((k + off) / n) * TAU;
      let c = 0;
      if (y > 1.98) c = C.nose;
      else if (y > 1.27 && y < 1.38) c = C.band;
      else if (y < 0.1) c = C.bell;
      const da = Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)) * r, wd = Math.hypot(da, y - 0.92);
      if (wd < 0.19) c = wd > 0.13 ? C.rim : C.glass;
      pts.push([Math.cos(a) * r, y0 + y, Math.sin(a) * r, c]);
    }
  }
  // engine bell
  for (let y = -0.02; y > -0.13; y -= dy) {
    const r = 0.15 + (-y / 0.13) * 0.07, n = Math.round((TAU * r) / sp);
    for (let k = 0; k < n; k++) { const a = (k / n) * TAU; pts.push([Math.cos(a) * r, y0 + y, Math.sin(a) * r, C.bell]); }
  }
  // three swept fins (none in front of the window)
  [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6].forEach((a) => {
    const ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca;
    for (let u = sp; u <= 0.31; u += sp * 0.9) {
      const bot = -0.13 + u * 0.3, top = 0.62 - u * 1.25;
      for (let y = bot; y <= top; y += dy) {
        const rb = prof(Math.max(0, y)) + u;
        for (const t of [-0.4, 0.4]) pts.push([ca * rb + px * sp * t, y0 + y, sa * rb + pz * sp * t, C.fin]);
      }
    }
  });
  return pts;
}

/* a slender launch vehicle: core stage with a pointed fairing, two strap-on
   boosters, four slim swept fins, one engine bell. Colours: C.accent / C.bell */
function launcherPts(sp, y0, C = { accent: 1, bell: 2 }) {
  const pts = [], dy = sp * 0.86, R0 = 0.2, TOP = 1.92, NOSE = 0.62;
  const ring = (cx, cz, r, y, c, off) => {
    const n = Math.max(1, Math.round((TAU * r) / sp));
    for (let k = 0; k < n; k++) { const a = ((k + off) / n) * TAU; pts.push([cx + Math.cos(a) * r, y0 + y, cz + Math.sin(a) * r, c]); }
  };
  // core stage + fairing
  let row = 0;
  for (let y = 0; y <= TOP + NOSE; y += dy, row++) {
    let r = R0;
    if (y > TOP) { const q = (y - TOP) / NOSE; r = R0 * Math.pow(Math.max(0, 1 - Math.pow(q, 1.7)), 0.72); }
    let c = 0;
    if ((y > TOP - 0.1 && y < TOP - 0.02) || y > TOP + NOSE - 0.12) c = C.accent;   // fairing band and tip
    else if (Math.abs(y - 1.02) < dy * 0.55) c = C.accent;                             // interstage line
    ring(0, 0, Math.max(0.015, r), y, c, (row % 2) * 0.5);
  }
  // engine bell
  for (let y = -0.02; y > -0.14; y -= dy) ring(0, 0, 0.11 + (-y / 0.14) * 0.06, y, C.bell, 0);
  // two boosters on either side, with pointed caps
  const RB = 0.095, BH = 1.05, BN = 0.26;
  [-1, 1].forEach((side) => {
    const cx = side * (R0 + RB + 0.012);
    let br = 0;
    for (let y = 0.04; y <= BH + BN; y += dy, br++) {
      let r = RB;
      if (y > BH) { const q = (y - BH) / BN; r = RB * Math.pow(Math.max(0, 1 - q * q), 0.6); }
      ring(cx, 0, Math.max(0.012, r), y, (y > BH - 0.08 && y < BH) ? C.accent : 0, (br % 2) * 0.5);
    }
    for (let y = 0.02; y > -0.08; y -= dy) ring(cx, 0, 0.06 + (-y / 0.08) * 0.03, y, C.bell, 0);
  });
  // four slim swept fins between the boosters
  [Math.PI / 2, -Math.PI / 2].forEach((a) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let u = sp * 0.8; u <= 0.17; u += sp * 0.85) {
      const bot = -0.1 + u * 0.5, top = 0.46 - u * 1.9;
      for (let y = bot; y <= top; y += dy) pts.push([ca * (R0 + u), y0 + y, sa * (R0 + u), C.bell]);
    }
  });
  return pts;
}

/* ---------- v2 engine (kept for the hero lab): beads as instanced lit spheres with real shadows ---------- */
const BEAD_GEO = new THREE.IcosahedronGeometry(1, 1);
const BEAD_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0 });
class BeadsIM extends Beads {
  constructor(parent, N, r, { shadow = true } = {}) {
    super(parent, N, r, { shadow: false });
    parent.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose();
    const m = new THREE.InstancedMesh(BEAD_GEO, BEAD_MAT, N);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false;
    parent.add(m); this.mesh = m;
  }
  write(mod) {
    const a = this.mesh.instanceMatrix.array, col = this.mesh.instanceColor.array, r = this.r, o = TMP, { P, S, C } = this;
    for (let i = 0; i < this.N; i++) {
      const i3 = i * 3;
      o.x = P[i3]; o.y = P[i3 + 1]; o.z = P[i3 + 2]; o.s = S[i]; o.r = C[i3]; o.g = C[i3 + 1]; o.b = C[i3 + 2];
      if (mod) mod(i, o);
      const s = (o.s > 0 ? o.s : 0) * r, j = i * 16;
      a[j] = s; a[j + 1] = 0; a[j + 2] = 0; a[j + 3] = 0;
      a[j + 4] = 0; a[j + 5] = s; a[j + 6] = 0; a[j + 7] = 0;
      a[j + 8] = 0; a[j + 9] = 0; a[j + 10] = s; a[j + 11] = 0;
      a[j + 12] = o.x; a[j + 13] = o.y; a[j + 14] = o.z; a[j + 15] = 1;
      col[i3] = o.r; col[i3 + 1] = o.g; col[i3 + 2] = o.b;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}
function ringBeadsIM(parent, n, R, y, r) {
  const b = new BeadsIM(parent, n, r, { shadow: false });
  const pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; pts.push([Math.cos(a) * R, y, Math.sin(a) * R, 2]); }
  b.jump(shape(pts, n, false));
  return b;
}

/* HERO v1 · clay deploy: a git branch sends a light bead to build tiles, the screen goes live */
function heroV1(v, D) {
  const s = v.scene, cam = v.camera;
  cam.fov = 26;
  stage(s, { size: 5.5, light: [-5, 10, 7], shadow: 0.13 });
  const root = group(s);
  add(root, rb(5.8, 0.44, 3.8, 0.22), M.clay, 0, 0.22, 0);
  add(root, rb(3.1, 0.05, 0.28, 0.025), M.shade, -0.03, 0.455, 0.75);

  // screen
  const scr = group(root, -0.1, 0.44, -0.75);
  add(scr, rb(0.9, 0.12, 0.6, 0.06), M.shade, 0, 0.06, 0);
  add(scr, rb(0.22, 0.5, 0.14, 0.05), M.shade, 0, 0.37, -0.05);
  add(scr, rb(2.9, 1.86, 0.2, 0.1), M.clay, 0, 1.55, 0);
  const sTex = ctex(1024, 624, drawScreen, { kind: 'site', live: 0 });
  face(scr, 2.66, 1.62, sTex, 0, 1.55, 0.102);

  // live pill
  const pill = group(scr, 1.2, 2.42, 0.3);
  add(pill, rb(0.92, 0.32, 0.12, 0.16), M.clay);
  const pTex = ctex(256, 88, (c, w, h) => {
    c.fillStyle = '#22C55E'; c.beginPath(); c.arc(h * 0.62, h / 2, h * 0.14, 0, TAU); c.fill();
    c.fillStyle = 'rgba(34,197,94,.2)'; c.beginPath(); c.arc(h * 0.62, h / 2, h * 0.26, 0, TAU); c.fill();
    c.fillStyle = '#1C1E23'; c.font = `600 ${h * 0.42}px ${FONT}`; c.textBaseline = 'middle'; c.fillText('Live', h * 1.05, h * 0.53);
  });
  face(pill, 0.8, 0.275, pTex, 0, 0, 0.062);
  pill.scale.setScalar(0.001);

  // git branch sculpture
  const git = group(root, -2.15, 0.44, 0.75);
  git.rotation.y = 0.7;
  add(git, cyl(0.55, 0.6, 0.16), M.shade, 0, 0.08, 0);
  const A = V(-0.2, 0.42, 0), B = V(-0.2, 1.42, 0), C = V(0.3, 1.12, 0);
  add(git, tube([A, B], 0.065), M.clay);
  add(git, tube([V(-0.2, 0.6, 0), V(0.3, 0.68, 0), C], 0.065), M.clay);
  add(git, sph(0.15), M.clay, A.x, A.y, A.z);
  add(git, sph(0.15), M.clay, B.x, B.y, B.z);
  const head = add(git, sph(0.16), M.blue, C.x, C.y, C.z);

  // build layers
  const tiles = [0, 1, 2].map((i) => add(root, rb(1.0, 0.2, 1.0, 0.08), i === 2 ? M.blue : M.clay, 2.05, 0, 0.75));
  const tileY = (i) => 0.54 + i * 0.23;

  // light bead + trail
  const bead = [0, 1, 2, 3].map((i) => { const m = add(root, sph(0.09 - i * 0.015, 20, 14), i ? M.glowSoft : M.glow); m.castShadow = false; return m; });

  // pulse ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96), new THREE.MeshBasicMaterial({ color: 0x4a66ff, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(-0.1, 0.447, -0.75); root.add(ring);

  // floaters
  const fl = [
    [new THREE.TorusGeometry(0.32, 0.12, 28, 72), M.clay, -2.55, 2.75, -1.3],
    [sph(0.3), M.clay, 2.55, 3.0, -1.35],
    [sph(0.15), M.blue, 2.75, 2.05, 0.2],
    [rb(0.42, 0.42, 0.42, 0.1), M.clay, -3.0, 1.55, 1.25],
    [new THREE.CapsuleGeometry(0.12, 0.4, 8, 24), M.shade, 1.05, 3.25, -1.7],
    [sph(0.09, 24, 16), M.violet, -1.35, 3.0, -0.4],
  ].map(([g, m, x, y, z], i) => ({ m: add(root, g, m, x, y, z), base: V(x, y, z), ph: i * 1.7, rs: 0.3 + (i % 3) * 0.15 }));

  const H = D.H;
  const heroEl = D.el;
  const target = V(0.25, 0.8, 0.2);
  let lastKey = '';

  return (t, dt) => {
    const ph = reduce ? 8 : ((performance.now() - D.t0()) / 1000) % H.cycle;
    const hp = clamp(D.scrollY() / Math.max(1, heroEl.offsetHeight * 0.9));
    const intro = reduce ? 1 : E.out(clamp(t / 1.2));

    // camera
    const az = 0.55 + v.sx * 0.16 + hp * 0.2, el = 0.38 - v.sy * 0.07 + hp * 0.22;
    frameCam(cam, target, dirOf(az, el), 3.3 * (1 + hp * 0.12));
    root.position.y = (1 - intro) * -0.6;

    // bead: push travels from git to the build layers
    const bp = clamp((ph - H.lines[0]) / 1.3);
    bead.forEach((b, i) => {
      const q = E.inOut(clamp(bp - i * 0.04));
      b.visible = bp > 0 && bp < 1;
      b.position.set(lerp(-1.6, 1.55, q), 0.53, 0.75);
    });
    head.scale.setScalar(1 + Math.max(0, Math.sin(clamp(ph / 0.6) * Math.PI)) * 0.35);

    // tiles drop as the build runs, lift away at the end of the loop
    const drops = [H.lines[2], H.lines[3], H.lines[4]];
    const exitP = clamp((ph - H.exit) / 0.6);
    tiles.forEach((m, i) => {
      const p = clamp((ph - drops[i]) / 0.6);
      m.visible = p > 0 && exitP < 1;
      const y = tileY(i) + (1 - E.bounce(p)) * 2.2 + E.in2(exitP) * 2.5;
      m.position.y = y;
      const k = wob(ph - drops[i] - 0.25) * 0.25 + wob(t - v.click) * 0.2;
      squash(m, k);
      m.material = i === 2 ? M.blue : M.clay;
    });

    // screen state
    let key, st;
    if (ph >= H.live && ph < H.exit) { const lp = clamp((ph - H.live) / 0.9); key = 'L' + Math.round(lp * 20); st = { kind: 'site', live: lp }; }
    else if (ph >= H.lines[1] && ph < H.live) { const f = Math.floor(ph * 14); key = 'S' + f; st = { kind: 'site', live: 0, shimmer: ((ph - H.lines[1]) / 1.4) % 1 }; }
    else { key = 'I'; st = { kind: 'site', live: 0 }; }
    if (key !== lastKey) { lastKey = key; sTex.redraw(st); }

    // live pill + ring
    const pp = ph >= H.live ? clamp((ph - H.live - 0.2) / 0.55) : 0;
    pill.scale.setScalar(Math.max(0.001, (ph < H.exit ? E.back(pp) : 1 - clamp((ph - H.exit) / 0.35))));
    pill.position.y = 2.42 + Math.sin(t * 2) * 0.03;
    const rp = clamp((ph - H.live) / 1.4);
    ring.scale.setScalar(0.5 + E.out(rp) * 2.4);
    ring.material.opacity = rp > 0 && rp < 1 ? (1 - rp) * 0.5 : 0;

    // floaters bob, spread out on scroll, lean toward the pointer
    fl.forEach((f, i) => {
      const spread = 1 + hp * 0.55;
      f.m.position.set(f.base.x * spread + v.sx * 0.12 * (i % 2 ? 1 : -1), f.base.y + Math.sin(t * 1.1 + f.ph) * 0.12 + hp * 0.8, f.base.z);
      f.m.rotation.x = t * f.rs + f.ph; f.m.rotation.y = t * f.rs * 0.8;
      const sc = (reduce ? 1 : E.back(clamp((t - 0.3 - i * 0.08) / 0.8))) || 0.001;
      f.m.scale.setScalar(Math.max(0.001, sc * (1 + wob(t - v.click - i * 0.05) * 0.25)));
    });
    root.rotation.y = hp * 0.3;
  };
}

/* HERO v2 · bead sculpture (instanced spheres): branch → build layers → live site */
function heroV2(v, D) {
  const s = v.scene, cam = v.camera;
  cam.fov = 26;
  stage(s, { size: 4, light: [-4, 9, 7], shadow: 0.14 });
  const root = group(s);
  const sculpt = group(root, 0, 1.35, 0);
  const N = 2500, sp = 0.07;
  const beads = new BeadsIM(sculpt, N, sp * 0.47);

  const branchPts = relief({ res: 1, 
    w: 44, h: 32, sp, layers: 3,
    top: (g) => {
      g.lineCap = 'round'; g.strokeStyle = '#000'; g.lineWidth = 3.4;
      g.beginPath(); g.moveTo(15, 6); g.lineTo(15, 26); g.stroke();
      g.beginPath(); g.moveTo(15, 21); g.bezierCurveTo(15, 13, 30, 17, 30, 10); g.stroke();
      g.fillStyle = '#000'; circle(g, 15, 6, 4.3); circle(g, 15, 26, 4.3);
      g.fillStyle = '#00f'; circle(g, 30, 9, 4.8);
    },
  });
  const stackPts = [];
  [-0.8, -0.32, 0.16].forEach((y, i) => slab(stackPts, 0, y, 0, 2.5, 1.5, 0.085, i === 2 ? 1 : 0, 2, 2));
  const sitePts = relief({ res: 1,  w: 46, h: 34, sp, base: plate(3), top: siteTop('site'), layers: 2, raise: 1.9 });
  const SH = { branch: shape(branchPts, N), stack: shape(stackPts, N), site: shape(sitePts, N) };
  const btn = { x: (7.5 - 23 + 0.5) * sp, y: (17 - 25.7 - 0.5) * sp };

  const ring = ringBeadsIM(root, 150, 2.15, 0.035, 0.026);

  const H = D.H;
  const want = (ph) => (ph < H.lines[1] ? 'branch' : ph < H.lines[5] ? 'stack' : ph < H.exit ? 'site' : 'branch');
  const heroEl = D.el;
  const target = V(0.1, 1.3, 0);
  let cur = null;

  return (t, dt) => {
    const ph = reduce ? 8 : ((performance.now() - D.t0()) / 1000) % H.cycle;
    const hp = clamp(D.scrollY() / Math.max(1, heroEl.offsetHeight * 0.9));
    const k = want(ph);
    if (k !== cur) { if (cur === null) beads.jump(SH[k]); else beads.morph(SH[k], k === 'site' ? 1.5 : 1.25, 0.45, k === 'stack' ? 0.2 : 0.45); cur = k; }
    beads.step(dt);
    const h = hit(v, sculpt, 'z', 0.05);
    const tau = ph - H.live;
    const intro = reduce ? 1 : E.out(clamp(t / 1.4));
    beads.write((i, o) => {
      const sd = beads.seed[i];
      o.z += Math.sin(t * 1.6 + o.x * 2.2 + o.y * 1.7) * 0.012;
      if (cur === 'site' && tau > 0 && tau < 2.6) {
        const d = Math.hypot(o.x - btn.x, o.y - btn.y);
        if (d < tau * 2.4) { const w = Math.sin(d * 7 - tau * 11) * Math.exp(-tau * 1.4) * 0.07; o.z += w; if (w > 0.035 && !isAcc(o)) tint(o, SOFT, 0.35); }
      }
      bulge(h, o, 0.62, 0.3);
      const sc = hp * 2.6 + (1 - intro) * 1.5;
      if (sc > 0) { const i3 = i * 3; o.x += beads.dir[i3] * sc * (0.4 + sd); o.y += beads.dir[i3 + 1] * sc * (0.4 + sd); o.z += beads.dir[i3 + 2] * sc * (0.4 + sd); o.s *= 1 - Math.min(0.6, hp * 0.6); }
    });
    // floor ring: a comet of light, and a flash when the site goes live
    ring.write((i, o) => {
      const f = (i / 150 - t * 0.12 + 10) % 1;
      if (f < 0.07) { tint(o, ACC, 1 - f / 0.07); o.s = 1.25; }
      if (tau > 0 && tau < 1.6) { const q = clamp(1 - Math.abs((i / 150) - tau / 1.2) * 6); tint(o, ACC, q); }
    });
    sculpt.rotation.y = Math.sin(t * 0.35) * 0.08;
    frameCam(cam, target, dirOf(0.5 + v.sx * 0.22, 0.26 - v.sy * 0.08 + hp * 0.2), 2.05 * (1 + hp * 0.1));
  };
}

/* HERO v3 · code galaxy → lattice cube → live site with an orbit ring */
function heroV3(v, D) {
  const s = v.scene, cam = v.camera;
  cam.fov = 26;
  const root = group(s);
  const sculpt = group(root, 0, 1.35, 0);
  const sp = 0.068, R = (sp / RES) * 0.56;

  // hollow lattice cube, blue edges, ordered bottom → top so it builds upward
  const cube = [], n = 32, side = 1.9;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const bi = i === 0 || i === n - 1, bj = j === 0 || j === n - 1, bk = k === 0 || k === n - 1;
    const e = bi + bj + bk;
    if (!e) continue;
    cube.push([(i / (n - 1) - 0.5) * side, (j / (n - 1) - 0.5) * side, (k / (n - 1) - 0.5) * side, e >= 2 ? 1 : 0]);
  }
  cube.sort((a, b) => a[1] - b[1] + (a[0] + a[2]) * 0.001);
  const site = relief({ w: 46, h: 34, sp, base: plate(3), top: siteTop('site'), layers: 2, raise: 1.9 });
  const N = maxLen(cube, site) + 2600; // spare particles: galaxy depth and the orbit ring
  const beads = new Beads(sculpt, N, R, { shadowAlpha: 0.035 });
  const SH = { cube: shape(cube, N, false), site: shape(site, N) };
  const siteS = SH.site.s;
  const btn = { x: (7.5 - 23) * (sp / 1), y: (17 - 25.7) * sp };

  const rnd = beads.rnd, seed = beads.seed;
  const tilt = 0.5, ct = Math.cos(tilt), st = Math.sin(tilt);
  const G = { x: 0, y: 0, z: 0 };
  const gal = (i, t) => {
    const r0 = rnd[i * 3], r1 = rnd[i * 3 + 1], r2 = rnd[i * 3 + 2];
    const rho = 0.3 + 2.6 * Math.pow(r0, 0.8);
    const th = (i % 3) * (TAU / 3) + Math.log(rho + 0.2) * 2.4 + (r1 - 0.5) * (0.45 + rho * 0.14) + t * 0.3 / Math.sqrt(rho);
    const y = (r2 - 0.5) * (0.34 * Math.exp(-rho * 0.6) + 0.06);
    const x = Math.cos(th) * rho, z = Math.sin(th) * rho;
    G.x = x; G.y = y * ct - z * st; G.z = y * st + z * ct;
  };
  const HA = { x: 0, y: 0, z: 0 };
  const halo = (i, t) => {
    const r0 = rnd[i * 3], r1 = rnd[i * 3 + 1], r2 = rnd[i * 3 + 2];
    const Rr = 1.95 + r0 * 0.45, th = r1 * TAU + t * (0.18 + r0 * 0.08);
    const x = Math.cos(th) * Rr, z = Math.sin(th) * Rr, y = (r2 - 0.5) * 0.07;
    const a = 0.32; HA.x = x; HA.y = y * Math.cos(a) - z * Math.sin(a); HA.z = y * Math.sin(a) + z * Math.cos(a);
  };

  const H = D.H;
  const tb0 = H.lines[1] + 0.2, tb1 = H.lines[5] - 0.5;
  const heroEl = D.el;
  const target = V(0, 1.3, 0);
  let cur = null, camR = 3.0;

  return (t, dt) => {
    const ph = reduce ? 8 : ((performance.now() - D.t0()) / 1000) % H.cycle;
    const hp = clamp(D.scrollY() / Math.max(1, heroEl.offsetHeight * 0.9));
    if (ph < H.lines[5]) { if (cur !== 'cube') { beads.jump(SH.cube); cur = 'cube'; } }
    else if (cur !== 'site') { if (cur === null) beads.jump(SH.site); else beads.morph(SH.site, 1.6, 0.45, 0.55); cur = 'site'; }
    beads.step(dt);
    const h = hit(v, sculpt, 'z', 0);
    const tau = ph - H.live;
    const exitP = ph > H.exit ? ph - H.exit : -1;
    const intro = reduce ? 1 : E.out(clamp(t / 1.6));
    beads.write((i, o) => {
      const sd = seed[i];
      // how much of this bead belongs to the galaxy (wG) or the orbit ring (wH)
      let wG = 0, wH = 0;
      if (ph < tb0) wG = 1;
      else if (ph < H.lines[5]) wG = 1 - E.inOut(clamp((ph - (tb0 + (i / N) * (tb1 - tb0))) / 0.8));
      else if (siteS[i] === 0) wH = E.inOut(clamp((ph - H.lines[5] - sd * 0.6) / 1.1));
      if (exitP >= 0) { const q = E.inOut(clamp((exitP - sd * 0.25) / 0.55)); wG = Math.max(wG, q); wH *= 1 - q; }
      if (reduce) { wG = 0; wH = siteS[i] === 0 ? 1 : 0; }
      // breathing + live ripple on the formed shape
      o.z += Math.sin(t * 1.6 + o.x * 2.2 + o.y * 1.7) * 0.01;
      if (cur === 'site' && tau > 0 && tau < 2.6) {
        const d = Math.hypot(o.x - btn.x, o.y - btn.y);
        if (d < tau * 2.4) { const w = Math.sin(d * 7 - tau * 11) * Math.exp(-tau * 1.4) * 0.07; o.z += w; if (w > 0.03 && !isAcc(o)) tint(o, SOFT, 0.4); }
      }
      if (wH > 0) {
        halo(i, t);
        o.x += (HA.x - o.x) * wH; o.y += (HA.y - o.y) * wH; o.z += (HA.z - o.z) * wH;
        o.s = o.s + (0.75 - o.s) * wH;
        if (sd < 0.12) tint(o, ACC, wH); else if (tau > 0 && tau < 1.6) tint(o, ACC, wH * clamp(1 - Math.abs(tau * 1.2 - rnd[i * 3 + 1] * 1.6) * 3));
      }
      if (wG > 0) {
        gal(i, t);
        o.x += (G.x - o.x) * wG; o.y += (G.y - o.y) * wG; o.z += (G.z - o.z) * wG;
        o.s = o.s + (0.55 + rnd[i * 3 + 1] * 0.6 - o.s) * wG;
        if (sd < 0.06) tint(o, ACC, wG); else if (sd < 0.15) tint(o, SOFT, wG);
        else tint(o, PAL[0], wG);
      }
      // pointer: stir the galaxy, press into the shape
      if (h) {
        const dx = o.x - h.x, dy = o.y - h.y, d2 = dx * dx + dy * dy;
        if (d2 < 0.8) {
          const f = 1 - Math.sqrt(d2) / 0.894, ff = f * f * (3 - 2 * f);
          const sw = ff * 0.9 * Math.max(wG, wH);
          const ca = Math.cos(sw), sa = Math.sin(sw);
          o.x = h.x + dx * ca - dy * sa; o.y = h.y + dx * sa + dy * ca;
          o.z += ff * 0.3 * (1 - Math.max(wG, wH));
          o.s *= 1 + ff * 0.35;
          if (!isAcc(o)) tint(o, SOFT, ff * 0.5);
        }
      }
      const sc = hp * 2.4 + (1 - intro) * 1.8;
      if (sc > 0) { const i3 = i * 3; o.x += beads.dir[i3] * sc * (0.4 + sd); o.y += beads.dir[i3 + 1] * sc * (0.4 + sd); o.z += beads.dir[i3 + 2] * sc * (0.4 + sd); o.s *= 1 - Math.min(0.6, hp * 0.6); }
    });
    const gness = ph < tb0 || ph > H.exit + 0.2 ? 1 : ph < H.lines[5] ? 0.5 : 0;
    camR = damp(camR, lerp(2.15, 3.05, gness), 1.4, dt);
    sculpt.rotation.y = cur === 'cube' && ph >= tb0 ? (ph - tb0) * 0.35 - 0.5 : Math.sin(t * 0.3) * 0.08;
    frameCam(cam, target, dirOf(0.5 + v.sx * 0.22, 0.24 - v.sy * 0.08 + hp * 0.2), camR * (1 + hp * 0.1));
  };
}

/* HERO v4 · storefront / course site / dashboard rain in, roll up into a rocket and launch */
function heroV4(v, D) {
  const s = v.scene, cam = v.camera;
  cam.fov = 26;
  const sculpt = group(s);
  const sp = 0.066, R = (sp / RES) * 0.56, GROUND = -1.32, Y0 = GROUND + 0.13, NOZ = Y0 - 0.1;
  const byRow = (a, b) => (a[1] - b[1]) || (a[0] - b[0]);
  const sitePts = ['shop', 'learn', 'app'].map((k) => relief({ w: 46, h: 34, sp, base: plate(3), top: siteTop(k), layers: 2, raise: 1.9 }).sort(byRow));
  const rk = rocketPts(sp / RES, Y0).sort((a, b) => (Math.round(a[1] * 200) - Math.round(b[1] * 200)) || (Math.atan2(a[2], a[0]) - Math.atan2(b[2], b[0])));
  const N = Math.max(rk.length, ...sitePts.map((p) => p.length)) + 1400;
  const SITES = sitePts.map((p) => shape(p, N, false));
  const RK = shape(rk, N, false);
  const beads = new Beads(sculpt, N, R, { ground: GROUND, shadowAlpha: 0.045 });
  const pad = ringBeads(sculpt, 150, 0.62, GROUND + 0.012, R * 0.95);
  const { seed, rnd, dir } = beads;
  const dRain = SITES.map((sh) => { const d = new Float32Array(N); for (let i = 0; i < N; i++) d[i] = 0.6 * clamp((sh.p[i * 3 + 1] + 1.15) / 2.3) + 0.15 * seed[i]; return d; });
  const HZ = D.H;
  const C = HZ.cycle, T_PUSH = HZ.lines[0], T_FOLD = HZ.lines[1], T_IGN = HZ.lines[4] - 0.1, T_LIFT = HZ.lines[5] + 0.2;
  const fy = (q) => (q > 0 ? 0.35 * q + 2.4 * q * q : 0);
  const thrust = (b) => (b < T_IGN ? 0 : b < T_LIFT ? 0.3 + 0.4 * clamp((b - T_IGN) / 1.0) : 1) * clamp(1 - (fy(b - T_LIFT) - 3.5) / 2.5);
  const EX = { x: 0, y: 0, z: 0, s: 0, r: 0, g: 0, b: 0 };
  const WHITE = new THREE.Color(1, 1, 1), GREY = PAL[2], PORC = PAL[0];
  const mixC = (c1, c2, k) => { EX.r = c1.r + (c2.r - c1.r) * k; EX.g = c1.g + (c2.g - c1.g) * k; EX.b = c1.b + (c2.b - c1.b) * k; };
  function exhaust(i, ph, shx, shz) {
    const i3 = i * 3, r0 = rnd[i3], r1 = rnd[i3 + 1], r2 = rnd[i3 + 2];
    const dl = Math.hypot(dir[i3], dir[i3 + 2]) || 1, ux = dir[i3] / dl, uz = dir[i3 + 2] / dl;
    if (seed[i] < 0.5) {
      const L = 0.42, a = ((ph / L + r0 * 17.3) % 1 + 1) % 1, born = ph - a * L, I = thrust(born);
      let y = NOZ + fy(born - T_LIFT) - a * (0.45 + 0.75 * I) * (0.7 + r1 * 0.6);
      const spr = (0.035 + a * 0.2) * (0.5 + r2);
      let x = ux * spr, z = uz * spr;
      const fl = GROUND + 0.03;
      if (y < fl) { const ov = fl - y; y = fl + ov * 0.12; x += ux * ov * 1.1; z += uz * ov * 1.1; }
      EX.x = x + shx; EX.y = y; EX.z = z + shz;
      EX.s = I * (1.3 - a) * 1.05;
      if (a < 0.16) mixC(WHITE, SOFT, a / 0.16); else if (a < 0.55) mixC(SOFT, ACC, (a - 0.16) / 0.39); else mixC(ACC, PORC, (a - 0.55) / 0.45);
    } else {
      const tl = Math.max(0, ph - T_LIFT), g0 = clamp((ph - T_IGN - r2 * 0.6) / 0.5);
      const rad = (0.2 + 0.22 * clamp((ph - T_IGN) / 1.3) + 1.55 * (1 - Math.exp(-tl * 1.25))) * (0.35 + 0.65 * r0);
      EX.x = ux * rad; EX.z = uz * rad;
      EX.y = GROUND + 0.06 + r1 * (0.08 + 0.42 * (1 - Math.exp(-tl * 0.8)));
      EX.s = g0 * clamp(1 - (ph - T_LIFT - 1.5 - r1 * 1.3) / 0.9) * (1.0 + r2 * 1.4);
      mixC(PORC, GREY, r1 * 0.55);
    }
  }
  const heroEl = D.el;
  let rotY = -0.2;
  return (t, dt) => {
    const T = (performance.now() - D.t0()) / 1000;
    const ph = reduce ? 2.4 : T % C, k = reduce ? 0 : Math.floor(T / C) % SITES.length;
    const SH = SITES[k], Sp = SH.p, Ss = SH.s, Sc = SH.c, dR = dRain[k], Rp = RK.p, Rs = RK.s, Rc = RK.c;
    const hp = clamp(D.scrollY() / Math.max(1, heroEl.offsetHeight * 0.9));
    const lift = fy(ph - T_LIFT);
    const shA = ph > T_IGN ? clamp((ph - T_IGN) / 0.8) * clamp(1 - (ph - T_LIFT - 0.5) / 0.5) * 0.012 : 0;
    const shx = Math.sin(t * 61) * shA, shz = Math.cos(t * 47) * shA;
    const glow = thrust(ph);
    const scanY = 1.25 - (ph - T_PUSH - 0.2) * 3.0;
    const h = ph < T_FOLD ? hit(v, sculpt, 'z', 0) : null;
    beads.write((i, o) => {
      const i3 = i * 3, sd = seed[i];
      o.x = Sp[i3]; o.y = Sp[i3 + 1]; o.z = Sp[i3 + 2]; o.s = Ss[i]; o.r = Sc[i3]; o.g = Sc[i3 + 1]; o.b = Sc[i3 + 2];
      if (ph < 1.5) {
        const q = clamp((ph - dR[i]) / 0.6), e = 1 - Math.pow(1 - q, 3);
        o.y += (1 - e) * (2.6 + rnd[i3 + 1] * 1.6); o.x += (1 - e) * (rnd[i3] - 0.5) * 0.5; o.z += (1 - e) * (rnd[i3 + 2] - 0.5) * 0.8;
        o.s *= clamp(q * 3);
      }
      o.z += Math.sin(t * 1.6 + o.x * 2.2 + o.y * 1.7) * 0.008;
      if (ph > T_PUSH + 0.2 && ph < T_FOLD + 0.2) {
        const d = Math.abs(o.y - scanY);
        if (d < 0.1) { const f = 1 - d / 0.1; tint(o, ACC, f * 0.85); o.z += f * 0.05; }
      }
      if (h) bulge(h, o, 0.55, 0.25);
      if (ph >= T_FOLD) {
        const e = E.inOut(clamp((ph - T_FOLD - dR[i] * 0.8) / 0.95));
        if (e > 0) {
          if (Rs[i] > 0) {
            EX.x = Rp[i3] + shx; EX.y = Rp[i3 + 1] + lift; EX.z = Rp[i3 + 2] + shz; EX.s = 1;
            EX.r = Rc[i3]; EX.g = Rc[i3 + 1]; EX.b = Rc[i3 + 2];
            if (glow > 0 && Rp[i3 + 1] < Y0 + 0.02) { EX.r += (SOFT.r - EX.r) * glow; EX.g += (SOFT.g - EX.g) * glow; EX.b += (SOFT.b - EX.b) * glow; }
          } else exhaust(i, ph, shx, shz);
          o.x += (EX.x - o.x) * e; o.y += (EX.y - o.y) * e; o.z += (EX.z - o.z) * e + Math.sin(e * Math.PI) * 0.3 * (0.4 + sd);
          o.s += (EX.s - o.s) * e;
          o.r += (EX.r - o.r) * e; o.g += (EX.g - o.g) * e; o.b += (EX.b - o.b) * e;
        }
      }
      if (hp > 0) { const sc = hp * 2.4 * (0.4 + sd); o.x += dir[i3] * sc; o.y += dir[i3 + 1] * sc; o.z += dir[i3 + 2] * sc; o.s *= 1 - Math.min(0.6, hp * 0.6); }
    });
    const padA = clamp((ph - T_FOLD - 0.4) / 0.6) * clamp(1 - (ph - T_LIFT - 1.6) / 0.8) * (1 - hp);
    pad.write((i, o) => {
      o.s *= padA;
      if (glow > 0) { const w = 0.5 + 0.5 * Math.sin((i / 150) * TAU * 3 - t * 8); tint(o, ACC, glow * (0.35 + 0.65 * w)); }
    });
    const spin = ph > T_FOLD ? E.inOut(clamp((ph - T_FOLD) / 1.6)) * 0.5 + Math.max(0, ph - T_FOLD) * 0.22 : 0;
    rotY = ph < 0.1 ? -0.2 : damp(rotY, -0.2 + Math.sin(t * 0.3) * 0.06 + spin, 6, dt);
    sculpt.rotation.y = rotY;
    const kick = ph > T_LIFT && ph < T_LIFT + 0.6 ? Math.sin((ph - T_LIFT) * 50) * 0.006 * (1 - (ph - T_LIFT) / 0.6) : 0;
    frameCam(cam, V(kick - 0.06, -0.22, 0), dirOf(0.42 + v.sx * 0.2, 0.13 - v.sy * 0.08 + hp * 0.2), 1.8 * (1 + hp * 0.1));
  };
}

/* HERO v5 (current) · dust gathers into the Slate logo, which rolls up into a launch vehicle */
function heroV5(v, D) {
  const s = v.scene, cam = v.camera;
  cam.fov = 26;
  const sculpt = group(s);
  const GROUND = -1.32, Y0 = GROUND + 0.13, NOZ = Y0 - 0.1;
  const BEAD = 0.044;                       // bead spacing in scene units
  const U = 0.158, res = U / BEAD;          // one logo unit (of 19 × 18) in scene units
  // the site's blue only (PAL 1 = #3D5AFE, 3 = its light tint); the red slots point at blue too
  const LB = 1, LR = 1, LBs = 3, LRs = 3;
  const frame = new Path2D(SLATE_D.frame), bar = new Path2D(SLATE_D.bar);
  // the Slate mark: blue outline + cursor and red title-bar marks raised over a recessed porcelain face
  const logoTop = (g) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.lineWidth = 1.35; g.strokeStyle = '#00f'; g.stroke(frame);
    g.lineWidth = 1.25; g.strokeStyle = '#f00'; g.stroke(bar);
    g.fillStyle = '#f00'; circle(g, 4.77, 4.73, 0.86); circle(g, 7.13, 4.73, 0.86);
  };
  const face = (g) => {
    g.fillStyle = '#000'; rr(g, 1.1, 1.1, 16, 14.9, 2.6); g.fill();
    cut(g, () => { g.fillRect(10.3, 10.4, 9, 8); });
  };
  const logo = relief({ w: 19, h: 18, sp: U, res, base: face, top: logoTop, layers: 3, raise: 2.2, dy: 0.1 })
    .map((q) => [q[0], q[1], q[2], q[3] === 1 ? LB : q[3] === 3 ? LR : q[3]])
    .sort((a, b) => (a[1] - b[1]) || (a[0] - b[0]));
  // launch vehicle, sorted ring by ring so each row of the logo curls into a ring
  const rk = launcherPts(BEAD * 0.9, Y0, { accent: LB, bell: 2 })
    .sort((a, b) => (Math.round(a[1] * 200) - Math.round(b[1] * 200)) || (Math.atan2(a[2], a[0]) - Math.atan2(b[2], b[0])));
  const N = Math.max(rk.length, logo.length) + 1400; // spares become flame and smoke
  const LOGO = shape(logo, N, false), RK = shape(rk, N, false);
  const R = BEAD * 0.8;
  const beads = new Beads(sculpt, N, R, { ground: GROUND, shadowAlpha: 0.045 });
  const pad = ringBeads(sculpt, 150, 0.62, GROUND + 0.012, R * 0.95);
  const { seed, rnd, dir } = beads;
  const dRoll = new Float32Array(N), dGather = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    dRoll[i] = 0.6 * clamp((LOGO.p[i * 3 + 1] + 1.3) / 2.6) + 0.15 * seed[i];
    dGather[i] = 0.75 * rnd[i * 3 + 1];
  }
  const tip = { x: (11.3 - 9.5) * U, y: (9 - 10.5) * U }; // cursor tip, in sculpt space

  const HZ = D.H;
  const C = HZ.cycle, T_PUSH = HZ.lines[0], T_FOLD = HZ.lines[1], T_IGN = HZ.lines[4] - 0.1, T_LIFT = HZ.lines[5] + 0.2;
  const fy = (q) => (q > 0 ? 0.35 * q + 2.4 * q * q : 0);
  const thrust = (b) => (b < T_IGN ? 0 : b < T_LIFT ? 0.3 + 0.4 * clamp((b - T_IGN) / 1.0) : 1) * clamp(1 - (fy(b - T_LIFT) - 3.5) / 2.5);
  const EX = { x: 0, y: 0, z: 0, s: 0, r: 0, g: 0, b: 0 };
  const WHITE = new THREE.Color(1, 1, 1), GREY = PAL[2], PORC = PAL[0];
  const mixC = (c1, c2, k) => { EX.r = c1.r + (c2.r - c1.r) * k; EX.g = c1.g + (c2.g - c1.g) * k; EX.b = c1.b + (c2.b - c1.b) * k; };
  // spare beads: a blue flame from the engine, porcelain smoke billowing over the pad
  function exhaust(i, ph, shx, shz) {
    const i3 = i * 3, r0 = rnd[i3], r1 = rnd[i3 + 1], r2 = rnd[i3 + 2];
    const dl = Math.hypot(dir[i3], dir[i3 + 2]) || 1, ux = dir[i3] / dl, uz = dir[i3 + 2] / dl;
    if (seed[i] < 0.5) {
      const L = 0.42, a = ((ph / L + r0 * 17.3) % 1 + 1) % 1, born = ph - a * L, I = thrust(born);
      let y = NOZ + fy(born - T_LIFT) - a * (0.45 + 0.75 * I) * (0.7 + r1 * 0.6);
      const spr = (0.035 + a * 0.2) * (0.5 + r2);
      let x = ux * spr, z = uz * spr;
      const fl = GROUND + 0.03;
      if (y < fl) { const ov = fl - y; y = fl + ov * 0.12; x += ux * ov * 1.1; z += uz * ov * 1.1; }
      EX.x = x + shx; EX.y = y; EX.z = z + shz;
      EX.s = I * (1.3 - a) * 1.05;
      if (a < 0.16) mixC(WHITE, PAL[LRs], a / 0.16); else if (a < 0.55) mixC(PAL[LRs], PAL[LR], (a - 0.16) / 0.39); else mixC(PAL[LR], PORC, (a - 0.55) / 0.45);
    } else {
      const tl = Math.max(0, ph - T_LIFT), g0 = clamp((ph - T_IGN - r2 * 0.6) / 0.5);
      const rad = (0.2 + 0.22 * clamp((ph - T_IGN) / 1.3) + 1.55 * (1 - Math.exp(-tl * 1.25))) * (0.35 + 0.65 * r0);
      EX.x = ux * rad; EX.z = uz * rad;
      EX.y = GROUND + 0.06 + r1 * (0.08 + 0.42 * (1 - Math.exp(-tl * 0.8)));
      EX.s = g0 * clamp(1 - (ph - T_LIFT - 1.5 - r1 * 1.3) / 0.9) * (1.0 + r2 * 1.4);
      mixC(PORC, GREY, r1 * 0.55);
    }
  }

  const heroEl = D.el;
  let rotY = -0.18;
  return (t, dt) => {
    const T = (performance.now() - D.t0()) / 1000;
    const ph = reduce ? 2.6 : T % C;
    const Lp = LOGO.p, Ls = LOGO.s, Lc = LOGO.c, Rp = RK.p, Rs = RK.s, Rc = RK.c;
    const hp = clamp(D.scrollY() / Math.max(1, heroEl.offsetHeight * 0.9));
    const lift = fy(ph - T_LIFT);
    const shA = ph > T_IGN ? clamp((ph - T_IGN) / 0.8) * clamp(1 - (ph - T_LIFT - 0.5) / 0.5) * 0.012 : 0;
    const shx = Math.sin(t * 61) * shA, shz = Math.cos(t * 47) * shA;
    const glow = thrust(ph);
    const click = ph - T_PUSH;                     // the cursor clicks "deploy"
    const press = click > 0 && click < 0.35 ? Math.sin((click / 0.35) * Math.PI) : 0;
    const h = ph < T_FOLD ? hit(v, sculpt, 'z', 0) : null;
    const swirl = t * 0.18;
    beads.write((i, o) => {
      const i3 = i * 3, sd = seed[i];
      o.x = Lp[i3]; o.y = Lp[i3 + 1]; o.z = Lp[i3 + 2]; o.s = Ls[i]; o.r = Lc[i3]; o.g = Lc[i3 + 1]; o.b = Lc[i3 + 2];
      // gather: loose dust spirals in and settles into the mark
      if (ph < 2.0) {
        const e = E.out(clamp((ph - 0.15 - dGather[i]) / 1.0));
        if (e < 1) {
          const rad = 2.0 + 2.6 * Math.sqrt(rnd[i3]), a = swirl + (1 - e) * 2.2;
          const cx = dir[i3] * rad, cy = dir[i3 + 1] * rad * 0.55 + 0.1, cz = dir[i3 + 2] * rad;
          const ca = Math.cos(a), sa = Math.sin(a);
          const qx = cx * ca - cz * sa, qz = cx * sa + cz * ca;
          o.x = qx + (o.x - qx) * e; o.y = cy + (o.y - cy) * e; o.z = qz + (o.z - qz) * e;
          const appear = clamp(ph / 0.5);
          o.s = (0.28 + 0.3 * rnd[i3 + 2]) * appear * (1 - e) + o.s * e;
          if (e < 0.7) { const k = 1 - e / 0.7; tint(o, sd < 0.55 ? PAL[LB] : PAL[LBs], k); }
        }
      }
      o.z += Math.sin(t * 1.6 + o.x * 2.2 + o.y * 1.7) * 0.008;
      // the click: cursor presses in, then a light ripple runs across the mark
      if (click > 0 && click < 1.6) {
        const d = Math.hypot(o.x - tip.x, o.y - tip.y);
        if (press > 0 && d < 0.55) o.z -= press * 0.08 * (1 - d / 0.55);
        const front = click * 2.6, w = 1 - Math.abs(d - front) / 0.13;
        if (w > 0 && click > 0.15) { const f = w * (1 - click / 1.6); o.z += f * 0.07; tint(o, PAL[LBs], f * 0.8); o.s *= 1 + f * 0.25; }
      }
      if (h) bulge(h, o, 0.55, 0.25);
      // roll up into the rocket (spare beads drain into the exhaust pool)
      if (ph >= T_FOLD) {
        const e = E.inOut(clamp((ph - T_FOLD - dRoll[i] * 0.8) / 0.95));
        if (e > 0) {
          if (Rs[i] > 0) {
            EX.x = Rp[i3] + shx; EX.y = Rp[i3 + 1] + lift; EX.z = Rp[i3 + 2] + shz; EX.s = 1;
            EX.r = Rc[i3]; EX.g = Rc[i3 + 1]; EX.b = Rc[i3 + 2];
            if (glow > 0 && Rp[i3 + 1] < Y0 + 0.02) { const c = PAL[LRs]; EX.r += (c.r - EX.r) * glow; EX.g += (c.g - EX.g) * glow; EX.b += (c.b - EX.b) * glow; }
          } else exhaust(i, ph, shx, shz);
          o.x += (EX.x - o.x) * e; o.y += (EX.y - o.y) * e; o.z += (EX.z - o.z) * e + Math.sin(e * Math.PI) * 0.3 * (0.4 + sd);
          o.s += (EX.s - o.s) * e;
          o.r += (EX.r - o.r) * e; o.g += (EX.g - o.g) * e; o.b += (EX.b - o.b) * e;
        }
      }
      if (hp > 0) { const sc = hp * 2.4 * (0.4 + sd); o.x += dir[i3] * sc; o.y += dir[i3 + 1] * sc; o.z += dir[i3 + 2] * sc; o.s *= 1 - Math.min(0.6, hp * 0.6); }
    });
    // launch pad: appears under the rocket, pulses Slate blue on ignition
    const padA = clamp((ph - T_FOLD - 0.4) / 0.6) * clamp(1 - (ph - T_LIFT - 1.6) / 0.8) * (1 - hp);
    pad.write((i, o) => {
      o.s *= padA;
      if (glow > 0) { const w = 0.5 + 0.5 * Math.sin((i / 150) * TAU * 3 - t * 8); tint(o, PAL[LB], glow * (0.35 + 0.65 * w)); }
    });
    const spin = ph > T_FOLD ? E.inOut(clamp((ph - T_FOLD) / 1.6)) * 0.5 + Math.max(0, ph - T_FOLD) * 0.22 : 0;
    rotY = ph < 0.1 ? -0.18 : damp(rotY, -0.18 + Math.sin(t * 0.3) * 0.06 + spin, 6, dt);
    sculpt.rotation.y = rotY;
    const kick = ph > T_LIFT && ph < T_LIFT + 0.6 ? Math.sin((ph - T_LIFT) * 50) * 0.006 * (1 - (ph - T_LIFT) / 0.6) : 0;
    frameCam(cam, V(kick - 0.06, -0.12, 0), dirOf(0.42 + v.sx * 0.2, 0.13 - v.sy * 0.08 + hp * 0.2), 1.72 * (1 + hp * 0.1));
  };
}

/* ================================================================
   The hero stage runs whichever version is picked (app.js: S.heroVer,
   set by the floating testing bar). Each version gets its own scene;
   the picked one is built first, the others one per idle slot.
   ================================================================ */
const HERO_BUILDERS = [heroV1, heroV2, heroV3, heroV4, heroV5];
view('st-hero', (v) => {
  const el = $('#hero');
  const subs = [];
  const build = (k) => {
    if (subs[k]) return subs[k];
    const sub = Object.create(v); // shares pointer, clock and camera with the hero view
    sub.scene = new THREE.Scene();
    const D = { H: S.DEMOS[k].H, t0: () => S.heroT0 || 0, el, scrollY: () => scrollY };
    const update = HERO_BUILDERS[k](sub, D) || (() => {});
    subs[k] = { scene: sub.scene, update, fov: v.camera.fov };
    return subs[k];
  };
  const pick = () => (S.DEMOS ? S.heroVer : HERO_BUILDERS.length - 1);
  v.scene = build(pick()).scene;
  const later = (k = 0) => {
    while (k < HERO_BUILDERS.length && subs[k]) k++;
    if (k >= HERO_BUILDERS.length) return;
    idle(() => {
      const sb = build(k);
      try { renderer.compileAsync(sb.scene, v.camera).catch(() => {}); } catch (e) { /* ignore */ }
      later(k + 1);
    }, { timeout: 4000 });
  };
  setTimeout(() => later(), 2500);
  let cur = -1, since = 0;
  return (t, dt) => {
    const k = pick();
    if (k !== cur) {
      const sb = build(k);
      v.scene = sb.scene; v.camera.fov = sb.fov; v.camera.updateProjectionMatrix();
      cur = k; since = t;
    }
    subs[k].update(t - since, dt);
  };
}, { pointer: '#hero' });



/* ================================================================
   WORKFLOW · one sculpture that morphs to the step you click
   Git logo → preview eye → rollback arrow
   ================================================================ */
view('st-journey', (v) => {
  const s = v.scene, cam = v.camera;
  cam.fov = 28;
  const root = group(s);
  const sculpt = group(root, 0, 1.3, 0);
  const sp = 0.068;
  const icon = (plateFn, markFn, cutW, topW) => (on) => {
    const base = (g) => { plateFn(g); cut(g, () => { g.strokeStyle = '#000'; g.fillStyle = '#000'; markFn(g, cutW); }); };
    return relief({ w: 40, h: 40, sp, layers: on ? 2 : 1, raise: 1.6, base, top: on ? (g) => { g.strokeStyle = '#00f'; g.fillStyle = '#00f'; markFn(g, topW); } : null })
      .concat(relief({ w: 40, h: 40, sp, dz: -(sp / RES) * 0.9, base }));
  };
  const diamond = (g) => { g.save(); g.translate(20, 20); g.rotate(Math.PI / 4); g.fillStyle = '#000'; rr(g, -14, -14, 28, 28, 4.5); g.fill(); g.restore(); };
  const gitMark = (g, w) => {
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = w;
    g.beginPath(); g.moveTo(9.5, 9.5); g.lineTo(19, 19); g.lineTo(19, 31); g.stroke();
    g.beginPath(); g.moveTo(19, 19); g.lineTo(28.5, 25.5); g.stroke();
    circle(g, 19, 19, w * 0.85); circle(g, 19, 31, w * 0.85); circle(g, 28.5, 25.5, w * 0.85);
  };
  const windowPlate = (g) => { g.fillStyle = '#000'; rr(g, 4, 4, 32, 32, 7); g.fill(); cut(g, () => { [10, 13.6, 17.2].forEach((x) => circle(g, x, 10, 1.25)); }); };
  const eyeMark = (g, w) => {
    g.lineWidth = w; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(9, 22); g.quadraticCurveTo(20, 9, 31, 22); g.quadraticCurveTo(20, 35, 9, 22); g.closePath(); g.stroke();
    circle(g, 20, 22, w + 1.1);
  };
  const discPlate = (g) => { g.fillStyle = '#000'; circle(g, 20, 20, 16.5); };
  const backMark = (g, w) => {
    g.lineWidth = w; g.lineCap = 'round';
    g.beginPath(); g.arc(20, 20, 9, Math.PI * 1.25, Math.PI * 0.95, false); g.stroke();
    const sx = 20 + 9 * Math.cos(Math.PI * 1.25), sy = 20 + 9 * Math.sin(Math.PI * 1.25), k = w / 3;
    g.beginPath(); g.moveTo(sx - 0.707 * 4.8 * k, sy + 0.707 * 4.8 * k); g.lineTo(sx + 0.707 * 4 * k, sy + 0.707 * 4 * k); g.lineTo(sx - 0.707 * 4 * k, sy - 0.707 * 4 * k); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(20, 15.5); g.lineTo(20, 20); g.lineTo(23.5, 22); g.lineWidth = w * 0.8; g.stroke();
  };
  const git = icon(diamond, gitMark, 4.6, 3.6), eye = icon(windowPlate, eyeMark, 3.4, 2.6), back = icon(discPlate, backMark, 3.6, 2.8);
  const lists = [git(true), eye(true), back(true)]; // marks are filled from the start; scroll only morphs icon → icon
  const N = maxLen(...lists);
  const beads = new Beads(sculpt, N, (sp / RES) * 0.55, { shadowAlpha: 0.045 });
  const SH = lists.map((p) => shape(p, N));
  const ring = ringBeads(root, 240, 2.3, 0.03, 0.018);

  const target = V(0, 1.25, 0);
  let cur = -1, ringP = 1 / 3;
  return (t, dt) => {
    // the step comes from a click (app.js sets S.jStep); scrolling never changes it
    const k = S.jStep || 0;
    if (k !== cur) { if (cur < 0) beads.jump(SH[k]); else beads.morph(SH[k], 1.4, 0.45, 0.55); cur = k; }
    beads.step(dt);
    ringP = damp(ringP, (k + 1) / 3, 3.5, dt);
    const p = ringP;
    const h = hit(v, sculpt, 'z', 0.05);
    beads.write((i, o) => {
      o.z += Math.sin(t * 1.5 + o.x * 2 + o.y * 1.6) * 0.01;
      bulge(h, o, 0.6, 0.3);
    });
    ring.write((i, o) => { if (i / 240 < p) { tint(o, ACC, 1); o.s = 1.2; } });
    sculpt.rotation.y = -0.16 + v.sx * 0.15 + Math.sin(t * 0.4) * 0.04;
    const bleed = v.rect.width > innerWidth * 0.9 && innerWidth > 1080;
    if (bleed) cam.setViewOffset(v.rect.width, v.rect.height, -v.rect.width * 0.2, 0, v.rect.width, v.rect.height);
    else if (cam.view && cam.view.enabled) cam.clearViewOffset();
    frameCam(cam, target, dirOf(0.25 + v.sx * 0.08, 0.2 - v.sy * 0.05), 2.2);
  };
});

/* ================================================================
   FEATURES · small bead sculptures
   ================================================================ */
function featureView(id, { sp, shapes, fit = 1, el = 0.25, az = -0.3, target = V(0, 0.95, 0), y = 0.95, tick, enter = [0, 0, 0.25], lift = 0.15 }) {
  return view(id, (v) => {
    const s = v.scene, cam = v.camera;
    const sculpt = group(s, 0, y, 0);
    const SH = family(shapes(sp), enter);
    const N = SH.N;
    const beads = new Beads(sculpt, N, (sp / RES) * 0.64, { shadowAlpha: 0.06 });
    const st = { cur: -1, beads, SH, sculpt };
    return (t, dt) => {
      const want = tick(t, st, v);
      if (want !== st.cur) { if (st.cur < 0) beads.jump(SH[want]); else beads.morph(SH[want], 0.75, 0.3, lift); st.cur = want; }
      beads.step(dt);
      const h = hit(v, sculpt, 'z', 0.05);
      const intro = reduce ? 1 : E.out(clamp((t - 0.1) / 1.1));
      const kick = wob(t - v.click);
      beads.write((i, o) => {
        o.z += Math.sin(t * 1.7 + o.x * 3 + o.y * 2) * 0.007 + kick * 0.12 * (0.5 + beads.seed[i]);
        if (st.mod) st.mod(i, o, t);
        bulge(h, o, 0.45, 0.22);
        if (intro < 1) { const i3 = i * 3, d = (1 - intro) * 1.6 * (0.3 + beads.seed[i]); o.x += beads.dir[i3] * d; o.y += beads.dir[i3 + 1] * d; o.z += beads.dir[i3 + 2] * d; o.s *= intro; }
      });
      sculpt.rotation.y = az + v.sx * 0.35 + Math.sin(t * 0.5) * 0.05;
      sculpt.position.y = y + Math.sin(t * 1.2) * 0.03;
      frameCam(cam, target, dirOf(0.1, el - v.sy * 0.08), fit);
    };
  });
}

featureView('st-lock', {
  sp: 0.052, fit: 0.95,
  shapes: (sp) => [true, false].map((open) => relief({
    w: 32, h: 33, sp, layers: 3,
    top: (g) => {
      g.fillStyle = '#000'; rr(g, 5, 15, 20, 15, 3.6); g.fill();
      g.strokeStyle = '#000'; g.lineWidth = 3.3; const L = open ? 4.5 : 0;
      g.beginPath(); g.moveTo(9, 16 - L); g.lineTo(9, 10.5 - L); g.arc(15, 10.5 - L, 6, Math.PI, 0); g.lineTo(21, open ? 9 - L + 2 : 16); g.stroke();
      cut(g, () => { circle(g, 15, 21, 2.2); g.fillRect(14, 21, 2, 5); });
      if (!open) {
        g.fillStyle = '#00f'; circle(g, 25, 26, 5.6);
        cut(g, () => { g.lineWidth = 1.7; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(22.4, 26); g.lineTo(24.4, 28); g.lineTo(27.8, 24); g.stroke(); });
      }
    },
  })),
  tick: (t) => { const c = t % 3.6; return c > 1.3 && c < 2.5 ? 0 : 1; },
});

const sw = featureView('st-switch', {
  sp: 0.055, fit: 0.86, target: V(0, 0.9, 0), el: 0.3,
  shapes: (sp) => [false, true].map((prod) => relief({
    w: 38, h: 20, sp, layers: 3,
    top: (g) => {
      g.strokeStyle = prod ? '#00f' : '#000'; g.lineWidth = 2.6; rr(g, 2, 2, 34, 16, 8); g.stroke();
      g.fillStyle = prod ? '#00f' : '#000'; circle(g, prod ? 28 : 10, 10, 5.2);
      g.fillStyle = '#0f0'; if (prod) { rr(g, 7, 9, 6, 2, 1); g.fill(); } else { rr(g, 24, 9, 8, 2, 1); g.fill(); }
    },
  })),
  tick: () => (S.env === 'prod' ? 1 : 0),
});
if (sw) sw.el.addEventListener('click', () => S.setEnv && S.setEnv(S.env === 'prod' ? 'dev' : 'prod'));

featureView('st-server', {
  sp: 0.05, fit: 0.9, az: -0.4, enter: [0, 0.7, 0], lift: 0,
  shapes: (sp) => [1, 2, 3, 4, 5].map((n) => relief({
    w: 32, h: 38, sp, layers: 4,
    top: (g) => {
      for (let i = 0; i < n; i++) {
        const y = 31 - i * 7;
        g.fillStyle = '#000'; rr(g, 3, y, 26, 5.8, 2); g.fill();
        cut(g, () => { [6, 9, 12].forEach((x) => g.fillRect(x, y + 1.6, 1.3, 2.6)); });
        g.fillStyle = '#00f'; circle(g, 25, y + 2.9, 1.1);
        g.fillStyle = '#0f0'; circle(g, 21.6, y + 2.9, 1.1);
      }
    },
  })),
  tick: (t, st) => {
    st.mod = st.mod || ((i, o, tt) => { if (isAcc(o) && Math.sin(tt * 6 + st.beads.seed[i] * 0.5 + o.y * 9) < -0.2) tint(o, PAL[0], 0.85); });
    return S.mem ?? 1;
  },
});

featureView('st-logs', {
  sp: 0.05, fit: 0.9, az: -0.35, enter: [0.25, 0, 0.35], lift: 0.05,
  shapes: (sp) => [0, 1, 2, 3, 4, 5].map((n) => relief({
    w: 30, h: 36, sp,
    base: (g) => { g.fillStyle = '#000'; g.beginPath(); g.moveTo(6, 2); g.lineTo(21, 2); g.lineTo(27, 8); g.lineTo(27, 31); g.arcTo(27, 34, 24, 34, 3); g.lineTo(6, 34); g.arcTo(3, 34, 3, 31, 3); g.lineTo(3, 5); g.arcTo(3, 2, 6, 2, 3); g.fill(); },
    top: (g) => {
      g.fillStyle = '#0f0'; g.beginPath(); g.moveTo(21, 2); g.lineTo(21, 8); g.lineTo(27, 8); g.fill();
      const L = [16, 11, 14, 9, 12];
      for (let k = 0; k < n; k++) {
        const last = k === 4;
        g.fillStyle = last ? '#00f' : '#000';
        if (last) circle(g, 8.2, 11 + k * 5 + 1, 1.9);
        rr(g, last ? 11.5 : 7, 10 + k * 5, L[k], 2, 1); g.fill();
      }
    },
  })),
  tick: (t) => { const c = reduce ? 9 : t % 5; return Math.min(5, Math.floor(c / 0.55)); },
});

/* edge cache: a carpet of beads rippling out from blue edge nodes */
view('st-edge', (v) => {
  const s = v.scene, cam = v.camera;
  const g = group(s, 0, 0.3, 0);
  const n = 33, sp = 0.074, N = n * n, mid = (n - 1) / 2;
  const beads = new Beads(g, N, 0.036, { shadowAlpha: 0.05 });
  const pts = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const c = Math.abs(i - mid) <= 1.5 && Math.abs(j - mid) <= 1.5 ? 1 : 0;
    pts.push([(i - mid) * sp, 0, (j - mid) * sp, c]);
  }
  beads.jump(shape(pts, N, false));
  return (t) => {
    const h = hit(v, g, 'y', 0.15);
    const tc = t - v.click;
    const intro = reduce ? 1 : clamp(t / 1.2);
    beads.write((i, o) => {
      const d = Math.hypot(o.x, o.z);
      const appear = clamp(intro * 2.2 - d * 0.9);
      o.y = Math.sin(t * 2 - d * 4.5) * 0.06 + Math.sin(o.x * 3 + t) * 0.02;
      const pr = ((t * 0.55) % 1) * 1.8;
      if (!isAcc(o) && Math.abs(d - pr) < 0.05) { tint(o, ACC, 0.75 * (1 - pr / 1.8)); o.y += 0.05; }
      if (tc > 0 && tc < 3) o.y += Math.exp(-1.5 * tc) * Math.sin(tc * 9 - d * 9) * 0.16 * (d < tc * 2 ? 1 : 0);
      bulge(h, o, 0.5, 0.28, 'y');
      o.s *= Math.max(0.001, appear) * (1 + Math.max(0, o.y) * 1.5);
    });
    g.rotation.y = 0.78 + t * 0.05 + v.sx * 0.15;
    frameCam(cam, V(0, 0.3, 0), dirOf(0, 0.7 - v.sy * 0.05), 1.2);
  };
});

/* several frontends (a browser, a phone, an admin tablet) wired to one back end;
   data pulses run up and down the cables and ripple across each screen on arrival */
view('st-multi', (v) => {
  const s = v.scene, cam = v.camera;
  cam.fov = 24;
  const g = group(s);
  const sp = 0.05, GROUND = -1.08;
  const frame = (w, h, r) => (c) => { c.lineWidth = 0.9; c.strokeStyle = '#000'; rr(c, 0.45, 0.45, w - 0.9, h - 0.9, r); c.stroke(); };
  const browser = (c) => {
    frame(26, 17, 2.2)(c);
    c.fillStyle = '#000'; [2.4, 4.4, 6.4].forEach((x) => circle(c, x, 2.1, 0.7));
    c.fillStyle = '#0f0'; rr(c, 9, 1.3, 11, 1.6, 0.8); c.fill();
    c.fillStyle = '#000'; rr(c, 2.4, 5, 12, 1.8, 0.9); c.fill(); rr(c, 2.4, 7.7, 8.5, 1.3, 0.65); c.fill();
    c.fillStyle = '#00f'; rr(c, 2.4, 10.2, 6, 1.9, 0.95); c.fill();
    c.fillStyle = '#0f0'; rr(c, 16.4, 4.8, 7.3, 7.2, 1.2); c.fill();
    c.fillStyle = '#000'; circle(c, 20, 8.4, 2);
    c.fillStyle = '#0f0'; [2.4, 9.7, 17].forEach((x) => { rr(c, x, 13.3, 6.6, 1.9, 0.8); c.fill(); });
  };
  const phone = (c) => {
    frame(10, 19, 2.4)(c);
    c.fillStyle = '#000'; rr(c, 3.6, 1.3, 2.8, 0.9, 0.45); c.fill();
    rr(c, 1.5, 3.3, 4.6, 1.3, 0.65); c.fill();
    c.fillStyle = '#00f'; circle(c, 8, 3.95, 0.85);
    rr(c, 1.5, 5.6, 7, 4.4, 1.1); c.fill();
    c.fillStyle = '#000'; rr(c, 2.3, 6.5, 3.6, 1, 0.5); c.fill(); rr(c, 2.3, 8.1, 2.3, 0.9, 0.45); c.fill();
    c.fillStyle = '#0f0'; [11, 13.2].forEach((y) => { rr(c, 1.5, y, 7, 1.5, 0.7); c.fill(); });
    c.fillStyle = '#000'; circle(c, 2.8, 16.9, 0.7); circle(c, 5, 16.9, 0.7);
    c.fillStyle = '#00f'; circle(c, 7.2, 16.9, 0.7);
  };
  const admin = (c) => {
    frame(22, 15.5, 2)(c);
    c.fillStyle = '#0f0'; rr(c, 1.4, 1.4, 4.4, 12.7, 1); c.fill();
    [3, 5, 7, 9].forEach((y, i) => { c.fillStyle = i === 0 ? '#00f' : '#000'; rr(c, 2.1, y, 3, 0.9, 0.45); c.fill(); });
    [7.2, 12, 16.8].forEach((x, i) => { c.fillStyle = i === 2 ? '#00f' : '#000'; rr(c, x, 1.7, 3.9, 2.3, 0.8); c.fill(); });
    [3, 4.5, 3.6, 5.6, 4.4, 6.4, 5.4, 7.2].forEach((hh, i) => { c.fillStyle = i > 5 ? '#00f' : '#000'; rr(c, 7.4 + i * 1.7, 10.4 - hh, 1.1, hh, 0.5); c.fill(); });
    c.fillStyle = '#0f0'; [11.4, 13].forEach((y) => { rr(c, 7.2, y, 13.6, 1, 0.5); c.fill(); });
  };
  const DEV = [
    { draw: browser, w: 26, h: 17, r: 2.2, x: -1.12, y: 0.3, z: 0, ry: 0.32 },
    { draw: phone, w: 10, h: 19, r: 2.4, x: 0, y: 0.33, z: 0.14, ry: 0 },
    { draw: admin, w: 22, h: 15.5, r: 2, x: 1.08, y: 0.3, z: 0, ry: -0.32 },
  ];
  const pts = [], devOf = [], cabOf = [], uOf = [], local = [];
  DEV.forEach((d, k) => {
    const cr = Math.cos(d.ry), sr = Math.sin(d.ry);
    relief({ w: d.w, h: d.h, sp, base: plate(d.r), top: d.draw, layers: 2, raise: 1.6 }).forEach((q) => {
      pts.push([d.x + q[0] * cr + q[2] * sr, d.y + q[1], d.z - q[0] * sr + q[2] * cr, q[3]]);
      devOf.push(k); cabOf.push(-1); uOf.push(0); local.push(q[0], q[1] + (d.h * sp) / 2);
    });
    d.bottom = [d.x, d.y - (d.h * sp) / 2, d.z];
  });
  // the shared back end: a three-disc database stack with a blue band on top
  const hub0 = pts.length, hp = [];
  disc(hp, 0, -0.74, 0, 0.36, 0.036, 0, 2, 1);
  disc(hp, 0, -0.86, 0, 0.36, 0.036, 0, 2, 0);
  disc(hp, 0, -0.98, 0, 0.36, 0.036, 0, 2, 0);
  hp.forEach((q) => { pts.push(q); devOf.push(-1); cabOf.push(-1); uOf.push(0); local.push(0, 0); });
  // cables: device bottom → hub top, beads spaced evenly along a cubic curve
  const cub = (a, b, c, d, t) => { const m = 1 - t; return m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d; };
  DEV.forEach((d, k) => {
    const P0 = d.bottom, P3 = [d.x * 0.22, -0.72, d.z * 0.3];
    const P1 = [P0[0], P0[1] - 0.32, P0[2]], P2 = [P3[0], P3[1] + 0.26, P3[2]];
    const dense = [];
    for (let i = 0; i <= 400; i++) { const t = i / 400; dense.push([0, 1, 2].map((a) => cub(P0[a], P1[a], P2[a], P3[a], t))); }
    let acc = 0, next = 0; const L = []; for (let i = 0; i < dense.length; i++) { if (i) acc += Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1], dense[i][2] - dense[i - 1][2]); L.push(acc); }
    for (let i = 0; i < dense.length; i++) if (L[i] >= next) { const q = dense[i]; pts.push([q[0], q[1], q[2], 2]); devOf.push(-1); cabOf.push(k); uOf.push(L[i] / acc); local.push(0, 0); next += 0.026; }
  });
  const N = pts.length;
  const beads = new Beads(g, N, (sp / RES) * 0.6, { ground: GROUND, shadowAlpha: 0.016 });
  beads.jump(shape(pts, N, false));
  let spread = 0;
  return (t, dt) => {
    spread = damp(spread, v.hover ? 1 : 0, 5, dt);
    const h = hit(v, g, 'z', 0.05);
    const speed = 0.5 + spread * 0.35;
    const fl = DEV.map((d, k) => Math.sin(t * 1.2 + k * 2.1) * 0.03);
    const intro = DEV.map((d, k) => (reduce ? 1 : E.back(clamp((t - 0.15 - k * 0.18) / 0.9))));
    const up = DEV.map((d, k) => ((t * speed + k * 0.31) % 1 + 1) % 1);        // hub → device
    const down = DEV.map((d, k) => ((t * speed + k * 0.31 + 0.5) % 1 + 1) % 1); // device → hub
    const hubIn = Math.max(...down.map((q) => clamp((q - 0.86) / 0.14)));
    beads.write((i, o) => {
      const k = devOf[i], c = cabOf[i];
      if (k >= 0) {
        const dx = (k - 1) * 0.13 * spread;
        o.x += dx; o.y += fl[k] - (1 - intro[k]) * 0.6; o.s *= clamp(intro[k] * 1.4);
        o.z += Math.sin(t * 1.6 + o.x * 2.5 + o.y * 2) * 0.005;
        // an arriving pulse ripples up the screen from the cable
        const a = up[k];
        if (a < 0.22) {
          const lx = local[i * 2], ly = local[i * 2 + 1], dd = Math.hypot(lx, ly), front = a * 6;
          const w = 1 - Math.abs(dd - front) / 0.08;
          if (w > 0) { const f = w * (1 - a / 0.22); o.z += f * 0.05; if (!isAcc(o)) tint(o, SOFT, f * 0.9); }
        }
        bulge(h, o, 0.4, 0.18);
      } else if (c >= 0) {
        const u = uOf[i], follow = 1 - u;
        o.x += (c - 1) * 0.13 * spread * follow; o.y += fl[c] * follow - (1 - intro[c]) * 0.6 * follow;
        o.s *= 0.85 * clamp(intro[c] * 1.4 - u * 0.4);
        const pu = 1 - up[c], pd = down[c];
        const f = Math.max(1 - Math.abs(u - pu) / 0.07, 1 - Math.abs(u - pd) / 0.07, 0);
        if (f > 0) { tint(o, ACC, Math.min(1, f * 1.3)); o.s *= 1 + f * 0.7; }
      } else {
        // hub: slow ripple on the blue band, brighter when a pulse lands
        const ang = Math.atan2(o.z, o.x), rr2 = Math.hypot(o.x, o.z);
        if (isAcc(o)) { const w = 0.5 + 0.5 * Math.sin(ang * 3 - t * 3); o.s *= 1 + w * 0.25; }
        else if (o.y > -0.75 && hubIn > 0) { const w = 1 - Math.abs(rr2 - (1 - hubIn) * 0.36) / 0.06; if (w > 0) tint(o, SOFT, w * hubIn); }
        o.s *= clamp(intro[1] * 1.4);
      }
    });
    g.rotation.y = v.sx * 0.12;
    frameCam(cam, V(0, -0.14, 0), dirOf(0, 0.14 - v.sy * 0.05), 1.02);
  };
});

/* ================================================================
   FULL STACK · the beads become the service you pick
   ================================================================ */
view('st-orbit', (v) => {
  const s = v.scene, cam = v.camera;
  const root = group(s);
  const sculpt = group(root, 0, 1.15, 0);
  const sp = 0.062, W = 38;
  const gear = relief({
    w: W, h: W, sp, layers: 3,
    top: (g) => {
      g.translate(19, 19); g.fillStyle = '#000'; g.beginPath();
      const T = 9;
      for (let i = 0; i < T * 2; i++) { const a0 = (i / (T * 2)) * TAU, a1 = ((i + 1) / (T * 2)) * TAU; g.arc(0, 0, i % 2 ? 12 : 15.5, a0, a1); }
      g.fill();
      cut(g, () => circle(g, 0, 0, 6.2));
      g.fillStyle = '#00f'; circle(g, 0, 0, 2.6);
    },
  });
  const db = [];
  [-0.62, 0, 0.62].forEach((y, i) => disc(db, 0, y + 0.18, 0, 0.95, 0.05, i === 2 ? 1 : 0, 4, i === 2 ? 1 : 0));
  const key = relief({
    w: W, h: W, sp, layers: 3,
    top: (g) => {
      g.translate(19, 19); g.rotate(-0.6); g.translate(-19, -19);
      g.strokeStyle = '#000'; g.lineWidth = 4; g.beginPath(); g.arc(11, 19, 6.5, 0, TAU); g.stroke();
      g.fillStyle = '#00f'; circle(g, 11, 19, 2);
      g.fillStyle = '#000'; g.fillRect(17, 17.2, 17, 3.6); g.fillRect(27, 20, 2.8, 5); g.fillRect(31.2, 20, 2.8, 7);
    },
  });
  const bucket = [];
  for (let y = -0.75; y <= 0.62; y += 0.042) {
    const q = (y + 0.75) / 1.37, Rr = lerp(0.62, 0.95, q), n = Math.round((TAU * Rr) / 0.042);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; bucket.push([Math.cos(a) * Rr, y, Math.sin(a) * Rr, 0]); }
  }
  for (let k = 0; k < 3; k++) { const Rr = 0.98 + k * 0.035, n = Math.round((TAU * Rr) / 0.04); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; bucket.push([Math.cos(a) * Rr, 0.66 + k * 0.012, Math.sin(a) * Rr, 1]); } }
  disc(bucket, 0, -0.8, 0, 0.6, 0.05, 2, 0);
  const zia = relief({
    w: W, h: W, sp, layers: 3,
    top: (g) => {
      const star = (cx, cy, Rr, r, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2, rr2 = i % 2 ? r : Rr; g.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2); } g.closePath(); g.fill(); };
      star(16, 21, 14, 3.6, '#000');
      star(30, 8, 5.5, 1.6, '#00f');
    },
  });
  const lists = [gear, db, key, bucket, zia];
  const N = maxLen(...lists);
  const beads = new Beads(sculpt, N, (sp / RES) * 0.6, { shadowAlpha: 0.04 });
  const SH = lists.map((p) => shape(p, N));
  const ring = ringBeads(root, 220, 2.0, 0.03, 0.018);
  let cur = -1;
  return (t, dt) => {
    const sel = S.svc ?? 0;
    if (sel !== cur) { if (cur < 0) beads.jump(SH[sel]); else beads.morph(SH[sel], 1.2, 0.45, 0.6); cur = sel; }
    beads.step(dt);
    const h = hit(v, sculpt, 'z', 0.05);
    const intro = reduce ? 1 : E.out(clamp(t / 1.3));
    beads.write((i, o) => {
      o.z += Math.sin(t * 1.5 + o.x * 2 + o.y * 2) * 0.01;
      bulge(h, o, 0.55, 0.28);
      if (intro < 1) { const i3 = i * 3, d = (1 - intro) * 2 * (0.3 + beads.seed[i]); o.x += beads.dir[i3] * d; o.y += beads.dir[i3 + 1] * d; o.z += beads.dir[i3 + 2] * d; }
    });
    ring.write((i, o) => { const f = ((i / 220) - t * 0.1 + 10) % 0.2; if (f < 0.02) { tint(o, ACC, 1 - f / 0.02); o.s = 1.25; } });
    sculpt.rotation.y = Math.sin(t * 0.55) * 0.45 + v.sx * 0.3;
    sculpt.position.y = 1.15 + Math.sin(t * 1.1) * 0.04;
    frameCam(cam, V(0, 1.0, 0), dirOf(0, 0.28 - v.sy * 0.06), cam.aspect < 1.2 ? 1.75 : 1.5);
  };
});

/* ================================================================
   REGIONS · clay globe
   ================================================================ */
view('st-globe', (v) => {
  const s = v.scene, cam = v.camera;
  cam.fov = 26;
  stage(s, { size: 3, light: [-4, 8, 5], ground: -2.05, shadow: 0.12 });
  const RG = 1.55;
  const tilt = group(s, 0, 0.05, 0);
  const spin = group(tilt);
  add(spin, sph(RG, 96, 64), M.clay);
  const W = window.WORLD;
  const pos = (lat, lon, r = RG) => { const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180; return V(Math.cos(la) * Math.sin(lo) * r, Math.sin(la) * r, Math.cos(la) * Math.cos(lo) * r); };
  const land = [];
  if (W) W.hex.forEach((hx, r) => {
    const bits = [...hx].map((ch) => parseInt(ch, 16).toString(2).padStart(4, '0')).join('');
    for (let c = 0; c < W.cols; c++) if (bits[c] === '1') {
      const lat = W.lat0 - r * W.step, lon = -180 + (c + 0.5) * W.step;
      if (Math.cos((lat * Math.PI) / 180) < 0.12) continue;
      land.push({ lat, lon });
    }
  });
  const dotGeo = sph(0.026, 10, 8);
  const dots = new THREE.InstancedMesh(dotGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), land.length);
  dots.castShadow = false; dots.receiveShadow = true;
  const m4 = new THREE.Matrix4(), base = new THREE.Color(0xc9c6bf), hi = new THREE.Color(0x3d5afe), col = new THREE.Color();
  land.forEach((d, i) => { const p = pos(d.lat, d.lon, RG * 1.003); m4.makeTranslation(p.x, p.y, p.z); dots.setMatrixAt(i, m4); dots.setColorAt(i, base); d.v = p.clone().normalize(); d.mix = 0; });
  spin.add(dots);

  const REG = S.REGIONS || [];
  const up = V(0, 1, 0);
  const pins = REG.map((g) => {
    const p = pos(g.lat, g.lon);
    const grp = group(spin, p.x, p.y, p.z);
    grp.quaternion.setFromUnitVectors(up, p.clone().normalize());
    const stick = add(grp, cyl(0.012, 0.012, 0.2, 10), M.deep, 0, 0.1, 0);
    const headM = add(grp, sph(0.055, 20, 14), M.clay, 0, 0.22, 0);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.085, 48), new THREE.MeshBasicMaterial({ color: 0x4a66ff, transparent: true, opacity: 0, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.01; grp.add(halo);
    return { grp, stick, headM, halo, n: p.clone().normalize() };
  });

  // light arcs travelling into the selected region
  const arcs = [...Array(7)].map(() => ({ ms: [0, 1, 2].map((k) => { const m = add(spin, sph(0.032 - k * 0.007, 12, 10), k ? M.glowSoft : M.glow); m.castShadow = false; return m; }), t0: -9, dur: 1.6, a: V(), b: V() }));

  let rotY = 0, rotX = 0.3, velY = 0, mode = 'focus', dragging = false, lastX = 0, lastY = 0, moved = 0, lastUser = -99, lastCycle = 0, mixT = 0;
  const el = v.el;
  el.addEventListener('pointerdown', (e) => { dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY; el.setPointerCapture(e.pointerId); lastUser = v.t; });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 4) mode = 'drag';
    rotY += dx * 0.009; velY = dx * 0.009 / 0.016; rotX = clamp(rotX + dy * 0.005, -0.6, 0.9);
    lastUser = v.t;
  });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  el.addEventListener('pointerup', (e) => {
    dragging = false;
    if (moved > 4) { mode = 'spin'; return; }
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    let best = -1, bd = 0.5;
    pins.forEach((p, i) => { const w = p.headM.getWorldPosition(V()); const dd = ray.ray.distanceToPoint(w); const facing = w.z > 0; if (facing && dd < bd) { bd = dd; best = i; } });
    if (best >= 0 && S.setRegion) S.setRegion(best, true);
  });
  S.onRegion = (i, user) => { mode = 'focus'; mixT = 0; if (user) lastUser = v.t; arcs.forEach((a) => (a.t0 = -9)); };

  const target = V(0, 0.05, 0);
  return (t, dt) => {
    const sel = S.region ?? 4, g = REG[sel];
    const intro = reduce ? 1 : E.out(clamp(t / 1.4));
    if (mode === 'focus' && g) {
      let goal = -(g.lon * Math.PI) / 180;
      while (goal - rotY > Math.PI) goal -= TAU;
      while (goal - rotY < -Math.PI) goal += TAU;
      rotY = reduce ? goal : damp(rotY, goal, 3, dt);
      rotX = damp(rotX, (g.lat * Math.PI) / 180 * 0.6, 3, dt);
    } else if (mode === 'spin') {
      velY = damp(velY, 0.12, 1.5, dt);
      rotY += velY * dt;
    }
    if (!reduce && v.t - lastUser > 12 && v.t - lastCycle > 5 && S.setRegion) { lastCycle = v.t; S.setRegion((sel + 1) % REG.length, false); }
    spin.rotation.y = rotY + (1 - intro) * -1.2;
    tilt.rotation.x = rotX;
    tilt.scale.setScalar(Math.max(0.001, 0.85 + 0.15 * intro));

    // dot colours ease toward the new region
    mixT += dt;
    if (mixT < 1.6 && g) {
      const sv = pos(g.lat, g.lon).normalize();
      const k = 1 - Math.exp(-5 * dt);
      land.forEach((d, i) => {
        const ang = Math.acos(clamp(d.v.dot(sv), -1, 1));
        const goal = ang < 0.42 ? Math.pow(1 - ang / 0.42, 1.2) : 0;
        d.mix = reduce ? goal : d.mix + (goal - d.mix) * k;
        col.copy(base).lerp(hi, d.mix * 0.9);
        dots.setColorAt(i, col);
      });
      dots.instanceColor.needsUpdate = true;
    }
    pins.forEach((p, i) => {
      const on = i === sel;
      p.headM.material = on ? M.blue : M.clay;
      const sc = on ? 1.5 + Math.sin(t * 3) * 0.08 : 1;
      p.headM.scale.setScalar(sc);
      p.headM.position.y = on ? 0.27 : 0.22;
      p.stick.scale.y = on ? 1.25 : 1;
      p.stick.position.y = on ? 0.125 : 0.1;
      const hp = (t * 0.7) % 1;
      p.halo.material.opacity = on ? (1 - hp) * 0.7 : 0;
      p.halo.scale.setScalar(1 + hp * 3.2);
    });
    // arcs
    if (g && !reduce) {
      const dc = pos(g.lat, g.lon).normalize();
      arcs.forEach((a, k) => {
        const age = t - a.t0;
        if (age > a.dur + 0.3) {
          const near = land.filter((d) => { const an = Math.acos(clamp(d.v.dot(dc), -1, 1)); return an > 0.12 && an < 0.6; });
          if (near.length) { a.a.copy(near[Math.floor(Math.random() * near.length)].v); a.b.copy(dc); a.t0 = t + k * 0.12; a.dur = 1.2 + Math.random() * 0.8; }
        }
        const q = clamp((t - a.t0) / a.dur);
        a.ms.forEach((m, j) => {
          const qq = E.inOut(clamp(q - j * 0.05));
          const p = a.a.clone().lerp(a.b, qq).normalize();
          const ang = a.a.angleTo(a.b);
          m.position.copy(p).multiplyScalar(RG * (1.01 + Math.sin(qq * Math.PI) * ang * 0.45));
          m.visible = q > 0 && q < 1;
        });
      });
    }
    frameCam(cam, target, dirOf(0, 0.18), 2.25);
  };
}, { noClick: true });

/* ================================================================
   PRICING · an infinity loop strung from beads
   ================================================================ */
view('st-inf', (v) => {
  const s = v.scene, cam = v.camera;
  const g = group(s);
  const curve = (u, out = V()) => { const a = u * TAU, d = 1 + Math.sin(a) ** 2; return out.set((1.4 * Math.cos(a)) / d, (1.4 * Math.sin(a) * Math.cos(a)) / d, 0.3 * Math.sin(a)); };
  const SEG = 300, RING = 12, N = SEG * RING, Rt = 0.13;
  const beads = new Beads(g, N, 0.024, { ground: -1.0, shadowAlpha: 0.03 });
  const pts = [], U = new Float32Array(N), p0 = V(), p1 = V(), T = V(), Nn = V(), Bn = V(), up = V(0, 0, 1);
  for (let i = 0; i < SEG; i++) {
    const u = i / SEG; curve(u, p0); curve(u + 0.001, p1); T.subVectors(p1, p0).normalize();
    Nn.crossVectors(T, up).normalize(); Bn.crossVectors(T, Nn).normalize();
    for (let k = 0; k < RING; k++) {
      const a = (k / RING) * TAU + (i % 2) * (Math.PI / RING);
      pts.push([p0.x + (Nn.x * Math.cos(a) + Bn.x * Math.sin(a)) * Rt, p0.y + (Nn.y * Math.cos(a) + Bn.y * Math.sin(a)) * Rt, p0.z + (Nn.z * Math.cos(a) + Bn.z * Math.sin(a)) * Rt, 0]);
      U[i * RING + k] = u;
    }
  }
  beads.jump(shape(pts, N, false));
  return (t) => {
    const intro = reduce ? 1 : E.out(clamp((t - 0.1) / 1.2));
    beads.write((i, o) => {
      const f = ((U[i] - t * 0.16) % 1 + 1) % 1;
      if (f < 0.14) { tint(o, ACC, Math.pow(1 - f / 0.14, 1.5)); o.s *= 1 + (1 - f / 0.14) * 0.25; }
      o.s *= clamp(intro * 1.4 - U[i] * 0.4);
    });
    g.rotation.y = Math.sin(t * 0.45) * 0.35 + v.sx * 0.4;
    g.rotation.x = -0.12 + v.sy * 0.15;
    g.position.y = Math.sin(t * 1.1) * 0.05;
    g.scale.setScalar(1 + wob(t - v.click) * 0.1);
    frameCam(cam, V(0, 0, 0), dirOf(0, 0.12), 1.3);
  };
});

/* ================================================================
   FINAL · a porcelain wave field under the call to action
   ================================================================ */
view('st-final', (v) => {
  const s = v.scene, cam = v.camera;
  cam.fov = 30;
  const g = group(s, 0, -2.5, -2.5);
  const NX = 150, NZ = 40, SPX = 0.19, N = NX * NZ;
  const beads = new Beads(g, N, 0.05, { shadow: false });
  const pts = [];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) pts.push([(i - (NX - 1) / 2) * SPX, 0, (j - (NZ - 1) / 2) * SPX, 0]);
  beads.jump(shape(pts, N, false));
  const sec = $('#final');
  const ripples = [];
  sec.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a,button')) return;
    const hp = hit(v, g, 'y', 0);
    if (hp) { ripples.push({ x: hp.x, z: hp.z, t0: v.t }); if (ripples.length > 4) ripples.shift(); }
  });
  return (t) => {
    const r = sec.getBoundingClientRect();
    const enter = reduce ? 1 : E.out(clamp((innerHeight - r.top) / (innerHeight * 0.85)));
    const h = hit(v, g, 'y', 0);
    const hx = h ? h.x : 0, hz = h ? h.z : 0;
    beads.write((i, o) => {
      const x = o.x, z = o.z;
      let y = Math.sin(x * 0.45 + t * 0.7) * 0.22 + Math.sin(z * 0.8 - t * 1.0 + x * 0.18) * 0.14 + Math.sin((x + z) * 1.3 + t * 1.6) * 0.04;
      for (let k = 0; k < ripples.length; k++) {
        const rp = ripples[k], tau = t - rp.t0; if (tau > 4) continue;
        const d = Math.hypot(x - rp.x, z - rp.z);
        if (d < tau * 4.5) y += Math.sin(d * 2.6 - tau * 7) * Math.exp(-tau * 0.9) * 0.4 * Math.exp(-d * 0.15);
      }
      o.y = y - (1 - enter) * 2.5 * (0.5 + (i % NX) / NX);
      if (h) { const d = Math.hypot(x - hx, z - hz); if (d < 1.6) { const f = 1 - d / 1.6, ff = f * f * (3 - 2 * f); o.y += ff * 0.55; tint(o, SOFT, ff * 0.8); } }
      if (y > 0.26) tint(o, ACC, Math.min(1, (y - 0.26) * 3));
      o.s *= 0.85 + Math.max(0, y) * 0.6;
    });
    const narrow = cam.aspect < 1.1;
    cam.position.set(v.sx * 0.5, (narrow ? 1.6 : 1.1) - v.sy * 0.25, narrow ? 11 : 10);
    cam.lookAt(0, narrow ? -0.9 : -0.35, 0);
  };
}, { pointer: '#final', noClick: true });

/* warm every scene in the background, in page order, right after load */
views.forEach((v) => { if (!v.queued) { v.queued = true; queue.push(v); } });
pump();

/* ---------------- loop ---------------- */
let last = performance.now(), GW = 0, GH = 0;
// the offscreen drawing buffer only needs to be as big as the largest stage on screen
function fit(w, h) {
  const nw = Math.max(GW, Math.ceil(w)), nh = Math.max(GH, Math.ceil(h));
  if (nw === GW && nh === GH) return;
  GW = nw; GH = nh;
  renderer.setSize(GW, GH, false);
}
addEventListener('resize', () => { GW = 0; GH = 0; });
let ema = 16, slowFor = 0, dpr = Math.min(devicePixelRatio || 1, 1.5);
const PERF = (window.__perf = { n: 0, upd: 0, ren: 0, cpy: 0, frame: 0, per: {} });
/* debug: time each scene's update + GPU draw at a given size, independent of the frame clock */
window.__bench = (id, w = 600, h = 400, n = 30) => {
  const v = views.find((x) => x.el.id === id);
  if (!v || !v.ready) return null;
  fit(w, h);
  const gl = renderer.getContext(), px = new Uint8Array(4), pr = renderer.getPixelRatio();
  v.camera.aspect = w / h; v.camera.updateProjectionMatrix();
  let upd = 0, gpu = 0;
  for (let i = 0; i < n; i++) {
    const a = performance.now();
    v.t += 0.016; v.update(v.t, 0.016, v);
    const b = performance.now();
    renderer.setScissorTest(true); renderer.setViewport(0, GH - h, w, h); renderer.setScissor(0, GH - h, w, h); renderer.clear();
    PU.uVH.value = h * pr; renderer.shadowMap.needsUpdate = true;
    renderer.render(v.scene, v.camera);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const c = performance.now();
    upd += b - a; gpu += c - b;
  }
  let beads = 0; v.scene.traverse((o) => { if (o.isPoints && o.material.uniforms && o.material.uniforms.uR && !o.material.transparent) beads += o.geometry.attributes.position.count; });
  return { id, beads, upd: +(upd / n).toFixed(2), drawSync: +(gpu / n).toFixed(2), pr };
};
function frame(now) {
  requestAnimationFrame(frame);
  const raw = now - last;
  // if frames keep running slow, drop the resolution a step (never back up within a visit)
  // only steady slowness counts (not one-off hitches or a background tab), and never below 1x
  if (raw < 70 && document.visibilityState === 'visible') { ema += (raw - ema) * 0.04; slowFor = ema > 28 ? slowFor + 1 : 0; }
  if (slowFor > 150 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); GW = GH = 0; slowFor = 0; ema = 16; }
  const dt = Math.min(0.05, raw / 1000);
  last = now;
  const H = innerHeight, t0 = performance.now();
  // read every rect first (one layout), then draw
  const todo = [];
  for (const v of views) {
    if (!v.visible || !v.ready) continue;
    const r = v.el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > H || r.width < 4 || r.height < 4) continue;
    todo.push([v, r]);
  }
  for (const [, r] of todo) fit(r.width, r.height);
  const pr = renderer.getPixelRatio();
  renderer.setScissorTest(true);
  for (const [v, r] of todo) {
    v.t += dt;
    v.sx = damp(v.sx, v.px, 4, dt);
    v.sy = damp(v.sy, v.py, 4, dt);
    v.rect = r;
    const w = Math.round(r.width), h = Math.round(r.height);
    const cw = Math.round(w * pr), ch = Math.round(h * pr);
    if (v.cv.width !== cw || v.cv.height !== ch) { v.cv.width = cw; v.cv.height = ch; }
    v.camera.aspect = w / h;
    v.camera.updateProjectionMatrix();
    const a = performance.now();
    v.update(reduce ? 50 : v.t, dt, v);
    const b = performance.now();
    renderer.setViewport(0, GH - h, w, h);
    renderer.setScissor(0, GH - h, w, h);
    renderer.clear();
    PU.uVH.value = h * pr;
    renderer.shadowMap.needsUpdate = v.frame++ % (v.shadowEvery || 2) === 0;
    renderer.render(v.scene, v.camera);
    const c = performance.now();
    v.ctx.clearRect(0, 0, cw, ch);
    v.ctx.drawImage(canvas, 0, 0, cw, ch, 0, 0, cw, ch);
    const d = performance.now();
    PERF.upd += b - a; PERF.ren += c - b; PERF.cpy += d - c;
    const q = PERF.per[v.el.id] || (PERF.per[v.el.id] = { n: 0, upd: 0, ren: 0, cpy: 0 });
    q.n++; q.upd += b - a; q.ren += c - b; q.cpy += d - c;
  }
  PERF.n++; PERF.frame += performance.now() - t0;
}
requestAnimationFrame(frame);
if (document.fonts) document.fonts.ready.then(() => TEX.forEach((t) => t.redraw()));
