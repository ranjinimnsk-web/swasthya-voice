// Network first, cached copy when offline.
const FILES = ['./', 'index.html', 'style.css', 'lang.js', 'app.js', 'voice.js', 'extra.js', 'recordings.js', 'basic.js'];
self.addEventListener('install', e => e.waitUntil(caches.open('sv5').then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.url.includes('/api/')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && new URL(e.request.url).origin === location.origin) { const copy = r.clone(); caches.open('sv5').then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
