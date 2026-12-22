// Autá: tri tvary kreslené ako inštancie (jeden tvar = jedno vykreslenie bez ohľadu na počet áut).
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { glossMat } from './material.js';
import { pick } from './util.js';

const PAINT = { glow: -1 };

function wheels(g, x, zs, r, pal) {
  for (const z of zs) for (const s of [-1, 1]) {
    g.cyl(r, r, 0.42, 10, pal.dark, { x: s * x, y: r, z, rz: Math.PI / 2 });
    g.cyl(r * 0.5, r * 0.5, 0.48, 6, pal.hub, { x: s * x, y: r, z, rz: Math.PI / 2 });
  }
}
function lamps(g, w, y, z0, z1, pal) {
  for (const s of [-1, 1]) {
    g.box(0.42, 0.28, 0.12, pal.lamp, { x: s * w, y, z: z1, glow: 2 });
    g.box(0.4, 0.26, 0.12, pal.lightRed, { x: s * w, y, z: z0, glow: 2 });
  }
}
/** Tmavý tieň priamo pod autom (lacná náhrada tieňa pre pohyblivé autá). */
const under = (g, w, d, pal) => g.add(new THREE.CircleGeometry(1, 12), pal.carShade, { y: 0.05, rx: -Math.PI / 2, s: [w, d, 1] });

const SHAPES = {
  small(pal) {
    const g = new Geo();
    under(g, 1.5, 2.5, pal);
    g.slab(2.1, 0.95, 4.3, 0.28, pal.tintBase, { y: 0.38, ...PAINT });
    g.slab(1.8, 0.85, 2.3, 0.3, pal.glassDark, { y: 1.28, z: -0.25 });
    g.slab(1.84, 0.22, 1.9, 0.12, pal.tintBase, { y: 2.02, z: -0.25, ...PAINT });
    wheels(g, 0.95, [-1.3, 1.3], 0.44, pal); lamps(g, 0.68, 0.95, -2.16, 2.16, pal);
    return g;
  },
  van(pal) {
    const g = new Geo();
    under(g, 1.6, 2.9, pal);
    g.slab(2.25, 1.9, 4.9, 0.3, pal.tintBase, { y: 0.4, ...PAINT });
    g.box(2.29, 0.62, 3.1, pal.glassDark, { y: 1.75, z: -0.4 });
    g.box(1.9, 0.72, 0.1, pal.glassDark, { y: 1.72, z: 2.43 });
    g.box(2.32, 0.2, 4.6, pal.trim, { y: 1.12 });
    wheels(g, 1.02, [-1.5, 1.5], 0.47, pal); lamps(g, 0.75, 0.9, -2.46, 2.46, pal);
    return g;
  },
  bus(pal) {
    const g = new Geo();
    under(g, 1.9, 5, pal);
    g.slab(2.7, 2.7, 9, 0.3, pal.tintBase, { y: 0.45, ...PAINT });
    for (let i = 0; i < 5; i++) g.box(2.76, 1, 1.35, pal.glass, { y: 2.2, z: -3.3 + i * 1.6, glow: 0.8 });
    g.box(2.2, 1.35, 0.1, pal.glassDark, { y: 2, z: 4.5 });
    g.box(2.74, 0.28, 8.9, pal.trim, { y: 1.2 });
    wheels(g, 1.22, [-2.9, 2.9], 0.55, pal); lamps(g, 0.9, 0.95, -4.52, 4.52, pal);
    return g;
  },
};
export const carGeo = (kind, pal) => SHAPES[kind](pal);

const m4 = new THREE.Matrix4(); const q4 = new THREE.Quaternion(); const e3 = new THREE.Euler();
const p3 = new THREE.Vector3(); const s3 = new THREE.Vector3();

export class Fleet {
  constructor(scene, pal, caps) {
    this.pal = pal; this.kinds = {};
    for (const [kind, cap] of Object.entries(caps)) {
      const mesh = new THREE.InstancedMesh(carGeo(kind, pal).build(), glossMat, cap);
      mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true;
      mesh.setColorAt(0, new THREE.Color());
      scene.add(mesh);
      this.kinds[kind] = mesh;
    }
  }
  /** Vráti auto s metódou set(x, y, z, natočenie, veľkosť, naklonenie). */
  add(kind, hex = pick(this.pal.cars)) {
    const mesh = this.kinds[kind]; const i = mesh.count++;
    mesh.setColorAt(i, new THREE.Color(hex)); mesh.instanceColor.needsUpdate = true;
    return {
      set(x, y, z, ry, s = 1, sy = s, roll = 0) {
        q4.setFromEuler(e3.set(0, ry, roll, 'YXZ'));
        mesh.setMatrixAt(i, m4.compose(p3.set(x, y, z), q4, s3.set(s, sy, s)));
        mesh.instanceMatrix.needsUpdate = true;
      },
    };
  }
}

/** Premávka na ceste za terminálom: autá idú dookola, každé svojou rýchlosťou. */
export class Traffic {
  constructor(L, fleet) {
    this.t = L.traffic; this.cars = [];
    for (let i = 0; i < this.t.cars; i++) {
      const dir = i % 2 ? 1 : -1; const kind = i % 4 === 1 ? 'bus' : (i % 3 ? 'small' : 'van');
      const step = this.t.half * 2 / Math.ceil(this.t.cars / 2);
      this.cars.push({ car: fleet.add(kind), dir, x: -this.t.half + (i >> 1) * step + dir * 12, z: this.t.z[dir > 0 ? 1 : 0] });
    }
  }
  update(dt) {
    const h = this.t.half;
    for (const c of this.cars) {
      c.x += c.dir * this.t.speed * dt;
      if (c.x > h) c.x -= 2 * h; if (c.x < -h) c.x += 2 * h;
      const edge = Math.min(1, (h - Math.abs(c.x)) / 10); // na okraji mapy sa zmenší do nuly
      c.car.set(c.x, 0.1, c.z, c.dir * Math.PI / 2, Math.max(0.001, edge));
    }
  }
}
