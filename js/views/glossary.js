import { h, clear, norm, rich, rp, shuffle, slug } from '../util.js';
import { state, update } from '../storage.js';
import { D, BLOCKS } from '../data.js';
import { chip, oeChip, tabs, pageHead, mcqWidget, toast, blockChips } from '../ui.js';

const TABS = [['verbos', 'Términos de instrucción'], ['conceptos', 'Conceptos empresariales'], ['descifra', 'Descifra la pregunta'], ['practica', 'Practicar verbos'], ['emparejar', 'Emparejar']];

function termCard(t, open) {
  const fav = !!state().favs['t:' + t.id];
  return h('details', { class: 'card', open: open || null, id: 'v-' + t.id },
    h('summary', { class: 'row', style: 'cursor:pointer' }, h('strong', { style: 'font-size:1.1rem' }, t.term), oeChip(t.oe), t.ns ? chip('NS', 'ns') : null, ...(t.scope || []).map(s => chip(s))),
    h('div', { class: 'stack', style: 'margin-top:.7rem' },
      h('div', { class: 'callout source' }, h('strong', null, 'Definición oficial del glosario'), rp(t.official)),
      rp(t.plain),
      h('div', { class: 'grid g2' }, h('div', null, h('h2', null, 'Qué pide'), h('ul', null, (t.asks || []).map(a => h('li', null, rich(a))))), h('div', null, h('h2', null, 'Qué NO pide'), h('ul', null, (t.doesnt || []).map(a => h('li', null, rich(a)))))),
      h('div', null, h('h2', null, 'Estructura recomendada'), h('ol', null, (t.structure || []).map(a => h('li', null, rich(a)))), h('p', { class: 'small muted' }, 'Es una guía pedagógica, no una exigencia formal ni un número fijo de frases.')),
      h('div', { class: 'example' }, h('strong', null, 'Pregunta de ejemplo'), rp(t.sample?.q)),
      h('div', { class: 'pc' }, h('div', { class: 'con' }, h('h2', null, 'Respuesta insuficiente'), rp(t.weak?.text), h('p', { class: 'small' }, rich('**Por qué falla:** ' + (t.weak?.note || '')))),
        h('div', { class: 'pro' }, h('h2', null, 'Respuesta mejorada (anotada)'), annotated(t.strong))),
      h('div', { class: 'grid g2' }, h('div', null, h('h2', null, 'Errores típicos'), h('ul', null, (t.mistakes || []).map(a => h('li', null, rich(a))))),
        h('div', null, h('h2', null, 'Relación con los puntos'), rp(t.pointsNote), t.confusedWith?.length ? h('p', { class: 'small' }, 'No lo confundas con: ' + t.confusedWith.join(', ')) : null)),
      h('button', { class: 'btn sm', 'aria-pressed': String(fav), onclick: e => { update(s => { if (s.favs['t:' + t.id]) delete s.favs['t:' + t.id]; else s.favs['t:' + t.id] = true; }); e.target.textContent = state().favs['t:' + t.id] ? '⭐ Favorito' : '☆ Guardar'; } }, fav ? '⭐ Favorito' : '☆ Guardar')));
}
function annotated(strong) {
  if (!strong) return null;
  const text = strong.text; const anns = (strong.annotations || []).filter(a => a.quote && text.includes(a.quote));
  const out = h('p'); let rest = text;
  const marks = anns.map(a => ({ a, i: text.indexOf(a.quote) })).sort((x, y) => x.i - y.i);
  let pos = 0; const notes = h('ol', { class: 'small' });
  marks.forEach((m, k) => {
    if (m.i < pos) return;
    out.append(rich(text.slice(pos, m.i)), h('mark', { class: 'hl', title: m.a.note }, m.a.quote), h('sup', null, String(k + 1)));
    notes.append(h('li', null, rich(m.a.note))); pos = m.i + m.a.quote.length;
  });
  out.append(rich(text.slice(pos)));
  return h('div', null, out, notes.childNodes.length ? h('div', null, h('b', { class: 'small' }, 'Anotaciones:'), notes) : null);
}

