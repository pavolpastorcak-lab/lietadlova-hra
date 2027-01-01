// Kontrola kufrov röntgenom (D4) v Node: node tests/xray.test.mjs
// Dáta, zostavenie úloh (riešiteľnosť, viditeľnosť, poradie, determinizmus), pravidlá pustenia a hlasy.
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { readVoice } from './voiceFiles.mjs';

const src = (p) => new URL(`../${p}`, import.meta.url);
const json = (p) => JSON.parse(readFileSync(src(p), 'utf8'));
const x = await import(src('src/systems/xray.js'));
const s = await import(src('src/systems/xrayShapes.js'));
const cfg = json('data/hall/xray.json'), items = json('data/hall/items.json');
const lib = x.library(items);
const bad = (id) => !!lib.get(id).def.bad;
const rowList = (task) => task.items.map((o) => ({ ...o, shape: lib.get(o.id).shape }));

// 1) Dáta prejdú kontrolou a poškodené nie.
x.check(cfg, items);
const broken = (change, what) => {
  const c = structuredClone(cfg), i = structuredClone(items);
  change(c, i);
  assert.throws(() => x.check(c, i), what);
};
broken((c) => delete c.layout.bin, /layout\.bin/);
broken((c) => delete c.camera.px, /camera\.px/);
broken((c) => delete c.timing.helpSec, /helpSec/);
broken((c) => { c.levels[0].from = 1; }, /levels/);
broken((c) => { c.levels[0].items = [4, 12]; }, /items/);
broken((c) => { c.similar = [['flasa', 'nic']]; }, /similar/);
broken((c, i) => { i.items[0].body = [['rrect', 'c', -200, -20, 400, 40, 4]]; }, /rozmery/);
broken((c, i) => { i.items[1].id = i.items[0].id; }, /rovnakým/);
broken((c, i) => i.items.forEach((d) => delete d.find), /hľadanie/);
assert.throws(() => s.part(['hviezda', 'c', 0]), /neznámy diel/);

// 2) Veci: aspoň 8 zakázaných a 12 povolených; farba neprezrádza, čo je zakázané (skupiny sa odtieňmi prekrývajú).
const hsv = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: max ? d / max : 0, v: max };
};
const forbidden = items.items.filter((d) => d.bad), allowed = items.items.filter((d) => !d.bad);
assert.ok(forbidden.length >= 8 && allowed.length >= 12);
const near = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
for (const d of items.items) assert.ok(hsv(d.c).s >= 0.45 && hsv(d.c).v >= 0.6, `${d.id}: farba nie je pestrá`);
for (const d of forbidden) assert.ok(allowed.some((a) => near(hsv(a.c).h, hsv(d.c).h) <= 25), `${d.id}: povolená vec podobnej farby chýba`);
for (const d of allowed) assert.ok(forbidden.some((a) => near(hsv(a.c).h, hsv(d.c).h) <= 50), `${d.id}: zakázaná vec podobnej farby chýba`);

