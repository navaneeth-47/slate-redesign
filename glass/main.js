/* v4 (glass/) · a store deploys, loads in a real-looking browser, and then
   callouts pin to each part of it: the address (Slate), the hero image
   (Stratus), sign-in (Authentication), the product grid (Data Store) and
   Add to cart (Functions). */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STOP = Symbol('stop');
  const hero = $('.hero'), stage = $('#stage'), rig = $('#rig');
  const dep = $('#dep'), depSrc = $('#depSrc'), log = $('#log'), depBar = $('#depBar'), depLive = $('#depLive');
  const waitT = $('#waitT'), pctEl = $('#pct'), WAIT = 'Waiting for the first deploy';
  const addr = $('#addr'), addrText = $('#addrText'), load = $('#load'), blank = $('#blank'), fav = $('#fav'), tabTitle = $('#tabTitle');
  const acct = $('#acct'), signin = $('.signin'), cartN = $('#cartN'), heroImg = $('#heroImg'), grid = $('#grid'), addMoss = $('#addMoss');
  const cos = $('#cos'), cursor = $('#cursor');
  const srcBtns = $$('.srcs button');

  const URL_ = 'aurora.onslate.com';
  const SRC = {
    agent: { secs: 38, html: '<div class="bub"><span class="tx"></span><b class="caret"></b></div>', text: 'Ship the Aurora store to Slate, with sign-in and the product catalog.', speed: 26 },
    git: { secs: 34, html: '<div class="cm"><i>A</i>feat: spring collection<code>8f3c2a1</code></div><div class="sh"><span class="ps">$</span> <span class="tx"></span><b class="caret"></b></div>', text: 'git push origin main', speed: 48 },
    cli: { secs: 29, html: '<div class="sh"><span class="ps">$</span> <span class="tx"></span><b class="caret"></b></div>', text: 'catalyst deploy slate', speed: 48, out: 'Uploaded the build, 3.2 MB' },
  };
  const ORDER = ['agent', 'git', 'cli'];
  const HERO_THUMB = 'https://images.unsplash.com/photo-1660721671073-e139688fa3cf?w=96&h=96&fit=crop&q=70&auto=format';
  const CALLOUTS = {
    slate: { c: 'var(--c-slate)', icon: 'i-slate', eye: 'Slate · hosting', title: 'Served from the edge', chip: 'Slate',
      body: '<div class="tags"><span>SSL on</span><span>Global CDN</span><span class="hot">$0.00 bandwidth</span></div>' },
    stratus: { c: 'var(--c-stratus)', icon: 'i-stratus', eye: 'Stratus · object storage', title: 'Images live in a bucket', chip: 'Stratus',
      body: `<div class="file"><img src="${HERO_THUMB}" alt=""><span><b>spring/hero.jpg</b><small>aurora-media bucket · 412 KB</small></span><em>Cached</em></div>` },
    auth: { c: 'var(--c-auth)', icon: 'i-auth', eye: 'Authentication', title: 'Maya is signed in', chip: 'Authentication',
      body: '<div class="sess"><i>M</i><span><b>Signed in with Google</b><small>No auth code in the app</small></span><em>Session on</em></div>' },
    db: { c: 'var(--c-db)', icon: 'i-db', eye: 'Data Store', title: 'Products come from a table', chip: 'Data Store',
      body: '<table class="tbl"><thead><tr><th>name</th><th>price</th><th>stock</th></tr></thead><tbody><tr><td>Halo vase</td><td>64</td><td>18</td></tr><tr><td>Moss tumbler</td><td>34</td><td>42</td></tr><tr><td>Oat bowl</td><td>42</td><td>27</td></tr></tbody></table><small class="cap">Products · 24 rows</small>' },
    fn: { c: 'var(--c-fn)', icon: 'i-fn', eye: 'Functions', title: 'Add to cart runs serverless', chip: 'Functions',
      body: '<div class="req"><code><b>POST</b> /server/cart</code><em class="ok">200</em><em>84 ms</em></div><div class="trace"><i style="--w:22%"></i><i style="--w:48%"></i><i style="--w:30%"></i></div>' },
  };

  /* ---------- helpers ---------- */
  const sleep = (ms) => new Promise((r) => setTimeout(r, still ? 0 : ms));
  function offsetIn(el, root) { let x = 0, y = 0; for (let e = el; e && e !== root; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; }
  async function type(el, text, w, base) {
    for (let i = 1; i <= text.length; i++) { el.textContent = text.slice(0, i); await w(base * 0.55 + Math.random() * base * 0.9 + (/[,.]/.test(text[i - 1]) ? 120 : 0)); }
  }
  function highlight(el, c) { el.style.setProperty('--hc', c); el.classList.add('hl'); }
  function unhighlight() { $$('.hl').forEach((e) => e.classList.remove('hl')); }

  /* a callout pinned at a point (rig coordinates), opening toward dir: br, bl, tr or tl */
  function callout(key, x, y, dir, target) {
    const d = CALLOUTS[key], co = document.createElement('div');
    co.className = 'co'; co.dataset.dir = dir; co.dataset.k = key;
    co.style.cssText = `left:${x}px;top:${y}px;--c:${d.c}`;
    co.innerHTML = `<i class="pin"></i><div class="card"><div class="head"><span class="ico"><svg><use href="#${d.icon}"/></svg></span><span class="ttl"><small>${d.eye}</small><strong>${d.title}</strong></span><span class="chip">${d.chip}</span></div><div class="full">${d.body}</div></div>`;
    cos.append(co);
    // hovering the tag or the part of the page it points at shows the whole note again
    if (target) { co.addEventListener('mouseenter', () => highlight(target, d.c)); co.addEventListener('mouseleave', () => target.classList.remove('hl')); }
    requestAnimationFrame(() => requestAnimationFrame(() => co.classList.add('show')));
    return co;
  }
  async function note(key, el, at, dir, w, hold = 2300) {
    const r = offsetIn(el, rig), p = at(r);
    highlight(el, CALLOUTS[key].c);
    const co = callout(key, Math.round(p[0]), Math.round(p[1]), dir, el);
    await w(hold);
    co.classList.add('mini'); el.classList.remove('hl');
    await w(380);
    return co;
  }

  /* the pointer glides to an element and clicks it */
  const cur = { x: 1120, y: 620 };
  function moveTo(el, w, dx = 0.5, dy = 0.5, ms = 800) {
    const r = offsetIn(el, rig), tx = r.x + r.w * dx, ty = r.y + r.h * dy, fx = cur.x, fy = cur.y, t0 = performance.now();
    cursor.classList.add('on');
    return new Promise((res) => {
      (function step(t) {
        const p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        cur.x = fx + (tx - fx) * e; cur.y = fy + (ty - fy) * e - Math.sin(Math.PI * p) * 30;
        cursor.style.setProperty('--cx', cur.x.toFixed(1) + 'px'); cursor.style.setProperty('--cy', cur.y.toFixed(1) + 'px');
        if (p < 1 && !still) requestAnimationFrame(step); else res();
      })(t0);
    }).then(() => w(80));
  }
  async function click(el, w) {
    cursor.classList.remove('click'); void cursor.offsetWidth; cursor.classList.add('click');
    el.classList.add('press'); await w(180); el.classList.remove('press');
  }

  /* ---------- one run ---------- */
  function reset(src) {
    srcBtns.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.src === src)));
    dep.classList.remove('done'); depSrc.innerHTML = ''; log.innerHTML = ''; depBar.style.width = '0';
    tabTitle.textContent = 'New Tab'; fav.classList.remove('on');
    addrText.className = 'ph'; addrText.textContent = 'Search or enter address'; addr.classList.remove('secure');
    load.style.opacity = '0'; load.style.width = '0';
    blank.classList.remove('off', 'in'); void blank.offsetWidth; blank.classList.add('in'); blank.dataset.st = '0'; waitT.textContent = WAIT; pctNow = 0;
    $$('.pt').forEach((e) => e.classList.remove('sk', 'on'));
    acct.classList.remove('in'); cartN.textContent = '2';
    cos.innerHTML = ''; unhighlight();
    cursor.classList.remove('on');
  }
  const WAITING = { 'Detected Astro 5': 'Detecting the framework…', 'Installed 186 packages': 'Installing packages…', 'Built 32 pages': 'Building 32 pages…', 'Deployed to the global CDN': 'Shipping to the edge…' };
  let stN = 0;
  let pctNow = 0;
  function countPct(to) {
    const from = pctNow, t0 = performance.now(); pctNow = to;
    if (!pctEl) return;
    (function f(t) { const p = Math.min(1, (t - t0) / 600); pctEl.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))) + '%'; if (p < 1) requestAnimationFrame(f); })(t0);
  }
  async function step(text, meta, ms, w, pct) {
    // the waiting screen in the browser follows the deploy: status text, and the wireframe fills in part by part
    if (WAITING[text]) waitT.textContent = WAITING[text]; else waitT.textContent = 'Live. Opening the site…';
    const li = document.createElement('li');
    li.innerHTML = `<i class="ic"><svg><use href="#i-check"/></svg></i><span>${text}</span><em></em>`;
    log.append(li); await w(ms);
    li.classList.add('ok'); $('em', li).textContent = meta; depBar.style.width = pct + '%';
    stN = Math.min(4, Math.round(pct / 22)); blank.dataset.st = String(stN);
    countPct(pct);
  }
  async function paint(w) {
    // the browser opens the new address and the page streams in
    addrText.className = ''; addrText.textContent = '';
    await type(addrText, URL_, w, 34); await w(240);
    load.style.opacity = '1'; load.style.width = '28%'; tabTitle.textContent = URL_;
    await w(420);
    blank.classList.add('off'); load.style.width = '62%';
    const parts = $$('.pt').sort((a, b) => a.dataset.pt - b.dataset.pt);
    for (let i = 0; i < parts.length + 2; i++) {
      if (i < parts.length) parts[i].classList.add('sk');
      if (i >= 2) { parts[i - 2].classList.remove('sk'); parts[i - 2].classList.add('on'); }
      load.style.width = Math.min(96, 62 + i * 4) + '%';
      await w(210);
    }
    load.style.width = '100%'; addr.classList.add('secure'); fav.classList.add('on');
    addrText.innerHTML = `<b>https://</b>${URL_}`; tabTitle.textContent = 'Aurora Ceramics · Hand-thrown stoneware';
    await w(380); load.style.opacity = '0';
  }
  async function story(src, w) {
    const s = SRC[src];
    reset(src); await w(500);
    // 1 · the deploy starts from the agent, a Git push, or the CLI
    depSrc.innerHTML = s.html; await w(300);
    await type($('.tx', depSrc), s.text, w, s.speed); await w(300);
    $('.caret', depSrc)?.remove();
    if (s.out) { $('.sh', depSrc).insertAdjacentHTML('beforeend', `<span class="o">✓ ${s.out}</span>`); await w(400); }
    // 2 · Slate builds and ships it
    await step('Detected Astro 5', '0.4s', 650, w, 18);
    await step('Installed 186 packages', '6.2s', 800, w, 40);
    await step('Built 32 pages', '14.8s', 1000, w, 70);
    await step('Deployed to the global CDN', '3.1s', 700, w, 90);
    await step(`Live at ${URL_}`, `${s.secs}s`, 450, w, 100);
    await w(500);
    $('#liveSecs').textContent = s.secs + 's';
    dep.classList.add('done');
    await w(700);
    // 3 · the live site loads
    await paint(w);
    await w(700);
    // 4 · what serves each part of the page
    await note('slate', addr, (r) => [r.x + 430, r.y + r.h + 4], 'br', w);
    await note('stratus', heroImg, (r) => [r.x + 30, r.y + r.h - 30], 'tr', w);
    await moveTo(signin, w, 0.5, 0.6, 900); await click(signin, w);
    acct.classList.add('in'); await w(450);
    await note('auth', acct, (r) => [r.x + r.w - 14, r.y + r.h + 8], 'bl', w);
    await note('db', grid, (r) => [r.x + 18, r.y - 12], 'tr', w);
    await moveTo(addMoss, w, 0.5, 0.55, 900); await click(addMoss, w);
    cartN.textContent = '3'; cartN.classList.remove('bump'); void cartN.offsetWidth; cartN.classList.add('bump');
    await w(250);
    cursor.classList.remove('on');
    await note('fn', addMoss, (r) => [r.x + r.w / 2, r.y - 6], 'tr', w);
    await w(5200);
  }

  let run = 0;
  async function play(src) {
    const id = ++run;
    const w = async (ms) => { await sleep(ms); if (id !== run) throw STOP; };
    try { await story(src, w); } catch (e) { if (e !== STOP) console.error(e); return; }
    if (id === run && !still) play(ORDER[(ORDER.indexOf(src) + 1) % ORDER.length]);
  }

  /* ---------- interactions ---------- */
  srcBtns.forEach((b) => b.addEventListener('click', () => play(b.dataset.src)));
  depLive.addEventListener('click', () => {
    navigator.clipboard?.writeText('https://' + URL_).catch(() => {});
    depLive.classList.add('copied'); setTimeout(() => depLive.classList.remove('copied'), 900);
  });
  // hovering a part of the page opens its tag
  [[addr, 'slate'], [heroImg, 'stratus'], [acct, 'auth'], [grid, 'db'], [addMoss, 'fn']].forEach(([el, k]) => {
    el.addEventListener('mouseenter', () => $(`.co[data-k="${k}"]`, cos)?.classList.add('peek'));
    el.addEventListener('mouseleave', () => $(`.co[data-k="${k}"]`, cos)?.classList.remove('peek'));
  });


  /* ---------- waiting screen: a dotted globe; the build flies from Slate to the edge regions ---------- */
  (() => {
    const g = $('#gdots'), ga = $('#garcs'); if (!g) return;
    const R = 170, C = 190, ns = 'http://www.w3.org/2000/svg', mk = (cls, parent) => { const e = document.createElementNS(ns, cls === 'arc' ? 'path' : 'circle'); e.setAttribute('class', cls); parent.append(e); return e; };
    const pts = []; for (let la = -75; la <= 75; la += 9) { const n = Math.round(40 * Math.cos(la * Math.PI / 180)); for (let k = 0; k < n; k++) pts.push([la, (k / n) * 360]); }
    const dots = pts.map(() => mk('d', g));
    // home is where Slate builds; it stays on the near side while the globe sways
    const home = [18, 0], edges = [[52, -38], [-20, -52], [40, 46], [-30, 40], [12, -70], [-4, 62]];
    const proj = (la, lo, rot) => { const a = la * Math.PI / 180, b = (lo + rot) * Math.PI / 180; return [C + R * Math.cos(a) * Math.sin(b), C - R * Math.sin(a), Math.cos(a) * Math.cos(b)]; };
    const arcs = edges.map(() => mk('arc', ga)), nodes = edges.map(() => mk('node', ga)), pings = edges.map(() => mk('ping', ga));
    const halo = mk('halo', ga), hm = mk('home', ga); hm.setAttribute('r', 6.5);
    nodes.forEach((n) => n.setAttribute('r', 4.5));
    function frame(t) {
      requestAnimationFrame(frame);
      if (blank.classList.contains('off') || still) return;
      const rot = Math.sin(t / 5200) * 28;
      pts.forEach(([la, lo], i) => { const [x, y, z] = proj(la, lo, rot), d = dots[i]; if (z < 0.02) { d.setAttribute('r', 0); return; } d.setAttribute('cx', x.toFixed(1)); d.setAttribute('cy', y.toFixed(1)); d.setAttribute('r', (0.8 + z * 1.4).toFixed(2)); d.setAttribute('opacity', (0.2 + z * 0.8).toFixed(2)); });
      const [hx, hy] = proj(home[0], home[1], rot);
      hm.setAttribute('cx', hx); hm.setAttribute('cy', hy);
      const hp = (t / 1600) % 1; halo.setAttribute('cx', hx); halo.setAttribute('cy', hy); halo.setAttribute('r', 7 + hp * 14); halo.setAttribute('stroke-opacity', (0.4 * (1 - hp)).toFixed(2));
      edges.forEach(([la, lo], i) => {
        const [x, y, z] = proj(la, lo, rot), ph = ((t / 1000 + i * 0.43) % 2.6) / 2.6;
        const mx = (hx + x) / 2, my = (hy + y) / 2, d = Math.hypot(x - hx, y - hy);
        const nx = (mx - C) / R, ny = (my - C) / R, lift = 26 + d * 0.28;
        arcs[i].setAttribute('d', `M${hx},${hy} Q${mx + nx * lift},${my + ny * lift - lift * 0.6} ${x},${y}`);
        const L = arcs[i].getTotalLength(); arcs[i].style.strokeDasharray = `${L * 0.4} ${L * 2}`; arcs[i].style.strokeDashoffset = (L * 0.4 - Math.min(1, ph / 0.75) * L * 1.4).toFixed(1);
        arcs[i].setAttribute('opacity', z > 0 ? 1 : 0);
        nodes[i].setAttribute('cx', x); nodes[i].setAttribute('cy', y); nodes[i].setAttribute('opacity', z > 0 ? 1 : 0);
        const pp = Math.max(0, (ph - 0.72) / 0.28);
        nodes[i].classList.toggle('on', pp > 0);
        pings[i].setAttribute('cx', x); pings[i].setAttribute('cy', y); pings[i].setAttribute('r', (5 + pp * 18).toFixed(1)); pings[i].setAttribute('opacity', z > 0 && pp > 0 ? (1 - pp).toFixed(2) : 0);
      });
    }
    requestAnimationFrame(frame);
  })();

  /* the skeleton: blocks rise in top to bottom; the shimmer is offset per block so it reads as one sweep */
  (() => {
    const skel = $('#skel'); if (!skel) return;
    requestAnimationFrame(() => $$('.b', skel).forEach((b) => {
      const r = offsetIn(b, skel);
      b.style.setProperty('--dl', (r.y / 900 + r.x / 4000).toFixed(3) + 's');
      b.style.setProperty('--off', (-r.x) + 'px');
    }));
  })();

  /* ---------- testing: switch the waiting screen between every loader we made ---------- */
  (() => {
    const LOADERS = [
      ['Plain spinner', 'loader-history.html?v=a'], ['Blueprint wireframe (live)', null], ['Deploy rings', 'loader-history.html?v=c'],
      ['Edge globe', 'waiting-variants.html?v=1'], ['Layer stack', 'waiting-variants.html?v=2'], ['Pixel mosaic', 'waiting-variants.html?v=3'],
      ['Code to page', 'waiting-variants.html?v=4'], ['Address radar', 'waiting-variants.html?v=5'], ['Skeleton', 'loader-history.html?v=e'],
    ];
    let cur = 1;
    try { const v = +localStorage.getItem('slate-v4-loader'); if (localStorage.getItem('slate-v4-loader') !== null && v >= 0 && v < LOADERS.length) cur = v; } catch (e) { /* storage blocked */ }
    const bar = document.createElement('div');
    bar.className = 'ld-pick'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Loader (testing)');
    bar.innerHTML = '<span>loader</span>' + LOADERS.map(([n], i) => `<button type="button" title="${i + 1} · ${n}" aria-label="${n}">${i + 1}</button>`).join('');
    document.body.append(bar);
    function set(i) {
      cur = i;
      $$('button', bar).forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', String(k === i)); });
      blank.querySelector('iframe')?.remove();
      const src = LOADERS[i][1];
      blank.classList.toggle('ext', !!src);
      if (src) { const f = document.createElement('iframe'); f.src = src + '&bare'; f.title = LOADERS[i][0]; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; blank.append(f); }
      try { localStorage.setItem('slate-v4-loader', String(i)); } catch (e) { /* storage blocked */ }
    }
    bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) set($$('button', bar).indexOf(b)); });
    set(cur);
  })();

  /* ---------- fit, intro and tilt ---------- */
  function fit() { stage.style.setProperty('--s', Math.min(1.15, (stage.clientWidth - 16) / 1280).toFixed(4)); }
  addEventListener('resize', fit); fit();
  const tgt = { x: 0, y: 0 }, cv = { x: 0, y: 0 }; let live = false, vis = true;
  stage.addEventListener('pointermove', (e) => { const r = stage.getBoundingClientRect(); tgt.x = ((e.clientX - r.left) / r.width) * 2 - 1; tgt.y = ((e.clientY - r.top) / r.height) * 2 - 1; });
  stage.addEventListener('pointerleave', () => { tgt.x = 0; tgt.y = 0; });
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; }).observe(stage);
  function loop(t) {
    requestAnimationFrame(loop);
    if (!live || !vis || still) return;
    cv.x += (tgt.x - cv.x) * 0.06; cv.y += (tgt.y - cv.y) * 0.06;
    rig.style.setProperty('--ry', (cv.x * 3 + Math.sin(t / 3000) * 0.5).toFixed(3));
    rig.style.setProperty('--rx', (5 - cv.y * 2.4 + Math.cos(t / 3600) * 0.35).toFixed(3));
  }
  requestAnimationFrame(() => {
    hero.classList.add('in');
    rig.style.setProperty('--ty', '0px'); rig.style.setProperty('--rx', '5');
    setTimeout(() => { rig.style.transition = 'none'; live = true; }, still ? 0 : 1700);
  });
  requestAnimationFrame(loop);

  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(() => play('agent'), still ? 0 : 900));
  window.__v4g = { play };
})();
