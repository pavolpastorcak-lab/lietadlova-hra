// Trasa letu na glóbuse (G2, G3): oblúk po najkratšej ceste, pohľad na každú dvojicu miest v dolete a na každú cestu so zastávkami, značky pri výbere,
// sieť oblúka a dáta. Bez prehliadača. Spustenie: node tests/route.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as math from '../src/three/globe/math.js';
import { leg, track, trace, routeView, routeLevels } from '../src/three/globe/path.js';
import { RouteLine } from '../src/three/globe/route.js';
import { check } from '../src/systems/globe.js';
import * as data from '../src/systems/data.js';
import { plan, nearest, legal, legFuel, reachable } from '../src/systems/routes.js';
import { readVoice } from './voiceFiles.mjs';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = json('globe/view'), land = json('globe/land'), cities = json('destinations'), voice = readVoice();
const R = cfg.route, M = cfg.markers, B = R.button;
const lim = math.limits(cities, cfg.limits), zMax = math.maxZoom(cities, cfg.zoom, M);
const near = (a, b, tol = 1e-9) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
const len = (a) => Math.hypot(...a);

// Dáta: chýbajúca časť trasy musí spadnúť už pri kontrole (hra potom ostane pri plochej mape). Každé mesto má hlas.
assert.throws(() => check({ ...cfg, route: undefined }, land), /route/);
assert.throws(() => check({ ...cfg, route: { ...R, area: [1, 2] } }, land), /route\.area/);
cities.forEach((d) => assert.ok(voice[d.needs ? d.needVoice : d.voice], `${d.id}: hlas ${d.needs ? d.needVoice : d.voice} je v data/voice`));

// Oblúk: konce presne na mestách, stopa na zemi po najkratšej ceste, stred nad zemou, tam aj späť rovnaký.
for (const a of cities) {
  for (const b of cities) {
    if (a === b) continue;
    const l = leg(a.geo, b.geo, R), A = math.unit(a.geo.lon, a.geo.lat), Z = math.unit(b.geo.lon, b.geo.lat);
    assert.ok(near(l.at(0).air, A) && near(l.at(0).ground, A) && near(l.at(1).air, Z) && near(l.at(1).ground, Z), `${a.id}-${b.id}: konce`);
    const straight = Math.acos(math.clamp(A.reduce((s, v, i) => s + v * Z[i], 0), -1, 1));
    assert.ok(Math.abs(l.angle - straight) < 1e-6 && l.angle < Math.PI, `${a.id}-${b.id}: najkratšia cesta`);
    let sum = 0;
    for (let i = 1; i <= 100; i++) {
      const p = l.at(i / 100).ground, q = l.at((i - 1) / 100).ground;
      assert.ok(Math.abs(len(p) - 1) < 1e-9, 'stopa leží na zemi');
      sum += 2 * Math.asin(Math.hypot(...p.map((v, n) => v - q[n])) / 2);
    }
    assert.ok(Math.abs(sum - l.angle) < 1e-6, 'stopa nejde okľukou');
    assert.ok(len(l.at(0.5).air) > 1, 'oblúk je nad zemou');
    assert.ok(near(l.at(0.3).air, leg(b.geo, a.geo, R).at(0.7).air, 1e-9), `${a.id}-${b.id}: späť tá istá čiara`);
  }
}

// Zlomok trasy na obrazovke: rastie od štartu, úseky idú za sebou (pripravené na zastávky).
const three = track([cities[0].geo, cities[1].geo, cities[2].geo], R);
const half = trace(three, cities[0].geo, 1000, 1280, 800, 10, 0.5);
assert.deepEqual([three.length, half[0].air.length, half[1].air.length], [2, 11, 0]);
const at0 = math.project(cities[0].geo, cities[0].geo, 1000, 1280, 800);
assert.ok(Math.hypot(half[0].air[0].x - at0.x, half[0].air[0].y - at0.y) < 1e-6);

