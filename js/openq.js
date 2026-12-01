// Preguntas abiertas: borrador persistente + revelado de esquema/modelo + autoevaluación con rúbrica.
import { h, clear, rich, rp, wordCount, debounce } from './util.js';
import { state, update } from './storage.js';
import { checkNumber, P1_B_CRITERIA, p1BandFromLevels, bandOf, P3_CRITERIA } from './grading.js';
import { chip, oeChip, table, toast } from './ui.js';

const LEVEL_LABELS = ['0 · No alcanza', '1 · Escasa', '2 · Superficial', '3 · Parcial', '4 · Buena', '5 · Excelente'];

export function draftBox(key, { rows = 6, placeholder = 'Escribe tu respuesta…', locked = false, minWords } = {}) {
  const ta = h('textarea', { rows, placeholder, 'aria-label': 'Tu respuesta', disabled: locked || null });
  ta.value = state().drafts[key] || '';
  const wc = h('div', { class: 'wc' }, '');
  const upd = () => { const n = wordCount(ta.value); wc.textContent = `${n} palabras (orientativo${minWords ? `; suele pedirse más de ~${minWords}` : ''})`; };
  const save = debounce(() => update(s => { s.drafts[key] = ta.value; }), 350);
  ta.addEventListener('input', () => { upd(); save(); });
  ta.addEventListener('blur', () => save.flush());
  upd();
  const box = h('div', null, ta, wc); box.ta = ta; return box;
}

export function schemeList(items) {
  return h('ul', null, (items || []).map(i => h('li', null, h('b', null, `[${i.pts}] `), rich(i.desc))));
}

// Autoevaluación por puntos del esquema analítico (checkbox por punto)
export function selfScorer(q, key, onChange) {
  const saved = state().workshop[key]?.checks || {};
  const items = q.markScheme || q.scheme || [];
  const out = h('div', { class: 'stack' });
  const total = h('b', null);
  const recompute = () => {
    let sum = 0; items.forEach((it, i) => { if (saved[i]) sum += it.pts; });
    sum = Math.min(sum, q.points); total.textContent = `${sum} / ${q.points}`;
    update(s => { s.workshop[key] = { ...(s.workshop[key] || {}), checks: { ...saved }, score: sum, points: q.points, ts: Date.now() }; });
    onChange && onChange(sum);
  };
  items.forEach((it, i) => out.append(h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!saved[i], onchange: e => { saved[i] = e.target.checked; recompute(); } }), h('span', null, h('b', null, `[${it.pts}] `), rich(it.desc)))));
  out.append(h('p', null, 'Puntos que me asigno (autoevaluación): ', total), h('button', { class: 'btn sm', onclick: () => { recompute(); toast('Autoevaluación registrada'); } }, 'Registrar mi autoevaluación (aunque sean 0 puntos)'));
  total.textContent = (() => { let s = 0; items.forEach((it, i) => { if (saved[i]) s += it.pts; }); return `${Math.min(s, q.points)} / ${q.points}`; })();
  return out;
}

export function modelBlock(q) {
  const m = q.model;
  if (!m) return null;
  if (typeof m === 'string') return h('div', { class: 'callout good' }, h('strong', null, 'Respuesta modelo (original)'), rp(m));
  return h('div', { class: 'callout good' }, h('strong', null, 'Respuesta modelo de 10 puntos (original)'),
    m.intro ? h('p', null, rich('**Introducción.** ' + m.intro)) : null,
    m.forArgs?.length ? h('div', null, h('b', null, 'Argumentos a favor'), h('ul', null, m.forArgs.map(a => h('li', null, rich(a))))) : null,
    m.againstArgs?.length ? h('div', null, h('b', null, 'Argumentos en contra'), h('ul', null, m.againstArgs.map(a => h('li', null, rich(a))))) : null,
    m.evaluation ? h('p', null, rich('**Evaluación.** ' + m.evaluation)) : null,
    m.conclusion ? h('p', null, rich('**Conclusión.** ' + m.conclusion)) : null,
    m.limitations ? h('p', null, rich('**Limitaciones del caso/análisis.** ' + m.limitations)) : null);
}

