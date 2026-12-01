// Carga y índice de datos. Los JSON viven en data/ y se cachean en el service worker.
export const BLOCKS = [
  { id: 'P1-01', paper: 'P1', title: 'Fuentes de financiación y flujo de caja', short: 'Financiación y caja', icon: '💰' },
  { id: 'P1-02', paper: 'P1', title: 'Liderazgo y teorías de motivación', short: 'Liderazgo y motivación', icon: '🧭' },
  { id: 'P1-03', paper: 'P1', title: 'Marketing: 4P y segmentación', short: 'Marketing 4P', icon: '📣' },
  { id: 'P1-04', paper: 'P1', title: 'FODA, STEEPLE, Ansoff y Porter', short: 'Herramientas estratégicas', icon: '🧩' },
  { id: 'P1-05', paper: 'P1', title: 'Crecimiento, adquisiciones y economías de escala', short: 'Crecimiento y escala', icon: '📈' },
  { id: 'P1-06', paper: 'P1', title: 'Ética, partes interesadas y responsabilidad social', short: 'Ética y partes interesadas', icon: '🤝' },
  { id: 'P3-01', paper: 'P3', title: 'Maslow, Herzberg y Taylor', short: 'Teorías de motivación', icon: '🔥' },
  { id: 'P3-02', paper: 'P3', title: 'Identificación y explicación de desafíos', short: 'Desafíos', icon: '🔍' },
  { id: 'P3-03', paper: 'P3', title: 'Herramientas empresariales y su aplicación', short: 'Herramientas', icon: '🛠️' },
  { id: 'P3-04', paper: 'P3', title: 'Plan de acción a cinco años', short: 'Plan de acción', icon: '🗺️' },
  { id: 'P3-05', paper: 'P3', title: 'Conclusiones y evaluación de propuestas', short: 'Evaluación', icon: '⚖️' },
];
export const BLOCK = Object.fromEntries(BLOCKS.map(b => [b.id, b]));
export const PAPERS = {
  P1: { id: 'P1', name: 'Prueba 1', points: 30, minutes: 90, read: 5, desc: 'Estudio de caso · Sección A (20) + Sección B (10)' },
  P3: { id: 'P3', name: 'Prueba 3', points: 25, minutes: 75, read: 5, desc: 'Iniciativa social · P1 [2] + P2 [6] + P3 [17] (solo NS)' },
};

const FILES = {
  topics: ['topics-1.json', 'topics-2.json', 'topics-3.json'],
  terms: ['command-terms.json'],
  termEx: ['term-exercises.json'],
  glossary: ['glossary.json'],
  mcq: ['mcq-p1.json', 'mcq-p3.json'],
  toolEx: ['tool-exercises.json'],
  mini1: ['minicases-p1.json'],
  cases1: ['cases-paper1-a.json', 'cases-paper1-b.json'],
  cases3: ['cases-paper3-a.json', 'cases-paper3-b.json'],
  mini3: ['minicases-p3.json'],
  videos: ['videos.json'],
};
export const D = { loaded: false, missing: [], version: '1.0.0' };

async function getJSON(name) {
  const res = await fetch('data/' + name, { cache: 'no-cache' });
  if (!res.ok) throw new Error(name + ' ' + res.status);
  return res.json();
}
export async function loadAll() {
  if (D.loaded) return D;
  const out = {};
  await Promise.all(Object.entries(FILES).map(async ([k, files]) => {
    const parts = await Promise.all(files.map(f => getJSON(f).catch(() => { D.missing.push(f); return []; })));
    out[k] = parts.flat();
  }));
  Object.assign(D, out);
  D.topics.sort((a, b) => a.id.localeCompare(b.id));
  D.topicById = Object.fromEntries(D.topics.map(t => [t.id, t]));
  D.lessons = D.topics.flatMap(t => (t.lessons || []).map(l => ({ ...l, topic: t.id })));
  D.lessonById = Object.fromEntries(D.lessons.map(l => [l.id, l]));
  D.termById = Object.fromEntries(D.terms.map(t => [t.id, t]));
  D.glossaryById = Object.fromEntries(D.glossary.map(g => [g.id, g]));
  D.mcqById = Object.fromEntries(D.mcq.map(q => [q.id, q]));
  D.toolById = Object.fromEntries(D.toolEx.map(q => [q.id, q]));
  D.termExById = Object.fromEntries(D.termEx.map(q => [q.id, q]));
  D.mini1ById = Object.fromEntries(D.mini1.map(q => [q.id, q]));
  D.mini3ById = Object.fromEntries(D.mini3.map(q => [q.id, q]));
  D.case1ById = Object.fromEntries(D.cases1.map(q => [q.id, q]));
  D.case3ById = Object.fromEntries(D.cases3.map(q => [q.id, q]));
  D.videoById = Object.fromEntries(D.videos.map(q => [q.id, q]));
  // Tarjetas de memoria: de teoría (flash) + glosario + verbos
  D.cards = [];
  for (const t of D.topics) (t.flash || []).forEach((c, i) => D.cards.push({ id: `${t.id}-F${i + 1}`, f: c.f, b: c.b, block: t.id, src: 'Teoría' }));
  for (const g of D.glossary) D.cards.push({ id: 'g:' + g.id, f: g.term + (g.en ? ` (${g.en})` : ''), b: g.def, block: (g.blocks || [])[0] || '', src: 'Glosario', ns: g.ns });
  for (const t of D.terms) D.cards.push({ id: 't:' + t.id, f: `${t.term} (${t.oe}): ¿qué pide?`, b: t.plain, block: 'verbos', src: 'Verbos' });
  D.loaded = true;
  return D;
}
// Todas las preguntas de práctica "independientes" en un solo formato interno
export function allQuestions() {
  const qs = [];
  for (const q of D.mcq) qs.push({ ...q, kind: 'mcq' });
  return qs;
}
export function countsReport() {
  const byBlock = {};
  for (const b of BLOCKS) byBlock[b.id] = { mcq: 0 };
  for (const q of D.mcq) if (byBlock[q.block]) byBlock[q.block].mcq++;
  const p1Long = D.mini1.filter(m => m.long).length;
  const p1Struct = D.mini1.reduce((a, m) => a + (m.questions || []).length, 0);
  return {
    byBlock, mcq: D.mcq.length, termEx: D.termEx.length, terms: D.terms.length, glossary: D.glossary.length,
    p1Struct, p1Long, mini3: D.mini3.length, tools: D.toolEx.length, cases1: D.cases1.length, cases3: D.cases3.length,
    topics: D.topics.length, lessons: D.lessons.length, videos: D.videos.length, cards: D.cards.length,
  };
}
