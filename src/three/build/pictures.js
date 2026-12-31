// Obrázky na karty stavania: stavby, ozdoby a suveníry z ich 3D modelov (ui/modelPaint.js kreslí na 2D plátno).
import * as THREE from '../three.js';
import { paintModel } from '../../ui/modelPaint.js';
import { buildDecor, buildSouvenir } from '../souvenirs/shape.js';
import { buildingModel, lampsOf } from './models.js';
import { terminal } from '../terminal.js';

const LOCKED = ['#596274', '#7d8798', '#b7bec9'], MISSING = '#9aa3b2';
const TIERS = ['bronze', 'silver', 'gold'];
const done = (geos, canvas) => { geos.forEach((g) => g.dispose()); return canvas; };

/** Stavba v podobe tier (1 až 3); locked = sivá (v troch odtieňoch, aby sa dala spoznať). */
export function buildingPicture(w, cfg, id, width, height, locked, tier = 1) {
  const pal = w.place?.pal || w.pal, list = buildingModel(id, { L: w.layout, pal, look: cfg.look, tier });
  if (!list) return document.createElement('canvas');
  const dots = locked ? [] : lampsOf(id, w.layout, pal, tier).map((l) => ({ x: l.x, y: l.y, z: l.z, color: '#ffc928' }));
  return done(list, paintModel(list, width, height, { shades: locked ? LOCKED : null, dots, yaw: id === 'lights' ? -62 : -35 }));
}

/** Väčší terminál na kartu (K2): shape = builds.json → terminal.stages[].shape; locked = sivý. */
export function terminalPicture(w, shape, width, height, locked) {
  const geos = [terminal(w.layout, w.place?.pal || w.pal, shape)];
  // depth: dlhé steny haly by inak prekryli okná
  return done(geos, paintModel(geos, width, height, { shades: locked ? LOCKED : null, yaw: -28, pitch: 30, depth: true }));
}

export function decorPicture(recipe, width, height) {
  const geos = recipe ? [buildDecor(recipe).geometry] : [];
  return done(geos, paintModel(geos, width, height, { yaw: -25, pitch: 20 }));
}

/** album = data/port/album.json (podstavec, odtiene, farby stupňov); tier 0 = ešte nemá (sivý tieň). */
export function souvenirPicture(recipe, album, tier, size) {
  const made = buildSouvenir(recipe, album, { allMetal: !tier });
  const geos = [made.metal, made.enamel].filter(Boolean);
  if (!tier) return done(geos, paintModel(geos, size, size, { flat: MISSING, yaw: -30, pitch: 14 }));
  // smalt si nesie vlastné farby; kov sa vopred prefarbí stupňom a oboje sa kreslí naraz (správne prekrytie)
  const base = new THREE.Color(album.matcaps[TIERS[tier - 1]].base), color = made.metal.attributes.color;
  for (let i = 0; i < color.count; i++) color.setXYZ(i, color.getX(i) * base.r, color.getY(i) * base.g, color.getZ(i) * base.b);
  return done(geos, paintModel(geos, size, size, { yaw: -30, pitch: 14 }));
}
