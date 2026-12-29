// Pristátie: brzdenie sa oddelením (src/scenes/touchdown/rules.js) nezmenilo oproti v72, navádzanie zvládne pomalé dieťa,
// dve šípky naraz, odmena a záznam výplaty. Dráhu, krajinu a kameru stráži tests/landing3d.test.mjs. Bez prehliadača.
// Spustenie: node tests/landing.test.mjs (s --tabulka vypíše percentá)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CASES, CFG, RECORD, brake } from './touchdownHarness.mjs';
import { brakeSpeed, engineRate, pickBusyStands, pickStands, stops } from '../src/scenes/touchdown/rules.js';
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

// 4) Celé pristátie. Klapky a kolesá sú povinné: na 1. a 2. pokus sa nič nevysunie samo, na 3. po autoSec.
// press(run) = ťuk na tlačidlo v tejto snímke, cover = do kedy sa tlačidlo nedá stlačiť (oblak).
function play(act, opt = {}) {
  const { press, cover = 0, ...rest } = opt;
  const run = createRun(cfg, { level: 2, runwayZ: 46, taxiZ: 22, rnd: random(opt.seed || 9), ...rest }), log = [], hints = [], urges = new Set();
  let at = 0;
  for (let i = 0; i < 60 * 90 && run.phase !== 'roll'; i++) {
    run.covered = run.t < cover;
    if (run.ask && press?.(run)) run.extend();
    run.step(1 / 60, act(run), 1);
    at += 1 / 60;
    if (run.ask) urges.add(`${run.attempt}:${run.urge}`);
    if (run.hint && run.hint !== hints.at(-1)) hints.push(run.hint);
    for (const e of run.events.splice(0)) { log.push({ ...e, at, t: run.t, attempt: run.attempt, flap: run.flap, gear: run.gear }); if (e.type === 'cloud') run.again(); }
  }
  return { run, log, hints, urges, sec: at };
}
const names = (p) => p.log.map((e) => e.type + (e.part ? `:${e.part}` : '') + (e.why ? `:${e.why}` : ''));
const P = cfg.parts, straight = (o) => (Math.abs(o.d) < 0.6 ? 0 : -Math.sign(o.d));
const lazy = play(() => 0), oblet = ['ask:flaps', 'repeat:flaps', 'decide:flaps', 'around:flaps', 'cloud'];
assert.deepEqual(names(lazy), [...oblet, ...oblet, 'ask:flaps', 'repeat:flaps', 'extend:flaps', 'ask:gear', 'repeat:gear', 'extend:gear', 'decide', 'touch'], names(lazy).join());
assert.ok(lazy.run.attempt === 2 && lazy.run.smiles === 0 && lazy.hints.length > 0, 'nečinný: tretí pokus, nápoveda svieti, žiadny bonus');
for (const e of lazy.log.filter((q) => q.type === 'around')) assert.ok(e.flap === 0 && e.gear === 0, `${e.attempt + 1}. pokus: nič sa samo nevysunulo`);
for (const e of lazy.log.filter((q) => q.type === 'ask' && q.part === 'flaps')) assert.ok(Math.abs(e.t - P.flapsAt) < 0.05 && !e.quiet, 'výzva na klapky na začiatku pokusu');
const auto = lazy.log.filter((q) => q.type === 'extend');
assert.ok(Math.abs(auto[0].t - P.flapsAt - cfg.tries[2].autoSec) < 0.05 && auto[1].t < T && lazy.log.at(-1).flap === 1 && lazy.log.at(-1).gear === 1, '3. pokus: vysunie sa samo a pri dosadnutí je celé');
assert.ok(['0:0', '0:1', '0:2', '1:1', '1:2', '2:2'].every((k) => lazy.urges.has(k)) && !lazy.urges.has('1:0') && !lazy.urges.has('2:1'), `blikanie silnie: ${[...lazy.urges]}`);
const good = play(straight, { press: () => true });
assert.ok(good.run.attempt === 0 && good.run.smiles === 4 && good.run.perfect, `presné pristátie: ${good.run.smiles} úsmevy`);
assert.ok(good.log.at(-1).type === 'touch' && good.sec > 12 && good.sec < 17, `priblíženie s dosadnutím ${good.sec.toFixed(1)} s`);
const wheels = play(() => 0, { gearFixed: true });
assert.ok(!wheels.log.some((e) => e.part === 'gear' || e.why === 'gear'), 'Vrábček má pevné kolesá');
assert.deepEqual(play(() => 0, { press: () => true }).log.filter((e) => e.type === 'around').map((e) => e.why), ['center', 'center'], 'vysunuté, ale vedľa dráhy');

