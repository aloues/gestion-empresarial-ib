// Estado local con localStorage (con respaldo en memoria), versión y migración.
export const SCHEMA_VERSION = 2;
const KEY = 'geib.state';
const DEFAULTS = () => ({
  v: SCHEMA_VERSION,
  createdAt: Date.now(),
  theme: 'auto',            // 'auto' | 'light' | 'dark'
  showNS: true,
  schoolMode: false,        // modo escolar (Porter en P1)
  lastRoute: '',
  studied: {},              // lessonId -> ts
  favs: {},                 // lessonId|termId -> true
  selfRate: {},             // blockId -> 1..5 (autoevaluación)
  qstats: {},               // questionId -> {n, ok, last, streak, ts, flag}
  termStats: {},            // verbo -> {n, ok}
  flash: {},                // cardId -> {due, interval, ease, reps, lapses, ts}
  attempts: [],             // simulacros (ver exams.js)
  workshop: {},             // talleres de respuesta: id -> {...}
  tools: {},                // ejercicios de herramientas: id -> {ok, total, ts, reflect}
  calc: {},                 // ejercicios de cálculo: kind -> {n, ok}
  plans: {},                // constructor de planes: id -> {...}
  drafts: {},               // borradores libres
  diagnostic: null,         // {ts, byBlock:{id:{ok,n}}}
  history: [],              // sesiones de práctica [{ts, n, ok, filter}]
  settings: { timeP1: { read: 5, a: 40, b: 40, review: 10 }, timeP3: { read: 5, q1: 5, q2: 15, q3: 45, review: 10 } },
});

let mem = null;
let usingMemory = false;
const listeners = new Set();

function safeGet() { try { return localStorage.getItem(KEY); } catch { usingMemory = true; return null; } }
function safeSet(s) { try { localStorage.setItem(KEY, s); return true; } catch { usingMemory = true; return false; } }

export function migrate(raw) {
  const base = DEFAULTS();
  if (!raw || typeof raw !== 'object') return base;
  const s = { ...base, ...raw };
  if (!raw.v || raw.v < 2) {
    // v1 -> v2: se añadieron termStats, tools, calc, plans, settings
    s.termStats = raw.termStats || {};
    s.tools = raw.tools || {};
    s.calc = raw.calc || {};
    s.plans = raw.plans || {};
    s.settings = { ...base.settings, ...(raw.settings || {}) };
  }
  s.settings = { ...base.settings, ...(s.settings || {}) };
  s.settings.timeP1 = { ...base.settings.timeP1, ...(s.settings.timeP1 || {}) };
  s.settings.timeP3 = { ...base.settings.timeP3, ...(s.settings.timeP3 || {}) };
  if (!Array.isArray(s.attempts)) s.attempts = [];
  if (!Array.isArray(s.history)) s.history = [];
  for (const k of ['studied', 'favs', 'selfRate', 'qstats', 'termStats', 'flash', 'workshop', 'tools', 'calc', 'plans', 'drafts']) {
    if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};
  }
  s.v = SCHEMA_VERSION;
  return s;
}

export function load() {
  if (mem) return mem;
  let parsed = null;
  const raw = safeGet();
  if (raw) { try { parsed = JSON.parse(raw); } catch { parsed = null; } }
  mem = migrate(parsed);
  return mem;
}
export const state = () => load();
export function save() {
  const s = load();
  const ok = safeSet(JSON.stringify(s));
  listeners.forEach(f => { try { f(s); } catch { /* noop */ } });
  return ok;
}
export function update(fn) { const s = load(); fn(s); return save(); }
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export const isPersistent = () => !usingMemory;
export function reset() { mem = DEFAULTS(); safeSet(JSON.stringify(mem)); listeners.forEach(f => f(mem)); }

// --- Exportación / importación con validación ---
export function exportData() {
  const s = load();
  return JSON.stringify({ app: 'gestion-empresarial-ib', schema: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: s }, null, 1);
}
export function validateImport(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { return { ok: false, error: 'El archivo no es un JSON válido.' }; }
  if (!obj || typeof obj !== 'object') return { ok: false, error: 'Formato inesperado.' };
  if (obj.app !== 'gestion-empresarial-ib') return { ok: false, error: 'Este archivo no pertenece a esta plataforma.' };
  if (typeof obj.schema !== 'number' || obj.schema > SCHEMA_VERSION) return { ok: false, error: 'La versión del archivo es más nueva que la de esta aplicación.' };
  const d = obj.data;
  if (!d || typeof d !== 'object') return { ok: false, error: 'No contiene datos de progreso.' };
  const objs = ['studied', 'favs', 'selfRate', 'qstats', 'flash'];
  for (const k of objs) if (d[k] !== undefined && (typeof d[k] !== 'object' || d[k] === null || Array.isArray(d[k]))) return { ok: false, error: `El campo «${k}» no es válido.` };
  if (d.attempts !== undefined && !Array.isArray(d.attempts)) return { ok: false, error: 'El historial de simulacros no es válido.' };
  for (const [id, q] of Object.entries(d.qstats || {})) {
    if (typeof q !== 'object' || !Number.isFinite(q.n) || !Number.isFinite(q.ok) || q.ok > q.n) return { ok: false, error: `Estadística de pregunta inválida (${id}).` };
  }
  return { ok: true, data: migrate(d) };
}
export function importData(text) {
  const r = validateImport(text);
  if (!r.ok) return r;
  mem = r.data;
  save();
  return { ok: true };
}