export function extraBlocks(q) {
  return [
    q.accept?.length ? h('details', null, h('summary', null, 'Otras respuestas aceptables'), h('ul', null, q.accept.map(a => h('li', null, rich(a))))) : null,
    q.mistakes?.length ? h('details', null, h('summary', null, 'Errores frecuentes'), h('ul', null, q.mistakes.map(a => h('li', null, rich(a))))) : null,
    q.checklist?.length ? h('details', null, h('summary', null, 'Checklist de éxito'), h('ul', null, q.checklist.map(a => h('li', null, rich(a))))) : null,
  ];
}

// Pregunta con puntos ≤ 6 (esquema analítico) o de cálculo objetivo
export function answerView(text) {
  return h('div', { class: 'card tight' }, h('b', { class: 'small muted' }, 'Tu respuesta'), h('p', { style: 'white-space:pre-wrap;margin:.3rem 0 0' }, text && text.trim() ? text : '(sin respuesta)'));
}
export function structuredQuestion(q, key, { showModel = false, onScore, readOnly = false, answerText } = {}) {
  const wrap = h('div', { class: 'qbox' });
  const head = h('div', { class: 'qhead' }, h('span', { class: 'n' }, (q.n ? q.n + '.' : '')), oeChip(q.oe), q.term ? chip(q.term) : null, h('span', { class: 'pts' }, `[${q.points}]`));
  wrap.append(head, h('p', { class: 'q-stem' }, rich(q.text)));
  if (q.kind === 'calc' && q.calc) {
    const inp = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Tu resultado' + (q.calc.unit ? ` (${q.calc.unit})` : ''), 'aria-label': 'Tu resultado' });
    const saved = state().workshop[key]?.calcAnswer; if (saved !== undefined) inp.value = saved;
    const fb = h('div', { 'aria-live': 'polite' });
    const btn = h('button', { class: 'btn primary', onclick: () => {
      const r = checkNumber(inp.value, q.calc.answer, q.calc.tolerance ?? 0.01);
      update(s => { s.workshop[key] = { ...(s.workshop[key] || {}), calcAnswer: inp.value, calcOk: r.ok, ts: Date.now() }; });
      clear(fb);
      fb.append(h('div', { class: 'callout ' + (r.ok ? 'good' : 'bad') }, h('strong', null, r.ok ? '✓ Correcto (corrección objetiva)' : r.reason === 'sign' ? '✗ Casi: revisa el signo' : r.reason === 'no-number' ? 'Escribe un número' : '✗ No coincide'),
        h('p', null, 'Resultado esperado: ', h('b', null, `${q.calc.answer} ${q.calc.unit || ''}`)), h('ol', null, (q.calc.steps || []).map(s => h('li', null, rich(s))))));
      onScore && onScore(r.ok ? q.points : 0, true);
    } }, 'Comprobar');
    if (!readOnly) wrap.append(h('div', { class: 'row' }, h('div', { style: 'flex:1 1 200px' }, inp), btn), fb);
    if (readOnly) wrap.append(h('p', null, 'Tu respuesta: ', h('b', null, saved ?? '—')));
    if (showModel) wrap.append(h('div', { class: 'callout good' }, h('strong', null, 'Solución'), h('p', null, `${q.calc.answer} ${q.calc.unit || ''}`), h('ol', null, (q.calc.steps || []).map(s => h('li', null, rich(s))))));
    return wrap;
  }
  wrap.append(answerText !== undefined ? answerView(answerText) : draftBox(key, { rows: q.points >= 6 ? 8 : q.points >= 4 ? 5 : 3, locked: readOnly }));
  const reveal = h('div', { class: 'stack' });
  const doReveal = () => {
    clear(reveal);
    reveal.append(h('h3', null, 'Esquema de calificación'), selfScorer(q, key, onScore), modelBlock(q), ...extraBlocks(q),
      h('p', { class: 'small muted' }, 'Compara con honestidad: cada punto se gana por lo que dices, no por las palabras clave.'));
  };
  if (showModel) doReveal();
  else wrap.append(h('button', { class: 'btn', onclick: e => { e.target.remove(); doReveal(); } }, 'Ver esquema y modelo, y autoevaluarme'));
  wrap.append(reveal);
  return wrap;
}

