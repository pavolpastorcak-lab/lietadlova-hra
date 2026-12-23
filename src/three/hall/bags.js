// Kufre z receptu (systems/hallPeople.js): stoja v počiatku, predkom k +z. gift = vianočný darček namiesto kufra.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';

const round = { smooth: true };
const arch = (r, tube) => new THREE.TorusGeometry(r, tube, 6, 14, Math.PI);

const SHAPES = {
  wheels(g, b, c) {
    g.slab(1.16, 1.42, 0.66, 0.16, b.color, { y: 0.16 });
    for (const x of [-0.3, 0, 0.3]) g.box(0.08, 1.04, 0.05, b.trim, { x, y: 0.88, z: 0.33 });
    for (const s of [-1, 1]) {
      g.cyl(0.035, 0.035, 0.4, 6, c.metal, { x: s * 0.26, y: 1.76, z: -0.12 });
      g.cyl(0.13, 0.13, 0.14, 10, c.dark, { x: s * 0.42, y: 0.13, z: 0.1, rz: Math.PI / 2 });
    }
    g.box(0.66, 0.11, 0.14, c.dark, { y: 1.98, z: -0.12 });
  },
  classic(g, b, c) {
    g.slab(1.5, 1.0, 0.56, 0.12, b.color);
    for (const x of [-0.42, 0.42]) g.box(0.16, 1.02, 0.6, b.trim, { x, y: 0.51 });
    g.add(arch(0.26, 0.06), c.dark, { y: 1.0 });
    for (const x of [-0.42, 0.42]) g.box(0.2, 0.14, 0.05, c.gold, { x, y: 0.82, z: 0.31 });
  },
  backpack(g, b, c) {
    g.slab(1.02, 1.3, 0.62, 0.15, b.color);
    g.slab(0.74, 0.56, 0.24, 0.05, b.trim, { y: 0.14, z: 0.34 });
    g.box(0.5, 0.05, 0.03, c.gold, { y: 0.6, z: 0.46 });
    g.add(arch(0.17, 0.055), c.dark, { y: 1.3 });
    for (const s of [-1, 1]) g.box(0.13, 0.9, 0.12, c.dark, { x: s * 0.56, y: 0.68, z: -0.1, rz: -s * 0.06 });
  },
  sport(g, b, c) {
    g.cyl(0.46, 0.46, 1.38, 16, b.color, { y: 0.46, rz: Math.PI / 2, ...round });
    for (const s of [-1, 1]) g.cyl(0.47, 0.47, 0.1, 16, b.trim, { x: s * 0.7, y: 0.46, rz: Math.PI / 2 });
    g.cyl(0.475, 0.475, 0.16, 16, c.white, { y: 0.46, rz: Math.PI / 2 });
    g.add(arch(0.3, 0.06), c.dark, { y: 0.86 });
  },
  kid(g, b, c) {
    g.slab(1.04, 0.98, 0.56, 0.14, b.color, { y: 0.14 });
    for (const s of [-1, 1]) {   // ušká a očká: kufrík ako zvieratko
      g.ball(0.2, 1, b.color, { x: s * 0.36, y: 1.16, ...round });
      g.ball(0.1, 1, c.pink, { x: s * 0.36, y: 1.16, z: 0.13, ...round });
      g.ball(0.085, 1, c.dark, { x: s * 0.2, y: 0.76, z: 0.28, ...round });
      g.cyl(0.11, 0.11, 0.12, 10, c.dark, { x: s * 0.34, y: 0.11, z: 0.08, rz: Math.PI / 2 });
    }
    g.ball(0.19, 1, c.white, { y: 0.5, z: 0.25, s: [1.2, 0.8, 0.6], ...round });
    g.ball(0.065, 1, c.dark, { y: 0.56, z: 0.38, ...round });
    g.add(arch(0.2, 0.05), c.metal, { y: 1.1 });
  },
};

function box(g, gift) {
  g.box(1.2, 0.96, 0.8, gift.color, { y: 0.48 });
  g.box(1.3, 0.2, 0.9, gift.color, { y: 1.02 });
  g.box(0.22, 1.14, 0.94, gift.ribbon, { y: 0.57 });
  g.box(1.34, 0.22, 0.2, gift.ribbon, { y: 1.04 });
  for (const s of [-1, 1]) g.add(new THREE.TorusGeometry(0.2, 0.08, 6, 12), gift.ribbon, { x: s * 0.2, y: 1.28, rz: -s * 0.6 });
}

/** Diely jedného kufra pre crowd.merge. c = bags.json parts; gift = { color, ribbon } (čísla alebo '#hex') alebo null. */
export function bagParts(b, c, gift) {
  const g = new Geo();
  if (gift) box(g, gift); else SHAPES[b.kind](g, b, c);
  const geo = g.build();
  geo.scale(b.size, b.size, b.size);
  return [{ geo, mood: 0 }];
}

export const BAG_KINDS = Object.keys(SHAPES);
