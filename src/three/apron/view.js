// Uvoľňovanie vo svete 3D letiska (C1): všetky vozidlá v jednej zlúčenej sieti (jedno vykreslenie; hýbe sa len
// jej úsek), jemne nakreslená plocha pod nimi a krúžok lampy. Pri odchode zo scény všetko zmizne a letisko je ako predtým.
import * as THREE from '../three.js';
import { glossMat, worldMat } from '../material.js';
import { Geo } from '../geo.js';
import { GROUND, cellAt } from './math.js';
import { partGeo, linkGeo } from './models.js';

const SURFACE = 0.14;        // nad betónom aj nad čiarami rolovacej dráhy
const ARC = 16;              // dielikov v polkruhu krúžku lampy
const white = new THREE.Color('#ffffff');
let ringMat = null;          // vytvorí sa raz (rovnaký program pri každom vstupe)

export class ApronView {
  /** o = { cfg (apron.json), level, lays (math.layout pre každé vozidlo), seed } */
  constructor(world, { cfg, level, lays, seed }) {
    this.world = world;
    this.cfg = cfg;
    this.lays = lays;
    this.meshes = [];
    this.ground = this.add(groundGeo(cfg, level.cols, level.cut), worldMat);
    this.vehicles = this.add(this.merged(lays, seed), glossMat);
    this.vehicles.frustumCulled = false;
    ringMat ||= new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, fog: false, transparent: true });
    this.ring = this.add(ringGeo(cfg), ringMat);
    this.ring.frustumCulled = false;
    this.ring.renderOrder = 10;
    this.ring.visible = false;
    world.built?.show({ scene: 'apron' });   // most by stál cez bránu
  }

  add(geo, material) {
    const m = new THREE.Mesh(geo, material);
    m.receiveShadow = material !== ringMat;
    m.matrixAutoUpdate = true;
    this.world.scene.add(m);
    this.meshes.push(m);
    return m;
  }

  // Dieliky všetkých vozidiel za sebou; this.ranges[i] = úseky vozidla i (dieliky, potom spojky).
  merged(lays, seed) {
    const { cfg } = this, pal = this.world.pal, colors = cfg.colors;
    const col = { shade: pal.carShade, arrow: colors.arrow, arrowEdge: colors.arrowEdge };
    const geos = [];
    let at = 0;
    this.ranges = lays.map((lay, i) => {
      const body = colors.body[(seed + i * 3) % colors.body.length];
      const list = lay.parts.map((p, j) => partGeo(p.type, p, body, pal, col, colors.case.map((_, k) => colors.case[(k + i + j * 2) % colors.case.length])));
      for (let j = 1; j < lay.parts.length; j++) list.push(linkGeo(colors.link));
      return list.map((g) => {
        const geo = g.build(), count = geo.attributes.position.count, range = { start: at, count };
        geos.push(geo);
        at += count;
        return range;
      });
    });
    const out = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['glow', 1]]) {
      const data = new Float32Array(at * size);
      let o = 0;
      for (const g of geos) { data.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
      out.setAttribute(name, new THREE.BufferAttribute(data, size));
      if (name !== 'glow') (this.base ||= {})[name] = data.slice();
    }
    geos.forEach((g) => g.dispose());
    out.boundingSphere = new THREE.Sphere(new THREE.Vector3(cfg.place.x, 1, cfg.place.z), 100);
    return out;
  }

  // Zapíše úsek vrcholov: miestny model → natočený a zmenšený na mieste b ({x, z, ry}).
  write(range, b, sx, sy, sz) {
    const P = this.vehicles.geometry.attributes.position, N = this.vehicles.geometry.attributes.normal;
    const p = this.base.position, n = this.base.normal, s = Math.sin(b.ry), c = Math.cos(b.ry);
    const hidden = sx <= 0;
    for (let i = range.start * 3, end = i + range.count * 3; i < end; i += 3) {
      if (hidden) { P.array[i] = b.x; P.array[i + 1] = -10; P.array[i + 2] = b.z; continue; }
      const x = p[i] * sx, y = p[i + 1] * sy, z = p[i + 2] * sz;
      P.array[i] = b.x + x * c + z * s; P.array[i + 1] = GROUND + y; P.array[i + 2] = b.z - x * s + z * c;
      N.array[i] = n[i] * c + n[i + 2] * s; N.array[i + 1] = n[i + 1]; N.array[i + 2] = -n[i] * s + n[i + 2] * c;
    }
    for (const a of [P, N]) { a.addUpdateRange?.(range.start * 3, range.count * 3); a.needsUpdate = true; }
  }

  /** Postaví vozidlo i na dané kvádre dielikov (math.boxes alebo leave.framesAt); spojky sa natiahnu medzi ne. */
  place(i, frames) {
    const ranges = this.ranges[i];
    frames.forEach((b, j) => { const k = b.scale ?? 1; this.write(ranges[j], b, k, k, k); });
    for (let j = 1; j < frames.length; j++) {
      const a = frames[j - 1], b = frames[j], ka = a.scale ?? 1, kb = b.scale ?? 1;
      const rx = a.x - Math.sin(a.ry) * a.l / 2, rz = a.z - Math.cos(a.ry) * a.l / 2;   // zadok predošlého
      const fx = b.x + Math.sin(b.ry) * b.l / 2, fz = b.z + Math.cos(b.ry) * b.l / 2;   // predok tohto
      const k = Math.min(ka, kb) > 0.6 ? 1 : 0;
      this.write(ranges[frames.length + j - 1], { x: (rx + fx) / 2, z: (rz + fz) / 2, ry: Math.atan2(rx - fx, rz - fz) }, k, k, k * (Math.hypot(rx - fx, rz - fz) + 0.3));
    }
  }

  /** Bliknutie vozidla: k = 0 (farby modelu) .. 1 (skoro biele). */
  tint(i, k) {
    const C = this.vehicles.geometry.attributes.color, base = this.base.color;
    for (const { start, count } of this.ranges[i]) {
      for (let v = start * 3, end = v + count * 3; v < end; v += 3) {
        C.array[v] = base[v] + (white.r - base[v]) * k;
        C.array[v + 1] = base[v + 1] + (white.g - base[v + 1]) * k;
        C.array[v + 2] = base[v + 2] + (white.b - base[v + 2]) * k;
      }
      C.addUpdateRange?.(start * 3, count * 3);
    }
    C.needsUpdate = true;
  }

  /** Krúžok lampy okolo celého vozidla (box = { x, z, ry, l, w, h }, pri vláčiku ťahač) alebo null. */
  circle(box, t = 0) {
    this.ring.visible = !!box;
    if (!box) return;
    this.ring.position.set(box.x, GROUND + box.h / 2, box.z);
    this.ring.rotation.y = box.ry;
    const r = box.w / 2 + this.cfg.help.ringGap + 0.12 * Math.sin(t * 6);
    stadium(this.ring.geometry, r, Math.max(0, (box.l - box.w) / 2));
  }

  /** Čo v zábere netreba: mraky, autá letiska a stromy navyše. Volá sa pred každou snímkou. */
  trim() {
    const w = this.world;
    w.clouds.visible = false;
    w.extraTrees.visible = false;
    for (const m of Object.values(w.fleet.kinds)) m.visible = false;
  }

  /** Letisko presne ako predtým. */
  dispose() {
    const w = this.world;
    w.clouds.visible = w.place?.clouds !== false;
    w.extraTrees.visible = !w.lite;
    for (const m of Object.values(w.fleet.kinds)) m.visible = true;
    w.built?.show();
    this.meshes.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); });
    this.meshes = [];
  }
}

