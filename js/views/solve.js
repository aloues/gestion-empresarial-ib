import { h, clear, rich, rp, shuffle, norm, wordCount } from '../util.js';
import { state, update } from '../storage.js';
import { D, BLOCK } from '../data.js';
import { chip, oeChip, tabs, pageHead, table, toast, copyText, blockChips } from '../ui.js';
import { diagram } from '../diagrams.js';
import { draftBox, modelBlock, extraBlocks, samplesCompare, schemeList, longQuestion, structuredQuestion, criteriaScorer, planModelBlock } from '../openq.js';
import { renderStimulusP3 } from './exams.js';

const TABS = [['p1', 'Prueba 1 · estudio de caso'], ['p3', 'Prueba 3 · iniciativa social'], ['plan', 'Constructor de plan']];

// ---------- Constructor de plan de cinco años ----------
const FIELDS = [['when', 'Año / fase'], ['diag', 'Diagnóstico (¿qué problema atiende?)'], ['evidence', 'Evidencia del recurso (R…)'], ['goal', 'Objetivo'], ['action', 'Acción'], ['tool', 'Teoría / herramienta'], ['area', 'Área (RR. HH., marketing, finanzas, operaciones…)'], ['owner', 'Responsable propuesto'], ['cost', 'Recursos / costo supuesto'], ['kpi', 'Indicador'], ['risk', 'Riesgo'], ['mitig', 'Mitigación']];
export function planBuilder(planId, { resources = [] } = {}) {
  const wrap = h('div', { class: 'stack' });
  const get = () => (state().plans[planId] ||= { rows: [] });
  const draw = () => {
    clear(wrap); const p = get();
    wrap.append(h('div', { class: 'callout exam' }, h('strong', null, 'Constructor de plan (no escribe tu ensayo)'), 'Organiza tus acciones por año o fase. Los indicadores y responsables son recursos de planificación, no requisitos del IB. Después redacta tu propia respuesta: un cronograma vacío no puntúa.'));
    if (!p.rows.length) wrap.append(h('p', { class: 'muted' }, 'Aún no hay acciones. Añade la primera.'));
    p.rows.forEach((r, i) => {
      const depSel = h('select', { 'aria-label': 'Depende de', onchange: e => { update(s => { s.plans[planId].rows[i].dep = e.target.value; }); draw(); } }, h('option', { value: '' }, 'No depende de otra acción'), p.rows.map((x, k) => k === i ? null : h('option', { value: String(k), selected: String(r.dep) === String(k) || null }, `Acción ${k + 1}: ${(x.action || x.when || '').slice(0, 40)}`)));
      wrap.append(h('div', { class: 'plan-row' }, h('div', { class: 'row between' }, h('b', null, `Acción ${i + 1}`), h('div', { class: 'row' },
        h('button', { class: 'btn sm', disabled: i === 0 || null, 'aria-label': 'Subir', onclick: () => { update(s => { const a = s.plans[planId].rows; [a[i - 1], a[i]] = [a[i], a[i - 1]]; }); draw(); } }, '↑'),
        h('button', { class: 'btn sm', disabled: i === p.rows.length - 1 || null, 'aria-label': 'Bajar', onclick: () => { update(s => { const a = s.plans[planId].rows; [a[i + 1], a[i]] = [a[i], a[i + 1]]; }); draw(); } }, '↓'),
        h('button', { class: 'btn sm danger', 'aria-label': 'Eliminar', onclick: () => { update(s => { s.plans[planId].rows.splice(i, 1); s.plans[planId].rows.forEach(x => { if (x.dep !== undefined && x.dep !== '' && Number(x.dep) >= s.plans[planId].rows.length) x.dep = ''; }); }); draw(); } }, '✕'))),
        h('div', { class: 'fields' }, FIELDS.map(([k, l]) => h('label', { class: 'field' }, l, h('input', { type: 'text', value: r[k] || '', oninput: e => { update(s => { s.plans[planId].rows[i][k] = e.target.value; }); } }))), h('label', { class: 'field' }, 'Depende de', depSel)),
        r.dep !== undefined && r.dep !== '' ? h('p', { class: 'small muted' }, `⛓ Esta acción depende de la acción ${Number(r.dep) + 1}` + (Number(r.dep) > i ? ' ⚠ pero aparece después: reordena.' : '')) : null));
    });
    const used = norm(p.rows.map(r => `${r.evidence || ''} ${r.action || ''} ${r.goal || ''} ${r.diag || ''}`).join(' '));
    const unused = resources.filter(id => !new RegExp(`\\b${id.toLowerCase()}\\b|recurso ${id.slice(1)}\\b`).test(used));
    wrap.append(h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => { update(s => { s.plans[planId].rows.push({ when: 'Año ' + (p.rows.length + 1) }); }); draw(); } }, '+ Añadir acción'), p.rows.length ? h('button', { class: 'btn', onclick: () => copyText(outline(p.rows)) }, 'Copiar esquema') : null));
    if (resources.length) wrap.append(h('div', { class: 'callout ' + (unused.length ? 'warn' : 'good') }, h('strong', null, 'Uso de recursos'), unused.length ? `Aún no aparecen en tu plan: ${unused.join(', ')}. Pregúntate qué decisión respalda cada uno.` : 'Todos los recursos aparecen en tu esquema. Comprueba que cada uno sustente algo concreto.'));
    if (p.rows.length) {
      wrap.append(h('div', { class: 'card' }, h('h2', null, 'Vista de cronograma'), h('div', { class: 'tw' }, h('table', null, h('thead', null, h('tr', null, ['#', 'Cuándo', 'Acción', 'Herramienta', 'Área', 'Indicador', 'Riesgo → mitigación', 'Depende'].map(x => h('th', null, x)))), h('tbody', null, p.rows.map((r, i) => h('tr', null, h('td', null, String(i + 1)), h('td', null, r.when || ''), h('td', null, r.action || ''), h('td', null, r.tool || ''), h('td', null, r.area || ''), h('td', null, r.kpi || ''), h('td', null, [r.risk, r.mitig].filter(Boolean).join(' → ')), h('td', null, r.dep !== undefined && r.dep !== '' ? String(Number(r.dep) + 1) : '—'))))))));
      const incomplete = p.rows.filter(r => !r.evidence || !r.tool || !r.kpi).length;
      if (incomplete) wrap.append(h('p', { class: 'small muted' }, `${incomplete} acción(es) sin evidencia, herramienta o indicador: añádelos para que el plan esté justificado.`));
    }
  };
  draw();
  return wrap;
}
const outline = rows => rows.map((r, i) => `${i + 1}. ${r.when || ''}: ${r.action || ''}\n   Diagnóstico: ${r.diag || ''} | Evidencia: ${r.evidence || ''} | Objetivo: ${r.goal || ''}\n   Herramienta: ${r.tool || ''} | Área: ${r.area || ''} | Responsable: ${r.owner || ''} | Costo: ${r.cost || ''}\n   Indicador: ${r.kpi || ''} | Riesgo: ${r.risk || ''} → ${r.mitig || ''}`).join('\n');

