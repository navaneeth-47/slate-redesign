/* Page version switcher (testing tool). Shared by all three versions of the page:
   1 · dark (site/), 2 · porcelain (porcelain/), 3 · elyx (elyx/), 4 · glass (glass/), 5 · orbit (orbit/), 6 · layers (layers/), 7 · ai (ai/), 8 · ai light (ai-light/).
   Every new version of the page gets an entry in PAGES below.
   Include with <script src="../page-switch.js" data-top="84"></script>; data-top sets the
   distance from the top of the window, so it can sit under other floating bars. */
(() => {
  const me = document.currentScript;
  const base = new URL('./', me.src);
  const top = +(me.dataset.top || 84);
  const PAGES = [
    { dir: 'site', name: 'dark', title: 'v1 · the original dark Catalyst design' },
    { dir: 'porcelain', name: 'porcelain', title: 'v2 · light Porcelain bead sculptures' },
    { dir: 'elyx', name: 'elyx', title: 'v3 · the Elyx design (Catalyst Slate landing)' },
    { dir: 'glass', name: 'glass', title: 'v4 · hero only: a store goes live, then callouts show the backend behind each part' },
    { dir: 'orbit', name: 'orbit', title: 'v5 · hero only: any source, any framework, into one Slate console' },
    { dir: 'layers', name: 'layers', title: 'v6 · hero only: the backend is one layer down, as a lit 3D stack' },
    { dir: 'ai', name: 'ai', title: 'v7 · hero only: the AI-native cloud, with a services rail' },
    { dir: 'ai-light', name: 'ai light', title: 'v8 · v7 in light mode, the page tinting toward each service' },
  ];
  const cur = PAGES.findIndex((p) => location.pathname.includes('/' + p.dir + '/'));

  const css = document.createElement('style');
  css.textContent = `
.pg-switch { position: fixed; top: ${top}px; right: 16px; z-index: 60; display: flex; align-items: center; gap: 2px; padding: 4px; border-radius: 999px;
  background: rgba(251, 251, 250, 0.94); box-shadow: 0 1px 2px rgba(20, 21, 24, 0.12), 0 6px 18px rgba(20, 21, 24, 0.14); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  font: 500 12px/1 ui-monospace, SFMono-Regular, Menlo, monospace; color: #141518; }
.pg-switch > span { padding: 0 8px 0 10px; font-size: 11px; color: #8a8d93; white-space: nowrap; }
.pg-switch > span b { font-weight: 500; color: #141518; white-space: pre; }
.pg-switch a { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; color: #5b5e64; text-decoration: none; transition: background-color 0.25s, color 0.25s; }
.pg-switch a:hover:not(.on) { color: #141518; background: rgba(20, 21, 24, 0.07); }
.pg-switch a.on { background: #141518; color: #fff; }
.pg-switch a:focus-visible { outline: 2px solid #3d5afe; outline-offset: 2px; }
@media (max-width: 640px) { .pg-switch { top: ${top - 6}px; right: 10px; } .pg-switch > span b { display: none; } }`;
  document.head.append(css);

  const nav = document.createElement('nav');
  nav.className = 'pg-switch';
  nav.setAttribute('aria-label', 'Page version (testing)');
  nav.innerHTML = `<span>page version</span>` +
    PAGES.map((p, i) => `<a href="${new URL(p.dir + '/', base).href}" title="${p.title}"${i === cur ? ' class="on" aria-current="page"' : ''}>${i + 1}</a>`).join('');
  const add = () => document.body.append(nav);
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();
