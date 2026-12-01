// Corrección HONESTA: solo respuestas objetivas se autocorrigen.
// Las abiertas se autoevalúan con rúbrica; nunca se puntúan por palabras clave.

// --- Números: acepta coma o punto decimal, signos, %, moneda ---
export function parseNumbers(input) {
  if (input === null || input === undefined) return [];
  let s = String(input).trim().toLowerCase();
  if (!s) return [];
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  s = s.replace(/[−–—]/g, '-').replace(/s\/\.?|us\$|usd|eur|€|\$|soles|pen|%|por ciento| /g, '').replace(/\s+/g, '');
  if (s.startsWith('-')) { neg = !neg; s = s.slice(1); } else if (s.startsWith('+')) s = s.slice(1);
  if (!/^[0-9.,]+$/.test(s) || !/\d/.test(s)) return [];
  const out = new Set();
  const push = (str) => { const v = Number(str); if (Number.isFinite(v)) out.add(neg ? -v : v); };
  const hasDot = s.includes('.'), hasCom = s.includes(',');
  if (hasDot && hasCom) {
    const lastDot = s.lastIndexOf('.'), lastCom = s.lastIndexOf(',');
    if (lastCom > lastDot) push(s.replace(/\./g, '').replace(',', '.'));  // 1.234,5
    else push(s.replace(/,/g, ''));                                       // 1,234.5
  } else if (hasDot || hasCom) {
    const sep = hasDot ? '.' : ',';
    const parts = s.split(sep);
    if (parts.length > 2) { push(parts.join('')); }                       // 1.234.567 (miles)
    else {
      push(parts[0] + '.' + parts[1]);                                    // decimal
      if (parts[1].length === 3 && parts[0].length <= 3 && parts[0] !== '0') push(parts[0] + parts[1]); // miles ambiguos
    }
  } else push(s);
  return [...out];
}
export function checkNumber(input, answer, tolerance = 0.01, mode = 'abs') {
  const cands = parseNumbers(input);
  if (!cands.length) return { ok: false, parsed: null, reason: 'no-number' };
  const tol = mode === 'rel' ? Math.abs(answer) * tolerance : tolerance;
  for (const c of cands) if (Math.abs(c - answer) <= tol + 1e-9) return { ok: true, parsed: c };
  // Detecta error de signo para dar pista útil
  for (const c of cands) if (Math.abs(Math.abs(c) - Math.abs(answer)) <= tol + 1e-9 && answer !== 0) return { ok: false, parsed: c, reason: 'sign' };
  return { ok: false, parsed: cands[0], reason: 'value' };
}

// --- Opción múltiple ---
export function gradeMCQ(q, choice) { return { ok: choice === q.answer, correct: q.answer }; }

// --- Estadísticas ---
export function applyResult(stats, id, ok, extra = {}) {
  const s = stats[id] || { n: 0, ok: 0, streak: 0 };
  s.n += 1; if (ok) s.ok += 1;
  s.streak = ok ? (s.streak || 0) + 1 : 0;
  s.last = ok ? 1 : 0; s.ts = Date.now();
  Object.assign(s, extra);
  stats[id] = s;
  return s;
}
export function statusOf(stat) {
  if (!stat || !stat.n) return 'nueva';
  if ((stat.streak || 0) >= 2) return 'dominada';
  if (stat.last === 0) return 'fallada';
  return 'pendiente';
}

// --- Prueba 1: bandas de la Sección B (descriptores resumidos; la fuente es el esquema de muestra) ---
export const P1_BANDS = ['0', '1–2', '3–4', '5–6', '7–8', '9–10'];
export function bandOf(points) {
  if (points <= 0) return '0';
  if (points <= 2) return '1–2';
  if (points <= 4) return '3–4';
  if (points <= 6) return '5–6';
  if (points <= 8) return '7–8';
  return '9–10';
}
// Criterios que usan las bandas (juicio global, no suma): el alumno estima el nivel de cada uno (0..5 → banda)
export const P1_B_CRITERIA = [
  { id: 'enfoque', label: 'Enfoque en lo que pide la pregunta' },
  { id: 'herramientas', label: 'Uso pertinente y correcto de herramientas y teorías' },
  { id: 'estimulo', label: 'Fundamentación con información del caso' },
  { id: 'equilibrio', label: 'Argumentos equilibrados y fundamentados, con limitaciones' },
];
// Nivel (0..5) → banda aproximada. 0=0; 1=1–2; 2=3–4; 3=5–6; 4=7–8; 5=9–10. Se propone el punto central de la banda dominante.
export function p1BandFromLevels(levels) {
  const vals = levels.filter(v => Number.isFinite(v));
  if (!vals.length) return null;
  const sorted = vals.slice().sort((a, b) => a - b);
  const median = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const lvl = Math.round(median);
  const ranges = [[0, 0], [1, 2], [3, 4], [5, 6], [7, 8], [9, 10]];
  return { level: lvl, band: P1_BANDS[lvl], range: ranges[lvl] };
}

