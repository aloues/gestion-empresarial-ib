import { h, clear, rich, rp, mmss } from '../util.js';
import { state, update } from '../storage.js';
import { D, BLOCK, BLOCKS } from '../data.js';
import { chip, pageHead, table, toast, blockChips } from '../ui.js';
import { diagram } from '../diagrams.js';
import { setCleanup } from '../app.js';

let AUDIO = null;
async function audioMeta() {
  if (AUDIO) return AUDIO;
  try { const r = await fetch('data/video-audio.json'); AUDIO = await r.json(); } catch { AUDIO = { durations: {} }; }
  return AUDIO;
}

export function renderSlideVisual(v) {
  const box = h('div', { class: 'stack' });
  switch (v.type) {
    case 'bullets': box.append(h('ul', null, (v.items || []).map(i => h('li', null, rich(i))))); break;
    case 'steps': box.append(h('ol', { class: 'steps' }, (v.items || []).map(i => h('li', null, rich(i))))); break;
    case 'quote': box.append(h('blockquote', { style: 'font-size:clamp(1.1rem,3vw,1.8rem);font-weight:700;margin:0;border-left:5px solid #9bc2ff;padding-left:1rem' }, rich((v.items || [])[0] || ''))); break;
    case 'formula': box.append(h('div', { class: 'formula' }, rich(v.formula))); break;
    case 'table': box.append(table(v.head, v.rows || [])); break;
    case 'compare': box.append(h('div', { class: 'grid g2' }, h('div', { class: 'card tight', style: 'background:rgba(255,255,255,.95);color:#13233d' }, h('h2', { style: 'color:#13233d' }, rich(v.a?.title)), h('ul', null, (v.a?.items || []).map(i => h('li', null, rich(i))))), h('div', { class: 'card tight', style: 'background:rgba(255,255,255,.95);color:#13233d' }, h('h2', { style: 'color:#13233d' }, rich(v.b?.title)), h('ul', null, (v.b?.items || []).map(i => h('li', null, rich(i))))))); break;
    case 'diagram': box.append(diagram(v.diagram)); break;
    default: break;
  }
  return box;
}

function list(main, r) {
  const block = r.params.block || '';
  const watched = state().drafts['vid:watched'] ? JSON.parse(state().drafts['vid:watched']) : {};
  main.append(pageHead('Vídeos con voz en off', 'Lecciones cortas para entender rápido. Cada vídeo termina con «lo esencial en 3 ideas» y qué practicar.'),
    h('div', { class: 'pills' }, h('a', { class: 'chip' + (!block ? ' sel' : ''), href: '#/videos' }, 'Todos'), BLOCKS.filter(b => D.videos.some(v => (v.blocks || []).includes(b.id))).map(b => h('a', { class: 'chip' + (block === b.id ? ' sel' : ''), href: '#/videos?block=' + b.id }, b.short))),
    h('div', { class: 'grid auto', style: 'margin-top:1rem' }, D.videos.filter(v => !block || (v.blocks || []).includes(block)).map(v => h('a', { class: 'card', href: '#/videos/' + v.id, style: 'text-decoration:none;color:inherit' }, h('div', { class: 'row between' }, h('span', { style: 'font-size:1.8rem' }, '🎬'), watched[v.id] ? chip('visto', 'ok') : null), h('strong', null, v.title), h('p', { class: 'small muted' }, `${v.slides.length} diapositivas · ≈ ${v.minutes || 3} min`), h('div', { class: 'pills' }, blockChips((v.blocks || []).slice(0, 2)))))));
}

