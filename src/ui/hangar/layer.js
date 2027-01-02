// HTML vrstva nad hangárom: dotyková plocha na otáčanie, domov, mince, karty lietadiel, panely, tlačidlo kúpy
// a zelené tlačidlo odchodu. Vytvorí sa raz a obsluhuje bežiacu návštevu. Polohy: data/port/hangar.json → layout.
// Karty sedia pri hornom okraji okna, panely a tlačidlá pri dolnom, domov a mince ako v ostatných scénach.
import { HUD_CSS, W, add, addIcon, createCoins, onTap, frame, rim } from '../hudParts.js';
import { PANEL_CSS, paintPanel, priceTag } from './panels.js';

const CSS = `
#hangar { position: fixed; inset: 0; z-index: 10; display: none; touch-action: none; user-select: none; }
#hangar > .touch { position: absolute; inset: 0; touch-action: none; }
#hangar .group { position: absolute; left: 0; top: 0; width: ${W}px; height: 800px; transform-origin: 0 0; pointer-events: none; }
#hangar .box { position: absolute; box-sizing: border-box; border-style: solid; pointer-events: auto; touch-action: none; }
#hangar b { font-weight: 800; line-height: 1; white-space: nowrap; }
#hangar .home { position: absolute; display: flex; align-items: center; justify-content: center; pointer-events: auto; touch-action: none; }
#hangar .card { display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; }
#hangar .card canvas { display: block; }
#hangar .card.poor > *, #hangar .card.dry > * { opacity: .45; }
#hangar .card.dry > .price { display: none; }
#hangar .card > .wave { opacity: 1; }
#hangar .card.active { animation: hgPulse 1.4s ease-in-out infinite; }
#hangar .card .price { font-size: 28px; }
#hangar .panel.poor > *, #hangar .buy.poor > * { opacity: .4; }
#hangar .buy.poor { filter: saturate(.3); opacity: .8; }
#hangar .buy, #hangar .gate { display: flex; align-items: center; justify-content: center; }
#hangar .buy .price { font-size: 58px; gap: 14px; }
#hangar .gate { animation: hgPulse 1.6s ease-in-out infinite; }
#hangar .bit { position: absolute; width: 16px; height: 9px; pointer-events: none; }
#hangar .coins { pointer-events: none; }
@keyframes hgPulse { 50% { scale: 1.05; } }`;

let shared = null;

/** art = { icons: data/icons.json, flags: flags.json → flags, layout, confetti: sprites.json → fx.confetti } */
export const hangarLayer = (art, planes) => (shared ||= createHangarLayer(art, planes));

