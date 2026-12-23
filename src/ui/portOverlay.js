// Plátno 3D letiska a to málo, čo je nad ním: mince, tlačidlo otočenia, meranie (?fps=1) a opona prechodu.
// Kreslí sa kódom: štýl, ikony a počítadlo z data/icons.json (rovnaké ako v ostatných scénach),
// veľkosť tlačidla a bublina nad terminálom z data/port/game.json → hud.
import { createPortIcon } from './portIcon.js';
import { renderIcon, iconBox } from './iconPaint.js';

const W = 1280, H = 800;   // herné súradnice Phaseru (Scale.FIT): počítadlo sedí na tom istom mieste ako v nich

const CSS = `
#port { position: fixed; inset: 0; z-index: 10; display: none; touch-action: none; }
#port > canvas { display: block; width: 100%; height: 100%; touch-action: none; }
#port .icon { position: relative; display: block; flex: none; pointer-events: none; }
#port .icon canvas { position: absolute; }
#port .coins { position: absolute; box-sizing: border-box; border-style: solid; transform-origin: 0 0; pointer-events: none; }
#port .coins .icon { position: absolute; }
#port .coins b { position: absolute; top: 50%; transform: translateY(-50%); line-height: 1; white-space: nowrap; }
#port button { position: absolute; right: 18px; bottom: 18px; display: flex; align-items: center; justify-content: center;
  box-sizing: border-box; border-style: solid; border-radius: 50%; padding: 0; touch-action: none; }
#port button:active { transform: scale(.92); }
#port pre { position: absolute; left: 10px; bottom: 10px; margin: 0; padding: 8px 12px; border-radius: 10px;
  background: rgba(0,0,0,.6); color: #fff; font: 15px/1.35 ui-monospace, monospace; pointer-events: none; }
#portCurtain { position: fixed; inset: 0; z-index: 11; display: none; pointer-events: none; }`;

function add(parent, tag, props = {}, style = {}) {
  const node = Object.assign(document.createElement(tag), props);
  Object.assign(node.style, style);
  parent.appendChild(node);
  return node;
}

// Ikona z dát ako HTML prvok: plocha ikony široká `width` px, tieň presahuje okolo.
function addIcon(parent, cfg, name, width, style = {}) {
  const box = iconBox(cfg.icons[name]), k = width / box.w;
  const node = add(parent, 'i', { className: 'icon' }, { width: `${width}px`, height: `${box.h * k}px`, ...style });
  const picture = renderIcon(cfg, name, Math.round(width * Math.max(2, devicePixelRatio || 1)));
  Object.assign(picture.style, { width: `${(box.w + 2 * box.pad) * k}px`, height: `${(box.h + 2 * box.pad) * k}px`,
    left: `${-box.pad * k}px`, top: `${-box.pad * k}px` });
  node.appendChild(picture);
  return node;
}

export function createOverlay(hud, cfg) {
  const { style, colors, counter: c } = cfg;
  add(document.head, 'style', { textContent: CSS });
  const root = add(document.body, 'div', { id: 'port' });
  const canvas = add(root, 'canvas');
  const icon = createPortIcon(root, { ...hud.pending, bg: style.bg, line: colors.line });   // pred mincami a tlačidlom: tie ostanú navrchu

  const rim = { background: style.bg, borderColor: style.edge, borderWidth: `${style.edgeWidth}px` };
  const coins = add(root, 'div', { className: 'coins' }, { ...rim, width: `${c.w}px`, height: `${c.h}px`,
    borderRadius: `${Math.min(style.radius, c.h / 2)}px`, boxShadow: `0 4px 12px ${style.shadow}` });
  // Deti sú vnútri obrysu, preto sa odpočítava jeho hrúbka.
  addIcon(coins, cfg, 'coin', c.coinR * 2, { left: `${c.coinX - c.coinR - style.edgeWidth}px`, top: `${c.h / 2 - c.coinR - style.edgeWidth}px` });
  const num = add(coins, 'b', {}, { right: `${c.pad - style.edgeWidth}px`, color: style.text, font: `800 ${c.fontSize}px/1 ${style.font}` });
  const fit = () => {
    const k = Math.min(innerWidth / W, innerHeight / H);
    Object.assign(coins.style, { left: `${(innerWidth - W * k) / 2 + c.x * k}px`, top: `${(innerHeight - H * k) / 2 + c.y * k}px`, transform: `scale(${k})` });
  };
  addEventListener('resize', fit);
  fit();

  const turn = add(root, 'button', { type: 'button', ariaLabel: 'Otočiť letisko' },
    { ...rim, width: `${hud.turn.size}px`, height: `${hud.turn.size}px`, boxShadow: `0 6px 18px ${style.shadow}` });
  addIcon(turn, cfg, 'turn', Math.round(hud.turn.size * 0.62));
  const fps = add(root, 'pre', { hidden: true });
  const curtain = add(document.body, 'div', { id: 'portCurtain' });
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    root, canvas, turn, fps, icon,
    get shown() { return root.style.display === 'block'; },
    show() { fit(); root.style.display = 'block'; },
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
