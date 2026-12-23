// Offline pre prototyp. Vlastný rozsah (proto3d/) a vlastný názov cache, s hrou sa nijako nemieša.
// Najprv sieť, potom cache: pri vývoji je vždy vidno novú verziu, v režime lietadlo sa berie uložená.
const CACHE = 'proto3d-v5';
const FILES = [
  './', './style.css', './src/main.js',
  '../data/port/day.json', '../data/port/game.json', '../data/port/layout.json', '../data/port/models.json', '../data/port/palette.json',
  '../src/three/bridge.js',
  '../src/three/buildings.js',
  '../src/three/builds.js',
  '../src/three/camera.js',
  '../src/three/cars.js',
  '../src/three/day.js',
  '../src/three/flag.js',
  '../src/three/flora.js',
  '../src/three/fx.js',
  '../src/three/geo.js',
  '../src/three/ground.js',
  '../src/three/homes.js',
  '../src/three/hero.js',
  '../src/three/input.js',
  '../src/three/material.js',
  '../src/three/nature.js',
  '../src/three/parking.js',
  '../src/three/path.js',
  '../src/three/perf.js',
  '../src/three/plane.js',
  '../src/three/play.js',
  '../src/three/precip.js',
  '../src/three/scenery.js',
  '../src/three/terrain.js',
  '../src/three/three.js',
  '../src/three/util.js',
  '../src/three/world.js',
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