// Obal (konvexný) bodov [x, z].
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const out = [];
    for (const q of list) {
      while (out.length > 1) {
        const [a, b] = out.slice(-2);
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(q);
    }
    out.pop();
    return out;
  };
  return half(p).concat(half([...p].reverse()));
}

// Zaoblený obrys plochy: nie odhryznutý štvorec, ale oblý tvar okolo všetkých políčok.
function outline(cfg, n, cut) {
  const pts = [], h = cfg.place.cell / 2 + 0.45;
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      if (Math.min(x, n - 1 - x) + Math.min(y, n - 1 - y) < cut) continue;
      const [cx, cz] = cellAt(cfg.place, n, x, y);
      for (const i of [-h, h]) for (const k of [-h, h]) pts.push([cx + i, cz + k]);
    }
  }
  const poly = hull(pts), out = [], R = 2.6;
  poly.forEach((v, i) => {
    const toward = (q) => { const dx = q[0] - v[0], dz = q[1] - v[1], len = Math.hypot(dx, dz), t = Math.min(R, len / 2); return [v[0] + (dx / len) * t, v[1] + (dz / len) * t]; };
    const a = toward(poly[(i + poly.length - 1) % poly.length]), b = toward(poly[(i + 1) % poly.length]);
    for (let k = 0; k <= 4; k++) {
      const t = k / 4, m = 1 - t;
      out.push([m * m * a[0] + 2 * m * t * v[0] + t * t * b[0], m * m * a[1] + 2 * m * t * v[1] + t * t * b[1]]);
    }
  });
  return out;
}

