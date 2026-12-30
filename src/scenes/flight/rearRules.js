// Pravidlá medzihry „Pohľad zozadu“ (M5) bez Phaseru a Three: kedy príde, kde sú hviezdy, ako ide lietadlo za prstom
// a čo zbiera. Počíta sa v px obrazovky (1280×800). Pravidlá letu (rules.js) počas medzihry stoja.
// Čísla: data/port/flight.json → rear. Test: tests/rear.test.mjs.

const END_MARGIN = 2;   // ako flight/gusts.js: poryv, ktorý by skončil neskôr, nevznikne
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Úseky [od, do] v s od štartu, keď sa varuje alebo fúka (rozvrh flight/gusts.js). wind = sprites.fx.wind */
export function gustSpans(flight, wind) {
  const w = flight.wind, out = [];
  if (!w || !wind || !(w.every > 0)) return out;
  for (let after = 0; ;) {
    const start = after + w.every, end = start + w.durationSec;
    if (end > flight.durationSec - END_MARGIN) return out;
    out.push([start - wind.warnSec, end + wind.rampSec]);
    after = end;
  }
}

/** Pokojná chvíľa najbližšia k cfg.at trasy (nefúka, nevaruje a ďalšie varovanie je aspoň gapSec ďaleko), inak null. */
export function pickStart(flight, wind, cfg) {
  const d = flight.durationSec, mid = cfg.at * d, spans = gustSpans(flight, wind);
  const calm = (t) => spans.every(([a, b]) => t > b || a - t >= cfg.gapSec);
  for (let i = 0; i * 0.1 <= 0.25 * d; i++) {
    for (const t of [mid + i * 0.1, mid - i * 0.1]) if (calm(t)) return t;
  }
  return null;
}

/** Ťuk na domov lietadlo neriadi (ako v rules.js). */
export const inHome = (p, home) => Math.abs(p.x - home.x) <= home.w / 2 && Math.abs(p.y - home.y) <= home.h / 2;

/** cfg = flight.json → rear; mirror = hviezdy zrkadlovo (nech to nie je vždy rovnaké). */
export function createRear(cfg, mirror = false) {
  const B = cfg.box;
  const r = {
    t: 0, stars: cfg.stars.map(([x, y, at]) => ({ x: mirror ? 1280 - x : x, y, at, got: false })),
    plane: { x: cfg.start[0], y: cfg.start[1], vx: 0 },
    get done() { return r.t >= cfg.sec; },
    /** dt v s, finger = poloha prsta alebo null. Vráti čísla práve zozbieraných hviezd. */
    step(dt, finger) {
      const got = [], p = r.plane, prev = r.t;
      r.t = Math.min(cfg.sec, r.t + dt);
      const was = p.x;
      if (finger) {
        const k = 1 - Math.exp(-(dt * 1000) / cfg.followMs);
        p.x += (clamp(finger.x, B.minX, B.maxX) - p.x) * k;
        p.y += (clamp(finger.y - cfg.lift, B.minY, B.maxY) - p.y) * k;
      }
      p.vx = dt > 0 ? (p.x - was) / dt : 0;
      r.stars.forEach((s, i) => {
        // Hviezda sa dá zobrať od chvíle, keď doletí k lietadlu, ešte windowSec po nej.
        if (s.got || r.t < s.at || prev > s.at + cfg.windowSec) return;
        if (Math.abs(p.x - s.x) > cfg.reach.x || Math.abs(p.y - s.y) > cfg.reach.y) return;
        s.got = true;
        got.push(i);
      });
      return got;
    },
  };
  return r;
}
