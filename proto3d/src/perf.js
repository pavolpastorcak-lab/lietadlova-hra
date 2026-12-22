// Meranie (?fps=1) a automatické zníženie rozlíšenia, keď tablet nestíha.
export class Perf {
  constructor(w) {
    this.w = w; this.el = document.getElementById('fps'); this.show = w.q.get('fps') === '1';
    this.el.hidden = !this.show; this.fixed = w.q.has('ratio');
    this.frames = 0; this.sum = 0; this.worst = 0; this.slow = 0; this.low = Infinity;
  }
  /** ms = skutočný čas od poslednej snímky */
  tick(ms) {
    if (ms <= 0 || ms > 1000) return;
    this.frames++; this.sum += ms; this.worst = Math.max(this.worst, ms);
    if (this.sum < 1000) return;
    const fps = this.frames * 1000 / this.sum; const { w } = this; const i = w.renderer.info.render;
    this.age = (this.age || 0) + 1;
    if (this.age > 3) this.low = Math.min(this.low, fps); // prvé sekundy (načítanie) sa nerátajú
    // Pod 40 snímok dve sekundy po sebe → o stupeň menej bodov. Späť sa nezvyšuje, aby obraz neblikal.
    this.slow = fps < 40 && this.age > 2 ? this.slow + 1 : 0;
    if (this.slow >= 2 && !this.fixed && w.ratio > 0.75) { w.setRatio(Math.max(0.75, w.ratio - 0.25)); this.slow = 0; }
    if (this.show) {
      const c = w.canvas;
      this.el.textContent = `${fps.toFixed(0)} fps   najmenej ${this.low === Infinity ? '…' : this.low.toFixed(0)}\nnajdlhšia snímka ${this.worst.toFixed(0)} ms\n${i.calls} vykreslení\n${i.triangles.toLocaleString('sk')} trojuholníkov\n${c.width}×${c.height} (${w.ratio}×)`;
    }
    this.last = { fps, calls: i.calls, triangles: i.triangles, worst: this.worst };
    this.frames = this.sum = this.worst = 0;
  }
}
