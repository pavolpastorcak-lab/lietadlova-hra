// Terminál a jeho väčšie stupne (K2). Jedna sieť okolo svojho stredu (vie nadskočiť aj vyrásť), takže stupeň nestojí
// vykreslenie navyše a žiadny nemá viac trojuholníkov než základ (data/port/builds.json → terminal.maxTris).
// shape = data/port/builds.json → terminal.stages[i].shape, bez neho základný terminál:
//   { lift: { west, hall, east } o koľko je ktorá časť vyššia, wing: { len, depth, h } presklené krídlo vpravo, iconY }
// Veľké cudzie letiská (K4) majú tvar v data/port/places.json → cities.<id>.terminal, navyše roof (roofs.js), pal
// a icon: { y, z, s, tilt, color } vlastná ikona lietadla (inak planeIcon uprostred strechy).
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { jetIcon, planeIcon, windows } from './buildings.js';
import { ROOFS, vault, V, GLOW } from './roofs.js';

const WING_IN = 0.4, WING_OUT = 1.5;   // krídlo začína kúsok vnútri terminálu a vpredu ho o toľko presahuje
const ROOF_ARC = 1.8, ARC_N = 6;       // oblúk presklenej strechy

const liftOf = (shape) => ({ west: 0, hall: 0, east: 0, ...shape?.lift });
const roofOf = (shape) => (shape && Object.hasOwn(ROOFS, shape.roof) ? ROOFS[shape.roof] : null);
const riseOf = (shape) => (roofOf(shape) ? roofOf(shape).top - 3.6 : 0);   // o koľko je vrch vyššie než dnešný oblúk

/** Kde stojí krídlo okolo stredu terminálu: { x0, x1, z0, z1, h } alebo null. */
function wingAt(L, shape) {
  const w = shape?.wing;
  if (!w) return null;
  const x0 = L.terminal.width / 2 - WING_IN, z1 = L.terminal.depth / 2 + WING_OUT;
  return { x0, x1: x0 + w.len, z0: z1 - w.depth, z1, h: w.h };
}

/** Kvádre na ťuk a pre kameru: [{ x, z, w, d, h }] v súradniciach letiska, prvý je hlavná budova. */
export function terminalBoxes(L, shape) {
  const T = L.terminal, wing = wingAt(L, shape);
  const boxes = [{ x: T.x, z: T.z, w: T.width, d: T.depth + 2, h: 11 + liftOf(shape).hall + riseOf(shape) }];
  if (wing) boxes.push({ x: T.x + (wing.x0 + wing.x1) / 2, z: T.z + (wing.z0 + wing.z1) / 2, w: wing.x1 - wing.x0, d: wing.z1 - wing.z0, h: wing.h });
  return boxes;
}

// Presklené krídlo: sokel, sklo so stĺpikmi, oranžová rímsa a oblúková presklená strecha so žltými rebrami. V noci
// svieti celé sklo a rímsa s rebrami vlastnou farbou, aby bolo na prvý pohľad vidno, že pribudlo.
function glassWing(g, pal, { x0, x1, z0, z1, h }) {
  const len = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, eave = h - ROOF_ARC;
  g.box(len, 0.5, d, pal.concrete, { x, y: 0.25, z });
  g.box(len - 0.3, eave - 0.5, d - 0.3, pal.glass, { x, y: (eave + 0.5) / 2, z, glow: GLOW });
  for (let i = 0; i < 4; i++) g.box(0.35, eave - 0.5, 0.35, pal.trim, { x: x0 + 0.2 + (i * (len - 0.4)) / 3, y: (eave + 0.5) / 2, z: z1 - 0.1 });
  g.box(len + 0.2, 0.55, d + 0.2, pal.accent, { x, y: eave + 0.1, z, glow: 2 });
  // Pozdĺž: žlté rebro, sklo, rebro, sklo, rebro, sklo, rebro (nepárne úseky sú sklo).
  const rib = 0.8, pane = (len - 4 * rib) / 3, at = [x0];
  for (let i = 0; i < 7; i++) at.push(at[i] + (i % 2 ? pane : rib));
  const ring = (px) => Array.from({ length: ARC_N + 1 }, (_, i) => {
    const a = i / ARC_N;
    return V(px, eave + 0.3 + Math.sin(a * Math.PI) * (h - eave - 0.3), z + (0.5 - a) * d);
  });
  const panes = (ARC_N + 1) * 2 * 7;   // trojuholníky plášťa, za nimi sú štíty
  g.loft(at.map(ring), (i) => (i % 2 && i < 7 ? pal.glass : pal.paintYellow), {
    capStart: true, capEnd: true, flip: true, glow: (t) => (t < panes && Math.floor(t / ((ARC_N + 1) * 2)) % 2 ? GLOW : 2),
  });
}

