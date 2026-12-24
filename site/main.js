(() => {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /* ================= nav + scroll progress ================= */
  const nav = $('#nav');
  const prog = $('#progress');
  const onScroll = () => {
    nav.classList.toggle('scrolled', window.scrollY > 8);
    const max = document.documentElement.scrollHeight - innerHeight;
    prog.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
  };
  onScroll();
  addEventListener('scroll', onScroll, { passive: true });

  /* ================= headline word split ================= */
  $$('.split').forEach((el) => {
    let i = 0;
    const out = document.createDocumentFragment();
    [...el.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { out.appendChild(document.createTextNode(part)); return; }
          const w = document.createElement('span');
          w.className = 'w'; w.style.setProperty('--wi', i++); w.textContent = part;
          out.appendChild(w);
        });
      } else if (n.nodeName === 'BR') {
        out.appendChild(n);
      } else {
        n.classList.add('w'); n.style.setProperty('--wi', i++);
        out.appendChild(n);
      }
    });
    el.textContent = '';
    el.appendChild(out);
  });

  /* ================= reveal ================= */
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      revealIO.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  $$('[data-reveal], [data-step]').forEach((el) => revealIO.observe(el));
  requestAnimationFrame(() => $$('.hero [data-reveal]').forEach((el) => el.classList.add('in')));

  /* ================= cursor spotlight on cards + buttons ================= */
  if (fine) {
    document.addEventListener('pointermove', (e) => {
      const card = e.target.closest('.spot');
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
      }
      const btn = e.target.closest('.btn-primary');
      if (btn) {
        const r = btn.getBoundingClientRect();
        btn.style.setProperty('--bx', `${e.clientX - r.left}px`);
        btn.style.setProperty('--by', `${e.clientY - r.top}px`);
      }
    }, { passive: true });
  }

  /* ================= toast + copy ================= */
  const toast = $('#toast');
  let toastT;
  const say = (msg) => {
    toast.textContent = msg;
    toast.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => toast.classList.remove('on'), 2000);
  };
  async function copyText(text, okMsg, el) {
    try { await navigator.clipboard.writeText(text); say(okMsg); }
    catch {
      if (el) { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
      say('Selected. Press Ctrl/⌘ + C to copy.');
    }
  }
  $('#copy-agent').addEventListener('click', () => copyText($('#agent-text').textContent.trim(), 'Prompt copied. Paste it into your coding agent.', $('#agent-text')));

  /* ================= HERO: isometric scene ================= */
  const C = Math.cos(Math.PI / 6), S = 0.5;
  const P = (x, y, z = 0) => [(x - y) * C, (x + y) * S - z];
  const pt = (x, y, z) => P(x, y, z).map((n) => n.toFixed(1)).join(',');
  const pts = (arr) => arr.map((p) => pt(...p)).join(' ');
  const path = (arr) => 'M' + arr.map((p) => pt(...p)).join(' L');

  function box({ x, y, z = 0, w, d, h }) {
    const top = [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]];
    const left = [[x, y + d, z + h], [x + w, y + d, z + h], [x + w, y + d, z], [x, y + d, z]];
    const right = [[x + w, y, z + h], [x + w, y + d, z + h], [x + w, y + d, z], [x + w, y, z]];
    return `<g class="iso-box"><polygon class="f-left" points="${pts(left)}"/><polygon class="f-right" points="${pts(right)}"/><polygon class="f-top" points="${pts(top)}"/></g>`;
  }
  function decal(x, y, z, inner) {
    const [e, f] = P(x, y, z);
    return `<g transform="matrix(${C.toFixed(4)},${S},${(-C).toFixed(4)},${S},${e.toFixed(1)},${f.toFixed(1)})">${inner}</g>`;
  }
  function pulse(d, dur, begin, color, r = 2.6) {
    if (reduce) return '';
    const m = `<animateMotion dur="${dur}s" begin="${begin}s" repeatCount="indefinite" path="${d}" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.2 1"/>`;
    return `<g class="pulse">
      <circle r="${r * 3.2}" fill="${color}" opacity="0" filter="url(#soft)">${m}<animate attributeName="opacity" values="0;0.25;0.25;0" keyTimes="0;0.15;0.8;1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></circle>
      <circle r="${r}" fill="${color}" opacity="0">${m}<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.15;0.8;1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></circle>
    </g>`;
  }

  const TIPS = {
    git: ['Push to deploy', 'Every push to main builds and ships. Branches get preview URLs.', 'git push origin main'],
    web: ['Your Slate frontend', 'Any framework, served from the edge with free bandwidth.', 'acme-store.onslate.com'],
    fn: ['Catalyst Functions', 'Your API runs in the same project as your frontend.', 'GET /server/orders/execute'],
    db: ['Data Store', 'Relational tables you query with ZCQL.', 'SELECT * FROM Orders'],
    st: ['Stratus', 'Object storage for uploads and assets.', 'receipts/2026/0412.jpg'],
  };

  function buildHero() {
    const svg = $('#hero-iso');
    const hero = { x: 0, y: 0, w: 170, d: 130, h: 22 };
    const fn = { x: 240, y: -40, w: 70, d: 70, h: 18 };
    const db = { x: 240, y: 100, w: 70, d: 70, h: 18 };
    const st = { x: 40, y: -200, w: 70, d: 70, h: 18 };
    const git = { x: -205, y: 20, w: 60, d: 60, h: 14 };

    const tGit = [[-145, 50, 0], [0, 50, 0]];
    const tUsr = [[-150, 105, 0], [0, 105, 0]];
    const tFn = [[170, 15, 0], [240, 15, 0]];
    const tDb = [[170, 115, 0], [240, 115, 0]];
    const tSt = [[75, 0, 0], [75, -130, 0]];
    const tFnSt = [[275, -40, 0], [275, -165, 0], [110, -165, 0]];
    const cyan = '#7DF4FF', sun = '#FFFD99', flare = '#FF4646';

    const skeleton = `<g class="skel-c">
      <rect x="22" y="38" width="70" height="8" rx="3" fill="#202020"/><rect x="22" y="52" width="52" height="5" rx="2.5" fill="#1c1c1c"/>
      <rect x="22" y="62" width="30" height="10" rx="3" fill="#1c1c1c"/><rect x="104" y="36" width="44" height="38" rx="4" fill="#1a1a1a"/>
      <rect x="22" y="84" width="38" height="26" rx="4" fill="#161616"/><rect x="66" y="84" width="38" height="26" rx="4" fill="#161616"/><rect x="110" y="84" width="38" height="26" rx="4" fill="#161616"/></g>`;
    const real = `<g class="real-c">
      <rect x="22" y="38" width="70" height="8" rx="3" fill="#4a4a4a"/><rect x="22" y="52" width="52" height="5" rx="2.5" fill="#2e2e2e"/>
      <rect x="22" y="62" width="30" height="10" rx="3" fill="#E42527"/><rect x="104" y="36" width="44" height="38" rx="4" fill="url(#decalGrad)" opacity=".75"/>
      <rect x="22" y="84" width="38" height="26" rx="4" fill="#1d1d1d" stroke="#333"/><rect x="66" y="84" width="38" height="26" rx="4" fill="#1d1d1d" stroke="#333"/><rect x="110" y="84" width="38" height="26" rx="4" fill="#1d1d1d" stroke="#333"/>
      <rect x="28" y="90" width="20" height="4" rx="2" fill="#3a3a3a"/><rect x="72" y="90" width="20" height="4" rx="2" fill="#3a3a3a"/><rect x="116" y="90" width="20" height="4" rx="2" fill="#3a3a3a"/></g>`;
    const browser = `
      <rect x="10" y="10" width="150" height="110" rx="6" fill="#0c0c0c" stroke="#3a3a3a"/>
      <line x1="10" y1="26" x2="160" y2="26" class="decal-line"/>
      <circle cx="20" cy="18" r="2.4" fill="#3a3a3a"/><circle cx="28" cy="18" r="2.4" fill="#3a3a3a"/><circle cx="36" cy="18" r="2.4" fill="#3a3a3a"/>
      <rect x="54" y="14" width="80" height="8" rx="4" fill="#1d1d1d"/>
      <rect x="10" y="26" width="150" height="2" fill="#141414"/><rect class="bar-fill" x="10" y="26" width="150" height="2" fill="url(#lightGrad)"/>
      ${skeleton}${real}`;
    const braces = `<rect x="6" y="6" width="58" height="58" rx="6" fill="none" stroke="#2e2e2e"/>
      <path class="brace" d="M28 16 C20 16 24 35 16 35 C24 35 20 54 28 54"/><path class="brace" d="M42 16 C50 16 46 35 54 35 C46 35 50 54 42 54"/>`;
    const table = `<rect x="8" y="8" width="54" height="54" rx="4" fill="#0f0f0f" stroke="#3a3a3a"/><rect x="8" y="8" width="54" height="11" rx="4" fill="#2a2a2a"/>
      <line x1="8" y1="30" x2="62" y2="30" class="decal-line"/><line x1="8" y1="41" x2="62" y2="41" class="decal-line"/><line x1="8" y1="52" x2="62" y2="52" class="decal-line"/><line x1="26" y1="8" x2="26" y2="62" class="decal-line"/>`;
    const files = `<rect x="22" y="10" width="34" height="44" rx="3" fill="#121212" stroke="#333"/><rect x="16" y="14" width="34" height="44" rx="3" fill="#161616" stroke="#3a3a3a"/>
      <path d="M10 18 h22 l8 8 v34 h-30z" fill="#1c1c1c" stroke="#4a4a4a"/><path d="M32 18 v8 h8" fill="none" stroke="#4a4a4a"/>
      <line x1="15" y1="36" x2="34" y2="36" stroke="#444"/><line x1="15" y1="43" x2="34" y2="43" stroke="#444"/><line x1="15" y1="50" x2="28" y2="50" stroke="#444"/>`;
    const branch = `<rect x="5" y="5" width="50" height="50" rx="6" fill="none" stroke="#2e2e2e"/>
      <circle cx="20" cy="16" r="4" fill="none" stroke="#9a9a9a" stroke-width="2"/><circle cx="20" cy="44" r="4" fill="none" stroke="#9a9a9a" stroke-width="2"/><circle cx="40" cy="22" r="4" fill="none" stroke="#7DF4FF" stroke-width="2"/>
      <path d="M20 20 V40 M40 26 C40 36 28 34 22 41" fill="none" stroke="#9a9a9a" stroke-width="2" stroke-linecap="round"/>`;

    const heroTop = [[0, 0, 22], [170, 0, 22], [170, 130, 22], [0, 130, 22]];
    const led = (b) => { const [lx, ly] = P(b.x + b.w, b.y + b.d, b.h); return `<circle class="sat-led" cx="${(lx - 6).toFixed(1)}" cy="${(ly - 4).toFixed(1)}" r="2.4" fill="#4ADE80"/>`; };
    const lab = (b, t, sub, dx, dy, anchor = 'start') => {
      const [lx, ly] = P(b.x + b.w, b.y, 0);
      return `<text class="label" x="${(lx + dx).toFixed(1)}" y="${(ly + dy).toFixed(1)}" text-anchor="${anchor}">${t}</text><text class="label-sub" x="${(lx + dx).toFixed(1)}" y="${(ly + dy + 15).toFixed(1)}" text-anchor="${anchor}">${sub}</text>`;
    };
    const sat = (key, b, inner, label) => `<g class="layer" data-depth="0.85"><g class="sat" data-tip="${key}" tabindex="0" role="button" aria-label="${TIPS[key][0]}"><g class="lift">${box(b)}${decal(b.x, b.y, b.h, inner)}${led(b)}</g>${label}</g></g>`;

    const [gx, gy] = P(85, 65, 0);
    const [gtx, gty] = P(git.x, git.y, git.h);

    let motes = '';
    if (!reduce) {
      [[20, 30, 6, 0], [120, 20, 7.5, 2], [60, 110, 5.5, 1], [150, 90, 8, 3.5], [90, 60, 6.5, 4.5]].forEach(([x, y, dur, b], i) => {
        const [mx, my] = P(x, y, 22);
        const col = [cyan, sun, flare][i % 3];
        motes += `<circle class="particle" cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="1.4" fill="${col}" opacity="0">
          <animate attributeName="cy" values="${my.toFixed(1)};${(my - 70).toFixed(1)}" dur="${dur}s" begin="${b}s" repeatCount="indefinite"/>
          <animate attributeName="opacity" values="0;.9;0" dur="${dur}s" begin="${b}s" repeatCount="indefinite"/></circle>`;
      });
    }

    svg.innerHTML = `
      <defs>
        <linearGradient id="lightGrad" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#7DF4FF"/><stop offset=".5" stop-color="#FFFD99"/><stop offset="1" stop-color="#FF4646"/></linearGradient>
        <linearGradient id="decalGrad" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#7DF4FF"/><stop offset=".5" stop-color="#FFFD99"/><stop offset="1" stop-color="#FF4646"/></linearGradient>
        <radialGradient id="floorGlow"><stop offset="0" stop-color="#7DF4FF" stop-opacity=".16"/><stop offset=".6" stop-color="#FF4646" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
        <filter id="soft" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="3"/></filter>
      </defs>
      <g class="layer" data-depth="0.25">
        <ellipse class="glow" cx="${gx.toFixed(1)}" cy="${(gy + 10).toFixed(1)}" rx="300" ry="160" fill="url(#floorGlow)"/>
        <path class="trace" d="${path(tGit)}"/><path class="trace" d="${path(tUsr)}" stroke-dasharray="3 5"/>
        <path class="trace" d="${path(tFn)}"/><path class="trace" d="${path(tDb)}"/><path class="trace" d="${path(tSt)}"/>
        <path class="trace" d="${path(tFnSt)}" stroke-dasharray="3 5"/>
        <path class="trace-lit" d="${path(tFn)}"/><path class="trace-lit" d="${path(tDb)}"/><path class="trace-lit" d="${path(tSt)}"/><path class="trace-lit" d="${path(tGit)}"/>
        ${pulse(path(tGit), 3.0, 0, cyan)}${pulse(path(tUsr), 5.5, 1.5, sun, 2)}${pulse(path(tUsr), 5.5, 4.2, cyan, 2)}
        ${pulse(path(tFn), 3.5, 0.5, cyan)}${pulse(path(tDb), 4.5, 1.0, flare)}${pulse(path(tSt), 5.0, 2.5, sun)}${pulse(path(tFnSt), 7.0, 3.0, cyan, 2)}
      </g>
      ${sat('st', st, files, lab(st, 'Stratus', 'receipts/', 22, -4))}
      ${sat('git', git, branch, `<text class="label" x="${gtx.toFixed(1)}" y="${(gty - 26).toFixed(1)}" text-anchor="middle">GitHub</text><text class="label-sub" x="${gtx.toFixed(1)}" y="${(gty - 11).toFixed(1)}" text-anchor="middle">main · 8f3c2a1</text>`)}
      <g class="layer" data-depth="0.6"><g class="sat" data-tip="web" tabindex="0" role="button" aria-label="Your Slate frontend"><g class="lift">
        ${box(hero)}${decal(0, 0, 22, browser)}<polygon class="hl-top" points="${pts(heroTop)}"/>
      </g></g>${motes}</g>
      ${sat('fn', fn, braces, lab(fn, 'Functions', 'orders/execute', 20, -6))}
      ${sat('db', db, table, lab(db, 'Data Store', 'Orders · 20 rows', 20, 8))}
    `;

    const art = $('#hero-art'), tip = $('#iso-tip');
    const showTip = (el, x, y) => {
      const t = TIPS[el.dataset.tip];
      tip.innerHTML = `<b>${t[0]}</b>${t[1]}<span class="mono">${t[2]}</span>`;
      const r = art.getBoundingClientRect();
      const tx = Math.min(Math.max(8, x - r.left + 16), r.width - 250);
      tip.style.left = `${tx}px`; tip.style.top = `${y - r.top + 16}px`;
      tip.classList.add('on');
    };
    $$('.sat', svg).forEach((el) => {
      el.addEventListener('pointerenter', (e) => { el.classList.add('hover'); showTip(el, e.clientX, e.clientY); });
      el.addEventListener('pointermove', (e) => showTip(el, e.clientX, e.clientY));
      el.addEventListener('pointerleave', () => { el.classList.remove('hover'); tip.classList.remove('on'); });
      el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); el.classList.add('hover'); showTip(el, r.left + r.width / 2, r.top + r.height / 2); });
      el.addEventListener('blur', () => { el.classList.remove('hover'); tip.classList.remove('on'); });
    });

    if (!reduce && fine) {
      const layers = $$('.layer', svg).map((g) => ({ g, d: +g.dataset.depth }));
      let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
      const tick = () => {
        cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
        layers.forEach(({ g, d }) => { g.style.transform = `translate(${(cx * d * 14).toFixed(2)}px, ${(cy * d * 10).toFixed(2)}px)`; });
        raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.001 ? requestAnimationFrame(tick) : 0;
      };
      $('.hero').addEventListener('pointermove', (e) => {
        const r = art.getBoundingClientRect();
        tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
        ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
        if (!raf) raf = requestAnimationFrame(tick);
      });
      $('.hero').addEventListener('pointerleave', () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(tick); });
    }
  }
  buildHero();

  /* ---------------- hero deploy log ---------------- */
  const LOG = [
    ['cmd', '<b>$</b> git push origin main'],
    ['', 'Slate · build started · 8f3c2a1 "Add pricing page"'],
    ['', '▸ Detected Next.js 15'],
    ['', '▸ Installing dependencies'],
    ['', '▸ Building 24 pages'],
    ['ok', '✓ Build complete in 38s'],
    ['url', '✓ acme-store.onslate.com <span class="live-pill" id="livepill">Live</span>'],
  ];
  const logEl = $('#log'), art = $('#hero-art');
  logEl.innerHTML = LOG.map(([c, t]) => `<span class="ln ${c}">${t}</span>`).join('');
  const lines = $$('.ln', logEl), pill = $('#livepill');
  const showAll = () => { lines.forEach((l) => l.classList.add('on')); pill.classList.add('on'); art.classList.remove('building'); art.classList.add('live'); };
  let logTimers = [];
  function runLog() {
    logTimers.forEach(clearTimeout); logTimers = [];
    lines.forEach((l) => l.classList.remove('on'));
    pill.classList.remove('on'); art.classList.remove('live', 'building');
    void art.offsetWidth;
    const gaps = [400, 900, 700, 600, 900, 1100, 700];
    let t = 0;
    lines.forEach((l, i) => {
      t += gaps[i];
      logTimers.push(setTimeout(() => { l.classList.add('on'); if (i === 1) art.classList.add('building'); }, t));
    });
    logTimers.push(setTimeout(() => { pill.classList.add('on'); art.classList.remove('building'); art.classList.add('live'); }, t + 350));
    logTimers.push(setTimeout(runLog, t + 7000));
  }
  if (reduce) showAll();
  else new IntersectionObserver(([e]) => { if (e.isIntersecting) runLog(); else { logTimers.forEach(clearTimeout); showAll(); } }, { threshold: 0.3 }).observe(art);

  /* ================= compat marquee ================= */
  const row1 = [['Next.js', 'framework'], ['React', 'framework'], ['Vue', 'framework'], ['Nuxt', 'framework'], ['Angular', 'framework'], ['Svelte', 'framework'], ['Astro', 'framework'], ['SolidJS', 'framework'], ['Preact', 'framework'], ['Vite', 'build tool'], ['Slyte', 'by Zoho'], ['Static HTML', 'any site']];
  const row2 = [['Claude Code', 'agent'], ['Cursor', 'agent'], ['GitHub Copilot', 'agent'], ['Codex', 'agent'], ['Gemini', 'agent'], ['Lovable', 'AI builder'], ['Bolt.new', 'AI builder'], ['v0', 'AI builder'], ['GitHub', 'git'], ['GitLab', 'git'], ['Bitbucket', 'git'], ['Catalyst CLI', 'cli']];
  const dots = ['#7DF4FF', '#FFFD99', '#FF4646'];
  const fill = (el, items) => {
    const html = items.map(([n, k], i) => `<span class="chip"><i style="background:${dots[i % 3]}"></i>${n}<span class="k">${k}</span></span>`).join('');
    el.innerHTML = html + html.replace(/class="chip"/g, 'class="chip" aria-hidden="true"');
  };
  fill($('#mq-1'), row1); fill($('#mq-2'), row2);

  /* ================= deploy rail + steps ================= */
  const rail = $('#rail'), railFill = $('#rail-fill'), nodes = $$('.rail-node');
  const steps = $$('.step');
  new IntersectionObserver(([e], obs) => {
    if (!e.isIntersecting) return;
    obs.disconnect();
    rail.classList.add('go');
    [0, 1, 2].forEach((i) => setTimeout(() => {
      nodes[i].classList.add('on');
      railFill.style.transform = `scaleX(${i / 2})`;
    }, reduce ? 0 : 250 + i * 700));
    setTimeout(() => rail.classList.remove('go'), reduce ? 0 : 2200);
  }, { threshold: 0.3 }).observe($('.steps'));
  steps.forEach((s) => {
    const n = nodes[+s.dataset.i];
    s.addEventListener('pointerenter', () => n && n.classList.add('hl'));
    s.addEventListener('pointerleave', () => n && n.classList.remove('hl'));
  });

  $('#deps').addEventListener('click', (e) => {
    const btn = e.target.closest('.badge.rb');
    if (!btn) return;
    const row = btn.closest('.dep-row');
    const cur = $('#deps .badge.prod');
    cur.className = 'badge rb'; cur.textContent = 'Roll back'; cur.tabIndex = 0;
    btn.className = 'badge prod'; btn.textContent = 'Production'; btn.tabIndex = -1;
    row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 900);
    say(`Production now serves ${$('.sha', row).textContent}.`);
  });

  /* ================= bento ================= */
  (function () {
    const el = $('#dom-typed'); if (!el || reduce) return;
    const names = ['shop.acme.com', 'www.acme.com', 'docs.acme.com', 'acme.com'];
    let n = 0, c = names[0].length, del = true;
    const step = () => {
      el.textContent = names[n].slice(0, c) || '​';
      if (del && c > 0) { c--; setTimeout(step, 35); }
      else if (del) { del = false; n = (n + 1) % names.length; setTimeout(step, 250); }
      else if (c < names[n].length) { c++; setTimeout(step, 80); }
      else { del = true; setTimeout(step, 2600); }
    };
    setTimeout(step, 2600);
  })();

  (function () {
    const seg = $('.seg'); if (!seg) return;
    const btns = $$('button', seg), vals = $$('#env-rows .v[data-dev]');
    let env = 'dev', timer;
    const set = (to) => {
      env = to;
      seg.classList.toggle('prod', to === 'prod');
      btns.forEach((b) => b.setAttribute('aria-selected', b.dataset.env === to));
      vals.forEach((v) => { v.classList.add('swap'); setTimeout(() => { v.textContent = v.dataset[to]; v.classList.remove('swap'); }, 200); });
    };
    btns.forEach((b) => b.addEventListener('click', () => { clearInterval(timer); set(b.dataset.env); }));
    if (!reduce) timer = setInterval(() => set(env === 'dev' ? 'prod' : 'dev'), 3200);
  })();

  $$('.mem button').forEach((b, i, all) => {
    const pick = () => all.forEach((x) => x.setAttribute('aria-checked', x === b));
    b.addEventListener('click', pick);
    b.addEventListener('pointerenter', pick);
  });

  (function () {
    const el = $('#term-roll'); if (!el) return;
    const L = [['c', '$ catalyst deploy slate'], ['', '▸ Cloning acme/storefront@8f3c2a1'], ['', '▸ Detected Next.js 15'], ['', '▸ npm ci'], ['', '▸ next build'], ['g', '  ✓ Compiled successfully'], ['g', '  ✓ Generated 24 static pages'], ['', '▸ Uploading build output'], ['y', '▸ Warming edge cache'], ['g', '✓ Deployed'], ['', ' ']];
    const html = L.map(([c, t]) => `<span class="${c}">${esc(t)}</span>`).join('');
    el.innerHTML = html + html;
  })();

  (function () {
    const svg = $('#multi-svg'); if (!svg) return;
    const wins = [['acme.com', 14], ['app.acme.com', 66], ['admin.acme.com', 118]];
    const cols = ['#7DF4FF', '#FFFD99', '#FF4646'];
    let h = '<defs><filter id="soft4" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="3"/></filter></defs>';
    wins.forEach(([name, y], i) => {
      const d = `M180 ${y + 19} H290 V85 H392`;
      h += `<path class="wire" d="${d}"/>`;
      h += `<rect class="win" x="20" y="${y}" width="160" height="38" rx="8"/><rect class="win-bar" x="21" y="${y + 1}" width="22" height="36" rx="7"/>
            <circle cx="32" cy="${y + 19}" r="3" fill="${cols[i]}"/><text class="wl" x="54" y="${y + 23}">${name}</text>`;
      if (!reduce) {
        const m = `<animateMotion dur="${2.6 + i * 0.5}s" begin="${i * 0.7}s" repeatCount="indefinite" path="${d}" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.2 1"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.85;1" dur="${2.6 + i * 0.5}s" begin="${i * 0.7}s" repeatCount="indefinite"/>`;
        h += `<circle r="8" fill="${cols[i]}" opacity="0" filter="url(#soft4)">${m}</circle><circle r="2.6" fill="${cols[i]}" opacity="0">${m}</circle>`;
      }
    });
    h += `<circle cx="290" cy="85" r="3.5" fill="#1a1a1a" stroke="#444"/>
      <rect class="be" x="392" y="50" width="150" height="70" rx="12"/>
      <text class="bel" x="410" y="80">Catalyst back end</text><text class="bes" x="410" y="100">Functions · Data · Auth</text>`;
    svg.innerHTML = h;
  })();

  /* ================= full stack: services + code ================= */
  const SVC = [
    { icon: 'i-fn', name: 'Functions', desc: 'Serverless APIs next to your frontend', file: 'app/orders/page.tsx', hl: [5], code: `// Slate frontend (Next.js) calling a Catalyst Function
const API = process.env.NEXT_PUBLIC_API_BASE;

export default async function Orders() {
  const res = await fetch(\`\${API}/server/orders/execute\`);
  const orders = await res.json();
  return <OrderTable rows={orders} />;
}` },
    { icon: 'i-table', name: 'Data Store', desc: 'Relational tables you query with ZCQL', file: 'functions/orders/index.js', hl: [5, 6], code: `const catalyst = require('zcatalyst-sdk-node');

module.exports = async (req, res) => {
  const app = catalyst.initialize(req);
  const rows = await app.zcql().executeZCQLQuery(
    'SELECT * FROM Orders ORDER BY CREATEDTIME DESC LIMIT 20'
  );
  res.end(JSON.stringify(rows.map((r) => r.Orders)));
};` },
    { icon: 'i-user', name: 'Authentication', desc: 'Sign-up, login and social logins', file: 'src/login.js', hl: [2, 6], code: `// Slate frontend: sign users in with Catalyst Authentication
catalyst.auth.isUserAuthenticated()
  .then((user) => showDashboard(user.content))
  .catch(() => {
    // Renders the Catalyst sign-in form inside #login
    catalyst.auth.signIn('login');
  });` },
    { icon: 'i-bucket', name: 'Stratus', desc: 'Object storage for files and uploads', file: 'functions/upload/index.js', hl: [5, 6], code: `const catalyst = require('zcatalyst-sdk-node');

module.exports = async (req, res) => {
  const app = catalyst.initialize(req);
  const bucket = app.stratus().bucket('receipts');
  await bucket.putObject(\`2026/\${req.headers['x-file-name']}\`, req);
  res.end(JSON.stringify({ stored: true }));
};` },
    { icon: 'i-eye', name: 'Zia AI', desc: 'OCR, vision and text analytics', file: 'functions/receipts/index.js', hl: [6, 7, 8], code: `const catalyst = require('zcatalyst-sdk-node');
const fs = require('fs');

module.exports = async (req, res) => {
  const app = catalyst.initialize(req);
  const result = await app.zia().extractOpticalCharacters(
    fs.createReadStream('/tmp/receipt.jpg'), { language: 'eng', modelType: 'OCR' }
  );
  res.end(JSON.stringify({ text: result.text }));
};` },
  ];
  const tokRe = /(\/\/.*$)|('(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*")|\b(const|let|await|async|export|default|function|return|new|require)\b|([A-Za-z_$][\w$]*)(?=\s*\()|\b(\d+)\b/g;
  const highlight = (line) => {
    let out = '', last = 0, m;
    tokRe.lastIndex = 0;
    while ((m = tokRe.exec(line))) {
      out += esc(line.slice(last, m.index));
      const cls = m[1] ? 'tk-c' : m[2] ? 'tk-s' : m[3] ? 'tk-k' : m[4] ? 'tk-f' : 'tk-n';
      out += `<span class="${cls}">${esc(m[0])}</span>`;
      last = tokRe.lastIndex;
    }
    return out + esc(line.slice(last));
  };
  const list = $('#svc-list'), pre = $('#code-pre'), file = $('#code-file'), target = $('#flow-target');
  list.innerHTML = SVC.map((s, i) => `<button type="button" role="tab" class="svc-btn" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-i="${i}">
      <span class="si"><svg><use href="#${s.icon}"/></svg></span><span><b>${s.name}</b><small>${s.desc}</small></span><svg class="chev"><use href="#i-arrow"/></svg></button>`).join('');
  const svcBtns = $$('.svc-btn', list);
  let svcIdx = 0;
  function renderSvc(i) {
    svcIdx = i;
    const s = SVC[i];
    svcBtns.forEach((b, j) => { b.setAttribute('aria-selected', i === j); b.tabIndex = i === j ? 0 : -1; });
    file.textContent = s.file;
    pre.innerHTML = s.code.split('\n').map((ln, k) => `<span class="l${s.hl.includes(k + 1) ? ' hl' : ''}" style="--li:${k}">${highlight(ln) || ' '}</span>`).join('');
    target.innerHTML = `<svg><use href="#${s.icon}"/></svg><span>${s.name}</span>`;
    target.classList.remove('bump'); void target.offsetWidth; target.classList.add('bump');
  }
  renderSvc(0);
  svcBtns.forEach((b, i) => {
    b.addEventListener('click', () => renderSvc(i));
    b.addEventListener('keydown', (e) => {
      const k = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (!k) return;
      e.preventDefault();
      const n = (i + k + SVC.length) % SVC.length; renderSvc(n); svcBtns[n].focus();
    });
  });
  $('#code-copy').addEventListener('click', () => copyText(SVC[svcIdx].code, 'Code copied.', pre));

  /* ================= regions: interactive dot map ================= */
  (function buildMap() {
    const W = window.WORLD, canvas = $('#map');
    if (!W || !canvas) return;
    const ctx = canvas.getContext('2d');
    const land = [];
    W.hex.forEach((hx, r) => {
      const bits = [...hx].map((ch) => parseInt(ch, 16).toString(2).padStart(4, '0')).join('');
      for (let c = 0; c < W.cols; c++) if (bits[c] === '1') land.push({ c, r, lon: -180 + (c + 0.5) * W.step, lat: W.lat0 - r * W.step });
    });
    const REG = [
      { code: 'US', name: 'United States', lon: -97, lat: 33, dom: 'onslate.com' },
      { code: 'CA', name: 'Canada', lon: -79.4, lat: 43.7, dom: 'onslate.ca' },
      { code: 'EU', name: 'Europe', lon: 4.9, lat: 52.4, dom: 'onslate.eu' },
      { code: 'SA', name: 'Saudi Arabia', lon: 46.7, lat: 24.7, dom: null },
      { code: 'IN', name: 'India', lon: 80.2, lat: 13.1, dom: 'onslate.in' },
      { code: 'JP', name: 'Japan', lon: 139.7, lat: 35.7, dom: null },
      { code: 'AU', name: 'Australia', lon: 151.2, lat: -33.9, dom: 'onslate.au' },
    ];
    let w = 0, h = 0, cell = 0, sel = 4, pointer = null, arcs = [], lastSpawn = 0, running = false, lastUser = 0, lastCycle = 0;
    const X = (lon) => (lon + 180) / 360 * w;
    const Y = (lat) => ((W.lat0 - lat) / W.step + 0.5) / W.rows * h;
    const degDist = (a, b) => { let dl = Math.abs(a.lon - b.lon); if (dl > 180) dl = 360 - dl; return Math.hypot(dl, a.lat - b.lat); };

    const pinsEl = $('#pins'), chipsEl = $('#region-chips'), card = $('#map-card');
    pinsEl.innerHTML = REG.map((g, i) => `<button type="button" class="pin" data-i="${i}" style="left:${((g.lon + 180) / 360 * 100).toFixed(2)}%;top:${(((W.lat0 - g.lat) / W.step + 0.5) / W.rows * 100).toFixed(2)}%" aria-label="${g.name}"><span class="pr"></span><span class="core"></span><span class="lab">${g.code} · ${g.name}</span></button>`).join('');
    chipsEl.innerHTML = REG.map((g, i) => `<button type="button" role="tab" class="rchip" data-i="${i}" aria-selected="false"><span class="cc">${g.code}</span>${g.name}</button>`).join('');
    const pins = $$('.pin', pinsEl), chips = $$('.rchip', chipsEl);
    function select(i, user) {
      sel = i; arcs = [];
      if (user) lastUser = performance.now();
      pins.forEach((p, j) => p.classList.toggle('on', i === j));
      chips.forEach((c, j) => c.setAttribute('aria-selected', i === j));
      const g = REG[i];
      card.classList.add('out');
      setTimeout(() => {
        $('#mc-name').textContent = g.name;
        $('#mc-dom').textContent = g.dom ? g.dom : 'Catalyst data center';
        $('#mc-text').textContent = `Frontend, functions and data are all served from ${g.name}.`;
        card.classList.remove('out');
      }, reduce ? 0 : 180);
      if (!running) draw(performance.now());
    }
    pins.forEach((p) => p.addEventListener('click', () => select(+p.dataset.i, true)));
    chips.forEach((c) => c.addEventListener('click', () => select(+c.dataset.i, true)));

    function resize() {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      w = r.width; h = w * W.rows / W.cols; cell = w / W.cols;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!running) draw(performance.now());
    }

    function spawn(now) {
      const dc = REG[sel];
      const near = land.filter((d) => { const dd = degDist(d, dc); return dd > 6 && dd < 34; });
      if (!near.length) return;
      const d = near[Math.floor(Math.random() * near.length)];
      arcs.push({ x0: X(d.lon), y0: Y(d.lat), t0: now, dur: 1400 + Math.random() * 900 });
    }

    function draw(now) {
      if (!w) return;
      ctx.clearRect(0, 0, w, h);
      const dc = REG[sel], dx = X(dc.lon), dy = Y(dc.lat);
      const gr = ctx.createRadialGradient(dx, dy, 0, dx, dy, cell * 16);
      gr.addColorStop(0, 'rgba(125,244,255,0.16)'); gr.addColorStop(0.5, 'rgba(255,70,70,0.04)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
      const rad = Math.max(1, cell * 0.3);
      for (let k = 0; k < land.length; k++) {
        const d = land[k];
        const x = (d.c + 0.5) * cell, y = (d.r + 0.5) / W.rows * h;
        let a = 0.2, col = '255,255,255';
        const dd = degDist(d, dc);
        if (dd < 38) { const t = 1 - dd / 38; a = 0.22 + Math.pow(t, 1.4) * 0.78; col = '125,244,255'; }
        if (pointer) {
          const pd = Math.hypot(x - pointer.x, y - pointer.y);
          if (pd < 70) { const t = 1 - pd / 70; a = Math.max(a, 0.25 + t * 0.7); if (dd >= 38) col = '255,253,153'; }
        }
        ctx.fillStyle = `rgba(${col},${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      }
      if (!reduce) {
        if (now - lastSpawn > 260 && arcs.length < 10) { spawn(now); lastSpawn = now; }
        arcs = arcs.filter((a) => now - a.t0 < a.dur + 400);
        arcs.forEach((a) => {
          const p = Math.min(1, (now - a.t0) / a.dur);
          const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          const cx = (a.x0 + dx) / 2, cy = Math.min(a.y0, dy) - Math.hypot(dx - a.x0, dy - a.y0) * 0.35;
          const fade = now - a.t0 > a.dur ? 1 - (now - a.t0 - a.dur) / 400 : 1;
          ctx.strokeStyle = `rgba(125,244,255,${(0.18 * fade).toFixed(3)})`; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(a.x0, a.y0); ctx.quadraticCurveTo(cx, cy, dx, dy); ctx.stroke();
          const q = (t) => [(1 - t) * (1 - t) * a.x0 + 2 * (1 - t) * t * cx + t * t * dx, (1 - t) * (1 - t) * a.y0 + 2 * (1 - t) * t * cy + t * t * dy];
          for (let s = 0; s < 6; s++) {
            const [hx, hy] = q(Math.max(0, e - s * 0.025));
            ctx.fillStyle = s === 0 ? `rgba(255,253,153,${fade})` : `rgba(125,244,255,${((0.5 - s * 0.08) * fade).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(hx, hy, s === 0 ? 1.8 : 1.4, 0, Math.PI * 2); ctx.fill();
          }
        });
      }
    }
    function loop(now) {
      if (!running) return;
      if (now - lastUser > 12000) {
        if (!lastCycle) lastCycle = now;
        else if (now - lastCycle > 4800) { lastCycle = now; select((sel + 1) % REG.length); }
      }
      draw(now);
      requestAnimationFrame(loop);
    }
    canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); pointer = { x: e.clientX - r.left, y: e.clientY - r.top }; if (!running) draw(performance.now()); });
    canvas.addEventListener('pointerleave', () => { pointer = null; if (!running) draw(performance.now()); });
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
      let best = -1, bd = 1e9;
      REG.forEach((g, i) => { const d = Math.hypot(X(g.lon) - x, Y(g.lat) - y); if (d < bd) { bd = d; best = i; } });
      if (best >= 0 && bd < 120) select(best, true);
    });
    addEventListener('resize', resize);
    resize();
    select(4);
    new IntersectionObserver(([e]) => {
      const was = running;
      running = e.isIntersecting && !reduce;
      if (running && !was) requestAnimationFrame(loop);
    }, { threshold: 0.1 }).observe(canvas);
  })();

  /* ================= use cases ================= */
  const CASES = [
    { t: 'Customer portal', d: 'Let customers track orders and support tickets from Zoho CRM and Zoho Desk, behind Catalyst sign-in.', url: 'portal.acme.com', app: 'Acme Portal', side: ['Overview', 'Orders', 'Tickets', 'Invoices', 'Account'], on: 1, title: 'Your orders', src: 'Zoho CRM', stats: [['Open orders', '4'], ['In transit', '2'], ['Open tickets', '1']], rows: [['SO-20418', 'Standing desk, oak', 'Shipped', 'g'], ['SO-20391', 'Monitor arm ×2', 'Packing', 'y'], ['SO-20377', 'Desk lamp', 'Delivered', 'c'], ['SO-20352', 'Cable tray', 'Delivered', 'c']] },
    { t: 'Finance dashboard', d: 'Show invoices, payments and overdue balances from Zoho Books to the people who need them.', url: 'finance.acme.com', app: 'Acme Finance', side: ['Overview', 'Invoices', 'Payments', 'Customers', 'Reports'], on: 0, title: 'Receivables', src: 'Zoho Books', stats: [['Outstanding', '$48.2k'], ['Overdue', '$6.9k'], ['Paid this month', '$31.5k']], chart: [38, 52, 44, 61, 57, 70, 66, 82, 74, 90, 86, 96], rows: [['INV-1042', 'Northwind Traders', 'Overdue', 'y'], ['INV-1039', 'Blue Harbor Co.', 'Paid', 'g'], ['INV-1037', 'Lumen Labs', 'Sent', 'c']] },
    { t: 'Internal tool', d: 'Build the admin panel your team keeps asking for on Data Store, with roles from Catalyst Authentication.', url: 'admin.acme.com', app: 'Acme Admin', side: ['Dashboard', 'Inventory', 'Requests', 'Users', 'Audit log'], on: 2, title: 'Approval requests', src: 'Data Store', stats: [['Pending', '12'], ['Approved today', '27'], ['Avg. time', '3h']], rows: [['REQ-884', 'Laptop refresh · Priya S.', 'Pending', 'y'], ['REQ-883', 'Travel · Sales offsite', 'Approved', 'g'], ['REQ-881', 'Software licence', 'Approved', 'g'], ['REQ-879', 'New hire kit', 'Pending', 'y']] },
    { t: 'AI app', d: 'Add RAG and LLM chat with QuickML, or OCR and object detection with Zia, from the same project.', url: 'assist.acme.com', app: 'Acme Assist', side: ['Chat', 'Documents', 'Receipts', 'Knowledge base', 'Settings'], on: 2, title: 'Receipts read by Zia', src: 'Zia OCR', stats: [['Processed', '1,284'], ['Needs review', '9'], ['Avg. read', '1.2s']], rows: [['receipt_0412.jpg', 'Café Lumière · $18.40', 'Extracted', 'g'], ['receipt_0411.jpg', 'Metro Taxi · $32.10', 'Extracted', 'g'], ['receipt_0410.jpg', 'Blurry image', 'Review', 'y']] },
    { t: 'Marketing site', d: 'Static or Next.js, with edge caching on by default and no bandwidth bill when a launch takes off.', url: 'acme.com', app: 'Acme', side: ['Home', 'Product', 'Pricing', 'Blog', 'Contact'], on: 0, title: 'Launch week traffic', src: 'Edge cache', stats: [['Visitors', '412k'], ['Cache hit rate', '97%'], ['Bandwidth bill', '$0']], chart: [12, 14, 13, 18, 22, 30, 64, 96, 88, 72, 60, 55], rows: [['/launch', 'Next.js · ISR', 'Cached', 'c'], ['/pricing', 'Static', 'Cached', 'c']] },
  ];
  const tabsEl = $('.case-tabs');
  tabsEl.innerHTML = CASES.map((c, i) => `<button class="case-tab" role="tab" id="case-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><span class="t">${c.t}</span><svg class="arr" width="16" height="16"><use href="#i-arrow"/></svg><span class="d"><span>${c.d}</span></span></button>`).join('');
  const caseTabs = $$('.case-tab', tabsEl), main = $('#app-main'), side = $('#app-side'), urlEl = $('#app-url'), casesWrap = $('#cases');
  function renderCase(i) {
    const c = CASES[i];
    side.innerHTML = `<div class="logo"><i></i>${c.app}</div>` + c.side.map((s, j) => `<span class="${j === c.on ? 'on' : ''}">${s}</span>`).join('');
    urlEl.textContent = c.url;
    const max = c.chart ? Math.max(...c.chart) : 0;
    main.innerHTML = `<div class="ttl"><b>${c.title}</b><span class="source-chip">${c.src}</span></div>
      <div class="app-stats">${c.stats.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
      ${c.chart ? `<div class="app-chart">${c.chart.map((v, j) => `<span class="${j >= c.chart.length - 3 ? 'hi' : ''}" style="height:${Math.round((v / max) * 100)}%"></span>`).join('')}</div>` : ''}
      <div class="app-list ui-card">${c.rows.map(([a, b, st, col]) => `<div class="ui-row"><span class="mono" style="font-size:11.5px;color:var(--text)">${a}</span><span style="color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0">${b}</span><span class="st ${col}">${st}</span></div>`).join('')}</div>`;
  }
  let caseIdx = 0, caseTimer;
  function selectCase(i, user) {
    caseIdx = i;
    caseTabs.forEach((t, j) => { t.setAttribute('aria-selected', i === j); t.tabIndex = i === j ? 0 : -1; });
    main.classList.add('out');
    setTimeout(() => { renderCase(i); main.classList.remove('out'); }, reduce ? 0 : 220);
    if (user) { casesWrap.classList.add('paused'); clearInterval(caseTimer); }
    else { const t = caseTabs[i]; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; }
  }
  renderCase(0);
  caseTabs.forEach((t, i) => {
    t.addEventListener('click', () => selectCase(i, true));
    t.addEventListener('keydown', (e) => {
      const k = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (!k) return; e.preventDefault();
      const n = (i + k + CASES.length) % CASES.length; selectCase(n, true); caseTabs[n].focus();
    });
  });
  if (reduce) casesWrap.classList.add('paused');
  else new IntersectionObserver(([e]) => {
    clearInterval(caseTimer);
    if (e.isIntersecting && !casesWrap.classList.contains('paused')) caseTimer = setInterval(() => selectCase((caseIdx + 1) % CASES.length), 7000);
  }, { threshold: 0.35 }).observe(casesWrap);

  /* ================= pricing count-up ================= */
  const countIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      countIO.unobserve(e.target);
      if (reduce) return;
      const el = e.target, end = +el.dataset.count, suffix = el.textContent.replace(/[\d,]/g, '');
      const t0 = performance.now(), dur = 1200;
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))).toLocaleString('en-US') + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.6 });
  $$('[data-count]').forEach((el) => countIO.observe(el));

  /* ================= final CTA ================= */
  (function buildFinal() {
    const svg = $('#final-art'); if (!svg) return;
    const T = ['M0 150 H220 V250 H400', 'M0 440 H180 V330 H400', 'M1440 120 H1220 V250 H1040', 'M1440 480 H1260 V330 H1040', 'M400 0 V70 H560', 'M1040 620 V560 H880'];
    const cols = ['#7DF4FF', '#FFFD99', '#FF4646', '#7DF4FF', '#FFFD99', '#FF4646'];
    const durs = [5.5, 6.5, 6, 7, 4, 4.5];
    let h = T.map((d) => `<path class="tr" d="${d}"/>`).join('') + '<defs><filter id="soft3" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="4"/></filter></defs>';
    if (!reduce) T.forEach((d, i) => {
      const b = (i * 0.8).toFixed(1);
      const anim = `<animateMotion dur="${durs[i]}s" begin="${b}s" repeatCount="indefinite" path="${d}" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.2 1"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.85;1" dur="${durs[i]}s" begin="${b}s" repeatCount="indefinite"/>`;
      h += `<circle r="9" fill="${cols[i]}" opacity="0" filter="url(#soft3)">${anim}</circle><circle r="2.6" fill="${cols[i]}" opacity="0">${anim}</circle>`;
    });
    svg.innerHTML = h;
  })();
  const typed = $('#typed');
  const names = ['your-app', 'acme-store', 'portal', 'launch-week', 'hello-world'];
  const dom = '.onslate.com';
  if (reduce) typed.innerHTML = `<span class="sub">your-app</span><span class="dom">${dom}</span>`;
  else {
    let ni = 0, ci = 0, deleting = false;
    const step = () => {
      const name = names[ni];
      typed.innerHTML = `<span class="sub">${name.slice(0, ci)}</span><span class="dom">${dom}</span>`;
      if (!deleting && ci < name.length) { ci++; setTimeout(step, 90); }
      else if (!deleting) { deleting = true; setTimeout(step, 2200); }
      else if (ci > 0) { ci--; setTimeout(step, 40); }
      else { deleting = false; ni = (ni + 1) % names.length; setTimeout(step, 400); }
    };
    step();
  }
})();
