// Pruebas unitarias del núcleo: node tests/test-core.mjs
import assert from 'node:assert/strict';
import { GENERATORS, makeExercise, calcCashFlow } from '../js/generators.js';
import { parseNumbers, checkNumber, applyResult, statusOf, bandOf, p1BandFromLevels, sumScore, P3_CRITERIA } from '../js/grading.js';
import * as T from '../js/timer.js';
import { schedule, isDue } from '../js/srs.js';
import { migrate, validateImport, SCHEMA_VERSION } from '../js/storage.js';

let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; } catch (e) { fail++; if (fail < 25) console.log('FALLA:', name, '\n  ', e.message); } };

t('parseNumbers acepta coma y punto', () => {
  assert.deepEqual(parseNumbers('12,5'), [12.5]);
  assert.deepEqual(parseNumbers('12.5'), [12.5]);
  assert.ok(parseNumbers('1.234,5').includes(1234.5));
  assert.ok(parseNumbers('1,234.5').includes(1234.5));
  assert.ok(parseNumbers('S/ 1 200').includes(1200));
  assert.deepEqual(parseNumbers('(500)'), [-500]);
  assert.deepEqual(parseNumbers('abc'), []);
  assert.deepEqual(parseNumbers('18,2 %'), [18.2]);
});
t('checkNumber tolerancia y signo', () => {
  assert.equal(checkNumber('18,2', 18.2, 0.1).ok, true);
  assert.equal(checkNumber('18.25', 18.2, 0.1).ok, true);
  assert.equal(checkNumber('19', 18.2, 0.1).ok, false);
  assert.equal(checkNumber('-500', 500, 0.5).reason, 'sign');
  assert.equal(checkNumber('', 5).ok, false);
  assert.equal(checkNumber('1.250', 1250, 0.5).ok, true);
});
t('bandas', () => {
  assert.equal(bandOf(0), '0'); assert.equal(bandOf(2), '1–2'); assert.equal(bandOf(5), '5–6'); assert.equal(bandOf(10), '9–10');
  assert.equal(p1BandFromLevels([5, 5, 4, 4]).band, '9–10');
});
t('criterios P3 suman 17', () => assert.equal(P3_CRITERIA.reduce((a, c) => a + c.max, 0), 17));
t('sumScore pendientes', () => {
  assert.deepEqual(sumScore({ A: 3, B: '', C: 4 }, { A: 4, B: 4, C: 6, D: 3 }), { got: 7, max: 17, pending: 7 });
});
t('stats y estado', () => {
  const st = {};
  assert.equal(statusOf(st.x), 'nueva');
  applyResult(st, 'x', false); assert.equal(statusOf(st.x), 'fallada');
  applyResult(st, 'x', true); assert.equal(statusOf(st.x), 'pendiente');
  applyResult(st, 'x', true); assert.equal(statusOf(st.x), 'dominada');
});
t('timer: examen no pausa; no se reinicia', () => {
  const ph = [{ id: 'read', ms: 5 * 60000 }, { id: 'write', ms: 90 * 60000 }];
  const ex = T.createTimer(ph, 'exam', 1000);
  assert.equal(T.pause(ex, 2000), false);
  assert.equal(T.remaining(ex, 1000 + 60000), 95 * 60000 - 60000);
  assert.equal(T.currentPhase(ex, 1000 + 6 * 60000).phase.id, 'write');
  assert.equal(T.isExpired(ex, 1000 + 96 * 60000), true);
  const pr = T.createTimer(ph, 'practice', 0);
  T.pause(pr, 1000); T.resume(pr, 31000);
  assert.equal(T.elapsed(pr, 61000), 31000);
  assert.equal(T.skipPhase(pr, 61000), true);
  assert.equal(T.currentPhase(pr, 61000).phase.id, 'write');
});
t('SRS', () => {
  const c1 = schedule(null, 2, 0); assert.ok(c1.due > 0 && c1.interval >= 1);
  const c2 = schedule(c1, 0, 5); assert.equal(c2.interval, 0); assert.ok(isDue(c2, 10 * 60000 + 6));
  const c3 = schedule(schedule(schedule(null, 3, 0), 3, 1), 3, 2); assert.ok(c3.interval > 3);
});
t('migración e importación', () => {
  const s = migrate({ v: 1, qstats: { a: { n: 2, ok: 1 } } });
  assert.equal(s.v, SCHEMA_VERSION); assert.ok(s.settings.timeP1);
  assert.equal(validateImport('no json').ok, false);
  assert.equal(validateImport(JSON.stringify({ app: 'otra' })).ok, false);
  assert.equal(validateImport(JSON.stringify({ app: 'gestion-empresarial-ib', schema: 99, data: {} })).ok, false);
  assert.equal(validateImport(JSON.stringify({ app: 'gestion-empresarial-ib', schema: 2, data: { qstats: { a: { n: 1, ok: 3 } } } })).ok, false);
  assert.equal(validateImport(JSON.stringify({ app: 'gestion-empresarial-ib', schema: 2, data: { qstats: { a: { n: 3, ok: 1 } } } })).ok, true);
});
t('flujo de caja', () => {
  const cf = calcCashFlow(1000, [{ values: [500, 300] }], [{ values: [700, 900] }], 2);
  assert.deepEqual(cf.net, [-200, -600]); assert.deepEqual(cf.close, [800, 200]); assert.equal(cf.firstDeficit, -1);
});

// Generadores: 300 semillas × 3 niveles × 4 tipos; su propia solución debe pasar el corrector
const finite = v => typeof v === 'number' && Number.isFinite(v);
let gens = 0;
for (const kind of Object.keys(GENERATORS)) {
  for (let level = 1; level <= 3; level++) {
    for (let seed = 1; seed <= 300; seed++) {
      t(`gen ${kind} L${level} #${seed}`, () => {
        const ex = makeExercise(kind, seed, level);
        gens++;
        assert.ok(ex.inputs.length >= 3, 'faltan entradas');
        for (const inp of ex.inputs) {
          assert.ok(finite(inp.answer), 'respuesta no finita ' + inp.id);
          assert.equal(checkNumber(String(inp.answer).replace('.', ','), inp.answer, inp.tol).ok, true, 'su solución no pasa: ' + inp.id);
          assert.equal(checkNumber(String(inp.answer), inp.answer, inp.tol).ok, true);
        }
        assert.ok(ex.mcq && ex.mcq.options.length === 4 && ex.mcq.answer >= 0 && ex.mcq.answer < 4);
        assert.equal(new Set(ex.mcq.options).size, 4, 'opciones duplicadas');
        assert.equal(ex.mcq.explain.length, 4);
        assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify(ex)), 'NaN/undefined en texto');
        const again = makeExercise(kind, seed, level);
        assert.deepEqual(again.inputs.map(i => i.answer), ex.inputs.map(i => i.answer), 'no determinista');
        if (kind === 'cashflow') { assert.ok(ex.extra.minBalance < 0, 'sin déficit'); assert.ok(ex.extra.firstDeficit.answer >= 0); }
        if (kind === 'share') assert.ok(ex.solution.share.every(x => x > 0 && x < 100));
        if (kind === 'scale') { const ac = ex.solution.ac; assert.ok(ac.every(x => x > 0)); assert.ok(ac[1] < ac[0], 'sin economías de escala'); }
      });
    }
  }
}
console.log(`Pruebas: ${pass} ok, ${fail} fallan (generadores comprobados: ${gens})`);
process.exit(fail ? 1 : 0);
