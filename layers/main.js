/* v6 (layers/) · the v3 layer stack ("The backend is one layer down") as lit 3D slabs.
   Same scroll script as v3: the hero pins for 560vh, the stack opens over the first 14%,
   then each layer lifts and lights in turn while its row in the list opens. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const LAYERS = [
  ['slate', 'Slate', 'Your frontend. Static, server-rendered, or both, built from your repo and served over a CDN.'],
  ['auth', 'Authentication', 'Sign-up, sign-in, and user management for the people using your app.'],
  ['functions', 'Functions', 'Serverless code for APIs and logic. The first 25,000 GB-seconds each month are free.'],
  ['data', 'Data Store', 'A relational database, with NoSQL and Cache beside it when tables are the wrong shape.'],
  ['storage', 'Stratus', 'Object storage for uploads, images, and documents. The first 5 GB are free.'],
  ['ai', 'Zia and QuickML', 'Text analytics, OCR, predictions, and hosted language models, called from the same project.'],
];
$('#layers').innerHTML = LAYERS.map(([, t, d], i) => `<li><button type="button" data-i="${i}">${t}</button><p><span>${d}</span></p></li>`).join('');
const lis = $$('#layers li');

/* ---------- Callouts beside the selected layer ----------
   right: what the layer does, in a few words, plus one number;  left: the path a request takes through it */
const ICON = {
  slate: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18"/><circle cx="6.5" cy="6.5" r=".6"/>',
  auth: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-4 3.8-6 7-6s6 2 7 6"/>',
  functions: '<path d="M9 4C6 4 7 9 4.5 12 7 15 6 20 9 20M15 4c3 0 2 5 4.5 8-2.5 3-1.5 8-4.5 8"/>',
  data: '<ellipse cx="12" cy="6" rx="7" ry="2.6"/><path d="M5 6v12c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6V6M5 12c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6"/>',
  storage: '<path d="M3 7.5 12 3l9 4.5-9 4.5z"/><path d="M3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',
  ai: '<path d="M12 3c.8 4.4 2.6 6.2 7 7-4.4.8-6.2 2.6-7 7-.8-4.4-2.6-6.2-7-7 4.4-.8 6.2-2.6 7-7z"/>',
};
const CALLOUTS = [
  { say: 'Ship any frontend.', sub: 'Push to Git. Live in seconds.', stat: ['Free', 'bandwidth'], flow: ['git push', 'Slate', 'Live URL'] },
  { say: 'Sign-in, built in.', sub: 'Users, roles and sessions.', stat: ['0', 'auth servers to run'], flow: ['Visitor', 'Authentication', 'Signed in'] },
  { say: 'Run code, not servers.', sub: 'APIs and jobs that scale to zero.', stat: ['25k GB-s', 'free each month'], flow: ['Your site', 'Function', 'JSON'] },
  { say: 'Store your app’s data.', sub: 'Tables, NoSQL and Cache.', stat: ['ZCQL', 'SQL-style queries'], flow: ['Function', 'Orders table', 'Rows'] },
  { say: 'Keep every file.', sub: 'Uploads, images and documents.', stat: ['5 GB', 'free'], flow: ['Upload', 'Bucket', 'Signed URL'] },
  { say: 'Add AI in one call.', sub: 'Sentiment, OCR and LLMs.', stat: ['Zia', '+ QuickML models'], flow: ['Review', 'Zia', 'Positive 64%'] },
];
const coR = $('#coR'), coL = $('#coL'), lnR = $('#lnR'), lnL = $('#lnL'), dotR = $('#dotR'), dotL = $('#dotL');
// pin the cards to the selected screen's right and left corners, wherever the stack is dragged to
const CORNER_R = new THREE.Vector3(), CORNER_L = new THREE.Vector3(), P = new THREE.Vector3();
function project(v) { P.copy(v).project(camera); return [(P.x + 1) / 2 * canvas.clientWidth, (1 - P.y) / 2 * canvas.clientHeight]; }
function placeCallouts(show) {
  coR.classList.toggle('on', show); coL.classList.toggle('on', show);
  const g = slabs[shown]?.g; if (!g) return;
  stack.updateMatrixWorld(true);
  const h = W / 2 - 0.04;
  const [rx, ry] = project(CORNER_R.set(h, T / 2, -h).applyMatrix4(g.matrixWorld));
  const [lx, ly] = project(CORNER_L.set(-h, T / 2, h).applyMatrix4(g.matrixWorld));
  const cw = canvas.clientWidth, ch = canvas.clientHeight, gap = 30;
  const put = (card, line, dot, ax, ay, side) => {
    const w = card.offsetWidth, hh = card.offsetHeight;
    let x = side > 0 ? ax + gap : ax - gap - w;
    x = Math.min(Math.max(x, -40), cw - w - 12);
    const y = Math.min(Math.max(ay - hh / 2, 12), ch - hh - 12);
    card.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    const ex = side > 0 ? x : x + w, ey = Math.min(Math.max(ay, y + 16), y + hh - 16);
    line.setAttribute('x1', ax); line.setAttribute('y1', ay); line.setAttribute('x2', ex); line.setAttribute('y2', ey);
    line.style.opacity = dot.style.opacity = show ? 1 : 0;
    dot.setAttribute('cx', ax); dot.setAttribute('cy', ay);
  };
  put(coR, lnR, dotR, rx, ry, 1); put(coL, lnL, dotL, lx, ly, -1);
}
function fillCallouts(i) {
  const c = CALLOUTS[i], [id, name] = LAYERS[i];
  coR.innerHTML = `<div class="co-head"><svg viewBox="0 0 24 24">${ICON[id]}</svg><small>${name}</small></div>
    <p class="say">${c.say}</p><p class="sub">${c.sub}</p><p class="stat"><b>${c.stat[0]}</b> ${c.stat[1]}</p>`;
  coL.innerHTML = `<small>Request path</small><ol>${c.flow.map((f, k) => `<li class="${k === 1 ? 'me' : ''}">${f}</li>`).join('')}</ol>`;
  [coR, coL].forEach((el) => { el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); });
}
await document.fonts.load('600 34px Puvi').catch(() => {});

