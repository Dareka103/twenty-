// Works from app/ (scope: the app) and, if the site root has a sw.js that does importScripts('app/sw.js'), for the story too.
const ROOT = new URL(self.registration.scope.endsWith('/app/') ? '..' : '.', self.registration.scope).href;
const CACHE = 'twenty-v1';
const SHELL = ['app/', 'app/index.html', 'app/app.css', 'app/app.js', 'app/logic.js', 'app/manifest.webmanifest', 'app/icons/icon-192.png', 'app/icons/apple-touch-icon.png',
  './', 'story.css', 'story.js', 'index.html', 'content.enc', 'shared/theme.css', 'shared/data.js', 'shared/public.js', 'shared/unlock.js', 'audio/sound.js', 'audio/tick.mp3', 'audio/done.mp3', 'audio/tap.mp3'];
self.addEventListener('install', e => {
  self.skipWaiting();
  // one missing file must not stop the rest
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(new URL(u, ROOT), { cache: 'reload' })).catch(() => {})))));
});
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('twenty-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const keep = (req, res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); } return res; };
const timeout = ms => new Promise((_, no) => setTimeout(no, ms));
self.addEventListener('fetch', e => {
  const { request: r } = e, u = new URL(r.url);
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const mine = u.href.startsWith(ROOT), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!mine && !font) return;
  const saved = () => caches.match(r, { ignoreSearch: true });
  // sounds, icons and fonts hardly change: saved copy first
  if (font || /\.(mp3|m4a|png|jpe?g|woff2?)$/.test(u.pathname)) { e.respondWith(saved().then(hit => hit || fetch(r).then(res => keep(r, res)))); return; }
  // pages, code and content.enc: newest first, so fixes arrive; saved copy when offline or very slow
  const net = fetch(r, { cache: 'no-cache' }).then(res => keep(r, res));
  e.respondWith(Promise.race([net, timeout(4000)]).catch(async () => (await saved()) || (r.mode === 'navigate' && await caches.match(new URL('app/index.html', ROOT).href)) || net));
  net.catch(() => {});
});
