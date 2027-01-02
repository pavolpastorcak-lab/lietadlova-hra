// 3D glóbus (G1): obrysy a vzhľad v data/globe, poloha miest podľa `geo`, plochy značiek na ťuk. Bez prehliadača.
// Spustenie: node tests/globe.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import * as math from '../src/three/globe/math.js';
import { check, checkBorders } from '../src/systems/globe.js';
import * as THREE from '../src/three/three.js';

const file = (f) => new URL(`../data/${f}.json`, import.meta.url);
const json = (f) => JSON.parse(readFileSync(file(f), 'utf8'));
const cfg = json('globe/view'); const land = json('globe/land'); const cities = json('destinations');
const M = cfg.markers, polys = math.withIslands(math.decode(land), cfg.islands);
const zMax = math.maxZoom(cities, cfg.zoom, M);

// Dáta: malé, úplné; pokazený záznam musí spadnúť už pri kontrole (hra potom ostane pri plochej mape).
assert.ok(statSync(file('globe/land')).size <= 150 * 1024, 'land.json do 150 kB');
check(cfg, land);
assert.throws(() => check({ ...cfg, zoom: { ...cfg.zoom, max: 'veľa' } }, land), /zoom\.max/);
assert.throws(() => check(cfg, { scale: 100, polys: [] }), /land\.polys/);

// Pevniny: spoznateľné tvary, moria voľné, Kaspické more pri Baku nechýba.
for (const [name, lon, lat] of [['Taliansko', 12.5, 42.8], ['Škandinávia', 14, 62], ['Arábia', 46, 23], ['India', 78, 22],
  ['Afrika', 20, 5], ['Amerika', -100, 40], ['Austrália', 134, -25], ['Antarktída', 60, -80]]) {
  assert.ok(math.onLand(polys, lon, lat), `${name} je pevnina`);
}
for (const [name, lon, lat] of [['Kaspické more', 51, 42], ['Kaspické more juh', 51, 38.5], ['Stredozemné more', 18, 35],
  ['Čierne more', 34, 43], ['Atlantik', -30, 40], ['Perzský záliv', 52, 26.5], ['Tichý oceán', -150, 0]]) {
  assert.ok(!math.onLand(polys, lon, lat), `${name} je voda`);
}

// Každé mesto z dát leží na pevnine (pri pobreží do ~40 km), takže nový záznam v dátach stačí.
for (const d of cities) {
  const near = [0, 0.2, 0.4].some((r) => [0, 1, 2, 3, 4, 5, 6, 7]
    .some((i) => math.onLand(polys, d.geo.lon + r * Math.cos(i * Math.PI / 4), d.geo.lat + r * Math.sin(i * Math.PI / 4))));
  assert.ok(near, `${d.id} (${d.geo.lat}, ${d.geo.lon}) je na pevnine`);
}

// Hranice štátov: malý súbor, Slovensko má všetkých susedov, sporné a kontrolné línie chýbajú.
const borders = json('globe/borders'), lines = math.decodeLines(borders);
assert.ok(statSync(file('globe/borders')).size <= 60 * 1024, 'borders.json do 60 kB');
checkBorders(cfg, borders);
assert.throws(() => checkBorders(cfg, { scale: 100, lines: [] }), /hranice/);
const toBorder = (x, y) => Math.min(...lines.flatMap((line) => line.slice(1).map((b, i) => {
  const a = line[i], dx = b[0] - a[0], dy = b[1] - a[1];
  const t = math.clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
})));
for (const [name, lon, lat] of [['SK–CZ', 18.1, 49.1], ['SK–AT', 16.93, 48.35], ['SK–HU', 18.1, 47.77], ['SK–PL', 20.1, 49.2],
  ['SK–UA', 22.4, 48.75], ['USA–Kanada', -100, 49], ['Francúzsko–Španielsko', 0.7, 42.7]]) {
  assert.ok(toBorder(lon, lat) < 0.25, `hranica ${name} je v dátach`);
}
for (const [name, lon, lat] of [['Krym–Ukrajina (Perekop)', 33.7, 46.15], ['Krym–Ukrajina (Čonhar)', 34.8, 45.95],
  ['demarkačná čiara na Cypre', 33.4, 35.15], ['línia kontroly v Kórei', 127.5, 38.3]]) {
  assert.ok(toBorder(lon, lat) > 0.3, `${name}: čiara sa nekreslí`);
}
assert.equal(math.ramp(cfg.borders.fade, cfg.zoom.globe / cfg.zoom.open), 0, 'pri celej guli hranice nevidno');
assert.ok(math.ramp(cfg.borders.fade, 1) > 0.3 && math.ramp(cfg.borders.fade, zMax / cfg.zoom.open) === 1);

