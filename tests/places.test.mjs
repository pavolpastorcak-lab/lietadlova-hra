// Letiská miest (D1b): data/port/places.json a stavba scenérie pre všetkých destinácií. Bez prehliadača,
// nezávisí od dnešného dátumu (počasie sa zadáva). Spustenie: node tests/places.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as places from '../src/systems/places.js';
import * as data from '../src/systems/data.js';
import { buildScenery } from '../src/three/scenery.js';
import { heightAt } from '../src/three/terrain.js';
import { makeTrip } from '../src/three/path.js';
import { seedNow } from '../src/three/util.js';
import { World, solids } from '../src/three/world.js';
import * as THREE from '../src/three/three.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = places.withTypes(json('port/places'), json('port/water')); const pal = json('port/palette'); const layout = json('port/layout');
const cities = json('destinations'); const models = json('port/models');
const bts = cities.find((d) => d.id === 'bts');
const spec = (dest, sky = 'sun') => places.spec(cfg, pal, dest, sky);

// Scenéria Bratislavy pred D1b (odtlačky sietí v poradí scény). Zmeň len pri zámernej úprave Bratislavy.
const TODAY = ['743c277e92ae13fa', 'b0db11ac91246e41', 'dceb0e4d1bdcab7d', '0d9590f4fa0314d8', 'ff020b7bd9aa3940',
  'b1133b1630b37dd8', '64cfc9548aba21d3', '3ac4299474b66cb3', '3f2ca9a2539dd9bd', '7a8da10d8a7238f1'];

function fingerprint(scene) {
  const out = []; let tris = 0;
  scene.traverse((o) => {
    if (!o.geometry) return;
    const h = createHash('sha1');
    for (const name of Object.keys(o.geometry.attributes).sort()) {
      const a = o.geometry.attributes[name].array;
      h.update(name); h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
    }
    out.push(h.digest('hex').slice(0, 16));
    if (o.isMesh) tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  });
  return { out, tris };
}

const world = (place, L = layout) => ({ layout: L, pal, scene: new THREE.Scene(), place });
function build(w, place) { if (place !== undefined) w.place = place; for (const _ of buildScenery(w)); return w; }

// --- dáta ---
for (const d of cities) assert.ok(cfg.types[d.place], `${d.id}: neznámy typ okolia ${d.place}`);
assert.equal(places.typeOf(cfg, { place: 'mesiac' }).id, cfg.default, 'neznámy typ = mierne');
assert.equal(places.typeOf(cfg, undefined).id, cfg.default, 'neznáme mesto = mierne');
assert.equal(spec(undefined).flag, null, 'neznáme mesto: bez vlajky');
assert.doesNotThrow(() => places.spec(null, pal, bts, 'rain'), 'chýbajúci places.json nezhodí');
assert.doesNotThrow(() => build(world(places.spec(undefined, pal, bts, 'snow'))), 'bez places.json sa stavia');
assert.equal(spec(cities.find((d) => d.id === 'uln')).homes, 'yurt');
assert.equal(spec(cities.find((d) => d.id === 'ast')).homes, 'house', 'jurty len v Ulanbátare');
assert.ok(spec(cities.find((d) => d.id === 'ast')).towers, 'Astana má mrakodrapy');
assert.equal(spec(cities.find((d) => d.id === 'mad')).shape.sea, undefined, 'Madrid nemá more');

// Pokazený places.json: hra sa načíta ďalej, chyba je v zozname.
{
  const quiet = [console.error, console.warn]; console.error = console.warn = () => {};
  const errors = data.collect({ cache: { json: { get: (k) => json(k) }, text: { get: () => '{ pokazene' } } });
  const ok = data.collect({ cache: { json: { get: (k) => json(k) }, text: { get: () => JSON.stringify(cfg) } } });
  [console.error, console.warn] = quiet;
  assert.ok(errors.some((e) => e.startsWith('port/places')), 'pokazený places.json sa hlási');
  assert.deepEqual(ok.filter((e) => e.includes('places') || e.includes('typ okolia')), [], 'dobrý places.json bez chýb');
}

// --- Bratislava ako dnes a stav generátora pre autá ---
const plain = { ...spec(bts), flag: null };
const free = world(plain, { ...layout, seedAfterScenery: 0 });
build(free);
assert.equal(seedNow(), layout.seedAfterScenery,
  `data/port/layout.json: "seedAfterScenery" má byť ${seedNow()} (stav generátora po stavbe Bratislavy)`);
const today = fingerprint(free.scene);
assert.deepEqual(today.out, TODAY, `Bratislava sa zmenila: ${JSON.stringify(today.out)}`);

// --- prestavba: BTS → LON → BTS, po nej presne to isté a žiadne siete navyše ---
const w = build(world(spec(bts)));
const first = fingerprint(w.scene); const count = w.scene.children.length;
let disposed = 0;
w.scene.traverse((o) => { if (o.isMesh) o.geometry.addEventListener('dispose', () => disposed++); });
build(w, spec(cities.find((d) => d.id === 'lon'), 'rain'));
assert.ok(disposed >= 6, `staré siete sa uvoľnili (${disposed})`);
build(w, spec(cities.find((d) => d.id === 'dxb')));
build(w, spec(bts));
assert.deepEqual(fingerprint(w.scene).out, first.out, 'Bratislava po návrate je rovnaká');
assert.equal(w.scene.children.length, count, 'po prestavbe nepribudli objekty');