// Pregunta larga de 10 puntos (bandas)
export function longQuestion(q, key, { showModel = false, onScore, readOnly = false, answerText } = {}) {
  const wrap = h('div', { class: 'qbox' });
  wrap.append(h('div', { class: 'qhead' }, h('span', { class: 'n' }, q.n ? q.n + '.' : ''), oeChip(q.oe || 'OE3'), q.term ? chip(q.term) : null, h('span', { class: 'pts' }, `[${q.points || 10}]`)),
    h('p', { class: 'q-stem' }, rich(q.text)),
    h('details', null, h('summary', null, 'Plan de respuesta de 10 puntos (guía pedagógica)'), h('ol', null, ['Introducción breve (1–2 frases, define el término clave)', 'Argumento a favor con herramienta + dato del caso', 'Argumento en contra / otra parte interesada con dato', 'Evaluación: pesa ambos lados con juicio', 'Conclusión que responde la pregunta + una limitación del caso o análisis'].map(x => h('li', null, x))), h('p', { class: 'small muted' }, 'Es una estructura sugerida, no una exigencia formal del IB.')));
  wrap.append(answerText !== undefined ? answerView(answerText) : draftBox(key, { rows: 14, locked: readOnly, placeholder: 'Desarrolla tu argumento…', minWords: 300 }));
  const reveal = h('div', { class: 'stack' });
  const doReveal = () => {
    clear(reveal);
    const saved = state().workshop[key]?.levels || {};
    const out = h('div', { class: 'card tight stack' });
    const sug = h('p', null);
    const manual = h('input', { type: 'number', min: 0, max: q.points || 10, inputmode: 'numeric', style: 'max-width:7rem', 'aria-label': 'Puntos finales que me asigno' });
    manual.value = state().workshop[key]?.score ?? '';
    const levels = { ...saved };
    const refresh = () => {
      const b = p1BandFromLevels(P1_B_CRITERIA.map(c => levels[c.id]));
      sug.textContent = b ? `Estimación según tus niveles: banda ${b.band}. Es tu juicio global; la banda no se suma por criterios.` : 'Elige un nivel en cada criterio para obtener una banda orientativa.';
      update(s => { s.workshop[key] = { ...(s.workshop[key] || {}), levels: { ...levels }, ts: Date.now() }; });
    };
    out.append(h('h3', null, 'Autoevaluación por bandas'), h('p', { class: 'small muted' }, 'La corrección oficial usa un juicio global de la banda (0, 1–2, 3–4, 5–6, 7–8, 9–10). Estima el nivel de cada aspecto.'));
    P1_B_CRITERIA.forEach(c => out.append(h('label', { class: 'field' }, c.label, h('select', { onchange: e => { levels[c.id] = e.target.value === '' ? undefined : Number(e.target.value); refresh(); } }, h('option', { value: '' }, 'Elige nivel…'), LEVEL_LABELS.map((l, i) => h('option', { value: i, selected: levels[c.id] === i || null }, l))))));
    out.append(sug, h('label', { class: 'field' }, 'Puntos finales que me asigno (0–10)', manual));
    manual.addEventListener('change', () => { const v = Math.max(0, Math.min(q.points || 10, Number(manual.value) || 0)); manual.value = v; update(s => { s.workshop[key] = { ...(s.workshop[key] || {}), score: v, points: q.points || 10, ts: Date.now() }; }); onScore && onScore(v); });
    refresh();
    reveal.append(h('h3', null, 'Qué distingue las bandas en esta pregunta'), rp(q.bandsNote || ''),
      q.keyData?.length ? h('div', null, h('b', null, 'Datos del caso que debías usar'), h('ul', null, q.keyData.map(k => h('li', null, rich(k))))) : null,
      modelBlock(q), samplesCompare(q), ...extraBlocks(q), out);
  };
  if (showModel) doReveal();
  else wrap.append(h('button', { class: 'btn', onclick: e => { e.target.remove(); doReveal(); } }, 'Ver modelo, niveles de ejemplo y autoevaluarme'));
  wrap.append(reveal);
  return wrap;
}

