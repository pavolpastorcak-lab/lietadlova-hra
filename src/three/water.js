// Letisko na vode (W2a, Maldivy): namiesto krajiny hladina s vlnkami a ostrovčekmi, namiesto plôch mólo, bójky
// v pásme dráhy a budovy na koloch. Rozloženie: data/port/layout.json → pier, farby: data/port/places.json → water.
// Budovy sedia v tých istých sieťach ako terminál, veža a hangár (scenery.js), preto nestoja vykreslenie navyše.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { rand, range, reseed } from './util.js';
import { palm } from './flora.js';
import { inShore } from './terrain.js';

const TOP = 0.12;   // horná hrana móla = výška betónu, takže cestujúci, vlajky a mince stoja ako na pevnine
/** Rovina bez kopcov a jazier pre heightAt (kamera a dráha letu). */
export const FLAT = { hills: 0, mountains: 0, fields: false, lakes: [] };

const onDeck = (decks, x, z, m = 0) => decks.some(([x0, z0, x1, z1]) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m);

/** Hladina, plytčiny pri ostrovoch a vlnky: jedna sieť, aj zblízka je vidno, že je to voda. */
export function waterSurface(L, pal, water, g = new Geo(), lake = false) {
  const y = water.level, P = L.pier;
  reseed();
  g.disc(0, 0, 470, y, pal.water, 48);
  for (const [x, z, r] of water.islands || P.islands) {
    g.disc(x, z, r * 1.7, y + 0.02, water.light, 22);
    g.disc(x, z, r * 1.18, y + 0.04, pal.waterLight, 20);
  }
  const wave = (x, z, w, color) => {   // krátka vlnka: dva skosené prúžky ako strieška
    for (const s of [-1, 1]) {
      g.at(x + s * w * 0.46, y + 0.06, z + Math.abs(s) * 0.01, s * 0.24, (q) => q.rect(-w / 2, -0.17, w / 2, 0.17, 0, color));
    }
  };
  for (let i = 0; i < 520; i++) {
    const near = i < 360, x = range(-1, 1) * (near ? 130 : 300), z = range(-1, 1) * (near ? 100 : 260) + 10;
    const w = range(1.1, 2.4), color = rand() < 0.55 ? water.stripe : water.light;
    if (!onDeck(P.decks, x, z, 3) && (!lake || inShore(x, z))) wave(x, z, w, color);   // na jazere len po breh
  }
  return g;
}

/** Móla na koloch. */
function deck(g, [x0, z0, x1, z1], pal, water) {
  const w = x1 - x0, d = z1 - z0, along = d > w;
  g.box(w, 0.26, d, water.wood, { x: (x0 + x1) / 2, y: TOP - 0.13, z: (z0 + z1) / 2 });
  for (let t = 1.6; t < (along ? d : w) - 0.6; t += 1.6) {   // škáry medzi doskami
    if (along) g.rect(x0 + 0.15, z0 + t, x1 - 0.15, z0 + t + 0.14, TOP + 0.012, water.woodDark);
    else g.rect(x0 + t, z0 + 0.15, x0 + t + 0.14, z1 - 0.15, TOP + 0.012, water.woodDark);
  }
  const nx = Math.max(1, Math.round(w / 7)), nz = Math.max(1, Math.round(d / 7));
  const post = (x, z) => g.cyl(0.3, 0.3, 1.5, 6, water.woodDark, { x, y: water.level - 0.35, z });
  for (let i = 0; i <= nx; i++) for (const z of [z0 + 0.35, z1 - 0.35]) post(x0 + 0.35 + ((w - 0.7) * i) / nx, z);
  for (let i = 1; i < nz; i++) for (const x of [x0 + 0.35, x1 - 0.35]) post(x, z0 + 0.35 + ((d - 0.7) * i) / nz);
}

/** Chatka so slamenou strechou na vlastnej plošine. */
function hut(g, [x, z, ry], pal, water) {
  g.at(x, 0, z, ry, () => {
    deck(g, [-3.2, -3, 3.2, 3], pal, water);
    g.box(4, 2.4, 3.6, pal.wall, { y: TOP + 1.2 });
    if (water.hutRoof === 'gable') gable(g, 0, TOP + 2.4, 0, 4.8, 4.4, 1.9, water.roof);
    else g.cyl(3.7, 0.15, 2.3, 4, water.roof, { y: TOP + 3.5, ry: Math.PI / 4 });
    g.box(1, 1.6, 0.15, water.woodDark, { y: TOP + 0.8, z: 1.82 });
    g.box(0.8, 0.8, 0.15, pal.glassDark, { x: 1.3, y: TOP + 1.4, z: 1.82, glow: 0.9 });
  });
}

