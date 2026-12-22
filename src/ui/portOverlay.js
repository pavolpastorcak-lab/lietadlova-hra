// Plátno 3D letiska a to málo, čo je nad ním: mince, tlačidlo otočenia, meranie (?fps=1) a opona prechodu.
// Kreslí sa kódom, čísla a farby sú v data/port/game.json → hud.
import { createPortIcon } from './portIcon.js';

const CSS = `
#port { position: fixed; inset: 0; z-index: 10; display: none; touch-action: none; }
#port canvas { display: block; width: 100%; height: 100%; touch-action: none; }
#port .coins { position: absolute; top: 14px; right: 14px; display: flex; align-items: center; gap: 12px;
  padding: 10px 24px 10px 14px; border-radius: 40px; font: 800 36px system-ui, sans-serif;
  box-shadow: 0 4px 14px rgba(0,0,0,.25); pointer-events: none; }
#port .coins i { width: 44px; height: 44px; border-radius: 50%; border: 8px solid; box-sizing: border-box; }
#port button { position: absolute; right: 18px; bottom: 18px; border: 0; border-radius: 50%; padding: 0;
  box-shadow: 0 6px 18px rgba(0,0,0,.28); touch-action: none; }
#port button:active { transform: scale(.92); }
#port pre { position: absolute; left: 10px; bottom: 10px; margin: 0; padding: 8px 12px; border-radius: 10px;
  background: rgba(0,0,0,.6); color: #fff; font: 15px/1.35 ui-monospace, monospace; pointer-events: none; }
#portCurtain { position: fixed; inset: 0; z-index: 11; display: none; pointer-events: none; }`;

const TURN = '<svg viewBox="0 0 48 48" width="64%" height="64%" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<path d="M38 18a15 15 0 1 0 1 9"/><path d="M39 8v11H28"/></svg>';

function add(parent, tag, props = {}, style = {}) {
  const node = Object.assign(document.createElement(tag), props);
  Object.assign(node.style, style);
  parent.appendChild(node);
  return node;
}

export function createOverlay(hud) {
  add(document.head, 'style', { textContent: CSS });
  const root = add(document.body, 'div', { id: 'port' });
  const canvas = add(root, 'canvas');
  const icon = createPortIcon(root, hud.pending);   // pred mincami a tlačidlom: tie ostanú navrchu
  const coins = add(root, 'div', { className: 'coins' }, { background: hud.coins.bg, color: hud.coins.text });
  add(coins, 'i', {}, { background: hud.coins.coinInner, borderColor: hud.coins.coin });
  const num = add(coins, 'b');
  const turn = add(root, 'button', { type: 'button', innerHTML: TURN, ariaLabel: 'Otočiť letisko' },
    { width: `${hud.turn.size}px`, height: `${hud.turn.size}px`, background: hud.turn.bg, color: hud.turn.icon });
  const fps = add(root, 'pre', { hidden: true });
  const curtain = add(document.body, 'div', { id: 'portCurtain' });
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    root, canvas, turn, fps, icon,
    get shown() { return root.style.display === 'block'; },
    show() { root.style.display = 'block'; },
    hide() { root.style.display = 'none'; curtain.style.display = 'none'; icon.hide(); },
    setCoins(n) { num.textContent = n; },
    /** a = 0 (nie je) .. 1 (zakrýva všetko), farba ako [r, g, b]. */
    curtain(a, [r, g, b]) {
      curtain.style.display = a > 0 ? 'block' : 'none';
      curtain.style.background = `rgb(${r},${g},${b})`;
      curtain.style.opacity = a;
    },
  };
}
