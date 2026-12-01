import { h, rich, rp, clear, $ } from './util.js';
import { diagram } from './diagrams.js';
import { BLOCK } from './data.js';

export function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, ms);
}
export function openDialog(content, { title, onClose } = {}) {
  const d = $('#dlg'); clear(d);
  const box = h('div', null,
    h('div', { class: 'row between' }, h('h3', null, title || ''), h('button', { class: 'btn sm', onclick: () => d.close(), 'aria-label': 'Cerrar' }, 'Cerrar ✕')),
    content);
  d.append(box);
  d.onclose = () => { onClose && onClose(); };
  if (!d.open) d.showModal();
  return d;
}
export function confirmDialog(message, okLabel = 'Confirmar') {
  return new Promise(res => {
    const d = $('#dlg'); clear(d);
    const done = v => { d.onclose = null; d.close(); res(v); };
    d.append(h('div', null, h('p', null, message), h('div', { class: 'row' },
      h('button', { class: 'btn danger', onclick: () => done(true) }, okLabel), h('button', { class: 'btn', onclick: () => done(false) }, 'Cancelar'))));
    d.onclose = () => res(false);
    d.showModal();
  });
}

export const chip = (txt, cls = '') => h('span', { class: 'chip ' + cls }, txt);
export const oeChip = oe => oe ? chip(oe, String(oe).toLowerCase().replace('/', '').slice(0, 3)) : null;
export function blockChips(ids) { return (ids || []).map(id => chip(id + ' · ' + (BLOCK[id]?.short || id), String(id).startsWith('P3') ? 'p3' : 'p1')); }
export function bar(value, max = 100, cls = '', label = '') {
  const p = max ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return h('div', { class: 'bar ' + cls, role: 'progressbar', 'aria-label': label || 'Progreso', 'aria-valuenow': Math.round(p), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('span', { style: `width:${p}%` }));
}
export function ring(pct, label) {
  return h('div', { class: 'ring', style: `--v:${Math.round(pct)}`, role: 'img', 'aria-label': `${label || ''} ${Math.round(pct)} por ciento` }, h('span', null, Math.round(pct) + '%'));
}
export function tabs(items, active, onSelect) {
  const wrap = h('div', { class: 'tabs', role: 'tablist' });
  items.forEach(([id, label]) => wrap.append(h('button', { class: 'tab', role: 'tab', 'aria-selected': String(id === active), onclick: () => onSelect(id) }, label)));
  return wrap;
}
export function table(head, rows, { caption, numCols = [] } = {}) {
  const t = h('table', null,
    caption ? h('caption', null, caption) : null,
    head ? h('thead', null, h('tr', null, head.map((c, i) => h('th', { class: numCols.includes(i) ? 'num' : '', scope: 'col' }, rich(c))))) : null,
    h('tbody', null, rows.map(r => h('tr', null, r.map((c, i) => h(i === 0 && head ? 'th' : 'td', { class: numCols.includes(i) ? 'num' : '', scope: i === 0 && head ? 'row' : null }, rich(c)))))));
  return h('div', { class: 'tw' }, t);
}

// Render de bloques de contenido (esquema SPEC §2.1)
export function renderContent(blocks) {
  const out = [];
  for (const b of blocks || []) {
    switch (b.t) {
      case 'p': out.push(rp(b.x)); break;
      case 'ul': out.push(h('ul', null, (b.items || []).map(i => h('li', null, rich(i))))); break;
      case 'ol': out.push(h('ol', null, (b.items || []).map(i => h('li', null, rich(i))))); break;
      case 'table': out.push(table(b.head, b.rows || [], { caption: b.caption })); break;
      case 'callout': out.push(h('div', { class: 'callout ' + (b.kind || 'tip') }, b.title ? h('strong', null, rich(b.title)) : null, rp(b.x))); break;
      case 'example': out.push(h('div', { class: 'example' }, h('strong', null, rich(b.title || 'Ejemplo')), rp(b.x))); break;
      case 'proscons': out.push(h('div', { class: 'pc' },
        h('div', { class: 'pro' }, h('h3', null, 'Ventajas'), h('ul', null, (b.pros || []).map(i => h('li', null, rich(i))))),
        h('div', { class: 'con' }, h('h3', null, 'Desventajas / límites'), h('ul', null, (b.cons || []).map(i => h('li', null, rich(i))))))); break;
      case 'compare': out.push(h('div', { class: 'pc' },
        h('div', { class: 'cmp-a' }, h('h3', null, rich(b.a?.title)), h('ul', null, (b.a?.items || []).map(i => h('li', null, rich(i))))),
        h('div', { class: 'cmp-b' }, h('h3', null, rich(b.b?.title)), h('ul', null, (b.b?.items || []).map(i => h('li', null, rich(i))))))); break;
      case 'diagram': out.push(diagram(b.id)); break;
      default: break;
    }
  }
  return out;
}

// Pregunta de opción múltiple reutilizable. onDone(ok, choice)
export function mcqWidget(q, { onDone, showRefs = true, locked = false, index } = {}) {
  const wrap = h('div', { class: 'stack' });
  const optsEl = h('div', { role: 'radiogroup', 'aria-label': 'Opciones' });
  let answered = false;
  const fb = h('div', { 'aria-live': 'polite' });
  const btns = q.options.map((o, i) => {
    const b = h('button', { class: 'opt', role: 'radio', 'aria-checked': 'false', onclick: () => choose(i) },
      h('span', { class: 'k' }, 'ABCD'[i]), h('span', null, rich(o)), h('span', { class: 'mark', 'aria-hidden': 'true' }));
    return b;
  });
  btns.forEach(b => optsEl.append(b));
  function reveal(choice) {
    btns.forEach((b, i) => {
      b.disabled = true;
      const right = i === q.answer, mine = i === choice;
      if (right) b.classList.add('right'); else if (mine) b.classList.add('wrong');
      b.querySelector('.mark').textContent = right ? '✓ Correcta' : (mine ? '✗ Tu respuesta' : '');
      if (q.explain && q.explain[i]) b.querySelector('span:nth-child(2)').append(h('span', { class: 'why' }, rich(q.explain[i])));
    });
  }
  function choose(i) {
    if (answered || locked) return; answered = true;
    reveal(i);
    const ok = i === q.answer;
    fb.append(h('div', { class: 'callout ' + (ok ? 'good' : 'bad') }, h('strong', null, ok ? '¡Correcto!' : 'No es esa'), ok ? 'Lee igualmente por qué las otras fallan.' : 'Revisa la explicación de cada opción y vuelve a intentarlo más tarde.'));
    onDone && onDone(ok, i);
  }
  wrap.append(
    h('div', { class: 'row' }, index ? h('strong', null, index) : null, chip(q.block || ''), q.oe ? oeChip(q.oe) : null, q.term ? chip(q.term) : null, chip('Nivel ' + (q.level || q.diff || 1)), q.school ? chip('modo escolar', 'school') : null),
    h('p', { class: 'q-stem' }, rich(q.stem)), optsEl, fb,
    showRefs && q.refs?.length ? h('p', { class: 'small muted' }, 'Fuente: ' + q.refs.join(' · ')) : null);
  wrap.reveal = reveal;
  return wrap;
}

// Texto de ayuda de autoevaluación con checklist
export function checklist(items, onChange, stateObj = {}) {
  return h('div', null, (items || []).map((it, i) => h('label', { class: 'check' },
    h('input', { type: 'checkbox', checked: !!stateObj[i], onchange: e => { stateObj[i] = e.target.checked; onChange && onChange(stateObj); } }), h('span', null, rich(it)))));
}

export function emptyState(msg, action) {
  return h('div', { class: 'card center' }, h('p', { class: 'muted' }, msg), action || null);
}
export function details(summary, ...kids) { return h('details', { class: 'card tight' }, h('summary', null, h('strong', null, summary)), h('div', { style: 'margin-top:.6rem' }, ...kids)); }
export function pageHead(title, sub, crumbs) {
  return h('div', { class: 'stack', style: 'margin-bottom:1rem' },
    crumbs ? h('div', { class: 'crumbs' }, crumbs) : null, h('h1', null, title), sub ? h('p', { class: 'muted' }, rich(sub)) : null);
}
export function copyText(text) {
  return navigator.clipboard?.writeText(text).then(() => toast('Copiado al portapapeles')).catch(() => toast('No se pudo copiar'));
}
export function download(name, text, type = 'application/json') {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
