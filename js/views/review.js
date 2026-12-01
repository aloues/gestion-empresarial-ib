import { h, clear, rich, rp, shuffle, fmtDate, pct } from '../util.js';
import { state, update, exportData, importData, validateImport, reset, isPersistent, SCHEMA_VERSION } from '../storage.js';
import { D, BLOCKS, BLOCK, countsReport } from '../data.js';
import { chip, oeChip, tabs, pageHead, table, bar, confirmDialog, toast, download, blockChips } from '../ui.js';
import { RATINGS, schedule, isDue, nextLabel } from '../srs.js';
import { dueCards, newCards, mastery, readProgress, verbStats, selfRate } from '../progress.js';
import { statusOf } from '../grading.js';
import { applyTheme } from '../app.js';

const TABS = [['ultimo', 'Último repaso'], ['tarjetas', 'Tarjetas'], ['progreso', 'Mi progreso'], ['ajustes', 'Ajustes y datos']];

function ultimo(box) {
  box.append(h('div', { class: 'callout exam' }, h('strong', null, 'Repaso rápido antes del examen'), 'Lo esencial por bloque, fórmulas, diferencias, verbos, plantillas y checklists. Si algo no te suena, abre la lección.'));
  box.append(h('section', { class: 'card stack' }, h('h2', null, 'Plantillas y checklists'),
    h('details', { open: true }, h('summary', null, h('b', null, 'Plantilla de respuesta de 10 puntos (Prueba 1, Sección B)')), h('ol', null, ['**Introducción breve:** define el término clave y anticipa tu enfoque.', '**A favor:** herramienta/teoría + dato del caso.', '**En contra:** otro lado (riesgo, costo, otra parte interesada) + dato.', '**Evaluación:** pesa ambos lados; ¿cuál domina y por qué?', '**Conclusión + límite:** responde la pregunta y explica una limitación del caso o del análisis.'].map(x => h('li', null, rich(x)))), h('p', { class: 'small muted' }, 'Estructura pedagógica sugerida, no exigencia formal. No memorices párrafos: adáptala al caso.')),
    h('details', null, h('summary', null, h('b', null, 'Plantilla del plan de 17 puntos (Prueba 3)')), h('ol', null, ['**Recomendación y contexto:** necesidad humana y desafío central.', '**Diagnóstico con recursos:** qué prueba cada recurso (criterio A).', '**Plan por años/fases:** acción → justificación → herramienta/teoría (criterio B).', '**Impacto y relaciones entre áreas:** «esto provoca… lo que a su vez…» (criterio C).', '**Riesgos, límites y sostenibilidad del impacto social.**', '**Conclusión ordenada** (criterio D).'].map(x => h('li', null, rich(x))))),
    h('details', null, h('summary', null, h('b', null, 'Checklist final Prueba 1')), h('ul', null, ['¿Respondí lo que pedía el verbo (OE correcto)?', '¿Cada afirmación se apoya en un dato del caso?', 'En la de 10: ¿di los dos lados y la limitación?', '¿Apliqué las herramientas con corrección?', '¿Cerré con una conclusión clara?', '¿Calculé con fórmula, sustitución y unidades?'].map(x => h('li', null, x)))),
    h('details', null, h('summary', null, h('b', null, 'Checklist final Prueba 3')), h('ul', null, ['¿Describí la necesidad (carencia), no el producto?', '¿Mis dos desafíos son de las áreas pedidas, con evidencia, causa y consecuencia?', '¿Usé TODOS los recursos, explicando qué prueban?', '¿Apliqué herramientas/teorías y extraje implicaciones?', '¿Evalué el impacto en áreas y sus relaciones, con riesgos?', '¿El plan está en secuencia clara de cinco años?'].map(x => h('li', null, x))))));
  const forms = BLOCKS.flatMap(b => (D.topicById[b.id]?.formulas || []).map(f => [b.id, f.name, f.f, f.note || '']));
  if (forms.length) box.append(h('section', { class: 'card' }, h('h2', null, 'Fórmulas'), table(['Bloque', 'Nombre', 'Fórmula', 'Nota'], forms)));
  box.append(h('section', { class: 'card' }, h('h2', null, 'Diferencias clave entre teorías de motivación'), table(['Teoría', 'Idea central', 'Se aplica cuando…', 'Límite'], [
    ['Taylor (gestión científica)', 'El dinero motiva; trabajo dividido y supervisado; pago por rendimiento/destajo.', 'Tareas rutinarias y medibles.', 'Ignora motivación intrínseca; riesgo de rotación y calidad baja.'],
    ['Maslow', 'Necesidades jerárquicas: fisiológicas, seguridad, sociales, estima, autorrealización.', 'Identificar qué necesidad está sin cubrir.', 'La jerarquía no es rígida; difícil de medir.'],
    ['Herzberg', 'Higiene evita insatisfacción; motivadores generan satisfacción.', 'Distinguir salario/condiciones vs logro/reconocimiento.', 'Basada en una muestra de profesionales; simplifica.']]),
    h('div', { class: 'row' }, h('a', { href: '#/teoria/P1-02' }, 'Liderazgo y motivación'), h('a', { href: '#/teoria/P3-01' }, 'Maslow, Herzberg y Taylor en P3'))));
  box.append(h('section', { class: 'card' }, h('h2', null, 'Términos de instrucción por OE'), ...['OE1', 'OE2', 'OE3', 'OE4'].map(oe => h('p', null, oeChip(oe), ' ', D.terms.filter(t => t.oe === oe).map(t => h('a', { class: 'chip', href: '#/glosario/verbos/' + t.id }, t.term))))));
  BLOCKS.forEach(b => { const t = D.topicById[b.id]; if (!t) return; box.append(h('details', { class: 'card' }, h('summary', null, h('b', null, `${b.icon} ${b.id} · ${b.title}`)), h('p', null, rich(t.thirty)), h('ul', null, (t.memo || []).map(m => h('li', null, rich(m)))), h('b', null, 'Errores típicos'), h('ul', null, (t.mistakes || []).slice(0, 5).map(m => h('li', null, rich(m)))), h('a', { class: 'btn sm', href: '#/teoria/' + b.id }, 'Abrir teoría'))); });
}

