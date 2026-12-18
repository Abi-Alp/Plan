/* Service worker: offline-first app shell. Bump CACHE on every release. */
const CACHE = 'planner-v14';
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './icons/maskable-512.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('planner-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    // Network first (so updates arrive) with a 4s cap, then the cached shell.
    e.respondWith((async () => {
      try {
        const res = await Promise.race([
          fetch(req),
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))
        ]);
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
        return res;
      } catch (err) {
        return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }

  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list =>
      list.length ? list[0].focus() : clients.openWindow('./')
    )
  );
});

// Real push (optional): the server sends an EMPTY push; we pull the texts from /due.
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let items = [];
    try {
      const c = await (await caches.open('cfg-push')).match('/cfg');
      if (c) {
        const { url, id } = await c.json();
        const r = await fetch(url + '/due?id=' + encodeURIComponent(id));
        if (r.ok) items = ((await r.json()).items) || [];
      }
    } catch (_) {}
    if (!items.length) items = [{ title: 'یادآوری برنامه‌ریز', body: 'یک رویداد نزدیک است.' }];
    const wins = await clients.matchAll({ type: 'window' });
    const silent = wins.some(w => w.visibilityState === 'visible');
    await Promise.all(items.slice(0, 5).map(i =>
      self.registration.showNotification(i.title, { body: i.body || '', dir: 'rtl', lang: 'fa', icon: 'icons/icon-192.png', tag: i.k || undefined, silent })));
    await new Promise(r => setTimeout(r, 2000));
    const open = await self.registration.getNotifications();
    open.forEach(n => n.close());
  })());
});
