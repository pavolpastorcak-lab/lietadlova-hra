// Ovládanie priblíženia nakreslené kódom (SVG nad 3D, vo vrstve haly): dve veľké šípky vľavo a vpravo dole a tlačidlo klapky
// alebo kolies (bliká postupne výraznejšie, potom naň ťuká ruka). Šípky majú vlastné udalosti dotyku, lebo systems/input.js berie len jeden prst a ťuk hlási až po zdvihnutí;
// ktorá platí, rozhoduje createStick (three/landing/guide.js). Bez textu.
import { add, frame } from './hudParts.js';

const CSS = `
#steer { position: absolute; inset: 0; pointer-events: none; transition: opacity .35s; }
#steer > div { position: absolute; pointer-events: auto; touch-action: none; }
#steer svg { display: block; width: 100%; height: 100%; overflow: visible; pointer-events: none; filter: drop-shadow(0 6px 8px rgba(0,0,0,.35)); }
#steer .face, #steer .arrow { transition: transform .08s; transform-origin: 50px 50px; }
#steer .on .face, #steer .on .arrow { transform: scale(.93); }
#steer .hint { animation: steer-hint .8s ease-in-out infinite; }
#steer .part { animation: steer-part var(--sec) ease-in-out infinite; }
#steer .part.u1, #steer .part.u2 { animation: steer-urge var(--sec) ease-in-out infinite; }
#steer .part .hand { position: absolute; left: 4%; top: 52%; width: 66%; height: 66%; display: none; animation: steer-hand var(--hand) ease-in-out infinite; }
#steer .part.u1 .hand, #steer .part.u2 .hand { display: block; }
@keyframes steer-hint { 50% { transform: scale(1.13); } }
@keyframes steer-part { 50% { transform: scale(1.09); } }
@keyframes steer-urge { 50% { transform: scale(1.17); } }
@keyframes steer-hand { 50% { transform: translate(14%, -16%) scale(.9); } }`;

const box = (c, inner) => `<svg viewBox="0 0 100 100"><rect class="face" x="4" y="4" width="92" height="92" rx="27" fill="${c.base}" stroke="${c.edge}" stroke-width="5"/>${inner}</svg>`;

function arrow(c, side) {
  const x = (v) => 50 + side * v;
  return box(c, `<path class="arrow" d="M${x(29)} 50L${x(-2)} 22V39H${x(-27)}V61H${x(-2)}V78Z" fill="${c.arrow}" stroke="${c.arrow}" stroke-width="7" stroke-linejoin="round"/>`);
}

// Lietadlo zozadu (tak ho syn vidí) so sklopenými klapkami; kolesá na vzpere. Zelené šípky = von a dole.
const down = (c, x, y) => `<path d="M${x} ${y}v17M${x - 8} ${y + 10}l8 9l8 -9" fill="none" stroke="${c.hint}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
const PARTS = {
  flaps: (c) => box(c, `<path d="M50 14V32" stroke="${c.metal}" stroke-width="6" stroke-linecap="round"/><path d="M12 36L50 42L88 36" fill="none" stroke="${c.edge}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    ${[[17, 41], [83, 59]].map(([a, b]) => `<path d="M${a} 44L${b} 48V60L${a} 56Z" fill="${c.accent}" stroke="${c.accent}" stroke-width="3" stroke-linejoin="round"/>`).join('')}<circle cx="50" cy="43" r="13" fill="${c.edge}"/><circle cx="50" cy="43" r="5" fill="${c.metal}"/>${down(c, 28, 67)}${down(c, 72, 67)}`),
  gear: (c) => box(c, `<path d="M20 20H80" stroke="${c.edge}" stroke-width="9" stroke-linecap="round"/><path d="M50 22V60" stroke="${c.metal}" stroke-width="8"/><path d="M50 42L68 24" stroke="${c.metal}" stroke-width="5"/>
    ${[34, 66].map((x) => `<circle cx="${x}" cy="66" r="14" fill="${c.tire}" stroke="${c.edge}" stroke-width="3"/><circle cx="${x}" cy="66" r="5" fill="${c.accent}"/>`).join('')}<path d="M34 66H66" stroke="${c.metal}" stroke-width="5"/>${down(c, 84, 40)}`),
};

