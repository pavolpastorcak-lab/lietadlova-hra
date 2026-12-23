// Glóbus na mape (vľavo hore): ťuk prepne medzi mapami z sprites.json → maps. Kresba: data/icons.json → globe.
// Poloha a veľkosť: sprites.json → globe. Prechod = fade z kamery, potom restart scény s novým `view`.
import * as data from '../../systems/data.js';
import { addIcon } from '../../ui/icons.js';

export function nextView(view) {
  const keys = Object.keys(data.get('sprites').maps);
  return keys[(keys.indexOf(view) + 1) % keys.length];
}

// Vráti { zone, box } (zásahová plocha v súradniciach obrazovky, aby ju špendlíky pod ňou ignorovali; box = obrázok na pripnutie k obrazovke).
export function addGlobe(scene, input, view) {
  const g = data.get('sprites').globe;
  const box = addIcon(scene, 'globe', g.x, g.y, { w: (g.r + 6) * 2 }).setDepth(100);
  const zone = input.hitZone(g.x, g.y, g.hit, g.hit);
  const scale = box.scale;
  let busy = false;
  input.onTapIn(zone, () => {
    if (busy) return;
    busy = true;
    scene.tweens.add({ targets: box, scale: scale * 1.15, duration: 100, yoyo: true });
    scene.cameras.main.once('camerafadeoutcomplete', () => scene.scene.restart({ view: nextView(view), switched: true }));
    scene.cameras.main.fadeOut(g.fadeMs, 74, 163, 223);
  });
  return { zone, box };
}
