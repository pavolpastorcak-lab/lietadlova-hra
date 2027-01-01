// Šípky listovania albumu (N2): veľký okrúhly gombík so šípkou nad plátnom, bez textu. Miesta ráta
// three/souvenirs/math.js → arrows, ťuk a potiahnutie prstom rieši scéna (scenes/Album.js).
import { add, addIcon } from './hudParts.js';

/** list = [{ x, y, w, h, dir }] v herných px, f = mierka a roh hernej plochy (hudParts.frame), icons = data/icons.json. */
export function drawArrows(root, icons, list, f) {
  const { style } = icons;
  for (const a of list) {
    const size = a.w * f.k;
    const node = add(root, 'div', { className: 'albumArrow' }, {
      position: 'absolute', left: `${f.x + a.x * f.k}px`, top: `${f.y + a.y * f.k}px`, width: `${size}px`, height: `${size}px`,
      boxSizing: 'border-box', borderRadius: '50%', background: style.bg, border: `${style.edgeWidth * f.k}px solid ${style.edge}`,
      boxShadow: `0 4px 12px ${style.shadow}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
    });
    addIcon(node, icons, 'chevron', size * 0.42, a.dir < 0 ? { transform: 'rotate(180deg)' } : {});
  }
}
