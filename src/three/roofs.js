// Strechy haly terminálu (K2, K4). vault = dnešná oblúková presklená strecha; ROOFS = strechy veľkých cudzích letísk,
// meno berie data/port/places.json → cities.<id>.terminal.roof. Pôdorys ako dnešný oblúk, predná stena sa nehýbe.
import * as THREE from './three.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const GLOW = 0.85;

/** Oblúková strecha: prierez v rovine YZ potiahnutý pozdĺž X. pts = [[z, y], ...] horná hrana spredu dozadu. */
export function vault(g, w, pts, t, color, o = {}) {
  const ring = (x) => [
    ...pts.map(([z, y]) => V(x, y + t, z)),
    ...pts.slice().reverse().map(([z, y]) => V(x, y, z)),
  ];
  return g.loft([ring(-w / 2), ring(w / 2)], color, { capStart: false, capEnd: false, flip: true, ...o });
}

/** Štvoruholník; rohy a, b, c, d proti smeru hodinových ručičiek pri pohľade zvonka. */
function quad(g, a, b, c, d, color, o = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((v) => [v.x, v.y, v.z]), 3));
  return g.add(geo, color, o);
}

const ARCH = { rise: 4.2, t: 0.5, rib: 0.45, n: 8 };

// Londýn: jeden široký plytký oblúk s bielymi rebrami a presklenými štítmi.
function arch(g, pal, { hw, D, f, top }) {
  const { rise, t, rib, n } = ARCH, half = (D + 5) / 2, W = (hw + 2.4) / 2;
  const arc = Array.from({ length: n + 1 }, (_, i) => [(0.5 - i / n) * 2 * half, top + Math.sin((i / n) * Math.PI) * rise]);
  const yAt = (z) => { // výška spodku škrupiny v bode z (po priamych úsekoch, nech štít nemá škáru)
    const i = Math.max(0, Math.min(n - 1, Math.floor((half - z) / (2 * half) * n)));
    const [[z0, y0], [z1, y1]] = [arc[i], arc[i + 1]];
    return y0 + (y1 - y0) * (z0 - z) / (z0 - z1);
  };
  vault(g, W * 2, arc, t, pal.roof);
  for (let i = 0; i < n; i++) {
    const [z0, y0] = arc[i], [z1, y1] = arc[i + 1];
    // Biele hrany škrupiny na oboch koncoch (zakrývajú jej hrúbku).
    quad(g, V(W, y0, z0), V(W, y1, z1), V(W, y1 + t, z1), V(W, y0 + t, z0), pal.trim, { glow: 2 });
    quad(g, V(-W, y1, z1), V(-W, y0, z0), V(-W, y0 + t, z0), V(-W, y1 + t, z1), pal.trim, { glow: 2 });
    for (const x of [-hw / 4, 0, hw / 4]) { // rebrá: vrch a dva boky
      const a = x - 0.25, b = x + 0.25, p = y0 + t, q = y1 + t;
      quad(g, V(a, p + rib, z0), V(b, p + rib, z0), V(b, q + rib, z1), V(a, q + rib, z1), pal.trim);
      quad(g, V(b, p, z0), V(b, q, z1), V(b, q + rib, z1), V(b, p + rib, z0), pal.trim);
      quad(g, V(a, q, z1), V(a, p, z0), V(a, p + rib, z0), V(a, q + rib, z1), pal.trim);
    }
  }
  const zw = f - 0.35;
  const inner = arc.filter(([z]) => Math.abs(z) < zw);
  for (const s of [-1, 1]) { // presklené štíty po stranách
    const base = top + 0.5;   // od vrchu stien, inak by sklo blikalo cez bočnú stenu
    const shape = [[zw, base], [zw, yAt(zw)], ...inner, [-zw, yAt(-zw)], [-zw, base]];
    const ring = (x) => shape.map(([z, y]) => V(x, y, z));
    g.loft([ring(s * hw / 2), ring(s * (hw / 2 - 0.3))], pal.glass, { flip: s < 0, capStart: true, glow: GLOW });
  }
  // Presklený pás pod oblúkom vpredu a vzadu.
  const x = hw / 2, y0 = top + 0.4;
  quad(g, V(-x, y0, zw), V(x, y0, zw), V(x, yAt(zw), zw), V(-x, yAt(zw), zw), pal.glass, { glow: GLOW });
  quad(g, V(x, y0, -zw), V(-x, y0, -zw), V(-x, yAt(-zw), -zw), V(x, yAt(-zw), -zw), pal.glass, { glow: GLOW });
}

const MANSARD = { rise: 3.4, inset: 2.2 };

