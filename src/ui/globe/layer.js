// HTML vrstva glóbusu nad plátnom: plocha na dotyk, značky miest a HUD. Vytvorí sa raz a ostáva.
import { add } from '../hudParts.js';
import { createMarks, MARKS_CSS } from './marks.js';
import { createGlobeHud, HUD_GLOBE_CSS } from './hud.js';

const CSS = `
#globe { position: fixed; inset: 0; z-index: 10; display: none; touch-action: none; user-select: none; }
#globe > .touch { position: absolute; inset: 0; touch-action: none; }`;

/** button = view.json → route.button (tlačidlo na potvrdenie letu) */
export function createGlobeLayer(icons, flags, cities, button) {
  add(document.head, 'style', { textContent: CSS + MARKS_CSS + HUD_GLOBE_CSS });
  const root = add(document.body, 'div', { id: 'globe', className: 'hud' });
  const surface = add(root, 'div', { className: 'touch' });   // len táto plocha točí glóbusom, HUD je nad ňou
  const marks = createMarks(root, icons, flags, cities);
  const hud = createGlobeHud(root, icons, button);
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('resize', () => hud.place());
  return {
    root, surface, marks, hud,
    show() { root.style.display = 'block'; },
    hide() { root.style.display = 'none'; },
  };
}