// 3) Úlohy: 2000 semienok na každú úroveň.
const S = cfg.layout.screen, N = 2000;
let worst = 0, took = performance.now();
for (const row of cfg.levels) {
  let fallbacks = 0, total = 0;
  const seen = { bad: 0, ok: 0, find: 0 };
  for (let seed = 1; seed <= N; seed++) {
    const order = x.kinds(cfg, seed, row.from);
    assert.equal(order.length, x.BAGS);
    assert.equal(order[0], 'bad', 'prvý kufor vždy s prekvapením');
    assert.ok(order.filter((k) => k === 'find').length <= 1);
    order.forEach((k, i) => { assert.ok(row.kinds.includes(k)); assert.ok(!(k === 'ok' && order[i - 1] === 'ok'), 'dve ok po sebe'); });
    const bagNo = seed % x.BAGS;
    const task = x.bagTask(cfg, lib, seed, bagNo, row.from);
    total++; seen[task.kind]++;
    if (task.fallback) fallbacks++;
    assert.equal(task.kind, order[bagNo]);
    const ids = task.items.map((o) => o.id);
    assert.equal(new Set(ids).size, ids.length, 'vec sa neopakuje');
    assert.ok(ids.length >= row.items[0] && ids.length <= row.items[1], `počet vecí ${ids.length}`);
    const nBad = ids.filter(bad).length;
    if (task.kind === 'bad') assert.ok(nBad >= row.bad[0] && nBad <= row.bad[1], `zakázaných ${nBad}`);
    else assert.equal(nBad, 0);
    if (task.kind === 'find') assert.ok(ids.includes(task.target) && lib.get(task.target).def.find);
    else assert.equal(task.target, null);
    const list = rowList(task);
    list.forEach((o, i) => {
      const e = s.extent(o.shape, o.a);
      assert.ok(o.x + e.x0 >= 0 && o.x + e.x1 <= S.w && o.y + e.y0 >= 0 && o.y + e.y1 <= S.h, `${o.id} mimo obrazovky`);
      const need = bad(o.id) || o.id === task.target ? row.see : row.others;
      assert.ok(s.visible(list, i) >= (task.fallback ? 0.99 : need), `${o.id} zakrytá (${s.visible(list, i).toFixed(2)} < ${need})`);
    });
    // riešiteľnosť: postupným brákaním zhora sa dá každá zakázaná a hľadaná vec chytiť prstom
    const rest = list.map((o) => ({ ...o }));
    for (const i of x.helpTargets(lib, task, rest)) {
      if (i === 'go') continue;
      const p = s.freePoint(rest, i);
      assert.ok(p, `${rest[i].id} sa nedá chytiť`);
      assert.equal(s.pickAt(rest, p[0], p[1]), i);
      rest[i].gone = true;
    }
    if (task.kind !== 'find') assert.equal(x.goResult(lib, rest), 'done');
  }
  assert.ok(fallbacks / total < 0.01, `úroveň ${row.from}: záložné rozloženie ${((100 * fallbacks) / total).toFixed(1)} %`);
  for (const k of row.kinds) assert.ok(seen[k] > 0, `úroveň ${row.from}: druh ${k} nikdy`);
  worst = Math.max(worst, fallbacks / total);
}
took = performance.now() - took;
// determinizmus a záložná mriežka
assert.deepEqual(x.bagTask(cfg, lib, 77, 2, 31), x.bagTask(cfg, lib, 77, 2, 31));
assert.notDeepEqual(x.bagTask(cfg, lib, 77, 0, 0), x.bagTask(cfg, lib, 78, 0, 0));
const hard = { ...cfg, tries: 0 };
for (let seed = 1; seed <= 200; seed++) {
  const task = x.bagTask(hard, lib, seed, 0, 40);
  assert.ok(task.fallback);
  assert.ok(rowList(task).every((o, i, list) => s.visible(list, i) === 1), 'mriežka sa prekrýva');
}
assert.deepEqual(x.owners(9, 14), x.owners(9, 14));
assert.equal(new Set(x.owners(9, 4)).size, 3);
assert.deepEqual([0, 2, 3, 6, 10, 20, 30, 40, 999].map((n) => x.levelFor(cfg, n).from), [0, 0, 3, 6, 10, 20, 30, 40, 40]);