export function samplesCompare(q) {
  if (!q.samples?.length) return null;
  return h('div', { class: 'stack' }, h('h3', null, 'Comparador de niveles'), h('div', { class: 'grid g3' }, q.samples.map(s => h('div', { class: 'card tight' }, h('div', { class: 'row between' }, h('b', null, 'Banda ' + s.band)), rp(s.text), h('p', { class: 'small muted' }, rich('**Por qué:** ' + s.why))))));
}

// Rúbrica A–D de la pregunta de 17 puntos (autoevaluación por criterio)
export function criteriaScorer(key, onChange) {
  const saved = state().workshop[key]?.crit || {};
  const out = h('div', { class: 'stack' });
  const total = h('b', null);
  const calc = () => P3_CRITERIA.reduce((a, c) => a + (Number.isFinite(saved[c.id]) ? saved[c.id] : 0), 0);
  const upd = () => {
    const filled = P3_CRITERIA.filter(c => Number.isFinite(saved[c.id])).length;
    total.textContent = `${calc()} / 17` + (filled < 4 ? ` (faltan ${4 - filled} criterios)` : '');
    update(s => { s.workshop[key] = { ...(s.workshop[key] || {}), crit: { ...saved }, score: filled === 4 ? calc() : (s.workshop[key]?.score ?? null), complete: filled === 4, points: 17, ts: Date.now() }; });
    onChange && onChange(filled === 4 ? calc() : null, { ...saved });
  };
  P3_CRITERIA.forEach(c => {
    const sel = h('select', { 'aria-label': `Criterio ${c.id}`, onchange: e => { saved[c.id] = e.target.value === '' ? undefined : Number(e.target.value); upd(); } },
      h('option', { value: '' }, 'Elige tu puntuación…'),
      c.levels.flatMap(l => l.pts.map(p => h('option', { value: p, selected: saved[c.id] === p || null }, `${p} · ${l.d.length > 70 ? l.d.slice(0, 68) + '…' : l.d}`))));
    out.append(h('div', { class: 'card tight stack' }, h('div', { class: 'row between' }, h('b', null, `Criterio ${c.id}: ${c.title}`), chip(`máx. ${c.max}`)), h('p', { class: 'small muted' }, c.question),
      h('details', null, h('summary', null, 'Ver descriptores completos'), h('ul', null, c.levels.map(l => h('li', null, h('b', null, l.pts.join('–') + ': '), l.d)))), sel));
  });
  out.append(h('p', null, 'Mi puntuación autoasignada: ', total));
  upd();
  return out;
}

export function planModelBlock(q3) {
  const m = q3.modelPlan; if (!m) return null;
  return h('div', { class: 'callout good stack' }, h('strong', null, 'Plan modelo de cinco años (original)'),
    m.intro ? h('p', null, rich('**Introducción.** ' + m.intro)) : null, m.diagnosis ? h('p', null, rich('**Diagnóstico.** ' + m.diagnosis)) : null,
    m.phases?.length ? table(['Cuándo', 'Fase', 'Acciones y justificación', 'Herramienta / área', 'Recurso', 'Indicador', 'Riesgo'], m.phases.map(p => [p.when, p.title, (p.actions || []).join(' · ') + (p.justification ? ' — ' + p.justification : ''), [p.tool, p.area].filter(Boolean).join(' / '), p.resource || '', p.kpi || '', p.risk || ''])) : null,
    m.impact ? h('p', null, rich('**Impacto y relaciones entre áreas.** ' + m.impact)) : null, m.risks ? h('p', null, rich('**Riesgos y límites.** ' + m.risks)) : null, m.conclusion ? h('p', null, rich('**Conclusión.** ' + m.conclusion)) : null);
}
