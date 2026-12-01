import { h, clear, rich, rp, shuffle } from '../util.js';
import { state, update } from '../storage.js';
import { D, BLOCKS, BLOCK } from '../data.js';
import { chip, oeChip, tabs, pageHead, mcqWidget, bar, blockChips, toast } from '../ui.js';
import { applyResult, statusOf } from '../grading.js';
import { structuredQuestion, longQuestion, criteriaScorer, planModelBlock, modelBlock, extraBlocks } from '../openq.js';
import { renderStimulusP3 } from './exams.js';

const TABS = [['mcq', 'Opción múltiple'], ['p1', 'Preguntas abiertas P1'], ['p3', 'Mini casos P3'], ['verbos', 'Términos de instrucción'], ['calculos', 'Cálculos']];
const STAT_LABEL = { nueva: 'Nuevas', fallada: 'Falladas', pendiente: 'En repaso', dominada: 'Dominadas' };

function mcqSetup(box, r) {
  const f = { block: r.params.block || '', paper: r.params.paper || '', level: '', oe: '', status: r.params.status || '', n: Number(r.params.n) || 10, order: 'random' };
  if (r.params.q) { runSession(box, [D.mcqById[r.params.q]].filter(Boolean), f); return; }
  const form = h('div', { class: 'card stack' });
  const sel = (label, key, opts) => h('label', { class: 'field' }, label, h('select', { onchange: e => { f[key] = e.target.value; count(); } }, opts.map(([v, l]) => h('option', { value: v, selected: String(f[key]) === String(v) || null }, l))));
  const info = h('p', { class: 'muted' });
  const pool = () => D.mcq.filter(q => (!f.block || q.block === f.block) && (!f.paper || q.paper === f.paper) && (!f.level || String(q.level) === f.level) && (!f.oe || q.oe === f.oe) && (!f.status || statusOf(state().qstats[q.id]) === f.status) && (state().schoolMode || !q.school));
  const count = () => { const n = pool().length; info.textContent = `${n} pregunta(s) disponibles con estos filtros.`; start.disabled = !n; };
  const start = h('button', { class: 'btn primary', onclick: () => { let ps = pool(); ps = f.order === 'random' ? shuffle(ps) : ps; runSession(box, ps.slice(0, f.n), f); } }, 'Empezar');
  form.append(h('div', { class: 'grid g3' },
    sel('Bloque', 'block', [['', 'Todos'], ...BLOCKS.map(b => [b.id, `${b.id} · ${b.short}`])]),
    sel('Prueba', 'paper', [['', 'Ambas'], ['P1', 'Prueba 1'], ['P3', 'Prueba 3']]),
    sel('Dificultad', 'level', [['', 'Todas'], ['1', 'Nivel 1 (básico)'], ['2', 'Nivel 2'], ['3', 'Nivel 3 (alto)']]),
    sel('Objetivo de evaluación', 'oe', [['', 'Todos'], ['OE1', 'OE1'], ['OE2', 'OE2'], ['OE3', 'OE3'], ['OE4', 'OE4']]),
    sel('Estado', 'status', [['', 'Todos'], ...Object.entries(STAT_LABEL)]),
    sel('Cantidad', 'n', [[5, '5'], [10, '10'], [15, '15'], [30, '30'], [999, 'Todas']]),
    sel('Orden', 'order', [['random', 'Aleatorio'], ['seq', 'Por bloque']])),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: state().schoolMode, onchange: e => { update(s => { s.schoolMode = e.target.checked; }); count(); } }), 'Incluir preguntas de «modo escolar» (ej. estrategias genéricas de Porter, contenido NS en P1)'),
    info, h('div', { class: 'row' }, start));
  const sc = ['nueva', 'fallada', 'pendiente', 'dominada'].map(s => [s, D.mcq.filter(q => statusOf(state().qstats[q.id]) === s).length]);
  box.append(h('p', { class: 'muted' }, 'Las preguntas de opción múltiple son un complemento de aprendizaje: los simulacros usan preguntas abiertas como el examen real.'), form,
    h('div', { class: 'row', style: 'margin-top:1rem' }, sc.map(([s, n]) => h('span', { class: 'chip' }, `${STAT_LABEL[s]}: ${n}`))));
  count();
}
function runSession(box, qs, f) {
  clear(box);
  if (!qs.length) { box.append(h('div', { class: 'card' }, 'No hay preguntas para estos filtros.', h('a', { href: '#/practica' }, ' Cambiar filtros'))); return; }
  let i = 0, ok = 0; const failed = [];
  const area = h('div'); box.append(area);
  function show() {
    clear(area);
    if (i >= qs.length) {
      update(s => { s.history.push({ ts: Date.now(), n: qs.length, ok, filter: f.block || f.paper || 'mixto' }); if (s.history.length > 200) s.history.shift(); });
      area.append(h('div', { class: 'card stack' }, h('h2', null, 'Sesión terminada'), h('p', null, h('span', { class: 'kpi' }, `${ok}/${qs.length}`), ' correctas'), bar(ok, qs.length, ok / qs.length > .7 ? 'good' : 'warn'),
        failed.length ? h('div', null, h('h2', null, 'Para repasar'), h('ul', null, failed.map(q => h('li', null, rich(q.stem.slice(0, 110) + '…'), ' ', blockChips([q.block]))))) : h('p', null, '¡Sin fallos!'),
        h('div', { class: 'row' }, failed.length ? h('button', { class: 'btn primary', onclick: () => runSession(box, shuffle(failed), f) }, 'Reintentar solo los fallos') : null, h('button', { class: 'btn', onclick: () => { clear(box); mcqSetup(box, { params: {}, parts: [] }); } }, 'Nueva sesión'), h('a', { class: 'btn', href: '#/repaso' }, 'Ver progreso'))));
      return;
    }
    const q = qs[i];
    const nextBtn = h('button', { class: 'btn primary', onclick: () => { i++; show(); } }, i + 1 >= qs.length ? 'Terminar' : 'Siguiente →');
    area.append(h('div', { class: 'card stack' }, h('div', { class: 'row between' }, h('span', { class: 'small muted' }, `Pregunta ${i + 1} de ${qs.length}`), h('button', { class: 'btn sm', onclick: () => { update(s => { const x = (s.qstats[q.id] ||= { n: 0, ok: 0, streak: 0 }); x.flag = !x.flag; }); toast('Marcada para repaso'); } }, '🚩 Marcar')), bar(i, qs.length),
      mcqWidget(q, { onDone: (right) => { update(s => { applyResult(s.qstats, q.id, right); }); if (right) ok++; else failed.push(q); area.firstChild.append(h('div', { class: 'row' }, nextBtn)); } })));
  }
  show();
}

