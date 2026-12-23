// 3D hala (D3): dáta, cestujúci zo semienka, plochy na ťuk v okne a prepínač ?hala=1. Bez prehliadača.
// Spustenie: node tests/hall.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as math from '../src/three/hall/math.js';
import * as THREE from '../src/three/three.js';
import { crowd, looks, newSeed } from '../src/systems/hallPeople.js';
import { createActors, zones, personBox, bagBox } from '../src/scenes/hall/actors.js';

globalThis.location = { search: '' };
const hall = await import('../src/systems/hall.js');
const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = { hall: json('hall/hall'), people: json('hall/people'), bags: json('hall/bags') };
const planes = json('planes');

// 1) Dáta: úplné; pokazený súbor musí spadnúť už pri kontrole (hra potom ostane pri starom odbavení).
hall.check(cfg);
const broken = (change, what) => {
  const copy = structuredClone(cfg);
  change(copy);
  assert.throws(() => hall.check(copy), what);
};
broken((c) => { delete c.hall.layout.belt.step; }, /belt\.step/);
broken((c) => { c.hall.layout.rowZ = [0]; }, /rowZ/);
broken((c) => { c.hall.timing.walkMs = 'dlho'; }, /walkMs/);
broken((c) => { delete c.hall.views.bags; }, /views\.bags/);
broken((c) => { c.people.tops = []; }, /tops/);
broken((c) => { c.people.hairBySkin.pop(); }, /hairBySkin/);
broken((c) => { c.people.hairBySkin[0] = [0, 0, 0, 0, 0, 0]; }, /hairBySkin/);
broken((c) => { delete c.people.styles.girl; }, /styles\.girl/);
broken((c) => { c.bags.child = []; }, /child/);
assert.ok(cfg.hall.timing.walkMs <= 2000, 'presun k pásu najviac 2 s');

// 2) Ľudia zo semienka: rovnaké semienko = rovnakí, iné = iní, v jednom lete žiadni dvaja rovnakí.
const sizes = [...new Set(planes.flatMap((p) => p.capacity.map((c) => c.value)))].sort((a, b) => a - b);
assert.deepEqual(sizes, [4, 6, 8, 10, 12, 14], 'počty sedadiel lietadiel');
const make = (seed, n) => crowd(seed, n, cfg.people, cfg.bags);
assert.deepEqual(make(42, 14), make(42, 14), 'rovnaké semienko');
const firsts = new Set();
let kids = 0, grown = 0;
for (let seed = 0; seed < 500; seed++) {
  for (let n = 4; n <= 14; n++) {
    const who = make(seed * 7919 + 1, n);
    assert.equal(who.people.length, n);
    assert.equal(who.bags.length, n);
    assert.equal(new Set(who.people.map(looks)).size, n, `dvaja rovnakí: semienko ${seed}, ${n} cestujúcich`);
    who.people.forEach((p, i) => {
      assert.ok(cfg.bags[p.child ? 'child' : 'adult'].includes(who.bags[i].kind), 'kufor podľa veku');
      assert.ok(!(p.beard && p.type !== 'man'), 'bradu má len muž');
      p.child ? kids++ : grown++;
      const skin = cfg.people.skin.indexOf(p.skin), tone = cfg.people.hair.natural.indexOf(p.hair);
      assert.ok(tone >= 0 ? cfg.people.hairBySkin[skin][tone] > 0 : !p.child && cfg.people.hair.gray.includes(p.hair), `vlasy ${p.hair} k pleti ${p.skin}`);
    });
    const tones = cfg.people.skin.map((c) => who.people.filter((p) => p.skin === c).length);
    assert.ok(Math.max(...tones) - Math.min(...tones) <= 1, `odtiene pleti rovnomerne: ${tones}`);
  }
  firsts.add(JSON.stringify(make(seed, 4)));
}
assert.equal(firsts.size, 500, 'rôzne semienka = rôzni ľudia');
assert.ok(kids / (kids + grown) > 0.25 && kids / (kids + grown) < 0.45, 'deti aj dospelí');
for (let i = 0; i < 100; i++) { const s = newSeed(); assert.ok(Number.isInteger(s) && s >= 0 && s <= 0xffffffff); }

// 3) Premietanie je to isté, čo kreslí kamera Three.
const L = cfg.hall.layout;
const cam = math.fit(math.stationPoints(cfg.hall, 'checkin', 10), cfg.hall.views.checkin, 1280, 800, math.safeArea(cfg.hall, 1280, 800));
const three = new THREE.PerspectiveCamera(cam.fov, 1280 / 800, 0.1, 1000);
three.position.set(...math.basis(cam).pos);
three.lookAt(cam.tx, cam.ty, cam.tz);
three.updateMatrixWorld();
for (const p of [[0, 0, 0], [-7, 3, 4], [9, 1, -5], [2, 5, -9]]) {
  const v = new THREE.Vector3(...p).project(three), s = math.project(cam, p, 1280, 800);
  assert.ok(Math.abs((v.x + 1) * 640 - s.x) < 0.01 && Math.abs((1 - v.y) * 400 - s.y) < 0.01, `premietanie bodu ${p}`);
  const back = math.onPlane(cam, s.x, s.y, 1280, 800, p[1]);
  assert.ok(Math.abs(back.x - p[0]) < 0.01 && Math.abs(back.z - p[2]) < 0.01, `spätne na rovinu ${p}`);
}

