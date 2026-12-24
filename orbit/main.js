/* v5 (orbit/) · each run, one source (left) and one framework (right) connect
   to the Slate console with a fine line and a streak of light. The console
   glows as each connection lands, plays that source's own step (a prompt, CLI
   commands, a Git push, a Lovable export, a Bolt download), shows the detected
   framework's logo, builds, deploys and attaches the backend. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hero = $('#hero'), rings = $('#rings'), links = $('#links'), chipsEl = $('#chips'), con = $('#console'), pulse = $('#pulse');
  const cIn = $('#cIn'), srcIc = $('#srcIc'), srcName = $('#srcName'), srcMeta = $('#srcMeta'), srcBody = $('#srcBody');
  const pipe = $('#pipe'), fwLogo = $('#fwLogo'), fwName = $('#fwName'), buildT = $('#buildT'), edgeT = $('#edgeT'), pbar = $('#pbar');
  const out = $('#out'), outUrl = $('#outUrl'), outMeta = $('#outMeta'), att = $$('#att b');
  const chips = Object.fromEntries($$('.chip').map((el) => [el.dataset.k, el]));
  const ps = (k) => $(`.ps[data-k="${k}"]`, pipe);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const NS = 'http://www.w3.org/2000/svg', LOGO = (n) => `../elyx/resources/assets/logos/${n}.svg`;

  /* what each source looks like inside the console */
  const SOURCES = {
    git: { ic: 'i-gh', name: 'GitHub · aurora-labs/storefront', meta: 'webhook', async play(w) {
      for (const l of ['<span class="url">github.com/aurora-labs/storefront</span>', '<span class="dim">branch</span> main  <span class="dim">commit</span> 8f3c2a1', '<span class="acc">feat: spring collection</span> <span class="dim">· asha</span>', '<span class="ok">✓ Push received · build queued</span>']) { line(l); await w(430); }
    } },
    cli: { ic: 'i-term', name: 'Terminal · ~/aurora-store', meta: 'zsh', async play(w) {
      await typeLine('catalyst slate:create --name aurora-store', w); line('<span class="ok">✓ Slate app created</span>'); await w(380);
      await typeLine('catalyst deploy slate aurora-store', w); line('<span class="dim">↑ Uploading build · 3.1 MB</span>'); await w(420);
    } },
    agent: { ic: 'i-spark', name: 'Coding agent', meta: 'Claude Code', async play(w) {
      srcBody.innerHTML = '<div class="prompt"><span class="tx"></span><b class="caret"></b></div>';
      const tx = $('.tx', srcBody), t = 'Build the Aurora storefront and ship it to Slate.';
      for (let i = 1; i <= t.length; i++) { tx.textContent = t.slice(0, i); await w(18 + Math.random() * 34); }
      await w(300); $('.caret', srcBody)?.remove();
      line('<span class="acc">✦</span> Reading the Catalyst skills…'); await w(450);
      line('<span class="ok">✓ Running catalyst deploy slate</span>'); await w(350);
    } },
    lovable: { ic: 'i-heart', cls: 'lov', name: 'Lovable · aurora', meta: 'export', async play(w) {
      for (const l of ['<span class="url">lovable.dev/projects/aurora</span>', '<span class="dim">Export to GitHub →</span> aurora-labs/aurora', '<span class="ok">✓ 46 files pushed</span>', '<span class="ok">✓ Slate picked up the repo</span>']) { line(l); await w(430); }
    } },
    bolt: { ic: 'i-bolt', cls: 'blt', name: 'Bolt.new · aurora-store', meta: 'download', async play(w) {
      for (const l of ['<span class="url">bolt.new/~/aurora-store</span>', '<span class="dim">Download project →</span> aurora-store.zip · 3.1 MB', '<span class="ok">✓ Uploaded to Slate</span>']) { line(l); await w(480); }
    } },
  };
  const FRAMEWORKS = { next: ['nextdotjs', 'Next.js 15'], astro: ['astro', 'Astro 5'], react: ['react', 'React + Vite'], vue: ['nuxt', 'Nuxt 3'], svelte: ['svelte', 'SvelteKit'] };
  const RUNS = [
    { src: 'git', fw: 'next', pages: 24, secs: 38 }, { src: 'agent', fw: 'astro', pages: 32, secs: 31 }, { src: 'cli', fw: 'react', pages: 12, secs: 22 },
    { src: 'lovable', fw: 'vue', pages: 18, secs: 34 }, { src: 'bolt', fw: 'svelte', pages: 16, secs: 27 },
  ];
  const LEFT = [[0.13, 236], [0.075, 368], [0.165, 500], [0.07, 632], [0.145, 764]];

  function line(html) {
    const p = document.createElement('div'); p.innerHTML = html; srcBody.append(p);
    // keep the agent's prompt pinned; drop the oldest log line instead
    const max = $('.prompt', srcBody) ? 4 : 5;
    while (srcBody.children.length > max) [...srcBody.children].find((c) => !c.classList.contains('prompt')).remove();
    return p;
  }
  async function typeLine(cmd, w) {
    const p = line('<span class="ps1">$</span> <span class="tx"></span><b class="caret"></b>'), tx = $('.tx', p);
    for (let i = 1; i <= cmd.length; i++) { tx.textContent = cmd.slice(0, i); await w(16 + Math.random() * 30); }
    await w(220); $('.caret', p)?.remove();
  }

  /* ---------- layout ---------- */
  let W = 0, H = 0, CX = 0, CY = 0;
  function layout() {
    W = hero.clientWidth; H = hero.clientHeight;
    CX = con.offsetLeft + con.offsetWidth / 2; CY = con.offsetTop + con.offsetHeight / 2;
    rings.setAttribute('viewBox', `0 0 ${W} ${H}`); links.setAttribute('viewBox', `0 0 ${W} ${H}`);
    rings.innerHTML = [340, 500, 680].map((r) => `<circle cx="${CX}" cy="${CY}" r="${r}"/>`).join('');
    $$('path', links).forEach((p) => p.remove());
    const put = (el, x, y) => { el.dataset.x = x; el.dataset.y = y; el.style.transform = `translate(${(x - el.offsetWidth / 2).toFixed(1)}px,${(y - el.offsetHeight / 2).toFixed(1)}px)`; };
    $$('.chip[data-side="l"]').forEach((el, i) => put(el, Math.max(LEFT[i][0] * W, el.offsetWidth / 2 + 32), LEFT[i][1]));
    $$('.chip[data-side="r"]').forEach((el, i) => put(el, Math.min((1 - LEFT[i][0]) * W, W - el.offsetWidth / 2 - 32), LEFT[i][1]));
    pulse.style.left = CX + 'px'; pulse.style.top = CY + 'px';
  }

  /* ---------- a fine line from a chip to the console, with light running along it ---------- */
  function path(cls, d) { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', cls); p.setAttribute('d', d); links.append(p); return p; }
  function connect(chip, y2) {
    const left = chip.dataset.side === 'l';
    const x1 = +chip.dataset.x + (left ? chip.offsetWidth / 2 : -chip.offsetWidth / 2), y1 = +chip.dataset.y;
    const x2 = left ? con.offsetLeft : con.offsetLeft + con.offsetWidth;
    const dx = (x2 - x1) * 0.55, d = `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
    const cn = path('cn', d), len = cn.getTotalLength();
    cn.style.strokeDasharray = len; cn.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 650, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
    setTimeout(() => cn.classList.add('on'), 300);
    const seg = Math.min(90, len * 0.3);
    const streak = (delay) => Promise.all(['pk glow', 'pk'].map((c) => {
      const p = path(c, d); p.style.strokeDasharray = `${seg} ${len + seg}`; p.style.strokeDashoffset = seg;
      return p.animate([{ strokeDashoffset: seg }, { strokeDashoffset: -len }], { duration: 900, delay, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' }).finished.then(() => p.remove());
    }));
    streak(760);
    return streak(380).then(() => cn); // resolves as the first streak reaches the console
  }
  function glow() { con.classList.remove('pop'); void con.offsetWidth; con.classList.add('pop'); }
  function setPs(k, state) { ps(k).classList.remove('run', 'ok'); if (state) ps(k).classList.add(state); }

  function reset() {
    $$('.chip').forEach((c) => c.classList.remove('act', 'done')); chipsEl.classList.remove('dim');
    $$('path', links).forEach((p) => p.remove());
    srcIc.className = 'src-ic'; srcIc.innerHTML = '<svg><use href="#i-slate"/></svg>'; srcName.textContent = 'Waiting for a source'; srcMeta.textContent = 'idle';
    srcBody.innerHTML = '<p class="idle">Connect a repo, run the CLI, or ask your agent.</p>';
    ['src', 'fw', 'build', 'edge'].forEach((k) => setPs(k));
    ps('fw').classList.remove('has'); fwName.textContent = 'Framework'; buildT.textContent = 'Build'; edgeT.textContent = 'Deploy';
    pbar.style.width = '0';
    out.classList.remove('on'); outUrl.textContent = 'aurora.onslate.com'; outMeta.textContent = 'Not deployed';
    att.forEach((b) => b.classList.remove('on')); pulse.classList.remove('go');
  }

  let n = 0, runId = 0;
  async function run() {
    const R = RUNS[n++ % RUNS.length], S = SOURCES[R.src], F = FRAMEWORKS[R.fw], id = ++runId;
    const w = async (ms) => { await sleep(ms); if (id !== runId) throw 0; };
    reset(); await w(900);
    chipsEl.classList.add('dim');
    // 1 · the source connects, then plays its own step inside the console
    const sc = chips[R.src]; sc.classList.add('act');
    srcIc.className = 'src-ic' + (S.cls ? ' ' + S.cls : ''); srcIc.innerHTML = `<svg><use href="#${S.ic}"/></svg>`;
    srcName.textContent = S.name; srcMeta.textContent = 'connecting…'; srcBody.innerHTML = ''; setPs('src', 'run');
    const c1 = await connect(sc, con.offsetTop + cIn.offsetTop + cIn.offsetHeight / 2);
    glow(); srcMeta.textContent = S.meta;
    await S.play(w);
    setPs('src', 'ok'); sc.classList.replace('act', 'done'); c1.classList.remove('on'); pbar.style.width = '20%';
    await w(300);
    // 2 · the framework is detected; its logo lands in the console
    const fc = chips[R.fw]; fc.classList.add('act'); setPs('fw', 'run'); fwName.textContent = 'Detecting…';
    const c2 = await connect(fc, con.offsetTop + pipe.offsetTop + pipe.offsetHeight / 2);
    glow(); fwLogo.src = LOGO(F[0]); ps('fw').classList.add('has'); fwName.textContent = F[1]; setPs('fw', 'ok');
    fc.classList.replace('act', 'done'); c2.classList.remove('on'); pbar.style.width = '35%';
    line(`<span class="ok">✓ ${F[1]} detected</span>`);
    await w(500);
    // 3 · build
    setPs('build', 'run'); buildT.textContent = `Building ${R.pages} pages`;
    line(`<span class="dim">Building ${R.pages} pages…</span>`);
    await pbar.animate([{ width: '35%' }, { width: '80%' }], { duration: 1500, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).finished;
    if (id !== runId) return;
    setPs('build', 'ok'); buildT.textContent = `${R.pages} pages`;
    // 4 · deploy
    setPs('edge', 'run'); edgeT.textContent = 'Deploying'; line('<span class="dim">Shipping to the global CDN…</span>');
    await pbar.animate([{ width: '80%' }, { width: '100%' }], { duration: 800, easing: 'ease-out', fill: 'forwards' }).finished;
    if (id !== runId) return;
    setPs('edge', 'ok'); edgeT.textContent = 'Global CDN';
    line(`<span class="ok">✓ Live at</span> <span class="url">aurora.onslate.com</span>`);
    glow(); pulse.classList.remove('go'); void pulse.offsetWidth; pulse.classList.add('go');
    out.classList.add('on'); outMeta.textContent = `Live · ${R.secs}s`;
    for (const b of att) { await w(140); b.classList.add('on'); }
    await w(4200);
  }

  /* ---------- background: a seamless surface of small tiles. A wave rolls out from the console;
     each tile it reaches shrinks and lifts, opening gaps, then settles back flush ---------- */
  const tc = $('#tiles'), tx = tc.getContext('2d'), CELL = 28, PERIOD = 6.5, SPEED = 360, BAND = 110, LIFT = 6;
  let base = null, cells = [], maxR = 1;
  function layoutTiles() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    tc.width = W * dpr; tc.height = H * dpr; tx.setTransform(dpr, 0, 0, dpr, 0, 0);
    maxR = Math.hypot(Math.max(CX, W - CX), Math.max(CY, H - CY));
    const ox = ((CX - CELL / 2) % CELL + CELL) % CELL - CELL, oy = ((CY - CELL / 2) % CELL + CELL) % CELL - CELL;
    cells = [];
    base = document.createElement('canvas'); base.width = tc.width; base.height = tc.height;
    const g = base.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let x = ox; x < W; x += CELL) for (let y = oy; y < H; y += CELL) {
      const d = Math.hypot(x + CELL / 2 - CX, y + CELL / 2 - CY), fade = Math.max(0, 1 - d / (maxR * 0.8));
      if (fade <= 0.02) continue;
      cells.push([x, y, d, fade]);
      // flush tiles: only a hairline seam between them
      g.strokeStyle = `rgba(20,22,26,${(0.045 * fade).toFixed(3)})`; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, CELL, CELL);
    }
  }
  let idleDrawn = false;
  function drawTiles(now) {
    requestAnimationFrame(drawTiles);
    if (!base) return;
    const r = ((now / 1000) % PERIOD) * SPEED;
    if (r > maxR + BAND) { if (!idleDrawn) { tx.clearRect(0, 0, W, H); tx.drawImage(base, 0, 0, W, H); idleDrawn = true; } return; }
    idleDrawn = false;
    tx.clearRect(0, 0, W, H); tx.drawImage(base, 0, 0, W, H);
    const fadeR = Math.max(0, 1 - r / (maxR * 0.95)), lifted = [];
    for (const c of cells) {
      const k = (c[2] - r) / BAND; if (k < -1.3 || k > 1.3) continue;
      const a = Math.exp(-k * k * 2.4) * fadeR; if (a > 0.02) lifted.push([c, a]);
    }
    // the recess left behind as a tile lifts out of the surface
    for (const [[x, y, , fade], a] of lifted) {
      tx.globalAlpha = fade; tx.fillStyle = `rgba(20,22,26,${(0.06 * a).toFixed(3)})`; tx.fillRect(x, y, CELL, CELL);
    }
    // soft shadows below the lifted tiles
    for (const [[x, y, , fade], a] of lifted) {
      tx.globalAlpha = fade * a; tx.fillStyle = 'rgba(20,22,26,0.07)';
      const s = CELL * (1 - 0.2 * a); tx.beginPath(); tx.roundRect(x + (CELL - s) / 2, y + (CELL - s) / 2 + 2 + 3 * a, s, s, 3 * a); tx.fill();
    }
    // the tiles themselves: smaller (so gaps open), raised, with a side and a light edge
    for (const [[x, y, , fade], a] of lifted) {
      const s = CELL * (1 - 0.2 * a), lx = x + (CELL - s) / 2, ly = y + (CELL - s) / 2 - LIFT * a, rad = 4 * a, depth = 1 + 3 * a;
      tx.globalAlpha = fade;
      tx.fillStyle = `rgba(150,40,30,${(0.08 + 0.14 * a).toFixed(3)})`; tx.beginPath(); tx.roundRect(lx, ly + depth, s, s, rad); tx.fill();
      tx.fillStyle = `rgb(255,${Math.round(253 - 14 * a)},${Math.round(253 - 16 * a)})`; tx.beginPath(); tx.roundRect(lx, ly, s, s, rad); tx.fill();
      tx.strokeStyle = `rgba(228,37,39,${(0.06 + 0.28 * a).toFixed(3)})`; tx.lineWidth = 1; tx.beginPath(); tx.roundRect(lx + 0.5, ly + 0.5, s - 1, s - 1, rad); tx.stroke();
      tx.fillStyle = `rgba(255,255,255,${(0.8 * a).toFixed(3)})`; tx.fillRect(lx + rad, ly + 1, s - rad * 2, 1);
    }
    tx.globalAlpha = 1;
  }

  out.addEventListener('click', () => {
    navigator.clipboard?.writeText('https://' + outUrl.textContent).catch(() => {});
    out.classList.add('copied'); setTimeout(() => out.classList.remove('copied'), 900);
  });
  addEventListener('resize', () => { layout(); layoutTiles(); });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(async () => {
    layout(); layoutTiles();
    if (still) { tx.drawImage(base, 0, 0, W, H); } else requestAnimationFrame(drawTiles);
    if (still) {
      const R = RUNS[0], S = SOURCES[R.src], F = FRAMEWORKS[R.fw];
      chips[R.src].classList.add('done'); chips[R.fw].classList.add('done');
      srcIc.innerHTML = `<svg><use href="#${S.ic}"/></svg>`; srcName.textContent = S.name; srcMeta.textContent = S.meta;
      srcBody.innerHTML = ''; line('<span class="url">github.com/aurora-labs/storefront</span>'); line('<span class="ok">✓ Live at</span> <span class="url">aurora.onslate.com</span>');
      ['src', 'fw', 'build', 'edge'].forEach((k) => setPs(k, 'ok')); fwLogo.src = LOGO(F[0]); ps('fw').classList.add('has'); fwName.textContent = F[1];
      buildT.textContent = `${R.pages} pages`; edgeT.textContent = 'Global CDN'; pbar.style.width = '100%';
      out.classList.add('on'); outMeta.textContent = `Live · ${R.secs}s`; att.forEach((b) => b.classList.add('on'));
      return;
    }
    await sleep(500);
    for (;;) { try { await run(); } catch (e) { /* restarted */ } }
  });
})();