function tarjetas(box, r) {
  const f = { block: r.params.block || '', src: '' };
  const wrap = h('div'); box.append(wrap);
  let queue = [], cur = 0, shown = false, reviewed = 0;
  const build = () => {
    const flash = state().flash; const now = Date.now();
    const base = D.cards.filter(c => (!f.block || c.block === f.block) && (!f.src || c.src === f.src) && (state().showNS || !c.ns));
    const due = base.filter(c => flash[c.id] && isDue(flash[c.id], now)); const fresh = base.filter(c => !flash[c.id]).slice(0, 12);
    queue = shuffle(due).concat(fresh); cur = 0; shown = false;
  };
  const draw = () => {
    clear(wrap);
    const dueN = dueCards().length;
    const sel = (opts, fn, label) => h('select', { 'aria-label': label, onchange: e => { fn(e.target.value); build(); draw(); } }, opts.map(([v, l]) => h('option', { value: v, selected: (f.block === v || f.src === v) || null }, l)));
    wrap.append(h('div', { class: 'card stack' }, h('div', { class: 'row' }, h('div', { style: 'flex:1 1 220px' }, sel([['', 'Todos los bloques'], ...BLOCKS.map(b => [b.id, `${b.id} · ${b.short}`]), ['verbos', 'Verbos de instrucción']], v => { f.block = v; }, 'Bloque')), h('div', { style: 'flex:1 1 160px' }, sel([['', 'Todas las fuentes'], ['Teoría', 'Teoría'], ['Glosario', 'Glosario'], ['Verbos', 'Verbos']], v => { f.src = v; }, 'Fuente'))),
      h('p', { class: 'small muted' }, `Pendientes ahora: ${dueN} · Repasadas en esta sesión: ${reviewed}. El calendario de repetición espaciada es una estrategia de estudio, no una medición oficial de dominio.`)));
    if (cur >= queue.length) { wrap.append(h('div', { class: 'card center stack' }, h('h2', null, queue.length ? '¡Sesión completada!' : 'Nada pendiente'), h('p', { class: 'muted' }, queue.length ? 'Vuelve más tarde para las tarjetas que programaste.' : 'No hay tarjetas pendientes con estos filtros.'), h('button', { class: 'btn primary', onclick: () => { build(); draw(); } }, 'Revisar de nuevo'))); return; }
    const c = queue[cur]; const st = state().flash[c.id];
    const card = h('div', { class: 'flash-card', role: 'button', tabindex: 0, 'aria-label': shown ? 'Reverso de la tarjeta' : 'Mostrar respuesta', onclick: () => { shown = true; draw(); }, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shown = true; draw(); } } },
      h('div', null, h('div', { class: 'tag' }, `${c.src}${c.block ? ' · ' + c.block : ''} · ${cur + 1}/${queue.length}`), h('div', { style: 'font-weight:700' }, rich(c.f)), shown ? h('div', { style: 'margin-top:1rem;border-top:1px solid var(--line);padding-top:1rem' }, rich(c.b)) : h('p', { class: 'small muted' }, 'Intenta recordar antes de pulsar. (Recuperación activa)')));
    wrap.append(h('div', { class: 'flash' }, card));
    if (shown) wrap.append(h('div', { class: 'rate' }, RATINGS.map(rt => h('button', { class: 'btn ' + rt.cls, onclick: () => { update(s => { s.flash[c.id] = schedule(s.flash[c.id], rt.id); }); reviewed++; cur++; shown = false; draw(); } }, rt.label, h('small', null, nextLabel(st, rt.id))))));
    else wrap.append(h('div', { class: 'center', style: 'margin-top:1rem' }, h('button', { class: 'btn primary', onclick: () => { shown = true; draw(); } }, 'Mostrar respuesta')));
  };
  build(); draw();
}

