// Validación de datos: esquema, IDs únicos, sumas de puntos, referencias entre archivos. node tests/validate-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = f => JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8'));
const errors = []; const warns = [];
const err = (m) => errors.push(m); const warn = m => warns.push(m);
const BLOCKS = ['P1-01', 'P1-02', 'P1-03', 'P1-04', 'P1-05', 'P1-06', 'P3-01', 'P3-02', 'P3-03', 'P3-04', 'P3-05'];
const DIAGRAMS = ['maslow', 'herzberg', 'taylor', 'leadership', 'swot', 'steeple', 'ansoff', 'porter', 'mix4p', 'segmentation', 'stakeholders', 'cashflow', 'finance-sources', 'scale', 'growth', 'timeline5', 'bands', 'criteria', 'cause-effect'];
const OES = ['OE1', 'OE2', 'OE3', 'OE4'];
const uniq = (arr, what) => { const s = new Set(); for (const x of arr) { if (s.has(x)) err(`ID duplicado en ${what}: ${x}`); s.add(x); } return s; };
const words = t => (String(t).match(/\S+/g) || []).length;
const sum = (a, f = x => x) => a.reduce((x, y) => x + f(y), 0);
const forbidden = /\blorem ipsum\b|\bTODO:|\bFIXME\b|\bTBD\b|\bXXX\b/;
const scan = (obj, file) => { const j = JSON.stringify(obj); if (forbidden.test(j)) err(`${file}: contiene marcador de posición`); if (/Taa Packs|Share My Lunch|Mapping Tech|KiltChem|AquaVida|Caf[eé] Signo/i.test(j)) err(`${file}: menciona material de ejemplo protegido`); if (/<[a-z][^>]*>/i.test(j.replace(/\\"/g, ''))) warn(`${file}: posible HTML en cadenas`); };
const files = fs.readdirSync(path.join(root, 'data')).filter(f => f.endsWith('.json'));
for (const f of files) { try { scan(D(f), f); } catch (e) { err(`${f}: JSON inválido ${e.message}`); } }

// topics
const topics = ['topics-1.json', 'topics-2.json', 'topics-3.json'].flatMap(D);
uniq(topics.map(t => t.id), 'topics'); uniq(topics.flatMap(t => t.lessons.map(l => l.id)), 'lessons');
for (const b of BLOCKS) if (!topics.find(t => t.id === b)) err('Falta bloque de teoría ' + b);
for (const t of topics) {
  if (!BLOCKS.includes(t.id)) err('Bloque desconocido ' + t.id);
  if ((t.lessons || []).length < 5) err(`${t.id}: menos de 5 lecciones`);
  if ((t.memo || []).length < 8) err(`${t.id}: memo corto`); if ((t.flash || []).length < 10) err(`${t.id}: pocas tarjetas`);
  if (!t.typical) err(`${t.id}: falta typical`);
  for (const l of t.lessons) {
    if (!l.content?.length) err(`${l.id}: sin contenido`);
    if ((l.check || []).length < 2) err(`${l.id}: menos de 2 preguntas de comprobación`);
    for (const c of l.check || []) { if (c.options.length !== 4 || c.answer < 0 || c.answer > 3) err(`${l.id}: check inválido`); }
    for (const b of l.content) {
      if (!['p', 'ul', 'ol', 'table', 'callout', 'example', 'proscons', 'compare', 'diagram'].includes(b.t)) err(`${l.id}: tipo de bloque ${b.t}`);
      if (b.t === 'diagram' && !DIAGRAMS.includes(b.id)) err(`${l.id}: diagrama ${b.id} no existe`);
      if (b.t === 'table') for (const r of b.rows) if (r.length !== b.head.length) err(`${l.id}: fila de tabla de ancho distinto`);
    }
  }
  for (const k of t.links || []) if (!BLOCKS.includes(k.to)) err(`${t.id}: enlace a bloque inexistente ${k.to}`);
}
// MCQ
const mcq = ['mcq-p1.json', 'mcq-p3.json'].flatMap(D);
uniq(mcq.map(q => q.id), 'mcq');
for (const b of BLOCKS) { const n = mcq.filter(q => q.block === b).length; if (n !== 15) err(`MCQ ${b}: ${n} (deben ser 15)`); }
const stems = new Set();
for (const q of mcq) {
  if (!BLOCKS.includes(q.block)) err(`${q.id}: bloque`); if (q.options.length !== 4 || q.explain.length !== 4) err(`${q.id}: opciones/explicaciones`);
  if (!(q.answer >= 0 && q.answer < 4)) err(`${q.id}: answer`); if (new Set(q.options.map(o => o.trim().toLowerCase())).size !== 4) err(`${q.id}: opciones duplicadas`);
  if (q.options.some(o => /todas las anteriores|ninguna de las anteriores/i.test(o))) err(`${q.id}: opción comodín`);
  if (stems.has(q.stem.trim().toLowerCase())) err(`${q.id}: enunciado duplicado`); stems.add(q.stem.trim().toLowerCase());
  if (!OES.includes(q.oe)) err(`${q.id}: OE ${q.oe}`); if (![1, 2, 3].includes(q.level)) err(`${q.id}: nivel`);
}
for (const b of BLOCKS) { const c = [0, 0, 0, 0]; mcq.filter(q => q.block === b).forEach(q => c[q.answer]++); if (Math.max(...c) - Math.min(...c) > 6) warn(`MCQ ${b}: respuestas desequilibradas ${c}`); }
// verbos
const terms = D('command-terms.json'); uniq(terms.map(t => t.id), 'terms');
if (terms.length !== 31) err('command-terms: se esperaban 31, hay ' + terms.length);
const OEMAP = { definir: 'OE1', describir: 'OE1', enumerar: 'OE1', identificar: 'OE1', indicar: 'OE1', resumir: 'OE1', analizar: 'OE2', aplicar: 'OE2', comentar: 'OE2', demostrar: 'OE2', distinguir: 'OE2', explicar: 'OE2', sugerir: 'OE2', comparar: 'OE3', contrastar: 'OE3', 'comparar-y-contrastar': 'OE3', discutir: 'OE3', evaluar: 'OE3', examinar: 'OE3', justificar: 'OE3', recomendar: 'OE3', anotar: 'OE4', calcular: 'OE4', completar: 'OE4', determinar: 'OE4', 'dibujar-con-precision': 'OE4', elaborar: 'OE4', preparar: 'OE4', rotular: 'OE4', situar: 'OE4' };
for (const t of terms) {
  const key = t.id; const exp = OEMAP[key] || (key.includes('medida') ? 'OE3' : null);
  if (exp && t.oe !== exp) err(`verbo ${t.id}: OE ${t.oe} ≠ glosario ${exp}`); if (!exp) warn('verbo sin OE de referencia: ' + t.id);
  for (const a of t.strong?.annotations || []) if (!t.strong.text.includes(a.quote)) err(`verbo ${t.id}: anotación no está en el texto`);
}
const tex = D('term-exercises.json'); uniq(tex.map(t => t.id), 'term-ex');
const kinds = { decode: 0, which: 0, match: 0 }; tex.forEach(t => kinds[t.kind]++);
if (tex.length < 40) err('term-exercises < 40'); if (kinds.decode < 20 || kinds.which < 10 || kinds.match < 10) err('term-ex reparto ' + JSON.stringify(kinds));
for (const t of tex) { if (t.kind === 'which' && (t.options.length !== 4 || t.answer > 3 || t.explain.length !== 4)) err(`${t.id}: which inválido`); if (t.kind === 'decode' && !(t.answer.points >= 1)) err(`${t.id}: decode sin puntos`); }
// glosario
const gl = D('glossary.json'); uniq(gl.map(g => g.id), 'glosario'); uniq(gl.map(g => g.term.toLowerCase()), 'glosario términos');
if (gl.length < 140) err('glosario < 140'); for (const g of gl) { for (const b of g.blocks) if (!BLOCKS.includes(b)) err(`${g.id}: bloque ${b}`); if (!g.def || !g.example || !g.exam) err(`${g.id}: campos vacíos`); }
// herramientas
const tl = D('tool-exercises.json'); uniq(tl.map(t => t.id), 'tools'); if (tl.length < 24) err('tool-exercises < 24');
for (const t of tl) { if (!t.choice) { const cats = new Set((t.categories || []).map(c => c.id)); for (const it of t.items) if (!cats.has(it.answer)) err(`${t.id}: respuesta fuera de categorías`); if (!t.items.length) err(`${t.id}: sin ítems`); } else if (t.choice.options.length < 2 || t.choice.answer >= t.choice.options.length) err(`${t.id}: choice`); if (!t.reflect?.checklist?.length) err(`${t.id}: sin reflexión`); }
// minicasos P1
const m1 = D('minicases-p1.json'); uniq(m1.map(m => m.id), 'mini1');
let nStruct = 0;
for (const m of m1) {
  const w = words(m.stimulus.join(' ')); if (w < 150) warn(`${m.id}: estímulo corto (${w})`);
  for (const q of m.questions) { nStruct++; if (sum(q.markScheme, x => x.pts) !== q.points) err(`${q.id}: markScheme ≠ puntos`); if (!OES.includes(q.oe)) err(`${q.id}: OE`); if (q.term && !terms.find(t => t.term === q.term)) warn(`${q.id}: verbo no está en fichas: ${q.term}`); if (/Calcular/i.test(q.term) && !q.calc) warn(`${q.id}: Calcular sin calc`); }
  if (m.questions.length !== 3) err(`${m.id}: no tiene 3 preguntas`); if (m.long?.points !== 10 || m.long.samples?.length < 3) err(`${m.id}: pregunta larga incompleta`);
  for (const b of m.blocks) if (!BLOCKS.includes(b)) err(`${m.id}: bloque ${b}`);
}
if (m1.length !== 12 || nStruct !== 36) err(`minicasos P1: ${m1.length} casos, ${nStruct} estructuradas`);
// simulacros P1
const c1 = ['cases-paper1-a.json', 'cases-paper1-b.json'].flatMap(D); uniq(c1.map(c => c.id), 'cases1');
if (c1.length < 5) err('simulacros P1 < 5');
const covered = new Set();
for (const c of c1) {
  const w = words(c.case.join(' ')); if (w < 800 || w > 1000) warn(`${c.id}: caso de ${w} palabras (guía: 800–1000)`);
  if (sum(c.sectionA, q => q.points) !== 20) err(`${c.id}: Sección A suma ${sum(c.sectionA, q => q.points)}`);
  if (c.sectionB.length !== 2 || c.sectionB.some(q => q.points !== 10)) err(`${c.id}: Sección B`);
  if (!c.sectionA.some(q => q.kind === 'calc')) err(`${c.id}: sin cálculo objetivo`);
  for (const q of c.sectionA) { if (sum(q.markScheme, x => x.pts) !== q.points) err(`${c.id} P${q.n}: markScheme ≠ puntos`); for (const p of q.paraRef || []) if (p < 1 || p > c.case.length) err(`${c.id} P${q.n}: paraRef ${p}`); if (q.kind === 'calc' && !Number.isFinite(q.calc?.answer)) err(`${c.id} P${q.n}: calc`); }
  for (const q of c.sectionB) for (const p of q.paraRef || []) if (p < 1 || p > c.case.length) err(`${c.id} B${q.n}: paraRef ${p}`);
  c.blocks.forEach(b => covered.add(b));
  if (JSON.stringify(c).match(/(Porter|McClelland|Deci y Ryan|Deci-Ryan|Adams)/)) err(`${c.id}: contenido NS en simulacro estándar`);
  if (c.blocks.length < 3) err(`${c.id}: toca menos de 3 bloques`);
  const bl = c.sectionB.map(q => q.blocks[0]); if (bl[0] === bl[1]) err(`${c.id}: Sección B del mismo bloque`);
  const tables = c.exhibits || []; for (const t of tables) for (const r of t.rows) if (r.length !== t.head.length) err(`${c.id}: tabla ${t.id} ancho`);
}
for (const b of BLOCKS.slice(0, 6)) if (!covered.has(b)) err(`Simulacros P1 no cubren ${b}`);
// simulacros P3 y minicasos
const c3 = ['cases-paper3-a.json', 'cases-paper3-b.json'].flatMap(D); uniq(c3.map(c => c.id), 'cases3');
if (c3.length < 5) err('simulacros P3 < 5');
for (const c of c3) {
  if (c.resources.length < 5 || c.resources.length > 6) err(`${c.id}: ${c.resources.length} recursos`);
  if (sum(c.q1.scheme, x => x.pts) !== 2) err(`${c.id}: Q1`); if (sum(c.q2.scheme, x => x.pts) !== 6) err(`${c.id}: Q2`); if (c.q3.points !== 17) err(`${c.id}: Q3`);
  const rid = c.resources.map(r => r.id); for (const r of rid) if (!(r in c.q3.resourceUse)) err(`${c.id}: resourceUse sin ${r}`);
  if (c.q3.modelPlan.phases.length !== 5) err(`${c.id}: plan modelo no tiene 5 fases`); if ((c.q2.pool || []).length < 6) err(`${c.id}: pool < 6`);
  for (const p of c.q2.pool) if (!rid.some(r => String(p.evidence).includes(r))) err(`${c.id}: evidencia ${p.evidence} no existe`);
  for (const p of c.prep || []) if (!Number.isFinite(p.answer)) err(`${c.id}: prep`);
  for (const r of c.resources) if (r.table) for (const row of r.table.rows) if (row.length !== r.table.head.length) err(`${c.id} ${r.id}: tabla ancho`);
}
const m3 = D('minicases-p3.json'); uniq(m3.map(m => m.id), 'mini3');
if (m3.length < 15) err('minicasos P3 < 15'); const foc = {}; m3.forEach(m => foc[m.focus] = (foc[m.focus] || 0) + 1);
for (const m of m3) for (const q of m.questions) { const sc = q.scheme || q.markScheme; if (q.points < 17 && sc && sum(sc, x => x.pts) !== q.points) err(`${q.id}: esquema ≠ puntos`); }
// vídeos
const vids = D('videos.json'); uniq(vids.map(v => v.id), 'videos'); const sid = uniq(vids.flatMap(v => v.slides.map(s => s.id)), 'slides');
for (const v of vids) for (const s of v.slides) { const wc = words(s.narration); if (wc < 25 || wc > 90) warn(`${s.id}: narración ${wc} palabras`); if (s.visual.type === 'diagram' && !DIAGRAMS.includes(s.visual.diagram)) err(`${s.id}: diagrama ${s.visual.diagram}`); if (!fs.existsSync(path.join(root, 'assets/audio', s.id + '.mp3'))) err(`${s.id}: falta audio`); if (/[\d%+=]/.test(s.narration)) warn(`${s.id}: narración con símbolos/dígitos`); }
for (const v of vids) for (const b of v.blocks || []) if (!BLOCKS.includes(b)) err(`${v.id}: bloque ${b}`);

console.log(`Datos: ${topics.length} bloques, ${topics.reduce((a, t) => a + t.lessons.length, 0)} lecciones, ${mcq.length} MCQ, ${terms.length} verbos, ${tex.length} ejercicios de verbos, ${gl.length} conceptos, ${tl.length} herramientas, ${m1.length} minicasos P1 (${nStruct} estructuradas, ${m1.filter(m => m.long).length} largas), ${c1.length} simulacros P1, ${c3.length} simulacros P3, ${m3.length} minicasos P3 (${JSON.stringify(foc)}), ${vids.length} vídeos`);
warns.forEach(w => console.log('AVISO', w)); errors.forEach(e => console.log('ERROR', e));
console.log(`${errors.length} errores, ${warns.length} avisos`);
process.exit(errors.length ? 1 : 0);
