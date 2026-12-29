// Karta letu nad 3D výplatou (M3): vlajka odkiaľ → lietadielko → vlajka kam, hodiny a tachometer. HTML a SVG v hernom
// priestore, dotyk ňou prejde. Čo sa na nej píše, počíta scenes/payout/leg.js; keď sa nepostaví, vypadne len karta.
import * as data from '../systems/data.js';
import * as routes from '../systems/routes.js';
import * as leg from '../scenes/payout/leg.js';
import { add, frame, rim } from './hudParts.js';
import { renderFlag } from './flagPaint.js';

const PLANE = 'M0-22C3-22 4.5-18 4.5-13V-6L22 4V9L4.5 4L3.500 13L9 17V21L0 19L-9 21V17L-3.500 13L-4.5 4L-22 9V4L-4.5-6V-13C-4.5-18-3-22 0-22Z';
const turn = (deg) => `rotate(${deg}deg)`;

function svg(parent, size, box, inner) {
  const node = add(parent, 'div', {}, { width: `${size.w}px`, height: `${size.h}px`, flex: 'none' });
  node.innerHTML = `<svg viewBox="${box}" width="${size.w}" height="${size.h}" style="display:block">${inner}</svg>`;
  return node.firstChild;
}

const at = (deg, r) => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)];
const line = (deg, r0, r1, color, width, extra = '') => {
  const [a, b] = [at(deg, r0), at(deg, r1)];
  return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;
};
const arc = (a0, a1, r, color, width) =>
  `<path d="M${at(a0, r)}A${r} ${r} 0 0 1 ${at(a1, r)}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const face = (C) => `<circle r="47" fill="${C.face}" stroke="${C.rim}" stroke-width="5"/>`;
const hand = (name, r, color, width) => `<g data-hand="${name}">${line(0, -8, r, color, width)}</g>`;

function clock(C) {
  const ticks = Array.from({ length: 12 }, (_, i) => line(i * 30, i % 3 ? 39 : 35, 42, C.rim, i % 3 ? 3 : 5)).join('');
  return `${face(C)}${ticks}${hand('hour', 23, C.hand, 7.5)}${hand('minute', 35, C.hand, 5)}<circle r="5" fill="${C.needle}"/>`;
}

function speedometer(C, card) {
  const { from, to } = card.sweep;
  const step = (to - from) / C.zones.length;   // farebné pásma: na prvý pohľad iný budík než hodiny
  const zones = C.zones.map((color, i) => arc(from + i * step, from + (i + 1) * step, 37, color, 11)).join('');
  return `${face(C)}${zones}${hand('needle', 36, C.needle, 6)}<circle r="6" fill="${C.hand}"/>`;
}

/** flight = { from, to } práve odleteného úseku. Vráti { info, place(), spin(), box(), remove() } alebo null. */
export function createCard(parent, card, flight, planeId) {
  let node = null;
  try {
    if (!flight) return null;
    leg.check(card);
    const plane = data.get('planes').find((p) => p.id === planeId);
    const info = leg.info(flight, routes.km(flight.from, flight.to), plane?.kmh, card);
    if (!info) return null;
    const style = data.get('icons').style, C = card.colors, flags = data.get('flags').flags;
    node = add(parent, 'div', { className: 'flightCard' }, {
      ...rim(style), position: 'absolute', boxSizing: 'border-box', width: `${card.w}px`, height: `${card.h}px`,
      borderStyle: 'solid', borderRadius: `${style.radius}px`, boxShadow: `0 4px 12px ${style.shadow}`, pointerEvents: 'none',
      display: 'flex', alignItems: 'center', justifyContent: 'space-evenly', transformOrigin: '0 0',
    });
    const route = add(node, 'div', {}, { display: 'flex', alignItems: 'center', gap: '4px' });
    const flag = (city) => {
      const picture = renderFlag(flags[data.destination(city).flag], card.flag * 2);
      Object.assign(picture.style, { width: `${card.flag}px`, height: `${picture.height / 2}px`, flex: 'none' });
      route.appendChild(picture);
    };
    flag(info.from);
    svg(route, { w: 48, h: 48 }, '-24 -24 48 48', `<path d="${PLANE}" fill="${C.plane}" transform="rotate(90)"/>`);
    flag(info.to);
    const gauge = (inner, text) => {
      add(node, 'div', {}, { width: '3px', height: `${card.h - 34}px`, background: C.line, borderRadius: '2px', flex: 'none' });
      const column = add(node, 'div', {}, { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' });
      const picture = svg(column, { w: card.dial, h: card.dial }, '-50 -50 100 100', inner);
      add(column, 'b', { textContent: text }, { font: `800 ${card.font}px/1 ${style.font}`, color: C.text, whiteSpace: 'nowrap' });
      return picture;
    };
    const time = gauge(clock(C), info.text), speed = gauge(speedometer(C, card), `${info.kmh} km/h`);
    const angle = leg.hands(info.min);
    // [ručička, odkiaľ, kam]: hodiny urobia celé koliesko navyše, tachometer vybehne od nuly.
    const moves = [
      [time.querySelector('[data-hand="hour"]'), 0, 360 + angle.hour],
      [time.querySelector('[data-hand="minute"]'), 0, 360 + angle.minute],
      [speed.querySelector('[data-hand="needle"]'), card.sweep.from, leg.needle(info.kmh, card)],
    ];
    moves.forEach(([g, from]) => { g.style.transform = turn(from); });
    const place = () => {
      const f = frame();
      Object.assign(node.style, { left: `${f.x + (card.x - card.w / 2) * f.k}px`, top: `${f.y + card.y * f.k}px`, transform: `scale(${f.k})` });
    };
    place();
    return {
      info,
      place,
      /** Ručičky sa raz roztočia na svoje miesto. */
      spin() {
        for (const [g, from, to] of moves) {
          g.style.transform = turn(to);
          g.animate([{ transform: turn(from) }, { transform: turn(to) }], { duration: card.spinMs, easing: 'cubic-bezier(0.3, 1.15, 0.5, 1)' });
        }
      },
      /** Stred a rozmer v herných px (ako plochy kôpok). */
      box: () => ({ x: card.x, y: card.y + card.h / 2, w: card.w, h: card.h }),
      remove: () => node.remove(),
    };
  } catch (error) {
    console.error('[card] výplata bude bez karty letu', error);
    node?.remove();
    return null;
  }
}
