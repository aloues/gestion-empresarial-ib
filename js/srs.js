// Repetición espaciada local sencilla (estrategia de estudio, NO medición oficial de dominio)
const DAY = 86400000;
export const RATINGS = [
  { id: 0, label: 'No lo sé', cls: 'again' },
  { id: 1, label: 'Difícil', cls: 'hard' },
  { id: 2, label: 'Bien', cls: 'good' },
  { id: 3, label: 'Fácil', cls: 'easy' },
];
export function schedule(card, rating, now = Date.now()) {
  const c = card ? { ...card } : { interval: 0, ease: 2.3, reps: 0, lapses: 0 };
  if (rating === 0) {
    c.lapses = (c.lapses || 0) + 1; c.reps = 0; c.interval = 0; c.ease = Math.max(1.3, (c.ease || 2.3) - 0.2);
    c.due = now + 10 * 60000;
  } else {
    c.reps = (c.reps || 0) + 1;
    if (c.reps === 1) c.interval = rating === 1 ? 1 : rating === 2 ? 1 : 3;
    else if (c.reps === 2) c.interval = rating === 1 ? 2 : rating === 2 ? 3 : 6;
    else {
      const mult = rating === 1 ? 1.2 : rating === 2 ? (c.ease || 2.3) : (c.ease || 2.3) * 1.3;
      c.interval = Math.max(1, Math.round((c.interval || 1) * mult));
    }
    if (rating === 1) c.ease = Math.max(1.3, (c.ease || 2.3) - 0.15);
    if (rating === 3) c.ease = Math.min(3, (c.ease || 2.3) + 0.1);
    c.interval = Math.min(c.interval, 120);
    c.due = now + c.interval * DAY;
  }
  c.ts = now; c.last = rating;
  return c;
}
export function isDue(card, now = Date.now()) { return !card || !card.due || card.due <= now; }
export function nextLabel(card, rating, now = Date.now()) {
  const c = schedule(card, rating, now);
  if (c.interval === 0) return '10 min';
  return c.interval === 1 ? '1 día' : c.interval + ' días';
}
