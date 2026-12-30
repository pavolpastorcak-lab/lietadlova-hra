// Text v HTML vrstve nad 3D (názov krajiny pod vlajkou, číslo nad kôpkou), v herných súradniciach. Nekreslí sa v 3D.
import { add, addIcon, frame } from './hudParts.js';

/** Bonus za stavby pri kôpke: domček a „+N“. Vráti { node, place(x, y), remove() } ako hudText. */
export function bonusChip(parent, icons, n) {
  const node = add(parent, 'div', { className: 'bonus' }, {
    position: 'absolute', display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 16px 4px 10px', pointerEvents: 'none',
    background: '#fff9ee', border: '4px solid #e8d9b5', borderRadius: '40px', font: '800 40px Arial, sans-serif', color: '#2c3e50',
    whiteSpace: 'nowrap', lineHeight: '1', transformOrigin: '50% 0',
  });
  addIcon(node, icons, 'house', 46);
  add(node, 'b', { textContent: `+${n}` });
  return {
    node,
    /** x = stred, y = vrch (herné px). */
    place(x, y) {
      const f = frame();
      Object.assign(node.style, { left: `${f.x + x * f.k}px`, top: `${f.y + y * f.k}px`, transform: `translate(-50%, 0) scale(${f.k})` });
    },
    remove() { node.remove(); },
  };
}

/** style = { size, color, stroke, strokeW, fadeMs?, maxW? } v herných px. Vráti { node, place(x, y), remove() }. */
export function hudText(parent, text, style) {
  const node = add(parent, 'div', { textContent: text }, {
    position: 'absolute', pointerEvents: 'none', whiteSpace: 'nowrap', lineHeight: '1', paintOrder: 'stroke fill', color: style.color,
  });
  if (style.fadeMs) node.animate([{ opacity: 0 }, { opacity: 1 }], style.fadeMs);
  return {
    node,
    /** x = stred, y = vrch textu (herné px). Pridlhý text sa zmenší na maxW. */
    place(x, y) {
      const f = frame();
      const size = (k) => Object.assign(node.style, { font: `800 ${style.size * k}px Arial, sans-serif`, webkitTextStroke: `${style.strokeW * k}px ${style.stroke}` });
      size(f.k);
      const max = (style.maxW || Infinity) * f.k, width = node.offsetWidth;
      if (width > max) size((f.k * max) / width);
      Object.assign(node.style, { left: `${f.x + x * f.k}px`, top: `${f.y + y * f.k}px`, transform: 'translate(-50%, 0)' });
    },
    remove() { node.remove(); },
  };
}
