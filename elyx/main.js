const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - Math.pow(1 - t, 4);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
document.documentElement.classList.add('js');

function tween(ms, fn) {
  if (still) return fn(1);
  const t0 = performance.now();
  (function f(t) { const p = clamp((t - t0) / ms); fn(p); if (p < 1) requestAnimationFrame(f); })(t0);
}
function onSeen(el, fn, threshold = 0.35) {
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); fn(el); } }, { threshold });
  io.observe(el);
}
$$('.lines, .hero, #race, table').forEach((el) => onSeen(el, () => el.classList.add('in'), el.matches('.hero') ? 0 : 0.3));

/* ---------- Hero: prompt, build, deploy, live, wipe the slate, repeat ---------- */
const scenes = [
  { prompt: 'Build a storefront for Zylker Lighting and put it live on Slate.', cmd: 'catalyst deploy slate -m "store v1"', url: 'zylker.onslate.com',
    steps: ['Reading the Catalyst skills', 'Laying out the storefront', 'Adding products to Data Store', 'Deploying to Slate'] },
  { prompt: 'Now a dealer portal, so partners can check orders and stock.', cmd: 'catalyst deploy slate -m "portal v1"', url: 'zylker-dealers.onslate.com',
    steps: ['Reading the Catalyst skills', 'Setting up dealer sign-in', 'Querying orders from Data Store', 'Deploying to Slate'] },
];
const el = { prompt: $('#prompt'), steps: $('#steps'), cmd: $('#cmd'), url: $('#url'), browser: $('#browser') };
$$('.scene').forEach((s) => $$('.b', s).forEach((b, i) => b.style.setProperty('--i', i)));
let heroOn = true;
new IntersectionObserver(([e]) => { heroOn = e.isIntersecting; }).observe($('#stage'));
const beat = async (ms) => { await wait(ms); while (!heroOn || document.hidden) await wait(250); };
async function type(node, text, ms) { node.textContent = ''; for (const c of text) { node.textContent += c; await beat(ms); } }

async function play(i) {
  const s = scenes[i], view = $(`[data-scene="${i}"]`), blocks = $$('.b', view);
  el.steps.innerHTML = ''; el.cmd.textContent = ''; el.url.textContent = 'untitled';
  await type(el.prompt, s.prompt, 26); await beat(350);
  let n = 0;
  for (let k = 0; k < s.steps.length; k++) {
    const li = document.createElement('li'); li.textContent = s.steps[k]; el.steps.append(li);
    if (k === 3) { await type(el.cmd, s.cmd, 20); await beat(450); }
    else { await beat(420); for (let j = 0; j < 2; j++) { blocks[n++].classList.add('put'); await beat(330); } }
    li.classList.add('ok');
  }
  el.url.textContent = s.url; el.browser.classList.add('on');
  await beat(4600);
  el.browser.classList.remove('on'); view.classList.add('wipe');
  await beat(850); blocks.forEach((b) => b.classList.remove('put')); view.classList.remove('wipe');
}
function finished(i) {
  const s = scenes[i];
  el.prompt.textContent = s.prompt; el.cmd.textContent = s.cmd; el.url.textContent = s.url;
  el.steps.innerHTML = s.steps.map((t) => `<li class="ok">${t}</li>`).join('');
  $$(`[data-scene="${i}"] .b`).forEach((b) => b.classList.add('put')); el.browser.classList.add('on');
}
if (still) finished(0); else (async () => { await wait(700); for (let i = 0; ; i = 1 - i) await play(i); })();

