// Značky miest nad glóbusom (HTML, žiadne vykreslenia navyše): vlajka na špendlíku, malá vlajka alebo bodka.
// Rozmery sú v herných jednotkách a celá značka sa mierkou prispôsobí oknu; dotyk nezachytávajú.
import { add, addIcon } from '../hudParts.js';
import { renderFlag } from '../flagPaint.js';
import { seaSide } from '../../three/globe/math.js';

export const MARKS_CSS = `
.gm { position: absolute; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; }   /* značky ostávajú pod HUD */
.gm .mark { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; }
.gm .in, .gm .in > div { position: absolute; left: 0; top: 0; width: 0; height: 0; }
.gm .in canvas.flag { position: absolute; }
.gm .big, .gm .small, .gm .dot, .gm .drop, .gm .lock, .gm .ring, .gm .sea { display: none; }
.gm .L2 .big, .gm .L1 .small, .gm .L0 .dot { display: block; }
.gm .needFuel .drop, .gm .locked .lock, .gm .here .ring { display: block; }
.gm .L2 .lock { display: none !important; }   /* veľká značka má zámok v špendlíku */
.gm .needFuel canvas.flag { opacity: .75; }
.gm .locked canvas.flag { filter: grayscale(.9); opacity: .78; }
.gm .locked .pinOpen, .gm .pinShut { display: none; }
.gm .locked .pinShut { display: block; }
/* Mesto, kam sa letí niečím iným (Maldivy: hydroplán): farebná vlajka a špendlík, odznak hydroplánu so zámočkom. Pozýva. */
.gm .locked .needs .sea { display: block; }
.gm .locked .needs .lock, .gm .locked .needs .pinShut { display: none !important; }
.gm .locked .needs .pinOpen { display: block; }
.gm .locked .needs canvas.flag { filter: none; opacity: 1; }
.gm .locked .needs .dot i.spot { left: -18px; top: -18px; width: 28px; height: 28px; opacity: 1; }
.gm .sea i.icon { animation: gmBob 1.4s ease-in-out infinite alternate; }
@keyframes gmBob { to { transform: translateY(-4px) rotate(-4deg); } }
.gm .point { position: absolute; left: -9px; top: -9px; width: 12px; height: 12px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 2px 5px #0006; }
.gm .dot i.spot { position: absolute; left: -18px; top: -18px; width: 28px; height: 28px; border-radius: 50%; border: 4px solid #fff; box-shadow: 0 0 0 2px #0004, 0 3px 6px #0005; }
.gm .needFuel .dot i.spot { background: #fff !important; }
.gm .locked .dot i.spot { left: -15px; top: -15px; width: 22px; height: 22px; opacity: .9; }
.gm .in > .ring { position: absolute; left: -46px; top: -20px; width: 80px; height: 28px; border: 6px solid #fff; border-radius: 50%;
  box-shadow: 0 0 0 2px #0003; animation: gmPulse .8s ease-in-out infinite alternate; }
@keyframes gmPulse { to { transform: scale(1.35); opacity: .35; } }`;

// Malá vlajka, špendlík a bodka jedného mesta.
function build(layer, icons, def, lat, needs) {
  const { colors } = icons;
  const node = add(layer, 'div', { className: 'mark L0' });
  const inner = add(node, 'div', { className: needs ? 'in needs' : 'in' });
  add(inner, 'div', { className: 'ring' });
  const flag = (parent, width, cx, cy) => {
    if (!def) return;
    const pic = renderFlag(def, Math.round(width * Math.max(2, devicePixelRatio || 1)));
    Object.assign(pic.style, { width: `${width}px`, height: `${width * 0.75}px`, left: `${cx - width / 2}px`, top: `${cy - width * 0.375}px` });
    pic.className = 'flag';
    parent.appendChild(pic);
  };
  const icon = (parent, name, width, left, top, className) => {
    const i = addIcon(parent, icons, name, width, { position: 'absolute', left: `${left}px`, top: `${top}px` });
    if (className) i.classList.add(className);
    return i;
  };
  const big = add(inner, 'div', { className: 'big' });
  icon(big, 'pin', 56, -28, -70, 'pinOpen');   // hrot na meste (kotva ikony 40, 100 z 80×100)
  icon(big, 'pinLocked', 56, -28, -70, 'pinShut');
  flag(big, 104, 0, -100);
  const small = add(inner, 'div', { className: 'small' });
  add(small, 'i', { className: 'point' }, { background: colors.coral });
  flag(small, 68, 0, -30);
  const dot = add(inner, 'div', { className: 'dot' });
  add(dot, 'i', { className: 'spot' }, { background: colors.coral });
  const drop = add(inner, 'div', { className: 'drop' });
  const lock = add(inner, 'div', { className: 'lock' });
  const badge = { drop: icon(drop, 'drop', 24, 0, 0), lock: icon(lock, 'pinLocked', 24, 0, 0) };
  const sea = needs ? icon(add(inner, 'div', { className: 'sea' }), `${needs}Lock`, 24, 0, 0) : null;
  return { node, inner, badge, sea, needs, dot, lat, level: null, state: '', last: '' };
}

