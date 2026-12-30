// Figúrky ako siete pre album aj výplatu: spoločné materiály (vyrobia sa raz za beh), jedna figúrka ako skupina
// a spojenie viacerých do jednej geometrie (= jedno vykreslenie).
import * as THREE from '../three.js';
import { buildSouvenir } from './shape.js';
import { createMaterials } from './materials.js';

let shared = null;
export const materials = (cfg) => (shared ||= createMaterials(cfg.matcaps));

/** tier 1–3. Vráti { group, height, triangles, dispose() }; group má pätu (vrch podstavca) v počiatku. */
export function figure(cfg, recipe, tier) {
  const made = buildSouvenir(recipe, cfg), mats = materials(cfg), group = new THREE.Group();
  group.add(new THREE.Mesh(made.metal, mats.metal[tier - 1]));
  if (made.enamel) group.add(new THREE.Mesh(made.enamel, mats.enamel));
  const top = (g) => { g.computeBoundingBox(); return g.boundingBox.max.y; };
  return {
    group, height: Math.max(...[made.metal, made.enamel].filter(Boolean).map(top)), triangles: made.triangles,
    dispose() { made.metal.dispose(); made.enamel?.dispose(); },
  };
}

/** list = [{ geometry, matrix }] → jedna geometria (poloha, normála, farba). Vstupy nemení. */
export function merge(list) {
  const out = new THREE.BufferGeometry();
  const moved = list.map(({ geometry, matrix }) => geometry.clone().applyMatrix4(matrix));
  for (const name of ['position', 'normal', 'color']) {
    const all = new Float32Array(moved.reduce((n, g) => n + g.attributes[name].array.length, 0));
    let at = 0;
    for (const g of moved) { all.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  moved.forEach((g) => g.dispose());
  out.computeBoundingSphere();
  return out;
}