/* ---------- Framework and agent ---------- */
const fw = [['nextdotjs', 'Next.js'], ['react', 'React'], ['vuedotjs', 'Vue'], ['angular', 'Angular'], ['nuxt', 'Nuxt'], ['svelte', 'Svelte'], ['astro', 'Astro']];
const ag = [['claude', 'Claude'], ['cursor', 'Cursor'], ['openai', 'OpenAI'], ['googlegemini', 'Gemini'], ['githubcopilot', 'Copilot']];
function slot(host, box, items) {
  host.innerHTML = `<div>${items.map((x) => `<b>${x[1]}</b>`).join('')}</div>`;
  box.innerHTML = '<i class="thumb"></i>' + items.map((x, i) => `<button type="button" aria-label="${x[1]}" title="${x[1]}" data-i="${i}"><svg aria-hidden="true"><use href="#i-${x[0]}"/></svg></button>`).join('');
  const words = $$('b', host), btns = $$('button', box), thumb = $('.thumb', box);
  let at = 0;
  const set = (i) => {
    at = i;
    host.firstChild.style.transform = `translateY(${-100 * i / items.length}%)`;
    const r = document.createRange(); r.selectNodeContents(words[i]); host.style.width = r.getBoundingClientRect().width + 2 + 'px';
    btns.forEach((b, j) => b.setAttribute('aria-pressed', j === i));
    thumb.style.transform = `translateX(${btns[i].offsetLeft}px)`;
  };
  return { set, next: () => set((at + 1) % items.length), again: () => set(at) };
}
const A = slot($('#slotA'), $('#fw'), fw), B = slot($('#slotB'), $('#ag'), ag);
document.fonts.ready.then(() => { A.set(0); B.set(0); });
let comboOn = false, held = 0, turn = 0;
new IntersectionObserver(([e]) => { comboOn = e.isIntersecting; }, { threshold: 0.4 }).observe($('#combo'));
if (!still) setInterval(() => { if (comboOn && Date.now() > held) (turn++ % 2 ? B : A).next(); }, 1300);
[['#fw', A], ['#ag', B]].forEach(([q, s]) => $(q).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { held = Date.now() + 8000; s.set(+b.dataset.i); } }));

/* ---------- Isometric stack ---------- */
const K = window.SlateStack;
const info = [
  ['Slate', 'Your frontend. Static, server-rendered, or both, built from your repo and served over a CDN.'],
  ['Authentication', 'Sign-up, sign-in, and user management for the people using your app.'],
  ['Functions', 'Serverless code for APIs and logic. The first 25,000 GB-seconds each month are free.'],
  ['Data Store', 'A relational database, with NoSQL and Cache beside it when tables are the wrong shape.'],
  ['Stratus', 'Object storage for uploads, images, and documents. The first 5 GB are free.'],
  ['Zia and QuickML', 'Text analytics, OCR, predictions, and hosted language models, called from the same project.'],
];
$('#layers').innerHTML = info.map(([t, d], i) => `<li><button type="button" data-i="${i}">${t}</button><p><span>${d}</span></p></li>`).join('');
function mount(svg) {
  svg.innerHTML = [...K.order.keys()].reverse().map((i) => K.slab(K.order[i], i, K.live, 0)).join('');
  const g = K.order.map((id) => $(`[data-id="${id}"]`, svg));
  return (gaps, active) => {
    let y = 0; const total = gaps.reduce((a, b) => a + b, 0), top = (800 - total - K.S - K.T) / 2;
    g.forEach((s, i) => {
      if (i) y += gaps[i - 1];
      s.setAttribute('transform', `translate(0 ${(top + y).toFixed(2)})`);
      s.classList.toggle('on', i === active);
      if (i) $$('line', s).forEach((l) => l.setAttribute('y2', +l.getAttribute('y1') - Math.max(0, gaps[i - 1] - K.T)));
    });
  };
}
const drawA = mount($('#iso')), drawB = mount($('#iso2'));
const lis = $$('#layers li'), stack = $('#stack');
let shown = null, lift = Array(6).fill(0);
$('#layers').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const span = stack.offsetHeight - innerHeight;
  scrollTo({ top: stack.offsetTop + span * (0.14 + 0.86 * (+b.dataset.i + 0.5) / 6) });
});

