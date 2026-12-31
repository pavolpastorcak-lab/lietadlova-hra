// HTML režimu stavania (S3): kladivko (počas stavania fajka), police s dvoma záložkami, krúžky na voľných miestach,
// veľké tlačidlo s cenou alebo s krabicou a okno „toto treba zbierať“. Len kreslí a hlási ťuky; čo sa stane,
// rozhoduje scenes/port/build.js. Ciele na ťuk majú aspoň 96 px, text žiadny, len čísla.
import { add, addIcon, onTap, rim } from './hudParts.js';

const CSS = `
#port.building > button:not(.hammer), #port.building > .trip, #port.building > .pilot, #port.building > .waiting { display: none !important; }
#port .hammer { z-index: 3; left: 148px; right: auto; bottom: 18px; }
#port .hammer .ready { position: absolute; right: -12px; top: -12px; width: 52px; height: 52px; border-radius: 50%; box-sizing: border-box;
  display: flex; align-items: center; justify-content: center; background: #ffd94a; border: 5px solid #e8590c; animation: buildPin 1s ease-in-out infinite; }
#port .build { position: absolute; inset: 0; z-index: 2; touch-action: none; }
#port .build button { position: relative; right: auto; bottom: auto; flex: none; border-radius: 20px; flex-direction: column; gap: 3px; }
#port .build .tray { position: absolute; left: 276px; right: 12px; bottom: 14px; display: flex; gap: 8px; pointer-events: none; }
#port .build .tray button { pointer-events: auto; height: 120px; }
#port .build .tray button.on { outline: 7px solid #ffc928; outline-offset: -2px; }
#port .build .tab { width: 96px; }
#port .build b { font-weight: 800; line-height: 1; white-space: nowrap; }
#port .build .row { display: flex; align-items: center; justify-content: center; gap: 3px; height: 28px; }
#port .build .bar { position: relative; width: 56px; height: 12px; border-radius: 6px; background: #ddd3bd; overflow: hidden; }
#port .build .bar i { position: absolute; left: 0; top: 0; bottom: 0; background: #ffb300; }
#port .build .count { position: absolute; right: 2px; top: 2px; min-width: 26px; padding: 3px 4px; border-radius: 13px; background: #1f3a66; color: #fff; }
#port .build .mark { position: absolute; left: 3px; top: 3px; }
#port .build .big { position: absolute; left: 276px; right: 12px; bottom: 14px; display: flex; justify-content: center; pointer-events: none; }
#port .build .big button { pointer-events: auto; min-width: 132px; height: 120px; padding: 0 34px; flex-direction: row; gap: 14px; }
#port .build .pin { position: absolute; left: 0; top: 0; width: var(--pin, 96px); height: var(--pin, 96px); translate: -50% -50%; box-sizing: border-box;
  border: 6px dashed #fff; border-radius: 50%; background: rgba(255,196,28,.45); pointer-events: none;
  box-shadow: 0 0 0 3px #b36b00, inset 0 0 0 3px #b36b00; animation: buildPin 1s ease-in-out infinite; }
#port .build .pin::before, #port .build .pin::after { content: ''; position: absolute; left: 50%; top: 50%; width: 36px; height: 10px;
  margin: -5px 0 0 -18px; border-radius: 5px; background: #fff; box-shadow: 0 0 0 2px #b36b00; }
#port .build .pin::after { transform: rotate(90deg); }
@keyframes buildPin { 50% { scale: .86; } }
#port .build .pin.on { z-index: 1; width: calc(var(--pin, 96px) + 24px); height: calc(var(--pin, 96px) + 24px); background: none;
  border: 10px solid #fff; box-shadow: 0 0 0 6px #e8590c, inset 0 0 0 6px #e8590c; animation-duration: .7s; }
#port .build .pin.on::before, #port .build .pin.on::after { display: none; }
#port .build.picked .pin:not(.on) { opacity: .55; }
#port .build .veil { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(20,40,70,.45); pointer-events: none; }
#port .build .panel { box-sizing: border-box; border-style: solid; border-radius: 34px; padding: 18px 26px; display: flex; flex-direction: column;
  align-items: center; gap: 10px; max-width: 94%; }
#port .build .souvenirs { display: flex; align-items: flex-end; justify-content: center; gap: 4px; }`;

const TAB = 96, CARD = { build: 116, decor: 104 }, GAP = 8, LEFT = 276 + 12;
export const TRAY_PX = 144;   // koľko dole zaberá polica (pre pohľad zhora)