function progreso(box) {
  const s = state(); const c = countsReport();
  const att = s.attempts.filter(a => a.status === 'submitted');
  box.append(h('div', { class: 'grid g3' },
    h('div', { class: 'card' }, h('div', { class: 'small muted' }, 'Preguntas respondidas'), h('div', { class: 'kpi' }, Object.values(s.qstats).reduce((a, x) => a + x.n, 0))),
    h('div', { class: 'card' }, h('div', { class: 'small muted' }, 'Aciertos'), h('div', { class: 'kpi' }, (() => { const t = Object.values(s.qstats).reduce((a, x) => a + x.n, 0), o = Object.values(s.qstats).reduce((a, x) => a + x.ok, 0); return t ? Math.round((o / t) * 100) + '%' : '—'; })())),
    h('div', { class: 'card' }, h('div', { class: 'small muted' }, 'Simulacros entregados'), h('div', { class: 'kpi' }, att.length))));
  box.append(h('section', { class: 'card' }, h('h2', null, 'Cobertura por bloque'), h('div', { class: 'tw' }, h('table', null, h('thead', null, h('tr', null, ['Bloque', 'Lectura', 'Preguntas vistas', 'Aciertos', 'Dominadas', 'Autoeval.'].map(x => h('th', null, x)))),
    h('tbody', null, BLOCKS.map(b => { const r = readProgress(b.id), m = mastery(b.id); return h('tr', null, h('td', null, h('a', { href: '#/teoria/' + b.id }, `${b.id} · ${b.short}`)), h('td', null, `${r.done}/${r.total}`), h('td', null, `${m.seen}/${m.total}`), h('td', null, m.acc === null ? '—' : Math.round(m.acc) + '%'), h('td', null, `${m.dominated}`), h('td', null, selfRate(b.id) ? selfRate(b.id) + '/5' : '—')); }))))));
  const byLevel = [1, 2, 3].map(l => { const qs = D.mcq.filter(q => q.level === l); let n = 0, ok = 0; qs.forEach(q => { const x = s.qstats[q.id]; if (x) { n += x.n; ok += x.ok; } }); return [l, n, ok]; });
  box.append(h('section', { class: 'card' }, h('h2', null, 'Por dificultad'), ...byLevel.map(([l, n, ok]) => h('div', null, h('div', { class: 'row between' }, h('span', null, 'Nivel ' + l), h('b', null, n ? `${ok}/${n} (${Math.round(ok / n * 100)}%)` : 'sin datos')), bar(ok, n || 1, n && ok / n > .7 ? 'good' : 'warn')))));
  const errs = BLOCKS.map(b => { const m = mastery(b.id); return { b, wrong: m.attempts - m.correct }; }).filter(x => x.wrong > 0).sort((a, b) => b.wrong - a.wrong).slice(0, 5);
  const vs = verbStats().filter(v => v.n >= 1).slice(0, 8);
  box.append(h('div', { class: 'grid g2' }, h('section', { class: 'card' }, h('h2', null, 'Errores frecuentes'), errs.length ? h('ul', null, errs.map(e => h('li', null, h('a', { href: '#/practica?block=' + e.b.id + '&status=fallada' }, e.b.short), ` — ${e.wrong} fallos`))) : h('p', { class: 'muted' }, 'Aún no hay errores registrados.')),
    h('section', { class: 'card' }, h('h2', null, 'Verbos que debo reforzar'), vs.length ? h('ul', null, vs.map(v => h('li', null, h('b', null, v.term), ` — ${Math.round(v.acc * 100)}% (${v.ok}/${v.n})`))) : h('p', { class: 'muted' }, 'Practica en «Glosario → Descifra la pregunta».'))));
  const rows = att.slice().reverse();
  box.append(h('section', { class: 'card' }, h('h2', null, 'Historial de simulacros'), rows.length ? h('div', { class: 'tw' }, h('table', null, h('thead', null, h('tr', null, ['Fecha', 'Prueba', 'Caso', 'Total', 'Criterios A–D / Sección', ''].map(x => h('th', null, x)))), h('tbody', null, rows.map(a => {
    const w3 = a.kind === 'p3' ? s.workshop[`${a.id}:q3`] : null;
    return h('tr', null, h('td', null, fmtDate(a.submittedAt)), h('td', null, a.kind.toUpperCase()), h('td', null, a.title), h('td', null, a.total ? `${a.total.got}/${a.total.max}${a.total.pending ? ` (pend. ${a.total.pending})` : ''}` : '—'), h('td', null, w3?.crit ? Object.entries(w3.crit).map(([k, v]) => `${k}:${v ?? '—'}`).join(' ') : '—'), h('td', null, h('a', { class: 'btn sm', href: '#/simulacros/result/' + a.id }, 'Ver')));
  })))) : h('p', { class: 'muted' }, 'Sin simulacros entregados.')));
  const calc = Object.entries(s.calc);
  if (calc.length) box.append(h('section', { class: 'card' }, h('h2', null, 'Cálculos'), h('ul', null, calc.map(([k, v]) => h('li', null, `${k}: ${v.ok}/${v.n} casillas correctas`)))));
  box.append(h('section', { class: 'card' }, h('h2', null, 'Qué incluye la plataforma (conteo real)'), h('ul', null,
    h('li', null, `${c.topics} bloques de teoría con ${c.lessons} lecciones y ${c.videos} vídeos con voz en off`), h('li', null, `${c.mcq} preguntas de opción múltiple (${BLOCKS.map(b => `${b.id}: ${c.byBlock[b.id].mcq}`).join(' · ')})`),
    h('li', null, `${c.termEx} ejercicios de términos de instrucción · ${c.terms} fichas de verbos · ${c.glossary} conceptos · ${c.cards} tarjetas`), h('li', null, `${c.p1Struct} preguntas estructuradas y ${c.p1Long} de 10 puntos de Prueba 1 (mini casos) · ${c.mini3} mini casos de Prueba 3 · ${c.tools} ejercicios de herramientas`),
    h('li', null, `${c.cases1} simulacros completos de Prueba 1 y ${c.cases3} de Prueba 3`))));
}