// Každá dvojica, ktorá sa dá letieť: domov a najbližšie mesto vždy, inak najväčší dolet v dátach.
const range = Math.max(...json('planes').flatMap((p) => p.range.map((r) => r.value)));
const km = (a, b) => 6371 * leg(a.geo, b.geo, R).angle;
const pairs = [];
cities.forEach((a, i) => {
  if (a.needs) return;   // tam lietadlo nikdy nestojí
  const closest = cities.filter((c) => c !== a && !c.needs).sort((x, y) => km(a, x) - km(a, y))[0];
  cities.forEach((b, j) => { if (i !== j && !b.needs && (b.id === 'bts' || b === closest || km(a, b) <= range)) pairs.push([i, j]); });
});
// Cesty so zastávkami, ktoré hra ponúkne: z každého mesta pri každom dolete.
data.collect({ cache: { json: { get: json } } });
const ranges = [...new Set(json('planes').flatMap((p) => p.range.map((r) => r.value)))], trips = new Map();
for (const c of cities.filter((d) => !d.needs)) for (const r of ranges) for (const way of plan(c.id, r, json('economy').trip.maxStops).values()) if (way.length > 2) trips.set(way.join(), way.map((id) => cities.findIndex((d) => d.id === id)));
// N5: mesto s `needs` (Maldivy, od W3 aj Bled a Loch Ness) sa nedá dosiahnuť žiadnym lietadlom ani doletom: nie je cieľ, zastávka ani najbližšie mesto.
const blocked = cities.filter((d) => d.needs).map((d) => d.id);
assert.deepEqual(blocked, ['mle', 'bled', 'ness', 'gei', 'vik', 'van', 'baj']);
for (const c of cities) {
  for (const x of blocked.filter((id) => id !== c.id)) {
    assert.ok(nearest(c.id) !== x && !legal(c.id, x, 99999) && !reachable(c.id, x, 99999) && legFuel([c.id, x], 0, ranges) === null, `${c.id} → ${x}: nedá sa`);
    if (c.id !== 'bts') assert.equal(legFuel(['bts', c.id, x], 1, ranges), null, `cesta cez ${c.id} do ${x}`);
  }
  for (const r of [0, ...ranges, 99999]) for (const way of plan(c.id, r, 5).values()) assert.ok(way.slice(1).every((id) => !blocked.includes(id)), way.join('-'));
}
const counter = json('icons').counter, tank = json('economy').fuel.tank, home = json('port/game').mapButton;
const square = (x, y, s) => ({ x0: x - s / 2, x1: x + s / 2, y0: y - s / 2, y1: y + s / 2 });
const HUD = { mince: { x0: counter.x, x1: counter.x + counter.w, y0: counter.y, y1: counter.y + counter.h },
  nádrž: square(tank.x, tank.y, tank.hit), letisko: square(home.x, home.y, home.size), tlačidlo: square(B.x, B.y, B.size * B.pulse) };
assert.ok(B.size >= 120, 'tlačidlo aspoň 120 herných px');
const meet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
Object.entries(HUD).forEach(([name, o]) => assert.ok(name === 'tlačidlo' || !meet(o, HUD.tlačidlo), `tlačidlo neprekrýva: ${name}`));

