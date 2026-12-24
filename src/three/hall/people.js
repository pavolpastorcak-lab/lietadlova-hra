// Hračkárska figúrka z receptu (systems/hallPeople.js): veľká hlava, jednoduchá tvár, oblečenie a účes z dielov.
// Stojí v počiatku tvárou k +z, pri výške 1 meria asi 3,4. Časti s mood sa ukazujú len niekedy (crowd.js).
// Geo.add sa volá bez `jitter`: inak by bral náhodu zo spoločného radu letiska.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { MOOD } from './crowd.js';

const HEAD_Y = 2.62, R = 0.64, TILT = 0.24;   // hlava je mierne zaklonená, aby ju kamera zhora videla do tváre

// Jemnosť tvarov: full v hale, lite vonku pri nástupe (D5), kde sú postavy menšie a rozpočet letiska prísny.
const FULL = { shell: [16, 6], disc: 14, limb: 8, trunk: 14, long: 12, ball: 0, head: 3, frame: [4, 16], lip: [4, 10], cap: 14, band: [6, 18] };
const LITE = { shell: [10, 4], disc: 9, limb: 6, trunk: 6, long: 6, ball: 1, head: 2, frame: [3, 10], lip: [3, 7], cap: 8, band: [4, 10] };
let q = FULL;

const sphere = (r, detail) => new THREE.IcosahedronGeometry(r, detail);
const shell = (r, from, to, phi = 0, len = Math.PI * 2) => new THREE.SphereGeometry(r, q.shell[0], q.shell[1], phi, len, from, to - from);
const disc = (r, from = 0, len = Math.PI * 2) => new THREE.CircleGeometry(r, q.disc, from, len);
const ball = (g, r, detail, color, o) => g.ball(r, Math.max(0, detail - q.ball), color, o);
const round = { smooth: true };
/** z povrchu hlavy pre bod tváre (x, y). */
const face = (x, y, lift = 0.015) => Math.sqrt(Math.max(0.02, R * R - x * x - y * y)) + lift;

function body(g, p, c) {
  const skirt = p.bottom === 'skirt' || p.top === 'dress';
  for (const s of [-1, 1]) {
    g.slab(0.34, 0.2, 0.52, 0.08, p.shoes, { x: s * 0.24, z: 0.08 });
    g.cyl(0.15, 0.17, 0.92, q.limb, skirt ? p.skin : p.pants, { x: s * 0.23, y: 0.64, ...round });
  }
  const top = p.topColor;
  if (p.top === 'dress') {
    g.cyl(0.78, 0.36, 1.45, q.trunk, top, { y: 1.34, ...round });
    g.cyl(0.555, 0.515, 0.12, q.trunk, c.trim, { y: 1.42 });
  } else {
    g.cyl(0.5, 0.4, 1.02, q.trunk, top, { y: 1.53, ...round });
    if (p.bottom === 'skirt') g.cyl(0.68, 0.48, 0.55, q.trunk, p.pants, { y: 0.93, ...round });
    else g.cyl(0.46, 0.5, 0.24, q.trunk, p.pants, { y: 0.98, ...round });
  }
  ball(g, 0.4, 2, top, { y: 2.0, s: [1, 0.55, 0.9], ...round });
  if (p.top === 'jacket') {
    g.box(0.24, 0.92, 0.1, p.under, { y: 1.55, z: 0.43, rx: -0.1 });
    for (const s of [-1, 1]) {
      g.box(0.06, 0.92, 0.1, c.zip, { x: s * 0.14, y: 1.55, z: 0.45, rx: -0.1 });
      g.box(0.2, 0.05, 0.08, c.zip, { x: s * 0.32, y: 1.28, z: 0.36, ry: s * 0.7 });
    }
  } else if (p.print === 'stripes' && p.top === 'shirt') {
    for (const [y, r] of [[1.38, 0.482], [1.68, 0.452]]) g.cyl(r, r - 0.012, 0.1, q.trunk, p.under, { y });
  } else if (p.print === 'dot' && p.top === 'shirt') {
    g.add(disc(0.18), p.under, { y: 1.58, z: 0.47, rx: -0.1 });
  }
  for (const s of [-1, 1]) {   // ruky: rukáv a dlaň
    g.cyl(0.13, 0.15, 0.86, q.limb, p.top === 'dress' ? p.skin : top, { x: s * 0.55, y: 1.55, rz: s * 0.24, ...round });
    ball(g, 0.15, 1, p.skin, { x: s * 0.66, y: 1.09, z: 0.02, ...round });
  }
  g.cyl(0.17, 0.17, 0.2, q.limb, p.skin, { y: 2.12 });
}