/* ---------- Face art, drawn once per layer in an "off" and an "on" state ---------- */
const RED = '#E42527';

/* ---------- Looks (?look=…): material, light and palette presets ---------- */
const TINTS = [0xFF5A4F, 0xFF9F43, 0xFFC93C, 0x2ECC8F, 0x3A8BFF, 0x8E6CFF];
const LOOKS = {
  metal: { name: 'Graphite metal', bg: ['#1A1D23', '#0A0B0D'], exposure: 1.05, hemi: 0.35, key: 2.2, rim: 0.9,
    body: () => ({ metalness: 0.6, roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.28, envMapIntensity: 0.7 }), col: () => 0x1C1F24, colOn: () => 0x2B2F36,
    off: { ink: '#4A505A', soft: '#2E3239', acc: '#5E646F', label: '#3B4048' },
    on: { bg: ['#FFFFFF', '#E6E8EC'], ink: '#1B1E23', soft: '#B7BDC6', acc: RED, label: '#8A9099', knock: '#fff' },
    emis: 0.38, lamp: () => 0xff4a3d, lampI: 1.4, post: 0x5A606B, postOn: 0xff5a4f, ground: 0.3 },
  glass: { name: 'Frosted glass', bg: ['#1C2552', '#070A18'], exposure: 1.1, hemi: 0.5, key: 2.2, rim: 1.8,
    body: () => ({ metalness: 0, roughness: 0.42, transmission: 1, thickness: 1.2, ior: 1.5, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.5, attenuationColor: new THREE.Color(0xC9D4FF), attenuationDistance: 3 }),
    col: () => 0xFFFFFF, colOn: () => 0xFFFFFF,
    blobs: [[170, 190, 170, 'rgba(140,90,255,.85)'], [360, 330, 160, 'rgba(60,200,255,.75)'], [300, 120, 110, 'rgba(255,80,160,.45)']],
    off: { ink: 'rgba(255,255,255,.5)', soft: 'rgba(255,255,255,.18)', acc: 'rgba(255,255,255,.6)', label: 'rgba(255,255,255,.4)' },
    on: { bg: null, ink: '#FFFFFF', soft: 'rgba(160,190,255,.55)', acc: '#7FD8FF', label: 'rgba(255,255,255,.75)', knock: '#0B1430' },
    emis: 1.1, lamp: () => 0x7FB4FF, lampI: 2.2, post: 0x8FA6D8, postOn: 0x9FE4FF, ground: 0.25 },
  clay: { name: 'Soft clay', bg: ['#F7F4EF', '#E9E4DC'], light: true, exposure: 1.0, hemi: 1.0, key: 2.4, rim: 0.3,
    body: () => ({ metalness: 0, roughness: 0.88, clearcoat: 0, envMapIntensity: 0.5 }), col: () => 0xEFEAE3, colOn: () => 0xE8452F,
    off: { ink: '#C8BFB3', soft: '#DED7CD', acc: '#C8BFB3', label: '#BFB5A8' },
    on: { bg: null, ink: '#FFFFFF', soft: 'rgba(255,255,255,.42)', acc: '#3A1712', label: 'rgba(255,255,255,.75)', knock: '#E8452F' },
    emis: 0.12, lamp: () => 0xff7a50, lampI: 0.8, post: 0xBFB5A8, postOn: 0xE4572E, ground: 0.2 },
  aluminium: { name: 'Brushed aluminium', bg: ['#F3F4F6', '#DADDE2'], light: true, exposure: 1.0, hemi: 0.7, key: 2.6, rim: 0.6,
    body: () => ({ metalness: 1, roughness: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 1.1 }), col: () => 0xC4C9D0, colOn: () => 0xCDD2D8,
    off: { ink: '#9097A1', soft: '#AEB4BC', acc: '#9097A1', label: '#8C939C' },
    on: { bg: ['#0D0F13', '#1B1E24'], ink: '#F2F4F7', soft: '#3A3F48', acc: RED, label: '#6B717A', knock: '#fff' },
    emis: 0.95, lamp: () => 0xff4a3d, lampI: 1.2, post: 0x9097A1, postOn: 0xE42527, ground: 0.26 },
  obsidian: { name: 'Obsidian and ember', bg: ['#121214', '#030304'], exposure: 1.1, hemi: 0.2, key: 1.6, rim: 1.4,
    body: () => ({ metalness: 0.3, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.4, emissive: new THREE.Color(0xFF2A1A), emissiveIntensity: 0 }), col: () => 0x0B0B0D, colOn: () => 0x140606,
    off: { ink: '#2C2F35', soft: '#1B1D21', acc: '#2C2F35', label: '#2C2F35' },
    on: { bg: null, ink: '#FFFFFF', soft: 'rgba(255,80,60,.35)', acc: '#FF3B30', label: 'rgba(255,255,255,.5)', knock: '#0B0B0D' },
    emis: 1.3, lamp: () => 0xff2a1a, lampI: 3.2, post: 0x2C2F35, postOn: 0xff3b30, ground: 0.55, ember: 0.08 },
  // the default: black studio, aurora haze, matte slabs, and a cyan-to-yellow-to-red rim on the active layer
  spectrum: { name: 'Spectrum dark', bg: ['#0C0C10', '#030304'], exposure: 1.05, hemi: 0.3, key: 1.8, rim: 1.1,
    blobs: [[360, 150, 190, 'rgba(125,244,255,.16)'], [420, 390, 190, 'rgba(255,70,70,.14)'], [250, 320, 150, 'rgba(255,253,153,.07)']],
    body: () => ({ metalness: 0.25, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.6 }), col: () => 0x141418, colOn: () => 0x1A1A20,
    off: { ink: '#4A505A', soft: '#2E3239', acc: '#5E646F', label: '#3B4048' },
    on: { bg: ['#FFFFFF', '#E6E8EC'], ink: '#1B1E23', soft: '#B7BDC6', acc: RED, label: '#8A9099', knock: '#fff' },
    emis: 0.38, lamp: () => 0x7DF4FF, lampI: 1.1, post: 0x3A3A42, postOn: 0xFF4646, ground: 0.5, spectrum: true, screenDim: 0x7A7D84 },
  acrylic: { name: 'Coloured acrylic', bg: ['#FFFFFF', '#ECEDEF'], light: true, exposure: 1.0, hemi: 0.9, key: 2.4, rim: 0.6,
    body: (i) => ({ metalness: 0, roughness: 0.14, transmission: 0.92, thickness: 0.9, ior: 1.5, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.1, attenuationColor: new THREE.Color(TINTS[i]), attenuationDistance: 0.9 }),
    col: (i) => new THREE.Color(TINTS[i]).lerp(new THREE.Color(0xffffff), 0.55).getHex(), colOn: (i) => TINTS[i],
    off: { ink: 'rgba(255,255,255,.8)', soft: 'rgba(255,255,255,.4)', acc: 'rgba(255,255,255,.9)', label: 'rgba(255,255,255,.75)' },
    on: { bg: null, ink: '#FFFFFF', soft: 'rgba(255,255,255,.5)', acc: '#14161A', label: '#FFFFFF', knock: '#FFFFFF' },
    emis: 0.55, lamp: (i) => TINTS[i], lampI: 1.0, post: 0xB9BEC6, postOn: 0x14161A, ground: 0.18 },
};
const LOOK_ID = LOOKS[new URLSearchParams(location.search).get('look')] ? new URLSearchParams(location.search).get('look') : 'spectrum';
const L = LOOKS[LOOK_ID];
document.documentElement.dataset.look = LOOK_ID;
document.documentElement.style.setProperty('--bg', L.bg[1]);
document.documentElement.classList.toggle('light', !!L.light);
if (/p=/.test(location.hash)) document.body.insertAdjacentHTML('beforeend', `<p class="look-tag">${L.name}</p>`);

