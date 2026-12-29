// Text v HTML vrstve nad 3D (názov krajiny pod vlajkou, číslo nad kôpkou), v herných súradniciach. Nekreslí sa v 3D.
import { add, frame } from './hudParts.js';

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
