// Meranie (?fps=1) a automatické zníženie kvality, keď tablet nestíha. Stupne a hranice sú v data/port/game.json.

export const MIN_FRAME = 1000 / 75;   // letisko aj glóbus: na 120 Hz displeji každá druhá snímka (menej tepla)

/** Ďalší stupeň, ktorý naozaj niečo zmení (strop rozlíšenia je maxRatio). Keď už niet nižšie, vráti i. */
export function nextStep(steps, i, maxRatio) {
  const eff = (s) => `${Math.min(s.ratio, maxRatio)}/${!!s.lite}`;
  for (let j = i + 1; j < steps.length; j++) if (eff(steps[j]) !== eff(steps[i])) return j;
  return i;
}

export class Perf {
  /** cfg: { fpsMin, slowSeconds, settleMs, steps: [{ ratio, lite }] }; el = prvok pre výpis */
  constructor(w, cfg, el) {
    this.w = w; this.cfg = cfg; this.el = el; this.show = !!el && w.q.get('fps') === '1';
    if (el) el.hidden = !this.show;
    const forced = Number(w.q.get('kvalita')); // ?kvalita=1..n: pevný stupeň na skúšanie
    this.fixed = forced > 0 || w.q.has('ratio');
    this.step = forced > 0 ? Math.min(cfg.steps.length, forced) - 1 : 0;
    this.low = Infinity;
    this.settle();
  }

  get maxRatio() { return globalThis.devicePixelRatio || 1; }

  /** Stupeň, ktorý sa má práve použiť. */
  get current() {
    const s = this.cfg.steps[this.step];
    return { ratio: Math.min(s.ratio, this.maxRatio), lite: !!s.lite };
  }

  /** Po otvorení letiska sa chvíľu nemeria (zavádza sa, opona). Dosiahnutý stupeň ostáva. */
  settle() { this.wait = this.cfg.settleMs; this.frames = this.sum = this.worst = this.slow = 0; }

  /** ms = skutočný čas od poslednej snímky; only = len merať a vypísať (glóbus), kvalitu letiska nemeniť */
  tick(ms, only = false) {
    if (ms <= 0 || ms > 1000) return;
    if (this.w.locked && !only) return; // približovanie k lietadlu nerozhoduje
    if (this.wait > 0 && !only) { this.wait -= ms; return; }
    this.frames++; this.sum += ms; this.worst = Math.max(this.worst, ms);
    if (this.sum < 1000) return;
    const fps = this.frames * 1000 / this.sum; const { w } = this;
    this.low = Math.min(this.low, fps);
    // Pomalé sekundy po sebe → o stupeň nižšie. Späť sa nezvyšuje, aby obraz neblikal.
    this.slow = fps < this.cfg.fpsMin ? this.slow + 1 : 0;
    if (this.slow >= this.cfg.slowSeconds && !this.fixed && !only) {
      const next = nextStep(this.cfg.steps, this.step, this.maxRatio);
      if (next !== this.step) { this.step = next; w.applyQuality(this.current); }
      this.slow = 0;
    }
    const i = w.renderer.info.render;
    this.last = { fps, calls: i.calls, triangles: i.triangles, worst: this.worst };
    if (this.show) {
      const c = w.canvas;
      this.el.textContent = `${fps.toFixed(0)} fps   najmenej ${this.low.toFixed(0)}\nnajdlhšia snímka ${this.worst.toFixed(0)} ms\n`
        + `${i.calls} vykreslení\n${i.triangles.toLocaleString('sk')} trojuholníkov\n${c.width}×${c.height} (${w.ratio}×)\n`
        + `kvalita ${this.step + 1}/${this.cfg.steps.length}${w.lite ? ' úsporná' : ''}`;
    }
    this.frames = this.sum = this.worst = 0;
  }
}