// Pri otvorení má každé voľné mesto na obrazovke vlajku (dolet začiatočného lietadla 900 km).
const km = (a, b) => 6371 * Math.acos(Math.min(1, math.unit(a.lon, a.lat).reduce((s, v, i) => s + v * math.unit(b.lon, b.lat)[i], 0)));
for (const here of ['bts', 'lon', 'dxb', 'tbs', 'kef', 'goh', 'nyc', 'del']) {
  const h = cities.findIndex((c) => c.id === here);
  const states = cities.map((c) => (c.id === here || c.id === 'bts' || km(c.geo, cities[h].geo) <= 900 ? 'open' : 'locked'));
  const rank = math.ranks(cities, states, h);
  const z = math.openZoom(cities, rank, cities[h].geo, 1, 1280, 800, cfg.zoom, M);
  assert.ok(z >= cfg.zoom.open && z <= cfg.zoom.openMax, `${here}: priblíženie pri otvorení ${z}`);
  const pts = cities.map((c) => math.project(c.geo, cities[h].geo, z, 1280, 800));
  const seen = pts.map((p, i) => i).filter((i) => pts[i].z > M.limbTap);
  const level = math.levels(seen.map((i) => ({ ...pts[i], rank: rank[i], top: rank[i] ? 2 : 1 })), 1, M);
  seen.filter((i) => i !== h && states[i] === 'open' && pts[i].x >= 0 && pts[i].x <= 1280 && pts[i].y >= 0 && pts[i].y <= 800)
    .forEach((i) => assert.ok(level[seen.indexOf(i)] > 0, `z ${here}: voľné mesto ${cities[i].id} má vlajku`));
}

// Poloha značky sedí s geo aj s natočením gule v Three (view.js: rotation lat, -lon).
for (const view of [{ lon: 0, lat: 0 }, { lon: 17, lat: 48 }, { lon: -95, lat: 30 }, { lon: 170, lat: -10 }]) {
  const euler = new THREE.Euler(view.lat * math.RAD, -view.lon * math.RAD, 0, 'XYZ');
  for (const d of cities) {
    const v = new THREE.Vector3(...math.unit(d.geo.lon, d.geo.lat)).applyEuler(euler);
    const p = math.project(d.geo, view, 500, 1280, 800);
    assert.ok(Math.hypot(p.x - (640 + v.x * 500), p.y - (400 - v.y * 500), (p.z - v.z) * 500) < 1e-6, `${d.id}: poloha`);
  }
}
for (const d of cities) {
  const p = math.project(d.geo, { lon: d.geo.lon, lat: d.geo.lat }, 900, 1280, 800);
  assert.ok(Math.abs(p.x - 640) < 1e-6 && Math.abs(p.y - 400) < 1e-6 && p.z > 0.999, `${d.id} v strede`);
}

// Medze: všetky mestá sú dosiahnuteľné, z druhej strany gule sa pohľad vráti k bližšiemu okraju.
const lim = math.limits(cities, cfg.limits);
for (const d of cities) {
  assert.equal(math.backTo(d.geo.lon, lim), null, `${d.id} v medziach`);
  assert.ok(d.geo.lat >= lim.latMin && d.geo.lat <= lim.latMax, `${d.id} v zvislej medzi`);
}
assert.ok(Math.abs(math.wrap(math.backTo(lim.lonMax + 40, lim) - lim.lonMax)) < 1e-6);
assert.ok(Math.abs(math.wrap(math.backTo(lim.lonMin - 40, lim) - lim.lonMin)) < 1e-6);

// Značky viditeľné pri danom pohľade (ako Globe.draw), všetky voľné (top 2) alebo všetky zamknuté (top 1).
const SIZES = [2 / 3, 1, 1.6];   // najmenšie herné jednotky, PC 1280×800, veľký displej
function marks(view, z, k, top = 2) {
  const m = Math.max(k, M.minPx / M.dot), w = 1280 * k, h = 800 * k;
  const all = cities.map((d) => math.project(d.geo, view, z * k, w, h));
  const ids = all.map((p, i) => i).filter((i) => all[i].z > M.limbTap);
  const pts = ids.map((i) => ({ ...all[i], top }));
  return { m, ids, pts, level: math.levels(pts, m, M), w, h };
}

