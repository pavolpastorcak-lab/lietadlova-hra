// Pohľad zhora v režime stavania (S3b): v každom okne sú všetky miesta nad policou, sú od seba aspoň 64 px
// (od 1280×800 vyššie 96 px) a ťuk patrí najbližšiemu do V.tap px. Spustenie: node tests/buildView.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { camera, frame, outline, footprint, pick, target, project, closest } from '../src/three/build/view.js';

const json = (path) => JSON.parse(readFileSync(new URL(`../data/${path}.json`, import.meta.url)));
const cfg = json('port/builds'), { fov } = json('port/layout').camera, TRAY = 144, V = cfg.view;

assert.ok(V.pin >= 96 && V.pinMin >= 60 && V.tap >= 60, 'krúžok a polomer ťuku');
for (const [W, H] of [[1024, 600], [1024, 900], [1280, 800], [1600, 720], [1920, 1080]]) {
  const cam = camera(fov, W, H, frame(cfg, fov, W, H, TRAY));
  const at = Object.fromEntries(cfg.spots.map((s) => [s.id, project(cam, W, H, s.x, 0, s.z)]));
  for (const s of cfg.spots) {
    const [x, y] = at[s.id];
    assert.ok(x >= 0 && x <= W && y >= 0 && y <= H - TRAY, `${W}×${H}: miesto ${s.id} je nad policou (${x.toFixed(0)}, ${y.toFixed(0)})`);
  }
  const min = W >= 1280 && H >= 800 ? 96 : 64;
  const gaps = ['small', 'big'].map((size) => {
    const list = cfg.spots.filter((s) => s.size === size).map((s) => ({ id: s.id, at: at[s.id], free: true }));
    const gap = closest(list.map((p) => p.at));
    assert.ok(gap >= min, `${W}×${H}: ${size} miesta od seba ${gap.toFixed(0)} px, treba ${min}`);
    for (const p of list) {
      // ťuk v strede aj kúsok vedľa (menej ako polovica rozostupu) vyberie práve toto miesto
      for (const [dx, dy] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]]) assert.equal(pick([p.at[0] + dx, p.at[1] + dy], list, V.tap)?.id, p.id);
    }
    assert.equal(pick([W / 2, H - 1], list, V.tap), null, 'ďaleko od všetkých = nič');
    return gap.toFixed(0);
  });
  // Veľká postavená vec vedľa malého voľného miesta: celý krúžok patrí miestu, stred veci ju zdvihne.
  const ring = Math.round(Math.max(V.pinMin, Math.min(V.pin, closest(cfg.spots.filter((s) => s.size === 'small').map((s) => at[s.id])) - 4))) / 2;
  for (const [b, s] of [['b1', 's1'], ['b2', 's5'], ['b4', 's2'], ['b4', 's4'], ['b5', 's4'], ['b5', 's7'], ['b5', 's8']]) {
    const spot = (id) => cfg.spots.find((p) => p.id === id);
    const free = [{ id: s, at: at[s], free: true }], things = [{ id: b, at: at[b], poly: outline(cam, W, H, footprint(cfg, spot(b))) }];
    for (let a = 0; a < 16; a++) {
      const p = [at[s][0] + Math.cos((a * Math.PI) / 8) * (ring - 1), at[s][1] + Math.sin((a * Math.PI) / 8) * (ring - 1)];
      assert.equal(target(p, free, things, ring, V.tap)?.id, s, `${W}×${H}: ťuk v krúžku ${s} pri ${b}`);
    }
    if (Math.hypot(at[b][0] - at[s][0], at[b][1] - at[s][1]) > ring) assert.equal(target(at[b], free, things, ring, V.tap)?.id, b, `${W}×${H}: stred ${b}`);
  }
  console.log(`${W}×${H}: najbližšie malé ${gaps[0]} px, veľké ${gaps[1]} px, krúžok ozdoby ${ring * 2} px`);
}
console.log('buildView: OK');
