// Lietadlo bez synovej kresby (planes.json → art): obrázky side, air a top nakreslí kód z data/planeArt.json pod rovnakými
// menami textúr, aké majú kresby (planes.json → sprites), takže scény nič nerozlišujú. Vrstvy a farby ako ikony
// (ui/layers.js, data/icons.json), len bez okraja a tieňa: šírka textúry = šírka lietadla, ako pri kresbách.
import * as data from '../systems/data.js';
import { resolve, tokens } from './iconPaint.js';
import { LAYERS } from './layers.js';

const WIDTH = 512;   // ako kresby syna

function paint(def, colors) {
  const [w, h] = def.size, k = WIDTH / w;
  const c = document.createElement('canvas');
  c.width = WIDTH;
  c.height = Math.ceil(h * k);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.scale(k, k);
  ctx.lineCap = 'round';
  def.layers.forEach(([type, ...args]) => LAYERS[type](ctx, resolve(args, colors), w, h));
  return c;
}

/** Chýbajúce alebo pokazené dáta hru nezhodia: textúra nevznikne a scéna nakreslí svoj záložný tvar. */
export function makePlaneArt(scene, planes) {
  const art = data.get('planeArt'), style = data.get('icons');
  if (!art || !style) return;
  const colors = tokens(style);
  planes.forEach((p) => Object.entries(p.art || {}).forEach(([kind, name]) => {
    const key = p.sprites[kind];
    if (!key || scene.textures.exists(key)) return;
    try { scene.textures.addImage(key, paint(art.icons[name], colors)); } catch (e) { console.warn('[planeArt]', name, e); }
  }));
}
