// Plochy na zemi: dráha so značením, pojazdová dráha, stojisko, cesty, parkovisko. Všetko ide do jednej siete.
import { BufferGeometry, Float32BufferAttribute } from './three.js';

const Y = { mow: 0.03, base: 0.06, top: 0.09, paint: 0.13 };

// Číslice zo siedmich paličiek (a..g), kreslia sa rovno na dráhu.
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function digit(g, ch, x, z, h, dir, color) {
  const w = h * 0.55; const t = h * 0.17;
  const bars = {
    a: [-w / 2, -h / 2, w / 2, -h / 2 + t], g: [-w / 2, -t / 2, w / 2, t / 2], d: [-w / 2, h / 2 - t, w / 2, h / 2],
    f: [-w / 2, -h / 2, -w / 2 + t, 0], b: [w / 2 - t, -h / 2, w / 2, 0],
    e: [-w / 2, 0, -w / 2 + t, h / 2], c: [w / 2 - t, 0, w / 2, h / 2],
  };
  g.at(x, 0, z, dir, () => { for (const s of SEG[ch]) g.rect(...bars[s], Y.paint, color); });
}

export function addGround(g, L, pal) {
  runway(g, L.runway, pal);
  taxiways(g, L, pal);
  apron(g, L, pal);
  roads(g, L, pal);
  lot(g, L.lots[0], pal);
}

function runway(g, r, pal) {
  const hw = r.width / 2;
  for (let i = -9; i < 9; i++) { // pásy pokosenej trávy
    g.rect(i * 12, r.z - hw - 9, i * 12 + 12, r.z + hw + 12, Y.mow, pal.grassMow[i & 1]);
  }
  g.rect(r.x0 - 4, r.z - hw - 1, r.x1 + 4, r.z + hw + 1, Y.base, pal.asphaltEdge);
  g.rect(r.x0 - 3, r.z - hw, r.x1 + 3, r.z + hw, Y.top, pal.asphalt);
  for (const s of [-1, 1]) g.rect(r.x0, r.z + s * (hw - 0.8) - 0.2, r.x1, r.z + s * (hw - 0.8) + 0.2, Y.paint, pal.paint);
  for (let x = r.x0 + 26; x < r.x1 - 28; x += 9) g.rect(x, r.z - 0.3, x + 5, r.z + 0.3, Y.paint, pal.paint);
  for (const [end, dir, name] of [[r.x0, 1, r.names[0]], [r.x1, -1, r.names[1]]]) {
    const px = (a, b, z0, z1) => g.rect(Math.min(end + dir * a, end + dir * b), z0, Math.max(end + dir * a, end + dir * b), z1, Y.paint, pal.paint);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const z = r.z + s * (1.2 + i * 1.35); px(1.5, 9, z - 0.42, z + 0.42); }
    [...name].forEach((ch, i) => digit(g, ch, end + dir * 14.5, r.z + dir * (i ? 1.9 : -1.9), 4.6, -dir * Math.PI / 2, pal.paint));
    for (const s of [-1, 1]) px(30, 37, r.z + s * 3.6 - 0.7, r.z + s * 3.6 + 0.7);
  }
}

/**
 * Druhá dráha za mestom (K3), len na pohľad: užšia, bez svetiel a čísel. Z diaľky ju robí dráhou hrubá os,
 * biele krajnice a široké prahové pásy; značenie v noci jemne svieti.
 */
export function addStrip(g, s, pal) {
  const hw = s.width / 2; const o = { glow: 0.35 };
  g.rect(s.x0 - 2, s.z - hw - 1.2, s.x1 + 2, s.z + hw + 1.2, Y.base, pal.asphaltEdge);
  g.rect(s.x0 - 1, s.z - hw, s.x1 + 1, s.z + hw, Y.top, pal.taxiway);
  for (const k of [-1, 1]) { const z = s.z + k * (hw - 0.9); g.rect(s.x0, z - 0.4, s.x1, z + 0.4, Y.paint, pal.paint, o); }
  for (let x = s.x0 + 22; x < s.x1 - 28; x += 15) g.rect(x, s.z - 0.7, x + 9, s.z + 0.7, Y.paint, pal.paint, o);
  for (const [end, dir] of [[s.x0, 1], [s.x1, -1]]) {
    for (let i = 0; i < 4; i++) {
      const z = s.z - hw + 2.4 + i * (s.width - 4.8) / 3;
      g.rect(Math.min(end + dir * 2, end + dir * 15), z - 0.8, Math.max(end + dir * 2, end + dir * 15), z + 0.8, Y.paint, pal.paint, o);
    }
  }
}

