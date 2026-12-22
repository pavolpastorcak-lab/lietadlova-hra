// Offline pre prototyp. Vlastný rozsah (proto3d/) a vlastný názov cache, s hrou sa nijako nemieša.
// Najprv sieť, potom cache: pri vývoji je vždy vidno novú verziu, v režime lietadlo sa berie uložená.
const CACHE = 'proto3d-v1';
const FILES = [
  './', './style.css',
  './data/day.json',
  './data/layout.json',
  './data/palette.json',
  './data/planes.json',
  './src/bridge.js',
  './src/buildings.js',
  './src/builds.js',
  './src/camera.js',
  './src/cars.js',
  './src/day.js',
  './src/fx.js',
  './src/geo.js',
  './src/ground.js',
  './src/hero.js',
  './src/input.js',
  './src/main.js',
  './src/material.js',
  './src/nature.js',
  './src/parking.js',
  './src/path.js',
  './src/perf.js',
  './src/plane.js',
  './src/play.js',
  './src/scenery.js',
  './src/terrain.js',
  './src/three.js',
  './src/util.js',
  './src/world.js',
  '../vendor/three/three.module.min.js', '../vendor/three/three.core.min.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('proto3d-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(e.request, { ignoreSearch: true })
      || (e.request.mode === 'navigate' && await c.match('./'));
    return hit || Response.error();
  }));
});
