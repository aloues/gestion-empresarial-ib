/* Service worker: caché versionada. La lista PRECACHE y VERSION se regeneran con _work/build_sw.py */
const VERSION = 'geib-b12a3cceaf';
const PRECACHE = ["./", "index.html", "assets/icons/apple-touch-icon.png", "assets/icons/icon-192.png", "assets/icons/icon-512.png", "assets/icons/icon-maskable-192.png", "assets/icons/icon-maskable-512.png", "css/styles.css", "data/cases-paper1-a.json", "data/cases-paper1-b.json", "data/cases-paper3-a.json", "data/cases-paper3-b.json", "data/command-terms.json", "data/glossary.json", "data/mcq-p1.json", "data/mcq-p3.json", "data/minicases-p1.json", "data/minicases-p3.json", "data/term-exercises.json", "data/tool-exercises.json", "data/topics-1.json", "data/topics-2.json", "data/topics-3.json", "data/video-audio.json", "data/videos.json", "js/app.js", "js/data.js", "js/diagrams.js", "js/generators.js", "js/grading.js", "js/openq.js", "js/progress.js", "js/srs.js", "js/storage.js", "js/timer.js", "js/ui.js", "js/util.js", "js/views/exams.js", "js/views/glossary.js", "js/views/home.js", "js/views/practice.js", "js/views/review.js", "js/views/solve.js", "js/views/theory.js", "js/views/tools.js", "js/views/videos.js", "manifest.webmanifest"];
const AUDIO_RE = /\/assets\/audio\/.+\.mp3$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(PRECACHE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('geib-') && k !== VERSION && k !== VERSION + '-audio').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function rangeResponse(req, res) {
  const range = req.headers.get('range');
  if (!range || !res) return res;
  const buf = await res.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  const start = m && m[1] ? parseInt(m[1], 10) : 0;
  const end = m && m[2] ? Math.min(parseInt(m[2], 10), buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers: { 'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/assets/video/')) return;   // MP4 grandes: directos por red (soporta Range nativo)
  if (AUDIO_RE.test(url.pathname)) {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION + '-audio');
      const key = new Request(url.origin + url.pathname);
      let res = await cache.match(key);
      if (!res) {
        try { const net = await fetch(key); if (net.ok) { await cache.put(key, net.clone()); res = net; } else res = net; } catch { return new Response('', { status: 504 }); }
      }
      return req.headers.get('range') ? rangeResponse(req, res.clone()) : res;
    })());
    return;
  }
  // Estrategia: stale-while-revalidate para el resto (la web se actualiza en la siguiente carga)
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    const net = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (cached) { e.waitUntil(net); return cached; }
    const res = await net;
    if (res) return res;
    if (req.mode === 'navigate') { const idx = await cache.match('index.html') || await cache.match('./'); if (idx) return idx; }
    return new Response('Sin conexión y recurso no guardado.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  })());
});
