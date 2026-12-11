/* Vovo GaTu — Service Worker
   Network-first para a página e o feed do Blogger (conteúdo sempre atual,
   com a cópia guardada como reserva sem internet). Cache-first para os
   arquivos do próprio app. Este arquivo fica na raiz, ao lado do index.html. */
var CACHE_NAME = "vovo-gatu-v1";
var PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(
        PRECACHE_URLS.map(function (url) {
          return cache.add(url).catch(function () {
            /* keep install going even if one precache entry fails */
          });
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE_NAME) return caches.delete(key);
          return Promise.resolve();
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url;
  try { url = new URL(request.url); } catch (e) { return; }

  var isPage = request.mode === "navigate" || request.destination === "document";
  var isFeed = url.href.indexOf("/feeds/") !== -1 || url.hostname.indexOf("vovogatu.com.br") !== -1;
  var isSameOrigin = url.origin === self.location.origin;

  if (isPage || isFeed) {
    // Network-first for page and feed requests: fresh content, cache fallback offline.
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && (response.status === 200 || response.type === "opaque")) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      }).catch(function () {
        return caches.match(request).then(function (cached) {
          if (cached) return cached;
          return caches.match("./");
        });
      })
    );
    return;
  }

  if (isSameOrigin) {
    // Cache-first for same-origin assets.
    event.respondWith(
      caches.match(request).then(function (cached) {
        if (cached) return cached;
        return fetch(request).then(function (response) {
          if (response && response.status === 200) {
            var copy = response.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(request, copy);
            });
          }
          return response;
        });
      })
    );
  }
});