/** Vikier s oknom a strieškou; stojí na spodnej hrane strechy a pozerá k +z. */
function dormer(g, pal) {
  g.box(1.8, 2, 1.2, pal.trim, { y: 1.3, z: -0.6 });
  quad(g, V(-0.55, 0.7, 0.03), V(0.55, 0.7, 0.03), V(0.55, 1.9, 0.03), V(-0.55, 1.9, 0.03), pal.glass, { glow: GLOW });
  const gable = (z) => [V(-1.1, 2.3, z), V(1.1, 2.3, z), V(0, 3.2, z)];
  g.loft([gable(-1.4), gable(0.15)], pal.roof, { capStart: true, capEnd: true });
}

// Paríž: mansardová strecha so strmými bokmi, plochým vrchom a vikiermi.
function mansard(g, pal, { hw, D, top }) {
  const x = (hw + 2.4) / 2, z = (D + 2) / 2, { rise, inset } = MANSARD;
  const ring = (dx, dz, y) => [V(-dx, y, dz), V(dx, y, dz), V(dx, y, -dz), V(-dx, y, -dz)];
  g.loft([ring(x, z, top), ring(x - inset, z - inset, top + rise)], pal.roof, { capStart: true, capEnd: true });
  g.box(2 * x + 0.4, 0.35, 2 * z + 0.4, pal.trim, { y: top + 0.17 });
  g.box(2 * (x - inset) + 0.4, 0.35, 2 * (z - inset) + 0.4, pal.trim, { y: top + rise + 0.1 });
  for (let k = -3; k <= 3; k++) g.at(k * (hw - 4) / 6, top, z, 0, () => dormer(g, pal));
  for (const s of [-1, 1]) for (const k of [-1, 1]) g.at(s * x, top, k * 3.4, s * Math.PI / 2, () => dormer(g, pal));
}

const GABLE = { tall: [[0.96, 2], [0.64, 1.6], [0.32, 1.4]], low: [[0.96, 1.6], [0.66, 1.4], [0.34, 1.2]] };   // [šírka, výška] stupňa

// Amsterdam: rad piatich úzkych domčekov so stupňovitými štítmi (biele lemy) a sedlovou strieškou za nimi.
function gables(g, pal, { hw, D, f, top }) {
  const n = 5, len = hw + 2.4, w = len / n;
  g.box(len, 0.5, D + 1, pal.roof, { y: top + 0.25 });
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + w * (i + 0.5), color = i % 2 ? pal.wall : pal.wallShade;
    let y = top + 0.5;
    for (const [k, h] of i % 2 ? GABLE.tall : GABLE.low) {
      g.box(w * k, h, 1.4, color, { x, y: y + h / 2, z: f - 0.4 });
      y += h;
      const a = x - (w * k + 0.15) / 2, b = x + (w * k + 0.15) / 2, z0 = f - 1.17, z1 = f + 0.37;   // lem: len predok a vrch
      quad(g, V(a, y - 0.06, z1), V(b, y - 0.06, z1), V(b, y + 0.16, z1), V(a, y + 0.16, z1), pal.trim);
      quad(g, V(a, y + 0.16, z1), V(b, y + 0.16, z1), V(b, y + 0.16, z0), V(a, y + 0.16, z0), pal.trim);
    }
    quad(g, V(x - 0.8, top + 0.9, f + 0.32), V(x + 0.8, top + 0.9, f + 0.32), V(x + 0.8, top + 2.4, f + 0.32), V(x - 0.8, top + 2.4, f + 0.32), pal.glass, { glow: GLOW });
    const ridge = (px) => [V(px, top + 0.5, f - 1), V(px, top + 3.6, -0.5), V(px, top + 0.5, -f + 0.5)];
    g.loft([ridge(x - w * 0.46), ridge(x + w * 0.46)], i % 2 ? pal.roof : pal.roofLight, { flip: true, capStart: true, capEnd: true });
  }
}

// Istanbul: rady kupol so zlatými špicmi, v strede jedna väčšia.
function domes(g, pal, { hw, D, f, top }) {
  g.box(hw + 2.4, 0.6, D + 1, pal.wall, { y: top + 0.3 });
  const dome = (x, z, r, base) => {
    const ring = (a) => Array.from({ length: 8 }, (_, i) => {
      const t = (i / 8) * Math.PI * 2;
      return V(x + Math.cos(t) * r * Math.cos(a), base + Math.sin(a) * r * 0.85, z - Math.sin(t) * r * Math.cos(a));
    });
    g.loft([ring(0), ring(0.75), ring(1.4)], pal.roof, { capEnd: true });
    g.cyl(0.3, 0.05, 1.2, 4, '#ffd23f', { x, y: base + r * 0.85 + 0.45, z, glow: 0.5 });
  };
  for (const x of [-9, 9]) { dome(x, f - 3.2, 3.6, top + 0.6); dome(x, -f + 3.2, 3.2, top + 0.6); }
  const drum = (y) => Array.from({ length: 8 }, (_, i) => V(Math.cos((i / 8) * Math.PI * 2) * 5.25, y, -0.4 - Math.sin((i / 8) * Math.PI * 2) * 5.25));
  g.loft([drum(top + 0.6), drum(top + 1.1)], pal.wall);   // bubon len pod veľkou kupolou
  dome(0, -0.4, 5, top + 1.1);
}

