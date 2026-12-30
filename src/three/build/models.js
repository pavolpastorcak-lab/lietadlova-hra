// Modely stavieb (S3): most, parkovisko, svetlá pred dráhou a hasičská stanica. Kreslia sa do spoločnej
// geometrie `things` (three/build/layer.js), preto bez vlastných materiálov a bez náhody (pole jitter sa nepoužíva).
// Pevné stavby sú v súradniciach letiska, voľná má stred v nule a čelo k +z. Stropy trojuholníkov: data/port/builds.json.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { fixedGeo, innerGeo, outerGeo, FLOOR, SEC } from '../bridge.js';
import { lot, lotSpots } from '../ground.js';
import { carGeo } from '../cars.js';

const paint = new THREE.Color();

/** Zapečené auto: lak (glow −1 na bielej) dostane farbu natrvalo, lebo nie je inštancia. */
function car(kind, hex, pal) {
  const g = carGeo(kind, pal).build(), c = g.attributes.color, glow = g.attributes.glow;
  paint.set(hex);
  for (let i = 0; i < glow.count; i++) {
    if (glow.getX(i) > -0.5) continue;
    c.setXYZ(i, c.getX(i) * paint.r, c.getY(i) * paint.g, c.getZ(i) * paint.b);
    glow.setX(i, 0);
  }
  return g;
}

/** Miesta svetiel pred dráhou: pár svetiel na každej priečke (a = layout.approach). */
const bars = (a) => Array.from({ length: a.count }, (_, i) => ({ i, x: a.x0 - (i + 1) * a.step, z: a.z, wide: i % 2 ? 4.4 : 6.4, h: 1 + i * 0.12 }));

/** Body, ktoré v noci žiaria a blikajú smerom k dráhe (pridajú sa do svetiel letiska, žiadne vykreslenie navyše). */
export function lampsOf(id, L, pal) {
  if (id !== 'lights') return [];
  return bars(L.approach).flatMap(({ i, x, z, wide, h }) => [-2, -1, 0, 1, 2].map((k) => ({
    x, y: h + 0.4, z: z + k * wide / 4, color: k ? pal.lightWarm : pal.lightWhite, size: k ? 3 : 4.6, day: 0.75, blink: 0.8, phase: i / L.approach.count,
  })));
}

const MODELS = {
  bridge({ L, pal }) {
    const B = L.bridge, arm = new THREE.Matrix4().makeRotationY(B.parkAngle).setPosition(B.x, FLOOR + 1.35, B.z);
    const outer = outerGeo(pal).build();
    outer.translate(0, 0, B.parkLength - SEC - 1);
    return [fixedGeo(L, pal).build().translate(B.x, 0, B.z), innerGeo(pal).build().applyMatrix4(arm), outer.applyMatrix4(arm)];
  },
  lot2({ L, pal, look }) {
    const spec = L.lots[1], ground = new Geo();
    lot(ground, spec, pal);
    const spots = lotSpots(spec);
    return [ground.build(), ...look.parked.map(([kind, i, color]) => {
      const s = spots[i];
      return car(kind, pal.cars[color % pal.cars.length], pal).rotateY(s.ry).translate(s.x, 0.1, s.z);
    })];
  },
  lights({ L, pal }) {
    const g = new Geo();
    for (const { x, z, wide, h } of bars(L.approach)) {
      g.box(0.24, h, 0.24, pal.metal, { x, y: h / 2, z });
      g.box(0.3, 0.25, wide + 0.6, pal.paintRed, { x, y: h, z });
      for (const s of [-1, 1]) g.box(0.5, 0.4, 0.6, pal.lightWarm, { x, y: h + 0.3, z: z + s * wide / 3, glow: 2 });
    }
    return [g.build()];
  },
  // Hasičská stanica: dvojgaráž, veža so sirénou a auto s rebríkom pred vrátami.
  fire({ pal }) {
    const g = new Geo();
    g.rect(-8, -6, 8, 6, 0.12, pal.concrete);
    g.slab(10.4, 4.6, 6.4, 0.3, pal.paintRed, { x: -2.2, z: -2.2 });
    g.slab(11, 0.7, 7, 0.3, pal.roof, { x: -2.2, y: 4.6, z: -2.2 });
    for (const x of [-4.7, 0.3]) {
      g.box(4, 3.4, 0.2, pal.wall, { x, y: 1.7, z: 1.05 });
      g.box(3.4, 0.7, 0.24, pal.glass, { x, y: 2.6, z: 1.06, glow: 0.8 });
      for (const y of [0.7, 1.4]) g.box(3.8, 0.12, 0.24, pal.metalDark, { x, y, z: 1.06 });
    }
    g.slab(3.4, 9, 3.4, 0.3, pal.wall, { x: 5.6, z: -3.4 });
    g.cyl(2.7, 0.1, 2.2, 4, pal.paintRed, { x: 5.6, y: 10.4, z: -3.4, ry: Math.PI / 4 });
    for (const y of [4.4, 7.2]) g.box(1.4, 1.2, 0.2, pal.glass, { x: 5.6, y, z: -1.65, glow: 0.85 });
    g.box(0.7, 0.6, 0.7, pal.lightRed, { x: 5.6, y: 9.2, z: -1.9, glow: 2 });
    g.at(3.6, 0, 3.4, Math.PI / 2, () => {   // auto stojí bokom k hráčovi, nech je vidno rebrík
      g.slab(2.4, 1.7, 4.2, 0.25, pal.paintRed, { y: 0.6, z: -0.6 });
      g.slab(2.4, 2.2, 1.6, 0.3, pal.paint, { y: 0.6, z: 2.4 });
      g.box(2.44, 0.7, 1, pal.glassDark, { y: 2.1, z: 2.6 });
      for (const x of [-0.55, 0.55]) g.box(0.14, 0.14, 5, pal.metal, { x, y: 2.75, z: -0.3 });
      for (let k = 0; k < 6; k++) g.box(1.1, 0.1, 0.14, pal.metal, { y: 2.75, z: -2.4 + k * 0.85 });
      for (const z of [-2, 2.2]) for (const s of [-1, 1]) g.cyl(0.6, 0.6, 0.45, 8, pal.dark, { x: s * 1.15, y: 0.6, z, rz: Math.PI / 2 });
    });
    return [g.build()];
  },
};

/** Geometrie stavby (zoznam), alebo null pre neznámu vec. ctx = { L: layout, pal, look: builds.json → look }. */
export const buildingModel = (id, ctx) => MODELS[id]?.(ctx) || null;
