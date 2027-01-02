// Skladačka geometrie: z veľa malých tvarov spraví jednu sieť s farbou vo vrcholoch (= jedno vykreslenie).
// Atribút glow: 0 = nesvieti, 0..1 = v noci svieti teplým svetlom, 2 = v noci svieti vlastnou farbou,
// -1 = lak auta (farbu dodá inštancia).
import * as THREE from './three.js';
import { rand } from './util.js';

const col = new THREE.Color();
const mat = new THREE.Matrix4();
const tmp = new THREE.Matrix4();
const v = new THREE.Vector3();
const eul = new THREE.Euler();
const quat = new THREE.Quaternion();
const nm = new THREE.Matrix3();

export class Geo {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.g = [];
    this.base = new THREE.Matrix4();
  }

  /** Všetko pridané vo fn bude posunuté a otočené. */
  at(x, y, z, ry, fn, k = 1) {
    const old = this.base.clone();
    this.base.multiply(tmp.makeRotationY(ry).setPosition(x, y, z));
    if (k !== 1) this.base.scale({ x: k, y: k, z: k });
    fn(this);
    this.base.copy(old);
    return this;
  }

  /** color: '#hex' alebo fn(index trojuholníka) → '#hex' */
  add(geom, color, o = {}) {
    const g = geom.index ? geom.toNonIndexed() : geom;
    if (!o.smooth) g.computeVertexNormals();
    eul.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ');
    const s = o.s ?? 1;
    v.set(...(Array.isArray(s) ? s : [s, s, s]));
    mat.compose(new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0), quat.setFromEuler(eul), v);
    if (o.matrix) mat.multiply(o.matrix);
    mat.premultiply(this.base);
    nm.getNormalMatrix(mat);
    const P = g.attributes.position;
    const N = g.attributes.normal;
    const glow = o.glow || 0;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(mat);
      this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      this.n.push(v.x, v.y, v.z);
      if (i % 3 === 0) {
        const hex = typeof color === 'function' ? color(i / 3) : color;
        col.set(hex);
        if (o.jitter) col.multiplyScalar(1 + (rand() - 0.5) * o.jitter);
      }
      this.c.push(col.r, col.g, col.b);
      this.g.push(typeof glow === 'function' ? glow(Math.floor(i / 3)) : glow);
    }
    return this;
  }

  box(w, h, d, color, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }

  /** Kváder stojaci na zemi (y = spodok) so skosenými hranami. Vyzerá mäkšie než obyčajný kváder. */
  slab(w, h, d, b, color, o = {}) {
    const ring = (i, y) => {
      const x = w / 2 - i; const z = d / 2 - i; const k = b;
      return [[x - k, z], [x, z - k], [x, -z + k], [x - k, -z], [-x + k, -z], [-x, -z + k], [-x, z - k], [-x + k, z]]
        .map(([a, c]) => new THREE.Vector3(a, y, c));
    };
    return this.loft([ring(0, 0), ring(0, h - b), ring(b, h)], color, { capEnd: true, ...o });
  }

  cyl(r0, r1, h, seg, color, o = {}) {
    return this.add(new THREE.CylinderGeometry(r1, r0, h, seg, 1), color, o);
  }

  ball(r, detail, color, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, detail), color, o); }

  /** Vodorovný obdĺžnik na zemi. */
  rect(x0, z0, x1, z1, y, color, o = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(
      [x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0], 3));
    return this.add(g, color, o);
  }

  /** Vodorovný kruh. */
  disc(x, z, r, y, color, seg = 20, o = {}) {
    return this.add(new THREE.CircleGeometry(r, seg), color, { x, y, z, rx: -Math.PI / 2, ...o });
  }

  /** Čiara na zemi z bodu do bodu. */
  line(x0, z0, x1, z1, w, y, color, o = {}) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    this.at((x0 + x1) / 2, y, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0), () => {
      this.rect(-len / 2, -w / 2, len / 2, w / 2, 0, color, o);
    });
    return this;
  }

  /** Potiahne povrch cez prierezy (polia Vector3 s rovnakým počtom bodov). color môže byť fn(prierez, segment). */
  loft(rings, color, o = {}) {
    const m = rings[0].length;
    const pos = [];
    const idx = [];
    const tag = [];
    rings.forEach((r) => r.forEach((q) => pos.push(q.x, q.y, q.z)));
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < m; j++) {
        const a = i * m + j; const b = i * m + ((j + 1) % m); const c = a + m; const d = b + m;
        idx.push(a, b, c, b, d, c);
        tag.push([i, j], [i, j]);
      }
    }
    const cap = (i, flip) => {
      for (let j = 1; j < m - 1; j++) {
        const a = i * m; const b = a + j; const c = a + j + 1;
        idx.push(...(flip ? [a, c, b] : [a, b, c]));
        tag.push([i, j]);
      }
    };
    if (o.capStart) cap(0, true);
    if (o.capEnd) cap(rings.length - 1, false);
    if (o.flip) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    if (o.smooth) g.computeVertexNormals();
    const f = typeof color === 'function' ? (k) => color(tag[k][0], tag[k][1]) : color;
    return this.add(g, f, o);
  }

  get triangles() { return this.p.length / 9; }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1));
    this.p = this.n = this.c = this.g = null;
    g.computeBoundingSphere();
    return g;
  }
}

/** Vodorovný trojuholník vo výške y z bodov [x, z], vždy plochou hore (materiály sú jednostranné). */
export function flatTri(g, a, b, c, y, color) {
  const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
  const p = new THREE.BufferGeometry();
  p.setAttribute('position', new THREE.Float32BufferAttribute((up ? [a, b, c] : [a, c, b]).flatMap(([x, z]) => [x, y, z]), 3));
  g.add(p, color);
}

/** Spojí hotové siete zo skladačky (rovnaké atribúty) do jednej = jedno vykreslenie. */
export function merge(parts) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(parts[0].attributes)) {
    const data = new Float32Array(parts.reduce((n, q) => n + q.attributes[name].array.length, 0));
    let at = 0;
    for (const q of parts) { data.set(q.attributes[name].array, at); at += q.attributes[name].array.length; }
    g.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  g.computeBoundingSphere();
  return g;
}
