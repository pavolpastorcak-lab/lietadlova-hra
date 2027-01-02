// Vlajky a výplata v 3D (H2): dáta, zábery a plochy na ťuk pre tri lietadlá a tri okná, spoločné pravidlá kvízu
// a výplaty. Bez prehliadača. Spustenie: node tests/arrival.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.fetch = async (url) => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL(`../${String(url).replace('./', '')}`, import.meta.url), 'utf8')) });

const math = await import('../src/three/arrival/math.js');
const { inBox, project } = await import('../src/three/boarding/math.js');
const { frameOf } = await import('../src/three/hall/math.js');

const cfg = json('port/arrival'), models = json('port/models'), stand = json('port/layout').stand;
const icons = json('icons'), text = json('airport').landing.countryText, flagDefs = json('flags').flags;
const WINDOWS = [[1280, 800], [1600, 720], [1024, 900]];
const FOV = 42;

math.check(cfg);
const broken = (change, what) => { const c = structuredClone(cfg); change(c); assert.throws(() => math.check(c), what); };
broken((c) => { delete c.winner.height; }, /winner\.height/);
broken((c) => { c.flags.mast = c.flags.height; }, /flags\.mast/);
broken((c) => { delete c.budget.hide; }, /budget\.hide/);
broken((c) => { delete c.coins.colors.face; }, /coins\.colors\.face/);
broken((c) => { c.planes.vrabcek.mast = c.flags.height; }, /planes\.vrabcek\.mast/);

// Herné px bodu sveta.
const at = (shot, p, w, h) => {
  const s = project(shot, p, w, h), f = frameOf(w, h);
  return { x: (s.x - f.x) / f.k, y: (s.y - f.y) / f.k };
};
const onScreen = (pt, w, h, what) => {
  const f = frameOf(w, h), x = f.x + pt.x * f.k, y = f.y + pt.y * f.k;
  assert.ok(x >= 0 && x <= w && y >= 0 && y <= h, `${what}: ${Math.round(x)},${Math.round(y)} mimo okna ${w}×${h}`);
};
const rect = (b) => ({ x0: b.x - b.w / 2, x1: b.x + b.w / 2, y0: b.y - b.h / 2, y1: b.y + b.h / 2 });
const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const c = icons.counter;
const corners = { domček: { x0: 0, y0: 0, x1: 125, y1: 125 }, počítadlo: { x0: c.x, y0: c.y, x1: c.x + c.w, y1: c.y + c.h } };

// Karta letu (M3) vo výplate: herné px, rovnako vo všetkých oknách.
const K = cfg.card, card = { x0: K.x - K.w / 2, x1: K.x + K.w / 2, y0: K.y, y1: K.y + K.h };
for (const [what, r] of Object.entries(corners)) assert.equal(overlap(card, r), 0, `karta letu cez ${what}`);