// Účes: čiapka vlasov hore a plášť vzadu; pod čiapkou alebo šiltovkou sa to, čo by trčalo hore, nekreslí.
function hair(g, p, palette) {
  const c = p.hair, hat = !!p.hat;
  const back = (to, r = R + 0.045) => g.add(shell(r, 0.2, to, Math.PI - 0.35, Math.PI + 0.7), c, round);
  const crown = (tilt = 0) => { if (!hat) g.add(shell(R + 0.05, 0, 1.0), c, { rz: tilt, rx: -0.12, ...round }); };
  if (p.style === 'bald') {
    for (const s of [-1, 1]) ball(g, 0.19, 1, c, { x: s * 0.58, y: 0.02, z: -0.12, s: [0.7, 1, 1.2], ...round });
    g.add(shell(R + 0.02, 1.35, 2.05, Math.PI, Math.PI), c, round);
    return;
  }
  if (p.style === 'curly') {
    for (let ring = 0; ring < 4; ring++) {
      const th = 0.25 + ring * 0.46, n = ring ? 11 : 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.3;
        const x = Math.sin(th) * Math.cos(a), y = Math.cos(th), z = Math.sin(th) * Math.sin(a);
        if ((z > 0.42 && y < 0.72) || (hat && y > 0.6)) continue;   // tvár ostáva voľná
        ball(g, 0.2, 0, c, { x: x * (R + 0.04), y: y * (R + 0.04), z: z * (R + 0.04) });
      }
    }
    return;
  }
  crown(p.style === 'side' ? 0.34 : 0);
  if (p.style === 'short' || p.style === 'side') back(1.85);
  if (p.style === 'side' && !hat) ball(g, 0.3, 2, c, { x: -0.22, y: 0.55, z: 0.3, s: [1.3, 0.6, 1], ...round });
  if (p.style === 'spiky') {
    back(1.85);
    if (!hat) {
      for (const [x, z, rz, rx] of [[0, 0.3, 0, 0.45], [-0.3, 0.2, 0.55, 0.3], [0.3, 0.2, -0.55, 0.3], [-0.18, -0.15, 0.3, -0.3], [0.18, -0.15, -0.3, -0.3], [0, 0.02, 0, 0]]) {
        g.cyl(0.17, 0.01, 0.46, 6, c, { x, y: R + 0.06 - x * x * 0.5, z, rz, rx });
      }
    }
  }
  if (p.style === 'long') {
    back(2.3);
    g.cyl(0.66, 0.6, 1.05, q.long, c, { y: -0.45, z: -0.24, s: [1, 1, 0.55], ...round });
    for (const s of [-1, 1]) g.cyl(0.14, 0.2, 1.0, q.limb, c, { x: s * 0.58, y: -0.34, z: 0.06, rz: s * 0.04, ...round });
  }
  if (p.style === 'bob') {
    back(2.1);
    for (const s of [-1, 1]) ball(g, 0.3, 2, c, { x: s * 0.55, y: -0.18, z: -0.02, s: [0.75, 1.35, 1.1], ...round });
  }
  if (p.style === 'bun') {
    back(1.9);
    if (!hat) ball(g, 0.3, 2, c, { y: R + 0.14, z: -0.16, ...round });
  }
  if (p.style === 'ponytail') {
    back(1.9);
    ball(g, 0.11, 1, palette.tie, { x: 0.56, y: 0.24, z: -0.28, ...round });
    g.cyl(0.07, 0.22, 0.86, q.limb, c, { x: 0.78, y: -0.14, z: -0.28, rz: 0.36, ...round });
  }
  if (p.style === 'pigtails') {
    back(1.85);
    for (const s of [-1, 1]) {
      ball(g, 0.11, 1, palette.tie, { x: s * 0.62, y: 0.16, z: -0.08, ...round });
      ball(g, 0.25, 2, c, { x: s * 0.82, y: -0.08, z: -0.08, s: [0.9, 1.3, 0.9], ...round });
    }
  }
}

function hat(g, p, palette) {
  const c = p.hatColor;
  if (p.hat === 'cap') {
    g.add(shell(R + 0.09, 0, 1.02), c, { y: 0.02, rx: -0.16, ...round });
    // šilt je len predná polovica kruhu, vychádza spod čiapky
    g.add(new THREE.CylinderGeometry(0.47, 0.47, 0.07, q.cap, 1, false, -Math.PI / 2, Math.PI), c, { y: 0.45, z: 0.4, rx: 0.08 });
    ball(g, 0.08, 1, palette.trim, { y: R + 0.1, z: -0.1, ...round });
  } else if (p.hat === 'beanie') {
    g.add(shell(R + 0.08, 0, 0.98), c, { y: 0.04, rx: -0.14, ...round });
    g.add(new THREE.TorusGeometry(0.6, 0.09, ...q.band), c === palette.trim ? palette.trimOnWhite : palette.trim, { y: 0.45, z: -0.03, rx: Math.PI / 2 - 0.14, ...round });
    ball(g, 0.19, 1, palette.trim, { y: R + 0.2, z: -0.12, ...round });
  }
}

