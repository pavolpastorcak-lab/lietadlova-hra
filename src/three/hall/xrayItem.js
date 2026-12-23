// Vec v ruke (D4): ten istý recept ako obrys na obrazovke, vytlačený do priestoru. Jednotky sú herné px,
// stred v (0, 0), y nahor; veľkosť vo svete nastaví mierka siete (xrayView.js).
import * as THREE from '../three.js';
import { Geo } from '../geo.js';

const DEPTH = 26;    // hrúbka veci
const STEP = 0.7;    // posun dielov do hĺbky, aby sa prekryté plochy nebili

const path = (ring, into) => {
  ring.forEach(([x, y], i) => into[i ? 'lineTo' : 'moveTo'](x, -y));
  return into;
};
function outline(part) {
  const s = path(part.outer, new THREE.Shape());
  s.holes = part.holes.map((h) => path(h, new THREE.Path()));
  return s;
}

/** shape = systems/xrayShapes.shapeOf() → BufferGeometry (jedno vykreslenie). */
export function itemGeometry(shape) {
  const g = new Geo();
  shape.body.forEach((p, i) => {
    g.add(new THREE.ExtrudeGeometry(outline(p), { depth: DEPTH, bevelEnabled: false }), p.color, { z: i * STEP - DEPTH / 2 });
  });
  const front = DEPTH / 2 + shape.body.length * STEP;
  shape.detail.forEach((p, i) => g.add(new THREE.ShapeGeometry(outline(p)), p.color, { z: front + i * STEP }));
  return g.build();
}
