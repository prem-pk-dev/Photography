// Only the shipped, anonymous offline notice is stored. No page or API response is cached.
const prefix = "golden-films-offline-";
const cacheName = prefix + "v1";
const fallback = "/pwa/offline/";
const brochureRoutes = new Set(["/", "/portfolio", "/services", "/about", "/showreel", "/contact"]);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.add(new Request(new URL(fallback, self.location.origin), {
      cache: "reload", credentials: "omit", redirect: "error",
    }));
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName)
      .map(name => caches.delete(name)));
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !brochureRoutes.has(url.pathname.replace(/\/$/, "") || "/")) return;
  // Do not intercept draft/media previews, or any URL that may acquire a new private mode.
  if ([...url.searchParams.keys()].some(key => key !== "lang" && key !== "category")) return;

  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(fallback)) ?? Response.error();
  }));
});
