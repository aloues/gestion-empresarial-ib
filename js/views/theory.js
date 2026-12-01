import { h, clear, norm, rich, rp } from '../util.js';
import { state, update } from '../storage.js';
import { D, BLOCKS, BLOCK } from '../data.js';
import { renderContent, chip, mcqWidget, pageHead, bar, toast, blockChips } from '../ui.js';
import { readProgress, mastery, selfRate } from '../progress.js';
import { applyResult } from '../grading.js';

function topicCard(b) {
  const r = readProgress(b.id), m = mastery(b.id);
  const t = D.topicById[b.id];
  return h('a', { class: 'card', href: '#/teoria/' + b.id, style: 'text-decoration:none;color:inherit;display:block' },
    h('div', { class: 'row between' }, h('span', { style: 'font-size:1.6rem' }, b.icon), chip(b.id, b.paper.toLowerCase())),
    h('h2', null, b.title), h('p', { class: 'muted small' }, t ? t.thirty : 'Contenido en preparación'),
    h('div', { class: 'small muted' }, `Lectura ${r.done}/${r.total}`), bar(r.pct),
    h('div', { class: 'small muted', style: 'margin-top:.4rem' }, `Preguntas dominadas ${m.dominated}/${m.total}`), bar(m.pct, 100, 'good'));
}

function index(main, params) {
  const paper = params.paper;
  const q = h('input', { type: 'search', placeholder: 'Buscar en la teoría (p. ej. Herzberg, flujo neto…)', 'aria-label': 'Buscar en la teoría' });
  const res = h('div', { class: 'stack' });
  const grid = h('div');
  const showNS = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: state().showNS, onchange: e => { update(s => { s.showNS = e.target.checked; }); } }), 'Mostrar lecciones de ampliación NS (Porter, McClelland, Deci y Ryan…)');
  const favs = Object.keys(state().favs).filter(id => D.lessonById[id]);
  function search() {
    clear(res); const t = norm(q.value); if (t.length < 2) return;
    const hits = D.lessons.filter(l => norm(l.title + ' ' + JSON.stringify(l.content)).includes(t));
    res.append(h('h2', null, `${hits.length} resultado(s)`), ...hits.slice(0, 30).map(l => h('a', { class: 'card tight', style: 'display:block;text-decoration:none;color:inherit', href: `#/teoria/${l.topic}/${l.id}` }, h('strong', null, l.title), ' ', chip(l.topic), l.level === 'ns' ? chip('NS', 'ns') : null)));
  }
  q.addEventListener('input', search);
  main.append(pageHead('Teoría por bloques', 'Once bloques: seis de la Prueba 1 y cinco de la Prueba 3. Cada lección va de lo simple al nivel examen.'),
    h('div', { class: 'row' }, h('div', { style: 'flex:1 1 280px' }, q), showNS),
    res,
    favs.length ? h('section', { class: 'card' }, h('h2', null, '⭐ Favoritos'), h('div', { class: 'pills' }, favs.map(id => h('a', { class: 'chip', href: `#/teoria/${D.lessonById[id].topic}/${id}` }, D.lessonById[id].title)))) : null,
    ...['P1', 'P3'].filter(p => !paper || paper === p).map(p => h('section', { style: 'margin-top:1.2rem' }, h('h2', null, p === 'P1' ? 'Prueba 1 · estudio de caso' : 'Prueba 3 · iniciativa social (NS)'),
      h('div', { class: 'grid auto' }, BLOCKS.filter(b => b.paper === p).map(topicCard)))), grid);
}