// --- Prueba 3 pregunta 3: criterios A–D (máximos y descriptores condensados del esquema aplicable) ---
export const P3_CRITERIA = [
  { id: 'A', max: 4, title: 'Uso del material de consulta', question: '¿En qué medida usa el material de consulta para fundamentar con eficacia el plan de acción recomendado?',
    levels: [
      { pts: [0], d: 'No alcanza ninguno de los niveles siguientes.' },
      { pts: [1], d: 'Escasa referencia al material, o se usa de manera ineficaz para respaldar el plan.' },
      { pts: [2], d: 'Alguna referencia al material, o uso superficial para respaldar el plan.' },
      { pts: [3], d: 'Hace referencia a la mayor parte del material para respaldar el plan.' },
      { pts: [4], d: 'Hace referencia a todo el material para respaldar eficazmente el plan.' }] },
  { id: 'B', max: 4, title: 'Herramientas y teorías de Gestión Empresarial', question: '¿En qué medida el plan aplica de manera eficaz las herramientas y teorías adecuadas?',
    levels: [
      { pts: [0], d: 'No alcanza ninguno de los niveles siguientes.' },
      { pts: [1], d: 'Aplicación limitada de las herramientas y teorías adecuadas.' },
      { pts: [2], d: 'Aplica superficialmente las herramientas y teorías adecuadas.' },
      { pts: [3], d: 'Aplica satisfactoriamente las herramientas y teorías adecuadas.' },
      { pts: [4], d: 'Aplica eficazmente las herramientas y teorías adecuadas.' }] },
  { id: 'C', max: 6, title: 'Evaluación', question: '¿En qué medida evalúa eficazmente el impacto esperado del plan en las áreas pertinentes de la empresa?',
    levels: [
      { pts: [0], d: 'No alcanza ninguno de los niveles siguientes.' },
      { pts: [1, 2], d: 'Mayormente descriptiva, con evaluación o análisis limitados del impacto; poca referencia a las áreas pertinentes.' },
      { pts: [3, 4], d: 'Analiza el impacto esperado con alguna referencia a las áreas pertinentes; hay indicios de evaluación, pero no se sustentan.' },
      { pts: [5, 6], d: 'Evalúa eficazmente el impacto esperado en áreas pertinentes y considera las relaciones entre esas áreas.' }] },
  { id: 'D', max: 3, title: 'Secuenciación de ideas y plan de acción', question: '¿En qué medida presenta la secuenciación de ideas y del plan de un modo claro y coherente?',
    levels: [
      { pts: [0], d: 'No alcanza ninguno de los niveles siguientes.' },
      { pts: [1], d: 'Secuenciación limitada de ideas y del plan de acción.' },
      { pts: [2], d: 'Incluye ideas y un plan, pero no siempre en una secuencia clara.' },
      { pts: [3], d: 'Secuencia eficazmente ideas y un plan adecuados de modo claro y coherente.' }] },
];
export const P3_MAX = { q1: 2, q2: 6, q3: 17, total: 25, A: 4, B: 4, C: 6, D: 3 };

export function sumScore(scores, maxMap) {
  let got = 0, max = 0, pending = 0;
  for (const [k, m] of Object.entries(maxMap)) {
    max += m;
    const v = scores[k];
    if (v === undefined || v === null || v === '') pending += m; else got += Math.min(Math.max(Number(v) || 0, 0), m);
  }
  return { got, max, pending };
}

// Sugerencias diagnósticas locales (NO es calificación): detecta señales formales en el texto
export function diagnosticHints(text, ctx = {}) {
  const t = String(text || '');
  const words = (t.match(/\S+/g) || []).length;
  const hints = [];
  if (ctx.resources) {
    const unused = ctx.resources.filter(r => !new RegExp(`\\b(${r}|recurso\\s*${r.replace(/\D/g, '')})\\b`, 'i').test(t));
    if (unused.length) hints.push(`No aparece mención de: ${unused.join(', ')}. Mencionar no basta: debes usar su evidencia, pero revisa si falta alguno.`);
    else hints.push('Mencionas todos los recursos. Comprueba ahora que cada uno sustenta una decisión concreta.');
  }
  if (ctx.paper === 'P3' && !/(esto\s+provoca|lo\s+que\s+a\s+su\s+vez|por\s+lo\s+tanto|como\s+consecuencia|lo\s+que\s+(?:provoca|genera|reduce|aumenta))/i.test(t)) hints.push('No se detectan conectores causales («esto provoca… lo que a su vez…»). Revisa si relacionas áreas entre sí.');
  if (/(sin embargo|no obstante|por otro lado|en cambio|aunque|pese a)/i.test(t)) hints.push('Hay marcas de contraste; confirma que realmente pesas ambos lados.'); else if (ctx.balanced) hints.push('No se detectan marcas de contraste: ¿diste ambos lados de la cuestión?');
  if (ctx.balanced && !/(limitaci|limita|no se sabe|no se indica|no se dispone|falta informaci)/i.test(t)) hints.push('No se detecta una limitación del caso o del análisis (clave para 9–10).');
  if (ctx.minWords && words < ctx.minWords) hints.push(`Tienes ${words} palabras; una respuesta de esta puntuación suele necesitar más desarrollo (orientativo, no es regla).`);
  return { words, hints };
}
