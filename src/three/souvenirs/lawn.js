// Polička ozdôb v albume (S2): zaoblený trávnik s bielym prerušovaným lemom, nech nevyzerá ako ôsma zbierka suvenírov.
// Pridá sa do tej istej siete ako police (žiadne vykreslenie navyše). D = album.json → sheet.decor, box v herných px.
import * as THREE from '../three.js';

function rounded(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

export function decorShelf(geo, D, box, z) {
  const at = { x: box.x + box.w / 2, y: -(box.y + box.h / 2) };
  const fill = (inset, color, dz) => {
    const g = new THREE.ShapeGeometry(rounded(box.w - 2 * inset, box.h - 2 * inset, D.radius - inset), 6);
    geo.add(g, color, { ...at, z: z + dz });
    g.dispose();
  };
  fill(0, D.edge, 0);
  fill(5, D.lawn, 1);
  // Lem z čiarok po rovných stranách (rohy ostávajú voľné).
  const dash = (x, y, w, h) => {
    const g = new THREE.PlaneGeometry(w, h);
    geo.add(g, D.dash, { x, y: -y, z: z + 2 });
    g.dispose();
  };
  const run = (from, to, step, place) => {
    const n = Math.max(1, Math.floor((to - from) / step));
    for (let i = 0; i < n; i++) place(from + ((i + 0.5) * (to - from)) / n);
  };
  const r = D.radius - 6;
  run(box.x + r, box.x + box.w - r, 24, (x) => { dash(x, box.y + 11, 13, 4); dash(x, box.y + box.h - 11, 13, 4); });
  run(box.y + r, box.y + box.h - r, 24, (y) => { dash(box.x + 11, y, 4, 13); dash(box.x + box.w - 11, y, 4, 13); });
}
