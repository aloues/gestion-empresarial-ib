import { h, clear, rich, rp, fmt, fmtMoney, shuffle } from '../util.js';
import { state, update } from '../storage.js';
import { D, BLOCKS, BLOCK } from '../data.js';
import { chip, tabs, pageHead, mcqWidget, table, blockChips, toast, bar } from '../ui.js';
import { GENERATORS, GEN_INFO, makeExercise, calcCashFlow } from '../generators.js';
import { checkNumber } from '../grading.js';
import { diagram } from '../diagrams.js';
import { planBuilder } from './solve.js';

const TABS = [['ejercicios', 'Aplicar herramientas'], ['calculos', 'Cálculos guiados'], ['caja', 'Calculadora de flujo de caja'], ['plan', 'Constructor de plan']];
const TOOL_NAMES = { swot: 'FODA', steeple: 'STEEPLE', ansoff: 'Ansoff', porter: 'Porter (genéricas, NS)', mix4p: '4P', segmentation: 'Segmentación', stakeholders: 'Partes interesadas', financing: 'Financiación', motivation: 'Motivación', leadership: 'Liderazgo', growth: 'Crecimiento', scale: 'Escala', actionplan: 'Plan de acción', cashflow: 'Flujo de caja' };
const TOOL_DIAGRAM = { swot: 'swot', steeple: 'steeple', ansoff: 'ansoff', porter: 'porter', mix4p: 'mix4p', segmentation: 'segmentation', stakeholders: 'stakeholders', financing: 'finance-sources', growth: 'growth', scale: 'scale', cashflow: 'cashflow', actionplan: 'timeline5', motivation: 'maslow', leadership: 'leadership' };

function exerciseList(box, r) {
  const f = { tool: r.params.tool || '', block: r.params.block || '' };
  const out = h('div', { class: 'grid auto' });
  const draw = () => {
    clear(out);
    D.toolEx.filter(e => (!f.tool || e.tool === f.tool) && (!f.block || e.block === f.block) && (state().schoolMode || !e.school || true)).forEach(e => { const st = state().tools[e.id]; out.append(h('a', { class: 'card', href: '#/herramientas/ej/' + e.id, style: 'text-decoration:none;color:inherit' }, h('div', { class: 'row between' }, chip(TOOL_NAMES[e.tool] || e.tool), e.school ? chip('NS / escolar', 'school') : null), h('strong', null, e.title), h('p', { class: 'small muted' }, `Nivel ${e.level} · ${e.block}`), st ? h('p', { class: 'small' }, chip(`${st.ok}/${st.total} aciertos`, st.ok === st.total ? 'ok' : ''), st.reflected ? chip('reflexión ✓', 'ok') : null) : h('p', { class: 'small muted' }, 'Sin hacer'))); });
  };
  const sel = (key, opts, label) => h('select', { 'aria-label': label, onchange: ev => { f[key] = ev.target.value; draw(); } }, opts.map(([v, l]) => h('option', { value: v, selected: f[key] === v || null }, l)));
  box.append(h('p', { class: 'muted' }, 'Cada ejercicio termina con una pregunta clave: ¿qué revela la herramienta y qué decisión fundamenta?'),
    h('div', { class: 'row' }, h('div', { style: 'flex:1 1 200px' }, sel('tool', [['', 'Todas las herramientas'], ...Object.entries(TOOL_NAMES)], 'Herramienta')), h('div', { style: 'flex:1 1 200px' }, sel('block', [['', 'Todos los bloques'], ...BLOCKS.map(b => [b.id, `${b.id} · ${b.short}`])], 'Bloque'))), out);
  draw();
}

