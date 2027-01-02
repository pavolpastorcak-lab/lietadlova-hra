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

// Ostrov na obzore: plochá pláž, kríky a jedna palma (zvislé plochy pred oblohou).
function islet(g, x, r, z, y, sea) {
  g.add(new THREE.CircleGeometry(r, 24, 0, Math.PI), sea.sand, { x, y: y - 0.25, z: z + 0.6, s: [1, 0.26, 1] });
  for (const [dx, k] of [[-0.4, 0.2], [0.05, 0.28], [0.45, 0.18]]) {
    g.add(new THREE.CircleGeometry(r * k, 12, 0, Math.PI), sea.palm[1], { x: x + dx * r, y: y + r * 0.18, z: z + 0.75 });
  }
  if (sea.isle === 'pine') {   // jazerá: namiesto palmy tri smreky
    for (const [dx, k] of [[-0.25, 1], [0.15, 1.35], [0.55, 0.85]]) {
      for (const [up, w] of [[0.25, 0.34], [0.47, 0.26]]) g.add(new THREE.CircleGeometry(r * w * k, 3, Math.PI / 2), sea.leaf[0], { x: x + dx * r, y: y + r * up * k + 0.2, z: z + 0.9 });
    }
    return;
  }
  const h = 2 + r * 0.45, top = x + r * 0.2 + h * 0.16;
  g.add(new THREE.PlaneGeometry(0.4, h), sea.woodDark, { x: x + r * 0.2 + h * 0.08, y: y + r * 0.2 + h / 2, z: z + 0.8, rz: -0.16 });
  for (const a of [0.2, 0.9, 2.25, 2.95]) {
    g.add(new THREE.CircleGeometry(h * 0.34, 10), sea.palm[0], { x: top + Math.cos(a) * h * 0.24, y: y + r * 0.2 + h + Math.sin(a) * h * 0.14, z: z + 0.9, rz: a > 1.57 ? a - Math.PI : a, s: [1, 0.3, 1] });
  }
}

// Vodné miesto: hladina s vlnkami, ostrovy, chatka na koloch a mólo hneď za vrátami. Farby z miesta (places.json).
function seaView(g, O, R, sea, wide) {
  const S = O.sea, z = O.z, y0 = R.back - 1;
  flat(g, wide, y0 - z, sea.water, 0, 0.005, (z + y0) / 2);
  S.waves.forEach(([x, wz, w], i) => flat(g, w, 0.35, i % 2 ? sea.stripe : sea.light, x, 0.012, wz));
  // more až po obzor (zvislý pás, ako obloha nad ním), v ňom vlnky; ostrovy ležia na obzore
  const H = S.horizon;
  g.add(new THREE.PlaneGeometry(wide, H), sea.water, { y: H / 2, z: z + 0.45 });
  g.add(new THREE.PlaneGeometry(wide, 0.18), sea.light, { y: H - 0.09, z: z + 0.5 });
  S.ripples.forEach(([x, y, w], i) => g.add(new THREE.PlaneGeometry(w, 0.16), i % 2 ? sea.stripe : sea.light, { x, y, z: z + 0.55 }));
  S.islands.forEach(([x, r]) => islet(g, x, r, z, H, sea));
  const [hx, hs] = S.hut, foot = H * 0.45;
  for (const s of [-1, 1]) g.add(new THREE.PlaneGeometry(0.22, 0.9), sea.woodDark, { x: hx + s * hs * 0.4, y: foot + 0.45, z: z + 0.9 });
  g.add(new THREE.PlaneGeometry(hs, hs * 0.65), sea.wall, { x: hx, y: foot + 0.9 + hs * 0.325, z: z + 0.9 });
  g.add(new THREE.PlaneGeometry(hs * 0.22, hs * 0.38), sea.woodDark, { x: hx, y: foot + 0.9 + hs * 0.19, z: z + 1 });
  g.add(new THREE.CircleGeometry(hs * 0.82, 3, Math.PI / 2), sea.roof, { x: hx, y: foot + 0.9 + hs * 0.65 + hs * 0.41 * 0.75, z: z + 1, s: [1.05, 0.75, 1] });
  // mólo pozdĺž vrát a z neho prst k obzoru, so škárami a kolmi
  const [fx, fw] = S.finger, edge = y0 - S.dock, end = z + 4;
  flat(g, wide, S.dock, sea.wood, 0, 0.03, y0 - S.dock / 2);
  flat(g, fw, edge - end, sea.wood, fx, 0.03, (edge + end) / 2);
  flat(g, wide, 0.3, sea.woodDark, 0, 0.04, edge + 0.15);
  for (let x = -wide / 2 + S.plank; x < wide / 2; x += S.plank) flat(g, 0.14, S.dock, sea.woodDark, x, 0.04, y0 - S.dock / 2);
  for (let pz = end + S.plank; pz < edge; pz += S.plank) flat(g, fw, 0.14, sea.woodDark, fx, 0.04, pz);
  for (const s of [-1, 1]) for (const pz of [end + 0.4, edge - 0.4]) g.box(0.6, 1.5, 0.6, sea.woodDark, { x: fx + (s * fw) / 2, y: 0.6, z: pz });
}

/** Čo sa kreslí bez svetla: výhľad za vrátami a svietiace lampy. Na zemi obloha, mraky, kopce a kus dráhy; na vodnom
 *  mieste (sea = farby z places.json) more, ostrovy a mólo. Vždy jedna sieť. */
export function outsideGeometry(O, R, sea = null) {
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
  for (let bz = R.back + 6; bz < R.front; bz += R.beams.every) {
    for (const x of R.beams.lampX) g.box(4.4, 1.3, 2, R.colors.lamp, { x, y: R.height - 3.4, z: bz });
  }
  if (sea) { seaView(g, O, R, sea, wide); return g.build(); }
  for (const [x, r] of O.hills) g.add(new THREE.CircleGeometry(r, 24, 0, Math.PI), O.hill, { x, y: -2, z: z + 0.6 });
  flat(g, wide, R.back - z - 1, O.grass, 0, 0.005, (z + R.back - 1) / 2);
  flat(g, wide, 6, O.runway, 0, 0.02, R.back - 9);
  for (let x = -wide / 2 + 4; x < wide / 2; x += 9) flat(g, 4, 0.5, O.line, x, 0.03, R.back - 9);
  return g.build();
}
