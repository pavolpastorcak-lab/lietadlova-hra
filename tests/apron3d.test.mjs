// Uvoľňovanie v 3D (C1) bez prehliadača: záber pre tri okná (celá plocha, mimo tlačidiel, vozidlá ≥70 px), rozloženie
// bez prekryvu, každé vozidlo trafiteľné, odchody bez stretnutia a mimo lietadla a vecí. node tests/apron3d.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as math from '../src/three/apron/math.js';
import * as leave from '../src/scenes/apron3d/leave.js';
import * as jam from '../src/scenes/apron/jam.js';
import * as board from '../src/scenes/apron/board.js';
import { makePlaneParts } from '../src/three/plane.js';
import { addLamps, addProps } from '../src/three/nature.js';
import { Geo } from '../src/three/geo.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = json('port/apron'), models = json('port/models'), layout = json('port/layout'), pal = json('port/palette');
const WINDOWS = [[1280, 800], [1600, 720], [1024, 900]];
const ANGLES = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12);
const LEVELS = Number(process.env.N) || 60;
const report = [];
const levelsOf = (tier, count) => Array.from({ length: count }, (_, s) => jam.generate(tier, 500 + s * 31, cfg));
const vehiclesOf = (level) => level.pieces.map((v) => {
  const lay = math.layout(v, cfg.place, level.cols);
  return { v, lay, boxes: math.boxes(lay) };
});

// Plocha: polomer od stredu po najvzdialenejší roh políčka, kvôli susedom (lietadlo, kužele, lampy).
const reachOf = (t) => (t.size / 2) * cfg.place.cell;
const west = cfg.place.x - reachOf(cfg.tiers.at(-1));
assert.ok(west > layout.stand.x + layout.stand.halfWidth, `plocha začína na x ${west.toFixed(1)}, za červenou čiarou stojiska`);

// 1) Záber: celá plocha každého stupňa na obrazovke pri 24 natočeniach, mimo tlačidiel; autá aspoň 70 px.
for (const [w, h] of WINDOWS) {
  const fit = math.fitView(cfg, w, h), rects = math.buttonRects(cfg, w, h);
  let smallest = Infinity;
  for (const tier of cfg.tiers) {
    const pts = math.envelope(cfg, tier.size, tier.cut), fit = math.fitView(cfg, w, h, tier);
    assert.equal(fit.dist, math.fitView(cfg, w, h).dist, 'vzdialenosť je rovnaká pre všetky stupne');
    for (const yaw of ANGLES) {
      const shot = math.shotOf(cfg, yaw, fit);
      for (const p of pts) {
        const s = math.screen(shot, p, w, h);
        assert.ok(s.x >= 0 && s.x <= w && s.y >= 0 && s.y <= h, `${w}×${h}: plocha ${tier.size} mimo obrazovky pri ${yaw.toFixed(2)} (${s.x.toFixed(0)}, ${s.y.toFixed(0)})`);
        assert.ok(!rects.some((r) => s.x > r.x0 && s.x < r.x1 && s.y > r.y0 && s.y < r.y1), `${w}×${h}: plocha pod tlačidlom`);
      }
    }
  }
  const big = cfg.tiers.at(-1);
  for (const yaw of ANGLES) {
    const shot = math.shotOf(cfg, yaw, fit);
    for (let x = 0; x < big.size; x++) {
      for (let y = 0; y < big.size; y++) {
        if (!jam.playable(big.size, big.cut, x, y)) continue;
        for (const dir of ['up', 'right']) {
          const b = math.boxes(math.layout({ cells: [[x, y]], dir, kind: 'car' }, cfg.place, big.size))[0];
          const r = math.screenBounds(shot, b, w, h);
          smallest = Math.min(smallest, Math.max(r.x1 - r.x0, r.y1 - r.y0));
        }
      }
    }
  }
  assert.ok(smallest >= 70, `${w}×${h}: najmenšie auto ${smallest.toFixed(0)} px`);
  report.push(`${w}×${h}: vzdialenosť ${fit.dist.toFixed(1)} m, posun ${math.fitView(cfg, w, h, cfg.tiers[0]).shift} až ${fit.shift} px, najmenšie auto ${smallest.toFixed(0)} px`);
}

