import { h, clear, rich, rp, wordCount, mmss, uid, fmtDate, debounce } from '../util.js';
import { state, update } from '../storage.js';
import { D, BLOCK, PAPERS } from '../data.js';
import { chip, oeChip, tabs, pageHead, table, confirmDialog, toast, blockChips, bar } from '../ui.js';
import * as T from '../timer.js';
import { checkNumber, diagnosticHints, P3_CRITERIA } from '../grading.js';
import { structuredQuestion, longQuestion, criteriaScorer, planModelBlock, answerView, modelBlock, extraBlocks } from '../openq.js';
import { setCleanup } from '../app.js';

const ICONS = { bag: '🎒', food: '🍲', water: '💧', book: '📚', health: '⚕️', solar: '☀️', bike: '🚲', stove: '🔥' };

// ---------- Estímulos ----------
export function renderCaseP1(c, a) {
  const hl = (a && a.hl) || {};
  const box = h('div', { class: 'stack' }, h('h2', null, c.title), h('p', { class: 'small muted' }, `${c.company} · ${c.industry || ''}`));
  c.case.forEach((p, i) => {
    const row = h('div', { class: 'para' }, h('div', { class: 'n' }, String(i + 1)), h('div', { class: hl[i + 1] ? 'sent picked' : 'sent', title: 'Toca para resaltar', onclick: e => { e.currentTarget.classList.toggle('picked'); if (a) update(s => { const x = s.attempts.find(z => z.id === a.id); if (x) { x.hl = x.hl || {}; if (x.hl[i + 1]) delete x.hl[i + 1]; else x.hl[i + 1] = 1; } }); } }, rp(p)));
    box.append(row);
  });
  (c.exhibits || []).forEach(x => box.append(h('div', null, h('b', null, x.title), table(x.head, x.rows, { caption: x.note }))));
  return box;
}
export function renderStimulusP3(c) {
  const box = h('div', { class: 'stack' });
  box.append(h('h2', null, c.title), h('p', { class: 'small muted' }, [c.organization, c.sector, c.country].filter(Boolean).join(' · ')));
  (c.intro || []).forEach(p => box.append(rp(p)));
  if (c.product) box.append(h('div', { class: 'card tight', style: 'display:flex;gap:.8rem;align-items:center' }, h('div', { style: 'font-size:2.4rem' }, ICONS[c.product.icon] || '📦'), h('div', null, h('b', null, c.product.name), h('p', { class: 'small', style: 'margin:0' }, rich(c.product.description)))));
  (c.resources || []).forEach(r => box.append(h('div', { class: 'card tight', id: 'res-' + r.id }, h('div', { class: 'row' }, h('b', null, `Recurso ${r.id.replace('R', '')} – ${r.title}`), chip(r.kind)), r.from ? h('p', { class: 'small muted' }, r.from) : null,
    ...(r.paras || []).map(p => rp(p)), r.table ? table(r.table.head, r.table.rows) : null)));
  box.append(h('p', { class: 'small muted' }, 'Los nombres de países, lugares, productos, empresas e individuos son ficticios. Cualquier parecido con la realidad es coincidencia.'));
  return box;
}
function prePublished(c) {
  const p = c.prePublished; if (!p) return null;
  return h('div', { class: 'card stack' }, h('h2', null, 'Enunciado previamente publicado'), h('p', { class: 'small muted' }, 'En el examen real se publica tres meses antes: te dice qué investigar. El caso completo solo se ve el día de la prueba.'),
    h('b', null, 'Temas que debes investigar (≈ 5 horas)'), h('ul', null, (p.topics || []).map(t => h('li', null, rich(t)))),
    p.terms?.length ? h('div', null, h('b', null, 'Términos útiles'), h('ul', null, p.terms.map(t => h('li', null, rich(`**${t.t}:** ${t.d}`))))) : null,
    h('b', null, 'Inicio del caso'), ...(p.opening || []).map(x => rp(x)));
}

// ---------- Intentos ----------
const getA = id => state().attempts.find(a => a.id === id);
const mutate = (id, fn) => update(s => { const a = s.attempts.find(x => x.id === id); if (a) fn(a, s); });
const caseOf = a => (a.kind === 'p1' ? D.case1ById : D.case3ById)[a.caseId];

function newAttempt(kind, caseId, mode) {
  const c = (kind === 'p1' ? D.case1ById : D.case3ById)[caseId];
  const cfg = kind === 'p1' ? state().settings.timeP1 : state().settings.timeP3;
  const phases = kind === 'p1' ? T.buildPhasesP1(cfg) : T.buildPhasesP3(cfg);
  const a = { id: uid('at'), kind, caseId, title: c.title, mode, status: 'reading', createdAt: Date.now(), timer: T.createTimer(phases, mode), answers: {}, calcAns: {}, calcOk: {}, prepAns: {}, choiceB: null, notes: '', hl: {}, cfg: { ...cfg } };
  update(s => { s.attempts.push(a); });
  return a;
}
export function scoreOf(a, key) { const w = state().workshop[`${a.id}:${key}`]; return w && Number.isFinite(w.score) ? w.score : null; }

