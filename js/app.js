import { h, $, $$, clear, norm } from './util.js';
import { state, update, load, isPersistent, onChange } from './storage.js';
import { loadAll, D } from './data.js';
import { toast, openDialog } from './ui.js';

const ROUTES = [
  { id: 'inicio', path: '', label: 'Inicio', ico: '🏠', mod: './views/home.js' },
  { id: 'teoria', path: 'teoria', label: 'Teoría', ico: '📘', mod: './views/theory.js' },
  { id: 'glosario', path: 'glosario', label: 'Glosario', ico: '🔤', mod: './views/glossary.js' },
  { id: 'resolver', path: 'resolver', label: 'Cómo resolver', ico: '🧠', mod: './views/solve.js' },
  { id: 'herramientas', path: 'herramientas', label: 'Herramientas', ico: '🧮', mod: './views/tools.js' },
  { id: 'practica', path: 'practica', label: 'Práctica', ico: '✏️', mod: './views/practice.js' },
  { id: 'simulacros', path: 'simulacros', label: 'Simulacros', ico: '⏱️', mod: './views/exams.js' },
  { id: 'videos', path: 'videos', label: 'Vídeos', ico: '🎬', mod: './views/videos.js' },
  { id: 'repaso', path: 'repaso', label: 'Repaso y progreso', ico: '📊', mod: './views/review.js' },
];
const cache = {};
let cleanup = null;

export function parseRoute() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [pathPart, query = ''] = hash.split('?');
  const parts = pathPart.split('/').filter(Boolean).map(decodeURIComponent);
  const params = Object.fromEntries(new URLSearchParams(query));
  return { section: parts[0] || '', parts: parts.slice(1), params, raw: hash };
}
export function go(path) { location.hash = '#/' + path; }
export function setCleanup(fn) { cleanup = fn; }

function buildNav() {
  const nav = $('#sidenav'); clear(nav);
  nav.append(h('div', { class: 'nav-sep' }, 'Estudio'));
  ROUTES.forEach(r => nav.append(h('a', { class: 'nav-link', href: '#/' + r.path, dataset: { r: r.id } }, h('span', { class: 'ico', 'aria-hidden': 'true' }, r.ico), r.label)));
  nav.append(h('div', { class: 'nav-foot' },
    h('p', null, 'Plataforma no oficial. No está afiliada ni respaldada por el IB.'),
    h('p', { id: 'persist' }, ''),
    h('p', null, h('a', { href: '#/repaso/ajustes' }, 'Ajustes, exportar e instalar'))));
}
function setActive(section) {
  $$('.nav-link').forEach(a => { if (a.dataset.r === (ROUTES.find(r => r.path === section)?.id || 'inicio')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}
function closeMenu() { $('#sidenav').classList.remove('open'); $('#scrim').hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); }
function openMenu() { $('#sidenav').classList.add('open'); $('#scrim').hidden = false; $('#menuBtn').setAttribute('aria-expanded', 'true'); $('#sidenav a')?.focus(); }

export function applyTheme() {
  const t = state().theme;
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', (t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)) ? '#0f1b33' : '#16335f');
}
function cycleTheme() {
  const cur = state().theme;
  const dark = cur === 'dark' || (cur === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  update(s => { s.theme = dark ? 'light' : 'dark'; });
  applyTheme(); toast(dark ? 'Tema claro' : 'Tema oscuro');
}

async function render() {
  const r = parseRoute();
  const route = ROUTES.find(x => x.path === r.section) || ROUTES[0];
  if (cleanup) { try { cleanup(); } catch { /* noop */ } cleanup = null; }
  const main = $('#main');
  setActive(route.path); closeMenu();
  try {
    if (!D.loaded) await loadAll();
    const mod = cache[route.id] || (cache[route.id] = await import(route.mod));
    clear(main);
    await mod.render(main, r);
    update(s => { if (r.section !== 'simulacros' || !r.parts.length) s.lastRoute = r.raw; });
    document.title = (route.label === 'Inicio' ? '' : route.label + ' · ') + 'Gestión Empresarial IB | Pruebas 1 y 3';
  } catch (e) {
    console.error(e);
    clear(main);
    main.append(h('div', { class: 'card' }, h('h2', null, 'No se pudo mostrar esta pantalla'), h('p', { class: 'muted' }, 'Detalle técnico: ' + (e && e.message)), h('a', { class: 'btn primary', href: '#/' }, 'Volver al inicio')));
  }
  if (!(r.params && r.params.keep)) { window.scrollTo(0, 0); }
  main.focus({ preventScroll: true });
  $('#persist').textContent = isPersistent() ? '' : '⚠ Almacenamiento no disponible: el progreso no se guardará al cerrar.';
}

export function openSearch() {
  const input = h('input', { type: 'search', placeholder: 'Buscar teoría, términos, glosario, preguntas…', 'aria-label': 'Buscar', autofocus: true });
  const out = h('ul', { class: 'search-res' });
  const run = () => {
    clear(out);
    const q = norm(input.value); if (q.length < 2) return;
    const res = [];
    for (const l of D.lessons) { const hay = norm(l.title + ' ' + JSON.stringify(l.content || '')); if (hay.includes(q)) res.push(['Teoría', l.title, `#/teoria/${l.topic}/${l.id}`]); }
    for (const t of D.terms) if (norm(t.term + ' ' + t.plain).includes(q)) res.push(['Verbo ' + t.oe, t.term, `#/glosario/verbos/${t.id}`]);
    for (const g of D.glossary) if (norm(g.term + ' ' + (g.en || '') + ' ' + g.def).includes(q)) res.push(['Concepto', g.term, `#/glosario/conceptos/${g.id}`]);
    for (const v of D.videos) if (norm(v.title).includes(q)) res.push(['Vídeo', v.title, `#/videos/${v.id}`]);
    for (const m of D.mcq) if (norm(m.stem).includes(q)) res.push(['Pregunta', m.stem.slice(0, 90) + '…', `#/practica?q=${m.id}`]);
    res.slice(0, 40).forEach(([k, t, href]) => out.append(h('li', null, h('a', { href, onclick: () => $('#dlg').close() }, h('span', { class: 'chip' }, k), ' ', t))));
    if (!res.length) out.append(h('li', { class: 'muted' }, 'Sin resultados.'));
  };
  input.addEventListener('input', run);
  openDialog(h('div', null, input, out), { title: 'Buscar' });
  setTimeout(() => input.focus(), 50);
}

async function boot() {
  buildNav(); applyTheme();
  $('#menuBtn').addEventListener('click', () => ($('#sidenav').classList.contains('open') ? closeMenu() : openMenu()));
  $('#scrim').addEventListener('click', closeMenu);
  $('#themeBtn').addEventListener('click', cycleTheme);
  $('#searchBtn').addEventListener('click', openSearch);
  addEventListener('keydown', e => {
    if (e.key === 'Escape') closeMenu();
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') && !$('#dlg').open) { e.preventDefault(); openSearch(); }
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
  addEventListener('hashchange', render);
  try { await loadAll(); } catch (e) { console.error(e); }
  if (!location.hash && load().lastRoute && false) location.hash = '#/' + load().lastRoute;
  await render();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('Hay una versión nueva. Se aplicará al reabrir la app.', 6000); });
      });
    }).catch(() => { /* sin SW */ });
  }
}
boot();
export { ROUTES };
