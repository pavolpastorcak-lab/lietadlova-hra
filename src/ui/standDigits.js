// Okienka a veľké číslice na poskladanie čísla stojiska (3D pristátie), v štýle počítadla mincí (data/icons.json → style).
// HTML nad 3D, dotyk cez ne prejde na plochu vrstvy (jeden prst, systems/input.js); čo je pod prstom, povie hit() v herných px.
import { add, frame, W } from './hudParts.js';

const CSS = `
#standDigits { position: absolute; inset: 0; pointer-events: none; }
#standDigits > div { position: absolute; left: 0; top: 0; }
#standDigits > .tile { transition: transform var(--fly) cubic-bezier(.3,.7,.35,1); }
#standDigits b { display: flex; width: 100%; height: 100%; box-sizing: border-box; align-items: center; justify-content: center; line-height: 1; border-style: solid; }`;

/** root = HTML vrstva, cfg = landing.json → digits, count = počet okienok, tiles = číslice zľava doprava. */
export function createStandDigits(root, cfg, style, { count, tiles }) {
  if (!document.getElementById('standDigitsCss')) add(document.head, 'style', { id: 'standDigitsCss', textContent: CSS });
  const node = add(root, 'div', { id: 'standDigits' });
  const { box: B, tile: D } = cfg;
  const row = (n, step) => Array.from({ length: n }, (_, i) => W / 2 + (i - (n - 1) / 2) * step);
  const look = (size, extra) => ({ borderRadius: `${style.radius}px`, font: `800 ${Math.round(size * 0.72)}px ${style.font}`, color: style.text, ...extra });
  const make = (name, size, face, text) => {
    const outer = add(node, 'div', { className: name }, { width: `${size}px`, height: `${size}px` });
    add(outer, 'b', { textContent: text }, look(size, face));
    return outer;
  };
  const boxes = row(count, B.size + B.gap).map((x) => ({
    x, y: B.y, el: make('box', B.size, { background: `${style.bg}cc`, border: `${style.edgeWidth * 2}px dashed ${style.text}` }, ''),
  }));
  const cards = row(tiles.length, D.step).map((x, i) => {
    const [dy, turn] = D.offsets[i % D.offsets.length];
    const face = { background: style.bg, borderColor: style.edge, borderWidth: `${style.edgeWidth * 2}px`, boxShadow: `0 8px 18px ${style.shadow}` };
    return { x, y: D.y + dy, turn, size: D.size, digit: tiles[i], used: false, el: make('tile', D.size, face, String(tiles[i])) };
  });

  const put = (q, size) => {
    const f = frame(), k = (q.size || size) / size;
    q.el.style.transform = `translate(${f.x + q.x * f.k - size / 2}px, ${f.y + q.y * f.k - size / 2}px) scale(${f.k * k}) rotate(${q.turn || 0}deg)`;
  };
  const place = () => {
    boxes.forEach((q) => put(q, B.size));
    cards.forEach((q) => put(q, D.size));
  };
  addEventListener('resize', place);
  place();
  node.style.setProperty('--fly', `${cfg.flySec}s`);

  const inside = (p, q, size) => Math.abs(p.x - q.x) <= size / 2 && Math.abs(p.y - q.y) <= size / 2;
  const move = (i, frames, ms) => cards[i].el.firstChild.animate(frames.map((transform) => ({ transform })), ms);
  return {
    /** { tile: i } | { box: i } | null. Vložená číslica je súčasť okienka. */
    hit(p) {
      const tile = cards.findIndex((q) => !q.used && inside(p, q, D.size));
      if (tile >= 0) return { tile };
      const box = boxes.findIndex((q) => inside(p, q, B.size));
      return box >= 0 ? { box } : null;
    },
    fly(i, slot) {
      Object.assign(cards[i], { x: boxes[slot].x, y: boxes[slot].y, turn: 0, size: B.size, used: true });
      put(cards[i], D.size);
    },
    shake(i) { move(i, ['translateX(0)', 'translateX(-14px)', 'translateX(14px)', 'translateX(-9px)', 'translateX(0)'], 400); },
    pulse(i) { if (i >= 0) move(i, ['scale(1)', 'scale(1.18)', 'scale(1)', 'scale(1.18)', 'scale(1)'], 1100); },
    state: () => ({
      boxes: boxes.map((q) => ({ x: q.x, y: q.y, size: B.size })),
      tiles: cards.map((q) => ({ x: q.x, y: q.y, size: q.size, digit: q.digit, used: q.used })),
    }),
    remove() { removeEventListener('resize', place); node.remove(); },
  };
}
