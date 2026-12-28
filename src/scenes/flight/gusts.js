// Poryvy vetra počas letu (trasy s flight.wind), čisté pravidlá bez Phaseru a Three. Poryv posúva len CIEĽOVÚ výšku lietadla
// o offset (px), prst sa nemení, takže po poryve sa lietadlo samo vráti. Poryvy sú naplánované vopred (smer náhodne
// hore/dole): varovanie warnSec vopred (čiary + zvuk), potom nábeh rampSec, držanie, dobeh rampSec (spolu durationSec).
// Žiadny poryv, ktorý by sa nestihol pred záverečným návratom. Čísla: flights.wind + sprites.fx.wind.
const NONE = { offset: 0, show: null, update: () => false, stop() {} };
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const END_MARGIN = 2;      // s pred koncom letu, kedy už nový poryv nezačne

/** o = { speed, minY, maxY, spawnX, plane() → { x, y, targetY } } */
export function createGusts(flight, c, spawner, o, rand) {
  const w = flight.wind;
  if (!w || !c) return NONE;
  let done = false, gust = null;

  // Ďalší poryv: začína o `every` s po konci predošlého (prvý o `every` od štartu), ak sa ešte stihne.
  const plan = (after) => {
    const start = after + w.every, end = start + w.durationSec;
    gust = end <= flight.durationSec - END_MARGIN
      ? { start, end, dir: rand() < 0.5 ? -1 : 1, warned: false } : null;
  };
  plan(0);

  // Pás výšok, kde nemá vzniknúť prekážka, aby poryv sám nevyvolal náraz (null = bez obmedzenia).
  const band = (elapsed) => {
    if (!gust) return null;
    const p = o.plane();
    const lead = (o.spawnX - p.x) / o.speed + c.gustLeadSec;
    if (elapsed < gust.start - lead || elapsed > gust.end) return null;
    const a = Math.min(p.y, p.targetY), b = Math.max(p.y, p.targetY);
    const lo = gust.dir < 0 ? a - w.push - c.margin : a - c.margin;
    const hi = gust.dir < 0 ? b + c.margin : b + w.push + c.margin;
    return { lo: Math.max(o.minY, lo), hi: Math.min(o.maxY, hi) };
  };

  return {
    offset: 0,
    show: null,        // { alpha 0..1, dir } kým majú byť vidno čiary vetra
    /** Vráti true v kroku, keď poryv začína varovať. */
    update(elapsed) {
      if (done) return false;
      spawner.setBlock(() => band(elapsed));
      this.offset = 0;
      this.show = null;
      if (!gust) return false;
      const k = elapsed - gust.start;                       // < 0 = varovanie
      const warn = k >= -c.warnSec && !gust.warned;
      if (warn) gust.warned = true;
      if (k >= -c.warnSec && elapsed < gust.end + c.rampSec) {
        const fadeIn = smooth((k + c.warnSec) / c.warnSec), fadeOut = smooth((gust.end + c.rampSec - elapsed) / c.rampSec);
        this.show = { alpha: Math.min(fadeIn, fadeOut), dir: gust.dir };
      }
      if (k >= 0) {
        const env = Math.min(smooth(k / c.rampSec), smooth((gust.end - elapsed) / c.rampSec));
        this.offset = gust.dir * w.push * env;
      }
      if (elapsed >= gust.end + c.rampSec) plan(gust.end);
      return warn;
    },
    stop() {
      if (done) return;
      done = true;
      this.offset = 0;
      this.show = null;
      spawner.setBlock(null);
    },
  };
}