let styled = false;

/** icons = data/icons.json, on = { hammer(), tab(id), card(card), more(), price(), up(), box(), field(x, y) } */
export function createBuildTray(root, icons, on) {
  if (!styled) { add(document.head, 'style', { textContent: CSS }); styled = true; }
  const { style } = icons;
  const face = () => ({ ...rim(style), boxShadow: `0 6px 16px ${style.shadow}`, color: style.text });
  const num = (parent, value, px) => add(parent, 'b', { textContent: value }, { font: `800 ${px}px/1 ${style.font}` });

  const hammer = add(root, 'button', { type: 'button', className: 'hammer', ariaLabel: 'Stavanie' },
    { ...face(), width: '112px', height: '112px' });
  let since = 0, armMs = 700;
  onTap(hammer, () => on.hammer(), () => performance.now() - since >= armMs);
  // Odznak s domčekom na kladivku: dá sa niečo postaviť a sú na to mince.
  let ready = false, shown = '';
  const badge = () => {
    hammer.querySelector('.ready')?.remove();
    if (ready && shown === 'hammer') addIcon(add(hammer, 'span', { className: 'ready' }), icons, 'house', 32);
  };
  const face2 = (name) => { shown = name; hammer.replaceChildren(); addIcon(hammer, icons, name, 74); badge(); };
  face2('hammer');

  let layer = null, tray = null, big = null, veil = null, pins = [];

  function open() {
    layer = add(root, 'div', { className: 'build' });
    tray = add(layer, 'div', { className: 'tray' });
    big = add(layer, 'div', { className: 'big' });
    // Ťuk do voľnej plochy (nie na políčko ani tlačidlo): miesto, postavená vec, alebo zrušenie.
    let from = null;
    layer.addEventListener('pointerdown', (e) => { from = e.target === layer && e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null; });
    layer.addEventListener('pointerup', (e) => {
      const f = from;
      from = null;
      if (f && f.id === e.pointerId && Math.hypot(e.clientX - f.x, e.clientY - f.y) <= 20) on.field(e.clientX, e.clientY);
    });
  }

  // Pruh „koľko z ceny už mám“.
  function lack(node, have, price) {
    const row = add(node, 'div', { className: 'row' }, { height: '14px' });
    add(add(row, 'div', { className: 'bar' }), 'i', {}, { width: `${Math.round((100 * have) / price)}%` });
    num(row, have, 14);
  }

  function card(c) {
    const node = add(tray, 'button', { type: 'button', className: c.selected ? 'on' : '' }, { ...face(), width: `${CARD[c.tab]}px` });
    Object.assign(node.dataset, { id: c.id, kind: c.kind });
    node.appendChild(c.picture);
    const row = add(node, 'div', { className: 'row' });
    if (c.kind === 'locked') c.souvenirs.forEach((s) => row.appendChild(s));
    if (c.up) addIcon(row, icons, 'up', 22);
    if (c.kind === 'buy' || c.kind === 'short' || c.up) {
      addIcon(row, icons, 'coin', 24);
      num(row, c.price, 23);
    }
    if (c.kind === 'short' || (c.up && c.have < c.price)) lack(node, c.have, c.price);
    if (c.kind === 'stock') addIcon(row, icons, 'box', 30);
    if (c.kind === 'standing' || c.kind === 'done') addIcon(node, icons, 'check', 30).classList.add('mark');
    if (c.corner) node.appendChild(c.corner);   // odznak, ktorý treba na zamknutý terminál (K2)
    if (c.kind === 'decor') num(add(node, 'span', { className: 'count' }, { textAlign: 'center' }), c.count, 18);
    onTap(node, () => on.card(c));
    return node;
  }

  // Veľké tlačidlo „vylepšiť“ vedľa krabice: šípka hore, minca a cena; bez dosť mincí aj pruh.
  function upgrade(up, armed) {
    const node = add(big, 'button', { type: 'button', ariaLabel: 'Vylepšiť' }, { ...face(), background: '#ffd94a', borderColor: '#b36b00', marginLeft: '22px' });
    node.dataset.big = 'up';
    addIcon(node, icons, 'up', 64);
    const column = add(node, 'div', {}, { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' });
    const row = add(column, 'div', { className: 'row' }, { height: '52px', gap: '10px' });
    addIcon(row, icons, 'coin', 48);
    num(row, up.price, 46);
    if (up.have < up.price) lack(column, up.have, up.price);
    addIcon(node, icons, 'hammer', 60);
    onTap(node, () => on.up(), armed);
  }

  /** v = { tab, cards, page, big: null | { kind: 'price', price } | { kind: 'box', up }, panel: null | { picture, souvenirs } } */
  function render(v) {
    if (!layer) return;
    tray.replaceChildren();
    big.replaceChildren();
    veil?.remove();
    veil = null;
    tray.style.display = v.big ? 'none' : 'flex';
    if (!v.big) {
      for (const [id, icon] of [['build', 'house'], ['decor', 'flower']]) {
        const tab = add(tray, 'button', { type: 'button', className: `tab${v.tab === id ? ' on' : ''}`, ariaLabel: id }, face());
        tab.dataset.tab = id;
        addIcon(tab, icons, icon, 64);
        onTap(tab, () => on.tab(id));
      }
      const room = innerWidth - LEFT - 2 * (TAB + GAP), w = CARD[v.tab] + GAP;
      let n = Math.max(1, Math.floor((room + GAP) / w));
      const paged = v.cards.length > n;
      if (paged) n = Math.max(1, Math.floor((room - TAB) / w));
      const pages = Math.ceil(v.cards.length / n) || 1;
      v.cards.slice((v.page % pages) * n, (v.page % pages) * n + n).forEach(card);
      if (paged) {
        const more = add(tray, 'button', { type: 'button', className: 'tab', ariaLabel: 'Ďalšie' }, face());
        more.dataset.more = '1';
        addIcon(more, icons, 'chevron', 40);
        onTap(more, () => on.more());
      }
    } else {
      const price = v.big.kind === 'price';
      const node = add(big, 'button', { type: 'button', ariaLabel: price ? 'Kúpiť' : 'Do zásoby' }, price
        ? { ...face(), background: '#ffd94a', borderColor: '#b36b00' } : face());
      node.dataset.big = v.big.kind;
      if (price) {
        addIcon(node, icons, 'coin', 54);
        num(node, v.big.price, 46);
        addIcon(node, icons, 'hammer', 64);   // nie fajka: tá vľavo znamená „hotovo, zavri“
      } else addIcon(node, icons, 'box', 76);
      const shown = performance.now();   // dvojitý ťuk na miesto ani na vec nesmie hneď stlačiť toto
      const armed = () => performance.now() - shown >= armMs;
      onTap(node, () => (price ? on.price() : on.box()), armed);
      if (v.big.up) upgrade(v.big.up, armed);
    }
    if (v.panel) {
      veil = add(layer, 'div', { className: 'veil' });
      const panel = add(veil, 'div', { className: 'panel' }, face());
      panel.appendChild(v.panel.picture);
      const row = add(panel, 'div', { className: 'souvenirs' });
      v.panel.souvenirs.forEach((s) => row.appendChild(s));
    }
  }

  return {
    hammer,
    set armMs(ms) { armMs = ms; },
    mark(on) { ready = !!on; badge(); },
    get isOpen() { return !!layer; },
    open() {
      root.classList.add('building');
      since = performance.now();
      face2('check');
      open();
    },
    close() {
      root.classList.remove('building');
      since = performance.now();
      face2('hammer');
      layer?.remove();
      layer = tray = big = veil = null;
      pins = [];
    },
    render,
    /** Krúžky miest: [{ id, at: [x, y], on }] v CSS px; on = vybrané, size = priemer, dim = ostatné stlmiť. */
    pins(list, size = 96, dim = false) {
      if (!layer) return;
      layer.style.setProperty('--pin', `${size}px`);
      layer.classList.toggle('picked', dim);
      while (pins.length > list.length) pins.pop().remove();
      while (pins.length < list.length) pins.push(add(layer, 'div', { className: 'pin' }));
      if (veil) layer.appendChild(veil);   // okno ostáva nad krúžkami
      list.forEach((p, i) => {
        pins[i].dataset.id = p.id;
        pins[i].classList.toggle('on', !!p.on);
        Object.assign(pins[i].style, { left: `${p.at[0]}px`, top: `${p.at[1]}px` });   // nie transform: ten by scale v animácii posunul
      });
    },
    shakeUp() {
      big?.querySelector('[data-big="up"]')?.animate([0, -9, 9, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), 420);
    },
    /** Zatrasie kartou veci (na ňu chýbajú mince). */
    shake(id) {
      tray?.querySelector(`button[data-id="${id}"]`)?.animate(
        [0, -9, 9, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), 420);
    },
    remove() { this.close(); hammer.remove(); },
  };
}