export function summarize(a) {
  const c = caseOf(a); if (!c) return null;
  let conf = 0, self = 0, pend = 0; const items = [];
  const add = (key, label, pts, objective, got, blocks) => { items.push({ key, label, pts, objective, got, blocks }); if (got === null) pend += pts; else if (objective) conf += got; else self += got; };
  if (a.kind === 'p1') {
    c.sectionA.forEach(q => { const key = 'A' + q.n; if (q.kind === 'calc') add(key, `P${q.n}`, q.points, true, a.calcOk?.[key] ? q.points : 0, q.blocks); else add(key, `P${q.n}`, q.points, false, scoreOf(a, key), q.blocks); });
    const ch = c.sectionB.find(q => q.n === a.choiceB);
    if (ch) add('B' + ch.n, `P${ch.n} (Sección B)`, 10, false, scoreOf(a, 'B' + ch.n), ch.blocks); else { items.push({ key: 'B', label: 'Sección B (sin elegir)', pts: 10, objective: false, got: null, blocks: [] }); pend += 10; }
    const max = 30;
    const secA = items.filter(i => i.key.startsWith('A')), secB = items.filter(i => i.key.startsWith('B'));
    const part = arr => ({ got: arr.reduce((x, i) => x + (i.got || 0), 0), max: arr.reduce((x, i) => x + i.pts, 0), pending: arr.reduce((x, i) => x + (i.got === null ? i.pts : 0), 0) });
    return { got: conf + self, max, confirmed: conf, self, pending: pend, A: part(secA), B: part(secB), items };
  }
  add('q1', 'Pregunta 1', 2, false, scoreOf(a, 'q1'), ['P3-01']);
  add('q2', 'Pregunta 2', 6, false, scoreOf(a, 'q2'), ['P3-02']);
  const w3 = state().workshop[`${a.id}:q3`];
  add('q3', 'Pregunta 3', 17, false, w3 && w3.complete ? w3.score : null, ['P3-03', 'P3-04', 'P3-05']);
  return { got: conf + self, max: 25, confirmed: conf, self, pending: pend, items, crit: w3?.crit || null };
}
function finalize(a) {
  const c = caseOf(a);
  mutate(a.id, x => {
    x.status = 'submitted'; x.submittedAt = Date.now();
    if (x.kind === 'p1') c.sectionA.filter(q => q.kind === 'calc').forEach(q => { const k = 'A' + q.n; x.calcOk[k] = checkNumber(x.calcAns[k], q.calc.answer, q.calc.tolerance ?? 0.01).ok; });
    else (c.prep || []).forEach(p => { x.prepOk = x.prepOk || {}; x.prepOk[p.id] = checkNumber(x.prepAns[p.id], p.answer, p.tolerance ?? 0.01).ok; });
  });
  const fin = getA(a.id); const sm = summarize(fin);
  mutate(a.id, x => { x.total = { got: sm.got, max: sm.max, pending: sm.pending }; });
}

// ---------- Listado ----------
function timeConfig(kind, onChange) {
  const cfg = kind === 'p1' ? state().settings.timeP1 : state().settings.timeP3;
  const fields = kind === 'p1' ? [['read', 'Lectura previa'], ['a', 'Sección A'], ['b', 'Sección B'], ['review', 'Planificación y revisión']] : [['read', 'Lectura previa'], ['q1', 'Pregunta 1 (2 pts)'], ['q2', 'Pregunta 2 (6 pts)'], ['q3', 'Pregunta 3 (17 pts)'], ['review', 'Revisión']];
  const total = kind === 'p1' ? 90 : 75; const sum = () => (kind === 'p1' ? T.sumP1(cfg) : T.sumP3(cfg));
  const msg = h('p', { class: 'small', 'aria-live': 'polite' });
  const upd = () => { const s = sum(); msg.textContent = s === total ? `✓ La escritura suma ${total} min (+${cfg.read} min de lectura previa).` : `⚠ La escritura suma ${s} min; debe sumar ${total}.`; msg.className = 'small ' + (s === total ? 'res-ok' : 'res-bad'); onChange && onChange(s === total); };
  const box = h('div', { class: 'grid g4' }, fields.map(([k, l]) => h('label', { class: 'field' }, l + ' (min)', h('input', { type: 'number', min: 0, max: 90, inputmode: 'numeric', value: cfg[k], onchange: e => { const v = Math.max(0, Math.min(90, Math.round(Number(e.target.value) || 0))); e.target.value = v; update(s => { (kind === 'p1' ? s.settings.timeP1 : s.settings.timeP3)[k] = v; }); cfg[k] = v; upd(); } }))));
  upd();
  return h('details', null, h('summary', null, 'Reparto del tiempo (configurable)'), box, msg, h('p', { class: 'small muted' }, 'Sugerido: ' + (kind === 'p1' ? 'A ≈ 40, B ≈ 40, revisión ≈ 10 (≈ 1 minuto por punto). ' : 'P1 ≈ 5, P2 ≈ 15, P3 ≈ 45, revisión ≈ 10. ') + 'Es una estrategia personal, no una regla oficial.'));
}

