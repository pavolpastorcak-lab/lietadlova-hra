// Dotyk: jeden prst otáča alebo zbiera (rozhodne sa pri dotyku a do pustenia sa nemení), dva prsty približujú, ťuk vyberá.
const TAP_MOVE = 14; const TAP_MS = 550;

export class Input {
  /** h: { begin(x, y) → 'orbit' | 'collect', orbit(dx, dy), collect(x0, y0, x1, y1), pinch(pomer), tap(x, y), end() } */
  constructor(el, h) {
    this.h = h; this.p = new Map(); this.mode = null;
    el.addEventListener('pointerdown', (e) => this.down(e, el));
    el.addEventListener('pointermove', (e) => this.move(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, (e) => this.up(e, n === 'pointerup'));
    el.addEventListener('wheel', (e) => { e.preventDefault(); h.pinch(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('blur', () => { this.p.clear(); this.finish(); });
  }

  get dragging() { return this.mode === 'orbit' || this.mode === 'pinch'; }

  down(e, el) {
    if (e.button > 0 || this.p.size >= 2) return;      // tretí prst alebo dlaň sa ignoruje
    if (this.p.size === 1 && this.mode === 'collect') return; // pri zbere druhý prst nič nerobí
    try { el.setPointerCapture(e.pointerId); } catch { /* syntetický dotyk */ }
    this.p.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.p.size === 2) { this.mode = 'pinch'; this.gap = this.dist(); this.tapOk = false; return; }
    this.tapOk = true; this.t0 = performance.now(); this.moved = 0;
    this.mode = this.h.begin(e.clientX, e.clientY);
    if (this.mode === 'collect') this.h.collect(e.clientX, e.clientY, e.clientX, e.clientY);
  }

  move(e) {
    const q = this.p.get(e.pointerId);
    if (!q) return;
    const x0 = q.x; const y0 = q.y; q.x = e.clientX; q.y = e.clientY;
    if (this.mode === 'pinch') {
      const d = this.dist();
      if (d > 20 && this.gap > 20) this.h.pinch(this.gap / d);
      this.gap = d;
      return;
    }
    this.moved += Math.hypot(q.x - x0, q.y - y0);
    if (this.mode === 'collect') this.h.collect(x0, y0, q.x, q.y);
    else if (this.moved > TAP_MOVE) { this.tapOk = false; this.h.orbit(q.x - x0, q.y - y0); }
  }

  up(e, real) {
    if (!this.p.delete(e.pointerId)) return;
    if (this.p.size === 1) { this.mode = 'orbit'; return; } // po priblížení môže zvyšný prst otáčať
    if (real && this.tapOk && this.mode === 'orbit' && performance.now() - this.t0 < TAP_MS) this.h.tap(e.clientX, e.clientY);
    this.finish();
  }

  finish() { this.mode = null; this.h.end(); }

  dist() { const [a, b] = [...this.p.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
}