async function player(main, id) {
  const v = D.videoById[id];
  if (!v) { main.append(h('div', { class: 'card' }, 'Vídeo no encontrado. ', h('a', { href: '#/videos' }, 'Volver'))); return; }
  const meta = await audioMeta();
  let i = 0, playing = false, speed = 1, caps = true, usingTTS = false, tick = null;
  const audio = new Audio(); audio.preload = 'auto';
  const stage = h('div', { class: 'vid-stage' }), cap = h('div', { class: 'vid-cap', 'aria-live': 'off' }), prog = h('div', { class: 'vid-prog' }, h('span'));
  const label = h('span', { class: 'small' });
  const playBtn = h('button', { class: 'btn', 'aria-label': 'Reproducir o pausar', onclick: () => toggle() }, '▶ Reproducir');
  const prev = h('button', { class: 'btn', 'aria-label': 'Anterior', onclick: () => go(i - 1) }, '⏮'), next = h('button', { class: 'btn', 'aria-label': 'Siguiente', onclick: () => go(i + 1) }, '⏭');
  const spd = h('select', { 'aria-label': 'Velocidad', style: 'width:auto;min-height:40px', onchange: e => { speed = Number(e.target.value); audio.playbackRate = speed; } }, [0.75, 1, 1.25, 1.5, 2].map(x => h('option', { value: x, selected: x === 1 || null }, x + '×')));
  const capBtn = h('button', { class: 'btn', onclick: () => { caps = !caps; cap.style.display = caps ? '' : 'none'; capBtn.setAttribute('aria-pressed', String(caps)); } }, 'Subtítulos');
  capBtn.setAttribute('aria-pressed', 'true');
  const thumbs = h('div', { class: 'pills', style: 'margin-top:.6rem' }, v.slides.map((s, k) => h('button', { class: 'chip', onclick: () => go(k), 'aria-label': 'Ir a ' + s.title }, `${k + 1}. ${s.title}`)));
  function show() {
    const s = v.slides[i]; clear(stage);
    stage.append(h('h2', null, rich(s.title)), renderSlideVisual(s.visual));
    cap.textContent = s.captions || s.narration; label.textContent = `Diapositiva ${i + 1} de ${v.slides.length}`;
    [...thumbs.children].forEach((b, k) => b.classList.toggle('sel', k === i));
    prog.firstChild.style.width = ((i + (playing ? 0 : 0)) / v.slides.length) * 100 + '%';
  }
  function stopAll() { audio.pause(); try { speechSynthesis.cancel(); } catch { /* noop */ } clearTimeout(tick); }
  function playSlide() {
    stopAll(); const s = v.slides[i]; usingTTS = false;
    audio.src = `assets/audio/${s.id}.mp3`; audio.playbackRate = speed;
    audio.onended = () => advance();
    audio.ontimeupdate = () => { const d = audio.duration || meta.durations?.[s.id] || 1; prog.firstChild.style.width = ((i + audio.currentTime / d) / v.slides.length) * 100 + '%'; };
    audio.onerror = () => speak(s);
    audio.play().catch(() => speak(s));
    if (v.slides[i + 1]) fetch(`assets/audio/${v.slides[i + 1].id}.mp3`).catch(() => {});   // precarga en caché
  }
  function speak(s) {
    if (!('speechSynthesis' in window)) { toast('No se pudo reproducir el audio. Revisa tu conexión y vuelve a intentar.', 5000); playing = false; ui(); return; }
    usingTTS = true; const u = new SpeechSynthesisUtterance(s.narration); u.lang = 'es-ES'; u.rate = speed;
    const vs = speechSynthesis.getVoices().filter(x => /^es/i.test(x.lang)); if (vs[0]) u.voice = vs.find(x => /MX|419|US/.test(x.lang)) || vs[0];
    u.onend = () => advance(); speechSynthesis.speak(u);
  }
  function advance() { if (i < v.slides.length - 1) { i++; show(); playSlide(); } else { playing = false; ui(); markWatched(); prog.firstChild.style.width = '100%'; } }
  function markWatched() { update(s => { const w = s.drafts['vid:watched'] ? JSON.parse(s.drafts['vid:watched']) : {}; w[id] = Date.now(); s.drafts['vid:watched'] = JSON.stringify(w); }); }
  function ui() { playBtn.textContent = playing ? '⏸ Pausar' : '▶ Reproducir'; }
  function toggle() { if (playing) { playing = false; stopAll(); } else { playing = true; if (i >= v.slides.length - 1 && audio.ended) { i = 0; show(); } playSlide(); } ui(); }
  function go(k) { i = Math.max(0, Math.min(v.slides.length - 1, k)); show(); if (playing) playSlide(); else stopAll(); }
  setCleanup(stopAll);
  main.append(h('p', null, h('a', { href: '#/videos' }, '← Vídeos')), h('h1', null, v.title), h('div', { class: 'row' }, ...blockChips(v.blocks || [])),
    h('div', { class: 'vid', style: 'margin-top:.8rem' }, stage, cap, h('div', { class: 'vid-bar' }, prev, playBtn, next, prog, label, spd, capBtn)), thumbs,
    h('div', { class: 'row', style: 'margin-top:1rem' }, h('a', { class: 'btn', href: `assets/video/${id}.mp4`, download: `${id}.mp4` }, '⬇ Descargar MP4'), ...(v.blocks || []).slice(0, 2).map(b => h('a', { class: 'btn', href: '#/teoria/' + b }, 'Teoría ' + b)), h('a', { class: 'btn', href: '#/practica' + ((v.blocks || [])[0] ? '?block=' + v.blocks[0] : '') }, 'Practicar')),
    h('details', { class: 'card', style: 'margin-top:1rem' }, h('summary', null, 'Transcripción completa'), ...v.slides.map(s => h('p', null, h('b', null, s.title + '. '), s.narration))),
    h('p', { class: 'small muted' }, 'Voz sintética en español generada para esta plataforma. Si no hay conexión y el audio aún no se guardó, se usa la voz del dispositivo.'));
  show();
}

function shotMode(main, id, idx) {
  const v = D.videoById[id]; const s = v?.slides[idx];
  document.body.classList.add('shotmode');
  if (!s) { main.append(h('p', null, 'no-slide')); return; }
  main.append(h('div', { class: 'shot-frame', id: 'shot' }, h('div', { class: 'vid-stage' }, h('h2', null, rich(s.title)), renderSlideVisual(s.visual)), h('div', { class: 'vid-cap' }, s.captions || s.narration), h('div', { class: 'shot-foot' }, `${v.title} · ${idx + 1}/${v.slides.length}`)));
}

export async function render(main, r) {
  const id = r.parts[0];
  if (id && r.params.shot !== undefined) return shotMode(main, id, Number(r.params.shot) || 0);
  if (id) return player(main, id);
  return list(main, r);
}