function list(main, r) {
  const filter = r.params.paper || '';
  const open = state().attempts.filter(a => a.status !== 'submitted');
  const hist = state().attempts.filter(a => a.status === 'submitted').slice().reverse();
  let mode = 'exam'; let okP1 = true, okP3 = true;
  main.append(pageHead('Simulacros: modo examen real', 'Casos originales completos, con esquema de calificación y modelo. El navegador no es un sistema de supervisión: la honestidad es tuya.'));
  if (open.length) main.append(h('div', { class: 'callout warn' }, h('strong', null, 'Tienes intentos en curso'), h('ul', null, open.map(a => h('li', null, h('a', { href: '#/simulacros/run/' + a.id }, `${a.kind === 'p1' ? 'Prueba 1' : 'Prueba 3'} · ${a.title}`), ` (${a.mode === 'exam' ? 'examen' : 'práctica'}) `, h('button', { class: 'btn sm danger', onclick: async () => { if (await confirmDialog('¿Descartar este intento sin entregarlo?', 'Descartar')) { update(s => { s.attempts = s.attempts.filter(x => x.id !== a.id); }); render(clear(main), r); } } }, 'Descartar'))))));
  const modeSel = h('div', { class: 'card stack' }, h('b', null, 'Modo'), h('div', { class: 'pills' },
    ...[['exam', 'Examen cronometrado'], ['practice', 'Práctica libre (puedes pausar y saltar la lectura)']].map(([m, l]) => h('button', { class: 'chip' + (m === mode ? ' sel' : ''), 'aria-pressed': String(m === mode), onclick: e => { mode = m; [...e.target.parentNode.children].forEach(c => { c.classList.remove('sel'); c.setAttribute('aria-pressed', 'false'); }); e.target.classList.add('sel'); e.target.setAttribute('aria-pressed', 'true'); } }, l))),
    h('p', { class: 'small muted' }, 'En modo examen no hay pistas, teoría ni soluciones hasta entregar, y el tiempo no se reinicia al recargar. Las soluciones se muestran solo después de entregar.'));
  main.append(modeSel);
  const secs = [['p1', 'Prueba 1 · 30 puntos', D.cases1], ['p3', 'Prueba 3 · 25 puntos (NS)', D.cases3]].filter(([k]) => !filter || filter.toLowerCase() === k);
  secs.forEach(([kind, title, cases]) => {
    const startBtns = [];
    main.append(h('section', { style: 'margin-top:1.2rem' }, h('h2', null, title), h('div', { class: 'card' }, timeConfig(kind, ok => { startBtns.forEach(b => { b.disabled = !ok; }); })),
      h('div', { class: 'grid auto', style: 'margin-top:1rem' }, cases.map(c => {
        const done = state().attempts.filter(a => a.caseId === c.id && a.status === 'submitted');
        const b = h('button', { class: 'btn primary', onclick: () => { const a = newAttempt(kind, c.id, mode); location.hash = '#/simulacros/run/' + a.id; } }, '▶ Empezar');
        startBtns.push(b);
        return h('div', { class: 'card stack' }, h('strong', null, c.title), h('p', { class: 'small muted' }, kind === 'p1' ? `${c.company} · ${c.industry}` : `${c.organization} · ${c.country || ''}`), h('div', { class: 'pills' }, blockChips((c.blocks || []).slice(0, 3))),
          done.length ? h('p', { class: 'small' }, `Intentos: ${done.length} · último ${done[done.length - 1].total ? done[done.length - 1].total.got + '/' + done[done.length - 1].total.max : '—'}`) : null,
          h('div', { class: 'row' }, b, kind === 'p1' ? h('button', { class: 'btn', onclick: () => import('../ui.js').then(u => u.openDialog(prePublished(c), { title: c.title })) }, 'Enunciado previo') : null));
      }))));
  });
  main.append(h('section', { style: 'margin-top:1.5rem' }, h('h2', null, 'Historial'), hist.length ? h('div', { class: 'tw' }, h('table', null, h('thead', null, h('tr', null, ['Fecha', 'Prueba', 'Caso', 'Resultado', ''].map(x => h('th', null, x)))),
    h('tbody', null, hist.map(a => h('tr', null, h('td', null, fmtDate(a.submittedAt)), h('td', null, a.kind === 'p1' ? 'P1' : 'P3'), h('td', null, a.title), h('td', null, a.total ? `${a.total.got}/${a.total.max}` + (a.total.pending ? ` (pend. ${a.total.pending})` : '') : '—'), h('td', null, h('a', { class: 'btn sm', href: '#/simulacros/result/' + a.id }, 'Ver'))))))) : h('p', { class: 'muted' }, 'Aún no hay simulacros entregados.')));
}

