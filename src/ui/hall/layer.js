// HTML vrstva nad halou aj nad nástupom vonku: dotyková plocha, tlačidlo domov a smajlíky nad hlavami. Vytvorí sa raz
// a obsluhuje bežiacu návštevu. Dotyk posiela ako udalosti pointerdown/move/up v herných súradniciach, takže pravidlá (ťuk, ťahanie,
// druhý prst a dlaň) rieši ten istý systems/input.js ako v ostatných scénach.
import { HUD_CSS, add, addIcon, onTap, frame } from '../hudParts.js';
import { MAX } from '../../three/hall/crowd.js';

const HOME = { x: 70, y: 70, icon: 104, hit: 110 };   // ako ui/home.js
const OUT = -1e6;
const CSS = `
#hall { position: fixed; inset: 0; z-index: 10; display: none; touch-action: none; user-select: none; }
#hall > div { position: absolute; }
#hall > .touch { inset: 0; touch-action: none; }
#hall > .home { display: flex; align-items: center; justify-content: center; touch-action: none; }
#hall > .smile { pointer-events: none; display: none; transform: translate(-50%, -50%); }`;

let shared = null;

/** icons = data/icons.json, smile = šírka smajlíka v herných px. */
export const hallLayer = (icons, smile) => (shared ||= createHallLayer(icons, smile));

function createHallLayer(icons, smile) {
  add(document.head, 'style', { textContent: HUD_CSS + CSS });
  const root = add(document.body, 'div', { id: 'hall', className: 'hud' });
  const surface = add(root, 'div', { className: 'touch' });
  const smiles = Array.from({ length: MAX }, () => add(root, 'div', { className: 'smile' }));
  const home = add(root, 'div', { className: 'home' });
  const down = new Set();
  let visit = null;   // { emitter, onHome }

  const send = (event, e, isDown) => {
    const f = frame();
    const at = e ? { x: (e.clientX - f.x) / f.k, y: (e.clientY - f.y) / f.k } : { x: OUT, y: OUT };
    visit?.emitter.emit(event, { id: e?.pointerId, isDown, ...at });
  };
  surface.addEventListener('pointerdown', (e) => {
    down.add(e.pointerId);
    try { surface.setPointerCapture(e.pointerId); } catch { /* prst už neexistuje */ }
    send('pointerdown', e, true);
  });
  surface.addEventListener('pointermove', (e) => { if (down.has(e.pointerId)) send('pointermove', e, true); });
  surface.addEventListener('pointerup', (e) => { if (down.delete(e.pointerId)) send('pointerup', e, false); });
  // Zrušený dotyk (dlaň, gesto systému) = pustenie mimo: ťahaný kufor sa vráti, ťuk nevznikne.
  surface.addEventListener('pointercancel', (e) => {
    if (down.delete(e.pointerId)) visit?.emitter.emit('pointerup', { id: e.pointerId, x: OUT, y: OUT, isDown: false });
  });
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  const place = () => {
    const f = frame();
    Object.assign(home.style, {
      left: `${f.x + (HOME.x - HOME.hit / 2) * f.k}px`, top: `${f.y + (HOME.y - HOME.hit / 2) * f.k}px`,
      width: `${HOME.hit * f.k}px`, height: `${HOME.hit * f.k}px`,
    });
    home.replaceChildren();
    addIcon(home, icons, 'airport', HOME.icon * f.k);
    for (const node of smiles) {
      node.replaceChildren();
      addIcon(node, icons, 'smile', smile * f.k);
    }
  };
  addEventListener('resize', place);
  onTap(home, () => {
    home.firstChild?.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.9)' }, { transform: 'scale(1)' }], 160);
    visit?.onHome();
  }, () => down.size === 0);

  return {
    root,
    show(next) {
      visit = next;
      down.clear();
      place();
      home.style.display = next.onHome ? '' : 'none';   // prestávka nemá tlačidlá
      smiles.forEach((n) => { n.style.display = 'none'; });
      root.style.display = 'block';
    },
    hide() { visit = null; down.clear(); root.style.display = 'none'; },
    /** Smajlík č. i na bode okna (CSS px), null = skryť. */
    smile(i, at) {
      const s = smiles[i].style;
      s.display = at ? 'block' : 'none';
      if (at) { s.left = `${at.x}px`; s.top = `${at.y}px`; }
    },
  };
}