function createHangarLayer(art, planes) {
  const { icons, layout: L } = art, { style, colors } = icons;
  add(document.head, 'style', { textContent: HUD_CSS + CSS + PANEL_CSS });
  const root = add(document.body, 'div', { id: 'hangar', className: 'hud' }, { color: style.text, fontFamily: style.font });
  const surface = add(root, 'div', { className: 'touch' });
  const top = add(root, 'div', { className: 'group' }), bottom = add(root, 'div', { className: 'group' });
  const down = new Set();
  let visit = null;   // { emitter, onHome, onCard, onPanel, onBuy, onGate }

  const send = (event, e, isDown) => {
    const f = frame();
    visit?.emitter.emit(event, { id: e.pointerId, isDown, x: (e.clientX - f.x) / f.k, y: (e.clientY - f.y) / f.k });
  };
  surface.addEventListener('pointerdown', (e) => {
    down.add(e.pointerId);
    try { surface.setPointerCapture(e.pointerId); } catch { /* prst už neexistuje */ }
    send('pointerdown', e, true);
  });
  surface.addEventListener('pointermove', (e) => { if (down.has(e.pointerId)) send('pointermove', e, true); });
  const lift = (e) => { if (down.delete(e.pointerId)) send('pointerup', e, false); };
  surface.addEventListener('pointerup', lift);
  surface.addEventListener('pointercancel', lift);
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  const box = (parent, className, x, y, w, h, look = {}, onHit) => {
    const node = add(parent, 'div', { className: `box ${className}` }, {
      left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px`,
      borderRadius: `${style.radius}px`, boxShadow: `0 6px 16px ${style.shadow}`, ...rim({ ...style, ...look }),
    });
    if (onHit) onTap(node, () => onHit(node), () => down.size === 0);   // druhý prst či dlaň sa neráta
    return node;
  };

  const home = add(root, 'div', { className: 'home' });
  onTap(home, () => { home.firstChild?.animate([{ scale: 1 }, { scale: 0.9 }, { scale: 1 }], 160); visit?.onHome(); }, () => down.size === 0);
  const coins = createCoins(root, icons);

  const C = L.cards, P = L.panels, B = L.buy, G = L.gate;
  const x0 = C.x - ((planes.length - 1) * (C.w + C.gap)) / 2;
  const cards = planes.map((id, i) => box(top, 'card', x0 + i * (C.w + C.gap), C.y, C.w, C.h, {}, () => visit?.onCard(id)));
  const panels = Object.fromEntries(['capacity', 'range', 'engine'].map((kind) => [kind,
    box(bottom, 'panel', P[kind].x, P.y, P[kind].w, P.h, {}, () => visit?.onPanel(kind))]));
  const buy = box(bottom, 'buy', B.x, B.y, B.w, B.h, { bg: colors.goldLight, edge: colors.goldDark, edgeWidth: 8 }, () => visit?.onBuy());
  const gate = box(bottom, 'gate', G.x, G.y, G.w, G.h, { bg: colors.green, edge: colors.greenDark, edgeWidth: 8 }, () => visit?.onGate());
  addIcon(gate, icons, 'hangarGo', G.icon);

  const place = () => {
    const f = frame();
    top.style.transform = `translate(${f.x}px, 0) scale(${f.k})`;
    bottom.style.transform = `translate(${f.x}px, ${innerHeight - 800 * f.k}px) scale(${f.k})`;
    const H = L.home;
    Object.assign(home.style, {
      left: `${f.x + (H.x - H.hit / 2) * f.k}px`, top: `${f.y + (H.y - H.hit / 2) * f.k}px`,
      width: `${H.hit * f.k}px`, height: `${H.hit * f.k}px`,
    });
    home.replaceChildren();
    addIcon(home, icons, 'airport', H.icon * f.k);
    coins.place();
  };
  addEventListener('resize', place);

  const nodeOf = (id) => panels[id] || (id === 'buy' ? buy : cards[planes.indexOf(id)]);
  let prices = { cards: [], panels: {}, buy: null };

  return {
    root,
    show(next, thumbs) {
      visit = next;
      down.clear();
      this.thumbs = thumbs;
      place();
      root.querySelectorAll('.bit').forEach((n) => n.remove());
      root.style.display = 'block';
    },
    hide() { visit = null; down.clear(); root.style.display = 'none'; },
    coins(n, tick) {
      coins.set(n);
      if (tick) coins.node.animate([{ scale: 1 }, { scale: 1.15 }, { scale: 1 }], 200);
    },
    /** m = scenes/hangar/actions.js → model */
    render(m) {
      prices = { cards: m.cards.map((c) => c.price), panels: {}, buy: m.buy?.price ?? null };
      m.cards.forEach((c, i) => {
        const node = cards[i], thumb = this.thumbs[i];
        node.replaceChildren(thumb);
        Object.assign(thumb.style, { width: `${art.thumb.w * (c.price === null && !c.dry ? 1 : 0.8)}px`, height: 'auto' });
        if (c.price !== null) priceTag(node, icons, c.price, 26);
        node.classList.toggle('active', c.active);
        node.classList.toggle('poor', c.poor);
        node.classList.toggle('dry', !!c.dry);
        if (c.dry) addIcon(node, icons, 'waterOnly', 40).classList.add('wave');   // namiesto ceny: tu sa nedá
        const edge = c.look ? colors.orange : c.active ? colors.greenDark : style.edge;
        Object.assign(node.style, { borderColor: edge, borderWidth: `${c.look || c.active ? 9 : style.edgeWidth}px` });
      });
      Object.keys(panels).forEach((kind) => {
        const p = m.panels?.[kind] || null;
        prices.panels[kind] = p;
        paintPanel(panels[kind], kind, p, art);
      });
      buy.style.display = m.buy ? 'flex' : 'none';
      buy.replaceChildren();
      buy.classList.toggle('poor', !!m.buy?.poor);
      if (m.buy) priceTag(buy, icons, m.buy.price, 64);
    },
    shake(id) {
      nodeOf(id)?.animate([{ translate: '0' }, { translate: '12px' }, { translate: '-12px' }, { translate: '0' }], { duration: 130, iterations: 3 });
    },
    hop(id) { nodeOf(id)?.animate([{ translate: '0 0' }, { translate: '0 22px' }, { translate: '0 0' }], { duration: 260, iterations: 2, easing: 'ease-out' }); },
    press(id) { nodeOf(id)?.animate([{ scale: 1 }, { scale: 0.92 }, { scale: 1 }], 140); },
    /** Zvýraznenie kúpeného: nové sedadlá, inak nádrž alebo motor. */
    pulse(kind) {
      const fresh = panels[kind].querySelectorAll('.new');
      (fresh.length ? fresh : panels[kind].querySelectorAll('.symbol'))
        .forEach((n) => n.animate([{ scale: 1 }, { scale: 1.6 }, { scale: 1 }], { duration: 500, iterations: 3 }));
    },
    /** Konfety nad prvkom (HTML, neberú vykreslenia 3D). */
    confetti(id) {
      const c = art.confetti, r = nodeOf(id)?.getBoundingClientRect();
      if (!c || !r) return;
      const k = frame().k;
      for (let i = 0; i < c.count; i++) {
        const bit = add(root, 'i', { className: 'bit' }, {
          left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px`, background: c.colors[i % c.colors.length].replace('0x', '#'),
        });
        const dx = (Math.random() - 0.5) * 2 * c.spread * k, up = -Math.random() * c.rise * k;
        bit.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${dx * 0.7}px, ${up}px) rotate(${dx}deg)`, opacity: 1, offset: 0.4 },
          { transform: `translate(${dx}px, ${up + c.fall * k}px) rotate(${dx * 2}deg)`, opacity: 0 }], { duration: c.ms, easing: 'ease-out' }).onfinish = () => bit.remove();
      }
    },
    /** Pre robota a test: stredy prvkov v herných súradniciach a ceny, ktoré sú práve na obraze. */
    spots(ids) {
      const f = frame();
      const at = (node) => {
        if (!node || node.style.display === 'none') return null;
        const r = node.getBoundingClientRect();
        return { x: (r.left + r.width / 2 - f.x) / f.k, y: (r.top + r.height / 2 - f.y) / f.k, w: r.width / f.k, h: r.height / f.k };
      };
      return {
        cards: Object.fromEntries(ids.map((id, i) => [id, { ...at(cards[i]), price: prices.cards[i] }])),
        panels: Object.fromEntries(Object.entries(panels).map(([kind, node]) => [kind, at(node) && { ...at(node), price: prices.panels[kind]?.price ?? null }])),
        buy: at(buy) && { ...at(buy), price: prices.buy },
        gate: at(gate),
        home: at(home),
      };
    },
  };
}
