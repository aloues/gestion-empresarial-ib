// Utilidades comunes (sin dependencias del DOM salvo h/rich, que solo se llaman en navegador)
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'text') el.textContent = v;
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
  }
  appendKids(el, kids);
  return el;
}
export function appendKids(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
  return el;
}

// Texto enriquecido: **negrita** y *cursiva* (nunca HTML)
export function rich(str) {
  const frag = document.createDocumentFragment();
  if (str === null || str === undefined) return frag;
  const parts = String(str).split(/(\*\*[^*]+?\*\*|\*[^*\s][^*]*?\*)/g);
  for (const p of parts) {
    if (!p) continue;
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) frag.append(h('strong', null, p.slice(2, -2)));
    else if (p.startsWith('*') && p.endsWith('*') && p.length > 2) frag.append(h('em', null, p.slice(1, -1)));
    else frag.append(document.createTextNode(p));
  }
  return frag;
}
export function plain(str) {
  return String(str ?? '').replace(/\*\*/g, '').replace(/\*/g, '');
}
export const rp = (str, cls) => h('p', cls ? { class: cls } : null, rich(str));

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function pick(arr, rnd = Math.random) { return arr[Math.floor(rnd() * arr.length)]; }

export function norm(s) {
  return String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
export function slug(s) { return norm(s).replace(/\s+/g, '-'); }

export const nf = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });
export function fmt(n, d = 2) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('es-PE', { maximumFractionDigits: d, minimumFractionDigits: 0 }).format(n);
}
export function fmtMoney(n, cur = 'S/') {
  if (!Number.isFinite(n)) return '—';
  const s = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 }).format(Math.abs(n));
  return (n < 0 ? '−' : '') + cur + ' ' + s;
}
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export function wordCount(t) { return (String(t || '').trim().match(/\S+/g) || []).length; }
export function mmss(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
export function debounce(fn, ms = 400) {
  let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; d.flush = (...a) => { clearTimeout(t); fn(...a); }; return d;
}
export function uid(p = 'id') { return p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
export function fmtDate(ts) {
  try { return new Date(ts).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' }); } catch { return ''; }
}
