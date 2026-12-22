// Mince a konfety. Každý druh je jedna inštancovaná sieť, takže stovka kúskov = dve vykreslenia.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { worldMat } from './material.js';
import { easeInOut } from './util.js';

const m4 = new THREE.Matrix4(); const q4 = new THREE.Quaternion(); const e3 = new THREE.Euler();
const s3 = new THREE.Vector3(); const tint = new THREE.Color();
const MAX = 160;

function coinGeo(pal) {
  const g = new Geo();
  g.cyl(0.9, 0.9, 0.26, 16, pal.coin, { rx: Math.PI / 2, glow: 2 });
  g.cyl(0.62, 0.62, 0.34, 12, pal.coinInner, { rx: Math.PI / 2, glow: 2 });
  return g.build();
}
const bitGeo = (pal) => new Geo().box(0.55, 0.55, 0.14, pal.tintBase, { glow: -1 }).build();

export class Fx {
  constructor(scene, pal, hud) {
    this.pal = pal; this.hud = hud;
    const make = (geo) => {
      const m = new THREE.InstancedMesh(geo, worldMat, MAX);
      m.count = 0; m.frustumCulled = false; scene.add(m);
      return m;
    };
    this.coinMesh = make(coinGeo(pal)); this.bitMesh = make(bitGeo(pal));
    this.bitMesh.setColorAt(0, tint);
    this.hover = new Set(); // mince čakajúce nad autami: { p, s, phase }
    this.fly = []; this.bits = []; this.time = 0;
    this.target = new THREE.Vector3();
  }

  /** Mince vyskočia z miesta a potom letia k počítadlu. */
  coins(p, n) {
    for (let i = 0; i < n && this.fly.length < 90; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random();
      this.fly.push({ p: p.clone(), v: new THREE.Vector3(Math.cos(a) * 4, 11 + Math.random() * 5, Math.sin(a) * 4), t: 0, wait: 0.75 + i * 0.09, from: null, ry: a });
    }
  }

  confetti(p, n, power = 1, colors = this.pal.confetti) {
    for (let i = 0; i < n && this.bits.length < MAX; i++) {
      const a = Math.random() * Math.PI * 2; const k = (3 + Math.random() * 7) * power;
      this.bits.push({
        p: p.clone(), v: new THREE.Vector3(Math.cos(a) * k, (9 + Math.random() * 11) * power, Math.sin(a) * k), t: 0,
        life: 1.5 + Math.random() * 0.9, c: colors[i % colors.length], r: Math.random() * 6, s: 1 + Math.random() * 1.1, g: 17,
      });
    }
  }

  /** Obláčik prachu alebo dymu od kolies. */
  puff(p, n, size = 1.6, color = this.pal.dust) {
    for (let i = 0; i < n && this.bits.length < MAX; i++) {
      const a = Math.random() * Math.PI * 2; const k = 2 + Math.random() * 4;
      this.bits.push({ p: p.clone(), v: new THREE.Vector3(Math.cos(a) * k, 1 + Math.random() * 2.5, Math.sin(a) * k), t: 0, life: 0.6 + Math.random() * 0.4, c: color, r: a, s: size, g: 2 });
    }
  }

  spark(p) {
    if (this.bits.length > MAX - 30) return;
    this.bits.push({ p: p.clone(), v: new THREE.Vector3((Math.random() - 0.5) * 3, 3 + Math.random() * 2, (Math.random() - 0.5) * 3), t: 0, life: 0.5, c: this.pal.coin, r: Math.random() * 6, s: 0.9, g: 6 });
  }

  update(dt, cam) {
    this.time += dt;
    const C = this.coinMesh; let n = 0;
    for (const h of this.hover) {
      if (n >= MAX || h.s <= 0.01) continue;
      const y = h.p.y + Math.sin(this.time * 2.6 + h.phase) * 0.28;
      q4.setFromEuler(e3.set(0, this.time * 2.2 + h.phase, 0));
      C.setMatrixAt(n++, m4.compose(s3.set(h.p.x, y, h.p.z).clone(), q4, s3.setScalar(h.s * 1.15)));
    }
    this.target.set(0, 0.88, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(26).add(cam.position);
    this.fly = this.fly.filter((c) => {
      c.t += dt; let s = 1.15;
      if (c.t < c.wait) {
        c.v.y -= 26 * dt; c.p.addScaledVector(c.v, dt);
        if (c.p.y < 0.9 && c.v.y < 0) { c.p.y = 0.9; c.v.y *= -0.45; c.v.x *= 0.6; c.v.z *= 0.6; }
      } else {
        c.from ||= c.p.clone();
        const u = Math.min(1, (c.t - c.wait) / 0.55); const k = easeInOut(u);
        c.p.lerpVectors(c.from, this.target, k); c.p.y += Math.sin(u * Math.PI) * 4;
        s = 1.15 * (1 - 0.62 * k);
        if (u >= 1) { this.hud.add(1); return false; }
      }
      if (n < MAX) C.setMatrixAt(n++, m4.compose(c.p, q4.setFromEuler(e3.set(0, c.ry + c.t * 9, 0)), s3.setScalar(s)));
      return true;
    });
    C.count = n; C.visible = n > 0; C.instanceMatrix.needsUpdate = true;

    const B = this.bitMesh; n = 0;
    this.bits = this.bits.filter((b) => {
      b.t += dt; if (b.t > b.life) return false;
      b.v.y -= b.g * dt; b.v.multiplyScalar(Math.exp(-1.3 * dt)); b.p.addScaledVector(b.v, dt);
      if (b.p.y < 0.2) { b.p.y = 0.2; b.v.set(0, 0, 0); }
      const s = b.s * Math.min(1, (b.life - b.t) * 3);
      B.setMatrixAt(n, m4.compose(b.p, q4.setFromEuler(e3.set(b.r + b.t * 5, b.r * 2 + b.t * 3, 0)), s3.setScalar(Math.max(0.001, s))));
      B.setColorAt(n++, tint.set(b.c));
      return true;
    });
    B.count = n; B.visible = n > 0; B.instanceMatrix.needsUpdate = true; B.instanceColor.needsUpdate = true;
  }
}

/** Počítadlo mincí hore. Ukáže sa až pri prvej minci, nič sa neukladá. */
export class Hud {
  constructor() { this.el = document.getElementById('coins'); this.num = this.el.querySelector('b'); this.n = 0; }
  add(k) {
    this.n += k; this.num.textContent = this.n;
    this.el.classList.add('show', 'bump');
    clearTimeout(this.t); this.t = setTimeout(() => this.el.classList.remove('bump'), 90);
  }
}
