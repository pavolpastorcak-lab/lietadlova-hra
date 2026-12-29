// Obsah troch panelov vylepšení v hangári: sedadlá, nádrž s vlajkami miest, motor so šípkami, cena s mincou.
// Údaje dostane hotové (scenes/hangar/actions.js), nič tu nepočíta. Ikony z data/icons.json, vlajky z flags.json.
import { add, addIcon } from '../hudParts.js';
import { paintFlag, flagWidth, UNIT_H } from '../flagPaint.js';

export const PANEL_CSS = `
#hangar .panel { display: flex; align-items: center; justify-content: space-between; padding: 0 14px; gap: 8px; }
#hangar .panel .left { display: flex; align-items: center; gap: 8px; min-width: 0; }
#hangar .panel .right { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
#hangar .panel.full { justify-content: center; }
#hangar .seats { display: grid; row-gap: 4px; justify-content: center; }
#hangar .seats .icon.off { filter: grayscale(1); opacity: .4; }
#hangar .plus { font-size: 34px; }
#hangar .chevrons { display: flex; gap: 0; }
#hangar .price { display: flex; align-items: center; gap: 6px; font-size: 32px; }
#hangar .flags { display: flex; gap: 6px; }
#hangar .flag { display: block; height: 30px; border: 1px solid rgba(45,55,75,.55); }
#hangar .panel.range { justify-content: center; gap: 16px; }
#hangar .panel.range .right { align-items: center; gap: 10px; }`;

// Sedadlá čo najväčšie pre dieťa: dva rady, koľko dovolí výška panela a miesto vedľa ceny.
// seats.art = aká časť štvorca ikony je naozaj sedadlo (po bokoch je prázdno, stĺpce sa preto môžu prekryť).

/** Cena s mincou (panel, karta aj tlačidlo kúpy). */
export function priceTag(parent, icons, value, coin = 30) {
  const node = add(parent, 'div', { className: 'price' });
  addIcon(node, icons, 'coin', coin);
  add(node, 'b', { textContent: String(value) });
  return node;
}

function flag(parent, def) {
  const h = 52, w = Math.round((flagWidth(def) / UNIT_H) * h);
  const canvas = add(parent, 'canvas', { className: 'flag', width: w, height: h });
  paintFlag(canvas.getContext('2d'), def, 0, 0, w, h);
}

const CONTENT = {
  capacity(node, m, { icons, seats: { art } }, right) {
    const css = getComputedStyle(node), pad = parseFloat(css.paddingLeft) + parseFloat(css.paddingRight);
    const room = node.clientWidth - pad - (right ? right.offsetWidth + parseFloat(css.columnGap) : 0);
    const cols = Math.ceil(m.total / 2);
    const size = Math.floor(Math.min((node.clientHeight - 4) / 2, room / (cols * art)));
    const pitch = Math.floor(Math.min(room / cols, size));
    const seats = add(node, 'div', { className: 'seats' }, { gridTemplateColumns: `repeat(${cols}, ${pitch}px)` });
    for (let i = 0; i < m.total; i++) {
      const seat = addIcon(seats, icons, 'seat', size, { marginLeft: `${(pitch - size) / 2}px` });
      seat.classList.toggle('off', i >= m.owned);
      seat.classList.toggle('new', i >= m.from && i < m.owned);
    }
    node.classList.toggle('full', m.price === null);
  },
  range(node, m, { icons, flags }) {
    const left = add(node, 'div', { className: 'left' });
    addIcon(left, icons, 'tank', 60).classList.add('symbol');
  },
  engine(node, m, { icons }) {
    const left = add(node, 'div', { className: 'left' });
    addIcon(left, icons, 'engine', 62).classList.add('symbol');
    const chevrons = add(left, 'div', { className: 'chevrons' });
    for (let i = 0; i < m.level; i++) addIcon(chevrons, icons, 'chevron', 24);
  },
};

/** Prekreslí panel `kind` podľa modelu m (null = panel nie je). art = { icons, flags }. */
export function paintPanel(node, kind, m, art) {
  node.replaceChildren();
  node.classList.remove('full');
  node.style.display = m ? '' : 'none';
  if (!m) return;
  node.classList.toggle('range', kind === 'range');
  node.classList.toggle('poor', !!m.poor);
  let right = null;
  if (m.price !== null) {
    right = add(node, 'div', { className: 'right' });
    if (kind === 'range' && m.flags.length) {   // vlajky nových miest nad cenou
      const row = add(right, 'div', { className: 'flags' });
      m.flags.forEach((key) => { if (art.flags[key]) flag(row, art.flags[key]); });
    }
    if (m.add) add(right, 'b', { className: 'plus', textContent: `+${m.add}` });
    priceTag(right, art.icons, m.price);
  }
  CONTENT[kind](node, m, art, right);
  if (right) node.appendChild(right);   // cena je vpravo; postavená skôr, aby sa vedelo, koľko miesta ostáva
}