function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function bar(c, x, y, w, h = 28) { rr(c, x, y, w, h, h / 2); c.fill(); }
function art(id, on, label, n) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
  const c = cv.getContext('2d');
  const P = on ? L.on : L.off, { ink, soft, acc } = P;
  if (on && P.bg) {
    const g = c.createLinearGradient(0, 0, 1024, 1024); g.addColorStop(0, P.bg[0]); g.addColorStop(1, P.bg[1]);
    c.fillStyle = g; rr(c, 0, 0, 1024, 1024, 34); c.fill();
  }
  c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = 10; c.lineCap = c.lineJoin = 'round';
  if (id === 'slate') {
    rr(c, 110, 110, 804, 760, 30); c.stroke();
    c.beginPath(); c.moveTo(110, 200); c.lineTo(914, 200); c.stroke();
    [160, 200, 240].forEach((x) => { c.beginPath(); c.arc(x, 155, 13, 0, 7); c.fill(); });
    c.fillStyle = ink; bar(c, 170, 260, 430, 46); c.fillStyle = soft; bar(c, 170, 330, 300, 26);
    c.fillStyle = acc; bar(c, 170, 384, 170, 48);
    c.fillStyle = soft; [170, 405, 640].forEach((x) => { rr(c, x, 480, 214, 320, 22); c.fill(); });
    c.fillStyle = ink; [170, 405, 640].forEach((x) => bar(c, x + 26, 740, 120, 20));
  } else if (id === 'auth') {
    rr(c, 232, 130, 560, 740, 36); c.stroke();
    c.fillStyle = soft; c.beginPath(); c.arc(512, 280, 78, 0, 7); c.fill();
    c.fillStyle = ink; c.beginPath(); c.arc(512, 262, 28, 0, 7); c.fill();
    c.beginPath(); c.ellipse(512, 330, 50, 26, 0, Math.PI, 0); c.fill();
    c.lineWidth = 8; [420, 520].forEach((y) => { rr(c, 300, y, 424, 74, 18); c.stroke(); });
    c.fillStyle = soft; bar(c, 330, 446, 150, 22); [0, 1, 2, 3, 4, 5].forEach((k) => { c.beginPath(); c.arc(345 + k * 34, 557, 10, 0, 7); c.fill(); });
    c.fillStyle = acc; rr(c, 300, 636, 424, 80, 40); c.fill();
    c.fillStyle = on ? L.on.knock : soft; bar(c, 452, 664, 120, 24);
  } else if (id === 'functions') {
    c.font = '600 120px ui-monospace, Menlo, monospace'; c.fillStyle = soft; c.fillText('{', 120, 230); c.fillText('}', 120, 900);
    const rows = [[220, 330, 'ink'], [270, 230, 'acc'], [270, 420, 'ink'], [320, 300, 'soft'], [320, 380, 'ink'], [270, 260, 'soft'], [220, 470, 'ink'], [270, 200, 'acc']];
    rows.forEach(([x, w, k], j) => { c.fillStyle = k === 'acc' ? acc : k === 'soft' ? soft : ink; bar(c, x, 270 + j * 72, w, 30); });
    c.fillStyle = soft; rows.forEach((_, j) => bar(c, 150, 270 + j * 72, 30, 30));
  } else if (id === 'data') {
    rr(c, 140, 150, 744, 720, 28); c.stroke();
    c.fillStyle = soft; rr(c, 145, 155, 734, 100, 24); c.fill();
    c.lineWidth = 6; [355, 455, 555, 655, 755].forEach((y) => { c.beginPath(); c.moveTo(140, y); c.lineTo(884, y); c.stroke(); });
    [370, 620].forEach((x) => { c.beginPath(); c.moveTo(x, 150); c.lineTo(x, 870); c.stroke(); });
    if (on && L.on.bg) { c.fillStyle = 'rgba(228,37,39,.12)'; c.fillRect(146, 456, 732, 98); }
    for (let r = 0; r < 6; r++) [[180, 140], [410, 170], [660, 150]].forEach(([x, w], k) => {
      c.fillStyle = r === 0 ? ink : r === 3 && k === 0 ? acc : r === 3 ? ink : soft; bar(c, x, 190 + r * 100 + (r ? 4 : 0), w - (r * 13 + k * 17) % 60, 24);
    });
  } else if (id === 'storage') {
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) {
      const x = 150 + k * 255, y = 130 + r * 260, hot = r === 1 && k === 1;
      c.fillStyle = hot ? acc : soft;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 140, y); c.lineTo(x + 200, y + 60); c.lineTo(x + 200, y + 220); c.quadraticCurveTo(x + 200, y + 236, x + 184, y + 236);
      c.lineTo(x + 16, y + 236); c.quadraticCurveTo(x, y + 236, x, y + 220); c.closePath(); c.fill();
      c.fillStyle = hot ? (on ? L.on.knock : soft) : ink; bar(c, x + 30, y + 160, 110, 20); bar(c, x + 30, y + 196, 70, 16);
    }
  } else if (id === 'ai') {
    const cols = [[200, [260, 512, 764]], [420, [200, 400, 620, 820]], [640, [300, 512, 724]], [840, [512]]];
    c.lineWidth = 5; c.strokeStyle = soft;
    for (let a = 0; a < cols.length - 1; a++) cols[a][1].forEach((y1) => cols[a + 1][1].forEach((y2) => { c.beginPath(); c.moveTo(cols[a][0], y1); c.lineTo(cols[a + 1][0], y2); c.stroke(); }));
    c.lineWidth = 10; c.strokeStyle = acc; c.beginPath(); c.moveTo(200, 512); c.lineTo(420, 400); c.lineTo(640, 512); c.lineTo(840, 512); c.stroke();
    cols.forEach(([x, ys], a) => ys.forEach((y) => { const hot = (a === 0 && y === 512) || (a === 1 && y === 400) || (a === 2 && y === 512) || a === 3; c.fillStyle = hot ? acc : ink; c.beginPath(); c.arc(x, y, a === 3 ? 46 : 34, 0, 7); c.fill(); }));
  }
  // etched label along the near edge
  c.fillStyle = P.label; c.font = '600 34px Puvi, system-ui, sans-serif';
  c.fillText(`0${n}  ${label.toUpperCase()}`, 110, 970);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- Scene ---------- */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = L.exposure;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