// ---------- Taller de respuesta Prueba 1 ----------
const MARKS = [['verb', 'Verbo', 'm-verb'], ['topic', 'Tema', 'm-topic'], ['pts', 'Puntos', 'm-pts'], ['ev', 'Evidencia pedida', 'm-ev']];
function taller(box, params) {
  const pool = D.mini1.flatMap(m => [...m.questions.map(q => ({ m, q, long: false })), ...(m.long ? [{ m, q: m.long, long: true }] : [])]);
  let idx = params.q ? Math.max(0, pool.findIndex(x => x.q.id === params.q)) : Math.floor(Math.random() * pool.length);
  const area = h('div'); box.append(area);
  const draw = () => {
    clear(area); const { m, q, long } = pool[idx]; const key = 'wk:' + q.id;
    const saved = state().workshop[key] || {};
    const marks = { ...(saved.marks || {}) }; let cur = 'verb';
    const qwords = q.text.split(/(\s+)/);
    const qEl = h('p', { class: 'q-stem', 'aria-label': 'Pregunta con palabras seleccionables' });
    const paintQ = () => { clear(qEl); qwords.forEach((w, i) => { if (/^\s+$/.test(w) || !w) { qEl.append(w); return; } const mk = Object.entries(marks).find(([, v]) => v.includes(i)); const cls = mk ? MARKS.find(x => x[0] === mk[0])[2] : ''; qEl.append(h('span', { class: 'word ' + cls, role: 'button', tabindex: 0, onclick: () => { const t = marks[cur] ||= []; const k = t.indexOf(i); if (k >= 0) t.splice(k, 1); else { Object.keys(marks).forEach(c => { marks[c] = marks[c].filter(z => z !== i); }); (marks[cur] ||= []).push(i); } update(s => { s.workshop[key] = { ...(s.workshop[key] || {}), marks }; }); paintQ(); }, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.click(); } } }, w)); }); };
    paintQ();
    const toolbar = h('div', { class: 'pills' }, MARKS.map(([id, l, c]) => h('button', { class: 'chip ' + (id === cur ? 'sel' : ''), onclick: e => { cur = id; [...e.target.parentNode.children].forEach(x => x.classList.remove('sel')); e.target.classList.add('sel'); } }, l)));
    const picked = { ...(saved.evid || {}) };
    const stim = h('div', { class: 'card stack' }, h('h2', null, m.title), ...m.stimulus.map((p, pi) => h('p', null, ...p.split(/(?<=[.!?])\s+/).map((sent, si) => { const k = pi + '-' + si; return h('span', null, h('span', { class: 'sent' + (picked[k] ? ' picked' : ''), role: 'button', tabindex: 0, onclick: e => { picked[k] = !picked[k]; e.target.classList.toggle('picked', !!picked[k]); update(s => { s.workshop[key] = { ...(s.workshop[key] || {}), evid: picked }; }); }, onkeydown: e => { if (e.key === 'Enter') e.target.click(); } }, sent), ' '); }))));
    const concept = h('input', { type: 'text', placeholder: 'Ej.: flujo de caja, liderazgo democrático, economías de escala…', 'aria-label': 'Concepto o herramienta', value: saved.concept || '', oninput: e => update(s => { s.workshop[key] = { ...(s.workshop[key] || {}), concept: e.target.value }; }) });
    const feedback = h('div', { 'aria-live': 'polite' });
    const verb = D.terms.find(t => norm(t.term) === norm(q.term));
    const check = () => {
      clear(feedback);
      const toks = ids => (ids || []).map(i => qwords[i]).join(' ');
      const vOK = (marks.verb || []).some(i => norm(qwords[i]).includes(norm(q.term).split(' ')[0].slice(0, 5)));
      const pOK = (marks.pts || []).some(i => /\d/.test(qwords[i]));
      feedback.append(h('div', { class: 'callout ' + (vOK && pOK ? 'good' : 'warn') }, h('strong', null, 'Análisis de la pregunta'), h('ul', null,
        h('li', null, (vOK ? '✓ ' : '✗ ') + `Verbo: ${q.term} (${q.oe}).`), h('li', null, (pOK ? '✓ ' : '✗ ') + `Puntos: ${q.points} → ${q.points <= 2 ? 'respuesta breve' : q.points <= 4 ? 'dos elementos desarrollados' : q.points <= 6 ? 'tres+ ideas / dos lados' : 'argumento completo'}.`),
        verb ? h('li', null, rich('**Qué pide:** ' + verb.plain)) : null, h('li', null, 'Bloques relacionados: ' + (q.blocks || m.blocks).join(', ')))));
    };
    const draft = draftBox(key + ':txt', { rows: long ? 12 : 6, placeholder: 'Marco: «Un/a … es … (concepto). En el caso, … (dato). Esto significa que … (razón/efecto), por lo que …»' });
    area.append(h('div', { class: 'row between' }, h('b', null, `Pregunta ${idx + 1} de ${pool.length}`), h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => { idx = (idx + pool.length - 1) % pool.length; draw(); } }, '← Anterior'), h('button', { class: 'btn sm', onclick: () => { idx = Math.floor(Math.random() * pool.length); draw(); } }, '🎲 Al azar'), h('button', { class: 'btn sm', onclick: () => { idx = (idx + 1) % pool.length; draw(); } }, 'Siguiente →'))),
      h('div', { class: 'grid g2' }, stim,
        h('div', { class: 'stack' },
          h('div', { class: 'card stack' }, h('h2', null, '1 · Descifra la pregunta'), h('p', { class: 'small muted' }, 'Elige una categoría y toca las palabras de la pregunta.'), toolbar, h('div', { class: 'row' }, oeChip(q.oe), chip(`[${q.points}]`)), qEl, h('button', { class: 'btn sm', onclick: check }, 'Comprobar análisis'), feedback),
          h('div', { class: 'card stack' }, h('h2', null, '2 · Localiza evidencia'), h('p', { class: 'small muted' }, 'Toca en el caso las frases que usarías (se resaltan). Elige solo datos que sustenten tu razonamiento.')),
          h('div', { class: 'card stack' }, h('h2', null, '3 · Elige el concepto o la herramienta'), concept),
          h('div', { class: 'card stack' }, h('h2', null, '4 · Razona y escribe'), draft, h('h2', null, '5 · Cierra con una conclusión (o limitación en 10 puntos)')),
          long ? longQuestion({ ...q, n: '' }, key + ':L', { showModel: false, readOnly: true, answerText: state().drafts[key + ':txt'] || '' }) : h('details', { class: 'card tight' }, h('summary', null, h('b', null, '6 · Revela el modelo anotado y autoevalúate')), structuredQuestion({ ...q, n: '' }, key + ':S', { showModel: true, readOnly: true, answerText: '' })))));
  };
  draw();
}