function p1Bank(box, r) {
  const id = r.parts[1];
  if (id && D.mini1ById[id]) { miniP1(box, D.mini1ById[id]); return; }
  box.append(h('p', { class: 'muted' }, `${D.mini1.length} mini casos con ${D.mini1.reduce((a, m) => a + m.questions.length, 0)} preguntas estructuradas y ${D.mini1.filter(m => m.long).length} preguntas de 10 puntos. Cada una se autoevalúa con el esquema.`),
    h('div', { class: 'grid auto' }, D.mini1.map(m => { const done = [...m.questions.map(q => q.id), m.long?.id].filter(k => k && state().workshop[k]?.score !== undefined).length; return h('a', { class: 'card', href: `#/practica/p1/${m.id}`, style: 'text-decoration:none;color:inherit' }, h('div', { class: 'row between' }, h('strong', null, m.title), m.school ? chip('escolar', 'school') : null), h('p', { class: 'small muted' }, m.company), h('div', { class: 'pills' }, blockChips(m.blocks.slice(0, 2))), h('p', { class: 'small' }, `${m.questions.length} preguntas + 1 de 10 · autoevaluadas ${done}/${m.questions.length + 1}`)); })));
}
function miniP1(box, m) {
  box.append(h('p', null, h('a', { href: '#/practica/p1' }, '← Mini casos')), h('h2', null, m.title),
    h('div', { class: 'card stack' }, h('div', { class: 'pills' }, blockChips(m.blocks)), ...m.stimulus.map(p => rp(p)),
      m.exhibit ? h('div', { class: 'tw' }, h('table', null, h('caption', null, m.exhibit.title), h('thead', null, h('tr', null, m.exhibit.head.map(c => h('th', null, c)))), h('tbody', null, m.exhibit.rows.map(rw => h('tr', null, rw.map(c => h('td', null, String(c)))))))) : null),
    h('h2', null, 'Preguntas estructuradas'), ...m.questions.map(q => structuredQuestion(q, q.id)),
    m.long ? h('div', null, h('h2', null, 'Pregunta de 10 puntos'), longQuestion(m.long, m.long.id)) : null);
}