// 4) Pustenie veci, tlačidlo, pomoc, pritiahnutie na obrazovku.
const L = cfg.layout, mid = (r) => [r.x + r.w / 2, r.y + r.h / 2];
const drop = (kind, target, id, at) => x.dropResult(L, { kind, target }, lib.get(id).def, ...at);
assert.equal(drop('bad', null, 'noznice', mid(L.bin)), 'binned');
assert.equal(drop('bad', null, 'macko', mid(L.bin)), 'mistake');
assert.equal(drop('ok', null, 'macko', mid(L.bin)), 'mistake');
assert.equal(drop('find', 'macko', 'macko', mid(L.owner)), 'given');
assert.equal(drop('find', 'macko', 'macko', mid(L.bubble)), 'given');
assert.equal(drop('find', 'macko', 'lopta', mid(L.owner)), 'mistake');
assert.equal(drop('find', 'macko', 'macko', mid(L.bin)), 'mistake');
for (const id of ['noznice', 'macko']) {
  assert.equal(drop('bad', null, id, mid(L.screen)), 'stay');
  assert.equal(drop('bad', null, id, mid(L.owner)), 'stay');
  assert.equal(drop('bad', null, id, [10, 790]), 'stay');
}
const two = [{ id: 'macko' }, { id: 'noznice' }, { id: 'pilka' }];
assert.equal(x.goResult(lib, two), 'mistake');
assert.equal(x.goResult(lib, [two[0], { ...two[1], gone: true }, { ...two[2], gone: true }]), 'done');
assert.deepEqual(x.helpTargets(lib, { kind: 'bad' }, two), [1, 2]);
assert.deepEqual(x.helpTargets(lib, { kind: 'bad' }, [two[0]]), ['go']);
assert.deepEqual(x.helpTargets(lib, { kind: 'find', target: 'macko' }, two), [0]);
for (const [px, py] of [[-500, -500], [5000, 5000], [400, -90]]) {
  const shape = lib.get('pilka').shape, pose = { a: 0.25, ...x.clampPose(S, shape, { x: px, y: py, a: 0.25 }) };
  const e = s.extent(shape, pose.a);
  assert.ok(pose.x + e.x0 >= 0 && pose.x + e.x1 <= S.w && pose.y + e.y0 >= 0 && pose.y + e.y1 <= S.h);
}
// Prst: vrchná vec vyhráva, vedľa obrysu chytí najbližšiu, ďaleko nič.
const stack = [{ shape: lib.get('lopta').shape, x: 200, y: 200, a: 0 }, { shape: lib.get('jablko').shape, x: 210, y: 215, a: 0 }];
assert.equal(s.pickAt(stack, 210, 215), 1);
assert.equal(s.pickAt(stack, 200, 140), 0);
assert.equal(s.pickAt(stack, 200, 70), 0, 'kúsok vedľa');
assert.equal(s.pickAt(stack, 600, 450), -1);

// 5) Obdĺžniky a kruhy rozloženia sa neprekrývajú (koleso, kôš, majiteľ, tlačidlo, lampa, obrazovka).
const boxes = { screen: L.screen, bin: L.bin, owner: L.owner, home: { x: 15, y: 15, w: 110, h: 110 } };   // domov: ui/hall/layer.js
for (const k of ['go', 'lamp']) boxes[k] = { x: L[k].x - L[k].r, y: L[k].y - L[k].r, w: 2 * L[k].r, h: 2 * L[k].r };
const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
const names = Object.keys(boxes);
names.forEach((a, i) => names.slice(i + 1).forEach((b) => assert.ok(apart(boxes[a], boxes[b]), `${a} sa prekrýva s ${b}`)));
for (const [name, b] of Object.entries(boxes)) assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1280 && b.y + b.h <= 800, `${name} mimo hry`);
assert.ok(apart(L.bubble, L.screen) && apart(L.bubble, boxes.lamp) && apart(L.bubble, L.bin) && apart(L.bubble, boxes.home));

// Kamera: v troch pomeroch strán okna sa bod obrazovky premietne presne tam, kde ho čaká dotyk.
const cam = await import(src('src/three/hall/xrayMath.js'));
const { frameOf, project } = await import(src('src/three/hall/math.js'));
const corners = [L.screen, L.bin, L.owner].flatMap((r) => [[r.x, r.y], [r.x + r.w, r.y + r.h]]);
for (const [w, h] of [[1280, 800], [1600, 720], [1024, 900]]) {
  const view = cam.stationCam(cfg.camera, w, h), f = frameOf(w, h);
  for (const [gx, gy] of corners) for (const lift of [0, cfg.camera.lift]) {
    const p = project(view, cam.planePoint(cfg.camera, gx, gy, lift), w, h);
    assert.ok(Math.hypot(p.x - (f.x + gx * f.k), p.y - (f.y + gy * f.k)) < 1, `${w}×${h}: bod ${gx},${gy} sa premietol na ${p.x.toFixed(1)},${p.y.toFixed(1)}`);
  }
}