/** Loďka (dóni): trup po čiaru ponoru, paluba a strieška na dvoch tyčkách. */
function boat(g, [x, z, ry], pal, water) {
  g.at(x, water.level, z, ry, () => {
    g.ball(1, 1, water.wood, { y: 0.15, s: [3.1, 0.75, 1.15] });
    g.box(4.2, 0.18, 1.5, pal.wall, { y: 0.72 });
    for (const s of [-1, 1]) g.cyl(0.08, 0.08, 1.5, 4, water.woodDark, { x: s * 0.9, y: 1.5 });
    g.box(2.5, 0.16, 1.7, water.shedRoof, { y: 2.3 });
    g.box(0.25, 1.1, 0.35, water.woodDark, { x: 3, y: 0.85, rz: -0.45 });
  }, 1.4);
}

/** Slnečník s lehátkom na piesku ostrova (vrch pláže je 0,7 nad hladinou). */
function umbrella(g, [x, z], color, pal, water) {
  g.at(x, water.level + 0.7, z, 0, () => {
    g.cyl(0.14, 0.12, 2.6, 5, pal.trim, { y: 1.3 });
    g.cyl(2.2, 0.1, 1, 8, color, { y: 2.9 });
    g.box(2.4, 0.22, 1, water.wood, { x: 2, y: 0.35, z: 0.6 });
    g.box(0.9, 0.2, 1, color, { x: 3.2, y: 0.72, z: 0.6, rz: 0.7 });
  }, 1.5);
}

/** Bójky vyznačujú pásmo na pristátie (miesto dráhy); v noci svietia. Pri rolovaní k dráhe ostáva medzera. */
function buoys(g, L, pal, lights) {
  const B = L.pier.buoys, z0 = L.runway.z, gaps = L.taxiway.connectors;
  for (let x = B.x0; x <= B.x1 + 0.1; x += B.step) {
    for (const s of [-1, 1]) {
      if (s < 0 && gaps.some((c) => Math.abs(x - c) < 9.5)) continue;
      const z = z0 + s * B.half, end = x < B.x0 + 1, far = x > B.x1 - B.step;
      g.cyl(0.75, 0.5, 0.9, 10, pal.accentRed, { x, y: -0.05, z });
      g.cyl(0.5, 0.34, 0.35, 10, pal.trim, { x, y: 0.57, z });
      g.ball(0.3, 0, pal.lamp, { x, y: 0.95, z, glow: 2 });
      lights.push({ x, y: 1.05, z, color: end ? pal.lightGreen : far ? pal.lightRed : pal.lightWhite, size: 3.2, day: 0 });
    }
  }
}

/** Všetko drobné: mólo, ostrovčeky, chatky, lampy, bójky. extra = to, čo úsporný režim skryje. */
export function waterThings(g, extra, L, pal, water, lights) {
  const P = L.pier, y = water.level;
  reseed();
  for (const d of P.decks) deck(g, d, pal, water);
  for (const h of [...P.huts, ...(water.huts || [])]) hut(g, h, pal, water);
  // ozdoby miesta (len z dát typu): v úspornom režime sa skryjú
  for (const b of water.boats || []) boat(extra, b, pal, water);
  (water.umbrellas || []).forEach((u, i) => umbrella(extra, u, water.umbrella[i % water.umbrella.length], pal, water));
  for (const [x, z, r] of water.islands || P.islands) {
    g.cyl(r * 1.04, r * 0.86, 0.9, 16, pal.sand, { x, y: y + 0.25, z });
    for (let i = 0; i < 4; i++) g.ball(range(1.2, 2.2), 0, pal.palm[i % pal.palm.length], { x: x + range(-0.5, 0.5) * r, y: y + 0.9, z: z + range(-0.45, 0.45) * r, s: [1, 0.6, 1] });
  }
  (water.palms || P.palms).forEach(([x, z, h], i) => palm(i % 3 === 2 ? extra : g, x, z, h / 6, pal));
  for (const [x, z] of P.lamps) {
    g.cyl(0.16, 0.12, 2.6, 6, water.woodDark, { x, y: TOP + 1.3, z });
    g.ball(0.34, 0, pal.lamp, { x, y: TOP + 2.75, z, glow: 2 });
    lights.push({ x, y: TOP + 2.8, z, color: pal.lightWarm, size: 4 });
  }
  buoys(g, L, pal, lights);
}

const window_ = (g, x, y, z, w, h, pal) => {
  g.box(w + 0.3, h + 0.3, 0.12, pal.trim, { x, y, z: z - 0.03 });
  g.box(w, h, 0.14, pal.glassDark, { x, y, z, glow: 0.9 });
};
/** Sedlová strecha pozdĺž osi x. */
function gable(g, x, y, z, w, d, rise, color) {
  const slope = Math.atan2(rise, d / 2), len = Math.hypot(rise, d / 2) + 0.5;
  for (const s of [-1, 1]) g.box(w, 0.35, len, color, { x, y: y + rise / 2, z: z + (s * d) / 4, rx: s * slope });
  g.box(w + 0.1, 0.4, 0.5, color, { x, y: y + rise + 0.12, z });
}