function p3Bank(box, r) {
  const id = r.parts[1];
  if (id && D.mini3ById[id]) { miniP3(box, D.mini3ById[id]); return; }
  const f = r.params.focus || '';
  const names = { necesidad: 'Necesidad humana [2]', desafios: 'Desafíos [6]', plan: 'Plan de acción [17]' };
  box.append(h('p', { class: 'muted' }, `${D.mini3.length} mini casos para entrenar una parte de la Prueba 3.`),
    h('div', { class: 'pills' }, ['', 'necesidad', 'desafios', 'plan'].map(k => h('a', { class: 'chip' + (f === k ? ' sel' : ''), href: '#/practica/p3' + (k ? '?focus=' + k : '') }, k ? names[k] : 'Todos'))),
    h('div', { class: 'grid auto', style: 'margin-top:1rem' }, D.mini3.filter(m => !f || m.focus === f).map(m => h('a', { class: 'card', href: `#/practica/p3/${m.id}`, style: 'text-decoration:none;color:inherit' }, h('strong', null, m.title), h('p', { class: 'small muted' }, m.organization), h('div', { class: 'pills' }, chip(names[m.focus] || m.focus), ...blockChips((m.blocks || []).slice(0, 1)))))));
}
function miniP3(box, m) {
  box.append(h('p', null, h('a', { href: '#/practica/p3' }, '← Mini casos')), h('h2', null, m.title), renderStimulusP3(m));
  (m.questions || []).forEach(q => {
    if (q.points >= 17) {
      const key = q.id;
      box.append(h('div', { class: 'qbox' }, h('div', { class: 'qhead' }, h('span', { class: 'n' }, q.n + '.'), chip(q.term || 'Recomendar'), h('span', { class: 'pts' }, '[17]')), h('p', { class: 'q-stem' }, rich(q.text)),
        h('details', null, h('summary', null, 'Esquema sugerido del plan'), h('ol', null, ['Recomendación y diagnóstico (necesidad y desafío central)', 'Plan por años o fases (acción → justificación con recurso → herramienta)', 'Impacto en áreas y relaciones entre ellas', 'Riesgos, límites y cómo sostener el impacto social', 'Conclusión ordenada'].map(x => h('li', null, x)))),
        h('textarea', { rows: 14, 'aria-label': 'Tu plan', oninput: e => update(s => { s.drafts[key] = e.target.value; }) }, state().drafts[key] || ''),
        h('details', null, h('summary', null, 'Ver plan modelo y autoevaluarme (criterios A–D)'),
          h('div', { class: 'stack' }, planModelBlock(q), q.criteriaNotes ? h('div', { class: 'callout tip' }, h('strong', null, 'Qué se espera en cada criterio'), h('ul', null, Object.entries(q.criteriaNotes).map(([k, v]) => h('li', null, rich(`**${k}:** ${v}`))))) : null, criteriaScorer(key)))));
    } else box.append(structuredQuestion({ ...q, markScheme: q.markScheme || q.scheme }, q.id));
  });
}

function verbosTab(box) {
  box.append(h('div', { class: 'grid g3' },
    h('a', { class: 'card', href: '#/glosario/descifra' }, h('h2', null, 'Descifra la pregunta'), h('p', { class: 'muted' }, '20 retos: verbo, OE, elementos, puntos y evidencia.')),
    h('a', { class: 'card', href: '#/glosario/practica' }, h('h2', null, '¿Cuál cumple el verbo?'), h('p', { class: 'muted' }, '10 ejercicios con respuestas de distinta calidad.')),
    h('a', { class: 'card', href: '#/glosario/emparejar' }, h('h2', null, 'Emparejar'), h('p', { class: 'muted' }, 'Une cada verbo con su significado.'))));
}
function calcTab(box) { box.append(h('div', { class: 'card' }, h('p', null, 'Los ejercicios de cálculo (flujo de caja, cuota de mercado, costo medio, beneficio frente a liquidez) con datos generados están en el Laboratorio.'), h('a', { class: 'btn primary', href: '#/herramientas/calculos' }, 'Ir a los cálculos'))); }

export async function render(main, r) {
  const t = r.parts[0] && TABS.some(x => x[0] === r.parts[0]) ? r.parts[0] : 'mcq';
  main.append(pageHead('Práctica y banco de preguntas', 'Opción múltiple con corrección automática; preguntas abiertas con esquema, modelo y autoevaluación.'), tabs(TABS, t, id => { location.hash = '#/practica/' + id; }));
  const box = h('div'); main.append(box);
  ({ mcq: mcqSetup, p1: p1Bank, p3: p3Bank, verbos: verbosTab, calculos: calcTab })[t](box, r);
}