export function terminal(L, base, shape) {
  const pal = shape?.pal ? { ...base, ...shape.pal } : base;   // farby len pre terminál
  const g = new Geo();
  const { width: W, depth: D } = L.terminal;
  const f = D / 2, lift = liftOf(shape);
  // Podnož a dve krídla
  g.slab(W + 1.6, 0.35, D + 1.6, 0.12, pal.concrete);
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 8), up = s < 0 ? lift.west : lift.east;
    g.slab(16, 5.6 + up, D - 2, 0.35, pal.wall, { x, y: 0.3 });
    g.slab(16.6, 0.55, D - 1.4, 0.2, pal.roof, { x, y: 5.8 + up });
    windows(g, x - 7.2, x + 7.2, 6, 1.1, 3.3, f - 1, 1, pal);
    if (up) {   // poschodie: druhý rad vpredu; vzadu (z domova nevidno) po jednom páse
      windows(g, x - 7.2, x + 7.2, 6, 5.5, 2.4, f - 1, 1, pal);
      for (const y of [1.5, 5.5]) windows(g, x - 7.2, x + 7.2, 1, y, 2.6, -f + 1, -1, pal);
      g.box(16.1, 0.5, 0.3, pal.accent, { x, y: 8.4, z: f - 0.95 });
    } else windows(g, x - 7.2, x + 7.2, 6, 1.5, 2.6, -f + 1, -1, pal);
    g.box(16.1, 0.5, 0.3, pal.accent, { x, y: up ? 4.75 : 5.15, z: f - 0.95 });
    for (const k of [-1, 1]) { // klimatizácie na streche, pri väčšom termináli bez ventilátorov
      g.slab(2.4, 1, 1.8, 0.15, pal.metal, { x: x + k * 3.6, y: 6.3 + up, z: -1 });
      if (!shape) g.cyl(0.6, 0.6, 0.12, 10, pal.metalDark, { x: x + k * 3.6, y: 7.36, z: -1 });
    }
  }
  // Stredná hala s oblúkovou strechou
  const hw = W - 28, h = lift.hall;
  g.box(hw, 7.2 + h, D - 0.6, pal.wall, { y: 3.9 + h / 2 });
  windows(g, -hw / 2 + 0.6, hw / 2 - 0.6, 9, 0.9, 5.9 + h, f - 0.2, 1, pal, { gap: 0.28 });
  windows(g, -hw / 2 + 0.6, hw / 2 - 0.6, h ? 1 : 9, 3.6, 3.2 + h, -f + 0.2, -1, pal, { gap: 0.28 });
  g.box(hw + 0.2, 0.3, 0.34, pal.trim, { y: 3.4, z: f - 0.15 });
  if (h) g.box(hw + 0.2, 0.3, 0.34, pal.trim, { y: 7, z: f - 0.15 });
  const roof = roofOf(shape), up = h + riseOf(shape);
  if (roof) roof.draw(g, pal, { hw, D, f, top: 7 + h });
  else {
    const arc = [];
    for (let i = 0; i <= 10; i++) {
      const a = i / 10;
      arc.push([(0.5 - a) * (D + 5), 7 + h + Math.sin(a * Math.PI) * 3.1]);
    }
    vault(g, hw + 2.4, arc, 0.5, (i, j) => (j % 11 === 10 || j > 10 ? pal.trim : (j & 1 ? pal.roof : pal.roofLight)));
    for (const s of [-1, 1]) { // štíty oblúka
      const sh = [V(0, 7 + h, f - 0.3), ...arc.slice(1, -1).filter(([z]) => Math.abs(z) < f - 0.2).map(([z, y]) => V(0, y + 0.05, z)), V(0, 7 + h, -f + 0.3)];
      g.loft([sh.map((q) => V(s * (hw / 2), q.y, q.z)), sh.map((q) => V(s * (hw / 2) - s * 0.3, q.y, q.z))], pal.glass, { flip: s < 0, capStart: true, glow: GLOW });
      for (let i = -1; i <= 1; i++) g.box(0.3, 3.2 - Math.abs(i), 0.25, pal.trim, { x: s * (hw / 2 + 0.05), y: 8.4 + h - Math.abs(i) * 0.4, z: i * 3.4 });
    }
  }
  // Ikona lietadla na streche; shape.icon ju dá inam a iným tvarom (Istanbul: medzi kupolami vyzerala ako kríž).
  const icon = shape?.icon;
  if (icon) {
    jetIcon(g, { color: pal.accent, ...icon });
    g.box(0.45, 3, 0.3, pal.metalDark, { y: icon.y - 1.5, z: icon.z - 0.35 });
  } else {
    planeIcon(g, 0, 11.7 + up, 1.2, 1.05, pal.accent, 0);
    g.box(0.4, 2.2, 0.4, pal.metalDark, { x: -1.1, y: 10.2 + up, z: 1.0 });
    g.box(0.4, 2.2, 0.4, pal.metalDark, { x: 1.1, y: 10.2 + up, z: 1.0 });
  }
  // Brány na strane lietadiel, každá inou farbou
  [pal.accentRed, pal.accentBlue, pal.paintYellow].forEach((c, i) => {
    const x = -20 + i * 20;
    g.box(3, 2.7, 1, c, { x, y: 1.7, z: f - 0.6 + (i === 1 ? 0.7 : 0) });
    g.box(1.9, 2.1, 0.3, pal.glassDark, { x, y: 1.4, z: f + (i === 1 ? 0.65 : -0.05) });
    g.box(3.5, 0.35, 1.9, pal.trim, { x, y: 3.2, z: f + (i === 1 ? 0.6 : -0.1) });
  });
  // Vchod zo strany mesta so strieškou
  g.box(12, 0.4, 4.2, pal.accent, { y: 3.4, z: -f - 1.6 });
  for (const x of [-5.4, 5.4]) g.cyl(0.18, 0.18, 3.2, 8, pal.metal, { x, y: 1.8, z: -f - 3.2 });
  g.box(5, 2.7, 0.3, pal.glassDark, { y: 1.65, z: -f - 0.1 });
  const wing = wingAt(L, shape);
  if (wing) glassWing(g, pal, wing);
  return g.build();
}