let hidden = 0, closest = Infinity, dots = 0;
for (const [w, h] of [[1280, 800], [1280, 960], [960, 600], [1138, 712], [1920, 800], [800, 1280]]) {
  const k = Math.min(w / 1280, h / 800), fx = (w - 1280 * k) / 2, fy = (h - 800 * k) / 2, m = Math.max(k, M.minPx / M.dot);
  const hud = Object.entries(HUD).map(([name, o]) => [name, { x0: fx + o.x0 * k, x1: fx + o.x1 * k, y0: fy + o.y0 * k, y1: fy + o.y1 * k }]);
  for (const way of [...pairs, ...trips.values()]) {
    const name = `${way.map((n) => cities[n].id).join('-')} (${w}×${h})`, stops = way.map((n) => cities[n].geo);
    const { view, z } = routeView(stops, w, h, cfg, lim, zMax);
    assert.ok(z >= cfg.zoom.globe && z <= zMax && math.backTo(view.lon, lim) === null && view.lat >= lim.latMin && view.lat <= lim.latMax, `${name}: pohľad v medziach`);
    // Tá istá cesta ako v hre: všetky mestá súťažia o miesto, aj keď boli predtým len bodkami.
    const pts = cities.map((c) => math.project(c.geo, view, z * k, w, h)), seen = pts.map((p, n) => n).filter((n) => pts[n].z > M.limb);
    const line = trace(track(stops, R), view, z * k, w, h, R.steps).flatMap((l) => l.air), pad = (R.width / 2 + R.edge) * k;
    const level = routeLevels(pts, seen, way, line, m, M, cities.map(() => 0), pad);
    // Priamy let má obe vlajky, cesta so zastávkami vlajku cieľa; ostatné vlajku stratia (ostane bodka), keď by zakryli
    // inú z trasy. Prednosť má cieľ, potom zastávky, posledný je štart: ten označuje aj lietadlo.
    way.forEach((n, at) => assert.ok(level[n] >= (way.length === 2 || at === way.length - 1 ? 1 : 0) && level[n] !== null && pts[n].z > M.limbTap, `${name}: ${cities[n].id} má značku`));
    const flags = way.filter((n) => level[n] >= 1).map((n) => math.box(pts[n], level[n], m, M));
    flags.forEach((f, n) => assert.ok(flags.every((g, o) => o <= n || !meet(f, g)), `${name}: vlajky trasy sa neprekrývajú`));
    if (w === 1280 && h === 800 && way.slice(1, -1).some((n) => !level[n])) dots += 1;
    for (const o of [...flags, ...line.map((p) => ({ x0: p.x - pad, x1: p.x + pad, y0: p.y - pad, y1: p.y + pad }))]) {
      assert.ok(o.x0 >= 0 && o.x1 <= w && o.y0 >= 0 && o.y1 <= h, `${name}: na obrazovke`);
      hud.forEach(([what, r]) => assert.ok(!meet(o, r), `${name}: nezakrýva ${what}`));
    }
    level.forEach((l, n) => { if (l !== null && !way.includes(n)) assert.ok(!flags.some((f) => meet(f, math.box(pts[n], l, m, M))), `${name}: ${cities[n].id} nezasahuje do vlajky trasy`); });
    level.forEach((l, n) => { if (l !== null && !way.includes(n)) assert.ok(line.every((p) => Math.hypot(p.x - pts[n].x, p.y - pts[n].y) >= 18 * m), `${name}: ${cities[n].id} neleží na oblúku`); });
    if (w === 1280 && h === 800) { hidden += seen.some((n) => level[n] === null) ? 1 : 0; closest = Math.min(closest, z); }
  }
}

// N3: najdlhšia cesta hry (Bratislava – New York) sa po výbere zmestí celá, oba konce majú vlajku aj s okrajom. S doletom
// Albatrosa (3200) ide cez Island, s doletom hydroplánu (4000) cez Berlín.
for (const [range, way] of [[3200, 'bts,kef,goh,nyc'], [Math.max(...ranges), 'bts,ber,goh,nyc']]) {
  const nyc = trips.get(plan('bts', range, json('economy').trip.maxStops).get('nyc').join());
  assert.equal(nyc.map((n) => cities[n].id).join(), way);
  for (const [w, h] of [[1280, 800], [1600, 720], [1024, 900]]) {
    const k = Math.min(w / 1280, h / 800), m = Math.max(k, M.minPx / M.dot), edge = R.area[0] * k, stops = nyc.map((n) => cities[n].geo);
    const { view, z } = routeView(stops, w, h, cfg, lim, zMax);
    const pts = cities.map((c) => math.project(c.geo, view, z * k, w, h));
    const line = trace(track(stops, R), view, z * k, w, h, R.steps).flatMap((l) => l.air), pad = (R.width / 2 + R.edge) * k;
    const level = routeLevels(pts, [...pts.keys()].filter((n) => pts[n].z > M.limb), nyc, line, m, M, cities.map(() => 0), pad);
    for (const n of [nyc[0], nyc.at(-1)]) {
      const f = math.box(pts[n], level[n], m, M);
      assert.ok(level[n] >= 1 && f.x0 >= edge && f.x1 <= w - edge && f.y0 >= edge && f.y1 <= h - edge, `${cities[n].id} (${w}×${h}): vlajka celá a s okrajom`);
    }
    assert.ok(line.every((p) => p.x - pad >= edge - 1 && p.x + pad <= w - edge + 1 && p.y >= edge && p.y <= h - edge), `(${w}×${h}): trasa s okrajom`);
  }
}

