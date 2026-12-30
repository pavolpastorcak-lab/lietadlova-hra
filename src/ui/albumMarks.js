// Značky bez textu nad albumom a predstavením: 1–3 hviezdičky (stupeň), bodky k ďalšiemu stupňu a iskry zlata.
import { add } from './hudParts.js';

const STAR = 'M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6 5.6 21.1 7 14 1.7 9l7.2-.9z';
const CSS = `
.amarks { position: absolute; display: flex; align-items: center; justify-content: center; pointer-events: none; transform: translate(-50%, -50%); white-space: nowrap; }
.amarks svg { display: block; overflow: visible; }
.amarks i { display: inline-block; border-radius: 50%; border: 3px solid #7a4b00; box-sizing: border-box; }
.aspark { position: absolute; pointer-events: none; transform: translate(-50%, -50%); animation: aspark 1.4s ease-in-out infinite; }
@keyframes aspark { 0%, 100% { opacity: 0; scale: .3; } 50% { opacity: 1; scale: 1; } }`;

let styled = false;
function style() {
  if (styled) return;
  styled = true;
  add(document.head, 'style', { textContent: CSS });
}

const star = (size, fill, line) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${STAR}" fill="${fill}" stroke="${line}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;

/** n hviezdičiek so stredom v CSS bode (x, y). */
export function stars(parent, n, x, y, size) {
  style();
  const node = add(parent, 'div', { className: 'amarks', innerHTML: star(size, '#ffd23c', '#8a5600').repeat(n) },
    { left: `${x}px`, top: `${y}px` });
  return node;
}

/** Bodky: have plných z need. */
export function dots(parent, have, need, x, y, size) {
  style();
  const node = add(parent, 'div', { className: 'amarks' }, { left: `${x}px`, top: `${y}px`, gap: `${size * 0.5}px` });
  for (let i = 0; i < need; i++) add(node, 'i', {}, { width: `${size}px`, height: `${size}px`, background: i < have ? '#ffd23c' : '#fffaf0' });
  return node;
}

/** Iskry okolo zlatej figúrky v obdĺžniku { x, y, w, h } (CSS px). Vráti zoznam prvkov. */
export function sparkles(parent, box, size) {
  style();
  return [[0.2, 0.2], [0.82, 0.34], [0.28, 0.7], [0.74, 0.08]].map(([u, v], i) => add(parent, 'div',
    { className: 'aspark', innerHTML: star(size, '#ffffff', '#ffc41c') },
    { left: `${box.x + box.w * u}px`, top: `${box.y + box.h * v}px`, animationDelay: `${i * 0.35}s` }));
}
