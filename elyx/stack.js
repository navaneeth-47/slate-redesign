// Isometric slab stack. Used live by the page, and by export-art.mjs to draw the still for the Elyx file.
(function (root) {
  const S = 300, T = 24, R = 22, C = Math.cos(Math.PI / 6);
  const M = `matrix(${C.toFixed(4)},.5,${(-C).toFixed(4)},.5,0,0)`;
  // One visible side of the slab: the lower edge of the rounded top, from its widest point to the front corner, dropped by T.
  const side = (dir) => {
    const pts = [];
    const add = (u, v) => pts.push([(u - v) * C, (u + v) / 2]);
    const arc = (cu, cv, from, to) => { for (let k = 0; k <= 12; k++) { const t = (from + (to - from) * k / 12) * Math.PI / 180; add(cu + R * Math.cos(t), cv + R * Math.sin(t)); } };
    if (dir > 0) { arc(S - R, R, -45, 0); arc(S - R, S - R, 0, 45); } else { arc(R, S - R, 135, 90); arc(S - R, S - R, 90, 45); }
    const f = ([x, y], d) => `${x.toFixed(2)} ${(y + d).toFixed(2)}`;
    return `M${pts.map((p) => f(p, -1)).join('L')}L${pts.reverse().map((p) => f(p, T)).join('L')}Z`;
  };
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const LINKS = [[60, 60], [240, 60], [60, 240], [240, 240]];

  // Artwork on each top face, in a 300 by 300 plane. a = line colour, k = accent.
  const art = {
    slate: (a, k) => `
      <rect x="34" y="34" width="232" height="232" rx="12" fill="none" ${a.s} stroke-width="2.5"/>
      <path d="M34 66H266" ${a.s} stroke-width="2.5"/>
      <circle cx="50" cy="50" r="4" ${a.f}/><circle cx="64" cy="50" r="4" ${a.f}/><circle cx="78" cy="50" r="4" ${a.f}/>
      <rect x="52" y="86" width="118" height="16" rx="4" ${a.f}/><rect x="52" y="112" width="82" height="16" rx="4" ${a.f}/>
      <rect x="52" y="142" width="56" height="20" rx="10" ${k.f}/>
      <rect x="186" y="86" width="62" height="76" rx="8" ${a.f} opacity=".35"/>
      ${range(3).map(i => `<rect x="${52 + i * 68}" y="184" width="58" height="62" rx="7" fill="none" ${a.s} stroke-width="2.5"/>`).join('')}`,
    auth: (a, k) => `
      ${range(3).map(i => `<g transform="translate(40 ${52 + i * 70})"><rect width="220" height="54" rx="12" fill="none" ${a.s} stroke-width="2.5"/>
        <circle cx="28" cy="27" r="13" ${a.f}/><rect x="54" y="14" width="${[86, 66, 98][i]}" height="9" rx="4.5" ${a.f}/><rect x="54" y="31" width="52" height="8" rx="4" ${a.f} opacity=".45"/>
        ${i === 1 ? `<circle cx="194" cy="27" r="13" ${k.f}/><path d="M188 27l4.5 4.5L201 23" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : `<circle cx="194" cy="27" r="11.5" fill="none" ${a.s} stroke-width="2.5"/>`}</g>`).join('')}`,
    functions: (a, k) => `
      ${[[40, 90, 0], [64, 130, 0], [64, 72, 1], [88, 112, 0], [88, 64, 0], [64, 96, 0], [40, 26, 0]].map(([x, w, r], i) => `<rect x="${x}" y="${48 + i * 30}" width="${w}" height="12" rx="6" ${r ? k.f : a.f}/>${i === 1 || i === 3 ? `<rect x="${x + w + 12}" y="${48 + i * 30}" width="34" height="12" rx="6" ${a.f} opacity=".4"/>` : ''}`).join('')}`,
    data: (a, k) => `
      <rect x="36" y="44" width="228" height="212" rx="10" fill="none" ${a.s} stroke-width="2.5"/>
      <path d="M36 86.4H264M36 128.8H264M36 171.2H264M36 213.6H264M100 44V256M182 44V256" ${a.s} stroke-width="2.5"/>
      <rect x="37" y="45" width="226" height="41" ${a.f} opacity=".3"/>
      <rect x="101.5" y="130" width="79" height="40" ${k.f}/>
      ${range(4).map(i => `<rect x="50" y="${103 + i * 42.4}" width="32" height="8" rx="4" ${a.f}/><rect x="196" y="${103 + i * 42.4}" width="${[46, 34, 50, 28][i]}" height="8" rx="4" ${a.f} opacity=".55"/>`).join('')}`,
    storage: (a, k) => range(9).map(i => {
      const x = 38 + (i % 3) * 78, y = 38 + Math.floor(i / 3) * 78;
      return i === 4 ? `<rect x="${x}" y="${y}" width="68" height="68" rx="10" ${k.f}/>`
        : `<rect x="${x}" y="${y}" width="68" height="68" rx="10" fill="none" ${a.s} stroke-width="2.5"/>${i % 2 ? `<path d="M${x + 10} ${y + 54}l18-22 12 13 8-9 12 18z" ${a.f} opacity=".6"/>` : `<rect x="${x + 14}" y="${y + 20}" width="40" height="7" rx="3.5" ${a.f}/><rect x="${x + 14}" y="${y + 36}" width="26" height="7" rx="3.5" ${a.f} opacity=".5"/>`}`;
    }).join(''),
    ai: (a, k) => {
      const L = [[60, [80, 150, 220]], [150, [50, 116, 184, 250]], [240, [110, 190]]];
      let s = '';
      for (let i = 0; i < 2; i++) for (const y1 of L[i][1]) for (const y2 of L[i + 1][1]) s += `<path d="M${L[i][0]} ${y1}L${L[i + 1][0]} ${y2}" ${a.s} stroke-width="1.6" opacity=".55"/>`;
      L.forEach(([x, ys], i) => ys.forEach((y, j) => s += `<circle cx="${x}" cy="${y}" r="14" ${i === 1 && j === 1 ? k.f : a.f}/>`));
      return s;
    },
  };
  const order = ['slate', 'auth', 'functions', 'data', 'storage', 'ai'];

  // paint(role) returns the attribute text for a role: face, art, left, right, accent, link.
  function slab(id, i, paint, gap) {
    const a = { f: paint.fill('art'), s: paint.stroke('art') }, k = { f: paint.fill('accent') };
    const rise = i > 0 ? `<g class="links">${LINKS.map(([u, v]) => {
      const x = (u - v) * C, y = (u + v) / 2;
      return `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${y}" y2="${y - gap + T}" ${paint.stroke('link')} stroke-width="2" stroke-dasharray="3 7" stroke-linecap="round"/>`;
    }).join('')}</g>` : '';
    return `<g class="slab" data-id="${id}"><g class="body">
      <path ${paint.fill('left')} d="${side(-1)}"/><path ${paint.fill('right')} d="${side(1)}"/>
    </g><g transform="${M}"><rect class="face" width="${S}" height="${S}" rx="${R}" ${paint.fill('face')}/><g class="art">${art[id](a, k)}</g></g>${rise}</g>`;
  }
  const live = { fill: (r) => `style="fill:var(--${r})"`, stroke: (r) => `style="stroke:var(--${r})"` };
  root.SlateStack = { S, T, C, order, slab, live };
})(typeof window === 'undefined' ? globalThis : window);