/* ---------- Scroll ---------- */
const nav = $('#nav'), stage = $('#stage'), ship = $('#ship'), end = $('#end');
const hits = $$('[data-at]', ship).map((n) => [n, +n.dataset.at]);
const setD = (q, v) => $(q, ship).style.setProperty('--d', clamp(v));
let last = 0;
function frame() {
  const y = scrollY, vh = innerHeight;
  nav.classList.toggle('solid', y > 30);
  if (Math.abs(y - last) > 6) { nav.classList.toggle('up', y > last && y > 500); last = y; }
  stage.style.setProperty('--tilt', still || innerWidth < 960 ? 0 : 1 - ease(clamp(y / 420)));

  const r = stack.getBoundingClientRect();
  if (r.top < vh && r.bottom > 0) {
    const p = clamp(-r.top / (r.height - vh)), open = ease(clamp(p / 0.14));
    const i = clamp(Math.floor((p - 0.14) / 0.86 * 6), 0, 5);
    if (i !== shown) { shown = i; lis.forEach((l, j) => l.classList.toggle('on', j === i)); }
    lift = lift.map((v, j) => v + ((j === i ? 1 : 0) - v) * (still ? 1 : 0.14));
    drawA([0, 1, 2, 3, 4].map((g) => 26 + open * (22 + 172 * lift[g + 1])), i);
  }
  const s = ship.getBoundingClientRect();
  if (s.top < vh && s.bottom > 0) {
    const p = still ? 1 : clamp((vh * 0.72 - s.top) / (s.height * 0.86));
    setD('.main', 0.18 + p * 0.9); setD('.branch', (p - 0.04) / 0.62); setD('.back', (p - 0.84) / 0.14);
    $('.tip', ship).classList.toggle('hit', p > 0.97);
    hits.forEach(([n, at]) => n.classList.toggle('hit', p >= at));
  }
  const e = end.getBoundingClientRect();
  if (e.top < vh && e.bottom > 0) {
    const p = still ? 1 : ease(clamp((vh - e.top) / (vh * 1.05)) ** 1.6);
    drawB(Array(5).fill(120 - 94 * p), p > 0.9 ? 0 : -1);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------- Agent benchmark ---------- */
$$('.lane').forEach((l) => { l.style.setProperty('--a', l.dataset.a + '%'); l.style.setProperty('--b', l.dataset.b + '%'); });
onSeen($('#race'), async (race) => {
  if (!still) await wait(1100);
  race.classList.add('go');
  $$('.lane').forEach((l, i) => setTimeout(() => tween(1500, (p) => { const e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; $('b', l).textContent = Math.round(+l.dataset.a + (l.dataset.b - l.dataset.a) * e) + '%'; }), still ? 0 : i * 120));
}, 0.5);
$('#copy').addEventListener('click', async (e) => {
  const t = $('span', e.currentTarget);
  try { await navigator.clipboard.writeText($('code', e.currentTarget).textContent); t.textContent = 'Copied'; } catch { t.textContent = 'Press ⌘C'; getSelection().selectAllChildren($('#copy code')); }
  setTimeout(() => { t.textContent = 'Copy'; }, 1800);
});

/* ---------- Bandwidth ---------- */
const traffic = $('#traffic'), cv = $('#flow'), cx = cv.getContext('2d');
let load = 0.04;
function setTraffic() {
  const t = traffic.value / 1000, gb = 5 * Math.pow(4000, t); // 5 GB to 20 TB
  load = 0.04 + t * 0.96;
  traffic.style.setProperty('--p', t * 100 + '%');
  const label = gb < 1000 ? `${Math.round(gb)} GB` : `${(gb / 1000).toFixed(1)} TB`;
  $('#tOut').textContent = label; traffic.setAttribute('aria-valuetext', label);
  $('#them').textContent = '$' + Math.round((gb - 5) * 0.15).toLocaleString('en-US');
}
let touched = false;
traffic.addEventListener('input', () => { touched = true; setTraffic(); });
setTraffic();
onSeen($('.meter'), () => tween(2600, (p) => { if (!touched) { traffic.value = 820 * (p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2); setTraffic(); } }), 0.6);
const dashes = Array.from({ length: 420 }, (_, i) => ({ x: Math.random(), y: Math.random(), v: 0.5 + Math.random(), w: 18 + Math.random() * 60, at: i / 420, red: i % 9 === 0 }));
let W = 0, H = 0, bandOn = false;
const h2 = $('#band h2');
const lane = () => { const b = cv.getBoundingClientRect(), t = h2.getBoundingClientRect(), a = (t.top - b.top - 14) / H, z = (t.bottom - b.top + 10) / H; const y = Math.random() * (1 - (z - a)); return y < a ? y : y + z - a; };
function size() { const d = Math.min(2, devicePixelRatio), r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); dashes.forEach((d) => { d.y = lane(); }); if (still) paint(0); }
function paint(dt) {
  cx.clearRect(0, 0, W, H);
  for (const d of dashes) {
    if (d.at > load) continue;
    d.x += d.v * dt * (0.05 + load * 0.4) * (1200 / W); if (d.x > 1.1) { d.x = -0.1; d.y = lane(); }
    cx.fillStyle = d.red ? 'rgba(228,37,39,.55)' : 'rgba(34,109,180,.2)';
    cx.beginPath(); cx.roundRect(d.x * W, Math.round(d.y * H / 14) * 14, d.w * (0.5 + load), 5, 2.5); cx.fill();
  }
}
addEventListener('resize', () => { size(); A.again(); B.again(); }); size();
new IntersectionObserver(([e]) => { bandOn = e.isIntersecting; }).observe(cv);
let tp = 0;
if (!still) (function loop(t) { if (bandOn) paint(Math.min(0.05, (t - tp) / 1000)); tp = t; requestAnimationFrame(loop); })(0);

/* ---------- Compare ---------- */
$$('table tr').forEach((tr, i) => tr.style.setProperty('--r', i));

/* ---------- Pricing. Rates from catalyst.zoho.com/slate, read 22 Dec 2026 in INR. USD is INR / 60, the ratio of the
   site's own paired prices ($5 and ₹300, $250 and ₹15,000). Confirm the USD unit rates before launch. ---------- */
const items = [
  ['Build and deploy', 'GB-minutes', 12, 0.6, 600], ['CDN storage', 'MB', 500, 0.006, 20000], ['Functions', 'GB-seconds', 25000, 0.0096, 500000],
  ['CDN and origin requests', 'requests', 300000, 0.00024, 10000000], ['ISR reads', 'reads', 100000, 0.000018, 10000000], ['ISR writes', 'writes', 50000, 0.00018, 2000000],
];
const presets = [[8, 200, 8000, 120000, 40000, 5000], [60, 1200, 90000, 1200000, 600000, 90000], [200, 4000, 400000, 8000000, 5000000, 600000]];
const nice = (n) => { const m = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1)); return Math.round(n / m) * m; };
let cur = 'usd', use = [...presets[0]];
const div = () => (cur === 'usd' ? 60 : 1), sym = () => (cur === 'usd' ? '$' : '₹');
const money = (n) => sym() + n.toLocaleString(cur === 'usd' ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
$('#sliders').innerHTML = items.map(([n, u, f], i) => `<div class="sl"><label for="s${i}">${n}<output id="o${i}"></output></label><input type="range" id="s${i}" min="0" max="1000"><small><span>${f.toLocaleString('en-US')} ${u} free</span><span id="r${i}"></span></small></div>`).join('');
$('#bill').innerHTML = '<div><dt>Usage past the free tier</dt><dd id="bUse"></dd></div><div><dt>Bandwidth</dt><dd id="bBw"></dd></div><div><dt>Team seats</dt><dd id="bSeat"></dd></div><div><dt>Minimum for the project</dt><dd id="bMin"></dd></div>';
const total = $('#total');
function odo(text) {
  const cs = [...text];
  while (total.children.length > cs.length) total.lastChild.remove();
  cs.forEach((c, i) => {
    let d = total.children[i];
    if (!d) { d = document.createElement('span'); total.append(d); }
    if (/\d/.test(c)) {
      if (d.className !== 'dig') { d.className = 'dig'; d.innerHTML = `<div>${[...'0123456789'].map((n) => `<b>${n}</b>`).join('')}</div>`; d.offsetHeight; }
      d.firstChild.style.transform = `translateY(-${c * 10}%)`;
    } else { d.className = ''; d.textContent = c; }
  });
  total.style.fontSize = cs.length > 7 ? '58px' : ''; total.setAttribute('aria-label', text);
}
function bill() {
  let sum = 0;
  items.forEach(([, u, free, rate, max], i) => {
    const s = $('#s' + i), t = Math.cbrt(use[i] / max);
    if (document.activeElement !== s || s.dataset.auto) s.value = t * 1000;
    s.style.setProperty('--p', clamp(t) * 100 + '%');
    const txt = `${Math.round(use[i]).toLocaleString('en-US')} ${u}`; $('#o' + i).textContent = txt; s.setAttribute('aria-valuetext', txt);
    const rr = rate / div(); $('#r' + i).textContent = `${sym()}${rr.toFixed(8).replace(/0+$/, '').replace(/\.$/, '')} each after`;
    sum += Math.max(0, use[i] - free) * rate / div();
  });
  const min = 300 / div(), inv = sum > 0 ? Math.max(sum, min) : 0;
  odo(money(inv));
  $('#bUse').textContent = money(sum); $('#bBw').textContent = money(0); $('#bSeat').textContent = money(0); $('#bMin').textContent = sum > 0 && sum < min ? money(min) : 'Not applied';
  $('#minNote').textContent = `Past the free tier, a project is billed at least ${sym()}${min} a month. Taxes are extra.`;
}
const press = (box, b) => $$('button', box).forEach((x) => x.setAttribute('aria-pressed', x === b));
$('#sliders').addEventListener('input', (e) => { const i = +e.target.id.slice(1); use[i] = nice(items[i][4] * (e.target.value / 1000) ** 3); press($('.presets'), null); bill(); });
$('.presets').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; press($('.presets'), b); const from = [...use], to = presets[b.dataset.p]; tween(900, (p) => { use = from.map((f, i) => p === 1 ? to[i] : f + (to[i] - f) * ease(p)); bill(); }); });
$('.cur').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { cur = b.dataset.c; press($('.cur'), b); bill(); } });
bill();

