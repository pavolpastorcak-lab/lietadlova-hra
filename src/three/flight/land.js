// Krajina pod letom ako funkcia miesta na trase (bez Three): výška, farba a veci na zemi. Oba konce trasy opisuje
// systems/places.js (typ, mesto, počasie), medzi nimi sa tvar aj farby plynulo miešajú. s = poloha na trase, d = hĺbka od lietadla.
// Žiadny spoločný stav: terén letiska (three/terrain.js) sa tým nemení. Čísla: data/port/flight.json → land.
import { noise, smooth, lerp, clamp } from '../util.js';

const fall = (a, b, x) => 1 - smooth(a, b, x);

/** '#rrggbb' → lineárne [r, g, b] (ako THREE.Color). */
export function linear(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c < 0.04045 ? c * 0.0773993808 : (c * 0.9478672986 + 0.0521327014) ** 2.4; });
}
const mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function profile(spec) {
  const S = spec.shape, pal = {};
  for (const [k, v] of Object.entries(spec.pal)) pal[k] = Array.isArray(v) ? v.map(linear) : linear(v);
  const dry = !!S.lakes && !S.lakes.length;
  return {
    pal, hills: S.hills ?? 1, mountains: S.mountains ?? 1, dunes: S.dunes || 0, peaks: S.peaks && S.flightPeaks !== false ? 1 : 0, sea: S.sea ? 1 : 0,
    fields: S.fields === false ? 0 : 1, wet: dry ? 0 : S.lakes ? 1 : 0.35, river: dry || S.sea || S.lakes ? 0 : 1,
    snowLine: Math.min(S.snowLine ?? 62, 400), rockLine: S.rockLine ?? 40,
    mix: spec.trees?.mix || { pine: 0.45, round: 0.55 }, green: clamp((spec.trees?.count ?? 250) / 250, 0.05, 1.3),
    homes: spec.homes, towers: spec.towers,
  };
}
const NUMS = ['hills', 'mountains', 'dunes', 'peaks', 'sea', 'wet', 'river', 'snowLine', 'rockLine', 'green'];

