// Lets the game start without internet, and still picks up new builds.
// Addresses in Build/ carry the build version, so a new build means new addresses:
// those are served from the cache. Everything else is fetched fresh when online.
const cacheName = "dragon-ice-cream";
const version = "?v=" + encodeURIComponent("20261220.172234");
const buildFiles = [
  "Build/WebGL.loader.js",
  "Build/WebGL.framework.js.unityweb",
  "Build/WebGL.data.unityweb",
  "Build/WebGL.wasm.unityweb"
].map(f => f + version);
const pageFiles = [
  "index.html",
  "manifest.webmanifest",
  "TemplateData/style.css",
  "TemplateData/icons/icon-180.png",
  "TemplateData/icons/icon-192.png",
  "TemplateData/icons/icon-512.png"
];

const inBuild = url => new URL(url).pathname.includes("/Build/");

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const missing = [];
    for (const f of buildFiles) if (!(await cache.match(f))) missing.push(f);
    await cache.addAll(missing.concat(pageFiles.map(f => new Request(f, { cache: "reload" }))));
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const current = buildFiles.map(f => new URL(f, self.registration.scope).href);
    for (const r of await cache.keys())
      if (inBuild(r.url) && !current.includes(r.url)) await cache.delete(r);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || !req.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (inBuild(req.url)) {
      const hit = await cache.match(req);
      if (hit) return hit;
    }
    try {
      const res = await fetch(req);
      if (res.status === 200) e.waitUntil(cache.put(req, res.clone()));
      return res;
    } catch (err) {
      const hit = (await cache.match(req, { ignoreSearch: true })) || (req.mode === "navigate" && (await cache.match("index.html")));
      if (hit) return hit;
      throw err;
    }
  })());
});