// an opaque studio backdrop, so glass and acrylic have something to refract
scene.background = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
  const g = c.createRadialGradient(256, 270, 0, 256, 256, 330); g.addColorStop(0, L.bg[0]); g.addColorStop(1, L.bg[1]);
  c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  (L.blobs || []).forEach(([x, y, r, col]) => { const b = c.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, col); b.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = b; c.fillRect(0, 0, 512, 512); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

// orthographic, true isometric (looking down the (1, 1, 1) diagonal), matching the v3 illustration
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100), CAM_DIST = 20;
const CAM_DIR = new THREE.Vector3(1, 1, 1).normalize();

scene.add(new THREE.HemisphereLight(0xdfe6ff, L.light ? 0x8a8580 : 0x0b0c0f, L.hemi));
const key = new THREE.DirectionalLight(0xffffff, L.key);
key.position.set(-2, 12, 2.6); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 6;
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 });
scene.add(key);
const rim = new THREE.DirectionalLight(0xbfd0ff, L.rim); rim.position.set(6, 2, -5); scene.add(rim);

const W = 3.2, T = 0.07, R = 0.03, FACE = W - 0.08;
const stack = new THREE.Group(); scene.add(stack);
const slabGeo = new RoundedBoxGeometry(W, T, W, 5, R);
const faceGeo = new THREE.PlaneGeometry(FACE, FACE).rotateX(-Math.PI / 2); // page top along the upper-left edge (view is mirrored), so text reads up and to the right
const loader = new THREE.TextureLoader();
const SCREENS = await Promise.all(LAYERS.map(([id]) => loader.loadAsync(`faces/${id}.png?v=2`).then((t) => {
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
})));
// spectrum rim: a rounded outline with a diagonal cyan → yellow → red gradient, sitting just outside the screen
const ringGeo = new THREE.PlaneGeometry(FACE + 0.06, FACE + 0.06).rotateX(-Math.PI / 2);
const RING = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 1024, 1024, 0); g.addColorStop(0, '#7DF4FF'); g.addColorStop(0.5, '#FFFD99'); g.addColorStop(1, '#FF4646');
  c.strokeStyle = g; c.lineWidth = 9; c.shadowColor = 'rgba(255,255,255,.6)'; c.shadowBlur = 10;
  c.beginPath(); c.roundRect(8, 8, 1008, 1008, 30); c.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
})();
// rounded screen corners
const ROUND = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, 512, 512); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(0, 0, 512, 512, 14); c.fill();
  return new THREE.CanvasTexture(cv);
})();

const glowTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,60,60,.9)'); g.addColorStop(0.4, 'rgba(228,37,39,.35)'); g.addColorStop(1, 'rgba(228,37,39,0)');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(cv);
})();

// three link posts per gap, like v3's dashed links (left, centre and right of the diamond)
const POSTS = [[-1.05, 1.05], [0, 0], [1.05, -1.05]];
const slabs = LAYERS.map(([id, label], i) => {
  const g = new THREE.Group();
  const col = new THREE.Color(L.col(i)), colOn = new THREE.Color(L.colOn(i));
  const body = new THREE.Mesh(slabGeo, new THREE.MeshPhysicalMaterial({ color: col.clone(), ...L.body(i) }));
  body.castShadow = body.receiveShadow = true; g.add(body);
  // each slab carries a real screen (faces/<id>.png, rendered from faces/index.html): dimmed when idle, lit when active
  const screen = SCREENS[i];
  const off = new THREE.Mesh(faceGeo, new THREE.MeshPhysicalMaterial({ map: screen, alphaMap: ROUND, color: L.screenDim ?? (L.light ? 0xB4B7BC : 0x8E9198), transparent: true, depthWrite: false, roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, polygonOffset: true, polygonOffsetFactor: -1 }));
  off.position.y = T / 2 + 0.002; off.receiveShadow = true; g.add(off);
  // the lit screen is a display: it emits its own light, so it shows the page's exact colours (unlit, no tone mapping)
  const on = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: screen, alphaMap: ROUND, toneMapped: false, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
  on.position.y = T / 2 + 0.004; on.receiveShadow = true; g.add(on);
  // light spilling from the lit face onto the slab above
  const lamp = new THREE.PointLight(L.lamp(i), 0, 3.2, 1.6); lamp.position.set(0, T / 2 + 0.35, 0); g.add(lamp);
  // link posts rising from this slab to the one above
  const posts = POSTS.map(([x, z]) => {
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: L.post, transparent: true, opacity: 0 }));
    line.position.set(x, T / 2, z);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: L.postOn, transparent: true, opacity: 0 }));
    bead.position.set(x, T / 2, z);
    g.add(line, bead); return { line, bead };
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(4.2, 4.2, 1); halo.position.y = -T; halo.visible = false; g.add(halo);
  stack.add(g);
  // Spectrum look: a cyan → yellow → red rim around the active screen
  let ring = null;
  if (L.spectrum) {
    ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: RING, toneMapped: false, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    ring.position.y = T / 2 + 0.006; g.add(ring);
  }
  return { g, body, off, on, lamp, posts, halo, col, colOn, ring };
});