const report = [];
for (const P of models) {
  for (const [w, h] of WINDOWS) {
    for (const n of [4, 1]) {
      const slots = math.flagSlots(P, stand, cfg, n), shot = math.flagShot(P, stand, cfg, slots, FOV, w, h);
      const zones = slots.map((s) => math.flagZone(shot, s, cfg, w, h));
      zones.forEach((z, i) => {
        assert.ok(z.w >= cfg.flags.hitW && z.h >= 96, `${P.id} ${w}×${h}: plocha vlajky ${Math.round(z.w)}×${Math.round(z.h)}`);
        for (const p of math.clothCorners(slots[i], cfg)) onScreen(at(shot, p, w, h), w, h, `${P.id} látka ${i}`);
        onScreen(at(shot, [slots[i].x, math.GROUND, slots[i].z], w, h), w, h, `${P.id} päta stožiara ${i}`);
        assert.ok(!inBox(z, 70, 70), `${P.id} ${w}×${h}: vlajka ${i} nesmie byť pod domčekom`);
        if (i) assert.equal(overlap(rect(zones[i - 1]), rect(z)), 0, `${P.id} ${w}×${h}: plochy vlajok ${i - 1} a ${i} sa prekrývajú`);
        if (i) assert.ok(z.x > zones[i - 1].x, 'vlajky zľava doprava');
      });
      // Lietadlo je celé nad radom vlajok a vlajky stoja v dolnej časti záberu.
      const scr = (p) => at(shot, p, w, h);
      const plane = [...math.planePoints(P, stand), [stand.x, math.GROUND, stand.noseZ], [stand.x, math.GROUND, stand.noseZ + P.length * 0.7]].map(scr);
      const top = Math.min(...slots.flatMap((s) => math.clothCorners(s, cfg).map((p) => scr(p).y)));
      if (n === 4) {
        const bottom = Math.max(...plane.map((p) => p.y));
        assert.ok(top > bottom, `${P.id} ${w}×${h}: vlajky (${Math.round(top)}) zakrývajú lietadlo (${Math.round(bottom)})`);
        assert.ok(top > 440, `${P.id} ${w}×${h}: rad vlajok je príliš vysoko (${Math.round(top)})`);
      }
      else {   // jediná vlajka (Bratislava) je veľká a lietadlo nad ňou ostáva vidno
        const wide = math.clothCorners(slots[0], cfg).map((p) => scr(p).x);
        assert.ok(Math.max(...wide) - Math.min(...wide) >= 340, `${P.id} ${w}×${h}: jediná vlajka je malá`);
        assert.ok(Math.max(...plane.map((p) => p.y)) - top <= 60, `${P.id} ${w}×${h}: jediná vlajka zakrýva lietadlo`);
      }
      if (n === 4) report.push(`${P.id} ${w}×${h}: vlajka ${Math.round(Math.min(...zones.map((z) => z.w)))} px`);
    }
    // Správna vlajka vpredu aj s názvom pod ňou je celá na obrazovke.
    const slots = math.flagSlots(P, stand, cfg, 4), shot = math.flagShot(P, stand, cfg, slots, FOV, w, h);
    for (const id of Object.keys(flagDefs)) {
      const aspect = id === 'flag_ch' ? 1 : 1.5;
      for (const p of math.winnerCorners(shot, cfg, aspect, w, h, 1 + cfg.flags.pulse)) onScreen(at(shot, p, w, h), w, h, `${P.id} ${w}×${h} víťazná ${id}`);
    }
    const nameEnd = cfg.winner.y + cfg.winner.height / 2 + text.gap + text.size;
    onScreen({ x: cfg.winner.x, y: nameEnd }, w, h, 'názov krajiny');
    for (const slot of slots) {
      const down = math.loweredCorners(slot, cfg, math.clothCorners(slot, cfg), 1);
      assert.ok(Math.min(...down.map((p) => at(shot, p, w, h).y)) >= nameEnd, `${P.id} ${w}×${h}: spustená vlajka zasahuje pod názov`);
    }
    const one = math.flagSlots(P, stand, cfg, 1), single = math.flagShot(P, stand, cfg, one, FOV, w, h);
    const low = Math.max(...math.clothCorners(one[0], cfg).map((p) => at(single, p, w, h).y));
    onScreen({ x: cfg.winner.x, y: low + text.gap + text.size }, w, h, `${P.id} názov pod jedinou vlajkou`);
    // Mince v kôpke sa do seba nezarezávajú (ani pri pulze).
    const spots = math.pileCoins(P, stand, cfg, 1, 8), size = 2 * cfg.coins.radius * (1 + cfg.coins.pulse);
    spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => {
      const flat = Math.hypot(a[0] - b[0], a[2] - b[2]), up = Math.abs(a[1] - b[1]);
      assert.ok(Math.hypot(flat, up * (1 + cfg.coins.pulse)) >= size - 1e-6, `mince sa prekrývajú (${flat.toFixed(2)}, ${up.toFixed(2)})`);
    }));

    const coin = math.coinShot(P, stand, cfg, FOV, w, h);
    for (const p of math.planePoints(P, stand)) assert.ok(at(coin, p, w, h).y >= card.y1, `${P.id} ${w}×${h}: karta letu cez lietadlo`);
    for (const count of [2, 5, 8]) {
      const piles = [-1, 1].map((side) => math.pileCoins(P, stand, cfg, side, count));
      const zones = piles.map((spots) => math.pileZone(coin, spots, cfg, w, h));
      zones.forEach((z, i) => {
        assert.ok(z.w >= 96 && z.h >= 96, 'plocha kôpky aspoň 96 px');
        for (const p of piles[i]) onScreen(at(coin, p, w, h), w, h, `${P.id} minca`);
        const num = at(coin, math.numberPoint(piles[i], cfg), w, h), half = cfg.text.number / 2;
        const box = { x0: num.x - 60, x1: num.x + 60, y0: num.y - half, y1: num.y + half };
        onScreen(num, w, h, 'číslo kôpky');
        assert.equal(overlap(box, card), 0, `${P.id} ${w}×${h} ${count} mincí: číslo pod kartou letu (${Math.round(box.y0)})`);
        assert.equal(overlap(rect(z), card), 0, `${P.id} ${w}×${h} ${count} mincí: kôpka pod kartou letu`);
        for (const [what, r] of Object.entries(corners)) {
          assert.equal(overlap(box, r), 0, `${P.id} ${w}×${h} ${count} mincí: číslo cez ${what}`);
          assert.equal(overlap(rect(z), r), 0, `${P.id} ${w}×${h} ${count} mincí: kôpka cez ${what}`);
        }
      });
      assert.equal(overlap(rect(zones[0]), rect(zones[1])), 0, `${P.id} ${w}×${h} ${count} mincí: kôpky sa prekrývajú`);
    }
    // Kam mince letia: bod pred kamerou na mieste ikony počítadla.
    const target = math.atScreen(coin, c.x + c.coinX, c.y + c.h / 2, coin.dist * cfg.coins.depth, w, h);
    const back = at(coin, target, w, h);
    assert.ok(Math.abs(back.x - c.x - c.coinX) < 0.5 && Math.abs(back.y - c.y - c.h / 2) < 0.5, 'mince letia na ikonu počítadla');
  }
}

