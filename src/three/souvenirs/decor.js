// Ozdoba letiska pre album a výplatu: jedna sieť v prirodzených farbách (smalt suvenírov, bez kovu), zmenšená tak,
// aby najväčší rozmer bol 1 a päta stála v počiatku. Recepty v metroch: data/decor/models.json.
import { buildDecor } from './shape.js';

/** Vráti { geometry, height (0–1), triangles }. Geometriu uvoľní volajúci. */
export function decorGeometry(recipe) {
  const { geometry, triangles } = buildDecor(recipe);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const h = max.y - min.y, k = 1 / Math.max(h, max.x - min.x, max.z - min.z);
  geometry.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
  geometry.scale(k, k, k);
  geometry.computeBoundingSphere();
  return { geometry, height: h * k, triangles };
}
