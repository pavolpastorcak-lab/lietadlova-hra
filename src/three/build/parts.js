// Spoločné diely modelov stavieb (S3, S4b): zapečené auto, lem podložky, podložka a vlajka.
import * as THREE from '../three.js';
import { carGeo } from '../cars.js';

const paint = new THREE.Color();

/** Zapečené auto: lak (glow −1 na bielej) dostane farbu natrvalo, lebo nie je inštancia. */
export function car(kind, hex, pal) {
  const g = carGeo(kind, pal).build(), c = g.attributes.color, glow = g.attributes.glow;
  paint.set(hex);
  for (let i = 0; i < glow.count; i++) {
    if (glow.getX(i) > -0.5) continue;
    c.setXYZ(i, c.getX(i) * paint.r, c.getY(i) * paint.g, c.getZ(i) * paint.b);
    glow.setX(i, 0);
  }
  return g;
}

/** Farba podoby: 1 bronz, 2 striebro, 3 zlato (data/port/palette.json → rim). */
export const rimColor = (pal, tier) => pal.rim[tier - 1];

/** Lem okolo obdĺžnika (48 trojuholníkov). */
export function rim(g, x0, z0, x1, z1, color) {
  const t = 0.8, y = 0.25;
  for (const z of [z0 + t / 2, z1 - t / 2]) g.box(x1 - x0, 0.5, t, color, { x: (x0 + x1) / 2, y, z });
  for (const x of [x0 + t / 2, x1 - t / 2]) g.box(t, 0.5, z1 - z0 - 2 * t, color, { x, y, z: (z0 + z1) / 2 });
}

/** Podložka voľnej stavby 16 × 12 s lemom podľa podoby. */
export function pad(g, pal, tier) {
  g.rect(-8, -6, 8, 6, 0.12, pal.concrete);
  rim(g, -8, -6, 8, 6, rimColor(pal, tier));
}

/** Stožiar s vlajkou; y = odkiaľ stojí. */
export function flag(g, pal, color, x, z, h, y = 0) {
  g.box(0.22, h, 0.22, pal.metal, { x, y: y + h / 2, z });
  g.box(1.8, 1.1, 0.12, color, { x: x + 0.95, y: y + h - 0.6, z });
}
