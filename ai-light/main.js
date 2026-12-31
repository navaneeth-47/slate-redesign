/* v8 (ai-light/) · hero only. Forked from v7 (ai/main.js) so the light version can carry its own icons and motion.
   1. A slow liquid light field (one WebGL fragment shader): soft blue arcs that breathe and drift.
   2. The services rail: the centred item tells the story above it. Wheel down moves right,
      wheel up moves left; click, arrow keys or a swipe bring any service to the centre. */
(() => {
  const $ = (q) => document.querySelector(q);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LIGHT = document.documentElement.dataset.theme === "light"; // v8 sets data-theme="light"

  /* ---------- 1 · Liquid light field ---------- */
  const cv = $('#bg');
  const gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  let draw = () => {};
  if (gl) {
    const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    const fs = `precision highp float;
uniform vec2 R;uniform float T;uniform float K;
uniform vec2 C;     // centre of the rail (the selected circle), in canvas pixels
uniform float P;    // seconds since the rail last landed on a service
uniform vec3 G;     // the centred service's tint (eased in JS, so colour changes are gradual)
uniform float M;    // 0 = dark (v7), 1 = light (v8)
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 uv=(gl_FragCoord.xy-vec2(.5*R.x,.02*R.y))/R.y;      // the swirl sits low, under the rail
  vec2 c=(gl_FragCoord.xy-C)/R.y;                           // from the selected circle
  float rr=length(c*vec2(.9,1.));
  float t=T*.06;
  // liquid warp: two slow octaves of noise bend the rings
  vec2 q=uv+.06*vec2(n(uv*2.2+t),n(uv*2.2-t+4.))-.03;
  float d=length(q*vec2(.82,1.)),a=atan(q.y,q.x);
  float w=d+.045*sin(a*2.+t*1.7)+.025*sin(a*5.-t*1.3+d*3.);
  // the landing wave (as before, at lower strength): a hairline ring with a soft halo, travelling out from the selected circle
  float front=P*.62, life=exp(-P*.95);
  float hair=exp(-pow((rr-front)*38.,2.))*life*smoothstep(.08,.16,rr);
  float wave=exp(-pow((rr-front)*6.,2.))*life;
  float ring=pow(.5+.5*sin(w*7.5-t*2.2),7.);                 // thin bands
  float body=pow(.5+.5*sin(w*7.5-t*2.2-.9),2.)*.35;          // their soft trailing light
  float side=smoothstep(.15,.9,abs(cos(a*.5+.35)));          // brighter on the flanks, like light on glass
  float fade=smoothstep(1.6,.35,d)*smoothstep(.06,.4,d);
  float arcs=(ring*.55+body)*fade*side*K*(1.+1.1*wave);       // the arcs lift a little as the swell passes
  // always-on: very faint ripples rolling out from the centre, warped a little like liquid
  float rip=rr+.012*n(c*6.+t*3.);
  float ripple=pow(.5+.5*sin(rip*22.-T*.55),10.)*smoothstep(1.,.12,rr)*smoothstep(.06,.22,rr);
  float bloom=exp(-rr*rr*40.)*exp(-P*2.2);
  float lift=smoothstep(.9,0.,length(uv-vec2(0.,.55)));     // the space behind the headline
  vec3 col;
  if(M<.5){
    vec3 ice=mix(vec3(.36,.6,.9),G,.35);
    col=vec3(.006,.012,.045)+ice*arcs+ice*ripple*.022;
    col+=G*(hair*.16+wave*.035+bloom*.1);
    col+=vec3(.05,.09,.16)*lift*.5;
  }else{
    // light: paper washed with the service's colour, arcs as soft tinted shade
    vec3 paper=vec3(.972,.978,.99);
    vec3 wash=mix(paper,mix(paper,G,.55),.07+.06*smoothstep(1.3,0.,rr));
    vec3 ink=mix(G,vec3(.55,.62,.75),.35);
    col=mix(wash,ink,arcs*.16);
    col=mix(col,ink,ripple*.03);
    col=mix(col,mix(paper,G,.5),hair*.22+wave*.06+bloom*.12);
    col=mix(col,vec3(1.),lift*.45);
  }
  col+=(h(gl_FragCoord.xy+T)-.5)/255.;                        // dither, no banding
  gl_FragColor=vec4(col,1.);}`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (k) => gl.getUniformLocation(pr, k);
    const uR = U('R'), uT = U('T'), uK = U('K'), uC = U('C'), uP = U('P'), uG = U('G'), uM = U('M');
    let dpr = 1;
    const fit = () => {
      dpr = Math.min(devicePixelRatio, 1.5); // the field is soft, so it can render below full resolution
      cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
      gl.viewport(0, 0, cv.width, cv.height);
    };
    new ResizeObserver(fit).observe(cv); fit();
    // cx, cy: the rail centre in CSS pixels from the canvas's top-left
    draw = (t, k, cx, cy, p, g) => {
      gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, t); gl.uniform1f(uK, k);
      gl.uniform2f(uC, cx * dpr, cv.height - cy * dpr); gl.uniform1f(uP, p); gl.uniform3f(uG, g[0], g[1], g[2]); gl.uniform1f(uM, LIGHT ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  /* ---------- 2 · Services rail ---------- */
  const I = {
    star: '<path fill="url(#starfill)" d="M12 1.5c.9 5.6 3 8.1 10.5 10.5C15 14.4 12.9 16.9 12 22.5 11.1 16.9 9 14.4 1.5 12 9 9.6 11.1 7.1 12 1.5z"/><defs><radialGradient id="starfill" cx="50%" cy="45%" r="55%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#C9ECFF"/><stop offset="1" stop-color="#5FB4F5"/></radialGradient></defs>',
    // one icon family: 24px grid, 1.5 stroke, round joins, no fills, two or three strokes each
    slate: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 9.5h17"/><path d="M7 14h5"/>',
    functions: '<path d="m8.5 7.5-4.5 4.5 4.5 4.5"/><path d="m15.5 7.5 4.5 4.5-4.5 4.5"/><path d="m13 5.5-2 13"/>',
    data: '<ellipse cx="12" cy="6.5" rx="6.5" ry="2.5"/><path d="M5.5 6.5v11c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-11"/><path d="M5.5 12c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5"/>',
    stratus: '<path d="M7.5 18.5a4 4 0 0 1-.6-7.96 5.5 5.5 0 0 1 10.7 1.2A3.4 3.4 0 0 1 17 18.5z"/>',
    auth: '<path d="M12 3.5 5.5 6v5.3c0 4 2.7 7.3 6.5 8.7 3.8-1.4 6.5-4.7 6.5-8.7V6z"/><path d="m9.2 12 2 2 3.6-3.8"/>',
    zia: '<rect x="7" y="7" width="10" height="10" rx="2.5"/><path d="M10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5"/>',
    appsail: '<path d="m12 3.5 7.5 4.25v8.5L12 20.5l-7.5-4.25v-8.5z"/><path d="M4.5 7.75 12 12l7.5-4.25M12 12v8.5"/>',
    signals: '<path d="M3.5 12h4l2-5.5 4.5 11 2-5.5h4.5"/>',
    cache: '<path d="M13 3.5 6 13h5.5l-1 7.5L17.5 11H12z"/>',
    jobs: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  };
  const ITEMS = [
    { id: 'cache', name: 'Cache', eyebrow: 'Cache', title: ['Answers in', 'milliseconds'], sub: 'In-memory key-value storage with expiry, for sessions and hot data.' },
    { id: 'signals', name: 'Signals', eyebrow: 'Signals', title: ['Events that', 'connect everything'], sub: 'Route events between your apps, functions and webhooks.' },
    { id: 'auth', name: 'Authentication', eyebrow: 'Authentication', title: ['Sign-in,', 'already built'], sub: 'Users, roles and sessions for the people using your app.' },
    { id: 'functions', name: 'Functions', eyebrow: 'Functions', title: ['Backend logic,', 'no servers'], sub: 'APIs and jobs that scale on demand. 25,000 GB-seconds free every month.' },
    { id: 'slate', name: 'Slate', eyebrow: 'Slate', title: ['Frontends, live', 'in one push'], sub: 'Deploy any framework from Git, the CLI or your coding agent.' },
    { id: 'star', name: 'Catalyst AI', eyebrow: 'Catalyst', title: ['The AI-native cloud', 'for agent-built apps'], sub: 'Your coding agent builds it. Catalyst hosts, runs and scales it, in one project.', star: true },
    { id: 'data', name: 'Data Store', eyebrow: 'Data Store', title: ['Your data,', 'ready to query'], sub: 'Relational tables with ZCQL, and NoSQL beside them.' },
    { id: 'stratus', name: 'Stratus', eyebrow: 'Stratus', title: ['Every file,', 'stored and served'], sub: 'Object storage for uploads, images and documents. 5 GB free.' },
    { id: 'zia', name: 'Zia and QuickML', eyebrow: 'Zia and QuickML', title: ['Intelligence,', 'on tap'], sub: 'OCR, text analytics, predictions and hosted language models.' },
    { id: 'appsail', name: 'AppSail', eyebrow: 'AppSail', title: ['Run any server,', 'your way'], sub: 'Managed runtimes or your own container, for long-running apps.' },
    { id: 'jobs', name: 'Job Scheduling', eyebrow: 'Job Scheduling', title: ['Work that', 'runs on time'], sub: 'Cron and background jobs, without a scheduler to look after.' },
  ];
  // each service lands with its own faint tint, all inside the ice-blue family
  const TINT = { star: [.55, .82, 1], slate: [.45, .74, 1], functions: [.64, .56, 1], data: [.34, .86, .9], stratus: [.5, .8, 1], auth: [.72, .62, 1],
    zia: [.78, .66, 1], appsail: [.4, .7, 1], signals: [.56, .66, 1], cache: [.38, .9, .94], jobs: [.6, .72, 1] };
  // v8 (light): a wider palette, so the whole page shifts colour a little with each service
  const TINT_LIGHT = { star: [.36, .52, .98], slate: [.2, .52, .96], functions: [.54, .38, .96], data: [.05, .62, .6], stratus: [.12, .62, .92], auth: [.94, .52, .24],
    zia: [.86, .34, .68], appsail: [.22, .46, .86], signals: [.42, .44, .96], cache: [.06, .68, .5], jobs: [.96, .6, .16] };
  // blended 40% toward a neutral slate, so the colour reads as a hint rather than a theme
  if (LIGHT) for (const k in TINT_LIGHT) TINT[k] = TINT_LIGHT[k].map((v, j) => v * 0.6 + [.46, .53, .68][j] * 0.4);
  // the tint eases toward the centred service, and the page reads it as --tint for accents
  const tint = [...TINT.star], rootStyle = document.documentElement.style;
  const ease = (to) => {
    for (let k = 0; k < 3; k++) tint[k] += (to[k] - tint[k]) * (still ? 1 : 0.045);
    rootStyle.setProperty("--tint", tint.map((v) => Math.round(v * 255)).join(" "));
  };
  const N = ITEMS.length, HOME = ITEMS.findIndex((x) => x.star);
  const rail = $('#rail');
  const els = ITEMS.map((it, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'item' + (it.star ? ' star' : ''); b.setAttribute('role', 'option');
    b.setAttribute('aria-label', it.name);
    b.innerHTML = `<span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">${I[it.id]}</svg></span><span class="tag">${it.name}</span>`;
    b.addEventListener('click', () => { go(nearest(i)); touched(); });
    // a slight magnetic pull of the icon toward the pointer
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty('--mx', (((e.clientX - r.left) / r.width - 0.5) * 10).toFixed(1) + 'px');
      b.style.setProperty('--my', (((e.clientY - r.top) / r.height - 0.5) * 10).toFixed(1) + 'px');
    });
    b.addEventListener('pointerleave', () => { b.style.setProperty('--mx', '0px'); b.style.setProperty('--my', '0px'); });
    // outline icons draw themselves in when they land (pathLength 1 lets CSS animate any shape the same way)
    if (!it.star) b.querySelectorAll("svg path, svg rect, svg circle, svg ellipse").forEach((s) => s.setAttribute("pathLength", "1"));
    rail.appendChild(b); return b;
  });
  // counter and arrows under the rail
  const idxEl = $('#idx'), bar = $('#bar'), nav = $('.nav'), frameEl = $('.frame'), hero = $('.hero');
  $('#total').textContent = String(N).padStart(2, '0');
  $('#prev').addEventListener('click', () => { go(target - 1); touched(); });
  $('#next').addEventListener('click', () => { go(target + 1); touched(); });
  let didTouch = false;
  // autoplay: the rail moves on by itself a short while after each landing (gapFor). It holds while the pointer is on the rail,
  // for a few seconds after the visitor scrolls, clicks or uses the keys, and whenever the pause button is on.
  const HOLD = 4; // the wait before moving on is per service: gapFor(i), defined with the proofs
  let auto = !still, holdUntil = 0, hovering = false;
  const touched = () => {
    holdUntil = performance.now() / 1000 + HOLD;
    if (!didTouch) { didTouch = true; document.documentElement.classList.add('touched'); }
  };
  const playBtn = $('#play');
  const setAuto = (on) => {
    auto = on; playBtn.classList.toggle('paused', !on);
    playBtn.setAttribute('aria-label', on ? 'Pause autoplay' : 'Play autoplay');
  };
  playBtn.addEventListener('click', () => setAuto(!auto));
  setAuto(auto);
  rail.addEventListener('pointerenter', () => { hovering = true; });
  rail.addEventListener('pointerleave', () => { hovering = false; });
  // a soft spotlight on the frame that follows the pointer
  addEventListener('pointermove', (e) => {
    const r = frameEl.getBoundingClientRect();
    frameEl.style.setProperty('--cx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
    frameEl.style.setProperty('--cy', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    // depth: the copy drifts a few pixels against the pointer
    hero.style.setProperty('--px', ((e.clientX / innerWidth - 0.5) * -6).toFixed(2) + 'px');
    hero.style.setProperty('--py', ((e.clientY / innerHeight - 0.5) * -4).toFixed(2) + 'px');
  }, { passive: true });

  // the rail loops: positions are offsets from the centre, wrapped into (-N/2, N/2]
  let pos = HOME, target = HOME, shown = -1, idle = 0;
  const wrap = (x) => ((x % N) + N) % N;
  const off = (i) => { let d = wrap(i - pos + N / 2) - N / 2; return d; };
  const nearest = (i) => target + (wrap(i - target + N / 2) - N / 2);
  const go = (t) => { target = Math.round(t); };

  const sp = () => (els[0]?.offsetWidth || 120) * 1.24; // spacing follows the circle size set in CSS
  // the landing pulse travels out at the same speed as the shader's front (.62 canvas-heights a second)
  let pulseAt = -9, landed = -1;
  const PULSE_SPEED = 0.62, PULSE_LIFE = 0.95;
  const hitAt = (dist, p, h) => Math.exp(-Math.pow((dist - p * PULSE_SPEED * h) / (h * 0.11), 2)) * Math.exp(-p * PULSE_LIFE);
  function layout(p, h) {
    const S = sp();
    els.forEach((el, i) => {
      const d = off(i), a = Math.abs(d);
      const x = d * S + Math.sign(d) * Math.min(a, 1) * S * 0.28;   // room on both sides of the big centre
      const s = a < 1 ? 1.6 - 0.6 * a : Math.max(0.78, 1 - (a - 1) * 0.08);
      const o = a > 4.6 ? 0 : Math.min(1, 1.15 - (a - 1) * 0.22);
      el.style.transform = `translate3d(${x.toFixed(1)}px,0,0) scale(${s.toFixed(3)})`;
      el.style.opacity = o.toFixed(3);
      el.style.zIndex = String(10 - Math.round(a));
      el.tabIndex = a < 0.5 ? 0 : -1;
      // each neighbour catches the glow as the pulse front passes it
      el.style.setProperty('--hit', a < 0.5 ? '0' : hitAt(Math.abs(x), p, h).toFixed(3));
    });
  }

  // copy above the rail follows the centred item
  const eyebrow = $('#eyebrow'), title = $('#title'), sub = $('#sub');
  let swapT = 0;
  function tell(i) {
    const it = ITEMS[i];
    els.forEach((el, j) => { el.classList.toggle('on', j === i); el.setAttribute('aria-selected', j === i); });
    [eyebrow, title, sub].forEach((el) => el.classList.add('swap-out'));
    clearTimeout(swapT);
    swapT = setTimeout(() => {
      eyebrow.textContent = it.eyebrow;
      title.innerHTML = it.title.map((l) => `<span>${l}</span>`).join('');
      sub.textContent = it.sub;
      [eyebrow, title, sub].forEach((el) => el.classList.remove('swap-out'));
    }, still ? 0 : 220);
  }

  // wheel: down moves right (next), up moves left (previous); a pause snaps to the nearest service
  addEventListener('wheel', (e) => {
    e.preventDefault();
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    target += Math.max(-1.2, Math.min(1.2, d / 260));
    clearTimeout(idle); idle = setTimeout(() => go(target), 140); touched();
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { go(target + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { go(target - 1); e.preventDefault(); }
    if (e.key === "Home") go(nearest(HOME));
    if (e.key.startsWith("Arrow")) touched();
  });
  // touch: a horizontal swipe on the rail
  let tx = null, t0 = 0;
  rail.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; t0 = target; }, { passive: true });
  rail.addEventListener('touchmove', (e) => { if (tx !== null) target = t0 - (e.touches[0].clientX - tx) / sp(); }, { passive: true });
  rail.addEventListener('touchend', () => { tx = null; go(target); });

  /* ---------- Proof strip: one line that shows the centred service at work ----------
     Parts appear at data-at seconds after landing. data-type types its text out, data-count counts up to a number.
     The values are illustrations of each service, not live data. */
  const PROOFS = {
    star: '<span class="ask" aria-hidden="true">✦</span><span class="ty" data-type="Build a store with sign-in, an orders API and a database" data-at=".3" data-speed="40"></span><span class="caret"></span><span class="chip ok" data-at="3.25">Running on Catalyst</span>',
    slate: '<span class="ty" data-type="git push" data-at=".1"></span><span class="ar" data-at=".45">→</span><span class="mut" data-at=".5">Building</span><span class="bar" data-at=".55"><i style="--to:100%"></i></span><span class="chip ok" data-at="1.35">Live · aurora.onslate.com</span>',
    functions: '<span class="ty" data-type="GET /server/orders" data-at=".1"></span><span class="ar" data-at=".7">→</span><span class="chip ok" data-at=".85">200</span><span class="mut" data-at="1" data-count="38" data-suffix=" ms"></span>',
    data: '<span class="ty" data-type="SELECT * FROM Orders" data-at=".1"></span><span class="ar" data-at=".8">→</span><span class="rows" data-at=".9"><i></i><i></i><i></i></span><span class="mut" data-at="1.3">3 rows</span>',
    stratus: '<span class="ty" data-type="hero.jpg" data-at=".1"></span><span class="bar" data-at=".4"><i style="--to:100%"></i></span><span class="mut" data-at=".45" data-count="2.4" data-dec="1" data-suffix=" MB"></span><span class="chip ok" data-at="1.3">Stored</span>',
    auth: '<span class="av" data-at=".1">M</span><span class="ty" data-type="maya@aurora.studio" data-at=".2"></span><span class="ar" data-at="1">→</span><span class="chip ok" data-at="1.15">Signed in</span>',
    zia: '<span class="ty" data-type="“Love the glaze”" data-at=".1"></span><span class="ar" data-at=".7">→</span><span class="bar" data-at=".8"><i style="--to:92%"></i></span><span class="chip ok" data-at="1.3">Positive 92%</span>',
    appsail: '<span class="ty" data-type="node server.js" data-at=".1"></span><span class="ar" data-at=".7">→</span><span class="pulse" data-at=".85"></span><span class="mut" data-at=".9">Running on port 9000</span>',
    signals: '<span class="ty" data-type="order.created" data-at=".1"></span><span class="ar" data-at=".65">→</span><span class="rows" data-at=".75"><i></i><i></i><i></i></span><span class="mut" data-at="1.2">3 targets notified</span>',
    cache: '<span class="ty" data-type="GET session:42" data-at=".1"></span><span class="ar" data-at=".7">→</span><span class="chip ok" data-at=".85">HIT</span><span class="mut" data-at="1" data-count="0.8" data-dec="1" data-suffix=" ms"></span>',
    jobs: '<span class="ty" data-type="every day at 09:00" data-at=".1"></span><span class="ar" data-at=".8">→</span><span class="mut" data-at=".9">next run in 14 h</span><span class="chip ok" data-at="1.25">Scheduled</span>',
  };
  // on the star, the prompt lights up each service it asks for as the words are typed
  const CALLS = [['store', 'slate'], ['sign-in', 'auth'], ['orders API', 'functions'], ['database', 'data']];
  const proofEl = $('#proof');
  let proofTimers = [];
  const later = (s, fn) => proofTimers.push(setTimeout(fn, still ? 0 : s * 1000));
  function clearProof() {
    proofTimers.forEach(clearTimeout); proofTimers = [];
    proofEl.classList.remove('in');
    els.forEach((e) => e.classList.remove('called'));
  }
  function callFor(txt) {
    CALLS.forEach(([w, id]) => { if (txt.includes(w)) els[ITEMS.findIndex((x) => x.id === id)].classList.add('called'); });
  }
  function showProof(i) {
    clearProof();
    const it = ITEMS[i];
    proofEl.className = 'proof' + (it.star ? ' ask-mode' : '');
    proofEl.innerHTML = PROOFS[it.id];
    requestAnimationFrame(() => proofEl.classList.add('in'));
    proofEl.querySelectorAll('[data-at]').forEach((el) => {
      const at = +el.dataset.at;
      later(at, () => el.classList.add('on'));
      if (el.dataset.type) {
        const txt = el.dataset.type, sp = +(el.dataset.speed || 32) / 1000;
        for (let k = 1; k <= txt.length; k++) later(at + k * sp, () => { el.textContent = txt.slice(0, k); if (it.star) callFor(el.textContent); });
      }
      if (el.dataset.count) {
        const to = +el.dataset.count, dec = +(el.dataset.dec || 0), suf = el.dataset.suffix || '';
        for (let k = 0; k <= 12; k++) later(at + k * 0.035, () => { el.textContent = (to * k / 12).toFixed(dec) + suf; });
      }
    });
  }
  // the prompt needs longer to read than a one-line proof
  const gapFor = (i) => (ITEMS[i].star ? 4.8 : 2.6);

  const start = performance.now();
  function frame(now) {
    const time = (now - start) / 1000;
    pos += (target - pos) * (still ? 1 : 0.12);
    if (Math.abs(target - pos) < 0.0005) pos = target;
    const c = wrap(Math.round(pos));
    if (c !== shown) {
      clearProof();
      shown = c; tell(c);
      // the counter rolls: the new number slides up into place
      idxEl.innerHTML = `<span>${String(c + 1).padStart(2, "0")}</span>`;
      bar.style.transform = `scaleX(${((c + 1) / N).toFixed(3)})`;
    }
    // landed: the rail has settled on a service it was not already resting on
    if (Math.abs(target - pos) < 0.02 && c !== landed) {
      landed = c; pulseAt = time;
      els.forEach((el, j) => el.classList.toggle('landed', j === c));
      // the ring around the pause button fills over the gap, so the next move is never a surprise
      showProof(c);
      playBtn.style.setProperty('--gap', gapFor(c) + 's');
      playBtn.classList.remove('tick'); void playBtn.offsetWidth; playBtn.classList.add('tick');
    }
    // move on by itself once the gap has passed since the last landing
    if (auto && !hovering && !document.hidden && now / 1000 > holdUntil && c === landed && Math.abs(target - pos) < 0.02 && time - pulseAt > gapFor(c)) go(target + 1);
    const p = still ? 9 : time - pulseAt;
    // the rail centre, relative to the canvas, is where the pulse starts
    const fr = cv.getBoundingClientRect(), rr = rail.getBoundingClientRect();
    const cx = rr.left + rr.width / 2 - fr.left, cy = rr.top + rr.height / 2 - fr.top, h = fr.height;
    layout(p, h);
    // the nav pill and the frame's edge glint when the front reaches them
    const nr = nav.getBoundingClientRect();
    nav.style.setProperty('--hit', hitAt(Math.hypot(nr.left + nr.width / 2 - fr.left - cx, nr.top + nr.height / 2 - fr.top - cy), p, h).toFixed(3));
    frameEl.style.setProperty('--hit', hitAt(Math.hypot(fr.width / 2, cy), p, h).toFixed(3));
    ease(TINT[ITEMS[shown].id]);
    draw(still ? 30 : time, 1, cx, cy, p, tint);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