function verbos(box, r) {
  const q = h('input', { type: 'search', placeholder: 'Buscar verbo (explicar, evaluar…)', 'aria-label': 'Buscar verbo' });
  let oe = '', scope = '';
  const list = h('div', { class: 'stack' });
  const fOE = h('div', { class: 'pills' });
  const draw = () => {
    clear(list); const t = norm(q.value);
    const items = D.terms.filter(x => (!oe || x.oe.includes(oe)) && (!scope || (x.scope || []).some(s => s.startsWith(scope))) && (!t || norm(x.term + ' ' + x.plain).includes(t)));
    list.append(h('p', { class: 'small muted' }, `${items.length} de ${D.terms.length} términos`));
    items.forEach(x => list.append(termCard(x, r.parts[1] === x.id)));
  };
  ['', 'OE1', 'OE2', 'OE3', 'OE4'].forEach(o => fOE.append(h('button', { class: 'chip' + (o === oe ? ' sel' : ''), 'aria-pressed': String(o === oe), onclick: e => { oe = o; [...fOE.children].forEach(c => { c.classList.remove('sel'); c.setAttribute('aria-pressed', 'false'); }); e.target.classList.add('sel'); e.target.setAttribute('aria-pressed', 'true'); draw(); } }, o || 'Todos')));
  const fScope = h('select', { 'aria-label': 'Dónde aparece', onchange: e => { scope = e.target.value; draw(); } }, h('option', { value: '' }, 'Cualquier parte'), h('option', { value: 'P1A' }, 'Prueba 1 · Sección A'), h('option', { value: 'P1B' }, 'Prueba 1 · Sección B'), h('option', { value: 'P3' }, 'Prueba 3'));
  q.addEventListener('input', draw);
  box.append(h('div', { class: 'callout exam' }, h('strong', null, 'Escalera cognitiva'), rich('**OE1** conocimiento (definir, describir, enumerar…) → **OE2** aplicación y análisis (explicar, analizar, aplicar…) → **OE3** síntesis y evaluación (evaluar, discutir, recomendar…, solo Sección B y Prueba 3) → **OE4** habilidades (calcular, anotar, elaborar…). El verbo fija la demanda; los puntos fijan cuánto desarrollar.')),
    h('div', { class: 'row' }, h('div', { style: 'flex:1 1 240px' }, q), h('div', { style: 'flex:0 1 220px' }, fScope)), fOE, list);
  draw();
  if (r.parts[1]) setTimeout(() => document.getElementById('v-' + r.parts[1])?.scrollIntoView(), 80);
}

function conceptos(box, r) {
  const q = h('input', { type: 'search', placeholder: 'Buscar concepto (cash flow, Ansoff, stakeholder…)', 'aria-label': 'Buscar concepto' });
  let block = '', paper = '', ns = false;
  const list = h('div', { class: 'grid auto' });
  const draw = () => {
    clear(list); const t = norm(q.value);
    const items = D.glossary.filter(g => (!block || (g.blocks || []).includes(block)) && (!paper || g.paper === paper || g.paper === 'both') && (!ns || g.ns) && (!t || norm(g.term + ' ' + (g.en || '') + ' ' + g.def).includes(t)));
    list.append(h('p', { class: 'small muted', style: 'grid-column:1/-1' }, `${items.length} de ${D.glossary.length} conceptos`));
    items.forEach(g => list.append(h('details', { class: 'card tight', open: r.parts[1] === g.id || null, id: 'g-' + g.id },
      h('summary', { style: 'cursor:pointer' }, h('strong', null, g.term), g.en ? h('span', { class: 'muted' }, ` (${g.en})`) : null, ' ', g.ns ? chip('NS', 'ns') : null),
      h('div', { class: 'stack', style: 'margin-top:.5rem' }, rp(g.def), h('p', { class: 'small' }, rich('**Ejemplo:** ' + g.example)),
        g.confused ? h('p', { class: 'small' }, rich(`**No confundir con ${g.confused.with}:** ${g.confused.note}`)) : null,
        h('p', { class: 'small' }, rich('**Uso en examen:** ' + g.exam)), h('div', { class: 'pills' }, blockChips(g.blocks))))));
  };
  q.addEventListener('input', draw);
  const sel = (opts, fn, label) => h('select', { 'aria-label': label, onchange: e => { fn(e.target.value); draw(); } }, opts.map(([v, l]) => h('option', { value: v }, l)));
  box.append(h('div', { class: 'row' }, h('div', { style: 'flex:1 1 240px' }, q),
    h('div', { style: 'flex:1 1 200px' }, sel([['', 'Todos los bloques'], ...BLOCKS.map(b => [b.id, `${b.id} · ${b.short}`])], v => { block = v; }, 'Bloque')),
    h('div', { style: 'flex:1 1 140px' }, sel([['', 'Ambas pruebas'], ['P1', 'Prueba 1'], ['P3', 'Prueba 3']], v => { paper = v; }, 'Prueba')),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: e => { ns = e.target.checked; draw(); } }), 'Solo NS')), list,
    h('a', { class: 'btn', href: '#/repaso/tarjetas' }, 'Estudiar como tarjetas de memoria'));
  draw();
  if (r.parts[1]) setTimeout(() => document.getElementById('g-' + r.parts[1])?.scrollIntoView(), 80);
}