// --- všetky mestá a počasia: trojuholníky, trasa lietadla, kamera ---
const planes = models.map((P) => ({ P, home: { x: layout.stand.x, z: layout.stand.noseZ + P.length * 0.5 } }));

/** Skutočná výška siete terénu (nie vzorec): mriežka trojuholníkov. */
function meshHeight(geo) {
  const a = geo.attributes.position.array; const cells = new Map(); const S = 20;
  for (let i = 0; i < a.length; i += 9) {
    const xs = [a[i], a[i + 3], a[i + 6]]; const zs = [a[i + 2], a[i + 5], a[i + 8]];
    for (let x = Math.floor(Math.min(...xs) / S); x <= Math.floor(Math.max(...xs) / S); x++) {
      for (let z = Math.floor(Math.min(...zs) / S); z <= Math.floor(Math.max(...zs) / S); z++) {
        const k = `${x},${z}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i);
      }
    }
  }
  return (px, pz) => {
    let best = -Infinity;
    for (const i of cells.get(`${Math.floor(px / S)},${Math.floor(pz / S)}`) || []) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = a.subarray(i, i + 9);
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (!d) continue;
      const u = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / d;
      const v = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / d;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) best = Math.max(best, u * ay + v * by + (1 - u - v) * cy);
    }
    return best;
  };
}

function checkPath(id, place) {
  const T = place.towers; const F = place.flag;
  const top = T ? T.h[1] + (T.spire ? 14 : 0) : 0;
  for (const { P, home } of planes) {
    makeTrip(layout, P, home).forEach((leg) => leg.p.forEach((p) => {
      const at = `${id} ${P.id} [${p.x.toFixed(0)}, ${p.y.toFixed(0)}, ${p.z.toFixed(0)}]`;
      const clear = p.y - heightAt(p.x, p.z);
      assert.ok(clear > (p.y > 8 ? 5 : -1.5), `lietadlo v teréne ${at}: rezerva ${clear.toFixed(1)}`);
      if (T && p.y < top + 2) { // vodorovný odstup od radu mrakodrapov aspoň na pol rozpätia
        const gap = Math.hypot(Math.max(T.x0 - p.x, p.x - T.x1, 0), Math.max(T.z - 15 - p.z, p.z - T.z - 6, 0));
        assert.ok(gap > P.wing.span / 2, `lietadlo pri mrakodrape ${at}: odstup ${gap.toFixed(1)}`);
      }
      if (F && Math.hypot(p.x - F.x, p.z - F.z) < 14) assert.ok(p.y > F.mast + 4, `lietadlo v stožiari ${at}`);
    }));
  }
}

function checkCamera(id, place, ground) {
  const height = meshHeight(ground); const T = place.towers;
  const me = { play: { houses: [] }, solids: solids([], place) };
  const { pan, home } = layout.camera;
  for (const [tx, tz] of [[home.x, home.z], [pan.x0, pan.z0], [pan.x0, pan.z1], [pan.x1, pan.z0], [pan.x1, pan.z1], [0, pan.z0], [pan.x0, 0]]) {
    for (let yaw = 0; yaw < Math.PI * 2; yaw += Math.PI / 12) {
      for (const d of [20, 34, 60, 90, 130, 180, 260, 306]) {
        for (const pitch of [0.2, 0.33, 0.6]) {
          const x = tx + Math.sin(yaw) * Math.cos(pitch) * d; const z = tz + Math.cos(yaw) * Math.cos(pitch) * d;
          const y = Math.max(home.y + Math.sin(pitch) * d, World.prototype.floorAt.call(me, x, z) * 0.98);
          const at = `${id} kamera [${x.toFixed(0)}, ${y.toFixed(0)}, ${z.toFixed(0)}]`;
          assert.ok(y > height(x, z), `${at} je pod terénom (${height(x, z).toFixed(1)})`);
          if (T && x > T.x0 && x < T.x1 && z > T.z - 15 && z < T.z + 6) assert.ok(y > T.h[1], `${at} je v mrakodrape`);
        }
      }
    }
  }
}

const limit = today.tris * 1.1;
const table = [];
for (const d of cities) {
  for (const sky of new Set([d.weather === 'rain' ? 'rain' : 'sun', d.geo.lat >= 43 && d.weather !== 'rain' ? 'snow' : null].filter(Boolean))) {
    const place = spec(d, sky);
    const built = build(world(place));
    const { tris } = fingerprint(built.scene);
    assert.ok(tris <= limit, `${d.id} ${sky}: ${tris} trojuholníkov, strop ${Math.round(limit)}`);
    checkPath(d.id, place);
    checkCamera(d.id, place, built.meshes.ground.geometry);
    table.push(`${d.id}:${sky}:${tris}`);
  }
}
console.log(table.join(' '));
console.log(`OK: ${cities.length} miest, ${table.length} stavieb; Bratislava ako dnes (${today.tris} trojuholníkov), strop ${Math.round(limit)}.`);