function topicPage(main, id) {
  const t = D.topicById[id], b = BLOCK[id];
  if (!t) { main.append(h('div', { class: 'card' }, 'Este bloque aún no está disponible.', h('a', { href: '#/teoria' }, ' Volver'))); return; }
  const st = state();
  const lessons = t.lessons.filter(l => st.showNS || l.level !== 'ns');
  const rate = selfRate(id);
  main.append(pageHead(`${b.icon} ${t.title}`, null, h('span', null, h('a', { href: '#/teoria' }, 'Teoría'), ' › ', id)),
    h('div', { class: 'card' }, h('h2', null, 'En 30 segundos'), rp(t.thirty), t.school ? h('div', { class: 'callout warn' }, h('strong', null, 'Modo escolar'), rich(t.school)) : null,
      h('p', { class: 'small muted' }, 'Fuentes: ' + (t.refs || []).join(' · '))),
    h('div', { class: 'card' }, h('h2', null, 'Lecciones'),
      h('ol', { class: 'route' }, lessons.map(l => h('li', null, h('div', { style: 'flex:1' }, h('a', { href: `#/teoria/${id}/${l.id}` }, l.title), ' ', l.level === 'ns' ? chip('NS', 'ns') : null, ' ', st.studied[l.id] ? chip('✓ estudiada', 'ok') : null, h('div', { class: 'small muted' }, `≈ ${l.minutes || 6} min`)))))),
    h('div', { class: 'card' }, h('h2', null, 'Mi autoevaluación del bloque'), h('p', { class: 'small muted' }, '¿Cuánto crees dominar este bloque? (1 = nada, 5 = muy bien). Es solo tuya.'),
      h('div', { class: 'pills' }, [1, 2, 3, 4, 5].map(n => h('button', { class: 'chip' + (rate === n ? ' sel' : ''), 'aria-pressed': String(rate === n), onclick: () => { update(s => { s.selfRate[id] = n; }); toast('Autoevaluación guardada'); render(main, { parts: [id], params: {} }, true); } }, String(n))))),
    h('div', { class: 'card' }, h('h2', null, 'Esencial para recordar'), h('ul', null, (t.memo || []).map(m => h('li', null, rich(m)))), h('p', { class: 'small muted' }, 'Entiende el porqué: memoriza ideas, no párrafos idénticos para todos los casos.')),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('h2', null, 'Errores típicos'), h('ul', null, (t.mistakes || []).map(m => h('li', null, rich(m))))),
      h('div', { class: 'card' }, h('h2', null, 'Conexiones'), h('ul', null, (t.links || []).map(l => h('li', null, h('a', { href: '#/teoria/' + l.to }, l.to + ' · ' + (BLOCK[l.to]?.short || '')), ': ', rich(l.why)))))),
    typicalCard(t.typical, 'Respuesta típica: insuficiente frente a mejorada'), t.typical2 ? typicalCard(t.typical2, 'Otro ejemplo de mejora') : null,
    t.formulas?.length ? h('div', { class: 'card' }, h('h2', null, 'Fórmulas'), h('div', { class: 'tw' }, h('table', null, h('thead', null, h('tr', null, ['Nombre', 'Fórmula', 'Nota'].map(c => h('th', null, c)))), h('tbody', null, t.formulas.map(f => h('tr', null, h('td', null, rich(f.name)), h('td', null, h('b', null, rich(f.f))), h('td', null, rich(f.note || '')))))))) : null,
    h('div', { class: 'card' }, h('h2', null, 'Practica este bloque'), h('div', { class: 'row' },
      h('a', { class: 'btn primary', href: `#/practica?block=${id}` }, '15 preguntas de repaso'), h('a', { class: 'btn', href: `#/repaso/tarjetas?block=${id}` }, 'Tarjetas'),
      h('a', { class: 'btn', href: '#/herramientas?block=' + id }, 'Herramientas'), h('a', { class: 'btn', href: '#/videos?block=' + id }, 'Vídeos'))));
}
function typicalCard(ty, title) {
  if (!ty) return null;
  return h('div', { class: 'card' }, h('h2', null, title), h('p', { class: 'small' }, rich('**Pregunta:** ' + ty.question)),
    h('div', { class: 'pc' }, h('div', { class: 'con' }, h('h3', null, 'Insuficiente'), rp(ty.weak)), h('div', { class: 'pro' }, h('h3', null, 'Mejorada'), rp(ty.strong))),
    h('div', { class: 'callout tip' }, h('strong', null, 'Qué cambió y cómo gana puntos'), h('ul', null, (ty.why || []).map(w => h('li', null, rich(w))))));
}

function lessonPage(main, id, lid) {
  const t = D.topicById[id]; const l = D.lessonById[lid];
  if (!t || !l) { main.append(h('div', { class: 'card' }, 'Lección no encontrada.', h('a', { href: '#/teoria' }, ' Volver'))); return; }
  const idx = t.lessons.findIndex(x => x.id === lid);
  const prev = t.lessons[idx - 1], nxt = t.lessons[idx + 1];
  const done = !!state().studied[lid], fav = !!state().favs[lid];
  const btnStudied = h('button', { class: 'btn ' + (done ? '' : 'primary'), 'aria-pressed': String(done), onclick: () => { update(s => { if (s.studied[lid]) delete s.studied[lid]; else s.studied[lid] = Date.now(); }); render(main, { parts: [id, lid], params: { keep: 1 } }, true); } }, done ? '✓ Estudiada (quitar)' : 'Marcar como estudiada');
  const btnFav = h('button', { class: 'btn', 'aria-pressed': String(fav), onclick: () => { update(s => { if (s.favs[lid]) delete s.favs[lid]; else s.favs[lid] = true; }); render(main, { parts: [id, lid], params: { keep: 1 } }, true); } }, fav ? '⭐ Favorita' : '☆ Guardar');
  main.append(pageHead(l.title, null, h('span', null, h('a', { href: '#/teoria' }, 'Teoría'), ' › ', h('a', { href: '#/teoria/' + id }, id), ' › Lección ' + (idx + 1))),
    h('div', { class: 'row' }, l.level === 'ns' ? chip('Ampliación NS', 'ns') : chip('Contenido común'), chip(`≈ ${l.minutes || 6} min`)),
    h('article', { class: 'card' }, ...renderContent(l.content),
      l.limits ? h('div', { class: 'callout warn' }, h('strong', null, 'Límites y cuándo no sirve'), rp(l.limits)) : null),
    l.check?.length ? h('section', { class: 'card' }, h('h2', null, 'Comprueba lo aprendido'), ...l.check.map((c, i) => h('div', { style: 'margin-bottom:1rem' }, mcqWidget({ stem: c.q, options: c.options, answer: c.answer, explain: c.options.map((_, k) => k === c.answer ? c.why : ''), block: id }, { showRefs: false, index: (i + 1) + '.' })))) : null,
    h('div', { class: 'row' }, btnStudied, btnFav),
    h('div', { class: 'row between', style: 'margin-top:1rem' }, prev ? h('a', { class: 'btn', href: `#/teoria/${id}/${prev.id}` }, '← ' + prev.title) : h('span'), nxt ? h('a', { class: 'btn primary', href: `#/teoria/${id}/${nxt.id}` }, nxt.title + ' →') : h('a', { class: 'btn primary', href: '#/teoria/' + id }, 'Ver resumen del bloque →')));
}

export async function render(main, r, rerender = false) {
  if (rerender) clear(main);
  const [id, lid] = r.parts;
  if (!id) return index(main, r.params);
  if (!lid) return topicPage(main, id);
  return lessonPage(main, id, lid);
}
