// Prístup k dverám lietadla pri nástupe (K1): pojazdné schody alebo nástupný rukáv. Čistá geometria bez kreslenia:
// kedy hrá rukáv, kde stojí kabína, cesta cestujúcich, brána a body pre kameru a dotyk. Obe cesty majú rovnaké
// mená, scéna (scenes/Boarding.js) ich nerozlišuje. Rukáv kreslí three/boarding/bridge.js.
// Čísla: data/port/boarding.json → bridge. Overuje tests/bridge.test.mjs.
import * as builds from '../../systems/builds.js';
import { FLOOR } from '../bridge.js';
import { clamp } from '../util.js';
import * as math from './math.js';

export const ROTUNDA = 1.95;   // polomer rotundy mosta (three/bridge.js → fixedGeo)

/** Dáta rukáva sa overujú mäkko (mimo math.check): pokazené = schody, nové odbavenie beží ďalej. */
export function ok(cfg) {
  const b = cfg?.bridge, nums = (o, keys) => keys.every((k) => Number.isFinite(o?.[k]) && o[k] > 0);
  const plane = (p) => Array.isArray(p?.park) && p.park.length === 2 && p.park.every(Number.isFinite)
    && Number.isFinite(p.zone?.dx) && p.zone.dz?.length === 2 && p.zone.dz.every(Number.isFinite);
  return !!b && nums(b, ['width', 'height', 'cabin']) && nums(b.portal, ['w', 'h']) && typeof b.voice === 'string'
    && !!b.cities && !!b.planes && Object.values(b.planes).every(plane);
}

/**
 * Podoba rukáva 1 až 3, alebo 0 = schody. Jediné miesto rozhodnutia: mesto, postavený most a lietadlo.
 * V meste stavieb platí synov postavený most, inde boarding.json → bridge.cities (veľké cudzie letiská, K4).
 */
export function tierFor({ city, plane, save, buildCfg, cfg }) {
  if (!ok(cfg) || !cfg.bridge.planes[plane]) return 0;   // Vrábček má nízke dvere
  const own = buildCfg && city === buildCfg.city ? builds.placed(save, buildCfg).find((p) => p.id === 'bridge')?.tier : 0;
  const tier = Math.floor(own || cfg.bridge.cities[city] || 0);
  return tier >= 1 ? Math.min(3, tier) : 0;
}

export function stairsWay(P, door, cfg, st = math.stairsOf(door, cfg)) {
  const g = cfg.gate;
  return {
    kind: 'stairs', tier: 0, voice: null, st, zone: cfg.planes[P.id].zone, park: math.parkOf(P, cfg), dragY: 0,
    gate: g, beacon: [g.x, g.h + 2, g.z + 0.6], gatePoints: [...math.gatePoints(g), math.gateTop(g)],
    points: (off) => math.stairsPoints(st, off),
    anchor: (off) => [st.end + off.dx, st.sill, st.z + off.dz],   // horný koniec plošiny
    path: math.pathOf(P, door, st, cfg), shot: math.shotPoints(P, door, st, cfg),
  };
}

// Lávka z móla k hydroplánu (W2a): ťahá sa ako schody, ale päta stojí vždy na móle a cestujúci idú len po ňom.
// Čísla: boarding.json → water (edge = kraj móla pri lietadle, way = body na móle medzi bránou a lávkou).
export function gangwayWay(P, door, cfg) {
  const w = cfg.water, plane = { ...cfg.planes[P.id], park: w.park, zone: w.zone, walk: w.walk, way: w.way.map(([x, z]) => [x - door.x, z - door.z]) };
  const own = { ...cfg, planes: { ...cfg.planes, [P.id]: plane }, stairs: { ...cfg.stairs, landing: w.top, width: w.width, rail: w.rail } };
  const st = math.stairsOf(door, own);
  st.foot = w.edge - w.foot;
  st.run = st.end - st.landing - st.foot;
  return { ...stairsWay(P, door, own, st), kind: 'gangway', voice: w.voice };
}

const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/**
 * Poloha rukáva pri posune off od dverí: stred kabíny (x, z), smer a dĺžka ramena z otočného bodu a natočenie
 * kabíny. Pristavená hľadí do dverí (na východ), odsunutá v smere ramena ako pri stojacom moste.
 */
