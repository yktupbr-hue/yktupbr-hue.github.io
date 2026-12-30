// שומר את קבצי המערכת בטלפון, כדי שהיא תיפתח מהר גם עם קליטה חלשה.
// הנתונים עצמם תמיד מגיעים מהענן.
const CACHE = 'tal-drums-v17';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'blueprint.js', 'config.js', 'custom.js', 'drums.js', 'curriculum.js', 'matnas.js', 'supabase.min.js', 'icon.svg', 'manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// רק קבצי האפליקציה עצמה. האתרים האחרים שבאותה כתובת (והסרטונים שלהם) לא עוברים כאן
const BASE = new URL('./', self.location).pathname;
const FILES = new Set(SHELL.map(f => new URL(f, self.location).pathname));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !FILES.has(url.pathname)) return;
  const key = url.pathname === BASE ? './' : url.pathname; // בלי ?k=, כדי שגם הקישור האישי ייפתח מהזיכרון
  const net = fetch(e.request, { cache: 'no-cache' }).then(res => {
    if (!res.ok || res.type !== 'basic' || res.redirected) throw new Error('bad response');
    const copy = res.clone();
    e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy)));
    return res;
  });
  // קודם הרשת. אם היא נכשלת או לא עונה תוך 4 שניות, מהזיכרון
  const saved = () => caches.match(key).then(r => r || net);
  e.respondWith(Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]).catch(saved));
});