// --- Kvíz: priebeh s falošnými hodinami ---
const { createQuiz, buildOptions, hasQuiz, countryLabel } = await import('../src/scenes/landing/rules.js');
const Q = json('economy').quiz;
let clock = 0;
const timers = new Set(), log = [];
const env = {
  dest: { id: 'par', flag: 'flag_fr' }, keys: ['flag_de', 'flag_fr', 'flag_it'],
  delay: (ms, fn) => { const t = { at: clock + ms, fn, remove: () => timers.delete(t) }; timers.add(t); return t; },
  now: () => clock, play: async (k) => { log.push(k); }, stopVoice: () => log.push('stop'),
  view: { show: () => log.push('show'), wrong: (k) => log.push(`wrong ${k}`), right: (k) => log.push(`right ${k}`), pulse: (k) => log.push(`pulse ${k}`) },
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const quiz = createQuiz(env, { ...Q, maxWaitMs: 5, gapMs: 1 });
quiz.tap('flag_fr');
assert.equal(quiz.done, false, 'pred ukázaním vlajok sa ťuk nepočíta');
quiz.start();
await wait(30);
assert.ok(quiz.ready && log.includes('show') && log.includes('quiz_flag'));
quiz.tap('flag_de');
quiz.tap('flag_de');
assert.equal(log.filter((l) => l === 'wrong flag_de').length, 1, 'zlá vlajka sa zatrasie raz');
assert.equal(quiz.firstTry, false);
quiz.tap('flag_fr');
quiz.tap('flag_it');
assert.ok(quiz.done && log.includes('right flag_fr') && !log.includes('wrong flag_it'));
assert.equal(quiz.next({ x: 640, y: 400 }), false, 'hneď po správnej ešte nie');
clock += Q.tapAfterMs + 1;
assert.equal(quiz.next({ x: 70, y: 70 }), false, 'domček nie je ťuk ďalej');
assert.equal(quiz.next({ x: 640, y: 400 }), true);
assert.equal(quiz.next({ x: 640, y: 400 }), false, 'ďalej len raz');
quiz.stop();
assert.equal(createQuiz({ ...env, missed: true }, Q).firstTry, false, 'po zlej v 3D ostane bez bonusu aj v 2D');
assert.equal(hasQuiz({ id: 'bts', flag: 'flag_sk' }, () => true), false);
assert.equal(countryLabel({ countryName: { intl: 'France', local: 'France' } }), 'France');
const dests = json('destinations');
for (const d of dests) assert.equal(new Set(buildOptions(d, dests, Q)).size, Q.options, `možnosti pre ${d.id}`);
// Podobné vlajky (W3: SK/SI/RU a dve britské; W4: Nórsko/Island a Uganda/Nemecko; W5: Kanada/Rakúsko) sa k sebe nikdy neponúknu, ani z jednej strany.
assert.deepEqual(Q.alike, [['flag_sk', 'flag_si', 'flag_ru'], ['flag_gb', 'flag_gb_sct'], ['flag_no', 'flag_is'], ['flag_ug', 'flag_de'], ['flag_ca', 'flag_at']]);
for (const d of dests) for (let n = 0; n < 200; n++) {
  const o = buildOptions(d, dests, Q), group = Q.alike.find((g) => g.includes(d.flag));
  assert.equal(new Set(o).size, Q.options, `${d.id}: dosť možností`);
  if (group) assert.deepEqual(o.filter((k) => group.includes(k)), [d.flag], `${d.id}: podobná vlajka v ponuke`);
}

// --- Výplata: jediný zápis pri vstupe, počítadlo dobehne na presný súčet ---
const save = await import('../src/systems/save.js');
const rules = await import('../src/scenes/payout/rules.js');
for (const amount of [1, 7, 23, 100]) {
  for (const n of [1, 3, 12]) assert.equal(Array.from({ length: n }, (_, i) => rules.part(amount, i, n)).reduce((a, b) => a + b, 0), amount);
  assert.ok(rules.coinsIn(amount) >= 2 && rules.coinsIn(amount) <= 8);
}
assert.deepEqual(rules.piles({ base: 0, tip: 4 }), [{ id: 'tip', amount: 4 }], 'nulová kôpka nie je');
const list = rules.piles({ base: 12, tip: 5 }), sum = rules.tally(100, list);
sum.add(3);
assert.equal(sum.landed(), false);
assert.equal(sum.landed(), true);
assert.equal(sum.shown, 117);

// --- Karta letu (M3): čas, ručičky a úsek z dlhu (aj po zatvorení hry, keď scéna nedostane argumenty) ---
const leg = await import('../src/scenes/payout/leg.js');
leg.check(K);
assert.throws(() => leg.check({ ...K, maxKmh: 0 }), /card\.maxKmh/);
assert.throws(() => leg.check(undefined), /card\.x/);
assert.deepEqual(json('planes').map((p) => p.kmh), [300, 830, 900, 400]);
const time = (km, kmh) => leg.label(leg.minutes(km, kmh, K));
assert.deepEqual([time(350, 300), time(350, 900), time(6250, 300), time(6250, 900)], ['1 h 30 min', '45 min', '21 h 10 min', '7 h 15 min']);
assert.equal(leg.label(120), '2 h');
assert.deepEqual(leg.hands(130), { hour: 65, minute: 60 });
assert.deepEqual(leg.hands(1270), { hour: 275, minute: 60 }, '21 h 10 min ukazuje ako 9:10');
assert.equal(leg.needle(0, K), K.sweep.from);
assert.equal(leg.needle(5000, K), K.sweep.to);
assert.equal(leg.info(null, 500, 300, K), null);
assert.equal(leg.info({ from: 'bts', to: 'bts' }, 0, 300, K), null, 'bez vzdialenosti karta nie je');

const data = await import('../src/systems/data.js');
data.collect({ cache: { json: { get: (key) => json(key) } } });
save.load(Object.fromEntries(['planes', 'flights', 'economy', 'destinations'].map((k) => [k, data.get(k)])));
const trip = await import('../src/systems/trip.js');
save.get().location = 'bts';
assert.ok(trip.land({ from: 'bts', to: 'lon', passengers: 4, smiles: 2 }));
assert.deepEqual(rules.enter({}).leg, { from: 'bts', to: 'lon' }, 'úsek z dlhu, nie z argumentov');
assert.equal(rules.enter({}).leg, null, 'druhý vstup bez letu nemá kartu');

console.log(report.join('\n'));
console.log('OK: 3D vlajky a výplata.');