// Kde sedí odznak (kvapka, zámok) pri ktorej veľkosti značky.
const BADGE = { 2: [34, -146, 30], 1: [20, -66, 22], 0: [-9, -24, 18] };
const SEA = { 2: [24, -180, 82], 1: [12, -100, 72], 0: [-4, -52, 50] };   // odznak hydroplánu je väčší: má byť vidno, čo to je
const FLAG = { 2: [52, -139, -61], 1: [34, -56, -4], 0: [18, -18, 18] };   // vlajka či bodka [pol šírky, horná, dolná hrana]
const cross = (a, b, gap = 0) => a[0] < b[2] + gap && b[0] < a[2] + gap && a[1] < b[3] + gap && b[1] < a[3] + gap;
// Obdĺžnik na obrazovke z miery v značke: m.x, m.y = mesto, m.scale = mierka okna, m.small = zmenšenie bodky.
const rect = (m, x0, y0, x1, y1) => { const k = m.scale * m.small; return [m.x + x0 * k, m.y + y0 * k, m.x + x1 * k, m.y + y1 * k]; };

export function createMarks(parent, icons, flags, cities) {
  const layer = add(parent, 'div', { className: 'gm' });
  const list = cities.map((d) => build(layer, icons, flags[d.flag], d.geo.lat, d.needIcon));
  list.forEach((m, i) => { m.node.dataset.id = cities[i].id; });
  let hint = null;
  // Obrázok nad mestom po ťuku; false = práve tam už je. level = [veľká, malá, bodka] výška nad mestom.
  const hintAt = (i, name, width, heights, style = {}) => {
    if (hint?.i === i) return false;
    hint?.node.remove();
    const top = heights[2 - (list[i].level ?? 0)];
    hint = { i, node: addIcon(list[i].inner, icons, name, width, { position: 'absolute', left: `${-width / 2}px`, top: `${top}px`, ...style }) };
    return true;
  };
  return {
    list,
    /** state = 'open' | 'needFuel' | 'locked' */
    state(i, state, here) {
      const m = list[i];
      m.state = state;
      m.here = here;
      m.node.className = `mark L${m.level ?? 0} ${state}${here ? ' here' : ''}`;
      const grey = state === 'locked' && !m.needs;
      m.node.querySelector('.point').style.background = m.node.querySelector('.spot').style.background = grey ? icons.colors.gray : icons.colors.coral;
    },
    /** Poloha mesta na obrazovke, mierka, úroveň a priehľadnosť (0 = skryť); far = zmenšenie bodky pri oddialení. */
    place(i, x, y, scale, level, alpha, far) {
      const m = list[i];
      const now = alpha > 0 ? `${x.toFixed(1)},${y.toFixed(1)},${scale.toFixed(3)},${level},${alpha.toFixed(2)},${far.toFixed(2)}` : '';
      Object.assign(m, { x, y, scale });
      if (now === m.last) return;
      m.last = now;
      if (!now) { m.node.style.display = 'none'; return; }
      m.node.style.display = '';
      m.node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(3)})`;
      m.node.style.opacity = alpha.toFixed(2);
      m.dot.style.transform = `scale(${far.toFixed(2)})`;
      const small = level ? 1 : +far.toFixed(2);   // pri oddialení sa s bodkou zmenší aj kvapka a zámok
      if (m.level === level && m.small === small) return;
      m.level = level;
      m.small = small;
      m.node.className = `mark L${level} ${m.state}${m.here ? ' here' : ''}`;
      m.node.style.zIndex = String(level * 1000 + Math.round(90 - m.lat));   // južnejšie mestá vpredu
      const [left, top, width] = BADGE[level];
      const transform = `translate(${left * small}px, ${top * small}px) scale(${(width / 24) * small})`;
      for (const b of Object.values(m.badge)) b.parentNode.style.transform = transform;
    },
    /** Odznak hydroplánu sedí vpravo od mesta; keď by tam zakryl inú vlajku alebo lietadlo a vľavo nie, prejde vľavo.
     *  hys = rezerva v px pri návrate (ako pri vlajkách). */
    seaBadges(plane, hys = 0) {
      const shown = list.filter((m) => m.last);
      for (const m of shown) {
        if (!m.sea) continue;
        const [sx, sy, sw] = SEA[m.level], mirror = -sx - sw;
        const hit = (left, gap) => {
          const x = left ? mirror : sx, badge = rect(m, x, sy, x + sw, sy + sw);
          return (plane && cross(badge, plane, gap))
            || shown.some((o) => o !== m && cross(badge, rect(o, -FLAG[o.level][0], FLAG[o.level][1], FLAG[o.level][0], FLAG[o.level][2]), gap));
        };
        m.seaLeft = seaSide(hit, m.seaLeft, hys);
        const x = m.seaLeft ? mirror : sx;
        m.sea.parentNode.style.transform = `translate(${x * m.small}px, ${sy * m.small}px) scale(${(sw / 24) * m.small})`;
      }
    },
    shake(i) {
      list[i].inner.animate([{ transform: 'translateX(-9px)' }, { transform: 'translateX(9px)' }], { duration: 60, iterations: 6, direction: 'alternate' });
    },
    bounce(i) {
      list[i].inner.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }], { duration: 240 });
    },
    /** Nádrž nad zamknutým mestom (treba väčší dolet). Vráti false, keď už tam je. */
    tankHint: (i) => hintAt(i, 'tank', 70, [-225, -140, -95]),
    /** Väčší dopravný prostriedok nad mestom, kam sa letí ním (ikona `needIcon`: hydroplán), v bublinke. */
    needHint(i, name) {
      if (!hintAt(i, name, 170, [-300, -215, -170], { background: '#FFFAF0', borderRadius: '40px', boxShadow: '0 6px 16px #0005' })) return false;
      hint.node.animate([{ transform: 'scale(.4)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 360 });
      return true;
    },
    dropHint() {
      hint?.node.remove();
      hint = null;
    },
  };
}