// Pomalé dieťa: ťukne d sekúnd po rozsvietení tlačidla, aj keď ho oblak zdrží. Obe stihne s rezervou.
for (const d of [1, 3, 5]) for (const cover of [0, 1.1]) {
  const p = play(straight, { press: (o) => o.asked >= d - 1e-9, cover }), done = p.log.filter((e) => e.type === 'extend');
  const first = p.log.find((e) => e.type === 'ask');
  assert.ok(p.run.attempt === 0 && done.length === 2, `ťuk po ${d} s: na prvý pokus`);
  assert.ok(first.t >= Math.max(P.flapsAt, cover) - 0.02, 'pod oblakom sa tlačidlo neukáže');
  assert.ok(T - done[1].t >= 0.5, `ťuk po ${d} s, oblak ${cover} s: rezerva ${(T - done[1].t).toFixed(2)} s`);
  if (d === 5 && !cover) console.log(`  pomalé dieťa (5 s): kolesá v ${done[1].t.toFixed(2)} s z ${T.toFixed(2)} s`);
}
// Stlačené tesne pred rozhodnutím: pri dotyku s dráhou je všetko celé vysunuté (moveSec proti podrovnaniu).
for (const late of [1, 2]) {   // koľko tlačidiel ostáva na poslednú chvíľu
  let last = 0;
  const press = (o) => ((late === 1 && o.ask === 'flaps') || o.t >= T - (o.ask === 'flaps' ? P.nextSec + 0.1 : 0.02)) && !!(last = o.t);
  const p = play(straight, { press }), touch = p.log.at(-1);
  assert.ok(p.run.attempt === 0 && touch.type === 'touch' && touch.flap === 1 && touch.gear === 1, `stlačené na poslednú chvíľu (${late}): pri dotyku vysunuté`);
  assert.ok(T - last < 0.05, `naozaj tesne pred rozhodnutím (${(T - last).toFixed(3)} s)`);
}

// Koniec pokusu: stred × klapky × kolesá. Jedna vec: chýbajúca časť pred stredom, klapky pred kolesami; 3. pokus vyjde vždy.
for (const green of [true, false]) for (const flaps of [true, false]) for (const gear of [true, false]) for (const attempt of [0, 1, 2]) {
  const why = G.verdict(cfg, { attempt, d: green ? 0 : 20, out: { flaps, gear } });
  const want = attempt === 2 ? null : !flaps ? 'flaps' : !gear ? 'gear' : green ? null : 'center';
  assert.equal(why, want, `stred ${green}, klapky ${flaps}, kolesá ${gear}, pokus ${attempt + 1}`);
}

// Stojiská 3D: jedno obsadené bez čísla, správne miesto nikdy trikrát po sebe, pádnu všetky.
const recent = [], places = { target: [0, 0, 0], busy: [0, 0, 0] };
for (let i = 0, r = random(11); i < 10000; i++) {
  const s = pickBusyStands(CFG, recent, r), free = s.nums.filter((n) => n !== null);
  assert.ok(s.busy !== s.target && s.nums[s.busy] === null && free.length === 2 && new Set(free).size === 2 && free.every((n) => n >= 1 && n <= 9), `stojiská ${JSON.stringify(s)}`);
  assert.ok(!(recent.length === 2 && recent[0] === s.target && recent[1] === s.target), 'to isté správne miesto nie trikrát po sebe');
  recent.push(s.target);
  recent.splice(0, recent.length - 2);
  places.target[s.target]++;
  places.busy[s.busy]++;
}
assert.ok(Object.values(places).every((list) => list.every((n) => n > 2900 && n < 3800)), `rovnomerne: ${JSON.stringify(places)}`);

// 5) Odmena sa oreže na strop, inak by cleanDue celý záznam zahodil.
const economy = json('economy'), env = { planes: json('planes'), economy, destinations: json('destinations') };
for (const smiles of [0, 97, 98, 99, 100]) {
  const total = G.withBonus(smiles, good.run.smiles, economy.trip.maxSmiles);
  const due = cleanDue({ from: 'bts', to: 'rim', passengers: 4, smiles: total, stars: 3 }, { location: 'rim' }, env);
  assert.ok(due && due.smiles === Math.min(100, smiles + 4), `výplata prijme ${smiles} + 4 úsmevy`);
}
console.log('landing.test.mjs OK');
