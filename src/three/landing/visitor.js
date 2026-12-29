// Cudzie lietadlo na obsadenom stojisku (L6): hotový model z data/port/models.json v predvolenom nátere. Trup,
// podvozok, vrtuľa aj plochý tieň sú jedna sieť = jedno vykreslenie. Stavia ho stage.js pod oblakom, po pristátí zahodí.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { glossMat } from '../material.js';
import { makePlaneParts } from '../plane.js';

const UNDER = 0.18;   // tieň tesne nad podložkou (lietadlo stojí 0.12 nad zemou)

// Tieň = trup a obe nosné plochy zhora. Body musia ísť tak, aby plocha hľadela hore (materiál je jednostranný).
function shadow(P, k, color) {
  const g = new Geo(), r = P.radius;
  const tri = (a, b, c) => {
    const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
    const p = new THREE.BufferGeometry();
    p.setAttribute('position', new THREE.Float32BufferAttribute((up ? [a, b, c] : [a, c, b]).flatMap(([x, z]) => [x, UNDER, z]), 3));
    g.add(p, color);
  };
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  const inner = k.wing.sec(0), outer = k.wing.sec(1), half = Math.abs(outer.p[0]);
  quad([-r, k.tailZ + r], [r, k.tailZ + r], [r, k.noseZ - r], [-r, k.noseZ - r]);
  for (const m of [1, -1]) quad([0, inner.p[2]], [m * half, outer.p[2]], [m * half, outer.p[2] - outer.chord], [0, inner.p[2] - inner.chord]);
  const stab = P.stab.span / 2, z = k.tailZ + P.stab.root + 0.6;
  quad([-stab, z], [stab, z], [stab, z - P.stab.tip], [-stab, z - P.stab.tip]);
  return g.build();
}

/** P = model lietadla. Sieť otočená nosom k terminálu; userData.mid = stred lietadla od počiatku (po osi nosa). */
export function visitor(P, pal, c) {
  const k = makePlaneParts(P, pal);
  const parts = [k.geo, k.gear, ...k.props.map((p) => p.geo.translate(p.pos.x, p.pos.y, p.pos.z)), shadow(P, k, c.shadow)];
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(k.geo.attributes)) {
    const data = new Float32Array(parts.reduce((n, q) => n + q.attributes[name].array.length, 0));
    let at = 0;
    for (const q of parts) { data.set(q.attributes[name].array, at); at += q.attributes[name].array.length; }
    g.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  parts.forEach((q) => q.dispose());
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, glossMat);
  mesh.rotation.y = Math.PI;
  mesh.userData.mid = (k.noseZ + k.tailZ) / 2;
  return mesh;
}