// Dubaj: vlnitá zlatá strecha (duny), pod ňou presklený pás.
function wave(g, pal, { hw, D, f, top }) {
  const n = 14, len = hw + 2.4, z = (D + 5) / 2, zw = f - 0.35;
  const at = (i) => -len / 2 + (len * i) / n;
  const prof = (i) => top + 1 + Math.sin((i / n) * Math.PI * 4) * 1.1 + Math.sin((i / n) * Math.PI) * 1.8;
  const ring = (i) => {
    const x = at(i), y = prof(i);
    return [V(x, y, z), V(x, y + 0.9, 0), V(x, y, -z), V(x, y - 0.45, -z), V(x, y + 0.45, 0), V(x, y - 0.45, z)];
  };
  g.loft(Array.from({ length: n + 1 }, (_, i) => ring(i)), pal.roof, { capStart: true, capEnd: true, flip: true });
  for (let i = 0; i < n; i++) {
    const x0 = at(i), x1 = at(i + 1), y0 = Math.max(top, prof(i)), y1 = Math.max(top, prof(i + 1));
    quad(g, V(x0, top, zw), V(x1, top, zw), V(x1, y1, zw), V(x0, y0, zw), pal.glass, { glow: GLOW });
    quad(g, V(x1, top, -zw), V(x0, top, -zw), V(x0, y0, -zw), V(x1, y1, -zw), pal.glass, { glow: GLOW });
  }
}

// New York: dve biele betónové krídla zdvihnuté do strán (ako terminál na JFK), červené hrany a v strede nízky
// presklený chrbát; nad ním stojí ikona lietadla. Vpredu a vzadu presahujú steny ako dnešný oblúk.
function wings(g, pal, { hw, D, f, top }) {
  const n = 5, half = (D + 5) / 2, x0 = 1.6, x1 = hw / 2 + 4.5, t = 0.45, zw = f - 0.35;
  const cut = [1, 0.62, 0, -0.62, -1];   // poloha v priereze spredu dozadu (1 = predná hrana)
  const at = (i) => x0 + ((x1 - x0) * i) / n;
  const deep = (i) => half * (1 - 0.34 * (i / n) ** 2);   // ku koncu sa krídlo zužuje
  const yAt = (i, k) => top + 0.5 + 5.3 * (i / n) ** 1.7 + 1.3 * (1 - k * k);
  for (const s of [-1, 1]) {
    const pts = (i, up) => cut.map((k) => V(s * at(i), yAt(i, k) + up, k * deep(i)));
    const ring = (i) => [...pts(i, t), ...pts(i, 0).reverse()];
    g.loft(Array.from({ length: n + 1 }, (_, i) => ring(i)), pal.roof, { capStart: true, capEnd: true, flip: s > 0 });
    for (let i = 0; i < n; i++) {
      const [a, b] = s > 0 ? [i, i + 1] : [i + 1, i];   // zľava doprava pri pohľade spredu
      for (const e of [1, -1]) {   // červený lem a pod ním sklo po stenu haly; e = predok / zadok
        const [p, q] = e > 0 ? [a, b] : [b, a];
        const edge = (j, dy) => V(s * at(j), yAt(j, e) + dy, e * (deep(j) + 0.03));
        quad(g, edge(p, -0.15), edge(q, -0.15), edge(q, t + 0.15), edge(p, t + 0.15), pal.accent, { glow: 2 });
        const wall = (j) => V(s * Math.min(at(j), hw / 2), Math.max(top, yAt(j, zw / deep(j))), e * zw);
        const base = (j) => V(s * Math.min(at(j), hw / 2), top, e * zw);
        if (at(Math.min(p, q)) < hw / 2) quad(g, base(p), base(q), wall(q), wall(p), pal.glass, { glow: GLOW });
      }
    }
  }
  // Presklený chrbát medzi krídlami.
  vault(g, 2 * x0 + 0.6, [[zw, top], [zw * 0.6, top + 1.7], [0, top + 2.1], [-zw * 0.6, top + 1.7], [-zw, top]], 0.3, pal.glass, { glow: GLOW });
  for (const e of [1, -1]) {
    const face = [V(-x0, top, e * zw), V(x0, top, e * zw), V(x0, top + 2, e * zw * 0.5), V(-x0, top + 2, e * zw * 0.5)];
    quad(g, ...(e > 0 ? face : [face[1], face[0], face[3], face[2]]), pal.glass, { glow: GLOW });
  }
}

