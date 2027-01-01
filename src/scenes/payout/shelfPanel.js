// Tabuľka poličky vo výplate (S4): keď polička suvenírov stúpne o stupeň, po bokoch figúrky ukáže celú poličku
// (pri vete alb_shelf sa rozsvieti farbou stupňa) a, keď je za ňu čo postaviť, stavbu s kladivkom a domčekom.
// Obrázky sú 2D plátna (ui/modelPaint.js), takže nestoja žiadne vykreslenia. Ťuky neberie.
import * as data from '../../systems/data.js';
import * as save from '../../systems/save.js';
import * as album from '../../systems/album.js';
import * as builds from '../../systems/builds.js';
import * as port3d from '../../systems/port3d.js';
import { add, addIcon, frame, rim } from '../../ui/hudParts.js';

const TIERS = ['bronze', 'silver', 'gold'];
export const SPOT = { shelf: [318, 214], build: [962, 214] };   // stredy v herných px, po bokoch suveníru

/** Rámček po boku suveníru so stredom v [x, y] herných px (aj pre kartu ozdoby, giftCard.js). */
export function panelBox(scene, name, [x, y]) {
  const f = frame(), icons = data.get('icons');
  return add(scene.layer.root, 'div', { className: `shelfPanel ${name}` }, { ...rim(icons.style), position: 'absolute',
    left: `${f.x + x * f.k}px`, top: `${f.y + y * f.k}px`, transform: `translate(-50%, -50%) scale(${f.k})`, borderStyle: 'solid',
    borderRadius: '28px', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px',
    boxShadow: `0 6px 16px ${icons.style.shadow}`, pointerEvents: 'none', whiteSpace: 'nowrap' });
}

// Stavba, ktorá sa za túto poličku dá práve postaviť (alebo vylepšiť), s obrázkom; inak null.
function building(scene, kit, shelf) {
  const cfg = data.get('port/builds');
  const offer = cfg && builds.offers(save.get(), cfg).find((o) => o.shelf === shelf);
  return offer ? { id: offer.id, picture: kit.pictures.buildingPicture(scene.world, cfg, offer.id, 130, 92, false, offer.have + 1) } : null;
}

/** cfg = album3d.config(), out = album.outcome(...) so shelf. Bez 3D častí vráti null. */
export function createShelfPanel(scene, cfg, out) {
  const kit = port3d.buildKit(), home = cfg.souvenirs.collections.find((c) => c.id === out.home);
  if (!kit || !home) return null;
  const icons = data.get('icons'), tier = TIERS[out.row - 1];
  const color = cfg.album.matcaps[tier].base, fill = cfg.album.sheet.colors.tiers[out.row - 1];
  const pictures = home.cities.map((city) => kit.pictures.souvenirPicture(cfg.models[city], cfg.album,
    album.cityTier(save.get().album, city, album.tiersOf(cfg.souvenirs, city)), 70));
  const next = building(scene, kit, out.home);
  let nodes = [], lit = false;

  const box = (name) => {
    const node = panelBox(scene, name, SPOT[name]);
    nodes.push(node);
    return node;
  };

  const paint = () => {
    const shelf = nodes[0];
    if (!shelf) return;
    if (lit) Object.assign(shelf.style, { background: fill, borderColor: color, boxShadow: `0 0 28px 8px ${color}` });
    pictures.forEach((p) => { p.style.opacity = lit ? '1' : '0.45'; });
  };

  const draw = () => {
    nodes.forEach((n) => n.remove());
    nodes = [];
    const shelf = box('shelf');
    pictures.forEach((p) => shelf.appendChild(p));
    if (next) {
      const node = box('build');
      node.appendChild(next.picture);
      addIcon(node, icons, 'hammer', 60);
      addIcon(node, icons, 'house', 60);
    }
    paint();
  };

  const pop = (node) => node.animate([{ scale: 0.6 }, { scale: 1.08 }, { scale: 1 }], 450);

  return {
    show() { draw(); nodes.forEach(pop); },
    light() { lit = true; paint(); if (nodes[0]) pop(nodes[0]); },
    place() { if (nodes.length) draw(); },
    remove() { nodes.forEach((n) => n.remove()); nodes = []; },
    /** Pre robota: čo je vidno a kde (CSS px). */
    state() {
      return { lit, row: out.row, shelf: home.cities.length, build: next?.id || null,
        boxes: nodes.map((n) => { const r = n.getBoundingClientRect(); return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }; }) };
    },
  };
}
