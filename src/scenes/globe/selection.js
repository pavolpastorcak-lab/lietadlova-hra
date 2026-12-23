// Vybraté mesto na glóbuse: oblúk letu, pohľad naň, hlas a potvrdenie. Do potvrdenia sa nikam neletí.
import * as audio from '../../systems/audio.js';
import { clamp, box } from '../../three/globe/math.js';
import { track, trace, routeView, routeLevels } from '../../three/globe/path.js';

export class Selection {
  /** env = { cfg, cities, here (index), control, confirm, lim, zMax, go(i) } jednej návštevy glóbusu */
  constructor(env) {
    Object.assign(this, env);
    this.route = null;   // indexy miest [štart, …zastávky, cieľ]
    this.confirm.set('off');
  }

  /** Index vybraného mesta alebo null. */
  get target() { return this.route ? this.route[this.route.length - 1] : null; }

  /** route = indexy miest [štart, …zastávky, cieľ] */
  pick(route, x, y) {
    const now = performance.now();
    this.route = route;
    this.legs = track(this.stops(), this.cfg.route);
    this.t0 = now;
    this.tapped = { x, y, now };
    this.confirm.set('wait', () => this.go(this.target));
    this.frame();
    audio.stopVoice();   // predchádzajúce mesto dohovorí, aj keby tomuto hlas chýbal
    // Cesta so zastávkou: po mene mesta aj to, že sa cestou natankuje (len kým platí tento výber).
    audio.play(this.cities[this.target].voice).then(() => {
      if (this.route === route && this.t0 === now && route.length > 2) audio.play('st_trip_via');
    });
  }

  /** Zruší výber; hlas o lete už neplatí. */
  clear() {
    if (!this.route) return;
    this.route = null;
    this.confirm.set('off');
    audio.stopVoice();
  }

  stops() { return this.route.map((i) => this.cities[i].geo); }

  /** Pohľad na celú trasu. */
  frame() {
    this.size = `${innerWidth}×${innerHeight}`;
    const to = routeView(this.stops(), innerWidth, innerHeight, this.cfg, this.lim, this.zMax);
    this.control.flyTo(to.view, to.z);
    this.framed = performance.now();
  }

  /** Dotyk zastaví prelet pohľadu; keď ním dieťa nič nové nevybralo, dokončí sa. */
  keepFraming() {
    if (performance.now() - this.framed < this.cfg.control.flyMs + 100) this.frame();
  }

  /** Ďalší rýchly ťuk na to isté miesto ako výber (dvojťuk, búchanie prstom): nič neurobí. */
  repeated(x, y) {
    const c = this.cfg.control, was = this.tapped, now = performance.now();
    if (!this.route || !was || now - was.now > c.doubleTapMs || Math.hypot(x - was.x, y - was.y) > c.doubleTapPx) return false;
    was.now = now;
    this.keepFraming();
    return true;
  }

  /** Veľkosti značiek počas výberu; zapamätá si skryté mestá. */
  levels(pts, seen, m, prev, w, h) {
    const { control, cfg } = this, R = cfg.route;
    const line = trace(this.legs, control.view, control.s, w, h, R.steps).flatMap((l) => l.air);
    const out = routeLevels(pts, seen, this.route, line, m, cfg.markers, prev, (R.width / 2 + R.edge) * control.k);
    this.hidden = seen.filter((i) => out[i] === null && pts[i].z >= cfg.markers.limbTap);
    return out;
  }

  /** Skryté mesto pod prstom, ktoré je k nemu bližšie než najbližšia vlajka (jej vzdialenosť `than`), alebo null. */
  hiddenAt(x, y, pts, m, than) {
    let best = null, near = than;
    for (const i of this.route ? this.hidden || [] : []) {
      const b = box(pts[i], 0, m, this.cfg.markers), d = Math.hypot(pts[i].x - x, pts[i].y - y);
      if (d < near && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) { best = i; near = d; }
    }
    return best;
  }

  /** Každú snímku: tlačidlo sa po chvíli odomkne; vráti čiary na kreslenie alebo null. */
  step(w, h) {
    if (!this.route) return null;
    if (this.size !== `${w}×${h}`) this.frame();   // iné okno: trasa má ostať celá na obrazovke
    const R = this.cfg.route, ms = performance.now() - this.t0;
    if (ms >= R.armMs) this.confirm.set('ready');
    return trace(this.legs, this.control.view, this.control.s, w, h, R.steps, clamp(ms / R.drawMs, 0, 1));
  }
}
