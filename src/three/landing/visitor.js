// Cudzie lietadlo na obsadenom stojisku (L6): hotový model z data/port/models.json v predvolenom nátere. Trup,
// podvozok, vrtuľa aj plochý tieň sú jedna sieť = jedno vykreslenie. Stavia ho stage.js pod oblakom, po pristátí zahodí.
import * as THREE from '../three.js';
import { Geo, flatTri, merge } from '../geo.js';
import { floatFoam } from '../floats.js';
import { glossMat } from '../material.js';
import { makePlaneParts } from '../plane.js';

const UNDER = 0.18;   // tieň tesne nad podložkou (lietadlo stojí 0.12 nad zemou)
const SEA_SHADE = 0.34;   // ako priehľadný tieň nášho lietadla (hero.js)

// Na vode je nepriehľadný tieň cudzieho lietadla farba vody stmavená tieňom, nie sivá.
const shade = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

// Tieň = trup a obe nosné plochy zhora.
function shadow(P, k, color, under) {
  const g = new Geo(), r = P.radius;
  const quad = (a, b, c, d) => { flatTri(g, a, b, c, under, color); flatTri(g, a, c, d, under, color); };
  const inner = k.wing.sec(0), outer = k.wing.sec(1), half = Math.abs(outer.p[0]);
  quad([-r, k.tailZ + r], [r, k.tailZ + r], [r, k.noseZ - r], [-r, k.noseZ - r]);
  for (const m of [1, -1]) quad([0, inner.p[2]], [m * half, outer.p[2]], [m * half, outer.p[2] - outer.chord], [0, inner.p[2] - inner.chord]);
  const stab = P.stab.span / 2, z = k.tailZ + P.stab.root + 0.6;
  quad([-stab, z], [stab, z], [stab, z - P.stab.tip], [-stab, z - P.stab.tip]);
  return g.build();
}

/** P = model lietadla. Sieť otočená nosom k terminálu; userData.mid = stred lietadla od počiatku (po osi nosa).
 *  under = výška tieňa nad počiatkom lietadla; sea = na vode: bez koliesok a s penou okolo plavákov. */
export function visitor(P, pal, c, { under = UNDER, sea = null } = {}) {
  const k = makePlaneParts(P, pal);
  const parts = [k.geo, sea ? floatFoam(P, sea.line, sea.spray) : k.gear, ...k.props.map((p) => p.geo.translate(p.pos.x, p.pos.y, p.pos.z)), shadow(P, k, sea ? shade(sea.water, pal.planeShadow, SEA_SHADE * (1 - 0.75 * sea.night)) : c.shadow, under)];
  const g = merge(parts);
  parts.forEach((q) => q.dispose());
  if (sea) k.gear.dispose();
  const mesh = new THREE.Mesh(g, glossMat);
  mesh.rotation.y = Math.PI;
  mesh.userData.mid = (k.noseZ + k.tailZ) / 2;
  return mesh;
}