function taxiways(g, L, pal) {
  const t = L.taxiway; const hw = t.width / 2; const rz = L.runway.z - L.runway.width / 2;
  g.rect(t.x0 - hw - 0.7, t.z - hw - 0.7, t.x1 + hw + 0.7, t.z + hw + 0.7, Y.base, pal.asphaltEdge);
  g.rect(t.x0 - hw, t.z - hw, t.x1 + hw, t.z + hw, Y.top, pal.taxiway);
  const y = pal.paintYellow; const w = 0.32;
  for (const x of t.connectors) {
    g.rect(x - hw - 0.7, t.z, x + hw + 0.7, rz, Y.base, pal.asphaltEdge);
    g.rect(x - hw, t.z, x + hw, rz + 0.4, Y.top, pal.taxiway);
    g.line(x, t.z, x, rz - 0.5, w, Y.paint, y);
    for (const k of [0, 0.7]) g.rect(x - hw + 0.4, rz - 4 - k, x + hw - 0.4, rz - 3.65 - k, Y.paint, y);
  }
  g.line(t.x0, t.z, t.x1, t.z, w, Y.paint, y);
}

function apron(g, L, pal) {
  const a = L.apron; const s = L.stand; const y = pal.paintYellow;
  g.rect(a.x0 - 1, a.z0 - 1, a.x1 + 1, a.z1, Y.base, pal.concrete);
  g.rect(a.x0, a.z0, a.x1, a.z1, Y.top, pal.apron);
  for (let x = a.x0 + 8; x < a.x1; x += 8) g.rect(x - 0.07, a.z0, x + 0.07, a.z1, Y.top + 0.015, pal.apronLine);
  for (let z = a.z0 + 8; z < a.z1; z += 8) g.rect(a.x0, z - 0.07, a.x1, z + 0.07, Y.top + 0.015, pal.apronLine);
  g.line(s.x, s.noseZ + 1, s.x, L.taxiway.z, 0.34, Y.paint, y);
  g.rect(s.x - 1.6, s.noseZ + 0.6, s.x + 1.6, s.noseZ + 1, Y.paint, y);
  for (const k of [-1, 1]) { // červené okraje stojiska
    const x = s.x + k * s.halfWidth;
    g.line(x, s.noseZ, x, a.z1 - 1, 0.3, Y.paint, pal.paintRed);
  }
  digit(g, '1', s.x + 3.4, s.noseZ + 1.6, 3, 0, y);
  // Biely prechod a príjazd k hangáru
  const h = L.hangar;
  g.line(h.x, h.z + h.depth / 2, h.x, L.taxiway.z, 0.34, Y.paint, y);
  g.rect(h.x - h.width / 2 + 2, h.z + h.depth / 2 + 0.6, h.x + h.width / 2 - 2, h.z + h.depth / 2 + 1, Y.paint, pal.paintRed);
}

function roads(g, L, pal) {
  L.roads.forEach((r, i) => {
    g.rect(r.x0 - 0.5, r.z0 - 0.5, r.x1 + 0.5, r.z1 + 0.5, Y.mow, pal.concrete);
    g.rect(r.x0, r.z0, r.x1, r.z1, i ? Y.top + 0.01 : Y.top, pal.road);
  });
  const r = L.roads[0]; const mid = (r.z0 + r.z1) / 2;
  for (let x = r.x0 + 2; x < r.x1; x += 6) if (!(x > -46 && x < -33) && !(x > 17 && x < 28)) g.rect(x, mid - 0.13, x + 3, mid + 0.13, Y.paint, pal.paint);
  const c = L.roads[1]; const mx = (c.x0 + c.x1) / 2;
  for (let z = c.z0 + 9; z < c.z1 - 2; z += 6) g.rect(mx - 0.13, z, mx + 0.13, z + 3, Y.paint, pal.paint);
}

/** Miesta na parkovisku: dva rady áut nosom k sebe von. */
export function lotSpots(lot) {
  const out = []; const cols = lot.cars / 2; const w = (lot.x1 - lot.x0 - 4) / cols;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < cols; i++) {
      out.push({ x: lot.x0 + 2 + w * (i + 0.5), z: row ? lot.z1 - 4.2 : lot.z0 + 4.2, ry: row ? Math.PI : 0 });
    }
  }
  return out;
}

export function lot(g, l, pal) {
  g.rect(l.x0 - 0.7, l.z0 - 0.7, l.x1 + 0.7, l.z1 + 0.7, Y.base, pal.concrete);
  g.rect(l.x0, l.z0, l.x1, l.z1, Y.top, pal.lot);
  const mid = (l.z0 + l.z1) / 2;
  g.rect(l.x1 - 0.2, mid - 3, l.x1 + 3.2, mid + 3, Y.top, pal.lot); // vjazd z cesty
  const cols = l.cars / 2; const w = (l.x1 - l.x0 - 4) / cols;
  for (let i = 0; i <= cols; i++) {
    const x = l.x0 + 2 + w * i;
    g.rect(x - 0.13, l.z0 + 0.8, x + 0.13, l.z0 + 7.6, Y.paint, pal.paint);
    g.rect(x - 0.13, l.z1 - 7.6, x + 0.13, l.z1 - 0.8, Y.paint, pal.paint);
  }
  g.line(l.x0 + 5, mid, l.x1 - 6, mid, 0.3, Y.paint, pal.paint);
  g.at(l.x1 - 5.4, 0, mid, 0, () => g.add(arrow(), pal.paint, { y: Y.paint }));
}

function arrow() {
  const b = new BufferGeometry();
  b.setAttribute('position', new Float32BufferAttribute([0, 0, -0.9, 0, 0, 0.9, 1.8, 0, 0], 3));
  return b;
}
