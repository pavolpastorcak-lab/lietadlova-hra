// HTML nad stanicou kontroly (D4): zelené tlačidlo, lampa, bublina s hľadanou vecou a krúžky pomoci. Dotyk
// neberú (pointer-events: none): ťuk vyhodnotí stanica v herných súradniciach, rovnako ako veci na obrazovke.
import { add, addIcon, frame } from '../hudParts.js';
import { drawItem } from './xrayScreen.js';

const CSS = `
#hall .xray { position: absolute; inset: 0; pointer-events: none; }
#hall .xray > div { position: absolute; display: none; box-sizing: border-box; }
#hall .xray > .go.pulse > .icon, #hall .xray > .lamp > .icon { animation: xpulse 1.1s ease-in-out infinite; }
#hall .xray > .bubble { background: #fff; border: solid #2fa7a0; align-items: center; justify-content: center; }
#hall .xray > .bubble::after { content: ''; position: absolute; left: 36%; top: 100%; border: solid transparent; border-width: var(--tail) calc(var(--tail) * 0.7) 0; border-top-color: #2fa7a0; }
#hall .xray > .ring { border: solid #ff8a00; border-radius: 50%; box-shadow: 0 0 0 3px #fff, inset 0 0 0 3px #fff; animation: xpulse 0.9s ease-in-out infinite; }
@keyframes xpulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.09); } }`;
let styled = false;

/** root = vrstva haly, icons = data/icons.json, L = xray.json → layout, max = najviac krúžkov. */
export function createXrayHud(root, icons, L, max) {
  if (!styled) { add(document.head, 'style', { textContent: CSS }); styled = true; }
  const box = add(root, 'div', { className: 'xray' });
  const go = add(box, 'div', { className: 'go' }), lamp = add(box, 'div', { className: 'lamp' });
  const bubble = add(box, 'div', { className: 'bubble' });
  const rings = Array.from({ length: max }, () => add(box, 'div', { className: 'ring' }));
  const state = { go: false, pulse: false, lamp: false, shape: null, rings: [] };

  const at = (node, f, x, y, w, h) => Object.assign(node.style, {
    left: `${f.x + x * f.k}px`, top: `${f.y + y * f.k}px`, width: `${w * f.k}px`, height: `${h * f.k}px`,
  });
  const circle = (node, f, c, on) => {
    at(node, f, c.x - c.r, c.y - c.r, 2 * c.r, 2 * c.r);
    node.style.display = on ? 'block' : 'none';
  };
  const placeRings = (f) => rings.forEach((node, i) => {
    const r = state.rings[i];
    node.style.display = r ? 'block' : 'none';
    if (!r) return;
    at(node, f, r.x - r.r, r.y - r.r, 2 * r.r, 2 * r.r);
    node.style.borderWidth = `${9 * f.k}px`;
  });
  const picture = (f) => {
    bubble.replaceChildren();
    bubble.style.display = state.shape ? 'flex' : 'none';
    if (!state.shape) return;
    const B = L.bubble, { x0, x1, y0, y1 } = state.shape.box, dpr = Math.min(2, devicePixelRatio || 1);
    const scale = Math.min((B.w - 34) / (x1 - x0), (B.h - 34) / (y1 - y0)) * f.k;
    const c = add(bubble, 'canvas', {}, { width: `${(x1 - x0 + 8) * scale}px`, height: `${(y1 - y0 + 8) * scale}px` });
    c.width = Math.ceil((x1 - x0 + 8) * scale * dpr);
    c.height = Math.ceil((y1 - y0 + 8) * scale * dpr);
    const ctx = c.getContext('2d');
    ctx.scale(scale * dpr, scale * dpr);
    ctx.translate(4 - x0, 4 - y0);
    drawItem(ctx, state.shape, 'solid');
  };

  const place = () => {
    const f = frame();
    circle(go, f, L.go, state.go);
    circle(lamp, f, L.lamp, state.lamp);
    for (const [node, c, name] of [[go, L.go, 'xrayGo'], [lamp, L.lamp, 'xrayLamp']]) {
      node.replaceChildren();
      addIcon(node, icons, name, 2 * c.r * f.k);
    }
    at(bubble, f, L.bubble.x, L.bubble.y, L.bubble.w, L.bubble.h);
    Object.assign(bubble.style, { borderWidth: `${6 * f.k}px`, borderRadius: `${44 * f.k}px` });
    bubble.style.setProperty('--tail', `${30 * f.k}px`);
    picture(f);
    placeRings(f);
  };
  addEventListener('resize', place);
  place();

  const wobble = (node, ms) => node.animate(
    [{ translate: '0' }, { translate: '-14px' }, { translate: '12px' }, { translate: '-8px' }, { translate: '0' }], 4 * ms);

  return {
    go(on, pulse = false) {
      state.go = on;
      go.style.display = on ? 'block' : 'none';
      go.classList.toggle('pulse', on && pulse);
    },
    lamp(on) { state.lamp = on; lamp.style.display = on ? 'block' : 'none'; },
    bubble(shape) { state.shape = shape; picture(frame()); },
    /** list = [{ x, y, r }] v herných px. */
    rings(list) { state.rings = list; placeRings(frame()); },
    press(name) { ({ go, lamp })[name].firstChild?.animate([{ scale: '1' }, { scale: '0.86' }, { scale: '1' }], 180); },
    shakeGo(ms) { wobble(go, ms); },
    state: () => ({ go: state.go, pulse: go.classList.contains('pulse'), lamp: state.lamp, bubble: state.shape?.id || null, rings: state.rings.length }),
    destroy() { removeEventListener('resize', place); box.remove(); },
  };
}
