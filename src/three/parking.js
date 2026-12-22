// Parkovisko: nad autami sa vznášajú mince, prst potiahnutý cez autá ich vyberie.
import * as THREE from './three.js';
import { lotSpots } from './ground.js';
import { easeOutBack, rand, clamp } from './util.js';

const v = new THREE.Vector3();
const REFILL = 28; // po toľkých sekundách má auto zase mince (nič neprepadne, nikam sa neponáhľa)

export class Lot {
  constructor(w, spec) {
    this.w = w; this.spec = spec; this.cars = []; this.glow = 0;
    this.frame = frameMesh(spec, w.pal);
    w.scene.add(this.frame);
  }

  /** Naplní parkovisko autami. pop = postupne naskáču s radosťou. */
  fill(pop) {
    lotSpots(this.spec).forEach((s, i) => {
      const car = this.w.fleet.add(rand() < 0.35 ? 'van' : 'small', this.w.pal.cars[(i * 3 + (pop ? 1 : 0)) % this.w.pal.cars.length]);
      const c = { ...s, car, hop: 0, ready: false, wait: pop ? 0.9 + i * 0.12 : 0, coin: { p: new THREE.Vector3(s.x, 4.1, s.z), s: 0, phase: i * 0.8 } };
      car.set(s.x, 0.1, s.z, s.ry, pop ? 0.001 : 1);
      this.cars.push(c);
      if (this.w.coins) this.w.fx.hover.add(c.coin);
      const show = () => { if (this.w.coins) this.refill(c); };
      if (pop) this.w.anims.add(0.5, (u) => car.set(s.x, 0.1 + Math.sin(u * Math.PI) * 2.4, s.z, s.ry, Math.max(0.001, easeOutBack(u))), show, c.wait);
      else show();
    });
  }

  refill(c) {
    c.ready = true;
    this.w.anims.add(0.45, (u) => { c.coin.s = easeOutBack(u); });
  }

  get waiting() { return this.cars.some((c) => c.ready); }

  /** Začal dotyk na parkovisku? (bod na zemi s malou rezervou) */
  contains(p) {
    const s = this.spec; const m = 1.5;
    return this.cars.length > 0 && p.x > s.x0 - m && p.x < s.x1 + m && p.z > s.z0 - m && p.z < s.z1 + m;
  }

  /** Úsek pohybu prsta v pixeloch: vyberie všetky autá, okolo ktorých prešiel. */
  sweep(x0, y0, x1, y1, project) {
    const len2 = (x1 - x0) ** 2 + (y1 - y0) ** 2;
    for (const c of this.cars) {
      if (!c.ready) continue;
      for (const h of [1.1, 4.1]) { // stačí trafiť auto alebo mincu nad ním
        const s = project(v.set(c.x, h, c.z));
        const t = len2 ? clamp(((s.x - x0) * (x1 - x0) + (s.y - y0) * (y1 - y0)) / len2, 0, 1) : 0;
        const d = Math.hypot(s.x - x0 - (x1 - x0) * t, s.y - y0 - (y1 - y0) * t);
        if (d < clamp(s.scale * 2.4, 26, 90)) { this.collect(c); break; }
      }
    }
  }

  collect(c) {
    c.ready = false; c.coin.s = 0;
    this.w.fx.coins(v.set(c.x, 2.6, c.z), 3);
    this.w.anims.add(0.55, (u) => {
      const k = Math.sin(u * Math.PI);
      c.car.set(c.x, 0.1 + k * 1.3, c.z, c.ry, 1 + 0.12 * k, 1 + 0.22 * Math.sin(u * Math.PI * 3) * (1 - u), 0.12 * Math.sin(u * Math.PI * 4) * (1 - u));
    }, () => c.car.set(c.x, 0.1, c.z, c.ry));
    this.w.anims.add(0.01, () => {}, () => this.refill(c), REFILL + rand() * 8);
  }

  /** Zlatý rám: svieti, keď je čo vybrať, a zosilnie, kým prst zbiera. */
  update(dt, time, collecting) {
    const on = this.waiting ? (collecting ? 1 : 0.5 + 0.22 * Math.sin(time * 3)) : 0;
    this.glow += (on - this.glow) * Math.min(1, dt * 7);
    this.frame.material.opacity = this.glow; this.frame.visible = this.glow > 0.02;
  }
}

function frameMesh(s, pal) {
  const pos = []; const y = 0.2; const o = 1.5; const t = 0.75;
  const r = (x0, z0, x1, z1) => pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
  const [a, b, c, d] = [s.x0 - o, s.z0 - o, s.x1 + o, s.z1 + o];
  r(a, b, c, b + t); r(a, d - t, c, d); r(a, b + t, a + t, d - t); r(c - t, b + t, c, d - t);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: pal.paintYellow, transparent: true, opacity: 0, depthWrite: false }));
}