const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x000000, opacity: L.ground }));
ground.receiveShadow = true; scene.add(ground);

/* ---------- Layout ---------- */
let frameH = 7.2; // world height the camera keeps in view
// drag to look at the stack from any angle (no zoom or pan, so the page still scrolls);
// a click (no drag) glides back to the default isometric view
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableZoom: false, enablePan: false, enableDamping: true, dampingFactor: 0.08, rotateSpeed: 0.8 });
let homing = false, down = null;
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; homing = false; });
canvas.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) homing = true; down = null; });
// on touch screens a drag on the stack should still scroll the page
if (!matchMedia("(pointer: fine)").matches) { controls.enabled = false; canvas.style.touchAction = ""; }
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false);
  const aspect = w / h, half = Math.max(frameH, (W * 1.7) / aspect) * 0.54;
  Object.assign(camera, { left: -half * aspect, right: half * aspect, top: half, bottom: -half });
  // keep whatever angle the visitor has dragged to
  const dir = camera.position.lengthSq() ? camera.position.clone().normalize() : CAM_DIR;
  camera.position.copy(dir).multiplyScalar(CAM_DIST); camera.updateProjectionMatrix(); controls.update();
}
new ResizeObserver(resize).observe(canvas);

/* ---------- Scroll + motion ---------- */
const hero = $('#stack'), hint = $('.hint');
let shown = -1, lift = Array(6).fill(0), lit = Array(6).fill(0), open = 0, tilt = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
const t0 = performance.now();
// #p=0.5 freezes the stack at that point of the scroll (for screenshots)
const forced = /p=([\d.]+)/.test(location.hash) ? +/p=([\d.]+)/.exec(location.hash)[1] : null;
if (/shot/.test(location.hash)) document.documentElement.classList.add('shot');
$('#layers').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const span = hero.offsetHeight - innerHeight;
  scrollTo({ top: hero.offsetTop + span * (0.14 + 0.86 * (+b.dataset.i + 0.5) / 6), behavior: still ? 'auto' : 'smooth' });
});

