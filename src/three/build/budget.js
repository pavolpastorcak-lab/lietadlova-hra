// Poistka rozpočtu letiska: kamera je voľná, preto sa počíta, akoby bolo v zábere všetko. Rozhodne sa raz pri
// vstupe (za oponou), takže sa pri otáčaní nič nestrieda. Skrýva sa najprv druhá polovica hájov, potom mraky.

/** Trojuholníky všetkého viditeľného v scéne. */
export function census(scene) {
  let sum = 0;
  scene.traverseVisible((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, all = (g.index || g.attributes.position).count;
    const copies = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry && g.instanceCount !== Infinity ? g.instanceCount : 1;
    sum += (Math.min(all, g.drawRange.count) / 3) * copies;
  });
  return sum;
}

/** Vykreslenia všetkého, čo by sa kreslilo (ako census, bez ohľadu na záber). */
export function draws(scene) {
  let sum = 0;
  scene.traverseVisible((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material.visible !== false && !(o.isInstancedMesh && !o.count)) sum += 1;
  });
  return sum;
}

/** Vráti, čo skryla. w.dropped drží rozhodnutie, aby ho zmena kvality nezrušila (world.applyQuality). */
export function release(w) {
  if (w.dropped?.extra) w.extraTrees.visible = !w.lite;
  if (w.dropped?.clouds) w.clouds.visible = w.place?.clouds !== false;
  w.dropped = {};
}

export function tidy(w, limit) {
  release(w);
  for (const [name, mesh] of [['extra', () => w.extraTrees], ['clouds', () => w.clouds]]) {
    if (census(w.scene) <= limit) break;
    w.dropped[name] = true;
    mesh().visible = false;
  }
  return { triangles: census(w.scene), hidden: Object.keys(w.dropped) };
}