function descifra(box) {
  const items = shuffle(D.termEx.filter(e => e.kind === 'decode'));
  let i = 0;
  const verbs = D.terms.map(t => t.term);
  const area = h('div'); box.append(h('p', { class: 'muted' }, 'Lee la pregunta y analízala como en los 4 pasos: verbo → tema → puntos → evidencia. Recibes retroalimentación inmediata.'), area);
  function show() {
    clear(area); if (i >= items.length) { area.append(h('div', { class: 'card' }, h('p', null, '¡Terminaste los ' + items.length + ' retos!'), h('button', { class: 'btn primary', onclick: () => { i = 0; show(); } }, 'Reiniciar'))); return; }
    const e = items[i], a = e.answer;
    const selV = h('select', { 'aria-label': 'Verbo' }, h('option', { value: '' }, 'Elige el verbo…'), verbs.map(v => h('option', { value: v }, v)));
    const selOE = h('select', { 'aria-label': 'Objetivo de evaluación' }, h('option', { value: '' }, '…'), ['OE1', 'OE2', 'OE3', 'OE4'].map(o => h('option', { value: o }, o)));
    const el = h('input', { type: 'number', min: 1, max: 6, inputmode: 'numeric', 'aria-label': 'Número de elementos' });
    const pts = h('input', { type: 'number', min: 1, max: 20, inputmode: 'numeric', 'aria-label': 'Puntos' });
    const ev = h('select', { 'aria-label': 'Exige evidencia del caso' }, h('option', { value: '' }, '…'), h('option', { value: 'si' }, 'Sí, usar datos del caso'), h('option', { value: 'no' }, 'No necesariamente'));
    const fb = h('div', { 'aria-live': 'polite' });
    const btn = h('button', { class: 'btn primary', onclick: check }, 'Comprobar');
    function check() {
      const ok = { verb: norm(selV.value) === norm(a.verb) || (e.also || []).some(x => norm(x) === norm(selV.value)) || norm(a.verb).includes(norm(selV.value)) && selV.value, oe: String(a.oe).split('/').includes(selOE.value), el: Number(el.value) === a.elements, pts: Number(pts.value) === a.points, ev: !!a.needsEvidence === (ev.value === 'si') };
      if (!selV.value) { toast('Elige un verbo primero'); return; }
      const n = Object.values(ok).filter(Boolean).length;
      update(s => { const k = a.verb.split(' y ')[0]; const t = (s.termStats[k] ||= { n: 0, ok: 0 }); t.n++; if (n === 5) t.ok++; });
      clear(fb); btn.disabled = true;
      const mark = (b, l, v) => h('li', null, (b ? '✓ ' : '✗ ') + l + ': ', h('b', null, v));
      fb.append(h('div', { class: 'callout ' + (n === 5 ? 'good' : n >= 3 ? 'warn' : 'bad') }, h('strong', null, `${n} de 5 aciertos`),
        h('ul', null, mark(ok.verb, 'Verbo', a.verb), mark(ok.oe, 'OE', a.oe), mark(ok.el, 'Elementos pedidos', a.elements), mark(ok.pts, 'Puntos', a.points), mark(ok.ev, 'Evidencia del caso', a.needsEvidence ? 'sí' : 'no necesariamente'))),
        h('p', null, rich('**Tema:** ' + a.topic)), h('p', null, rich('**Estructura ideal:** ' + a.structure)), h('p', null, rich(e.feedback)),
        h('button', { class: 'btn primary', onclick: () => { i++; show(); } }, 'Siguiente reto →'));
    }
    area.append(h('div', { class: 'card stack' }, h('p', { class: 'small muted' }, `Reto ${i + 1} de ${items.length}`), h('p', { class: 'q-stem' }, rich(e.question)),
      h('div', { class: 'grid g3' }, h('label', { class: 'field' }, 'Verbo', selV), h('label', { class: 'field' }, 'Objetivo de evaluación', selOE), h('label', { class: 'field' }, 'Elementos que pide', el), h('label', { class: 'field' }, 'Puntos', pts), h('label', { class: 'field' }, 'Evidencia', ev)),
      btn, fb));
  }
  show();
}

