// Generátor hádaniek uvoľňovania v 3D (C1). Čistý modul: bez Phaseru a Three, beží aj v Node.
// Vozidlo: { cells: [[x, y], …] (predok prvý), dir: up|down|left|right, kind: car|van|bus|truck|train }.
// Skladá sa odzadu po odchodoch: každé pridané vozidlo má v tej chvíli voľnú cestu, preto je level riešiteľný.
// Hľadanie je krokové (yield), aby sa dalo počítať po kúskoch; výsledok závisí len od stupňa a seedu.
import { DIRS, cellsOf, isSolvable } from './board.js';

export const ATTEMPTS = 400;   // pokusov na jeden seed
export const SEEDS = 4;        // pôvodný a tri odvodené
const NAMES = ['up', 'right', 'down', 'left'];
const STEP = NAMES.map((n) => DIRS[n]);

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
}

/** Seed hádanky: z rozrobeného letu (rec) alebo z argumentov letu, a z počtu vyriešených. */
export function seedOf(args, rec, solved) {
  const flight = rec?.seed != null ? `s${rec.seed}` : rec ? `${rec.from}|${rec.to}|${rec.plane}|${rec.capacity}` : `${args?.from}|${args?.to}`;
  return hash(`${flight}#${solved}`);
}

export const tierIndex = (tiers, solved) => Math.max(0, tiers.findLastIndex((t) => t.from <= solved));

/** Je políčko súčasťou plochy? Rohy sú skosené o `cut` políčok. */
export const playable = (n, cut, x, y) => x >= 0 && y >= 0 && x < n && y < n && Math.min(x, n - 1 - x) + Math.min(y, n - 1 - y) >= cut;

// Políčka pred predkom až po okraj štvorca (orezané rohy sa prechádzajú tiež).
function ray(n, p) {
  const out = []; let [x, y] = p.cells[0]; const [dx, dy] = DIRS[p.dir];
  for (;;) { x += dx; y += dy; if (x < 0 || y < 0 || x >= n || y >= n) return out; out.push(y * n + x); }
}
const index = (n, cells) => cells.map(([x, y]) => y * n + x);

// Náhodný tvar: predok a smer, telo ide dozadu; zabočiť smie až za druhým políčkom (ťahač stojí rovno).
function shape(t, R, want) {
  const { size: n, cut } = t;
  const x = (R() * n) | 0, y = (R() * n) | 0, dir = (R() * 4) | 0;
  if (!playable(n, cut, x, y)) return null;
  const cells = [[x, y]];
  let back = (dir + 2) % 4, turns = 0;
  for (let i = 1; i < want.len; i++) {
    if (want.bent && i >= 2 && turns < 2 && R() < 0.6) {
      const next = (back + (R() < 0.5 ? 1 : 3)) % 4;
      if (next !== dir) { back = next; turns++; }
    }
    const [px, py] = cells[i - 1], nx = px + STEP[back][0], ny = py + STEP[back][1];
    if (!playable(n, cut, nx, ny) || cells.some(([a, b]) => a === nx && b === ny)) return null;
    cells.push([nx, ny]);
  }
  if (want.bent && !turns) return null;
  return { cells, dir: NAMES[dir], kind: want.kind };
}

// Zoznam vozidiel, ktoré treba postaviť: vláčiky ako prvé (kým je miesto), zvyšok premiešaný.
function wanted(t, R, trainLen, longLen) {
  const len = ([a, b]) => a + ((R() * (b - a + 1)) | 0);
  const out = [];
  for (let i = 0; i < t.trains; i++) out.push({ kind: 'train', len: len(trainLen), bent: i < t.bent });
  const rest = [];
  for (let i = 0; i < t.long; i++) rest.push({ kind: R() < 0.5 ? 'bus' : 'truck', len: len(longLen) });
  while (out.length + rest.length < t.vehicles) rest.push({ kind: R() < 0.6 ? 'car' : 'van', len: 1 });
  const longs = rest.splice(0, t.long);
  for (let i = rest.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [rest[i], rest[j]] = [rest[j], rest[i]]; }
  for (const l of longs) rest.splice((R() * (rest.length + 1) * 0.5) | 0, 0, l);   // dlhé v prvej polovici, neskôr nemajú kam
  return out.concat(rest);
}

// Voľná cesta od predku po okraj: nič tam nestojí ani samo vozidlo. Vracia počet políčok, inak -1.
function clearWay(n, p, mine, taken) {
  let [x, y] = p.cells[0]; const [dx, dy] = DIRS[p.dir];
  for (let steps = 0; ; steps++) {
    x += dx; y += dy;
    if (x < 0 || y < 0 || x >= n || y >= n) return steps;
    const c = y * n + x;
    if (taken[c] || mine.includes(c)) return -1;
  }
}