// ---------- Ejecución ----------
function run(main, id) {
  let a = getA(id);
  if (!a) { main.append(h('div', { class: 'card' }, 'Intento no encontrado.', h('a', { href: '#/simulacros' }, ' Volver'))); return; }
  if (a.status === 'submitted') { location.hash = '#/simulacros/result/' + id; return; }
  const c = caseOf(a);
  const timerEl = h('div', { class: 'timer' });
  const body = h('div');
  let phaseIdx = -1, tick = null, paperPane = 'stim';
  let paused = false;
  main.append(timerEl, body);
  const exam = a.mode === 'exam';

  function submit(auto) {
    clearInterval(tick); window.removeEventListener('beforeunload', warn);
    finalize(a); location.hash = '#/simulacros/result/' + a.id;
    if (auto) toast('Se acabó el tiempo: tu intento se entregó automáticamente.', 6000);
  }
  const warn = e => { e.preventDefault(); e.returnValue = ''; };
  window.addEventListener('beforeunload', warn);
  setCleanup(() => { clearInterval(tick); window.removeEventListener('beforeunload', warn); });

  async function askSubmit() {
    a = getA(id);
    let msg = '¿Entregar el intento? Después no podrás editar las respuestas.';
    if (a.kind === 'p1') { const miss = c.sectionA.filter(q => q.kind !== 'calc' && !(a.answers['A' + q.n] || '').trim()).length + c.sectionA.filter(q => q.kind === 'calc' && !(a.calcAns['A' + q.n] || '').trim()).length; if (miss) msg = `Tienes ${miss} pregunta(s) de la Sección A sin responder. ` + msg; if (!a.choiceB || !(a.answers['B' + a.choiceB] || '').trim()) msg = 'No has elegido o respondido una pregunta de la Sección B (vale 10 puntos). ' + msg; }
    else { const miss = ['q1', 'q2', 'q3'].filter(k => !(a.answers[k] || '').trim()); if (miss.length) msg = `Faltan: ${miss.map(k => k.toUpperCase().replace('Q', 'Pregunta ')).join(', ')}. En la Prueba 3 las tres preguntas son obligatorias; el intento se considerará incompleto. ` + msg; }
    if (await confirmDialog(msg, 'Entregar')) submit(false);
  }

  function drawTimer() {
    a = getA(id); const t = a.timer;
    if (T.isExpired(t)) return submit(true);
    const cp = T.currentPhase(t); const idx = cp.index;
    if (idx !== phaseIdx) { phaseIdx = idx; mutate(id, x => { x.status = idx === 0 && x.timer.phases[0].ms > 0 && x.timer.phases[0].reading ? 'reading' : 'writing'; }); drawBody(); }
    const rem = T.remaining(t);
    timerEl.classList.toggle('low', rem < 5 * 60000);
    clear(timerEl);
    const sugg = suggest(a, cp);
    timerEl.append(h('div', null, h('div', { class: 'small' }, `${cp.phase.label}${paused ? ' · en pausa' : ''}`), h('div', { class: 't' }, mmss(cp.phaseRemaining))), h('div', null, h('div', { class: 'small' }, 'Tiempo total restante'), h('b', null, mmss(rem))), sugg ? h('div', { class: 'small' }, sugg) : null,
      h('div', { class: 'row' },
        !exam && cp.phase.reading ? h('button', { class: 'btn sm', onclick: () => { mutate(id, x => T.skipPhase(x.timer)); drawTimer(); } }, 'Saltar lectura') : null,
        !exam ? h('button', { class: 'btn sm', onclick: () => { mutate(id, x => (x.timer.pausedAt === null ? T.pause(x.timer) : T.resume(x.timer))); paused = !!getA(id).timer.pausedAt; drawBody(); drawTimer(); } }, paused ? '▶ Reanudar' : '⏸ Pausar') : null,
        !cp.phase.reading ? h('button', { class: 'btn sm', onclick: askSubmit }, 'Entregar') : null));
  }
  function suggest(a, cp) {
    if (cp.phase.reading) return 'Lectura previa: no puedes escribir todavía. Subraya verbos y datos.';
    const cfg = a.cfg; const e = cp.phaseElapsed / 60000;
    if (a.kind === 'p1') { if (e < cfg.a) return 'Ritmo sugerido: Sección A (todas)'; if (e < cfg.a + cfg.b) return 'Ritmo sugerido: Sección B (elige una)'; return 'Ritmo sugerido: revisión'; }
    if (e < cfg.q1) return 'Ritmo sugerido: Pregunta 1'; if (e < cfg.q1 + cfg.q2) return 'Ritmo sugerido: Pregunta 2'; if (e < cfg.q1 + cfg.q2 + cfg.q3) return 'Ritmo sugerido: Pregunta 3 (plan)'; return 'Ritmo sugerido: revisión';
  }

  const save = (key, v) => mutate(id, x => { x.answers[key] = v; });
  const saveD = debounce(save, 300);
  function ta(key, rows, ph) {
    const t = h('textarea', { rows, placeholder: ph || 'Escribe aquí…', 'aria-label': 'Respuesta ' + key }); t.value = getA(id).answers[key] || '';
    const wc = h('div', { class: 'wc' }); const u = () => { wc.textContent = wordCount(t.value) + ' palabras (orientativo)'; }; u();
    t.addEventListener('input', () => { u(); saveD(key, t.value); }); t.addEventListener('blur', () => saveD.flush(key, t.value));
    return h('div', null, t, wc);
  }
  function verbHelp(term) { if (exam) return null; const v = D.terms.find(t => t.term.toLowerCase() === String(term).toLowerCase()); return v ? h('details', null, h('summary', { class: 'small' }, `Recordatorio: ${v.term}`), rp(v.plain), h('ul', null, (v.structure || []).map(s => h('li', null, rich(s))))) : null; }

  function notesPane() {
    const t = h('textarea', { rows: 3, placeholder: 'Anotaciones personales (verbos, datos, ideas)…', 'aria-label': 'Anotaciones' }); t.value = getA(id).notes || '';
    t.addEventListener('input', debounce(() => mutate(id, x => { x.notes = t.value; }), 300));
    return h('details', null, h('summary', null, 'Mis anotaciones'), t);
  }

  function drawBody() {
    clear(body); a = getA(id);
    const reading = phaseIdx === 0 && a.timer.phases[0].reading;
    const stim = a.kind === 'p1' ? renderCaseP1(c, a) : renderStimulusP3(c);
    const stimBox = h('div', { class: 'card stim pane' }, stim, notesPane());
    if (reading) { body.append(h('div', { class: 'callout exam' }, h('strong', null, 'Lectura previa'), 'Lee el estímulo con atención. No se puede escribir hasta que termine la lectura. ' + (a.kind === 'p1' ? 'Marca mentalmente verbos y datos; toca un párrafo para resaltarlo.' : 'Localiza la necesidad humana, los desafíos y las pistas para tu plan.')), stimBox); return; }
    if (paused) { body.append(h('div', { class: 'card center' }, h('h2', null, 'En pausa'), h('p', null, 'El contenido está oculto mientras el reloj está detenido (modo práctica).'))); return; }
    const ans = h('div', { class: 'pane ans stack' });
    if (a.kind === 'p1') {
      ans.append(h('h2', null, 'Sección A · responde todas [20]'));
      c.sectionA.forEach(q => {
        const key = 'A' + q.n;
        const qb = h('div', { class: 'qbox' }, h('div', { class: 'qhead' }, h('span', { class: 'n' }, q.n + '.'), oeChip(q.oe), chip(q.term), h('span', { class: 'pts' }, `[${q.points}]`)), h('p', { class: 'q-stem' }, rich(q.text)), verbHelp(q.term));
        if (q.kind === 'calc') {
          const inp = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Tu resultado' + (q.calc?.unit ? ` (${q.calc.unit})` : ''), 'aria-label': 'Resultado' }); inp.value = a.calcAns[key] || '';
          inp.addEventListener('input', () => mutate(id, x => { x.calcAns[key] = inp.value; }));
          qb.append(inp, h('p', { class: 'small muted' }, 'Escribe el resultado y, si quieres, tu desarrollo en las anotaciones. Acepta coma o punto decimal.'));
        } else qb.append(ta(key, q.points >= 6 ? 9 : q.points >= 4 ? 6 : 3));
        ans.append(qb);
      });
      ans.append(h('h2', null, 'Sección B · elige UNA pregunta [10]'));
      c.sectionB.forEach(q => {
        const chosen = a.choiceB === q.n; const other = a.choiceB && a.choiceB !== q.n;
        const qb = h('div', { class: 'qbox' + (other ? ' locked' : '') }, h('label', { class: 'check' }, h('input', { type: 'radio', name: 'bsel', checked: chosen || null, onchange: () => { mutate(id, x => { x.choiceB = q.n; }); drawBody(); } }), h('div', null, h('div', { class: 'qhead' }, h('span', { class: 'n' }, q.n + '.'), oeChip(q.oe), chip(q.term), h('span', { class: 'pts' }, '[10]')), h('p', { class: 'q-stem' }, rich(q.text)))));
        if (chosen) { qb.append(verbHelp(q.term), ta('B' + q.n, 16, 'Intro breve · argumento a favor · en contra · evaluación · conclusión con limitaciones')); if (!exam) qb.append(h('p', { class: 'small muted' }, 'Guía: introducción, argumento a favor con dato, argumento en contra con dato, evaluación, conclusión + limitación.')); }
        ans.append(qb);
      });
    } else {
      if (c.prep?.length) ans.append(h('div', { class: 'qbox' }, h('h2', null, 'Cálculos de apoyo (opcional)'), h('p', { class: 'small muted' }, 'Se corrigen automáticamente al entregar; no suman a los 25 puntos.'),
        ...c.prep.map(p => h('label', { class: 'field' }, p.label, h('input', { type: 'text', inputmode: 'decimal', value: a.prepAns[p.id] || '', oninput: e => mutate(id, x => { x.prepAns[p.id] = e.target.value; }) })))));
      ans.append(h('div', { class: 'qbox' }, h('div', { class: 'qhead' }, h('span', { class: 'n' }, '1.'), chip('Describir', 'oe1'), h('span', { class: 'pts' }, '[2]')), h('p', { class: 'q-stem' }, rich(c.q1.text)), ta('q1', 4)),
        h('div', { class: 'qbox' }, h('div', { class: 'qhead' }, h('span', { class: 'n' }, '2.'), chip('Explicar', 'oe2'), h('span', { class: 'pts' }, '[6]')), h('p', { class: 'q-stem' }, rich(c.q2.text)), ta('q2', 9)),
        h('div', { class: 'qbox' }, h('div', { class: 'qhead' }, h('span', { class: 'n' }, '3.'), chip('Recomendar', 'oe3'), h('span', { class: 'pts' }, '[17]')), h('p', { class: 'q-stem' }, rich(c.q3.text)), planHelper(a), ta('q3', 22, 'Recomendación · diagnóstico · plan por años o fases · impacto y relaciones entre áreas · riesgos · conclusión')));
    }
    ans.append(h('div', { class: 'sticky-actions' }, h('button', { class: 'btn primary', onclick: askSubmit }, 'Entregar intento'), h('span', { class: 'small muted' }, 'Tus respuestas se guardan automáticamente en este dispositivo.')));
    const sw = h('div', { class: 'pane-switch' }, h('button', { class: 'btn sm' + (paperPane === 'stim' ? ' primary' : ''), onclick: () => { paperPane = 'stim'; drawBody(); } }, '📄 Estímulo'), h('button', { class: 'btn sm' + (paperPane === 'ans' ? ' primary' : ''), onclick: () => { paperPane = 'ans'; drawBody(); } }, '✍️ Respuestas'));
    body.append(sw, h('div', { class: 'paper tab-' + paperPane }, stimBox, ans));
  }
  function planHelper(a) {
    const rows = state().plans[a.id] || [];
    const wrap = h('details', null, h('summary', null, 'Mi esquema de plan (opcional)'));
    const inner = h('div', { class: 'stack' });
    const draw = () => {
      clear(inner); const cur = state().plans[a.id] || [];
      inner.append(h('p', { class: 'small muted' }, 'Organiza tus acciones; se detectan los recursos sin usar. Luego redáctalo con tus palabras: no se genera ensayo automático.'));
      cur.forEach((r, i) => inner.append(h('div', { class: 'row' }, h('input', { type: 'text', value: r.when || '', placeholder: 'Año/fase', style: 'max-width:7rem', oninput: e => { update(s => { s.plans[a.id][i].when = e.target.value; }); } }), h('input', { type: 'text', value: r.action || '', placeholder: 'Acción + justificación + recurso (R2…)', style: 'flex:1', oninput: e => { update(s => { s.plans[a.id][i].action = e.target.value; }); } }), h('button', { class: 'btn sm', onclick: () => { update(s => { s.plans[a.id].splice(i, 1); }); draw(); } }, '✕'))));
      inner.append(h('button', { class: 'btn sm', onclick: () => { update(s => { (s.plans[a.id] ||= []).push({ when: 'Año ' + ((s.plans[a.id] || []).length + 1), action: '' }); }); draw(); } }, '+ Añadir acción'));
      const txt = cur.map(r => r.action + ' ' + r.when).join(' ');
      const unused = (c.resources || []).map(r => r.id).filter(id => !new RegExp(`\\b${id}\\b|recurso\\s*${id.slice(1)}\\b`, 'i').test(txt));
      if (cur.length) inner.append(h('p', { class: 'small' }, unused.length ? `Recursos aún sin usar en tu esquema: ${unused.join(', ')}` : '✓ Tu esquema menciona todos los recursos.'));
    };
    draw(); wrap.append(inner); return wrap;
  }

  drawTimer();
  tick = setInterval(drawTimer, 1000);
  drawBody();
}