/** Lomený oblúk čelom k +z: plocha od y0, pol šírky half, výška h (5 trojuholníkov). */
export function pointed(g, cx, y0, half, h, z, color, o = {}) {
  const p = [[-1, 0], [1, 0], [1, 0.58], [0.62, 0.85], [0, 1], [-0.62, 0.85], [-1, 0.58]]
    .map(([k, j]) => V(cx + k * half, y0 + j * h, z));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(
    p.slice(2).flatMap((v, i) => [p[0], p[i + 1], v]).flatMap((v) => [v.x, v.y, v.z]), 3));
  return g.add(geo, color, o);
}

const around = (x, y, z, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => {
  const a = a0 + (i / n) * Math.PI * 2;
  return V(x + Math.cos(a) * r, y, z - Math.sin(a) * r);
});

/** Indická kupolka so špicou: spodok v y, polomer r, výška h (4 × n trojuholníkov). */
export function cupola(g, x, y, z, r, h, n, color, o = {}) {
  return g.loft([around(x, y, z, r * 0.92, n), around(x, y + h * 0.5, z, r * 0.86, n), around(x, y + h, z, 0.05, n)], color, o);
}

const DOME = '#fff6e4';

// Dillí: plochá strecha s dvoma veľkými altánkami (čhatrí) a portálom s lomeným oblúkom, okná haly majú lomený vrch.
// Strop terminálu dovolí na strechu a oblúky asi 355 trojuholníkov, preto sú altánky dva, nie štyri drobné.
function chhatri(g, pal, { hw, D, f, top }) {
  const y = top + 0.6, z = f - 3, r = 2.9, post = 2.5, h = 2.7;
  g.box(hw + 2.4, 0.6, D + 1.2, pal.trim, { y: top + 0.3 });
  for (const x of [-10.4, 10.4]) {
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const foot = (at) => around(x + sx * r * 0.82, at, z + sz * r * 0.82, 0.38, 4);
      g.loft([foot(y), foot(y + post)], pal.trim);
    }
    // Rímsa je štvorec rovno so stĺpikmi (vrcholy v rohoch).
    const eave = (at, k) => around(x, at, z, r * k * Math.SQRT2, 4, Math.PI / 4);
    g.loft([eave(y + post, 1.18), eave(y + post + 0.55, 0.92)], pal.roof, { capEnd: true });
    cupola(g, x, y + post + 0.55, z, r * 0.9, h, 8, DOME, { glow: 0.3 });
    g.cyl(0.3, 0, 1.1, 4, '#ffc928', { x, y: y + post + h + 1, z, glow: 0.6 });
  }
  // Portál v strede: nad ním stojí ikona lietadla.
  const zp = f - 0.35;
  g.box(8.4, 3.8, 1.2, pal.wall, { y: y + 1.9, z: zp - 0.6 });
  g.box(9.4, 0.55, 1.8, pal.trim, { y: y + 4.05, z: zp - 0.6 });
  pointed(g, 0, y, 2.9, 3.6, zp + 0.02, pal.trim);
  pointed(g, 0, y, 2.2, 3.1, zp + 0.05, pal.glass, { glow: GLOW });
  // Lomené vrchy deviatich okien haly (okná sú z terminal.js, od x0 po šírke w po výšku 6.8 nad top).
  const x0 = -hw / 2 + 0.6, w = (hw - 1.2) / 9, y1 = top - 0.18, zw = f - 0.02;
  for (let i = 0; i < 9; i++) {
    for (const s of [-1, 1]) {
      const edge = x0 + w * (i + (s < 0 ? 0 : 1)), mid = x0 + w * (i + 0.5);
      const a = V(edge, y1, zw), b = V(edge, y1 - 2.3, zw), c = V(edge - s * w * 0.18, y1 - 0.95, zw), m = V(mid, y1, zw);
      if (s < 0) quad(g, a, b, c, m, pal.wall); else quad(g, a, m, c, b, pal.wall);
    }
  }
}

/** top = o koľko je vrch strechy nad hornou hranou stien (dnešný oblúk má 3.6). */
export const ROOFS = {
  arch: { top: ARCH.rise + ARCH.t + ARCH.rib, draw: arch },
  mansard: { top: MANSARD.rise + 0.3, draw: mansard },
  gables: { top: 5.6, draw: gables },
  domes: { top: 6.4, draw: domes },
  wave: { top: 4.7, draw: wave },
  wings: { top: 6.4, draw: wings },
  chhatri: { top: 7.6, draw: chhatri },
};