// 2) Stojace vozidlá sa neprekrývajú (ani zaoblený vláčik) a každé sa dá trafiť aspoň z jedného natočenia.
const [W, H] = WINDOWS[0], fit = math.fitView(cfg, W, H);
let hidden = 0;
cfg.tiers.forEach((tier, ti) => {
  levelsOf(tier, LEVELS).forEach((level, s) => {
    const list = vehiclesOf(level);
    list.forEach((a, i) => list.slice(i + 1).forEach((b) => {
      assert.ok(!a.boxes.some((p) => b.boxes.some((q) => leave.overlap(p, q, 0.05))), `stupeň ${ti}, level ${s}: prekryv ${a.v.kind} a ${b.v.kind}`);
    }));
    if (s >= 12) return;
    list.forEach((vehicle, i) => {
      const base = math.seen(math.shotOf(cfg, cfg.camera.yaw, fit), list, i, W, H);
      if (base.share) return;
      hidden++;
      assert.ok(ANGLES.some((yaw) => math.seen(math.shotOf(cfg, yaw, fit), list, i, W, H).share >= 0.3), `stupeň ${ti}, level ${s}: ${vehicle.v.kind} sa nedá vidieť`);
    });
  });
});
report.push(`zakrytých pri základnom natočení (12 levelov na stupeň): ${hidden}`);

// 3) Odchody: celé riešenie v rýchlom slede, nikdy sa nestretnú a nevrazia do lietadla ani vecí na stojisku.
const solid = [];
const things = new Geo();
addLamps(things, layout, pal, [], []);
addProps(things, layout, pal);
const push = (geo, place) => {
  const a = geo.attributes.position.array;
  for (let i = 0; i < a.length; i += 3) { const p = place(a[i], a[i + 1], a[i + 2]); if (p[1] > 0.5 && p[1] < 2.6) solid.push(p); }
};
push(things.build(), (x, y, z) => [x, y, z]);
for (const P of models) {
  const kit = makePlaneParts(P, pal), homeZ = layout.stand.noseZ + P.length * (P.wing.at + 0.07);
  push(kit.geo, (x, y, z) => [layout.stand.x - x, math.GROUND + y, homeZ - z]);   // ako three/hero.js pri stojisku
}
const inside = (b, [x, , z]) => {
  const s = Math.sin(b.ry), c = Math.cos(b.ry), dx = x - b.x, dz = z - b.z;
  return Math.abs(dx * s + dz * c) < b.l / 2 && Math.abs(dx * c - dz * s) < b.w / 2;
};
let waited = 0, longest = 0, moves = 0;
[0, 3, 5, 7].forEach((ti) => {
  levelsOf(cfg.tiers[ti], 12).forEach((level, s) => {
    const b = board.createBoard(level), deps = [], left = new Set(b.pieces);
    const lays = new Map(b.pieces.map((v) => [v, math.layout(v, cfg.place, level.cols)]));
    let now = 0;
    while (b.pieces.length) {
      const free = board.movable(b), v = free[(s + b.pieces.length) % free.length];
      board.remove(b, v); left.delete(v);
      const dep = leave.schedule(cfg, leave.departure(cfg, lays.get(v), level.cols), deps.filter((d) => d.start + d.duration > now), now);
      waited = Math.max(waited, dep.start - now);
      longest = Math.max(longest, dep.duration);
      moves++;
      deps.push(dep);
      now += 0.15;   // dieťa ťuká rýchlo
    }
    const end = Math.max(...deps.map((d) => d.start + d.duration));
    for (let t = 0; t <= end; t += 0.04) {
      const flying = deps.filter((d) => t >= d.start && t < d.start + d.duration).map((d) => leave.framesAt(d, t - d.start).filter((x) => x.scale > 0.3));
      flying.forEach((mine, i) => {
        flying.slice(i + 1).forEach((other) => assert.ok(!mine.some((p) => other.some((q) => leave.overlap(p, q, 0.3))), `stupeň ${ti}, level ${s}: stretli sa v čase ${t.toFixed(2)}`));
        mine.forEach((box) => assert.ok(!solid.some((p) => inside(box, p)), `stupeň ${ti}, level ${s}: ${box.type} vrazil do lietadla alebo vecí pri ${box.x.toFixed(1)}, ${box.z.toFixed(1)}`));
      });
    }
  });
});
assert.ok(longest < 4, `odchod trvá najviac ${longest.toFixed(1)} s`);
report.push(`${moves} odchodov: najdlhší ${longest.toFixed(1)} s, najdlhšie čakanie na voľnú dráhu ${waited.toFixed(1)} s`);

// 4) Náraz zablokovaného: pohne sa a vráti, nikdy nie do prekážky.
for (const gap of [0, 1, 3]) {
  const far = Math.max(...Array.from({ length: 30 }, (_, i) => leave.bumpAt(cfg, gap, (i / 30) * cfg.drive.bumpSec)));
  assert.ok(far > 0.2 && far <= Math.min(cfg.drive.bumpMax, gap * cfg.place.cell + 0.31), `náraz pri medzere ${gap}: ${far.toFixed(2)} m`);
  assert.equal(leave.bumpAt(cfg, gap, cfg.drive.bumpSec + 0.1), 0);
}

console.log(report.join('\n'));
console.log('OK apron3d');