function comparador(box) {
  const withS = D.mini1.filter(m => m.long?.samples?.length);
  box.append(h('p', { class: 'muted' }, 'Mira tres respuestas a la misma pregunta de 10 puntos y descubre qué sube la banda: equilibrio, datos del caso y limitaciones.'));
  withS.slice(0, 12).forEach((m, i) => box.append(h('details', { class: 'card tight', open: i === 0 || null }, h('summary', null, h('b', null, m.title), ' · ', m.long.term), h('p', { class: 'q-stem' }, rich(m.long.text)), samplesCompare(m.long), h('p', { class: 'small' }, rich('**Qué distingue las bandas aquí:** ' + (m.long.bandsNote || ''))))));
}

// ---------- Lecciones P1 ----------
function lessonsP1() {
  return [
    ['Cómo está hecha la Prueba 1', [h('div', { class: 'grid g2' }, h('div', { class: 'card' }, h('h2', null, 'Sección A · 20 puntos'), h('p', null, 'Todas obligatorias. Preguntas estructuradas (OE1, OE2, OE4). Esquema analítico: puntos por elementos.')), h('div', { class: 'card' }, h('h2', null, 'Sección B · 10 puntos'), h('p', null, 'Eliges 1 de 2. Evalúa OE3. Se corrige con bandas (0, 1–2, 3–4, 5–6, 7–8, 9–10) y juicio global.'))), rp('**Tiempo:** 5 minutos de lectura + 90 de escritura. Regla práctica: ≈ 1 minuto por punto. El caso completo (800–1000 palabras) lo ves el día del examen; antes recibes el enunciado previamente publicado (temas a investigar + inicio del caso).'), diagram('bands')]],
    ['Lectura y anotación del caso (5 minutos)', [h('ol', null, ['Lee primero las preguntas: ¿qué verbos y temas piden?', 'Lee el caso marcando datos numéricos, decisiones, conflictos y partes interesadas.', 'Anota al margen el bloque que activa cada párrafo (financiación, liderazgo, marketing…).', 'Detecta qué te da el caso y qué NO te da (límites para la pregunta de 10 puntos).'].map(x => h('li', null, x))), rp('En el simulacro puedes tocar un párrafo para resaltarlo y usar «Mis anotaciones».')]],
    ['Respuestas de 2, 4 y 6 puntos', [table(['Puntos', 'Patrón del esquema analítico', 'Cómo responder'], [['2', '1 + 1 (comprensión parcial / completa) o 1 + 1 (identificar + aplicar)', 'Definición precisa en una frase, o un elemento + un dato del caso.'], ['4', '2 + 2 (dos elementos, cada uno 1 + 1)', 'Dos ideas separadas; cada una con su razón o descripción y su aplicación al caso.'], ['6', '3 + 3 (dos lados / dos formas)', 'Un lado desarrollado en 3 pasos y el otro también (p. ej. ventaja y desventaja, cumple y no cumple).']]), h('div', { class: 'callout warn' }, h('strong', null, 'Ojo'), 'Los puntos no son «nº de frases»: son pasos de razonamiento. «Explique una ventaja y una desventaja [4]» = 2 + 2, no cuatro ideas sueltas.')]],
    ['Aplicar herramienta + evidencia', [rp('Una respuesta que gana puntos tiene tres piezas: **concepto correcto → dato del caso → consecuencia para esa empresa**.'), h('div', { class: 'example' }, h('strong', null, 'Patrón'), rp('«[Concepto] significa … En el caso, [dato con cifra/cita]. Por lo tanto, [efecto en la empresa].»')), rp('Nombrar la empresa o a un personaje no es usar el caso. Usa cifras, decisiones y condiciones concretas.')]],
    ['La pregunta de 10 puntos', [diagram('bands'), h('ol', null, ['Introducción breve (define el término clave).', 'Argumento a favor + herramienta + dato del caso.', 'Argumento en contra / otra parte interesada + dato.', 'Evaluación: pesa ambos lados (OE3).', 'Conclusión que responde + limitación del caso o del análisis (clave para 9–10).'].map(x => h('li', null, x))), h('p', { class: 'small muted' }, 'Es una estructura pedagógica sugerida, no una exigencia formal. El corrector hace un juicio global de la banda.')]],
  ];
}
function p1(box, r) {
  const sec = r.parts[1] || 'lecciones';
  box.append(tabs([['lecciones', 'Lecciones'], ['taller', 'Taller de respuesta'], ['comparador', 'Comparador de niveles']], sec, id => { location.hash = '#/resolver/p1/' + id; }));
  const b = h('div', { class: 'stack' }); box.append(b);
  if (sec === 'taller') return taller(b, r.params);
  if (sec === 'comparador') return comparador(b);
  lessonsP1().forEach(([t, content], i) => b.append(h('details', { class: 'card', open: i === 0 || null }, h('summary', null, h('b', null, `${i + 1}. ${t}`)), h('div', { class: 'stack', style: 'margin-top:.7rem' }, ...content))));
  b.append(h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/resolver/p1/taller' }, 'Ir al taller de respuesta'), h('a', { class: 'btn', href: '#/glosario/verbos' }, 'Repasar verbos'), h('a', { class: 'btn', href: '#/simulacros?paper=p1' }, 'Simulacro P1')));
}

// ---------- Prueba 3 ----------
function mapaRecursos(box, params) {
  let ci = params.case ? Math.max(0, D.cases3.findIndex(c => c.id === params.case)) : 0;
  const area = h('div'); box.append(area);
  const draw = () => {
    clear(area); const c = D.cases3[ci]; const key = 'map:' + c.id; const saved = state().workshop[key]?.types || {};
    const sel = h('select', { 'aria-label': 'Caso', onchange: e => { ci = Number(e.target.value); draw(); } }, D.cases3.map((x, i) => h('option', { value: i, selected: i === ci || null }, `${x.id} · ${x.title}`)));
    const types = [['hecho', 'Hecho / dato'], ['opinion', 'Opinión / voz'], ['desafio', 'Desafío'], ['opcion', 'Opción estratégica'], ['necesidad', 'Necesidad humana']];
    const rows = (c.resources || []).map(r => {
      const chk = types.map(([id, l]) => h('label', { class: 'check', style: 'display:inline-flex;margin-right:.6rem' }, h('input', { type: 'checkbox', checked: !!(saved[r.id] || []).includes(id), onchange: e => { const arr = new Set(state().workshop[key]?.types?.[r.id] || []); e.target.checked ? arr.add(id) : arr.delete(id); update(s => { const w = (s.workshop[key] ||= { types: {} }); w.types = { ...(w.types || {}), [r.id]: [...arr] }; }); } }), l));
      const hints = (c.q2.pool || []).filter(p => String(p.evidence).includes(r.id));
      return h('div', { class: 'card tight stack' }, h('b', null, `${r.id} · ${r.title}`), h('p', { class: 'small muted' }, r.kind + (r.from ? ' · ' + r.from : '')), h('div', null, chk),
        h('details', null, h('summary', { class: 'small' }, 'Pista: ¿qué desafíos respalda?'), hints.length ? h('ul', null, hints.map(p => h('li', null, rich(`**${p.area}:** ${p.challenge}`)))) : h('p', { class: 'small muted' }, 'No respalda un desafío del banco; probablemente aporta necesidad, contexto u opciones.')));
    });
    area.append(h('div', { class: 'card stack' }, h('label', { class: 'field' }, 'Caso para practicar', sel), h('p', { class: 'muted' }, 'Clasifica cada recurso (puedes marcar varios tipos). Luego piensa a quién afecta la necesidad humana. En la Pregunta 3 deberás usar TODOS los recursos.')),
      h('details', { class: 'card tight' }, h('summary', null, h('b', null, 'Ver el estímulo completo')), renderStimulusP3(c)), ...rows);
    const done = Object.keys(state().workshop[key]?.types || {}).length;
    area.append(h('div', { class: 'callout tip' }, h('strong', null, `Recursos clasificados: ${done}/${(c.resources || []).length}`), 'Siguiente paso: pasa a «Necesidad y desafíos» para redactar las preguntas 1 y 2.'));
  };
  draw();
}
function necesidadDesafios(box, params) {
  let ci = 0; const area = h('div'); box.append(area);
  const draw = () => {
    clear(area); const c = D.cases3[ci];
    area.append(h('div', { class: 'card stack' }, h('label', { class: 'field' }, 'Caso', h('select', { onchange: e => { ci = Number(e.target.value); draw(); } }, D.cases3.map((x, i) => h('option', { value: i, selected: i === ci || null }, `${x.id} · ${x.title}`))))),
      h('details', { class: 'card tight' }, h('summary', null, h('b', null, 'Ver estímulo')), renderStimulusP3(c)),
      h('div', { class: 'qbox stack' }, h('h2', null, 'Pregunta 1 [2]: necesidad humana'), h('p', { class: 'q-stem' }, rich(c.q1.text)),
        h('div', { class: 'callout exam' }, h('strong', null, 'Guía'), h('ol', null, ['Busca la carencia de las personas (no el producto ni «vender más»).', 'Nómbrala con una teoría adecuada (p. ej. Maslow: nivel).', 'Descríbela con una pista de un recurso.'].map(x => h('li', null, x)))), draftBox(`p3q1:${c.id}`, { rows: 4 }),
        h('details', null, h('summary', null, 'Ver esquema y modelo'), schemeList(c.q1.scheme), modelBlock({ model: c.q1.model }), c.q1.acceptNeeds?.length ? h('div', null, h('b', null, 'Necesidades aceptables'), h('ul', null, c.q1.acceptNeeds.map(x => h('li', null, rich(x))))) : null)),
      h('div', { class: 'qbox stack' }, h('h2', null, 'Pregunta 2 [6]: dos desafíos'), h('p', { class: 'q-stem' }, rich(c.q2.text)), diagram('cause-effect'),
        h('div', { class: 'callout exam' }, h('strong', null, 'Plantilla'), rich('«Un desafío de [área] es ___. El recurso __ muestra que ___. Esto ocurre porque ___, por lo que ___ [consecuencia para la empresa].»')),
        draftBox(`p3q2:${c.id}`, { rows: 9 }), h('details', null, h('summary', null, 'Ver esquema, banco de desafíos y modelo'), schemeList(c.q2.scheme),
          table(['Área', 'Desafío', 'Evidencia', 'Causa', 'Consecuencia'], (c.q2.pool || []).map(p => [p.area, p.challenge, p.evidence, p.cause, p.effect])), modelBlock({ model: c.q2.model }), ...extraBlocks(c.q2))));
  };
  draw();
}
function planP3(box) {
  let ci = 0; const area = h('div'); box.append(area);
  const draw = () => {
    clear(area); const c = D.cases3[ci];
    area.append(h('div', { class: 'card stack' }, h('label', { class: 'field' }, 'Caso', h('select', { onchange: e => { ci = Number(e.target.value); draw(); } }, D.cases3.map((x, i) => h('option', { value: i, selected: i === ci || null }, `${x.id} · ${x.title}`)))),
      rp('Pasa del diagnóstico al plan, del plan al análisis de efectos y de ahí a la recomendación. Usa el constructor para organizar acciones; luego escribe tu respuesta en «Simulacros» o en tu cuaderno.')),
      h('details', { class: 'card tight' }, h('summary', null, h('b', null, 'Ver estímulo')), renderStimulusP3(c)),
      h('div', { class: 'card stack' }, h('h2', null, 'Constructor de plan · ' + c.title), planBuilder('solve:' + c.id, { resources: (c.resources || []).map(r => r.id) })),
      h('div', { class: 'card stack' }, h('h2', null, 'Después de redactar: revisa con la rúbrica A–D'), diagram('criteria'),
        h('details', null, h('summary', null, 'Ver plan modelo de este caso'), planModelBlock(c.q3), c.q3.criteriaNotes ? h('ul', null, Object.entries(c.q3.criteriaNotes).map(([k, v]) => h('li', null, rich(`**${k}:** ${v}`)))) : null), criteriaScorer('solve:' + c.id + ':crit')));
  };
  draw();
}
function lessonsP3() {
  return [
    ['Cómo está hecha la Prueba 3 (solo NS)', [table(['Pregunta', 'Puntos', 'Verbo y OE', 'Qué pide'], [['1', '2', 'Describir · OE1', 'La necesidad humana atendida (1 teoría adecuada + 1 descripción).'], ['2', '6', 'Explicar · OE1–OE2', 'Dos desafíos (3 + 3: identificar, explicar, aplicar).'], ['3', '17', 'Recomendar · OE1–OE4', 'Plan de acción a cinco años; criterios A 4, B 4, C 6, D 3.']]), rp('**Tiempo:** 5 min de lectura + 75 min. Reparto sugerido: ≈ 5 / 15 / 45 + revisión. La pregunta 3 vale el 68 % del examen. Trabajas con una introducción, un producto y 5 o 6 recursos no vistos.'), diagram('criteria')]],
    ['Del recurso a la evidencia (hecho, opinión, desafío, opción)', [rp('Cada recurso existe por una razón. Pregúntate: ¿qué hecho aporta? ¿Qué voz habla y qué intereses tiene? ¿Qué desafío revela? ¿Plantea una opción estratégica con compensaciones?'), rp('Practica en la pestaña «Mapa de recursos».')]],
    ['Pregunta 1: la necesidad humana', [h('div', { class: 'callout warn' }, h('strong', null, 'Necesidad ≠ producto ≠ objetivo de ventas'), 'La necesidad es la carencia de las personas (p. ej. «seguridad al caminar de noche»), no el producto que se vende ni «vender más».'), rp('Aplica una teoría (p. ej. Maslow) para nombrar el nivel de la necesidad y descríbela con una pista del material. Si el enunciado excluye una teoría, no la uses.')]],
    ['Pregunta 2: dos desafíos con cadena causal', [diagram('cause-effect'), rp('Respeta las áreas que pide el enunciado: si dice «uno de RR. HH. y otro de marketing», dos desafíos del mismo tipo hacen que uno valga cero. Cada desafío: nómbralo, cita evidencia, explica la causa y la consecuencia.')]],
    ['Pregunta 3: plan, herramientas y evaluación', [rp('**A (4):** usa TODOS los recursos, explicando qué prueba cada dato. **B (4):** aplica herramientas y teorías pertinentes que fundamenten el plan (no insertes una matriz sin conclusiones). **C (6):** evalúa el impacto en áreas y sus relaciones («esto provoca… lo que a su vez…»), con riesgos y límites. **D (3):** secuencia clara de ideas y plan.'), diagram('timeline5')]],
  ];
}
function p3(box, r) {
  const sec = r.parts[1] || 'lecciones';
  box.append(tabs([['lecciones', 'Lecciones'], ['mapa', 'Mapa de recursos'], ['necesidad', 'Necesidad y desafíos'], ['plan', 'Plan de 17 puntos']], sec, id => { location.hash = '#/resolver/p3/' + id; }));
  const b = h('div', { class: 'stack' }); box.append(b);
  if (sec === 'mapa') return mapaRecursos(b, r.params);
  if (sec === 'necesidad') return necesidadDesafios(b, r.params);
  if (sec === 'plan') return planP3(b);
  lessonsP3().forEach(([t, content], i) => b.append(h('details', { class: 'card', open: i === 0 || null }, h('summary', null, h('b', null, `${i + 1}. ${t}`)), h('div', { class: 'stack', style: 'margin-top:.7rem' }, ...content))));
  b.append(h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/resolver/p3/mapa' }, 'Mapa de recursos'), h('a', { class: 'btn', href: '#/practica/p3' }, 'Mini casos P3'), h('a', { class: 'btn', href: '#/simulacros?paper=p3' }, 'Simulacro P3')));
}

export async function render(main, r) {
  const t = r.parts[0] && ['p1', 'p3', 'plan'].includes(r.parts[0]) ? r.parts[0] : null;
  main.append(pageHead('Escuela de examen: aprender a resolver', 'Dos módulos guiados. Aprende el método y luego aplícalo en talleres y simulacros.'));
  if (!t) {
    main.append(h('div', { class: 'grid g2' }, h('a', { class: 'card', href: '#/resolver/p1', style: 'text-decoration:none;color:inherit' }, h('h2', null, '📝 Prueba 1'), h('p', { class: 'muted' }, 'Leer el caso, descifrar el verbo, respuestas de 2, 4 y 6 puntos, y la pregunta de 10 puntos con taller y comparador de niveles.')),
      h('a', { class: 'card', href: '#/resolver/p3', style: 'text-decoration:none;color:inherit' }, h('h2', null, '🌍 Prueba 3'), h('p', { class: 'muted' }, 'Mapa de recursos, necesidad humana, dos desafíos con causa y efecto, y plan de acción de cinco años (criterios A–D).'))),
      h('div', { class: 'card', style: 'margin-top:1rem' }, h('h2', null, 'Constructor de planes de cinco años'), h('p', { class: 'muted' }, 'Organiza acciones por año, enlázalas con evidencia, herramientas, riesgos y dependencias.'), h('a', { class: 'btn primary', href: '#/resolver/plan' }, 'Abrir constructor')));
    return;
  }
  main.append(tabs(TABS, t, id => { location.hash = '#/resolver/' + id; }));
  const box = h('div'); main.append(box);
  ({ p1, p3, plan: b => b.append(planBuilder('free')) })[t](box, r);
}