// Pri najväčšom priblížení sa žiadne dve plochy neprekrývajú a žiadne mesto nie je len bodka.
for (const k of SIZES) {
  for (const d of cities) {
    for (const [dx, dy] of [[0, 0], [7, 4], [-7, -4]]) {
      for (const top of [2, 1]) {
        const s = marks({ lon: d.geo.lon + dx, lat: d.geo.lat + dy }, zMax, k, top);
        const boxes = s.pts.map((p, i) => ({ b: math.box(p, s.level[i], s.m, M), id: cities[s.ids[i]].id, level: s.level[i], p }))
          .filter((o) => o.p.x > 0 && o.p.x < s.w && o.p.y > 0 && o.p.y < s.h);
        boxes.forEach((a, i) => {
          assert.ok(a.level > 0, `${a.id} pri najväčšom priblížení nie je bodka (k ${k})`);
          assert.ok(Math.min(a.b.x1 - a.b.x0, a.b.y1 - a.b.y0) >= M.minPx - 0.01, `${a.id}: plocha aspoň ${M.minPx} px`);
          boxes.slice(i + 1).forEach((o) => {
            const cross = a.b.x0 < o.b.x1 && o.b.x0 < a.b.x1 && a.b.y0 < o.b.y1 && o.b.y0 < a.b.y1;
            assert.ok(!cross, `${a.id} a ${o.id} sa pri najväčšom priblížení neprekrývajú (k ${k})`);
          });
        });
      }
    }
  }
}

// Každé mesto sa dá vybrať prstom z pohľadu na celú guľu: ťuk na zhluk len priblíži, výber je vždy jednoznačný.
for (const k of SIZES) {
  cities.forEach((d, want) => {
    let view = { lon: d.geo.lon, lat: d.geo.lat }, z = cfg.zoom.globe, picked = null;
    for (let step = 0; step < 6 && picked === null; step++) {
      const s = marks(view, z, k);
      const me = s.ids.indexOf(want), b = math.box(s.pts[me], s.level[me], s.m, M);
      const found = math.hits(s.pts, s.level, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, s.m, M);
      const act = math.tapAction(found, s.level, z >= zMax - 1);
      assert.ok(act, `${d.id}: ťuk na vlastnú značku niečo spraví`);
      if (act.pick !== undefined) { picked = s.ids[act.pick]; break; }
      assert.ok(act.zoom.length > 1 || s.level[act.zoom[0]] === 0, `${d.id}: priblíženie len pri zhluku alebo bodke`);
      const next = math.splitView(cities, act.zoom.map((i) => s.ids[i]), z, zMax, cfg.zoom.cluster, M);
      assert.ok(next.z > z || z >= zMax - 1, `${d.id}: ťuk na zhluk približuje`);
      ({ view, z } = next);
    }
    assert.equal(picked === null ? null : cities[picked].id, d.id, `${d.id} sa dá vybrať prstom (k ${k})`);
  });
}

// Ťuk mimo a zhluk nikdy nevyberú mesto.
assert.equal(math.tapAction([], [], false), null);
assert.deepEqual(math.tapAction([1, 0], [2, 2], true), { zoom: [1, 0] });
assert.deepEqual(math.tapAction([0], [0], false), { zoom: [0] });
assert.deepEqual(math.tapAction([0], [0], true), { pick: 0 });

// Rezerva proti blikaniu: späť na vyššiu úroveň sa ide až s väčšou medzerou.
const pair = (gap) => math.levels([{ x: 0, y: 0 }, { x: 2 * M.big[0] + gap, y: 0 }], 1, M, [1, 1]);
assert.deepEqual(pair(M.hys / 2), [1, 1]);
assert.deepEqual(pair(M.hys + 1), [2, 2]);

// Odznak vodného miesta: od zakrytia uhne hneď, späť ide až keď je napravo miesta s rezervou.
const side = (room, left, was) => math.seaSide((l, gap) => (l ? left : room) < gap || (l ? left : room) < 0, was, M.hys);   // room, left = voľné px
assert.equal(side(1, 50, false), false);
assert.equal(side(-1, 50, false), true);
assert.equal(side(1, 50, true), true);   // tesne voľno: neprehodí sa späť
assert.equal(side(M.hys + 1, 50, true), false);
assert.equal(side(-1, -1, false), false);   // zakryté obe: ostáva, kde bol
assert.equal(side(-1, -1, true), true);
assert.equal(side(1, -1, true), false);

console.log(`OK: glóbus, ${cities.length} miest, ${polys.length} pevnín, najväčší zoom ${Math.round(zMax)}`);
