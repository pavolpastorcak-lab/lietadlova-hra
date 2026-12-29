// Geometria hangára: miestnosť s otvorenými vrátami, veci okolo a výhľad von. Každá časť je jedna spojená sieť.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';

const flat = (g, w, d, color, x, y, z) => g.add(new THREE.PlaneGeometry(w, d), color, { x, y, z, rx: -Math.PI / 2 });

/** Podlaha, steny, vráta a strop s lampami. */
export function roomGeometry(R) {
  const g = new Geo(), c = R.colors, { half, back, front, height, door } = R;
  const depth = front - back, mid = (front + back) / 2;
  flat(g, 2 * half, depth, c.floor, 0, 0, mid);
  for (let x = -half + R.joints.every; x < half; x += R.joints.every) flat(g, R.joints.width, depth, c.joint, x, 0.01, mid);
  for (let z = back + R.joints.every; z < front; z += R.joints.every) flat(g, 2 * half, R.joints.width, c.joint, 0, 0.012, z);
  g.add(new THREE.RingGeometry(R.spot.r - R.spot.width, R.spot.r, 64), c.spot, { y: 0.02, rx: -Math.PI / 2 });

  // zadná stena okolo otvorených vrát, oranžový rám a pásiky na zárubni
  const side = half - door.w / 2;
  for (const s of [-1, 1]) {
    const x = s * (door.w / 2 + side / 2);
    g.box(side, height, 1, c.wall, { x, y: height / 2, z: back - 0.5 });
    g.box(side, 3.2, 0.3, c.plinth, { x, y: 1.6, z: back + 0.1 });
    g.box(2.2, door.h + 1.1, 1.4, c.frame, { x: s * (door.w / 2 + 1.1), y: (door.h + 1.1) / 2, z: back - 0.3 });
    for (let y = 1.6; y < door.h; y += 3.2) g.box(2.3, 1.3, 1.5, c.frameDark, { x: s * (door.w / 2 + 1.1), y, z: back - 0.3 });
  }
  g.box(door.w, height - door.h, 1, c.wall, { y: door.h + (height - door.h) / 2, z: back - 0.5 });
  g.box(door.w + 4.4, 2.2, 1.4, c.frame, { y: door.h + 1.1, z: back - 0.3 });

  // bočné steny s oknami
  for (const s of [-1, 1]) {
    g.box(1, height, depth, c.wallSide, { x: s * (half + 0.5), y: height / 2, z: mid });
    g.box(0.3, 3.2, depth, c.plinth, { x: s * (half - 0.1), y: 1.6, z: mid });
    for (const z of R.windows.z) {
      g.box(0.3, R.windows.h + 1, R.windows.w + 1, c.trim, { x: s * (half - 0.05), y: R.windows.y, z });
      g.box(0.3, R.windows.h, R.windows.w, c.glass, { x: s * (half - 0.2), y: R.windows.y, z });
      g.box(0.35, R.windows.h, 0.4, c.trim, { x: s * (half - 0.25), y: R.windows.y, z });
    }
  }

  // strop, nosníky a lampy
  g.add(new THREE.PlaneGeometry(2 * half, depth), c.ceiling, { y: height, z: mid, rx: Math.PI / 2 });
  for (let z = back + 6; z < front; z += R.beams.every) {
    g.box(2 * half, 1, 1.2, c.beam, { y: height - 1, z });
    for (const x of R.beams.lampX) {
      g.box(0.25, 1.6, 0.25, c.beam, { x, y: height - 2.2, z });
    }
  }
  return g.build();
}