// 4) Plochy na ťuk: pri každom počte sedadiel a troch tvaroch okna sú v okne, mimo tlačidla domov, aspoň 96 px.
const windows = [[1280, 800], [1600, 720], [1024, 900]];
for (const [w, h] of windows) {
  const f = math.frameOf(w, h), home = { x1: f.x + 125 * f.k, y1: f.y + 125 * f.k };
  for (const n of sizes) {
    for (const station of ['checkin', 'bags']) {   // kontrola má vlastnú kameru (tests/xray.test.mjs)
      for (const seed of [1, 2, 3]) {
        const who = make(seed, n), actors = createActors(L, who, station);
        const view = math.fit(math.stationPoints(cfg.hall, station, n, who.people.map((p) => p.height)),
          cfg.hall.views[station], w, h, math.safeArea(cfg.hall, w, h));
        const all = [
          ...zones(view, w, h, actors.people, personBox, () => true),
          ...zones(view, w, h, actors.bags, bagBox, () => true),
        ];
        // Nikto nezakrýva kufor (9 bodov vrátane stredu) ani tvár človeka za sebou (premietnuté trupy, hlavy a kufre pred ním).
        const box = (points) => math.screenBox(view, points, w, h);
        const covers = actors.people.flatMap((a) => math.coverPoints(a.x, a.z, a.height).map((pts) => ({ z: a.z, ...box(pts) })));
        const inside = (c, x, y) => x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1;
        actors.bags.forEach((b, i) => {
          const s = box(math.bagPoints(b.x, 0, b.z, b.size));
          for (const u of [0.2, 0.5, 0.8]) for (const v of [0.2, 0.5, 0.8]) {
            const x = s.x0 + (s.x1 - s.x0) * u, y = s.y0 + (s.y1 - s.y0) * v;
            assert.ok(!covers.some((c) => c.z > b.z && inside(c, x, y)), `kufor ${i} zakrytý človekom, ${station} ${n} ${w}x${h} semienko ${seed}`);
          }
        });
        const lids = actors.bags.map((b) => ({ z: b.z, ...box(math.bagPoints(b.x, 0, b.z, b.size)) }));
        actors.people.forEach((a, i) => {
          const face = math.project(view, [a.x, 2.62 * a.height, a.z], w, h);
          assert.ok(![...covers, ...lids].some((c) => c.z > a.z + 0.5 && inside(c, face.x, face.y)), `tvár ${i} zakrytá, ${station} ${n} ${w}x${h} semienko ${seed}`);
        });
        if (station === 'bags') all.push(math.beltZone(view, cfg.hall, w, h));
        const free = math.safeArea(cfg.hall, w, h);
        for (const z of all) {
          const where = `${station} ${n} v ${w}x${h}`;
          // Pás (posledná plocha pri batožine) je cieľ na pustenie s rezervou, tá smie presahovať okraj okna.
          if (all.indexOf(z) >= 2 * n) assert.ok(z.y - z.h / 2 >= free.y0 - 1 && Math.min(w, z.x + z.w / 2) - Math.max(0, z.x - z.w / 2) >= 0.9 * z.w,
            `${where}: pás nezasahuje pod tlačidlo domov a skoro celý je v okne (${JSON.stringify(z)})`);
          else assert.ok(z.x - z.w / 2 >= free.x0 - 1 && z.x + z.w / 2 <= free.x1 + 1 && z.y - z.h / 2 >= free.y0 - 1 && z.y + z.h / 2 <= free.y1 + 1,
            `${where}: celá plocha vo voľnej časti okna (${JSON.stringify(z)}, voľné ${JSON.stringify(free)})`);
          assert.ok(z.w >= 96 * f.k - 0.01 && z.h >= 96 * f.k - 0.01, `${where}: plocha aspoň 96 px`);
          assert.ok(z.x > 0 && z.x < w && z.y > 0 && z.y < h, `${where}: stred v okne`);
          assert.ok(z.x > home.x1 || z.y > home.y1, `${where}: stred pod tlačidlom domov`);
        }
        // Ťuk do stredu vlastnej plochy trafí vlastného (pri prekryve vyhrá najbližší stred).
        const people = all.slice(0, n), bags = all.slice(n, 2 * n);
        people.forEach((z, i) => assert.equal(math.pickZone(people, z.x, z.y), i, `ťuk na cestujúceho ${i}, ${station} ${n} ${w}x${h}`));
        bags.forEach((z, i) => assert.equal(math.pickZone(bags, z.x, z.y), i, `chytenie kufra ${i}, ${station} ${n} ${w}x${h}`));
        // Kufor nesedí pri páse ešte pred ťahaním.
        if (station === 'bags') bags.forEach((z, i) => assert.ok(!math.inZone(all[2 * n], z.x, z.y), `kufor ${i} leží v ploche pásu, ${n} ${w}x${h}`));
      }
    }
  }
}
assert.equal(math.pickZone([null, { x: 0, y: 0, w: 10, h: 10 }], 0, 0), 1, 'hotový sa preskočí');
assert.equal(math.pickZone([{ x: 0, y: 0, w: 10, h: 10 }], 50, 0), -1);

// 5) Prepínač: bez ?hala=1 nič z haly, odbavenie hrá staré letisko.
assert.equal(hall.enabled(), false);
let loaded = 0;
hall.queueLoad({ load: { text: () => { loaded++; } } });
assert.equal(loaded, 0, 'bez prepínača sa dáta haly nenačítajú');
globalThis.location.search = '?hala=0';
assert.equal(hall.enabled(), false);
globalThis.location.search = '?hala=1';
assert.equal(hall.enabled(), true);
assert.equal(hall.ready(), false, 'kým scéna nie je zaregistrovaná, hrá letisko');
assert.equal(hall.takes(0), false);
globalThis.location.search = '';
const { station } = await import('../src/scenes/airport/departure.js');
assert.deepEqual(station({ from: 'bts', to: 'lon' }), ['Airport', { from: 'bts', to: 'lon' }]);

console.log('OK: hall.test.mjs');
