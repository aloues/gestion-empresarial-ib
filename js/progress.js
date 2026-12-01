import { state } from './storage.js';
import { D, BLOCKS } from './data.js';
import { isDue } from './srs.js';
import { statusOf } from './grading.js';

export function lessonsOf(blockId) { return (D.topicById[blockId]?.lessons || []); }
export function readProgress(blockId) {
  const ls = lessonsOf(blockId).filter(l => state().showNS || l.level !== 'ns');
  const done = ls.filter(l => state().studied[l.id]).length;
  return { done, total: ls.length, pct: ls.length ? (done / ls.length) * 100 : 0 };
}
export function mastery(blockId) {
  const qs = D.mcq.filter(q => q.block === blockId);
  let n = 0, ok = 0, seen = 0, dom = 0;
  for (const q of qs) {
    const s = state().qstats[q.id]; if (!s || !s.n) continue;
    seen++; n += s.n; ok += s.ok; if (statusOf(s) === 'dominada') dom++;
  }
  return { total: qs.length, seen, dominated: dom, attempts: n, correct: ok, acc: n ? (ok / n) * 100 : null, pct: qs.length ? (dom / qs.length) * 100 : 0 };
}
export function selfRate(blockId) { return state().selfRate[blockId] || 0; }
export function paperProgress(paper) {
  const ids = BLOCKS.filter(b => b.paper === paper).map(b => b.id);
  const read = ids.map(readProgress), mas = ids.map(mastery);
  const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
  const rt = sum(read, r => r.total), rd = sum(read, r => r.done);
  const mt = sum(mas, m => m.total), md = sum(mas, m => m.dominated);
  const sr = ids.map(selfRate).filter(Boolean);
  return { read: rt ? (rd / rt) * 100 : 0, mastery: mt ? (md / mt) * 100 : 0, self: sr.length ? (sr.reduce((a, b) => a + b, 0) / sr.length / 5) * 100 : 0, selfN: sr.length, ids };
}
// Fuerza del bloque (para rutas): combina dominio (si hay datos) y autoevaluación; menor = más débil
export function blockStrength(blockId) {
  const m = mastery(blockId), r = readProgress(blockId), sr = selfRate(blockId);
  let score = 0, w = 0;
  if (m.attempts >= 3) { score += m.acc * 2; w += 2; }
  if (r.total) { score += r.pct * 0.7; w += 0.7; }
  if (sr) { score += (sr / 5) * 100 * 0.6; w += 0.6; }
  return w ? score / w : 0;
}
export function weakestBlocks(paper) {
  return BLOCKS.filter(b => !paper || b.paper === paper).map(b => ({ b, s: blockStrength(b.id) })).sort((a, b) => a.s - b.s);
}
export function dueCards(now = Date.now()) {
  const f = state().flash;
  return D.cards.filter(c => f[c.id] && isDue(f[c.id], now));
}
export function newCards(limit = 10) { return D.cards.filter(c => !state().flash[c.id]).slice(0, limit); }
export function failedQuestions() { return D.mcq.filter(q => statusOf(state().qstats[q.id]) === 'fallada'); }
export function nextLesson() {
  // primera lección no estudiada del bloque más débil con lecciones pendientes
  for (const { b } of weakestBlocks()) {
    const l = lessonsOf(b.id).find(x => !state().studied[x.id] && (state().showNS || x.level !== 'ns'));
    if (l) return { topic: b.id, lesson: l };
  }
  return null;
}
export function verbStats() {
  // verbos a reforzar: errores en preguntas MCQ (campo term) + ejercicios de verbos
  const map = {};
  for (const q of D.mcq) { const s = state().qstats[q.id]; if (!s || !s.n || !q.term) continue; const k = q.term; (map[k] ||= { n: 0, ok: 0 }); map[k].n += s.n; map[k].ok += s.ok; }
  for (const [k, v] of Object.entries(state().termStats || {})) { (map[k] ||= { n: 0, ok: 0 }); map[k].n += v.n; map[k].ok += v.ok; }
  return Object.entries(map).map(([term, v]) => ({ term, ...v, acc: v.n ? v.ok / v.n : 0 })).sort((a, b) => a.acc - b.acc);
}
export function buildRoute(minutes) {
  const weak = weakestBlocks().slice(0, 3).map(x => x.b);
  const steps = [];
  const w0 = weak[0];
  const nl = nextLesson();
  const due = dueCards().length;
  if (minutes <= 30) {
    if (nl) steps.push({ min: 10, label: `Lee la lección «${nl.lesson.title}»`, href: `#/teoria/${nl.topic}/${nl.lesson.id}` });
    steps.push({ min: 10, label: `10 preguntas de ${w0.short}`, href: `#/practica?block=${w0.id}&n=10` });
    steps.push({ min: 7, label: due ? `Repasa ${Math.min(due, 15)} tarjetas pendientes` : 'Estudia 10 tarjetas nuevas', href: '#/repaso/tarjetas' });
    steps.push({ min: 3, label: 'Revisa un verbo de instrucción', href: '#/glosario/verbos' });
  } else if (minutes <= 60) {
    steps.push({ min: 5, label: 'Último repaso: formulas y diferencias clave', href: '#/repaso/ultimo' });
    if (nl) steps.push({ min: 15, label: `Lección «${nl.lesson.title}»`, href: `#/teoria/${nl.topic}/${nl.lesson.id}` });
    steps.push({ min: 15, label: `15 preguntas de ${w0.short}`, href: `#/practica?block=${w0.id}&n=15` });
    steps.push({ min: 10, label: 'Descifra 5 preguntas (modo «Descifra la pregunta»)', href: '#/glosario/descifra' });
    steps.push({ min: 10, label: 'Tarjetas de repetición espaciada', href: '#/repaso/tarjetas' });
  } else {
    steps.push({ min: 20, label: 'Ve el vídeo del tema más débil', href: `#/videos` });
    weak.forEach(b => steps.push({ min: 30, label: `Teoría + 15 preguntas: ${b.short}`, href: `#/teoria/${b.id}` }));
    steps.push({ min: 20, label: 'Taller de respuesta (Prueba 1: 10 puntos)', href: '#/resolver/p1' });
    steps.push({ min: 25, label: 'Un simulacro en modo práctica (media prueba)', href: '#/simulacros' });
    steps.push({ min: 15, label: 'Corrige tus errores y repasa tarjetas', href: '#/repaso/tarjetas' });
  }
  return steps;
}
