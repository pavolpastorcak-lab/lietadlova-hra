// Spoločné HTML prvky nad 3D (letisko aj glóbus): prvok, ikona z data/icons.json a počítadlo mincí.
import { renderIcon, iconBox } from './iconPaint.js';

export const W = 1280, H = 800;   // herné súradnice Phaseru (Scale.FIT): HUD sedí na tom istom mieste ako v nich

export const HUD_CSS = `
.hud .icon { position: relative; display: block; flex: none; pointer-events: none; }
.hud .icon canvas { position: absolute; }
.hud .coins { position: absolute; box-sizing: border-box; border-style: solid; transform-origin: 0 0; pointer-events: none; }
.hud .coins .icon { position: absolute; }
.hud .coins b { position: absolute; top: 50%; transform: translateY(-50%); line-height: 1; white-space: nowrap; }`;

/** Mierka a ľavý horný roh hracej plochy v okne. */
export function frame() {
  const k = Math.min(innerWidth / W, innerHeight / H);
  return { k, x: (innerWidth - W * k) / 2, y: (innerHeight - H * k) / 2 };
}

export function add(parent, tag, props = {}, style = {}) {
  const node = Object.assign(document.createElement(tag), props);
  Object.assign(node.style, style);
  parent.appendChild(node);
  return node;
}

/** Ikona z dát ako HTML prvok: plocha ikony široká `width` px, tieň presahuje okolo. */
export function addIcon(parent, cfg, name, width, style = {}) {
  const box = iconBox(cfg.icons[name]), k = width / box.w;
  const node = add(parent, 'i', { className: 'icon' }, { width: `${width}px`, height: `${box.h * k}px`, ...style });
  const picture = renderIcon(cfg, name, Math.round(width * Math.max(2, devicePixelRatio || 1)));
  Object.assign(picture.style, { width: `${(box.w + 2 * box.pad) * k}px`, height: `${(box.h + 2 * box.pad) * k}px`,
    left: `${-box.pad * k}px`, top: `${-box.pad * k}px` });
  node.appendChild(picture);
  return node;
}

const SLOP = 12;   // posun do 12 herných px je ešte ťuk (ako systems/input.js)

/** Ťuk = prst sa zdvihol na tom istom prvku bez posunu. ok() = či sa dotyk, ktorý sa práve začal, ráta. */
export function onTap(node, fn, ok = () => true) {
  let from = null;
  node.addEventListener('pointerdown', (e) => { from = ok() ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null; });
  node.addEventListener('pointercancel', () => { from = null; });
  node.addEventListener('pointerup', (e) => {
    const f = from;
    from = null;
    if (f && f.id === e.pointerId && Math.hypot(e.clientX - f.x, e.clientY - f.y) <= SLOP * frame().k) fn();
  });
}

export const rim = (style) => ({ background: style.bg, borderColor: style.edge, borderWidth: `${style.edgeWidth}px` });

/** Počítadlo mincí na mieste podľa icons.counter. place() ho prispôsobí oknu. */
export function createCoins(parent, cfg) {
  const { style, counter: c } = cfg;
  const node = add(parent, 'div', { className: 'coins' }, { ...rim(style), width: `${c.w}px`, height: `${c.h}px`,
    borderRadius: `${Math.min(style.radius, c.h / 2)}px`, boxShadow: `0 4px 12px ${style.shadow}` });
  // Deti sú vnútri obrysu, preto sa odpočítava jeho hrúbka.
  const icon = addIcon(node, cfg, 'coin', c.coinR * 2, { left: `${c.coinX - c.coinR - style.edgeWidth}px`, top: `${c.h / 2 - c.coinR - style.edgeWidth}px` });
  const num = add(node, 'b', {}, { right: `${c.pad - style.edgeWidth}px`, color: style.text, font: `800 ${c.fontSize}px/1 ${style.font}` });
  const place = () => {
    const f = frame();
    Object.assign(node.style, { left: `${f.x + c.x * f.k}px`, top: `${f.y + c.y * f.k}px`, transform: `scale(${f.k})` });
  };
  place();
  return { node, icon, num, place, set: (n) => { num.textContent = n; } };
}
