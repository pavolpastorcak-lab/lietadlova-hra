// Veľké tlačidlo „letíme" (len ikona). Po výbere je chvíľu bledé a ťuky pohltí, aby dvojťuk na mesto pod ním
// neodštartoval let; keď sa dá použiť, vyfarbí sa a začne pulzovať. Rozmery: view.json → route.button.
import { add, addIcon } from '../hudParts.js';

export const CONFIRM_CSS = `
.gh .go { position: absolute; border-radius: 50%; pointer-events: auto; touch-action: none; display: none; }
.gh .go .icon { transform: scale(.8); opacity: .5; transition: transform .2s, opacity .2s; }
.gh .go.ready .icon { transform: none; opacity: 1; }
.gh .go.ready { animation: ghGo var(--ms) ease-in-out infinite alternate; }
@keyframes ghGo { to { transform: scale(var(--to)); } }`;

/** onTap(node, fn, ok) je z hudParts.js; fn sa zavolá len pri dotyku, ktorý sa začal na pripravenom tlačidle. */
export function createConfirm(stage, icons, cfg, onTap) {
  const node = add(stage, 'div', { className: 'go' }, { left: `${cfg.x - cfg.size / 2}px`, top: `${cfg.y - cfg.size / 2}px`,
    width: `${cfg.size}px`, height: `${cfg.size}px` });
  node.style.setProperty('--to', cfg.pulse);
  node.style.setProperty('--ms', `${cfg.pulseMs}ms`);
  addIcon(node, icons, 'fly', cfg.size);
  let state = 'off', act = null;
  onTap(node, () => act?.(), () => state === 'ready');
  return {
    node,
    get ready() { return state === 'ready'; },
    /** next = 'off' | 'wait' (vidno, ešte nereaguje) | 'ready' */
    set(next, fn = act) {
      act = next === 'off' ? null : fn;
      if (next === state) return;
      state = next;
      node.style.display = next === 'off' ? 'none' : 'block';
      node.classList.toggle('ready', next === 'ready');
    },
  };
}
