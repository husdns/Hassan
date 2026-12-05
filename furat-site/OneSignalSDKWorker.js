importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");

/* ===== العمل بدون إنترنت (يشترك مع عامل OneSignal في نفس الملف) ===== */
const VER = 'furat-v19';
/* عند تعديل css/app.css أو js/*.js: ارفع ?v= في index.html وهنا معاً */
const CORE = ['/', '/manifest.json', '/icon-192.png', '/icon-512.png', '/css/app.css?v=19', '/js/app.js?v=19', '/js/motion.js?v=19'];
const CSS = [
  'https://fonts.googleapis.com/css2?family=El+Messiri:wght@600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css'
];
const JS = [
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js',
  'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'
];
const HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com', 'www.gstatic.com', 'cdn.onesignal.com'];

async function grab(c, url) {
  try {
    let r;
    try { r = await fetch(url, { mode: 'cors' }); } catch (_) { r = await fetch(url, { mode: 'no-cors' }); }
    if (r && (r.ok || r.type === 'opaque')) await c.put(url, r.clone());
    return r;
  } catch (_) { return null; }
}
async function precacheCss(c, url) {
  const r = await grab(c, url);
  if (!r || r.type === 'opaque') return;
  try {
    const t = await r.text();
    const urls = [...t.matchAll(/url\(([^)]+)\)/g)]
      .map(m => m[1].replace(/['"]/g, '').trim())
      .filter(u => /\.woff2(\?|#|$)/.test(u))
      .map(u => new URL(u, url).href);
    await Promise.allSettled([...new Set(urls)].map(u => grab(c, u)));
  } catch (_) {}
}
async function precache() {
  const c = await caches.open(VER);
  await Promise.allSettled(CORE.map(u => grab(c, u)));
  await Promise.allSettled(JS.map(u => grab(c, u)));
  await Promise.allSettled(CSS.map(u => precacheCss(c, u)));
}

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(precache()); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('furat-') && k !== VER) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function navHandler(req) {
  const c = await caches.open(VER);
  try {
    const res = await Promise.race([
      fetch(req),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 5000))
    ]);
    if (res && res.ok) c.put('/', res.clone());
    return res;
  } catch (_) {
    return (await c.match('/', { ignoreSearch: true })) || (await c.match('/index.html')) || Response.error();
  }
}
async function swr(e) {
  const req = e.request, c = await caches.open(VER);
  const hit = await c.match(req, { ignoreVary: true });
  const net = fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
    return res;
  }).catch(() => null);
  e.waitUntil(net);
  return hit || (await net) || Response.error();
}
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    if (u.pathname === '/send-push' || u.pathname === '/upload' || u.pathname === '/delete-file' || u.pathname.startsWith('/f/') || u.pathname.startsWith('/.well-known') || u.pathname.startsWith('/wk/')) return;
    if (r.mode === 'navigate') { e.respondWith(navHandler(r)); return; }
    e.respondWith(swr(e));
    return;
  }
  if (HOSTS.includes(u.hostname)) e.respondWith(swr(e));
});