/* ---------- Voices ---------- */
const people = [
  ['Raymond Hewitt', 'CEO, Mobile XL', 'Being able to prompt an AI agent directly from our IDE and have it write deployment-ready code, provision infrastructure, and manage services through MCP has changed how fast and how accurately our developers can ship.'],
  ['Mostafa Wanas', 'Founder and Managing Director, Wanas Apps', 'With MCP, our agents work alongside Catalyst directly instead of us translating for them. For a team our size, that’s the difference between shipping a feature this week and shipping it next quarter.'],
  ['Asheesh Agarwal', 'Head of Digital Transformation, Eternia by Hindalco', 'A single developer was able to take the solution from concept to a fully deployed, production-ready application within a short span of time.'],
  ['Shashi Bellamkonda', 'Principal Research Director, InfoTech Research Group', 'Catalyst brings compute and logic into one governed familiar environment, giving AI agents the context they need without compromising enterprise control.'],
];
$('#people').innerHTML = people.map(([n, r], i) => `<button type="button" data-i="${i}"><b>${n}</b>${r}</button>`).join('');
const quote = $('#quote');
function say(i) {
  quote.classList.remove('lit');
  quote.innerHTML = ('“' + people[i][2] + '”').split(' ').map((w, n) => `<span style="--n:${n}">${w}</span>`).join(' ');
  press($('#people'), $$('#people button')[i]); quote.offsetHeight; quote.classList.add('lit');
}
$('#people').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) say(+b.dataset.i); });
say(0); quote.classList.remove('lit'); onSeen($('blockquote'), () => quote.classList.add('lit'), 0.5);
