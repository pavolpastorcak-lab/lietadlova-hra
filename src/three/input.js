// Dotyk: jeden prst posúva alebo zbiera (rozhodne sa pri dotyku a do pustenia sa nemení),
// dva prsty približujú a pootočením otáčajú, ťuk vyberá.
const TAP_MOVE = 14; const TAP_MS = 550;
const TWIST_GAP = 60; // bližšie pri sebe (px) sa uhol dvoch prstov nedá spoľahlivo zmerať

export class Input {
  /**
   * h: { begin(x, y) → 'pan' | 'collect', collect(x0, y0, x1, y1), grab(x, y, jedenPrst), move(x, y),
   *      pinch(pomer, uhol, x, y), release(), wheel(pomer, x, y), tap(x, y), end() }
   * twistMin: o koľko radiánov treba prsty pootočiť, kým sa začne otáčať.
   */
  constructor(el, h, twistMin) {
    this.h = h; this.p = new Map(); this.mode = null; this.twistMin = twistMin;
    el.addEventListener('pointerdown', (e) => this.down(e, el));
    el.addEventListener('pointermove', (e) => this.move(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, (e) => this.up(e, n === 'pointerup'));
    el.addEventListener('wheel', (e) => { e.preventDefault(); h.wheel(Math.exp(e.deltaY * 0.0012), e.clientX, e.clientY); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('blur', () => { this.p.clear(); this.finish(); });
  }

  /** Zabudne na prsty (odchod z letiska uprostred dotyku). */
  reset() { this.p.clear(); this.finish(); }

  down(e, el) {
    if (this.h.locked?.() || e.button > 0 || this.p.size >= 2) return;      // tretí prst alebo dlaň sa ignoruje
    if (this.p.size === 1 && this.mode === 'collect') return; // pri zbere druhý prst nič nerobí
    try { el.setPointerCapture(e.pointerId); } catch { /* syntetický dotyk */ }
    this.p.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.p.size === 2) {
      this.mode = 'pinch'; this.tapOk = false; this.twist = 0; this.turning = false;
      const s = this.span(); this.gap = s.d; this.angle = s.a;
      this.h.grab(s.x, s.y, false);
      return;
    }
    this.tapOk = true; this.t0 = performance.now(); this.rest(e.clientX, e.clientY);
    this.mode = this.h.begin(e.clientX, e.clientY);
    if (this.mode === 'collect') this.h.collect(e.clientX, e.clientY, e.clientX, e.clientY);
  }

  /** Jeden prst čaká na mieste; posun začne, až keď sa naozaj pohne. */
  rest(x, y) { this.sx = x; this.sy = y; this.panning = false; }

  move(e) {
    const q = this.p.get(e.pointerId);
    if (!q || this.h.locked?.()) return;
    const x0 = q.x; const y0 = q.y; q.x = e.clientX; q.y = e.clientY;
    if (this.mode === 'pinch') { this.two(); return; }
    if (this.mode === 'collect') { this.h.collect(x0, y0, q.x, q.y); return; }
    if (!this.panning) {
      if (Math.hypot(q.x - this.sx, q.y - this.sy) <= TAP_MOVE) return;
      this.panning = true; this.tapOk = false;
      this.h.grab(q.x, q.y, true); // chytí sa tam, kde prst práve je, obraz neposkočí
    }
    this.h.move(q.x, q.y);
  }

  two() {
    const { d, a, x, y } = this.span();
    let turn = d > TWIST_GAP ? Math.atan2(Math.sin(a - this.angle), Math.cos(a - this.angle)) : 0;
    this.angle = a;
    if (!this.turning) { // drobné nechcené pootočenie pri približovaní sa neráta
      this.twist += turn;
      const over = Math.abs(this.twist) - this.twistMin;
      this.turning = over > 0;
      turn = this.turning ? Math.sign(this.twist) * over : 0;
    }
    this.h.pinch(d > 20 && this.gap > 20 ? this.gap / d : 1, turn, x, y);
    this.gap = d;
  }

  up(e, real) {
    if (!this.p.delete(e.pointerId)) return;
    if (this.p.size === 1) { // po priblížení môže zvyšný prst posúvať ďalej
      const [q] = this.p.values();
      this.mode = 'pan'; this.rest(q.x, q.y); this.h.release();
      return;
    }
    if (real && this.tapOk && this.mode === 'pan' && performance.now() - this.t0 < TAP_MS) this.h.tap(e.clientX, e.clientY);
    this.finish();
  }

  finish() { this.mode = null; this.h.end(); }

  /** Dva prsty: vzdialenosť, uhol a stred. */
  span() {
    const [a, b] = this.p.values();
    return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
}