function exercise(box, id) {
  const e = D.toolById[id];
  if (!e) { box.append(h('div', { class: 'card' }, 'Ejercicio no encontrado.')); return; }
  box.append(h('p', null, h('a', { href: '#/herramientas/ejercicios' }, '← Ejercicios')), h('h2', null, e.title), h('div', { class: 'row' }, chip(TOOL_NAMES[e.tool] || e.tool), chip('Nivel ' + e.level), ...blockChips([e.block]), e.school ? chip('NS / modo escolar', 'school') : null));
  if (TOOL_DIAGRAM[e.tool]) box.append(h('details', null, h('summary', null, 'Recordar la herramienta'), diagram(TOOL_DIAGRAM[e.tool])));
  const card = h('div', { class: 'card stack' }); box.append(card);
  (e.scenario || []).forEach(p => card.append(rp(p)));
  if (e.table) card.append(table(e.table.head, e.table.rows, { caption: e.table.caption }));
  card.append(h('div', { class: 'callout exam' }, h('strong', null, 'Tu tarea'), rp(e.task)));
  const reflectBox = h('div');
  const showReflect = () => {
    clear(reflectBox); if (!e.reflect) return;
    const saved = state().tools[e.id]?.checks || {};
    reflectBox.append(h('div', { class: 'card stack' }, h('h2', null, 'Reflexión: ' + e.reflect.prompt), h('textarea', { rows: 5, 'aria-label': 'Tu reflexión', oninput: ev => update(s => { s.drafts['tl:' + e.id] = ev.target.value; }) }, state().drafts['tl:' + e.id] || ''),
      h('details', null, h('summary', null, 'Ver checklist y reflexión modelo'), h('div', { class: 'stack' }, h('b', null, 'Comprueba tu reflexión:'),
        ...(e.reflect.checklist || []).map((c, i) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!saved[i], onchange: ev => { update(s => { const t = (s.tools[e.id] ||= { ok: 0, total: 0 }); t.checks = { ...(t.checks || {}), [i]: ev.target.checked }; t.reflected = Object.values(t.checks).filter(Boolean).length >= Math.ceil((e.reflect.checklist || []).length / 2); }); } }), h('span', null, rich(c)))),
        h('div', { class: 'callout good' }, h('strong', null, 'Reflexión modelo'), rp(e.reflect.model)))), h('p', { class: 'small muted' }, 'Esta parte es autoevaluada: nadie corrige tu texto automáticamente.')));
  };
  if (e.choice) {
    card.append(mcqWidget({ stem: e.choice.question, options: e.choice.options, answer: e.choice.answer, explain: e.choice.explain, block: e.block }, { showRefs: false, onDone: (ok) => { update(s => { s.tools[e.id] = { ...(s.tools[e.id] || {}), ok: ok ? 1 : 0, total: 1, ts: Date.now() }; }); showReflect(); } }));
  } else {
    const cats = e.categories || []; const answers = {};
    const rows = (e.items || []).map((it, i) => {
      const sel = h('select', { 'aria-label': 'Categoría de: ' + it.text, onchange: ev => { answers[i] = ev.target.value; } }, h('option', { value: '' }, 'Clasificar…'), cats.map(c => h('option', { value: c.id }, c.label)));
      const fb = h('div', { class: 'small', 'aria-live': 'polite' });
      return { it, sel, fb, el: h('div', { class: 'card tight stack' }, h('div', null, rich(it.text)), sel, fb) };
    });
    card.append(...rows.map(x => x.el));
    const res = h('div');
    const btn = h('button', { class: 'btn primary', onclick: () => {
      let ok = 0; if (rows.some(x => !x.sel.value)) { toast('Clasifica todas las afirmaciones'); return; }
      rows.forEach(x => { const right = x.sel.value === x.it.answer; if (right) ok++; x.sel.disabled = true; clear(x.fb); const cl = cats.find(c => c.id === x.it.answer); x.fb.append(h('span', { class: right ? 'res-ok' : 'res-bad' }, right ? '✓ Correcto. ' : `✗ Era «${cl ? cl.label : x.it.answer}». `), rich(x.it.why || '')); });
      update(s => { s.tools[e.id] = { ...(s.tools[e.id] || {}), ok, total: rows.length, ts: Date.now() }; });
      btn.disabled = true; clear(res); res.append(h('div', { class: 'callout ' + (ok === rows.length ? 'good' : 'warn') }, h('strong', null, `${ok} de ${rows.length} aciertos`))); showReflect();
    } }, 'Comprobar clasificación');
    card.append(btn, res);
  }
  box.append(reflectBox);
  if (e.refs?.length) box.append(h('p', { class: 'small muted' }, 'Fuente: ' + e.refs.join(' · ')));
}