function* build(t, R, lens) {
  const n = t.size, taken = new Uint8Array(n * n), list = [], depth = [];
  const cross = Array.from({ length: n * n }, () => []);   // ktorým skorším vedie cesta cez políčko
  for (const want of wanted(t, R, ...lens)) {
    let best = null, bestMine = null, bestScore = -Infinity;
    for (let k = 0, found = 0; k < 400 && found < t.tries; k++) {
      const p = shape(t, R, want);
      if (!p) continue;
      const mine = index(n, p.cells);
      if (mine.some((c) => taken[c])) continue;
      const out = clearWay(n, p, mine, taken);
      if (out < 0) continue;
      found++;
      // koho zablokuje: skorší, ktorých cesta vedie cez nové políčka (predlžuje reťaz)
      let gain = 0, freed = 0;
      const seen = new Set();
      for (const c of mine) for (const i of cross[c]) {
        if (seen.has(i)) continue;
        seen.add(i);
        if (depth[i] + 1 > gain) gain = depth[i] + 1;
        if (list[i].free) freed++;
      }
      const over = gain > t.depth[1] ? -50 : 0;   // nová reťaz by bola pridlhá
      const score = (out ? Math.min(3, out) * 0.4 : -4) + freed * 3 + gain * (t.depth[0] > 3 ? 1.2 : 0.3) + over + R() * 1.5;
      if (score > bestScore) { bestScore = score; best = p; bestMine = mine; }
    }
    if (!best) return null;
    let longest = 0;
    for (const c of bestMine) for (const i of cross[c]) { list[i].free = false; if (depth[i] > longest) longest = depth[i]; }
    depth.push(1 + longest);
    best.free = true;
    for (const c of ray(n, best)) cross[c].push(list.length);
    list.push(best);
    bestMine.forEach((c) => { taken[c] = 1; });
    yield;
  }
  return list;
}

// Hĺbka (počet vrstiev odchodov) a voľné na začiatku; null = slepá ulička alebo vozidlo samo sebe v ceste.
function measure(n, list) {
  const owner = new Int16Array(n * n).fill(-1);
  list.forEach((p, i) => index(n, p.cells).forEach((c) => { owner[c] = i; }));
  const need = [];
  for (let i = 0; i < list.length; i++) {
    const out = ray(n, list[i]);
    if (out.some((c) => owner[c] === i)) return null;
    need.push(out.map((c) => owner[c]).filter((j) => j >= 0));
  }
  const level = new Array(list.length).fill(0);
  let left = list.length, depth = 0;
  while (left) {
    const now = [];
    for (let i = 0; i < list.length; i++) if (!level[i] && need[i].every((j) => level[j])) now.push(i);
    if (!now.length) return null;
    depth++; now.forEach((i) => { level[i] = depth; }); left -= now.length;
  }
  return { depth, free: need.map((d, i) => (d.length ? -1 : i)).filter((i) => i >= 0) };
}

// Otočí auto, dlhé a vláčik obráti (predok na druhý koniec).
function flipped(p, R) {
  if (p.cells.length === 1) return { ...p, dir: NAMES[(NAMES.indexOf(p.dir) + 1 + ((R() * 3) | 0)) % 4] };
  const cells = [...p.cells].reverse(), [[ax, ay], [bx, by]] = cells;
  return { ...p, cells, dir: NAMES[STEP.findIndex(([x, y]) => x === ax - bx && y === ay - by)] };
}

// Kým je na začiatku priveľa voľných, otáča ich (len ak sa tým nič nepokazí).
function* settle(t, list, R) {
  let state = measure(t.size, list);
  for (let k = 0; state && k < 120 && state.free.length > t.maxFree; k++) {
    const i = state.free[(R() * state.free.length) | 0], old = list[i];
    list[i] = flipped(old, R);
    const next = measure(t.size, list);
    if (next && next.free.length <= state.free.length && next.depth <= t.depth[1]) state = next;
    else list[i] = old;
    if (k % 4 === 3) yield;
  }
  if (!state || state.free.length > t.maxFree || state.depth < t.depth[0] || state.depth > t.depth[1]) return null;
  return {
    cols: t.size, rows: t.size, cut: t.cut, depth: state.depth, free: state.free.length,
    pieces: list.map(({ cells, dir, kind }) => ({ cells, dir, kind })),
  };
}