function ajustes(box) {
  const s = state();
  const file = h('input', { type: 'file', accept: 'application/json,.json', 'aria-label': 'Importar progreso', style: 'display:none', onchange: async e => {
    const f = e.target.files[0]; if (!f) return; const text = await f.text(); const v = validateImport(text);
    if (!v.ok) { toast('No se pudo importar: ' + v.error, 5000); return; }
    if (await confirmDialog('Importar reemplazará tu progreso actual en este dispositivo. ¿Continuar?', 'Importar')) { importData(text); applyTheme(); toast('Progreso importado'); location.reload(); }
  } });
  box.append(
    h('section', { class: 'card stack' }, h('h2', null, 'Apariencia y contenido'),
      h('label', { class: 'field', style: 'max-width:260px' }, 'Tema', h('select', { onchange: e => { update(x => { x.theme = e.target.value; }); applyTheme(); } }, [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([v, l]) => h('option', { value: v, selected: s.theme === v || null }, l)))),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.showNS, onchange: e => update(x => { x.showNS = e.target.checked; }) }), 'Mostrar contenido de ampliación NS (Porter, McClelland, Deci y Ryan…)'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.schoolMode, onchange: e => update(x => { x.schoolMode = e.target.checked; }) }), h('span', null, rich('**Modo escolar:** incluye en Prueba 1 contenido que tu profesor asignó aunque en el examen IB estándar sea solo de NS (estrategias genéricas de Porter). Los simulacros estándar no lo exigen.')))),
    h('section', { class: 'card stack' }, h('h2', null, 'Mi progreso: copia de seguridad'), h('p', { class: 'muted' }, 'Tu progreso se guarda solo en este dispositivo (localStorage). Safari puede borrarlo si no usas la app durante un tiempo: exporta una copia de vez en cuando.'),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => download(`progreso-gestion-ib-${new Date().toISOString().slice(0, 10)}.json`, exportData()) }, '⬇ Exportar JSON'), h('button', { class: 'btn', onclick: () => file.click() }, '⬆ Importar JSON'), file,
        h('button', { class: 'btn danger', onclick: async () => { if (await confirmDialog('Se borrará TODO tu progreso, borradores y simulacros de este dispositivo. No se puede deshacer.', 'Borrar todo')) { reset(); toast('Progreso borrado'); location.reload(); } } }, 'Borrar progreso')),
      h('p', { class: 'small muted' }, `Almacenamiento: ${isPersistent() ? 'disponible' : 'NO disponible (modo privado o bloqueado)'} · esquema v${SCHEMA_VERSION}`)),
    h('section', { class: 'card stack' }, h('h2', null, 'Instalar como app (PWA)'), h('p', null, rich('**iPhone / iPad (Safari):** abre la web en Safari → botón Compartir → **Añadir a pantalla de inicio** → Añadir. **Android/Chrome:** menú ⋮ → Instalar aplicación. **Escritorio (Chrome/Edge):** icono de instalar en la barra de direcciones.')),
      h('p', null, 'Tras la primera carga con internet, la plataforma funciona sin conexión (teoría, bancos, casos y rúbricas). Los audios de los vídeos se guardan cuando los reproduces por primera vez con conexión.'), h('p', { class: 'small muted' }, 'Safari puede limpiar datos de sitios que no se usan durante semanas; no se garantiza persistencia indefinida.'),
      (() => { const st = h('p', { class: 'small', 'aria-live': 'polite' }); const b = h('button', { class: 'btn', onclick: async () => { b.disabled = true; const ids = D.videos.flatMap(v => v.slides.map(x => x.id)); let ok = 0; for (const id of ids) { try { const r = await fetch(`assets/audio/${id}.mp3`); if (r.ok) { await r.arrayBuffer(); ok++; } } catch { /* sin conexión */ } st.textContent = `Descargando audios… ${ok}/${ids.length}`; } st.textContent = ok === ids.length ? `✓ ${ok} audios guardados para uso sin conexión.` : `Se guardaron ${ok} de ${ids.length}. Conéctate e inténtalo de nuevo.`; b.disabled = false; } }, '⬇ Guardar vídeos para uso sin conexión (≈ 15 MB)'); return h('div', null, b, st); })()),
    h('section', { class: 'card stack' }, h('h2', null, 'Acerca de'), h('p', null, rich('**Plataforma no oficial** de estudio. No está afiliada, respaldada ni aprobada por el Bachillerato Internacional (IB) y no es un sistema de calificación. Los casos, preguntas y modelos son material de entrenamiento original; la estructura de las pruebas y los términos de instrucción siguen las guías de clase y el glosario del programa.')),
      h('p', { class: 'small muted' }, 'Corrección: solo las respuestas objetivas (opción múltiple, cálculos, emparejamientos) se autocorrigen. Las respuestas abiertas se autoevalúan con rúbricas; las «sugerencias diagnósticas» son reglas simples de texto, no evalúan el significado ni son una nota oficial. No se usan servicios de IA, cuentas, analítica ni anuncios.')));
}

export async function render(main, r) {
  const t = TABS.some(x => x[0] === r.parts[0]) ? r.parts[0] : 'progreso';
  main.append(pageHead('Repaso y progreso', 'Repasa lo esencial, practica con tarjetas y revisa tu avance.'), tabs(TABS, t, id => { location.hash = '#/repaso/' + id; }));
  const box = h('div', { class: 'stack' }); main.append(box);
  ({ ultimo, tarjetas, progreso, ajustes })[t](box, r);
}
