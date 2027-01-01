// Karta ozdoby vo výplate (N6): pri prvej návšteve mesta s ozdobou (souvenirs.json → gifts) vyskočí vpravo od
// suveníru jej obrázok a kvietok. Bez hlasu, ťuky neberie; obrázok je 2D plátno, takže nestojí žiadne vykreslenie.
import * as data from '../../systems/data.js';
import * as port3d from '../../systems/port3d.js';
import { addIcon } from '../../ui/hudParts.js';
import { panelBox, SPOT } from './shelfPanel.js';

/** cfg = album3d.config(), out = album.outcome(...). null, keď za túto návštevu ozdoba nie je (alebo bez 3D). */
export function createGiftCard(scene, cfg, out) {
  const id = cfg.souvenirs.gifts?.[out.city], recipe = cfg.decor?.[id], kit = port3d.buildKit();
  if (out.n !== 1 || !recipe || !kit) return null;
  const icons = data.get('icons'), picture = kit.pictures.decorPicture(recipe, 168, 112);
  let node = null;

  const draw = () => {
    node?.remove();
    node = panelBox(scene, 'gift', SPOT.build);
    node.appendChild(picture);
    addIcon(node, icons, 'flower', 56);
  };

  return {
    get shown() { return !!node; },
    show() {
      draw();
      node.animate([{ scale: 0.6 }, { scale: 1.08 }, { scale: 1 }], 450);
    },
    place() { if (node) draw(); },
    remove() { node?.remove(); node = null; },
    /** Pre robota: ozdoba a kde je karta (CSS px), kým sa ukazuje. */
    state() {
      const r = node?.getBoundingClientRect();
      return { id, box: r ? { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } : null };
    },
  };
}
