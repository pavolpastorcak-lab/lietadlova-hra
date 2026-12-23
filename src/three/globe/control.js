// Ovládanie glóbusu: jeden prst točí (sever ostáva hore), dva približujú, dvojťuk priblíži, jemná zotrvačnosť.
// Vodorovne sa dá točiť dokola, po chvíli sa pohľad sám vráti k mestám. Čísla: data/globe/view.json.
import { Input } from '../input.js';
import { RAD, clamp, wrap, backTo } from './math.js';

export class Control {
  /** on: { tap(x, y) → true, keď ťuk niečo trafil; locked() → nehýbať sa } */
  constructor(el, cfg, on) {
    this.cfg = cfg;
    this.on = on;
    this.view = { lon: 0, lat: 0 };
    this.z = cfg.zoom.open;          // herné px na radián
    this.k = 1;                      // CSS px na herný px
    this.input = new Input(el, {
      begin: (x, y) => { this.hold(x, y); return 'pan'; },
      collect: () => {},
      grab: (x, y) => { this.last = { x, y }; this.samples = []; },
      move: (x, y) => this.move(x, y),
      pinch: (ratio, angle, x, y) => this.pinch(ratio, x, y),
      release: () => { this.last = null; },
      wheel: (ratio, x, y) => { this.fly_ = null; this.zoomAt(1 / ratio, x, y); this.rest(); },
      tap: (x, y) => this.tap(x, y),
      end: () => this.letGo(),
      locked: () => on.locked(),
    }, Math.PI);                     // otáčanie dvoma prstami sa nepoužíva
  }

  /** Nové otvorenie: medze miest, najväčší zoom a stred. */
  open(view, lim, zMax) {
    this.lim = lim;
    this.zMax = zMax;
    this.view = { lon: view.lon, lat: clamp(view.lat, lim.latMin, lim.latMax) };
    this.z = clamp(this.cfg.zoom.open, this.cfg.zoom.globe, zMax);
    this.reset();
  }

  reset() {
    this.samples = [];      // input.reset() pustí prsty (letGo) a nesmie z nich roztočiť
    this.input.reset();
    this.fly_ = this.last = this.tapped = null;
    this.spin = { x: 0, y: 0 };
    this.touching = false;
    this.freed = performance.now();
  }

  get s() { return this.z * this.k; }
  get atMax() { return this.z >= this.zMax * 0.98; }
  get flying() { return !!this.fly_; }

  hold(x, y) {
    this.touching = true;
    this.fly_ = null;
    this.spin = { x: 0, y: 0 };
    this.samples = [];
    this.last = { x, y };
  }

  rest() { this.freed = performance.now(); }

  turnBy(dx, dy) {
    const v = this.view, cos = Math.max(this.cfg.control.minCos, Math.cos(v.lat * RAD));
    v.lon -= dx / this.s / RAD / cos;
    v.lat = clamp(v.lat + dy / this.s / RAD, this.lim.latMin, this.lim.latMax);
  }

  move(x, y) {
    if (this.last) this.turnBy(x - this.last.x, y - this.last.y);
    this.last = { x, y };
    const t = performance.now();
    this.samples.push({ t, lon: this.view.lon, lat: this.view.lat });
    while (this.samples.length > 2 && t - this.samples[0].t > 100) this.samples.shift();
  }

  // Bod pod (x, y) ostane pod prstom.
  zoomAt(factor, x, y) {
    const before = this.s;
    this.z = clamp(this.z * factor, this.cfg.zoom.globe, this.zMax);
    const shift = 1 / before - 1 / this.s, v = this.view;
    const cos = Math.max(this.cfg.control.minCos, Math.cos(v.lat * RAD));
    v.lon += ((x - innerWidth / 2) * shift) / RAD / cos;
    v.lat = clamp(v.lat - ((y - innerHeight / 2) * shift) / RAD, this.lim.latMin, this.lim.latMax);
  }

  pinch(ratio, x, y) {
    if (this.last) this.turnBy(x - this.last.x, y - this.last.y);
    this.last = { x, y };
    this.samples = [];
    this.zoomAt(1 / ratio, x, y);
  }

  letGo() {
    const now = performance.now(), from = this.samples[0], last = this.samples[this.samples.length - 1];
    if (from && last !== from && now - last.t < 80) {
      const max = this.cfg.control.maxSpin / RAD, per = 1000 / Math.max(16, now - from.t);
      this.spin = { x: clamp((this.view.lon - from.lon) * per, -max, max), y: clamp((this.view.lat - from.lat) * per, -max, max) };
    }
    this.samples = [];
    this.touching = false;
    this.freed = now;
  }

  tap(x, y) {
    if (this.fly_) return;           // počas priblíženia sa nič nevyberá
    if (this.on.tap(x, y)) { this.tapped = null; return; }
    const c = this.cfg.control, now = performance.now(), was = this.tapped;
    this.tapped = { x, y, now };
    if (!was || now - was.now > c.doubleTapMs || Math.hypot(x - was.x, y - was.y) > c.doubleTapPx) return;
    this.tapped = null;
    const z = Math.min(this.zMax, this.z * this.cfg.zoom.double), shift = 1 / this.s - 1 / (z * this.k);
    const v = this.view, cos = Math.max(c.minCos, Math.cos(v.lat * RAD));
    this.flyTo({ lon: v.lon + ((x - innerWidth / 2) * shift) / RAD / cos, lat: v.lat - ((y - innerHeight / 2) * shift) / RAD }, z);
  }

  flyTo(view, z) {
    const from = { ...this.view, z: this.z };
    this.spin = { x: 0, y: 0 };
    this.fly_ = {
      from, t0: performance.now(), z,
      lon: from.lon + wrap(view.lon - from.lon), lat: clamp(view.lat, this.lim.latMin, this.lim.latMax),
    };
  }

  step(dt) {
    const c = this.cfg.control, L = this.cfg.limits, v = this.view;
    if (this.fly_) {
      const f = this.fly_, u = clamp((performance.now() - f.t0) / c.flyMs, 0, 1), e = u * u * (3 - 2 * u);
      v.lon = f.from.lon + (f.lon - f.from.lon) * e;
      v.lat = f.from.lat + (f.lat - f.from.lat) * e;
      this.z = f.from.z * (f.z / f.from.z) ** e;
      if (u >= 1) { this.fly_ = null; this.rest(); }
      return;
    }
    if (this.touching) return;
    v.lon += this.spin.x * dt;
    v.lat = clamp(v.lat + this.spin.y * dt, this.lim.latMin, this.lim.latMax);
    const slow = Math.exp(-c.friction * dt);
    this.spin.x *= slow; this.spin.y *= slow;
    if (Math.hypot(this.spin.x, this.spin.y) < 0.3) this.spin = { x: 0, y: 0 };
    if (performance.now() - this.freed < L.returnMs) return;
    const edge = backTo(v.lon, this.lim);
    if (edge === null) return;
    this.spin = { x: 0, y: 0 };
    v.lon += (edge - v.lon) * (1 - Math.exp(-L.returnRate * dt));
    if (Math.abs(edge - v.lon) < 0.05) v.lon = edge;
  }
}