// ---------- Cálculos guiados ----------
function calcs(box, r) {
  const f = { kind: r.params.kind || 'cashflow', level: Number(r.params.level) || 1, seed: Number(r.params.seed) || Math.floor(Math.random() * 9000) + 1 };
  const area = h('div'); const ctrl = h('div', { class: 'card row' });
  const mkSel = (label, key, opts) => h('label', { class: 'field', style: 'flex:1 1 180px' }, label, h('select', { onchange: ev => { f[key] = key === 'level' ? Number(ev.target.value) : ev.target.value; f.seed = Math.floor(Math.random() * 9000) + 1; draw(); } }, opts.map(([v, l]) => h('option', { value: v, selected: String(f[key]) === String(v) || null }, l))));
  ctrl.append(mkSel('Tipo de ejercicio', 'kind', Object.entries(GEN_INFO).map(([k, v]) => [k, v.label])), mkSel('Dificultad', 'level', [[1, 'Nivel 1 · guiado'], [2, 'Nivel 2 · medio'], [3, 'Nivel 3 · examen']]), h('button', { class: 'btn', onclick: () => { f.seed = Math.floor(Math.random() * 9000) + 1; draw(); } }, '↻ Otro ejercicio'));
  box.append(h('p', { class: 'muted' }, 'Datos generados con coherencia: cada ejercicio comprueba su propia solución. Acepta coma o punto decimal, signos y %. Tolerancia explícita en cada casilla.'), ctrl, area);
  function draw() {
    clear(area); const ex = makeExercise(f.kind, f.seed, f.level);
    const st = { hint: 0 };
    const inputs = ex.inputs.map(inp => { const el = h('input', { type: 'text', inputmode: 'decimal', class: 'cell-in', 'aria-label': inp.label, placeholder: inp.unit }); return { inp, el, fb: h('span', { class: 'small', 'aria-live': 'polite' }) }; });
    const grid = h('div', { class: 'stack' }, inputs.map(x => h('div', { class: 'row' }, h('label', { style: 'flex:1 1 260px' }, x.inp.label), x.el, x.fb)));
    const out = h('div', { class: 'stack' }); const hintBox = h('div');
    const checkBtn = h('button', { class: 'btn primary', onclick: () => {
      let ok = 0, empty = 0;
      inputs.forEach(x => { x.el.classList.remove('ok', 'bad'); clear(x.fb); if (!x.el.value.trim()) { empty++; return; } const c = checkNumber(x.el.value, x.inp.answer, x.inp.tol); x.el.classList.add(c.ok ? 'ok' : 'bad'); if (c.ok) ok++; else x.fb.append(document.createTextNode(c.reason === 'sign' ? 'Revisa el signo' : 'No coincide')); });
      update(s => { const k = (s.calc[f.kind] ||= { n: 0, ok: 0 }); k.n += inputs.length - empty; k.ok += ok; });
      clear(out); out.append(h('div', { class: 'callout ' + (ok === inputs.length ? 'good' : 'warn') }, h('strong', null, `${ok} de ${inputs.length} correctas`), empty ? ` (${empty} sin responder)` : ''));
    } }, 'Comprobar');
    const hintBtn = h('button', { class: 'btn', onclick: () => { st.hint = Math.min(st.hint + 1, ex.hints.length); clear(hintBox); hintBox.append(h('div', { class: 'callout tip' }, h('strong', null, `Pista ${st.hint}`), h('ul', null, ex.hints.slice(0, st.hint).map(x => h('li', null, rich(x)))))); } }, 'Pista');
    const solBtn = h('button', { class: 'btn', onclick: () => { clear(out); out.append(solution(ex)); } }, 'Ver solución');
    area.append(h('div', { class: 'card stack' }, h('h2', null, ex.title), h('p', { class: 'small muted' }, `Nivel ${ex.level} · semilla ${ex.seed}`), rp(ex.scenario),
      table(ex.table.head, ex.table.rows, { caption: ex.table.caption }),
      h('details', null, h('summary', null, 'Fórmulas'), h('ul', null, ex.formulas.map(x => h('li', null, rich(x))))),
      grid, h('div', { class: 'row' }, checkBtn, hintBtn, solBtn), hintBox, out,
      h('div', { class: 'card tight stack' }, h('h2', null, 'Interpretación'), mcqWidget({ ...ex.mcq, stem: ex.mcq.q, block: GEN_INFO[f.kind].block }, { showRefs: false, onDone: () => {} }), h('p', { class: 'small' }, rich(ex.interpretation)), h('details', null, h('summary', null, 'Errores frecuentes'), h('ul', null, ex.mistakes.map(x => h('li', null, rich(x))))))));
  }
  draw();
}
function solution(ex) {
  const wrap = h('div', { class: 'callout good stack' }, h('strong', null, 'Solución paso a paso'));
  wrap.append(h('ol', null, ex.inputs.map(i => h('li', null, `${i.label}: `, h('b', null, `${fmt(i.answer)} ${i.unit || ''}`)))));
  wrap.append(h('p', null, rich(ex.interpretation)));
  return wrap;
}