/** Krokové hľadanie levelu pre stupeň a seed; vráti level alebo null. */
export function* search(t, seed, cfg) {
  const lens = [cfg.trainLen, cfg.longLen];
  for (let s = 0; s < SEEDS; s++) {
    const R = rng(s ? hash(`${seed}/${s}`) : seed);
    for (let a = 0; a < ATTEMPTS; a++) {
      const list = yield* build(t, R, lens);
      const level = list && (yield* settle(t, list, R));
      if (level) return level;
      yield;
    }
  }
  return null;
}

/** Beží hľadanie najviac `ms` (bez `ms` do konca). Vráti { done, value }. */
export function run(job, ms, now = () => performance.now()) {
  const until = ms == null ? Infinity : now() + ms;
  for (;;) {
    const step = job.next();
    if (step.done) return step;
    if (now() >= until) return step;
  }
}

export const generate = (t, seed, cfg) => run(search(t, seed, cfg)).value;

/** Kontrola hotového levelu (pre Node test), vráti zoznam chýb. */
export function validate(level) {
  const errs = [], seen = new Set();
  const { cols: n, cut } = level;
  level.pieces.forEach((p, i) => {
    const cells = cellsOf(p), [dx, dy] = DIRS[p.dir] || [0, 0];
    if (!DIRS[p.dir]) errs.push(`pieces[${i}]: zlý smer`);
    cells.forEach(([x, y], k) => {
      if (!playable(n, cut, x, y)) errs.push(`pieces[${i}]: mimo plochy`);
      if (seen.has(`${x},${y}`)) errs.push(`pieces[${i}]: prekryv`);
      seen.add(`${x},${y}`);
      if (k && Math.abs(x - cells[k - 1][0]) + Math.abs(y - cells[k - 1][1]) !== 1) errs.push(`pieces[${i}]: telo nenadväzuje`);
    });
    if (cells.length > 1 && (cells[0][0] - cells[1][0] !== dx || cells[0][1] - cells[1][1] !== dy)) errs.push(`pieces[${i}]: smer nesedí s telom`);
    if (ray(n, p).some((c) => cells.some(([x, y]) => y * n + x === c))) errs.push(`pieces[${i}]: samo sebe v ceste`);
  });
  if (!errs.length && !isSolvable(level)) errs.push('neriešiteľný');
  return errs;
}

/** Kontrola data/port/apron.json; pri chybe vyhodí výnimku (hra potom použije starú 2D hádanku). */
export function check(cfg) {
  const need = (ok, what) => { if (!ok) throw new Error(`data/port/apron.json: chýba alebo je zlé "${what}"`); };
  const nums = (o, name, keys) => keys.forEach((k) => need(Number.isFinite(o?.[k]), `${name}.${k}`));
  nums(cfg?.place, 'place', ['x', 'z', 'cell']);
  need(Array.isArray(cfg.tiers) && cfg.tiers[0]?.from === 0, 'tiers');
  cfg.tiers.forEach((t, i) => {
    nums(t, `tiers[${i}]`, ['from', 'size', 'cut', 'vehicles', 'long', 'trains', 'bent', 'maxFree', 'tries']);
    need(Array.isArray(t.depth) && t.depth[0] <= t.depth[1], `tiers[${i}].depth`);
  });
  ['trainLen', 'longLen'].forEach((k) => need(Array.isArray(cfg[k]) && cfg[k][0] >= 2 && cfg[k][0] <= cfg[k][1], k));
  nums(cfg, '', ['workMs', 'doneMs']);
  nums(cfg.camera, 'camera', ['fov', 'pitch', 'yaw', 'minDist', 'pad', 'low', 'high', 'shiftMax', 'blendSec']);
  need(cfg.buttons?.home?.length === 3 && cfg.buttons?.lamp?.length === 3 && cfg.buttons.turn > 0, 'buttons');
  nums(cfg.touch, 'touch', ['tapMove', 'tapMs', 'near', 'radPerPx', 'glide', 'maxSpin', 'turnStep']);
  nums(cfg.drive, 'drive', ['speed', 'accel', 'beyond', 'beyondSouth', 'shrinkSec', 'bumpMax', 'bumpSec', 'blinkSec', 'margin']);
  nums(cfg.help, 'help', ['idleSec', 'errors', 'repeatSec', 'repeats', 'turnVoiceMs', 'turnFirst', 'ringGap']);
  need(['start', 'turn', 'help'].every((k) => cfg.voice?.[k]), 'voice');
  need(cfg.colors?.body?.length >= 4 && cfg.colors?.case?.length >= 3, 'colors');
}
