// Pristátie: brzdenie sa oddelením (src/scenes/touchdown/rules.js) nezmenilo oproti v72, navádzanie zvládne pomalé dieťa,
// dve šípky naraz, odmena a záznam výplaty. Dráhu, krajinu a kameru stráži tests/landing3d.test.mjs. Bez prehliadača.
// Spustenie: node tests/landing.test.mjs (s --tabulka vypíše percentá)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CASES, CFG, RECORD, brake } from './touchdownHarness.mjs';
import { brakeSpeed, engineRate, pickStands, stops } from '../src/scenes/touchdown/rules.js';
import * as G from '../src/three/landing/guide.js';
import { createRun } from '../src/three/landing/math.js';
import { cleanDue } from '../src/systems/tripData.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const cfg = json('port/landing');

// 1) Brzdenie: 2D scéna po úprave aj samotné pravidlá (tie používa 3D) sú na posledné miesto ako vo v72.
const record = JSON.parse(readFileSync(RECORD, 'utf8'));
for (const c of CASES) {
  const [name, lever, delta, frames] = c, want = record[name];
  assert.deepEqual(await brake(c), want, `2D brzdenie ${name}`);
  let speed = 1, stop = -1;
  for (let i = 0; i < frames && stop < 0; i++) {
    speed = brakeSpeed(speed, lever(i), delta(i) / 1000, CFG);
    if (stops(lever(i), speed, CFG)) { stop = i; break; }
    assert.equal(speed, want.speed[i], `${name}: rýchlosť v snímke ${i}`);
    assert.equal(engineRate(speed), want.rate[i], `${name}: motor v snímke ${i}`);
  }
  assert.equal(stop, want.stop, `${name}: snímka zastavenia`);
}

const random = (seed) => () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const seen = { nums: new Set(), target: new Set() };
for (let i = 0, r = random(3); i < 500; i++) {
  const p = pickStands(CFG, r);
  assert.ok(p.nums.length === 3 && new Set(p.nums).size === 3 && p.nums.every((n) => n >= 1 && n <= 9) && p.target >= 0 && p.target < 3, 'tri rôzne čísla 1 až 9');
  p.nums.forEach((n) => seen.nums.add(n));
  seen.target.add(p.target);
}
assert.ok(seen.nums.size === 9 && seen.target.size === 3, 'padnú všetky čísla aj miesta');

// 2) Deti: vidia polohu spred `lag` s, rozhodujú sa po úsekoch, pri malej odchýlke nerobia nič, občas ťuknú zle.
const gauss = (r) => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
const child = ({ lag, wrong, dead, noise, seg, first, tap = 0 }) => (r) => {
  let next = first, off = 0, s = 0;
  return (t, look, n) => {
    if (n === 0) for (const at of [cfg.parts.flapsAt, cfg.parts.gearAt]) if (t > at + 0.3 && t < at + 1.3) return (s = 0);   // ťuká na klapky a kolesá
    if (tap && t >= off) s = 0;
    if (t < next) return s;
    const p = look(lag) + noise * gauss(r);
    s = Math.abs(p) < dead ? 0 : -Math.sign(p) * (r() < wrong ? -1 : 1);
    next = t + seg * (0.7 + 0.6 * r());
    off = t + tap;
    return s;
  };
};
const KIDS = {
  'šikovné': child({ lag: 0.25, wrong: 0.02, dead: 1, noise: 0.3, seg: 0.3, first: 0.8 }),
  'pomalé (0,6 s, 12 % zle)': child({ lag: 0.6, wrong: 0.12, dead: 1.8, noise: 1, seg: 0.55, first: 1.8 }),
  '0,6 s, 20 % zle': child({ lag: 0.6, wrong: 0.2, dead: 1.8, noise: 1, seg: 0.55, first: 1.8 }),
  '1 s, 12 % zle': child({ lag: 1, wrong: 0.12, dead: 1.8, noise: 1, seg: 0.55, first: 2 }),
  '0,9 s, 20 % zle': child({ lag: 0.9, wrong: 0.2, dead: 2, noise: 1.5, seg: 0.7, first: 2.5 }),
  'len krátko ťuká': child({ lag: 0.6, wrong: 0.12, dead: 1.8, noise: 1, seg: 0.55, first: 1.5, tap: cfg.steer.tapSec }),
  'náhodné': (r) => { let next = 0, s = 0; return (t) => { if (t >= next) { s = [-1, 0, 1][Math.floor(r() * 3)]; next = t + 0.3 + r(); } return s; }; },
  'nerobí nič': () => () => 0,
  'stále zlá šípka': () => (t, look) => Math.sign(look(0)) || 1,
};
const T = (cfg.approach.xDecide - cfg.approach.x0) / cfg.approach.v, DT = 1 / 40;
function attempt(make, n, level, r) {
  const o = { attempt: n, t: 0, ...G.startTry(cfg, n, r) }, act = make(r), log = [];
  for (let i = 0; o.t < T; i++) {
    log.push(o.d);
    const s = act(o.t, (ago) => log[Math.max(0, Math.round(i - ago / DT))], n);
    G.drift(cfg, o, level, s, DT);
    o.t += DT;
  }
  return o;
}
const N = 2000, table = {};
for (const [name, make] of Object.entries(KIDS)) {
  const r = random(5);
  table[name] = [0, 1, 2].map((level) => {
    const q = { first: 0, perfect: 0, second: 0, again: 0, third: 0, far: 0 };
    for (let i = 0; i < N; i++) {
      const a = attempt(make, 0, level, r);
      if (G.lands(cfg, a)) { q.first++; if (G.bonus(cfg, a).perfect) q.perfect++; continue; }
      q.again++;
      if (G.lands(cfg, attempt(make, 1, level, r))) { q.second++; continue; }
      const c = attempt(make, 2, level, r);
      q.third += G.lands(cfg, c) ? 0 : 1;
      q.far = Math.max(q.far, Math.abs(c.d));
    }
    return { first: 100 * q.first / N, perfect: 100 * q.perfect / N, second: q.again ? 100 * q.second / q.again : 100, failed: q.third, far: q.far };
  });
}
if (process.argv.includes('--tabulka')) for (const [k, v] of Object.entries(table)) console.log(k.padEnd(26), v.map((q) => `${q.first.toFixed(0)} % (presne ${q.perfect.toFixed(0)}), 2. ${q.second.toFixed(0)} %, 3. do ${q.far.toFixed(1)}`).join(' | '));
for (const [k, v] of Object.entries(table)) for (const q of v) assert.equal(q.failed, 0, `${k}: tretí pokus vždy vyjde`);
for (const [level, q] of table['pomalé (0,6 s, 12 % zle)'].entries()) {
  assert.ok(q.first >= 70 && q.first <= 85, `pomalé dieťa, vietor ${level + 1}: prvý pokus ${q.first.toFixed(0)} %`);
  assert.ok(q.second >= 97, `pomalé dieťa, vietor ${level + 1}: druhý pokus ${q.second.toFixed(0)} %`);
}
assert.ok(table['šikovné'].every((q) => q.first >= 97), 'šikovné dieťa pristane na prvý pokus');
assert.ok(table['len krátko ťuká'][2].first >= 45, 'krátke ťuky vo vetre');
assert.ok(table['nerobí nič'].every((q) => q.first === 0 && q.second === 0 && q.far < 1), 'kto nič nerobí, pristane až na tretí pokus');

