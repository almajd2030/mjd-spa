/* MJD SPA — service worker
   الغرض: الأيقونات والصور تتكاش عشان تفتح بسرعة وتشتغل أوفلاين.
   الصفحات والسكربتات والبيانات network-first: بتحاول الشبكة الأول دايمًا،
   والكاش مش بيتستخدم غير لما الشبكة تفشل — عشان الأسعار والمنتجات ما تبقاش قديمة.
   أي طلب لـSupabase (دومين تاني) مش بيتلمس خالص. */

var CACHE = 'mjd-spa-v1';

var SHELL = [
  'icons/icon-512.png',
  'icons/icon-512-maskable.png',
  'icons/icon-192.png',
  'icons/apple-touch-icon.png',
  'icons/icon-64.png',
  'icons/favicon-48.png',
  'icons/favicon-32.png',
  'icons/favicon-16.png',
  'manifest.json',
  'index.html'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () { /* ملف ناقص ما يوقفش التثبيت */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isStatic(url) {
  return /\/icons\//.test(url.pathname) || /\/images\//.test(url.pathname);
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (err) { return; }

  // دومين تاني (Supabase وغيره): سيبه للشبكة زي ما هو
  if (url.origin !== self.location.origin) return;

  if (isStatic(url)) {
    // صور وأيقونات: الكاش الأول
    e.respondWith(
      caches.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        }).catch(function () { return hit || Response.error(); });
      })
    );
    return;
  }

  // صفحات وسكربتات وستايل وJSON: الشبكة الأول، والكاش للطوارئ فقط
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        return hit || caches.match('index.html');
      });
    })
  );
});
