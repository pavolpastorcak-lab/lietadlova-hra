// Krajina ako kruhový zásobník: zem je z úzkych pásov naprieč trasou, veci na nej z blokov. Pás, ktorý odletel doľava, sa
// prepíše na nový vpravo za okrajom alebo v hmle, takže počas letu nič nevzniká a nerastie pamäť. Tvar a farby: land.js.
import * as THREE from '../three.js';
import { modelOf } from './models.js';

/** Hĺbky radov zeme (hustejšie vpredu). Medzi radmi `road` a `road + 1` vedie cesta. */
export function rowsOf(cfg) {
  const R = cfg.road.at, h = cfg.road.half;
  const rows = [0, 24, 40, 50, 60, 70, 80, 90, R - h, R + h, 116, 128, 140, 153, 166, 180, 194, 209, 224, 240, 257, 275, 294, 314, 335, 357, 380, 404, 430, 458, 490, 526, 568, 625];
  return { rows, road: rows.indexOf(R - h) };
}

// Zhora daný počet vrcholov, farba a svietenie; normály počíta materiál z plôch (flatShading).
function buffers(verts, glow) {
  const g = new THREE.BufferGeometry();
  const add = (name, size) => { const a = new THREE.BufferAttribute(new Float32Array(verts * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a.array; };
  const out = { g, pos: add('position', 3), col: add('color', 3), glow: add('glow', 1) };
  if (!glow) out.glow.fill(0);
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(verts * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return out;
}

class Ring {
  /** count úsekov po `tris` trojuholníkov, každý široký `width`; prvý viditeľný začína na `back`. */
  constructor(material, count, tris, width, back, glow) {
    Object.assign(this, { count, tris, width, back }, buffers(count * tris * 3, glow));
    this.mesh = new THREE.Mesh(this.g, material);
    this.mesh.frustumCulled = false;
    this.next = 0;
  }

  /** Nová trasa: všetko od začiatku. */
  reset(land) {
    this.land = land;
    this.first = this.next = Math.floor(this.back / this.width);
    this.advance(0);
    for (const a of Object.values(this.g.attributes)) { a.clearUpdateRanges(); a.needsUpdate = true; }
  }

  /** Dopíše úseky, ktoré pri prejdenej vzdialenosti `travel` treba. */
  advance(travel) {
    const first = Math.floor((travel + this.back) / this.width);
    this.next = Math.max(this.next, first);   // po dlhej prestávke sa preskočené úseky nepíšu
    while (this.next < first + this.count) {
      const i = this.next++, at = (((i % this.count) + this.count) % this.count) * this.tris * 3;
      this.write(i, at);
      for (const [name, size] of [['position', 3], ['color', 3], ['glow', 1]]) {
        const a = this.g.attributes[name];
        a.addUpdateRange(at * size, this.tris * 3 * size);
        a.needsUpdate = true;
      }
    }
    this.first = first;
    this.mesh.position.x = -travel;
  }

  put(v, x, y, z, c, glow) {
    const i = v * 3;
    this.pos[i] = x; this.pos[i + 1] = y; this.pos[i + 2] = z;
    this.col[i] = c[0]; this.col[i + 1] = c[1]; this.col[i + 2] = c[2];
    this.glow[v] = glow;
  }
}

export class Ground extends Ring {
  constructor(material, cfg) {
    const { rows, road } = rowsOf(cfg), width = (cfg.ahead - cfg.back) / cfg.strips;
    super(material, cfg.strips, (rows.length - 1) * 2, width, cfg.back, false);
    Object.assign(this, { cfg, rows, road, edges: new Map() });
  }

  reset(land) { this.edges.clear(); super.reset(land); }

  /** Hrana medzi úsekmi: body všetkých radov. Susedné pásy ju majú spoločnú, preto medzi nimi nie je medzera. */
  edge(i) {
    if (this.edges.has(i)) return this.edges.get(i);
    const { land: L, cfg, rows, width } = this, s0 = i * width, shift = L.roadAt(s0) - cfg.road.at;
    const pts = rows.map((base, j) => {
      const isRoad = j === this.road || j === this.road + 1, free = !isRoad && j > 0 && j < rows.length - 1;
      const s = s0 + (free ? (L.rnd(i, j) - 0.5) * width * 0.5 : 0);
      const gap = free ? Math.min(base - rows[j - 1], rows[j + 1] - base) : 0;
      const d = base + shift * Math.max(0, 1 - Math.abs(base - cfg.road.at) / (base < cfg.road.at ? 64 : 150)) + (free ? (L.rnd(i, j + 50) - 0.5) * gap * 0.45 : 0);
      let y = L.height(s, d);
      if (isRoad) y = Math.max(y, 0.5);   // cez vodu mostom
      return [s, y, d];
    });
    this.edges.set(i, pts);
    this.edges.delete(i - 3);
    return pts;
  }

  write(i, at) {
    const { land: L, cfg, rows } = this, a = this.edge(i), b = this.edge(i + 1), side = L.side;
    let v = at;
    const tri = (p, q, r, j, n) => {
      const cell = { col: i, fs: Math.floor(i / 3), fd: Math.floor(j / 3), road: side < 0 && j === this.road, seam: side > 0 && j === 0 };
      const c = L.color((p[0] + q[0] + r[0]) / 3, (p[2] + q[2] + r[2]) / 3, (p[1] + q[1] + r[1]) / 3, Math.min(p[1], q[1], r[1]), cell, n);
      const list = side < 0 ? [p, q, r] : [p, r, q];
      for (const k of list) this.put(v++, k[0], cfg.ground + k[1], k[2] * side, c, 0);
    };
    for (let j = 0; j < rows.length - 1; j++) {
      const p = a[j], q = b[j], r = b[j + 1], t = a[j + 1];
      if ((i + j) & 1) { tri(p, q, r, j, j * 2); tri(p, r, t, j, j * 2 + 1); } else { tri(p, q, t, j, j * 2); tri(q, r, t, j, j * 2 + 1); }
    }
  }
}

export class Things extends Ring {
  constructor(material, cfg) {
    super(material, cfg.blocks, cfg.blockTris, (cfg.ahead - cfg.back) / cfg.blocks, cfg.back, true);
    this.cfg = cfg;
    this.share = 1;   // úsporný režim: menej stromov
  }

  write(i, at) {
    const { land: L, cfg, width } = this, a = i * width, b = a + width, end = at + this.tris * 3;
    let v = at;
    const homes = L.homes(a - 12, b + 12);
    const list = [...homes.filter((h) => h.s >= a && h.s < b), ...L.trees(a, b, homes).filter((_, n) => n % 10 < this.share * 10)];
    for (const o of list) {
      const m = modelOf(o);
      if (v + m.tris * 3 > end) continue;   // blok je plný
      const pal = L.pals[o.end], c = Math.cos(o.ry), s = Math.sin(o.ry), y0 = cfg.ground + (o.y ?? L.height(o.s, o.d)) - 0.3, k = o.k;
      const dark = o.kind === 'tower' || o.pick * 7 % 1 < cfg.village.lit ? 1 : 0;   // nie všade svieti
      for (let t = 0; t < m.tris; t++) {
        const src = pal[m.c[t]], rgb = Array.isArray(src[0]) ? src[Math.floor(o.pick * src.length) % src.length] : src;
        for (let q = 0; q < 3; q++) {
          const n = (t * 3 + q) * 3, x = m.p[n] * k, z = m.p[n + 2] * k;
          this.put(v++, o.s + x * c + z * s, y0 + m.p[n + 1] * k, L.side * o.d - x * s + z * c, rgb, m.g[t] * dark);
        }
      }
    }
    while (v < end) this.put(v++, a, cfg.ground - 40, 0, [0, 0, 0], 0);   // zvyšok bloku sú nulové trojuholníky
  }
}