export function poseOf(way, off) {
  const x = way.home.x + off.dx, z = way.home.z + off.dz, dx = x - way.pivot.x, dz = z - way.pivot.z;
  const yaw = Math.atan2(dx, dz), len = Math.max(ROTUNDA + way.dim.cabin, Math.hypot(dx, dz));
  const away = clamp(Math.hypot(off.dx, off.dz) / Math.max(0.1, Math.hypot(way.park.dx, way.park.dz)), 0, 1);
  return { x, z, yaw, len, turn: turnTo(Math.PI / 2, yaw, away) };
}

/** Podlaha ramena vo vzdialenosti d od otočného bodu: v rotunde FLOOR, pri kabíne prah dverí. */
export const floorAt = (way, len, d) => FLOOR + (way.sill - FLOOR) * clamp((d - ROTUNDA) / (len - way.dim.cabin / 2 - ROTUNDA), 0, 1);

export function bridgeWay(P, door, cfg, pivot, tier) {
  const b = cfg.bridge, p = b.planes[P.id], half = b.cabin / 2;
  const way = {
    kind: 'bridge', tier, voice: b.voice, pivot: { x: pivot.x, z: pivot.z }, dim: b, sill: door.sill,
    home: { x: door.x - 0.3 - half, z: door.z },   // pred trupom je ešte rám manžety
    park: { dx: p.park[0], dz: p.park[1] }, zone: p.zone, dragY: door.sill + 1.5,
  };
  // Zelená brána na strane rotundy ku kamere, o poschodie vyššie než dnešná.
  const ry = cfg.camera.yaw, nx = Math.sin(ry), nz = Math.cos(ry), out = ROTUNDA + 0.3;
  const gate = way.gate = { x: pivot.x + nx * out, z: pivot.z + nz * out, y: FLOOR, w: b.portal.w, h: b.portal.h, ry, color: cfg.gate.color };
  // Šípka je nad strechou rotundy, inak na zlatom kuželi nevidno.
  way.beacon = [gate.x + nx * 0.6, FLOOR + gate.h + 2.9, gate.z + nz * 0.6];
  way.gatePoints = [-1, 1].flatMap((s) => [FLOOR, FLOOR + gate.h].map((y) => [gate.x + s * gate.w / 2 * nz, y, gate.z - s * gate.w / 2 * nx]))
    .concat([[way.beacon[0], way.beacon[1] + 1.2, way.beacon[2]]]);
  way.points = (off) => {
    const q = poseOf(way, off), s = Math.sin(q.turn), c = Math.cos(q.turn), w = b.width / 2 + 0.2, d = half + 0.2;
    return [-w, w].flatMap((u) => [-d, d].flatMap((v) => [way.sill, way.sill + b.height + 0.3]
      .map((y) => [q.x + u * c + v * s, y, q.z - u * s + v * c])));
  };
  way.anchor = (off) => [way.home.x + off.dx, way.dragY, way.home.z + off.dz];
  // Cesta: z rotundy po ramene (mierne hore alebo dole) cez kabínu do dverí.
  const q = poseOf(way, math.HOME_OFF), ux = Math.sin(q.yaw), uz = Math.cos(q.yaw);
  const at = (d) => [pivot.x + ux * d, floorAt(way, q.len, d), pivot.z + uz * d];
  const pts = [at(ROTUNDA - 0.8), at(ROTUNDA), at(q.len - half), [way.home.x, door.sill, door.z], [door.x + 0.15, door.sill, door.z]];
  way.path = { pts, foot: pts.length };   // po rukáve sa všade ide rovnako rýchlo
  const cy = P.gear + P.radius * P.squash, z0 = P.length * (P.wing.at + 0.07);
  way.shot = [
    ...way.points(math.HOME_OFF), ...way.points(way.park), ...way.gatePoints, ...math.flagPoints(cfg.flag, cfg.camera.yaw),
    [door.home.x, cy, door.home.z - z0], [door.home.x - P.radius, cy + P.radius * P.squash, door.z + 2 + P.length * 0.22],
    [door.x - 1, math.GROUND, door.z],
  ];
  return way;
}