function frame(now) {
  const time = (now - t0) / 1000, vh = innerHeight;
  const r = hero.getBoundingClientRect();
  const p = forced ?? clamp(-r.top / (r.height - vh));
  const openT = ease(clamp(p / 0.14));
  const i = clamp(Math.floor((p - 0.14) / 0.86 * 6), 0, 5);
  if (i !== shown) { shown = i; lis.forEach((l, j) => l.classList.toggle('on', j === i)); fillCallouts(i); }
  hint.classList.toggle('gone', p > 0.03);
  const snap = still || forced !== null;
  const k = snap ? 1 : 0.1;
  open += (openT - open) * (snap ? 1 : 0.18);
  lift = lift.map((v, j) => v + ((j === i ? 1 : 0) - v) * k);
  lit = lit.map((v, j) => v + ((j === i ? 1 : 0) - v) * (snap ? 1 : 0.16));

  // gaps between slab g and g+1 (centre to centre), the same shape as v3's 26 + open*(22 + 172*lift)
  // the layer above the selected one lifts far enough that the whole selected screen shows corner to corner: in true isometric that takes a lift of at least the slab width W; a small gap below it
  const gaps = [0, 1, 2, 3, 4].map((g) => T + 0.025 + open * ((W + 0.2) * lift[g + 1] + 0.45 * lift[g]));
  const ys = [0]; gaps.forEach((g, j) => ys.push(ys[j] - g));
  const mid = (ys[0] + ys[5]) / 2;
  const intro = still || forced !== null ? 1 : clamp((time - 0.15) / 1.6);
  slabs.forEach((s, j) => {
    const d = ease(clamp((intro * 1.6 - (5 - j) * 0.1) / 0.9));
    const float = still ? 0 : Math.sin(time * 0.9 + j * 0.7) * 0.012;
    s.g.position.y = ys[j] - mid + (1 - d) * (2.2 + j * 0.15) + float;
    s.body.material.color.copy(s.col).lerp(s.colOn, lit[j]); if (L.ember) s.body.material.emissiveIntensity = lit[j] * L.ember;
    s.off.material.opacity = 1;
    s.on.material.opacity = lit[j];
    s.lamp.intensity = lit[j] * L.lampI;
    s.halo.material.opacity = lit[j] * 0.22;
    if (s.ring) s.ring.material.opacity = lit[j];
    // posts reach the slab above this one
    const gap = j ? gaps[j - 1] - T : 0, show = clamp((gap - 0.25) / 0.5);
    s.posts.forEach(({ line, bead }, q) => {
      line.scale.y = Math.max(0.001, gap); line.material.opacity = show * (0.25 + 0.55 * lit[j]);
      line.material.color.setHex(lit[j] > 0.5 ? L.postOn : L.post);
      const f = (time * 0.55 + q * 0.33) % 1;
      bead.position.y = T / 2 + f * gap; bead.material.opacity = show * lit[j] * Math.sin(f * Math.PI);
    });
  });
  ground.position.y = ys[5] - mid - T / 2 - 0.3;
  if (homing) { // glide back to the default view
    const d = camera.position.clone().normalize().lerp(CAM_DIR, 0.14).normalize();
    camera.position.copy(d.multiplyScalar(CAM_DIST)); if (d.angleTo(CAM_DIR) < 0.002) homing = false;
  }
  controls.update(); // drag inertia
  placeCallouts(open > 0.6);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

if (forced !== null) canvas.style.transition = 'none';
resize(); canvas.classList.add('ready'); requestAnimationFrame(frame);
