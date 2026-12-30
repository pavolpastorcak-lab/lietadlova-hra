// Plátno 3D letiska a to málo, čo je nad ním: mince, tlačidlo otočenia, meranie (?fps=1) a opona prechodu.
// Kreslí sa kódom: štýl, ikony a počítadlo z data/icons.json (rovnaké ako v ostatných scénach),
// veľkosť tlačidla a bublina nad terminálom z data/port/game.json → hud.
import { createPortIcon } from './portIcon.js';
import { createTripButton, TRIP_CSS } from './tripButton.js';
import { HUD_CSS, add, addIcon, createCoins, rim as hudRim } from './hudParts.js';

const CSS = `
#port { position: fixed; inset: 0; z-index: 10; display: none; touch-action: none; }
#port > canvas { display: block; width: 100%; height: 100%; touch-action: none; }
#port.globe > .coins, #port.globe > button, #port.globe > .trip { display: none; }   /* na glóbuse má HUD jeho vrstva */
#port.globe > pre { top: 10px; bottom: auto !important; }        /* dole vľavo je tam tlačidlo letiska */
#port button { position: absolute; right: 18px; bottom: 18px; display: flex; align-items: center; justify-content: center;
  box-sizing: border-box; border-style: solid; border-radius: 50%; padding: 0; touch-action: none; }
#port button:active { transform: scale(.92); }
#port pre { position: absolute; left: 10px; bottom: 140px; margin: 0; padding: 8px 12px; border-radius: 10px;
  background: rgba(0,0,0,.6); color: #fff; font: 15px/1.35 ui-monospace, monospace; pointer-events: none; }
#portCurtain { position: fixed; inset: 0; z-index: 11; display: none; pointer-events: none; }`;

/** hud = port/game.json → hud, cfg = icons.json, flags = flags.json → flags */
export function createOverlay(hud, cfg, flags) {
  const { style, colors } = cfg;
  add(document.head, 'style', { textContent: HUD_CSS + CSS + TRIP_CSS });
  const root = add(document.body, 'div', { id: 'port', className: 'hud' });
  const canvas = add(root, 'canvas');
  const icon = createPortIcon(root, { ...hud.pending, bg: style.bg, line: colors.line });   // pred mincami a tlačidlom: tie ostanú navrchu

  const rim = hudRim(style);
  const coins = createCoins(root, cfg);
  addEventListener('resize', coins.place);

  const turn = add(root, 'button', { type: 'button', ariaLabel: 'Otočiť letisko' },
    { ...rim, width: `${hud.turn.size}px`, height: `${hud.turn.size}px`, boxShadow: `0 6px 18px ${style.shadow}` });
  addIcon(turn, cfg, 'turn', Math.round(hud.turn.size * 0.62));
  const trip = createTripButton(root, cfg, flags, hud.trip);   // rozletená cesta: natankovať a letieť ďalej
  const fps = add(root, 'pre', { hidden: true });
  const curtain = add(document.body, 'div', { id: 'portCurtain' });
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    root, canvas, turn, fps, icon, trip,
    get shown() { return root.style.display === 'block'; },
    show() { coins.place(); root.style.display = 'block'; },
    hide() { root.style.display = 'none'; curtain.style.display = 'none'; icon.hide(); trip.hide(); },
    setCoins: coins.set,
    /** Plátno požičané glóbusu: HUD letiska sa skryje. */
    forGlobe(on) { root.classList.toggle('globe', on); },
    /** a = 0 (nie je) .. 1 (zakrýva všetko), farba ako [r, g, b]. */
    curtain(a, [r, g, b]) {
      curtain.style.display = a > 0 ? 'block' : 'none';
      curtain.style.background = `rgb(${r},${g},${b})`;
      curtain.style.opacity = a;
    },
  };
}