// Póly, rovnaké, veľmi ďaleké a protiľahlé miesta: žiadne NaN, pohľad v medziach a cieľ vidno, ak to medze dovolia.
for (const [a, b] of [[[17, 48], [-163, -48]], [[0, 90], [0, -90]], [[17, 48], [17, 48]], [[-122, 37], [139, 35]], [[-58, -34], [121, 31]], [[17, 48], [172, -43]]]) {
  const stops = [a, b].map(([lon, lat]) => ({ lon, lat })), wide = { lonMin: -180, lonMax: 180, latMin: -90, latMax: 90 };
  const l = leg(...stops, R);
  for (let i = 0; i <= 20; i++) assert.ok([...l.at(i / 20).ground, ...l.at(i / 20).air].every(Number.isFinite), `${a} → ${b}`);
  for (const box of [lim, wide]) {
    const v = routeView(stops, 1280, 800, cfg, box, zMax);
    assert.ok([v.view.lon, v.view.lat, v.z].every(Number.isFinite) && v.z >= cfg.zoom.globe && v.z <= zMax && v.view.lat >= box.latMin && v.view.lat <= box.latMax);
    if (box === wide) assert.ok(math.project(stops[1], v.view, v.z, 1280, 800).z > M.limbTap, `${a} → ${b}: cieľ vidno`);
  }
}

// Pri oddialení na celú guľu ostane vlajka cieľu (blízka dvojica).
const [lon, par] = ['lon', 'par'].map((id) => cities.findIndex((c) => c.id === id));
const globe = cities.map((c) => math.project(c.geo, { lon: 5, lat: 50 }, cfg.zoom.globe, 1280, 800));
const small = routeLevels(globe, [...globe.keys()], [lon, par], [], 1, M, cities.map(() => null), 5);
assert.deepEqual([small[lon], small[par]], [0, 1]);

// Sieť: jedna a tá istá pri každom výbere, rovnaká hrúbka pri každom priblížení, vypnutá bez trasy.
const net = new RouteLine(R), geometry = net.mesh.geometry;
for (let i = 1; i <= 10; i++) {
  net.set(trace(track([cities[0].geo, cities[i].geo], R), cities[0].geo, 300 * i, 1280, 800, R.steps), 300 * i, 1, 1280, 800);
  const p = net.position.array, core = 2 * (R.steps + 1) * 2 * 3;
  for (let n = 0; n <= R.steps; n++) {
    const o = core + n * 6;
    assert.ok(Math.abs(Math.hypot(p[o] - p[o + 3], p[o + 1] - p[o + 4]) - R.width) < 0.01, 'hrúbka v px');
  }
}
assert.ok(net.mesh.geometry === geometry && net.mesh.visible && geometry.drawRange.count === 3 * R.steps * 6);
net.set(null);
assert.ok(!net.mesh.visible);

console.log(`OK: trasa, ${pairs.length} dvojíc v dolete, najmenší zoom ${Math.round(closest)}, skrytého suseda má ${hidden}; ${trips.size} ciest so zastávkami, zastávka len ako bodka v ${dots}`);