function head(g, p, c) {
  g.add(sphere(R, q.head), p.skin, round);
  for (const s of [-1, 1]) ball(g, 0.13, 1, p.skin, { x: s * R, y: -0.04, s: [0.6, 1, 0.9], ...round });
  for (const s of [-1, 1]) {
    const x = s * 0.23, y = 0.03;
    ball(g, 0.095, 1, c.eye, { x, y, z: face(x, y, -0.02), s: [1, 1.2, 0.7], ...round });
    ball(g, 0.03, 0, c.glint, { x: x + 0.03, y: y + 0.05, z: face(x, y, 0.055) });
  }
  ball(g, 0.07, 1, p.skin, { y: -0.12, z: face(0, -0.12, 0.02), ...round });
  if (p.glasses) {
    for (const s of [-1, 1]) {
      g.add(new THREE.TorusGeometry(0.16, 0.028, ...q.frame), c.frame, { x: s * 0.23, y: 0.03, z: face(0.23, 0.03, 0.085), ry: s * 0.2 });
      g.box(0.05, 0.035, 0.5, c.frame, { x: s * 0.52, y: 0.07, z: 0.36, ry: s * 0.45 });
    }
    g.box(0.14, 0.035, 0.035, c.frame, { y: 0.06, z: face(0, 0.06, 0.09) });
  }
  if (p.beard) {
    g.add(shell(R + 0.04, 2.32, Math.PI), p.hair, round);
    g.add(shell(R + 0.03, 1.75, 2.2, -0.05, 1.0), p.hair, round);
    g.add(shell(R + 0.03, 1.75, 2.2, Math.PI - 0.95, 1.0), p.hair, round);
    for (const s of [-1, 1]) g.box(0.2, 0.08, 0.06, p.hair, { x: s * 0.1, y: -0.2, z: face(0.1, -0.2, 0.02), rz: -s * 0.25 });
  }
}

// Pokojná tvár: drobný tenký oblúčik. Úsmev: otvorený polmesiac so zubami a červené líca, rozoznateľné aj z diaľky.
function calm(g, p, c) {
  const arc = Math.PI * 0.72;
  g.add(new THREE.TorusGeometry(0.14, 0.03, ...q.lip, arc), c.lip, { y: -0.19, z: face(0, -0.31, p.beard ? 0.14 : 0.07), rx: 0.42, rz: 1.5 * Math.PI - arc / 2 });
}

function smile(g, p, c) {
  const y = -0.22, z = face(0, -0.31, p.beard ? 0.12 : 0.04);
  g.add(disc(0.26, Math.PI, Math.PI), c.lip, { y, z, rx: 0.34 });
  g.box(0.4, 0.07, 0.02, c.teeth, { y: y - 0.03, z: z + 0.012, rx: 0.34 });
  for (const s of [-1, 1]) g.add(disc(0.11), c.cheek, { x: s * 0.4, y: -0.16, z: face(0.4, -0.16, 0.012), ry: s * 0.65, rx: 0.2 });
}

function ticket(g, p, c, t) {
  const o = { x: -0.82, y: 1.36, z: 0.46 };   // v ľavej ruke: vpravo stojí kufor
  g.at(o.x, o.y, o.z, -0.18, () => {
    g.box(0.78, 0.48, 0.05, t.paper, { rz: 0.18 });
    g.box(0.72, 0.13, 0.02, t.head, { x: -0.028, y: 0.152, z: 0.032, rz: 0.18 });
    g.box(0.42, 0.06, 0.02, t.line, { x: -0.02, y: -0.04, z: 0.032, rz: 0.18 });
    g.box(0.14, 0.14, 0.02, t.stamp, { x: 0.22, y: -0.08, z: 0.034, rz: 0.18 });
  });
}

/** Diely jednej postavy pre crowd.merge: [{ geo, mood }]. look = people.json (colors, ticket).
 *  lite = ľahšia postava bez letenky (nástup vonku). */
export function personParts(p, look, lite = false) {
  q = lite ? LITE : FULL;
  const k = p.height;
  const make = (fn, mood, onHead) => {
    const g = new Geo();
    fn(g, p, look.colors, look.ticket);
    const geo = g.build();
    if (onHead) geo.rotateX(-TILT).translate(0, HEAD_Y, 0);
    geo.scale(k, k, k);
    return { geo, mood };
  };
  return [
    make(body, MOOD.always), make(head, MOOD.always, true), make(hair, MOOD.always, true),
    ...(p.hat ? [make(hat, MOOD.always, true)] : []),
    make(calm, MOOD.calm, true), make(smile, MOOD.smile, true), ...(lite ? [] : [make(ticket, MOOD.ticket)]),
  ];
}