// 3) Šípky: posledná stlačená platí, ťuk drží aspoň tapSec, zrušený dotyk pustí.
const stick = G.createStick(0.3), hold = (sec) => { let n = 0; for (let t = 0; t < sec; t += 0.01) n += stick.step(0.01); return n; };
stick.down(1, -1); stick.down(2, 1);
assert.equal(stick.step(0.1), 1, 'obe naraz: posledná');
stick.up(2);
assert.equal(stick.step(0.1), -1, 'po pustení druhej platí prvá');
stick.up(1); stick.clear();
assert.equal(stick.step(0.1), 0);
stick.down(3, 1); stick.step(0.05); stick.up(3);
assert.ok(Math.abs(hold(1) - 25) <= 1, 'krátky ťuk sa doplní na 0,3 s');
stick.down(4, 1); stick.up(9);
assert.equal(stick.step(0.1), 1, 'cudzí prst nič nepustí');

// 4) Celé pristátie: udalosti, automatické klapky a kolesá, nápoveda, oblet a pomoc.
function play(act, opt = {}) {
  const run = createRun(cfg, { level: 2, runwayZ: 46, taxiZ: 22, rnd: random(opt.seed || 9), ...opt }), log = [], hints = [];
  let at = 0;
  for (let i = 0; i < 60 * 90 && run.phase !== 'roll'; i++) {
    run.step(1 / 60, act(run), 1);
    at += 1 / 60;
    if (run.hint && run.hint !== hints.at(-1)) hints.push(run.hint);
    for (const e of run.events.splice(0)) { log.push({ ...e, at }); if (e.type === 'cloud') run.again(); }
  }
  return { run, log, hints, sec: at };
}
const lazy = play(() => 0), types = lazy.log.map((e) => e.type + (e.part ? `:${e.part}` : ''));
assert.deepEqual(types, ['ask:flaps', 'extend:flaps', 'ask:gear', 'extend:gear', 'decide', 'around', 'cloud', 'decide', 'around', 'cloud', 'decide', 'touch'], types.join());
assert.ok(lazy.run.attempt === 2 && lazy.run.smiles === 0 && lazy.hints.length > 0, 'nečinný: tretí pokus, nápoveda svieti, žiadny bonus');
assert.ok(Math.abs(lazy.log[1].at - lazy.log[0].at - 3) < 0.05, 'klapky samy po 3 s');
const good = play((o) => (Math.abs(o.d) < 0.6 ? 0 : -Math.sign(o.d)));
assert.ok(good.run.attempt === 0 && good.run.smiles === 4 && good.run.perfect, `presné pristátie: ${good.run.smiles} úsmevy`);
assert.ok(good.log.at(-1).type === 'touch' && good.sec > 12 && good.sec < 17, `priblíženie s dosadnutím ${good.sec.toFixed(1)} s`);
assert.ok(!play(() => 0, { gearFixed: true }).log.some((e) => e.part === 'gear'), 'Vrábček má pevné kolesá');

// 5) Odmena sa oreže na strop, inak by cleanDue celý záznam zahodil.
const economy = json('economy'), env = { planes: json('planes'), economy, destinations: json('destinations') };
for (const smiles of [0, 97, 98, 99, 100]) {
  const total = G.withBonus(smiles, good.run.smiles, economy.trip.maxSmiles);
  const due = cleanDue({ from: 'bts', to: 'rim', passengers: 4, smiles: total, stars: 3 }, { location: 'rim' }, env);
  assert.ok(due && due.smiles === Math.min(100, smiles + 4), `výplata prijme ${smiles} + 4 úsmevy`);
}
console.log('landing.test.mjs OK');
