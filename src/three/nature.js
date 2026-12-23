// Lampy, vetromer a pozemná technika na stojisku. Stromy sú vo flora.js, domy v homes.js.
import { rand } from './util.js';

/** Lampy: stĺpy do siete, svetlo a svetelný kruh na zemi do zoznamov. */
export function addLamps(g, L, pal, lights, pools) {
  const lamp = (x, z, h, ry, r = 9) => {
    g.at(x, 0, z, ry, () => {
      g.cyl(0.16, 0.1, h, 6, pal.metalDark, { y: h / 2 });
      g.box(0.2, 0.18, 1.7, pal.metalDark, { y: h, z: 0.7 });
      g.box(0.5, 0.2, 1, pal.lamp, { y: h - 0.12, z: 1.2, glow: 2 });
    });
    const dx = Math.sin(ry) * 1.2; const dz = Math.cos(ry) * 1.2;
    lights.push({ x: x + dx, y: h - 0.3, z: z + dz, color: pal.lightWarm, size: 4.5 });
    pools.push({ x: x + dx * 3, z: z + dz * 3, r });
  };
  const a = L.apron;
  for (const x of [a.x0 + 8, 13, 38]) lamp(x, a.z0 + 1.5, 9, 0, 13);
  const l = L.lots[0];
  for (const x of [l.x0 + 6, l.x1 - 6]) { lamp(x, l.z0 - 1.4, 6.5, 0, 9); lamp(x, l.z1 + 1.4, 6.5, Math.PI, 9); }
  for (let x = -120; x <= 120; x += 30) lamp(x, L.roads[0].z0 - 1.3, 6.5, 0, 9);
}

/** Vetromer, cisterna, vozíky na kufre, schody, kužele: nech stojisko žije. */
export function addProps(g, L, pal) {
  const wx = -40; const wz = L.runway.z - 14;
  g.cyl(0.12, 0.09, 5, 6, pal.trim, { x: wx, y: 2.5, z: wz });
  for (let i = 0; i < 5; i++) g.cyl(0.62 - i * 0.09, 0.53 - i * 0.09, 0.85, 8, i & 1 ? pal.trim : pal.accentRed, { x: wx + 0.5 + i * 0.84, y: 4.8 - i * i * 0.03, z: wz, rz: -Math.PI / 2 - 0.03 * i });
  const wheels = (w, pts) => pts.forEach(([x, z]) => g.cyl(0.5, 0.5, 0.35, 10, pal.dark, { x, y: 0.5, z, rz: Math.PI / 2 }));
  g.at(26, 0.1, -14, 0.5, () => { // cisterna
    g.slab(2.4, 0.5, 7.4, 0.1, pal.metalDark, { y: 0.55 });
    g.slab(2.4, 2, 2, 0.3, pal.paintYellow, { y: 0.9, z: 2.7 });
    g.box(2.1, 0.8, 0.1, pal.glassDark, { y: 2.2, z: 3.68 });
    g.cyl(1.15, 1.15, 4.8, 12, pal.trim, { y: 2.1, z: -1.1, rx: Math.PI / 2 });
    g.cyl(1.18, 1.18, 0.5, 12, pal.accentRed, { y: 2.1, z: -1.1, rx: Math.PI / 2 });
    wheels(2, [[-1.1, 2.4], [1.1, 2.4], [-1.1, -1], [1.1, -1], [-1.1, -2.6], [1.1, -2.6]]);
  });
  g.at(-26, 0.1, -11, 0.25, () => { // ťahač s vozíkmi na kufre
    g.slab(1.7, 1, 2.6, 0.2, pal.accent, { y: 0.4 });
    g.box(1.5, 0.9, 0.2, pal.glassDark, { y: 1.7, z: 0.1 });
    wheels(1, [[-0.85, 0.8], [0.85, 0.8], [-0.85, -0.8], [0.85, -0.8]]);
    for (let i = 0; i < 2; i++) {
      const z = -3.6 - i * 3.4;
      g.box(1.9, 0.25, 2.7, pal.metal, { y: 0.75, z });
      g.box(0.12, 0.12, 1.1, pal.metalDark, { y: 0.7, z: z + 1.8 });
      const c = pal.bags;
      for (let k = 0; k < 6; k++) g.slab(0.8, 0.62, 0.72, 0.1, c[(k + i * 2) % 6], { x: k % 2 ? 0.45 : -0.45, y: 0.88 + (k > 3 ? 0.62 : 0), z: z - 0.85 + (k % 4 >> 1) * 0.9 + (k > 3 ? 0.4 : 0) });
      wheels(1, [[-0.85, z + 0.8], [0.85, z + 0.8], [-0.85, z - 0.8], [0.85, z - 0.8]]);
    }
  });
  for (const [x, z] of [[L.stand.x - 15, 8], [L.stand.x + 15, 8], [L.stand.x + 15, -4], [L.stand.x - 15, -1]]) {
    g.cyl(0.42, 0.06, 1.1, 8, pal.accent, { x, y: 0.75, z });
    g.box(0.9, 0.12, 0.9, pal.accent, { x, y: 0.18, z });
  }
}
