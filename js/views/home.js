import { h, clear, fmtDate, pct, rich } from '../util.js';
import { state, update } from '../storage.js';
import { D, BLOCKS, PAPERS } from '../data.js';
import { ring, bar, chip, openDialog } from '../ui.js';
import { paperProgress, mastery, readProgress, weakestBlocks, dueCards, failedQuestions, nextLesson, buildRoute, blockStrength } from '../progress.js';
import { mcqWidget } from '../ui.js';
import { applyResult } from '../grading.js';
import { shuffle } from '../util.js';

function paperCard(pid) {
  const P = PAPERS[pid], pp = paperProgress(pid);
  const ids = BLOCKS.filter(b => b.paper === pid);
  return h('section', { class: 'card paper-card ' + pid.toLowerCase(), 'aria-labelledby': 'pc-' + pid },
    h('div', { class: 'row between' }, h('div', null, h('h2', { id: 'pc-' + pid }, `${P.name} · ${P.points} puntos`), h('p', { class: 'muted small' }, `${P.minutes} min + ${P.read} de lectura · ${P.desc}`)), ring(pp.mastery, 'Dominio')),
    h('div', { class: 'grid g3', style: 'margin:.6rem 0' },
      h('div', null, h('div', { class: 'small muted' }, 'Lectura'), bar(pp.read), h('b', null, Math.round(pp.read) + '%')),
      h('div', null, h('div', { class: 'small muted' }, 'Dominio demostrado'), bar(pp.mastery, 100, 'good'), h('b', null, Math.round(pp.mastery) + '%')),
      h('div', null, h('div', { class: 'small muted' }, 'Autoevaluación'), bar(pp.self, 100, 'warn'), h('b', null, pp.selfN ? Math.round(pp.self) + '%' : '—'))),
    h('ul', { class: 'pills', style: 'list-style:none;padding:0' }, ids.map(b => h('li', null, h('a', { class: 'chip', href: '#/teoria/' + b.id }, b.icon + ' ' + b.short)))),
    h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/teoria?paper=' + pid }, 'Estudiar'), h('a', { class: 'btn', href: '#/resolver/' + pid.toLowerCase() }, 'Cómo resolver'), h('a', { class: 'btn', href: '#/simulacros?paper=' + pid }, 'Simulacro')));
}

function diagnostic(main) {
  const pool = shuffle(BLOCKS.flatMap(b => shuffle(D.mcq.filter(q => q.block === b.id && q.level <= 2)).slice(0, 1))).concat(shuffle(D.mcq.filter(q => q.level === 3)).slice(0, 3)).slice(0, 14);
  let i = 0; const byBlock = {};
  const body = h('div', { class: 'stack' });
  const dlg = openDialog(body, { title: 'Diagnóstico (10–15 min)' });
  function step() {
    clear(body);
    if (i >= pool.length) {
      update(s => { s.diagnostic = { ts: Date.now(), byBlock }; });
      body.append(h('h2', null, 'Resultado del diagnóstico'), h('p', { class: 'muted small' }, 'Es una foto orientativa de hoy, no una medición oficial.'),
        ...Object.entries(byBlock).map(([id, v]) => h('div', null, h('div', { class: 'row between' }, h('span', null, id), h('b', null, `${v.ok}/${v.n}`)), bar(v.ok, v.n, v.ok === v.n ? 'good' : v.ok === 0 ? 'bad' : 'warn'))),
        h('button', { class: 'btn primary', onclick: () => { dlg.close(); location.hash = '#/'; location.reload(); } }, 'Ver mi ruta'));
      return;
    }
    const q = pool[i];
    body.append(h('p', { class: 'muted small' }, `Pregunta ${i + 1} de ${pool.length}`), bar(i, pool.length),
      mcqWidget(q, { index: '', onDone: (ok) => { update(s => { applyResult(s.qstats, q.id, ok); }); (byBlock[q.block] ||= { ok: 0, n: 0 }); byBlock[q.block].n++; if (ok) byBlock[q.block].ok++; setTimeout(() => body.append(h('button', { class: 'btn primary', onclick: () => { i++; step(); } }, i + 1 >= pool.length ? 'Ver resultado' : 'Siguiente')), 0); } }));
  }
  step();
}

export async function render(main) {
  const s = state();
  const next = nextLesson();
  const due = dueCards().length, failed = failedQuestions().length;
  const attempts = s.attempts.filter(a => a.status === 'submitted').slice(-4).reverse();
  const weak = weakestBlocks().slice(0, 3);
  const strong = weakestBlocks().slice(-3).reverse();
  const hasData = s.diagnostic || Object.keys(s.qstats).length > 0;

  main.append(
    h('section', { class: 'hero' },
      h('h1', null, 'Aprende a resolver las Pruebas 1 y 3 de Gestión Empresarial IB'),
      h('p', null, 'Teoría desde cero, verbos de instrucción, vídeos con voz en off, ejercicios corregidos y simulacros cronometrados. Todo funciona sin conexión y sin cuentas. Plataforma no oficial.'),
      h('div', { class: 'row' },
        next ? h('a', { class: 'btn primary', href: `#/teoria/${next.topic}/${next.lesson.id}` }, '▶ Continuar: ' + next.lesson.title) : h('a', { class: 'btn primary', href: '#/practica' }, '▶ Practicar'),
        h('button', { class: 'btn', onclick: () => diagnostic(main) }, 'Diagnóstico de 10–15 min'),
        h('a', { class: 'btn', href: '#/videos' }, '🎬 Ver vídeos'))),
    h('div', { class: 'grid g2' }, paperCard('P1'), paperCard('P3')),
    h('div', { class: 'grid g3', style: 'margin-top:1rem' },
      h('section', { class: 'card' }, h('h2', null, 'Repaso pendiente'),
        h('p', null, h('b', { class: 'kpi' }, due), ' tarjetas por repasar'), h('p', null, h('b', { class: 'kpi' }, failed), ' preguntas falladas'),
        h('div', { class: 'row' }, h('a', { class: 'btn sm primary', href: '#/repaso/tarjetas' }, 'Tarjetas'), h('a', { class: 'btn sm', href: '#/practica?status=fallada' }, 'Reintentar fallos'))),
      h('section', { class: 'card' }, h('h2', null, 'Últimos resultados'),
        attempts.length ? h('ul', { style: 'padding-left:1.1em' }, attempts.map(a => h('li', null, `${a.kind === 'p1' ? 'Prueba 1' : 'Prueba 3'} · ${a.title || a.caseId}: `, h('b', null, a.total != null ? `${a.total.got}/${a.total.max}` : '—'), a.total && a.total.pending ? h('span', { class: 'muted small' }, ` (pendiente ${a.total.pending})`) : null, h('br'), h('span', { class: 'small muted' }, fmtDate(a.submittedAt)))))
          : h('p', { class: 'muted' }, 'Aún no has entregado ningún simulacro.'),
        h('a', { class: 'btn sm', href: '#/simulacros' }, 'Ir a simulacros')),
      h('section', { class: 'card' }, h('h2', null, 'Fortalezas y debilidades'),
        hasData ? h('div', null, h('p', { class: 'small muted' }, 'Combina lectura, preguntas y autoevaluación (orientativo).'),
          h('p', null, h('b', null, 'Reforzar: '), weak.map(x => h('a', { class: 'chip', href: '#/teoria/' + x.b.id }, x.b.short))),
          h('p', null, h('b', null, 'Fuertes: '), strong.map(x => h('a', { class: 'chip ok', href: '#/teoria/' + x.b.id }, x.b.short))))
          : h('p', { class: 'muted' }, 'Haz el diagnóstico o resuelve algunas preguntas para ver tus fortalezas y debilidades.'))),
    h('section', { class: 'card', 'aria-labelledby': 'rutas' },
      h('h2', { id: 'rutas' }, 'Mi ruta de estudio'),
      h('p', { class: 'muted' }, 'Elige cuánto tiempo tienes. La ruta se adapta a tus bloques más débiles.'),
      (() => {
        const wrap = h('div'); const out = h('div'); let sel = 30;
        const tabsEl = h('div', { class: 'pills' });
        const draw = () => {
          clear(out);
          const steps = buildRoute(sel);
          out.append(h('ol', { class: 'route' }, steps.map(st => h('li', null, h('div', null, h('a', { href: st.href }, st.label), h('div', { class: 'small muted' }, '≈ ' + st.min + ' min'))))));
          out.append(h('p', { class: 'small muted' }, `Total aproximado: ${steps.reduce((a, b) => a + b.min, 0)} min.`));
        };
        [[30, '30 min'], [60, '1 hora'], [180, '3 horas'], [1440, 'Varios días']].forEach(([m, l]) => {
          const b = h('button', { class: 'chip' + (m === sel ? ' sel' : ''), 'aria-pressed': String(m === sel), onclick: () => { sel = m; [...tabsEl.children].forEach(c => { c.classList.remove('sel'); c.setAttribute('aria-pressed', 'false'); }); b.classList.add('sel'); b.setAttribute('aria-pressed', 'true'); draw(); } }, l);
          tabsEl.append(b);
        });
        wrap.append(tabsEl, out); draw(); return wrap;
      })()),
    h('section', { class: 'card' }, h('h2', null, 'Qué significa cada progreso'),
      h('ul', null, h('li', null, rich('**Lectura:** lecciones que marcaste como estudiadas. No prueba que las domines.')),
        h('li', null, rich('**Dominio demostrado:** preguntas objetivas que has acertado en dos intentos seguidos.')),
        h('li', null, rich('**Autoevaluación:** cuánto crees dominar cada bloque (la marcas tú).'))),
      h('p', { class: 'small muted' }, 'Los resultados de respuestas abiertas son siempre autoevaluaciones tuyas. La plataforma no sustituye a un corrector y no es oficial del IB.')),
    D.missing.length ? h('div', { class: 'callout warn' }, h('strong', null, 'Contenido pendiente de cargar'), 'Faltan archivos de datos: ' + D.missing.join(', ')) : null);
}
