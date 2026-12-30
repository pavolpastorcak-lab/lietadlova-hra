// Ikona albumu vľavo dole vo výplate: do nej letí suvenír aj ozdoba. Sedí tam, kde na letisku tlačidlo; keď by v malom
// okne zakryla mince, zmenší sa a pritlačí do rohu (three/arrival/math.js → dockSpot). Bez albumu nie je.
import * as data from '../../systems/data.js';
import * as album3d from '../../systems/album3d.js';
import { coinBoxes, dockSpot } from '../../three/arrival/math.js';
import { add, addIcon, frame, rim } from '../../ui/hudParts.js';

export function createDock(scene) {
  let node = null, spot = null;
  const button = () => (album3d.ready() ? album3d.config().album.button : null);

  // Podľa všetkých nakreslených mincí (aj už pozbieraných), aby ikona počas výplaty neskákala.
  const fit = () => {
    const B = button();
    if (!B) return null;
    const coins = [...(scene.spots?.values() || [])].flatMap((spots) => coinBoxes(scene.shot, spots, scene.cfg, innerWidth, innerHeight));
    return dockSpot(B, coins, innerHeight);
  };

  const draw = () => {
    node?.remove();
    node = null;
    spot = fit();
    if (!spot) return;
    const icons = data.get('icons'), { size, margin } = spot;
    node = add(scene.layer.root, 'div', { className: 'albumDock' }, { ...rim(icons.style), position: 'absolute', left: `${margin}px`,
      bottom: `${margin}px`, width: `${size}px`, height: `${size}px`, boxSizing: 'border-box', borderStyle: 'solid', borderRadius: '50%',
      display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' });
    addIcon(node, icons, 'album', Math.round(size * 0.7));
  };

  return {
    show() { if (!node) draw(); },
    place() { if (node) draw(); },
    /** Stred ikony v herných px (cieľ letu). */
    at() {
      const f = frame(), { size, margin } = spot || fit() || { size: 0, margin: 0 };
      return { x: (margin + size / 2 - f.x) / f.k, y: (innerHeight - margin - size / 2 - f.y) / f.k };
    },
    bump() { node?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 220); },
    remove() { node?.remove(); node = null; },
    /** Pre robota: obdĺžnik v CSS px, null = ikona nie je. */
    box() {
      const r = node?.getBoundingClientRect();
      return r ? { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } : null;
    },
  };
}