function groundGeo(cfg, n, cut) {
  const g = new Geo(), pts = outline(cfg, n, cut), { x, z, cell } = cfg.place, colors = cfg.colors;
  const flat = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const up = (a[1] - z) * (b[0] - x) - (a[0] - x) * (b[1] - z) > 0;
    flat.push(x, SURFACE, z, ...(up ? [a[0], SURFACE, a[1], b[0], SURFACE, b[1]] : [b[0], SURFACE, b[1], a[0], SURFACE, a[1]]));
  });
  const fill = new THREE.BufferGeometry();
  fill.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3));
  g.add(fill, colors.surface);
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.05) g.line(a[0], a[1], b[0], b[1], 0.34, SURFACE + 0.01, colors.edge);
    g.disc(a[0], a[1], 0.17, SURFACE + 0.012, colors.edge, 8);
  });
  const inside = (i, j) => i >= 0 && j >= 0 && i < n && j < n && Math.min(i, n - 1 - i) + Math.min(j, n - 1 - j) >= cut;
  for (let i = 1; i < n; i++) {
    for (let j = 1; j < n; j++) {
      if (inside(i - 1, j - 1) && inside(i, j - 1) && inside(i - 1, j) && inside(i, j)) {
        g.disc(x + (i - n / 2) * cell, z + (j - n / 2) * cell, 0.2, SURFACE + 0.012, colors.mark, 8);
      }
    }
  }
  return g.build();
}

// Krúžok v tvare oválu dráhy: biely pás a v ňom oranžový. Vrcholy prepisuje stadium() podľa vozidla.
const BANDS = [[-0.08, 0.42, 0], [0.04, 0.3, 0.02]];   // [od, do, o koľko vyššie]
function ringGeo(cfg) {
  const each = (ARC + 1) * 2 * 6, colors = new Float32Array(BANDS.length * each * 3);
  ['#ffffff', cfg.colors.ring].forEach((hex, k) => {
    const c = new THREE.Color(hex);
    for (let i = k * each; i < (k + 1) * each; i++) colors.set([c.r, c.g, c.b], i * 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BANDS.length * each * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

// r = polomer koncov, half = polovica rovnej časti (os z = dĺžka vozidla).
function stadium(geo, r, half) {
  const P = geo.attributes.position;
  let o = 0;
  for (const [from, to, y] of BANDS) {
    const edge = (off) => Array.from({ length: (ARC + 1) * 2 }, (_, i) => {
      const end = i > ARC ? 1 : 0, a = ((i - end) / ARC) * Math.PI;
      return [Math.cos(a) * (r + off), y, Math.sin(a) * (r + off) + (end ? -half : half)];
    });
    const a = edge(from), b = edge(to);
    a.forEach((p, i) => {
      const j = (i + 1) % a.length;
      for (const q of [p, b[j], b[i], p, a[j], b[j]]) { P.array.set(q, o); o += 3; }
    });
  }
  P.needsUpdate = true;
}