const PROPS = {
  ladder(g, c) {
    for (const x of [-2, 2]) {
      g.box(0.45, 15, 0.45, c.yellow, { x, y: 7, z: 0.9, rx: -0.13 });
      g.box(0.45, 14, 0.45, c.metal, { x, y: 6.8, z: -2, rx: 0.17 });
    }
    for (let y = 1.6; y < 14; y += 2.2) g.box(4.4, 0.35, 1.1, c.orange, { y, z: 0.9 - (y - 7) * 0.13 });
  },
  crates(g, c) {
    const crate = (x, y, z, s) => {
      g.box(s, s, s, c.wood, { x, y: y + s / 2, z });
      for (const e of [-1, 1]) {
        g.box(s + 0.2, s * 0.12, s + 0.2, c.woodDark, { x, y: y + s / 2 + e * s * 0.4, z });
        g.box(s * 0.12, s, s + 0.2, c.woodDark, { x: x + e * s * 0.4, y: y + s / 2, z });
      }
    };
    crate(0, 0, 0, 5.4);
    crate(5.6, 0, 1, 4.4);
    crate(1, 5.4, 0, 3.6);
  },
  cabinet(g, c) {
    g.box(7, 8, 3.4, c.red, { y: 4.6 });
    for (let y = 2; y < 8; y += 1.9) {
      g.box(6.2, 1.5, 0.2, c.red, { y, z: 1.75 });
      g.box(2.4, 0.3, 0.3, c.white, { y: y + 0.2, z: 1.95 });
    }
    g.box(7.4, 0.5, 3.8, c.dark, { y: 8.8 });
    for (const x of [-2.8, 2.8]) g.cyl(0.5, 0.5, 0.5, 10, c.dark, { x, y: 0.5, z: 1.2, rz: Math.PI / 2 });
    g.box(2.6, 1.2, 1.6, c.blue, { x: -1.4, y: 9.6 });
  },
  barrel(g, c) {
    g.cyl(2, 2, 5, 16, c.blue, { y: 2.5 });
    for (const y of [1.2, 3.8]) g.cyl(2.12, 2.12, 0.4, 16, c.metal, { y });
  },
  cone(g, c) {
    g.box(2.6, 0.35, 2.6, c.orange, { y: 0.18 });
    g.cyl(0.25, 1, 3, 12, c.orange, { y: 1.8 });
    g.cyl(0.52, 0.72, 0.6, 12, c.white, { y: 1.8 });
  },
  wrench(g, c) {   // veľký kľúč zavesený na stene
    g.box(1.1, 9, 0.5, c.metal, { y: 13, z: 0.3 });
    for (const [y, up] of [[18, 1], [8, -1]]) {
      g.cyl(1.9, 1.9, 0.5, 16, c.metal, { y, z: 0.3, rx: Math.PI / 2 });
      g.box(1, 1.8, 0.6, c.dark, { y: y + up * 1.2, z: 0.32 });
    }
  },
};

/** Veci okolo (v úspornom stupni sa skryjú). */
export function propsGeometry(P) {
  const g = new Geo();
  for (const p of P.list) g.at(p.x, 0, p.z, p.ry, () => PROPS[p.type]?.(g, P.colors));
  return g.build();
}

/** Čo sa kreslí bez svetla: výhľad za vrátami (obloha, mraky, kopce, kus dráhy) a svietiace lampy. */
export function outsideGeometry(O, R) {
  const g = new Geo(), wide = R.door.w * 1.7, z = O.z;
  const bands = 6, top = R.door.h + 10, mix = new THREE.Color(), low = new THREE.Color(O.sky[0]), high = new THREE.Color(O.sky[1]);
  for (let i = 0; i < bands; i++) {
    g.add(new THREE.PlaneGeometry(wide, top / bands), `#${mix.copy(low).lerp(high, i / (bands - 1)).getHexString()}`, { y: (i + 0.5) * (top / bands), z });
  }
  for (const [x, y, s] of O.clouds) {
    for (const [dx, dy, r] of [[-3, 0, 2], [0, 1, 2.8], [3.2, 0, 2.1]]) {
      g.add(new THREE.CircleGeometry(r * s, 16), O.cloud, { x: x + dx * s, y: y + dy * s, z: z + 0.3 });
    }
  }
  for (const [x, r] of O.hills) g.add(new THREE.CircleGeometry(r, 24, 0, Math.PI), O.hill, { x, y: -2, z: z + 0.6 });
  for (let bz = R.back + 6; bz < R.front; bz += R.beams.every) {
    for (const x of R.beams.lampX) g.box(4.4, 1.3, 2, R.colors.lamp, { x, y: R.height - 3.4, z: bz });
  }
  flat(g, wide, R.back - z - 1, O.grass, 0, 0.005, (z + R.back - 1) / 2);
  flat(g, wide, 6, O.runway, 0, 0.02, R.back - 9);
  for (let x = -wide / 2 + 4; x < wide / 2; x += 9) flat(g, 4, 0.5, O.line, x, 0.03, R.back - 9);
  return g.build();
}