// ---------- Resultados ----------
function result(main, id) {
  const a = getA(id);
  if (!a) { main.append(h('div', { class: 'card' }, 'Resultado no encontrado.')); return; }
  if (a.status !== 'submitted') { location.hash = '#/simulacros/run/' + id; return; }
  const c = caseOf(a);
  const box = h('div', { class: 'stack' });
  const sumEl = h('div');
  const draw = () => {
    const sm = summarize(getA(id)); clear(sumEl);
    const pctv = sm.max ? Math.round((sm.got / sm.max) * 100) : 0;
    sumEl.append(h('div', { class: 'card stack' }, h('h2', null, `${a.kind === 'p1' ? 'Prueba 1' : 'Prueba 3'}: ${a.title}`),
      h('div', { class: 'score' },
        h('div', { class: 'box' }, 'Total provisional', h('b', null, `${sm.got} / ${sm.max}`), h('span', { class: 'small muted' }, `${pctv} % del máximo (los pendientes aún no suman)`)),
        h('div', { class: 'box conf' }, 'Objetivos confirmados', h('b', null, sm.confirmed), h('span', { class: 'small muted' }, 'cálculos corregidos automáticamente')),
        h('div', { class: 'box self' }, 'Autoasignados', h('b', null, sm.self), h('span', { class: 'small muted' }, 'según tu autoevaluación')),
        h('div', { class: 'box pend' }, 'Pendientes de valorar', h('b', null, sm.pending), h('span', { class: 'small muted' }, 'sin evaluar (no cuentan como 0)'))),
      a.kind === 'p1' ? h('p', null, `Sección A: ${sm.A.got}/${sm.A.max}${sm.A.pending ? ` (pend. ${sm.A.pending})` : ''} · Sección B: ${sm.B.got}/${sm.B.max}${sm.B.pending ? ` (pend. ${sm.B.pending})` : ''} · Total ${sm.got}/30`)
        : h('p', null, `P1 ${scoreOf(a, 'q1') ?? '—'}/2 · P2 ${scoreOf(a, 'q2') ?? '—'}/6 · P3 ${sm.crit ? Object.entries(sm.crit).map(([k, v]) => `${k} ${v ?? '—'}`).join(' · ') : '—'} /17 · Total ${sm.got}/25`),
      sm.pending ? h('div', { class: 'callout warn' }, h('strong', null, 'Faltan valoraciones'), `Autoevalúa las preguntas siguientes con el esquema para completar el total. Una respuesta abierta sin evaluar NO se cuenta como cero.`) : null,
      h('p', { class: 'small muted' }, 'No es una nota oficial: la plataforma no convierte puntos en la escala 1–7 del IB.')));
    mutate(id, x => { x.total = { got: sm.got, max: sm.max, pending: sm.pending }; });
    const weak = sm.items.filter(i => i.got !== null && i.got < i.pts * 0.6).flatMap(i => i.blocks || []);
    clear(recoBox);
    const uniq = [...new Set(weak)];
    recoBox.append(h('h2', null, 'Recomendaciones por tema'), uniq.length ? h('ul', null, uniq.map(b => h('li', null, h('a', { href: '#/teoria/' + b }, `${b} · ${BLOCK[b]?.short || b}`), ' — repasa la teoría y ', h('a', { href: '#/practica?block=' + b }, 'practica preguntas')))) : h('p', { class: 'muted' }, sm.pending ? 'Autoevalúa para obtener recomendaciones.' : 'Sin áreas débiles detectadas en lo valorado (≥ 60 % en cada pregunta).'));
  };
  const recoBox = h('div', { class: 'card' });
  main.append(sumEl, recoBox);

  const onScore = () => draw();
  if (a.kind === 'p1') {
    box.append(h('h2', null, 'Revisión pregunta a pregunta'));
    c.sectionA.forEach(q => {
      const key = 'A' + q.n; const wk = `${a.id}:${key}`;
      if (q.kind === 'calc') {
        const ok = a.calcOk?.[key];
        box.append(h('div', { class: 'qbox' }, h('div', { class: 'qhead' }, h('span', { class: 'n' }, q.n + '.'), oeChip(q.oe), chip(q.term), h('span', { class: 'pts' }, `[${q.points}]`)), h('p', { class: 'q-stem' }, rich(q.text)),
          h('p', null, 'Tu resultado: ', h('b', null, a.calcAns[key] || '(vacío)'), ' → ', h('span', { class: ok ? 'res-ok' : 'res-bad' }, ok ? `✓ Correcto (+${q.points}, confirmado)` : '✗ Incorrecto (0, confirmado)')),
          h('div', { class: 'callout good' }, h('strong', null, `Solución: ${q.calc.answer} ${q.calc.unit || ''}`), h('ol', null, (q.calc.steps || []).map(s => h('li', null, rich(s))))), schemeAfter(q), modelBlock(q), ...extraBlocks(q)));
      } else box.append(structuredQuestion(q, wk, { showModel: true, onScore, readOnly: true, answerText: a.answers[key] || '' }));
    });
    const ch = c.sectionB.find(q => q.n === a.choiceB);
    box.append(h('h2', null, 'Sección B'));
    if (!ch) box.append(h('div', { class: 'callout warn' }, 'No elegiste ninguna pregunta de la Sección B: sus 10 puntos quedan pendientes.'));
    else {
      box.append(longQuestion(ch, `${a.id}:B${ch.n}`, { showModel: true, onScore, readOnly: true, answerText: a.answers['B' + ch.n] || '' }));
      const dh = diagnosticHints(a.answers['B' + ch.n], { balanced: true, minWords: 250 });
      box.append(h('div', { class: 'callout source' }, h('strong', null, 'Sugerencias diagnósticas locales (no es calificación)'), h('ul', null, dh.hints.map(x => h('li', null, x))), h('p', { class: 'small' }, 'Se basan en reglas simples de texto; no evalúan el significado ni tu razonamiento.')));
    }
    const other = c.sectionB.find(q => q.n !== a.choiceB);
    if (other) box.append(h('details', null, h('summary', null, 'Ver también la otra pregunta de la Sección B y su modelo'), h('p', { class: 'q-stem' }, rich(other.text)), modelBlock(other), ...extraBlocks(other)));
  } else {
    box.append(h('h2', null, 'Revisión'));
    if (c.prep?.length) box.append(h('div', { class: 'qbox' }, h('h2', null, 'Cálculos de apoyo (corrección automática)'), table(['Cálculo', 'Tu resultado', 'Correcto', 'Resultado'], c.prep.map(p => [p.label, a.prepAns[p.id] || '—', `${p.answer} ${p.unit || ''}`, a.prepOk?.[p.id] ? '✓' : '✗']))));
    box.append(structuredQuestion({ ...c.q1, n: 1, oe: 'OE1', term: 'Describir', points: 2, markScheme: c.q1.scheme }, `${a.id}:q1`, { showModel: true, onScore, readOnly: true, answerText: a.answers.q1 || '' }));
    box.append(structuredQuestion({ ...c.q2, n: 2, oe: 'OE2', term: 'Explicar', points: 6, markScheme: c.q2.scheme }, `${a.id}:q2`, { showModel: true, onScore, readOnly: true, answerText: a.answers.q2 || '' }));
    if (c.q2.pool?.length) box.append(h('details', null, h('summary', null, 'Otros desafíos posibles (banco)'), table(['Área', 'Desafío', 'Evidencia', 'Causa', 'Consecuencia'], c.q2.pool.map(p => [p.area, p.challenge, p.evidence, p.cause, p.effect]))));
    const q3 = c.q3; const ids = (c.resources || []).map(r => r.id);
    const dh = diagnosticHints(a.answers.q3, { resources: ids, paper: 'P3', minWords: 350 });
    box.append(h('div', { class: 'qbox stack' }, h('div', { class: 'qhead' }, h('span', { class: 'n' }, '3.'), chip('Recomendar', 'oe3'), h('span', { class: 'pts' }, '[17]')), h('p', { class: 'q-stem' }, rich(q3.text)), answerView(a.answers.q3 || ''),
      h('div', { class: 'callout source' }, h('strong', null, 'Sugerencias diagnósticas locales (no es calificación)'), h('ul', null, dh.hints.map(x => h('li', null, x))), h('p', { class: 'small' }, `Palabras: ${dh.words}. Nombrar «R1…R6» no puntúa: el criterio A exige usar su evidencia.`)),
      h('h2', null, 'Cómo debían usarse los recursos'), table(['Recurso', 'Uso esperado en el plan'], Object.entries(q3.resourceUse || {}).map(([k, v]) => [k, v])),
      q3.toolsExpected?.length ? h('div', null, h('b', null, 'Herramientas y teorías pertinentes'), h('ul', null, q3.toolsExpected.map(t => h('li', null, rich(t))))) : null,
      q3.areasToLink?.length ? h('div', null, h('b', null, 'Relaciones entre áreas esperadas'), h('ul', null, q3.areasToLink.map(t => h('li', null, rich(t))))) : null,
      planModelBlock(q3), q3.criteriaNotes ? h('div', { class: 'callout tip' }, h('strong', null, 'Qué se espera por criterio'), h('ul', null, Object.entries(q3.criteriaNotes).map(([k, v]) => h('li', null, rich(`**${k}:** ${v}`))))) : null,
      h('h2', null, 'Autoevalúa con la rúbrica A–D'), criteriaScorer(`${a.id}:q3`, onScore), ...extraBlocks(q3)));
  }
  const others = (a.kind === 'p1' ? D.cases1 : D.cases3).filter(x => x.id !== a.caseId);
  main.prepend(pageHead('Resultados del simulacro', null, h('a', { href: '#/simulacros' }, '← Simulacros')));
  main.append(box, h('div', { class: 'row', style: 'margin:1rem 0' }, h('a', { class: 'btn primary', href: '#/simulacros' + (a.kind ? '?paper=' + a.kind : '') }, 'Reintentar con otro caso'), h('a', { class: 'btn', href: '#/repaso' }, 'Ver mi progreso'), h('button', { class: 'btn danger', onclick: async () => { if (await confirmDialog('¿Borrar este intento y sus autoevaluaciones?', 'Borrar')) { update(s => { s.attempts = s.attempts.filter(x => x.id !== id); Object.keys(s.workshop).filter(k => k.startsWith(id + ':')).forEach(k => delete s.workshop[k]); }); location.hash = '#/simulacros'; } } }, 'Borrar intento')));
  draw();
}
function schemeAfter(q) { return q.markScheme?.length ? h('details', null, h('summary', null, 'Esquema de calificación'), h('ul', null, q.markScheme.map(i => h('li', null, h('b', null, `[${i.pts}] `), rich(i.desc))))) : null; }

export async function render(main, r) {
  const [mode, id] = r.parts;
  if (mode === 'run' && id) return run(main, id);
  if (mode === 'result' && id) return result(main, id);
  return list(main, r);
}