// ---------- Calculadora de flujo de caja editable ----------
function cashCalc(box) {
  const S = { opening: 3000, n: 4, rows: { in: [{ label: 'Ventas', values: [8000, 7000, 5000, 6500] }], out: [{ label: 'Materias primas', values: [3500, 3800, 4200, 3600] }, { label: 'Salarios', values: [2500, 2500, 2500, 2500] }, { label: 'Alquiler', values: [1000, 1000, 1000, 1000] }] }, months: ['Mes 1', 'Mes 2', 'Mes 3', 'Mes 4', 'Mes 5', 'Mes 6'] };
  const wrap = h('div', { class: 'stack' }); box.append(h('p', { class: 'muted' }, 'Edita las cifras: la tabla calcula entradas, salidas, flujo neto y saldos. Observa cuándo el saldo final se vuelve negativo.'), wrap);
  const num = (v, fn) => h('input', { type: 'text', inputmode: 'decimal', class: 'cell-in', value: String(v), 'aria-label': 'Importe', onchange: e => { const c = parseFloat(String(e.target.value).replace(',', '.').replace(/\s/g, '')); fn(Number.isFinite(c) ? c : 0); draw(); } });
  function draw() {
    clear(wrap);
    const sizeSel = h('label', { class: 'field', style: 'max-width:220px' }, 'Número de períodos', h('select', { onchange: e => { S.n = Number(e.target.value); ['in', 'out'].forEach(k => S.rows[k].forEach(r => { while (r.values.length < 6) r.values.push(0); })); draw(); } }, [3, 4, 5, 6].map(n => h('option', { value: n, selected: S.n === n || null }, n))));
    const cf = calcCashFlow(S.opening, S.rows.in, S.rows.out, S.n);
    const th = h('tr', null, h('th', null, 'Concepto'), ...S.months.slice(0, S.n).map(m => h('th', { class: 'num' }, m)));
    const body = [];
    const sec = (title, key, cls) => { body.push(h('tr', null, h('th', { colspan: S.n + 1 }, title))); S.rows[key].forEach((r, ri) => body.push(h('tr', null, h('td', null, h('input', { type: 'text', value: r.label, 'aria-label': 'Concepto', style: 'min-width:9rem', onchange: e => { r.label = e.target.value; } })), ...Array.from({ length: S.n }, (_, i) => h('td', { class: 'num' }, num(r.values[i] || 0, v => { r.values[i] = v; }))))));
      body.push(h('tr', null, h('td', null, h('button', { class: 'btn sm', onclick: () => { S.rows[key].push({ label: 'Nuevo concepto', values: Array(6).fill(0) }); draw(); } }, '+ Añadir línea'), S.rows[key].length > 1 ? h('button', { class: 'btn sm', onclick: () => { S.rows[key].pop(); draw(); } }, '− Quitar') : null), h('td', { colspan: S.n }))); };
    sec('Entradas de efectivo', 'in'); sec('Salidas de efectivo', 'out');
    const calcRow = (label, arr, fmtf = v => fmtMoney(v, ''), strong) => h('tr', null, h('th', null, label), ...arr.map(v => h('td', { class: 'num ' + (v < 0 ? 'res-bad' : '') }, strong ? h('b', null, fmtf(v)) : fmtf(v))));
    body.push(calcRow('Total entradas', cf.totalIn), calcRow('Total salidas', cf.totalOut), calcRow('Flujo neto', cf.net, v => (v > 0 ? '+' : '') + fmtMoney(v, ''), true), calcRow('Saldo inicial', cf.open), calcRow('Saldo final', cf.close, v => fmtMoney(v, ''), true));
    wrap.append(h('div', { class: 'card stack' }, h('div', { class: 'row' }, h('label', { class: 'field', style: 'max-width:220px' }, 'Saldo inicial', num(S.opening, v => { S.opening = v; })), sizeSel),
      h('div', { class: 'tw' }, h('table', null, h('thead', null, th), h('tbody', null, body)))));
    const dm = cf.firstDeficit;
    wrap.append(h('div', { class: 'card stack' }, h('h2', null, 'Interpretación'),
      dm < 0 ? h('div', { class: 'callout good' }, h('strong', null, 'Sin déficit'), 'El saldo final nunca es negativo en estos períodos. Aun así, un saldo muy bajo puede ser arriesgado: ¿cubre imprevistos?')
        : h('div', { class: 'callout bad' }, h('strong', null, `Déficit desde «${S.months[dm]}»`), `El saldo mínimo es ${fmtMoney(cf.minBalance, '')} en «${S.months[cf.minIndex]}». La empresa necesitaría al menos ese importe de financiación o medidas para corregirlo.`),
      h('p', null, rich('**¿Qué hacer?** Si el déficit es **corto** (desfase de cobros y pagos): sobregiro, crédito comercial, adelantar cobros, retrasar pagos con acuerdo. Si nace de una **inversión** (gasto de capital): préstamo a largo plazo, leasing, capital social o inversionistas. Recuerda sopesar costo, control y riesgo.')),
      h('p', { class: 'small muted' }, 'Una previsión de flujo de caja es una estimación: depende de supuestos de ventas y cobros que pueden fallar.')));
  }
  draw();
}

export async function render(main, r) {
  const t = TABS.some(x => x[0] === r.parts[0]) ? r.parts[0] : (r.parts[0] === 'ej' ? 'ej' : 'ejercicios');
  main.append(pageHead('Laboratorio de herramientas y cálculos', 'Elige, construye e interpreta herramientas; practica cálculos con datos generados y verificados.'));
  if (t !== 'ej') main.append(tabs(TABS, t, id => { location.hash = '#/herramientas/' + id; }));
  const box = h('div'); main.append(box);
  if (t === 'ej') return exercise(box, r.parts[1]);
  ({ ejercicios: exerciseList, calculos: calcs, caja: cashCalc, plan: (b) => b.append(planBuilder('free')) })[t](box, r);
}