function practica(box) {
  const items = shuffle(D.termEx.filter(e => e.kind === 'which'));
  let i = 0; const area = h('div'); box.append(h('p', { class: 'muted' }, 'Elige la respuesta que realmente cumple lo que pide el verbo (no la más larga).'), area);
  function show() {
    clear(area); if (i >= items.length) { area.append(h('div', { class: 'card' }, h('p', null, 'Completaste todos los ejercicios de «cuál cumple el verbo».'), h('button', { class: 'btn primary', onclick: () => { i = 0; show(); } }, 'Repetir'))); return; }
    const e = items[i];
    area.append(h('div', { class: 'card stack' }, h('p', { class: 'small muted' }, `Ejercicio ${i + 1} de ${items.length} · ` + e.terms.join(' vs. ')), mcqWidget({ stem: e.question, options: e.options, answer: e.answer, explain: e.explain, block: '' }, { showRefs: false, onDone: (ok) => { update(s => { const k = D.termById[e.terms[0]]?.term || e.terms[0]; const t = (s.termStats[k] ||= { n: 0, ok: 0 }); t.n++; if (ok) t.ok++; }); area.firstChild.append(h('button', { class: 'btn primary', onclick: () => { i++; show(); } }, 'Siguiente →')); } })));
  }
  show();
}

function emparejar(box) {
  const sets = D.termEx.filter(e => e.kind === 'match');
  let si = Math.floor(Math.random() * sets.length);
  const area = h('div'); box.append(area);
  function show() {
    clear(area); const set = sets[si]; let sel = null, matched = 0, errors = 0;
    const left = shuffle(set.pairs.map((p, k) => ({ k, t: p.left }))), right = shuffle(set.pairs.map((p, k) => ({ k, t: p.right })));
    const fb = h('p', { 'aria-live': 'polite', class: 'muted' }, 'Toca un verbo y luego su significado.');
    const mk = (it, side) => { const b = h('button', { class: 'opt', dataset: { k: it.k, side }, onclick: () => click(b, it, side) }, h('span', null, it.t)); return b; };
    function click(b, it, side) {
      if (b.disabled) return;
      if (!sel) { sel = { b, it, side }; b.classList.add('sel'); return; }
      if (sel.side === side) { sel.b.classList.remove('sel'); sel = { b, it, side }; b.classList.add('sel'); return; }
      if (sel.it.k === it.k) { [sel.b, b].forEach(x => { x.classList.remove('sel'); x.classList.add('right'); x.disabled = true; }); matched++; fb.textContent = '¡Correcto!'; if (matched === set.pairs.length) { fb.textContent = `¡Completo! Errores: ${errors}.`; area.append(h('button', { class: 'btn primary', onclick: () => { si = (si + 1) % sets.length; show(); } }, 'Otro conjunto →')); } }
      else { errors++; sel.b.classList.remove('sel'); b.classList.add('wrong'); setTimeout(() => b.classList.remove('wrong'), 600); fb.textContent = 'No coincide. Piensa qué pide el verbo.'; }
      sel = null;
    }
    area.append(h('div', { class: 'card' }, h('div', { class: 'grid g2' }, h('div', null, left.map(x => mk(x, 'l'))), h('div', null, right.map(x => mk(x, 'r')))), fb), set.feedback ? h('p', { class: 'small muted' }, rich(set.feedback)) : null);
  }
  show();
}

export async function render(main, r) {
  const tab = r.parts[0] && TABS.some(t => t[0] === r.parts[0]) ? r.parts[0] : 'verbos';
  main.append(pageHead('Glosario inteligente', 'Dos vistas: los verbos del examen (qué pide cada uno) y los conceptos empresariales del temario.'),
    tabs(TABS, tab, id => { location.hash = '#/glosario/' + id; }));
  const box = h('div'); main.append(box);
  ({ verbos, conceptos, descifra, practica, emparejar })[tab](box, r);
}