// Domček namiesto terminálu (dvere k lietadlám).
function house(L, pal, water) {
  const g = new Geo(), H = L.pier.house, T = L.terminal, x = H.x - T.x, z = H.z - T.z, w = H.w, d = H.d;
  g.box(w, 4.6, d, pal.wall, { x, y: TOP + 2.3, z });
  gable(g, x, TOP + 4.6, z, w + 1.6, d + 1.4, 3, water.roof);
  for (const s of [-1, 1]) g.add(new THREE.CylinderGeometry(0.02, d / 2, 3, 3, 1), pal.wall, { x: x + (s * (w - 0.2)) / 2, y: TOP + 5.9, z, rz: 0, s: [0.06, 1, 1] });
  g.box(3, 3, 0.2, water.woodDark, { x, y: TOP + 1.5, z: z + d / 2 });
  for (const s of [-1, 1]) for (const k of [4.2, 8.6]) window_(g, x + s * k, TOP + 2.4, z + d / 2 + 0.02, 2.4, 1.8, pal);
  return g.build();
}

// Maják namiesto veže (bez radaru); water.tower 'belfry' = kamenná zvonica s hodinami (Bled).
function lighthouse(L, pal, water) {
  const g = new Geo(), H = L.pier.lighthouse, T = L.tower, x = H.x - T.x, z = H.z - T.z;
  if (water.tower === 'belfry') return belfry(g, x, z, pal, water);
  for (let i = 0; i < 5; i++) g.cyl(3.4 - i * 0.34, 3.06 - i * 0.34, 3, 12, i & 1 ? water.shedRoof : pal.wall, { x, y: TOP + 1.5 + i * 3, z });
  g.cyl(2.6, 2.6, 0.5, 12, water.woodDark, { x, y: TOP + 15.2, z });
  g.cyl(1.4, 1.4, 2.4, 10, pal.lamp, { x, y: TOP + 16.6, z, glow: 1 });
  g.cyl(2.1, 0.1, 1.8, 12, water.shedRoof, { x, y: TOP + 18.7, z });
  g.box(1.2, 2.2, 0.2, water.woodDark, { x, y: TOP + 1.1, z: z + 3.3 });
  return g.build();
}

function belfry(g, x, z, pal, water) {
  const stone = water.stone || pal.wall;
  g.box(5.4, 14, 5.4, stone, { x, y: TOP + 7, z });
  g.box(6, 0.6, 6, water.woodDark, { x, y: TOP + 14.2, z });
  g.box(4.6, 3.6, 4.6, stone, { x, y: TOP + 16.3, z });
  g.cyl(4.4, 0.05, 5.5, 4, water.roof, { x, y: TOP + 20.8, z, ry: Math.PI / 4 });
  g.ball(0.45, 0, pal.coin, { x, y: TOP + 23.9, z });
  for (const ry of [0, Math.PI / 2, -Math.PI / 2]) g.at(x, 0, z, ry, () => {
    g.cyl(1.35, 1.35, 0.15, 14, pal.trim, { y: TOP + 11.6, z: 2.76, rx: Math.PI / 2 });   // ciferník s ručičkami
    g.box(0.18, 0.95, 0.1, water.woodDark, { y: TOP + 12, z: 2.9 });
    g.box(0.65, 0.18, 0.1, water.woodDark, { x: 0.26, y: TOP + 11.6, z: 2.9 });
    g.box(1.5, 2.2, 0.12, water.woodDark, { y: TOP + 16.2, z: 2.32 });   // okno so zvonom
    g.ball(0.55, 0, pal.coin, { y: TOP + 16.1, z: 2.3 });
  });
  g.box(1.6, 2.6, 0.2, water.woodDark, { x, y: TOP + 1.3, z: z + 2.75 });
  return g.build();
}

// Lodenica namiesto hangára: otvorená k vode, vnútri čln.
function boathouse(L, pal, water) {
  const g = new Geo(), H = L.pier.boathouse, T = L.hangar, x = H.x - T.x, z = H.z - T.z, w = H.w, d = H.d;
  g.box(w, 5, 0.5, water.shed, { x, y: TOP + 2.5, z: z - d / 2 });
  for (const s of [-1, 1]) {
    g.box(0.5, 5, d, water.shed, { x: x + (s * w) / 2, y: TOP + 2.5, z });
    g.box(0.9, 5, 0.9, pal.trim, { x: x + (s * w) / 2, y: TOP + 2.5, z: z + d / 2 });
  }
  gable(g, x, TOP + 5, z, w + 1.6, d + 1.4, 2.8, water.shedRoof);
  g.box(w * 0.5, 0.9, d * 0.35, pal.wall, { x, y: TOP + 0.75, z });
  g.box(w * 0.52, 0.35, d * 0.37, water.shedRoof, { x, y: TOP + 1.3, z });
  return g.build();
}

/** Siete budov v miestach terminálu, veže a hangára. */
export const waterHouses = (L, pal, water) => ({ terminal: house(L, pal, water), tower: lighthouse(L, pal, water), hangar: boathouse(L, pal, water) });
