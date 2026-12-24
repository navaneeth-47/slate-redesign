/* Porcelain · page logic (everything that isn't WebGL) */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  /* shared state read by scenes.js */
  const S = (window.SLATE = window.SLATE || {});
  // hero loop: dust gathers into the Slate logo, git push, it rolls up into a rocket, builds, launches (scenes.js reads this)
  S.HERO = { cycle: 11, lines: [2.2, 3.4, 3.9, 4.4, 5.2, 6.0, 7.2], live: 7.35, exit: 10.6 };
  S.SITES = [{ dom: 'acme-store.onslate.com', fw: 'Next.js 15', pages: 24, secs: 38, sha: '8f3c2a1' }];
  S.heroT0 = performance.now();
  // every hero version (testing): the floating picker swaps S.heroVer, S.HERO and S.SITES
  const OLD = { cycle: 12, lines: [0.4, 1.3, 2.0, 2.6, 3.5, 4.6, 5.3], live: 5.65, exit: 11.2 };
  const ACME = S.SITES[0];
  S.DEMOS = [
    { v: 'v1', name: 'Clay deploy', H: OLD, sites: [ACME] },
    { v: 'v2', name: 'Bead sculpture', H: OLD, sites: [ACME] },
    { v: 'v3', name: 'Code galaxy', H: OLD, sites: [ACME] },
    { v: 'v4', name: 'Site to rocket', H: { cycle: 11, lines: [1.6, 3.2, 3.7, 4.3, 5.0, 6.0, 7.2], live: 7.35, exit: 10.6 },
      sites: [ACME, { dom: 'learnhub.onslate.com', fw: 'Astro 5', pages: 48, secs: 41, sha: 'c41e9b0' }, { dom: 'ops-console.onslate.com', fw: 'React + Vite', pages: 12, secs: 22, sha: '2d7a6f4' }] },
    { v: 'v5', name: 'Slate logo launch (current)', H: S.HERO, sites: S.SITES },
  ];
  S.heroVer = S.DEMOS.length - 1;
  try { const sv = +localStorage.getItem('slate-hero-ver'); if (sv >= 0 && sv < S.DEMOS.length && localStorage.getItem('slate-hero-ver') !== null) S.heroVer = sv; } catch (e) { /* storage blocked */ }
  S.HERO = S.DEMOS[S.heroVer].H; S.SITES = S.DEMOS[S.heroVer].sites;
  S.env = 'dev'; S.mem = 1; S.svc = 0; S.region = 4;
  S.REGIONS = [
    { code: 'US', name: 'United States', lon: -97, lat: 33, dom: 'onslate.com' },
    { code: 'CA', name: 'Canada', lon: -79.4, lat: 43.7, dom: 'onslate.ca' },
    { code: 'EU', name: 'Europe', lon: 4.9, lat: 52.4, dom: 'onslate.eu' },
    { code: 'SA', name: 'Saudi Arabia', lon: 46.7, lat: 24.7, dom: null },
    { code: 'IN', name: 'India', lon: 80.2, lat: 13.1, dom: 'onslate.in' },
    { code: 'JP', name: 'Japan', lon: 139.7, lat: 35.7, dom: null },
    { code: 'AU', name: 'Australia', lon: 151.2, lat: -33.9, dom: 'onslate.au' },
  ];
  // if WebGL never arrives, show the soft placeholders
  setTimeout(() => { if (!document.documentElement.classList.contains('gl-ready')) document.documentElement.classList.add('no-gl'); }, 5000);

  /* ---------- nav ---------- */
  const nav = $('#nav'), prog = $('#progress');
  const onScroll = () => {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    nav.classList.toggle('scrolled', y > 24);
    prog.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- word split + reveal ---------- */
  $$('[data-words]').forEach((el) => {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const inner = document.createElement('span'); inner.textContent = part; inner.style.setProperty('--i', i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    el.classList.add('words');
  });
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal, .words').forEach((el) => io.observe(el));
  requestAnimationFrame(() => { $$('.rise, .hero .words').forEach((el) => el.classList.add('in')); });

  /* ---------- magnetic buttons + spotlight ---------- */
  if (fine && !reduce) {
    $$('.magnet').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        b.style.transform = `translate(${x * 0.18}px, ${y * 0.28}px)`;
        b.style.setProperty('--bx', `${e.clientX - r.left}px`); b.style.setProperty('--by', `${e.clientY - r.top}px`);
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
    document.addEventListener('pointermove', (e) => {
      const c = e.target.closest && e.target.closest('.bc, .pc, .mig');
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
    }, { passive: true });
  }

  /* ---------- toast + copy ---------- */
  const toast = $('#toast');
  let tt;
  const say = (msg) => { toast.textContent = msg; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 1900); };
  async function copyText(text, msg, btn) {
    try { await navigator.clipboard.writeText(text); say(msg); }
    catch { say('Select the text and copy it'); }
    if (btn) { btn.classList.add('done'); setTimeout(() => btn.classList.remove('done'), 1600); }
  }
  $('#copy-agent').addEventListener('click', (e) => copyText($('#agent-text').textContent, 'Prompt copied. Paste it into your coding agent.', e.currentTarget));

  /* ---------- deploy log (shares the 3D hero clock) ---------- */
  const logEl = $('#log');
  let lines = [], livePill = null, shown = -1;
  const logHTML = (x) => [
    ['cmd', '<b>$</b> git push origin main'],
    ['', `Slate · build started · ${x.sha}`],
    ['', `▸ Detected ${x.fw}`],
    ['', '▸ Installing dependencies'],
    ['', `▸ Building ${x.pages} pages`],
    ['ok', `✓ Build complete in ${x.secs}s`],
    ['url', `✓ ${x.dom} <span class="live">Live</span>`],
  ].map(([c, t]) => `<span class="ln ${c}">${t}</span>`).join('');
  const fillLog = (k) => {
    logEl.innerHTML = logHTML(S.SITES[k]);
    lines = $$('.ln', logEl); livePill = $('.live', logEl);
  };
  const tickLog = () => {
    const T = (performance.now() - S.heroT0) / 1000;
    const ph = reduce ? 99 : T % S.HERO.cycle, k = reduce ? 0 : Math.floor(T / S.HERO.cycle) % S.SITES.length;
    if (S.heroVer * 10 + k !== shown) { fillLog(k); shown = S.heroVer * 10 + k; }
    const out = ph > S.HERO.exit && !reduce;
    lines.forEach((l, i) => l.classList.toggle('on', ph >= S.HERO.lines[i] && !out));
    livePill.classList.toggle('on', ph >= S.HERO.live && !out);
  };
  // the log only needs to follow the hero clock while the hero is on screen
  let logOn = true;
  new IntersectionObserver(([e]) => { logOn = e.isIntersecting; }).observe(logEl);
  const logLoop = () => { if (logOn) tickLog(); requestAnimationFrame(logLoop); };
  logLoop();

  /* ---------- hero version picker (testing tool, top right) ---------- */
  {
    const bar = document.createElement('div');
    bar.className = 'hero-pick';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Hero animation version (testing)');
    bar.innerHTML = '<span>hero</span>' + S.DEMOS.map((d, i) => `<button type="button" data-i="${i}" title="${d.v} · ${d.name}" aria-label="${d.v}: ${d.name}">${i + 1}</button>`).join('');
    document.body.append(bar);
    const mark = () => $$('button', bar).forEach((b, i) => { b.classList.toggle('on', i === S.heroVer); b.setAttribute('aria-pressed', String(i === S.heroVer)); });
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const k = +b.dataset.i;
      S.heroVer = k; S.HERO = S.DEMOS[k].H; S.SITES = S.DEMOS[k].sites; S.heroT0 = performance.now();
      try { localStorage.setItem('slate-hero-ver', String(k)); } catch (err) { /* storage blocked */ }
      mark();
    });
    mark();
  }

  /* ---------- marquee (speeds up with scroll velocity) ---------- */
  const row1 = [['Next.js', 'framework'], ['React', 'framework'], ['Vue', 'framework'], ['Nuxt', 'framework'], ['Angular', 'framework'], ['Svelte', 'framework'], ['Astro', 'framework'], ['SolidJS', 'framework'], ['Preact', 'framework'], ['Vite', 'build tool'], ['Slyte', 'by Zoho'], ['Static HTML', 'any site']];
  const row2 = [['Claude Code', 'agent'], ['Cursor', 'agent'], ['GitHub Copilot', 'agent'], ['Codex', 'agent'], ['Gemini', 'agent'], ['Lovable', 'AI builder'], ['Bolt.new', 'AI builder'], ['v0', 'AI builder'], ['GitHub', 'git'], ['GitLab', 'git'], ['Bitbucket', 'git'], ['Catalyst CLI', 'cli']];
  const fill = (el, items) => {
    const html = items.map(([n, k]) => `<span class="chip"><i></i>${n}<span class="k">${k}</span></span>`).join('');
    el.innerHTML = html + html.replace(/class="chip"/g, 'class="chip" aria-hidden="true"');
  };
  const mq = [$('#mq-1'), $('#mq-2')];
  fill(mq[0], row1); fill(mq[1], row2);
  if (!reduce) {
    let x = 0, lastY = scrollY, boost = 0, hover = false;
    $$('.marquee').forEach((m) => { m.addEventListener('pointerenter', () => (hover = true)); m.addEventListener('pointerleave', () => (hover = false)); });
    // widths are measured once (and on resize), and the loop sleeps while the marquee is off screen
    let ws = [], seen = false, raf = 0;
    const measure = () => { ws = mq.map((el) => el.scrollWidth / 2 || 1); };
    const run = () => {
      raf = 0;
      if (!seen) return;
      const dy = scrollY - lastY; lastY = scrollY;
      boost = boost * 0.92 + Math.min(40, Math.abs(dy)) * 0.08;
      x += (hover ? 0.15 : 0.5) + boost * 0.6;
      mq.forEach((el, i) => {
        const w = ws[i], off = x % w;
        el.style.transform = `translate3d(${(i ? off - w : -off).toFixed(1)}px,0,0)`;
      });
      raf = requestAnimationFrame(run);
    };
    measure();
    addEventListener('resize', measure);
    if (document.fonts) document.fonts.ready.then(measure);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; lastY = scrollY; if (seen && !raf) raf = requestAnimationFrame(run); })
      .observe(mq[0].closest('.marquee') || mq[0]);
  }

  /* ---------- workflow steps: click a step (or a label) to switch; scrolling just scrolls ---------- */
  const jsteps = $$('.jstep'), jbar = $('#jbar'), jlabels = $$('.jlabels button');
  S.jStep = 0;
  const setStep = (k) => {
    S.jStep = k;
    jbar.style.transform = `scaleY(${((k + 1) / 3).toFixed(4)})`;
    jsteps.forEach((s, i) => { s.classList.toggle('on', i === k); s.classList.toggle('done', i < k); if (i === k) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current'); });
    jlabels.forEach((b, i) => { b.classList.toggle('on', i === k); b.setAttribute('aria-selected', String(i === k)); });
  };
  jsteps.forEach((s, i) => {
    s.addEventListener('click', (e) => { if (e.target.closest('button, a')) return; setStep(i); });
    s.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === s) { e.preventDefault(); setStep(i); } });
  });
  jlabels.forEach((b, i) => b.addEventListener('click', () => setStep(i)));
  setStep(0);

  /* rollback */
  const deps = $('#deps');
  deps.addEventListener('click', (e) => {
    const b = e.target.closest('.rb'); if (!b) return;
    const row = b.closest('.dep');
    const prod = $('.badge.prod', deps);
    prod.classList.remove('prod'); prod.classList.add('rb'); prod.textContent = 'Roll back'; prod.tabIndex = 0;
    b.classList.remove('rb'); b.classList.add('prod'); b.textContent = 'Production'; b.tabIndex = -1;
    row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash');
    say(`Rolled back to ${$('.sha', row).textContent}. Live in seconds.`);
  });

  /* ---------- features ---------- */
  // domain typing
  const domEl = $('#dom-typed');
  const doms = ['shop.acme.com', 'acme.com', 'docs.acme.com', 'app.acme.io'];
  if (!reduce) {
    let di = 0, ci = doms[0].length, del = true;
    const step = () => {
      const d = doms[di];
      domEl.textContent = d.slice(0, ci) || '​';
      if (del) { if (ci > 0) { ci--; setTimeout(step, 38); } else { del = false; di = (di + 1) % doms.length; setTimeout(step, 250); } }
      else if (ci < doms[di].length) { ci++; setTimeout(step, 85); }
      else { del = true; setTimeout(step, 2600); }
    };
    setTimeout(step, 2600);
  }
  // environment
  const seg = $('.seg'), segBtns = $$('.seg button'), envVals = $$('.env-rows .v');
  S.setEnv = (env) => {
    S.env = env;
    seg.classList.toggle('prod', env === 'prod');
    segBtns.forEach((b) => b.setAttribute('aria-selected', b.dataset.env === env));
    envVals.forEach((v) => { v.classList.remove('swap'); void v.offsetWidth; v.textContent = v.dataset[env]; v.classList.add('swap'); });
  };
  segBtns.forEach((b) => b.addEventListener('click', () => S.setEnv(b.dataset.env)));
  // memory
  const memBtns = $$('.mem button');
  memBtns.forEach((b, i) => b.addEventListener('click', () => {
    S.mem = i;
    memBtns.forEach((x, j) => x.setAttribute('aria-checked', i === j));
  }));

  /* ---------- full stack ---------- */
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
  const list = $('#svc-list'), pre = $('#code-pre'), file = $('#code-file');
  list.innerHTML = SVC.map((s, i) => `<button type="button" role="tab" class="svc" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">
    <span class="si"><svg><use href="#${s.icon}"/></svg></span><span class="st"><b>${s.name}</b><small>${s.desc}</small></span><svg class="chev"><use href="#i-arrow"/></svg></button>`).join('');
  const svcBtns = $$('.svc', list);
  function renderSvc(i) {
    S.svc = i;
    const s = SVC[i];
    svcBtns.forEach((b, j) => { b.setAttribute('aria-selected', i === j); b.tabIndex = i === j ? 0 : -1; });
    file.textContent = s.file;
    pre.innerHTML = s.code.split('\n').map((ln, k) => `<span class="l${s.hl.includes(k + 1) ? ' hl' : ''}" style="--li:${k}">${highlight(ln) || ' '}</span>`).join('');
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
  $('#code-copy').addEventListener('click', (e) => copyText(SVC[S.svc].code, 'Code copied.', e.currentTarget));

  /* ---------- regions ---------- */
  const chipsEl = $('#region-chips'), card = $('#reg-card');
  chipsEl.innerHTML = S.REGIONS.map((g, i) => `<button type="button" role="tab" class="rchip" aria-selected="${i === S.region}"><span class="cc">${g.code}</span>${g.name}</button>`).join('');
  const chips = $$('.rchip', chipsEl);
  S.setRegion = (i, user) => {
    if (i === S.region && !user) return;
    S.region = i;
    chips.forEach((c, j) => c.setAttribute('aria-selected', i === j));
    const g = S.REGIONS[i];
    card.classList.add('out');
    setTimeout(() => {
      $('#rc-name').textContent = g.name;
      $('#rc-dom').textContent = g.dom || 'Catalyst data center';
      $('#rc-text').textContent = `Frontend, functions and data are all served from ${g.name}.`;
      card.classList.remove('out');
    }, reduce ? 0 : 200);
    if (S.onRegion) S.onRegion(i, user);
  };
  chips.forEach((c, i) => c.addEventListener('click', () => S.setRegion(i, true)));

  /* ---------- use cases ---------- */
  const CASES = [
    { t: 'Customer portal', d: 'Let customers track orders and support tickets from Zoho CRM and Zoho Desk, behind Catalyst sign-in.', url: 'portal.acme.com', app: 'Acme Portal', side: ['Overview', 'Orders', 'Tickets', 'Invoices', 'Account'], on: 1, title: 'Your orders', src: 'Zoho CRM', stats: [['Open orders', '4'], ['In transit', '2'], ['Open tickets', '1']], rows: [['SO-20418', 'Standing desk, oak', 'Shipped', 'g'], ['SO-20391', 'Monitor arm ×2', 'Packing', 'y'], ['SO-20377', 'Desk lamp', 'Delivered', 'c'], ['SO-20352', 'Cable tray', 'Delivered', 'c']] },
    { t: 'Finance dashboard', d: 'Show invoices, payments and overdue balances from Zoho Books to the people who need them.', url: 'finance.acme.com', app: 'Acme Finance', side: ['Overview', 'Invoices', 'Payments', 'Customers', 'Reports'], on: 0, title: 'Receivables', src: 'Zoho Books', stats: [['Outstanding', '$48.2k'], ['Overdue', '$6.9k'], ['Paid this month', '$31.5k']], chart: [38, 52, 44, 61, 57, 70, 66, 82, 74, 90, 86, 96], rows: [['INV-1042', 'Northwind Traders', 'Overdue', 'y'], ['INV-1039', 'Blue Harbor Co.', 'Paid', 'g'], ['INV-1037', 'Lumen Labs', 'Sent', 'c']] },
    { t: 'Internal tool', d: 'Build the admin panel your team keeps asking for on Data Store, with roles from Catalyst Authentication.', url: 'admin.acme.com', app: 'Acme Admin', side: ['Dashboard', 'Inventory', 'Requests', 'Users', 'Audit log'], on: 2, title: 'Approval requests', src: 'Data Store', stats: [['Pending', '12'], ['Approved today', '27'], ['Avg. time', '3h']], rows: [['REQ-884', 'Laptop refresh · Priya S.', 'Pending', 'y'], ['REQ-883', 'Travel · Sales offsite', 'Approved', 'g'], ['REQ-881', 'Software licence', 'Approved', 'g'], ['REQ-879', 'New hire kit', 'Pending', 'y']] },
    { t: 'AI app', d: 'Add RAG and LLM chat with QuickML, or OCR and object detection with Zia, from the same project.', url: 'assist.acme.com', app: 'Acme Assist', side: ['Chat', 'Documents', 'Receipts', 'Knowledge base', 'Settings'], on: 2, title: 'Receipts read by Zia', src: 'Zia OCR', stats: [['Processed', '1,284'], ['Needs review', '9'], ['Avg. read', '1.2s']], rows: [['receipt_0412.jpg', 'Café Lumière · $18.40', 'Extracted', 'g'], ['receipt_0411.jpg', 'Metro Taxi · $32.10', 'Extracted', 'g'], ['receipt_0410.jpg', 'Blurry image', 'Review', 'y']] },
    { t: 'Marketing site', d: 'Static or Next.js, with edge caching on by default and no bandwidth bill when a launch takes off.', url: 'acme.com', app: 'Acme', side: ['Home', 'Product', 'Pricing', 'Blog', 'Contact'], on: 0, title: 'Launch week traffic', src: 'Edge cache', stats: [['Visitors', '412k'], ['Cache hit rate', '97%'], ['Bandwidth bill', '$0']], chart: [12, 14, 13, 18, 22, 30, 64, 96, 88, 72, 60, 55], rows: [['/launch', 'Next.js · ISR', 'Cached', 'c'], ['/pricing', 'Static', 'Cached', 'c']] },
  ];
  const tabsEl = $('.case-tabs');
  tabsEl.innerHTML = CASES.map((c, i) => `<button class="case-tab" role="tab" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><span class="t">${c.t}</span><span class="d"><span>${c.d}</span></span><span class="bar"><i></i></span></button>`).join('');
  const caseTabs = $$('.case-tab', tabsEl), main = $('#app-main'), side = $('#app-side'), urlEl = $('#app-url'), casesWrap = $('#cases');
  function renderCase(i) {
    const c = CASES[i];
    side.innerHTML = `<div class="logo"><i></i>${c.app}</div>` + c.side.map((s, j) => `<span class="${j === c.on ? 'on' : ''}">${s}</span>`).join('');
    urlEl.textContent = c.url;
    const max = c.chart ? Math.max(...c.chart) : 0;
    main.innerHTML = `<div class="ttl"><b>${c.title}</b><span class="src">${c.src}</span></div>
      <div class="stats">${c.stats.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
      ${c.chart ? `<div class="chart">${c.chart.map((v, j) => `<span class="${j >= c.chart.length - 3 ? 'hi' : ''}" style="--h:${Math.round((v / max) * 100)}%;--j:${j}"></span>`).join('')}</div>` : ''}
      <div class="rows">${c.rows.map(([a, b, st, col], j) => `<div class="row" style="--j:${j}"><span class="mono">${a}</span><span class="b">${b}</span><span class="pill ${col}">${st}</span></div>`).join('')}</div>`;
  }
  let caseIdx = 0, caseTimer;
  function selectCase(i, user) {
    caseIdx = i;
    caseTabs.forEach((t, j) => { t.setAttribute('aria-selected', i === j); t.tabIndex = i === j ? 0 : -1; });
    main.classList.add('out');
    setTimeout(() => { renderCase(i); main.classList.remove('out'); }, reduce ? 0 : 220);
    if (user) { casesWrap.classList.add('paused'); clearInterval(caseTimer); }
    else { const t = caseTabs[i]; t.classList.remove('run'); void t.offsetWidth; t.classList.add('run'); }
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
    if (e.isIntersecting && !casesWrap.classList.contains('paused')) {
      caseTabs[caseIdx].classList.add('run');
      caseTimer = setInterval(() => selectCase((caseIdx + 1) % CASES.length), 7000);
    }
  }, { threshold: 0.35 }).observe(casesWrap);

  /* ---------- pricing count-up ---------- */
  const countIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    countIO.unobserve(e.target);
    if (reduce) return;
    const el = e.target, end = +el.dataset.count, suffix = el.textContent.replace(/[\d,]/g, '');
    const t0 = performance.now(), dur = 1400;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4))).toLocaleString('en-US') + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), { threshold: 0.6 });
  $$('[data-count]').forEach((el) => countIO.observe(el));

  /* ---------- FAQ: smooth open/close ---------- */
  $$('.faq details').forEach((d) => {
    const sum = $('summary', d), ans = $('.ans', d);
    sum.addEventListener('click', (e) => {
      if (reduce) return;
      e.preventDefault();
      if (d.open) {
        ans.style.height = ans.scrollHeight + 'px';
        requestAnimationFrame(() => { ans.style.height = '0px'; });
        d.classList.add('closing');
        setTimeout(() => { d.open = false; d.classList.remove('closing'); ans.style.height = ''; }, 380);
      } else {
        d.open = true;
        const h = ans.scrollHeight;
        ans.style.height = '0px';
        requestAnimationFrame(() => { ans.style.height = h + 'px'; });
        setTimeout(() => { ans.style.height = ''; }, 400);
      }
    });
  });

  /* ---------- final: typed URL ---------- */
  const typed = $('#typed');
  const names = ['your-app', 'acme-store', 'portal', 'launch-week', 'hello-world'];
  const dom = '.onslate.com';
  if (reduce) typed.innerHTML = `<span class="sub">your-app</span><span class="dom">${dom}</span>`;
  else {
    let ni = 0, ci = 0, del = false;
    const step = () => {
      const n = names[ni];
      typed.innerHTML = `<span class="sub">${n.slice(0, ci)}</span><span class="dom">${dom}</span>`;
      if (!del && ci < n.length) { ci++; setTimeout(step, 90); }
      else if (!del) { del = true; setTimeout(step, 2200); }
      else if (ci > 0) { ci--; setTimeout(step, 40); }
      else { del = false; ni = (ni + 1) % names.length; setTimeout(step, 400); }
    };
    step();
  }
})();