/** o = { from, to (places.spec), travel (dĺžka trasy v jednotkách), seed, cfg (land), side (−1 za lietadlom, 1 pred ním) } */
export function createLand({ from, to, travel, seed, cfg, side = -1 }) {
  const A = profile(from), B = profile(to), same = from === to;
  const far = seed % 977, S0 = side > 0 ? 511 : 0;
  const rnd = (a, b = 0) => { const v = Math.sin((a + far + S0) * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  // Pás pri švíku (d = 0) farbí druhá strana rovnakou náhodou ako strana za lietadlom, inak zozadu v strede obrazu vidno čiaru.
  const near0 = (a, b = 0) => { const v = Math.sin((a + far) * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const wave = (s, d, k, o) => noise(s * k + o + far, d * k + o + S0);
  const mixAt = (s) => (same ? 0 : smooth(cfg.mix[0] * travel, cfg.mix[1] * travel, s));
  let lastS = NaN, P = null;
  const at = (s) => {   // vlastnosti miesta: medzi koncami priemer
    if (s === lastS) return P;
    const m = mixAt(s);
    P = { m };
    for (const k of NUMS) P[k] = lerp(A[k], B[k], m);
    P.coast = lerp(1500, cfg.coast, smooth(0, 1, P.sea)) + (noise(s * 0.012 + far, 3) - 0.5) * 80;
    const city = P.city = Math.max(A.towers ? fall(250, 330, Math.abs(s - 60)) : 0, B.towers ? fall(250, 330, Math.abs(s - travel)) : 0);
    P.coast += 130 * city;   // pri meste s mrakodrapmi je breh až za nimi
    lastS = s;
    return P;
  };
  const roadAt = (s) => cfg.road.at + cfg.road.wave * Math.sin(s / 150 + far) + cfg.road.wave * 0.45 * Math.sin(s / 67);

  const peaksNear = (s) => near(s, cfg.peaks.every, (c) => ({ s: (c + 0.25 + 0.5 * rnd(c, 1)) * cfg.peaks.every, d: 330 + 190 * rnd(c, 2), h: 82 + 34 * rnd(c, 3), r: 86 + 34 * rnd(c, 4) }));
  const lakesNear = (s) => near(s, cfg.lakes.every, (c) => {
    const mid = (c + 0.3 + 0.4 * rnd(c, 11)) * cfg.lakes.every, wet = at(mid).wet;
    return rnd(c, 12) < lerp(0, wet > 0.5 ? cfg.lakes.many : cfg.lakes.few, Math.min(1, wet * 2)) ? { s: mid, d: 175 + 190 * rnd(c, 13), r: 24 + 24 * rnd(c, 14) } : null;
  });
  // Rieky tečú aj popod let na druhú stranu, preto ich určuje spoločná náhoda oboch strán.
  const both = (c, b) => { const v = Math.sin((c + far) * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const riversNear = (s) => near(s, cfg.river.every, (c) => {
    const mid = (c + 0.3 + 0.4 * both(c, 21)) * cfg.river.every;
    return at(mid).river > 0.5 ? { s: mid, ph: both(c, 22) * 6, lean: both(c, 23) - 0.5 } : null;
  });
  const memo = new Map();
  function near(s, every, make) {
    const c0 = Math.floor(s / every), out = [];
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      const key = `${every}:${c}`;
      if (!memo.has(key)) memo.set(key, make(c));
      const v = memo.get(key);
      if (v) out.push(v);
    }
    return out;
  }
  const riverDist = (r, s, d) => { const q = -d * side; return Math.abs(s - (r.s + 30 * Math.sin(q / 58 + r.ph) + (q - 160) * r.lean)); };

  /** Výška zeme nad rovinou krajiny (pod nulou = pod hladinou). */
  function height(s, d) {
    const p = at(s);
    let h = 2.6 * noise(s * 0.02 + far, d * side * 0.02 + 40);
    h += p.hills * smooth(112, 260, d) * (3 + 27 * wave(s, d, 0.013, 7) + 6 * wave(s, d, 0.045, 1));
    h += p.mountains * smooth(310, 490, d) * (12 + 84 * wave(s, d, 0.0095, 40) ** 1.5);
    if (p.dunes > 0) h += smooth(40, 130, d) * p.dunes * Math.abs(Math.sin(s * 0.05 + d * 0.024 + 5 * wave(s, d, 0.01, 9)));
    if (p.peaks > 0) for (const q of peaksNear(s)) {
      const k = 1 - Math.hypot(s - q.s, d - q.d) / q.r;
      if (k > 0) h = Math.max(h, p.peaks * q.h * k ** 1.2 * (0.84 + 0.32 * wave(s, d, 0.055, 2)));
    }
    if (p.city > 0) h *= 1 - p.city * smooth(30, 0, Math.max(cfg.city.depth - 26 - d, d - cfg.city.depth - 26, 0));
    h *= 0.2 + 0.8 * smooth(5, 34, Math.abs(d - roadAt(s)));   // cesta a dedinky pri nej ležia na rovine
    for (const q of lakesNear(s)) {
      const l = Math.hypot(s - q.s, (d - q.d) * 1.3) + 8 * wave(s, d, 0.08, 4);
      h = h * smooth(q.r * 0.9, q.r * 2.1, l) - 5 * fall(q.r - 8, q.r + 5, l);
    }
    const w = cfg.river.half;
    for (const q of riversNear(s)) {
      const l = riverDist(q, s, d);
      h = h * smooth(w, w + 34, l) - 5 * fall(w - 2, w + 7, l);
    }
    const t = d - p.coast;
    if (t > -90) h = lerp(h * (1 - smooth(-90, -12, t) * 0.85), -6, smooth(-8, 8, t));
    return h;
  }

  function tint(E, s, d, y, low, cell, n) {
    const pal = E.pal;
    if (cell.road) return pal.road;
    if (low < cfg.water - 0.1 && y < 1.6) return pal.sand;
    if (y > E.snowLine) return pal.snow;
    if (y > E.rockLine + 8 * wave(s, d, 0.05, 6)) return pal.rock[n % pal.rock.length];
    if (E.fields && y < 14 && d > 46 && d < 330 && wave(s, d, 0.011, 90) > 0.4) {
      const all = [...pal.field, ...pal.grassMow, pal.grass[1]];
      return all[Math.floor(rnd(cell.fs * 7 + cell.fd, 31) * all.length)];
    }
    const set = y > 9 ? pal.hill : pal.grass;
    return set[n % set.length];
  }

  /** Farba trojuholníka so stredom (s, d, y); low = jeho najnižší vrchol, cell = { col, fs, fd, road, seam }. */
  function color(s, d, y, low, cell, n) {
    const m = mixAt(s), r = cell.seam ? near0 : rnd, k = Math.floor(r(n, cell.col) * 97);
    const c = m <= 0 ? tint(A, s, d, y, low, cell, k) : m >= 1 ? tint(B, s, d, y, low, cell, k) : mixRgb(tint(A, s, d, y, low, cell, k), tint(B, s, d, y, low, cell, k), m);
    const j = cell.road ? 1 : 1 + (r(n, cell.col + 7) - 0.5) * 0.06;
    return [c[0] * j, c[1] * j, c[2] * j];
  }

  /** Domy dediniek a miest v úseku ⟨a, b): { kind, s, d, ry, k, end (0 odlet, 1 cieľ), pick }. */
  function homes(a, b) {
    const out = [], V = cfg.village;
    const put = (h) => { if (h.s >= a && h.s < b && height(h.s, h.d) > -0.5) out.push(h); };
    for (let c = Math.floor(a / V.every) - 1; c <= Math.floor(b / V.every) + 1; c++) {
      if (side > 0 || rnd(c, 41) > V.chance) continue;
      const mid = (c + 0.3 + 0.4 * rnd(c, 42)) * V.every, n = V.houses[0] + Math.floor(rnd(c, 43) * (V.houses[1] - V.houses[0] + 1));
      for (let i = 0; i < n; i++) {
        const s = mid + (Math.floor(i / 2) - n / 4) * 15 + 4 * rnd(c, 44 + i), back = i % 2 ? 1 : -1, end = rnd(c, 60 + i) < mixAt(s) ? 1 : 0;
        put({ kind: (end ? B : A).homes, s, d: roadAt(s) + back * (11 + 8 * rnd(c, 70 + i)), ry: (rnd(c, 80 + i) - 0.5) * 0.7, k: 1 + 0.25 * rnd(c, 90 + i), end, pick: rnd(c, 100 + i) });
      }
    }
    [[A, 60], [B, travel]].forEach(([E, mid], end) => {
      const T = E.towers;
      if (!T || side > 0) return;
      for (let i = 0; i < T.n; i++) {
        put({ kind: 'tower', s: mid + (i - (T.n - 1) / 2) * 17 + 4 * rnd(i, 111), d: cfg.city.depth + (i % 2) * 15 + 4 * rnd(i, 112), ry: 0, k: 1, end,
          pick: rnd(i, 113), h: 1.25 * lerp(T.h[0], T.h[1], rnd(i, 114)), w: 11 + 3 * rnd(i, 115), i, spire: !!T.spire && i === T.n >> 1 });
      }
    });
    return out;
  }

  /** Stromy v úseku ⟨a, b): rastú v hájikoch, nie vo vode, na ceste, pri domoch ani vysoko v skalách. */
  function trees(a, b, houses) {
    const out = [], T = cfg.trees;
    for (let i = 0; i < T.perBlock * 5 && out.length < T.perBlock; i++) {
      const s = a + (b - a) * rnd(a + i, 121), d = 40 + 330 * rnd(a + i, 122) ** 1.25, p = at(s);
      if (wave(s, d, 0.024, 11) < 0.62 - 0.14 * p.green || rnd(a + i, 123) > p.green) continue;
      if (Math.abs(d - roadAt(s)) < 7 || houses.some((h) => Math.abs(h.s - s) < 9 && Math.abs(h.d - d) < 9)) continue;
      const y = height(s, d);
      if (y < -0.2 || y > Math.min(38, p.rockLine)) continue;
      const end = rnd(a + i, 124) < p.m ? 1 : 0;
      out.push({ kind: choose((end ? B : A).mix, rnd(a + i, 125)), s, d, y, ry: 6 * rnd(a + i, 126), k: lerp(T.scale[0], T.scale[1], rnd(a + i, 127)), end, pick: rnd(a + i, 128) });
    }
    return out;
  }

  return { height, color, sea: (s) => at(s).sea, homes, trees, roadAt, mixAt, side, travel, rnd, pals: [A.pal, B.pal], water: (s) => mixRgb(A.pal.water, B.pal.water, mixAt(s)) };
}

function choose(mix, r) {
  const all = Object.entries(mix);
  let left = r * all.reduce((sum, [, v]) => sum + v, 0);
  for (const [name, v] of all) if ((left -= v) < 0) return name;
  return all[0][0];
}
