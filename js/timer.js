// Temporizador basado en marcas de tiempo absolutas: sobrevive a recargas y no se reinicia.
// phases: [{id, label, ms}] ; timer = {startedAt, pausedAt, pausedTotal, phases, mode}
export function createTimer(phases, mode = 'exam', now = Date.now()) {
  return { startedAt: now, pausedAt: null, pausedTotal: 0, phases, mode, total: phases.reduce((a, p) => a + p.ms, 0) };
}
export function elapsed(t, now = Date.now()) {
  const end = t.pausedAt ?? now;
  return Math.max(0, end - t.startedAt - t.pausedTotal);
}
export function remaining(t, now = Date.now()) { return Math.max(0, t.total - elapsed(t, now)); }
export function currentPhase(t, now = Date.now()) {
  const e = elapsed(t, now);
  let acc = 0;
  for (let i = 0; i < t.phases.length; i++) {
    const p = t.phases[i];
    if (e < acc + p.ms) return { index: i, phase: p, phaseElapsed: e - acc, phaseRemaining: acc + p.ms - e, done: false };
    acc += p.ms;
  }
  const last = t.phases[t.phases.length - 1];
  return { index: t.phases.length - 1, phase: last, phaseElapsed: last.ms, phaseRemaining: 0, done: true };
}
export function pause(t, now = Date.now()) {
  if (t.mode === 'exam') return false;         // en examen NO se puede pausar
  if (t.pausedAt === null) t.pausedAt = now;
  return true;
}
export function resume(t, now = Date.now()) {
  if (t.pausedAt !== null) { t.pausedTotal += now - t.pausedAt; t.pausedAt = null; }
}
export function isExpired(t, now = Date.now()) { return remaining(t, now) <= 0; }
// Salta la lectura (solo en práctica libre)
export function skipPhase(t, now = Date.now()) {
  if (t.mode === 'exam') return false;
  const cp = currentPhase(t, now);
  if (cp.done) return false;
  t.startedAt -= cp.phaseRemaining;   // adelanta el reloj hasta el final de la fase
  return true;
}
export function buildPhasesP1(cfg) {
  const m = x => Math.max(0, Math.round(x)) * 60000;
  return [
    { id: 'read', label: 'Lectura previa', ms: m(cfg.read ?? 5), reading: true },
    { id: 'write', label: 'Escritura', ms: m((cfg.a ?? 40) + (cfg.b ?? 40) + (cfg.review ?? 10)) },
  ];
}
export function buildPhasesP3(cfg) {
  const m = x => Math.max(0, Math.round(x)) * 60000;
  return [
    { id: 'read', label: 'Lectura previa', ms: m(cfg.read ?? 5), reading: true },
    { id: 'write', label: 'Escritura', ms: m((cfg.q1 ?? 5) + (cfg.q2 ?? 15) + (cfg.q3 ?? 45) + (cfg.review ?? 10)) },
  ];
}
export const sumP1 = c => (c.a || 0) + (c.b || 0) + (c.review || 0);
export const sumP3 = c => (c.q1 || 0) + (c.q2 || 0) + (c.q3 || 0) + (c.review || 0);