// Ukazovák mieri šikmo hore doprava na tlačidlo; špička prsta je pri strede.
const hand = (c) => `<svg class="hand" viewBox="0 0 100 100"><g transform="rotate(38 50 50)" fill="${c.hand}" stroke="${c.base}" stroke-width="5" stroke-linejoin="round">
  <path d="M40 14a9 9 0 0 1 18 0v34l18 5q10 4 8 15l-5 22q-2 8 -11 8H47q-7 0 -11-6L21 69q-5-9 3-12q6-2 12 5l4 4Z"/></g></svg>`;

/** root = vrstva haly, cfg = landing.json → buttons, stick = createStick, onPart() = ťuk na klapky alebo kolesá, onTouch() = akýkoľvek dotyk. */
export function createSteer(root, cfg, stick, { onPart, onTouch, blinkSec, handSec }) {
  if (!document.getElementById('steerCss')) add(document.head, 'style', { id: 'steerCss', textContent: CSS });
  const node = add(root, 'div', { id: 'steer' }), sides = {};
  let locked = false, part = null, shown = null, lit = 0, hinted = 0, urged = 0;
  const color = (n, on) => n.querySelector('.face').setAttribute('fill', on ? cfg.active : cfg.base);

  for (const side of [-1, 1]) {
    const n = sides[side] = add(node, 'div', { className: side < 0 ? 'left' : 'right', innerHTML: arrow(cfg, side) });
    n.addEventListener('pointerdown', (e) => {
      if (locked) return;
      e.preventDefault();
      try { n.setPointerCapture(e.pointerId); } catch { /* prst už neexistuje */ }
      stick.down(e.pointerId, side);
      onTouch();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) n.addEventListener(type, (e) => stick.up(e.pointerId));
  }
  const extra = add(node, 'div', { className: 'part' }, { display: 'none' });
  extra.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!locked && part) { onTouch(); onPart(); } });
  // Sila blikania 0..2; pri 2 aj zelená žiara.
  const urge = (n) => {
    if (n === urged) return;
    urged = n;
    extra.className = n ? `part u${n}` : 'part';
    extra.style.setProperty('--sec', `${blinkSec[n]}s`);
    extra.style.setProperty('--hand', `${handSec}s`);
    const face = extra.querySelector('svg');
    if (face) face.style.filter = n > 1 ? `drop-shadow(0 0 12px ${cfg.hint}) drop-shadow(0 0 30px ${cfg.hint})` : '';
  };

  const place = () => {
    const f = frame(), put = (n, at, size) => Object.assign(n.style, { left: `${f.x + (at.x - size / 2) * f.k}px`, top: `${f.y + (at.y - size / 2) * f.k}px`, width: `${size * f.k}px`, height: `${size * f.k}px` });
    put(sides[-1], cfg.left, cfg.size);
    put(sides[1], cfg.right, cfg.size);
    put(extra, cfg.part, cfg.part.size);
  };
  const release = () => stick.clear();   // iná aplikácia alebo skrytá hra: šípka neostane stlačená
  addEventListener('resize', place);
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);
  place();

  return {
    /** s = šípka, ktorá platí, hint = nápoveda k osi (−1, 1 alebo 0), name = 'flaps' | 'gear' | null, level = 0..2. */
    show(s, hint, name, level = 0) {
      if (s !== lit) for (const side of [-1, 1]) { sides[side].classList.toggle('on', side === s); color(sides[side], side === s); }
      lit = s;
      if (hint !== hinted) for (const side of [-1, 1]) {
        sides[side].classList.toggle('hint', side === hint);
        sides[side].querySelector('.face').setAttribute('stroke', side === hint ? cfg.hint : cfg.edge);
        sides[side].querySelector('.face').setAttribute('stroke-width', side === hint ? 9 : 5);
      }
      hinted = hint;
      if (name !== part) {
        part = name;
        if (name && name !== shown) { extra.innerHTML = PARTS[shown = name](cfg) + hand(cfg); urged = -1; }
        extra.style.display = name ? 'block' : 'none';
      }
      if (name) urge(level);
    },
    get part() { return part; },
    lock(on) { locked = on; stick.clear(); node.style.opacity = on ? '0' : '1'; for (const n of node.children) n.style.pointerEvents = on ? 'none' : 'auto'; },
    remove() {
      removeEventListener('resize', place);
      removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
      node.remove();
    },
  };
}