// Kôš: to, čo z neho vidno, je presne plocha na pustenie; celý v hre, nedotýka sa tlačidla ani majiteľa.
{
  const spot = cam.binSpot(cfg), pts = cam.binOutline(cfg.camera, spot), B = L.bin;
  const x0 = Math.min(...pts.map((p) => p.x)), x1 = Math.max(...pts.map((p) => p.x)), y0 = Math.min(...pts.map((p) => p.y)), y1 = Math.max(...pts.map((p) => p.y));
  const seen = `kôš je vidno na ${[x0, x1, y0, y1].map(Math.round).join(', ')}`;
  assert.ok(Math.max(Math.abs(x0 - B.x), Math.abs(x1 - B.x - B.w), Math.abs(y0 - B.y), Math.abs(y1 - B.y - B.h)) < 3, `${seen}, plocha je iná`);
  assert.ok(B.w >= 96 && B.h >= 96 && x1 <= 1276 && y1 <= 800, `${seen}: malý alebo odrezaný`);
  assert.ok(x0 >= L.owner.x + L.owner.w + 6, `${seen}: dotýka sa majiteľa`);
  const near = Math.hypot(Math.max(x0 - L.go.x, 0, L.go.x - x1), Math.max(y0 - L.go.y, 0, L.go.y - y1));
  assert.ok(near >= L.go.r + 12, `${seen}: dotýka sa zeleného tlačidla (${Math.round(near - L.go.r)} px)`);
}

// 3D vec v ruke má ten istý obrys ako vec v röntgene a najviac 1 200 trojuholníkov.
const THREE = await import(src('src/three/three.js'));
const { itemGeometry } = await import(src('src/three/hall/xrayItem.js'));
let most = 0;
for (const { shape } of lib.values()) {
  const geo = itemGeometry(shape), mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  geo.computeBoundingBox();
  const b = geo.boundingBox, o = shape.box;
  assert.ok(Math.max(Math.abs(b.min.x - o.x0), Math.abs(b.max.x - o.x1), Math.abs(b.min.y + o.y1), Math.abs(b.max.y + o.y0)) < 3, `${shape.id}: iný rozmer 3D veci`);
  const ray = new THREE.Raycaster(), ahead = new THREE.Vector3(0, 0, -1);
  const missed = shape.samples.filter(([x, y]) => !ray.set(new THREE.Vector3(x, -y, 500), ahead) && !ray.intersectObject(mesh).length).length;
  assert.ok(missed <= shape.samples.length * 0.02, `${shape.id}: 3D vec nepokrýva ${missed} z ${shape.samples.length} bodov obrysu`);
  most = Math.max(most, (geo.index ? geo.index.count : geo.attributes.position.count) / 3);
}
assert.ok(most <= 1200, `vec v ruke má ${most} trojuholníkov`);


// 6) Hlasy: každý pokyn kontroly je v data/voice/ a má nahrávku; hľadať sa dá len vec s hlasom.
const voice = readVoice();
const keys = ['st_security', 'st_xray_go', 'st_xray_ok', 'st_xray_help', ...items.items.filter((d) => d.find).map((d) => `find_${d.id}`)];
for (const key of keys) assert.ok(voice[key] && existsSync(src(`assets/audio/${voice[key].file}`)), `chýba hlas ${key}`);

// 7) Hlasy si neskáču do reči: ďalší začne až po dohraní, z čakajúcich ostane najnovší, zahodený nezaznie.
const { voiceQueue } = await import(src('src/scenes/hall/xrayVoice.js'));
const played = [], ends = [];
const play = (key) => new Promise((r) => { played.push(key); ends.push(r); });
const next = async () => { ends.shift()(); await new Promise((r) => setImmediate(r)); };
const queue = voiceQueue(play('prvy'), play);
queue.say('a');
queue.say('b');
assert.deepEqual(played, ['prvy'], 'hlas skočil do reči');
await next();
assert.deepEqual(played, ['prvy', 'b']);
queue.say('c');
queue.drop();
await next();
assert.ok(played.length === 2 && !queue.busy, 'zahodený hlas zaznel');
console.log(`OK: xray.test.mjs (záložné rozloženie najviac ${(100 * worst).toFixed(2)} %, ${(took / (N * cfg.levels.length)).toFixed(1)} ms/úloha, vec v ruke najviac ${most} trojuholníkov)`);
