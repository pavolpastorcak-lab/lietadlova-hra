// Ukazovatele 3D letu (HTML nad plátnom, vo vrstve haly): počítadlo hviezd, trasa s lietadielkom a tváre cestujúcich na tých istých
// miestach ako v 2D lete (scenes/flight/shapes.js, faces.js). Tlačidlo domov a dotyk rieši vrstva haly (ui/hall/layer.js).
import { W, H, add, addIcon, frame, rim } from '../hudParts.js';
import { faceRow } from '../../scenes/flight/faces.js';

const TRACK = { x0: 440, x1: 1180, y: 70 }, CARD = { x: 215, y: 70, w: 130, h: 72 };
const MARKER = { w: 84, h: 40 };

/** o = { icons (data/icons.json), faces (flight.faces), happy ([true, …] z pravidiel), stars, plane (plátno s lietadlom) } */
export function createFlightHud(root, { icons, faces: cfg, happy, stars, plane }) {
  const { style } = icons;
  const box = add(root, 'div', { className: 'flight' }, { left: 0, top: 0, width: `${W}px`, height: `${H}px`, transformOrigin: '0 0', pointerEvents: 'none' });
  const at = (x, y, w, h, extra) => add(box, 'div', {}, { position: 'absolute', left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px`, ...extra });

  const card = at(CARD.x, CARD.y, CARD.w, CARD.h, { ...rim(style), boxSizing: 'border-box', borderStyle: 'solid', borderRadius: `${Math.min(style.radius, CARD.h / 2)}px`, boxShadow: `0 4px 12px ${style.shadow}` });
  card.dataset.part = 'card';
  addIcon(at(188, 70, 52, 52), icons, 'star', 52);
  const num = add(box, 'b', { textContent: stars }, { position: 'absolute', left: '222px', top: '70px', transform: 'translateY(-50%)', transformOrigin: '50% 50%', color: style.text, font: `800 40px/1 ${style.font}` });

  const { x0, x1, y } = TRACK;
  at((x0 + x1) / 2, y, x1 - x0, 8, { background: 'rgba(255,255,255,.9)', borderRadius: '4px', boxShadow: `0 2px 6px ${style.shadow}` });
  for (const x of [x0, x1]) at(x, y, 20, 20, { background: '#fff', borderRadius: '50%', boxShadow: `0 2px 6px ${style.shadow}` });
  const marker = at(x0, y, MARKER.w, MARKER.h);
  Object.assign(plane.style, { width: '100%', height: '100%', filter: 'drop-shadow(0 2px 2px rgba(0,0,0,.45))' });
  marker.appendChild(plane);

  const row = happy.length ? faceRow(happy.length, cfg) : null;
  const faces = happy.map((ok, i) => {
    const node = at(row.x(i), cfg.y, row.size, row.size), pics = ['smile', 'smileSad'].map((name) => addIcon(node, icons, name, row.size, { position: 'absolute', left: 0, top: 0 }));
    const set = (good) => { pics[0].style.visibility = good ? 'visible' : 'hidden'; pics[1].style.visibility = good ? 'hidden' : 'visible'; };
    set(ok);
    return { node, set };
  });

  const place = () => { const f = frame(); box.style.transform = `translate(${f.x}px, ${f.y}px) scale(${f.k})`; };
  addEventListener('resize', place);
  place();

  return {
    setStars(n) {
      num.textContent = n;
      num.animate([{ transform: 'translateY(-50%) scale(1)' }, { transform: 'translateY(-50%) scale(1.4)' }, { transform: 'translateY(-50%) scale(1)' }], 280);
    },
    setProgress(p) { marker.style.transform = `translateX(${(x1 - x0) * Math.min(1, p)}px)`; },
    sad(i) {
      if (!faces[i]) return;
      faces[i].set(false);
      faces[i].node.animate([0, 6, 0, 6, 0, 6, 0, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), cfg.shakeMs);
    },
    happy(i) {
      if (!faces[i]) return;
      faces[i].set(true);
      for (let j = 0; j < 6; j++) {
        const a = (Math.PI * 2 * j) / 6, r = row.size * 0.65, dot = at(row.x(i), cfg.y, 8, 8, { background: '#fff', borderRadius: '50%' });
        dot.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px)`, opacity: 0 }], 400).onfinish = () => dot.remove();
      }
    },
    remove() { removeEventListener('resize', place); box.remove(); },
  };
}
