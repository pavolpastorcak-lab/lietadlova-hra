// Dva prístroje pri 3D pristátí, nakreslené kódom (SVG vo vrstve haly, nad ľavou šípkou): umelý horizont podľa run.bank
// a run.pitch a výškomer podľa run.y. Len na pozeranie (dotyk nimi prejde), hýbe sa iba CSS transform. Čísla, farby
// a vypínač: data/port/landing.json → gauges. Prepočet hore je bez DOM (tests/gauges.test.mjs).
import { add, frame } from './hudParts.js';

/** Fázy, v ktorých lietadlo letí: prístroje sú vidno len v nich. */
export const FLYING = ['approach', 'flare', 'around'];

const limit = (v, max) => Math.max(-max, Math.min(max, v));

/**
 * Obraz horizontu: roll = otočenie v stupňoch ako v CSS (bank + = vpravo, horizont sa vtedy nakloní doľava, teda −),
 * shift = posun v stotinách priemeru okienka (nos hore = horizont klesne, +). Obe majú doraz.
 */
export const horizon = (cfg, bank, pitch) => ({ roll: -limit(bank, cfg.bankMax) * 180 / Math.PI, shift: limit(pitch, cfg.pitchMax) * cfg.pitchUnits });

/** Uhol ručičky v stupňoch (0 = hore, v smere hodín): zem = sweep[0], heightMax a vyššie = sweep[1]. */
export const needle = (cfg, y) => cfg.sweep[0] + (cfg.sweep[1] - cfg.sweep[0]) * Math.max(0, Math.min(1, y / cfg.heightMax));

const CSS = `
#gauges { position: absolute; inset: 0; pointer-events: none; }
#gauges > div { position: absolute; border-radius: 50%; box-shadow: 0 6px 10px rgba(0,0,0,.35); }
#gauges svg { position: absolute; display: block; overflow: visible; }
#gauges .face, #gauges .needle { left: 0; top: 0; width: 100%; height: 100%; }
#gauges .view { position: absolute; inset: 5%; border-radius: 50%; overflow: hidden; transform: translateZ(0); }
#gauges .world { left: -50%; top: -50%; width: 200%; height: 200%; will-change: transform; }
#gauges .needle { will-change: transform; }`;

const svg = (cls, box, inner) => `<svg class="${cls}" viewBox="${box}">${inner}</svg>`;
const line = (d, color, width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const rim = (c, fill) => `<circle cx="50" cy="50" r="46.5" fill="${fill}" stroke="${c.rim}" stroke-width="7"/><circle cx="50" cy="50" r="49" fill="none" stroke="${c.edge}" stroke-width="2.5"/>`;

// Obloha a zem sú dvakrát väčšie než okienko, aby pri náklone a stúpaní nikde nepresvitlo prázdno.
function attitude(c) {
  const world = `<rect x="-50" y="-50" width="200" height="100" fill="${c.sky}"/><rect x="-50" y="50" width="200" height="100" fill="${c.ground}"/>
    ${line('M-50 50H150', c.line, 3)}${line('M40 36H60M45 43H55M45 57H55M40 64H60', c.line, 2)}`;
  const mark = `${line('M17 50H35L42 58', c.rim, 9)}${line('M83 50H65L58 58', c.rim, 9)}${line('M17 50H35L42 58', c.mark, 5)}${line('M83 50H65L58 58', c.mark, 5)}
    <circle cx="50" cy="50" r="5" fill="${c.mark}" stroke="${c.rim}" stroke-width="2"/><path d="M50 8L44 18H56Z" fill="${c.line}" stroke="${c.rim}" stroke-width="2" stroke-linejoin="round"/>`;
  return `<div class="view">${svg('world', '-50 -50 200 200', world)}</div>${svg('face', '0 0 100 100', rim(c, 'none') + mark)}`;
}

function altimeter(c, cfg) {
  const at = (deg, r) => `${(50 + r * Math.sin(deg * Math.PI / 180)).toFixed(2)} ${(50 - r * Math.cos(deg * Math.PI / 180)).toFixed(2)}`;
  const [from, to] = cfg.sweep, low = needle(cfg, cfg.strip);
  const ticks = Array.from({ length: 11 }, (_, i) => {
    const deg = from + (to - from) * i / 10, big = i % 5 === 0;
    return line(`M${at(deg, big ? 31 : 35)}L${at(deg, 40)}`, c.tick, big ? 4 : 2.5);
  }).join('');
  const strip = `<path d="M${at(from, 39)}A39 39 0 ${low - from > 180 ? 1 : 0} 1 ${at(low, 39)}" fill="none" stroke="${c.strip}" stroke-width="10"/>`;
  // Malé lietadlo nad zemou: prístroj ukazuje, ako vysoko je.
  const sign = `${line('M37 80H63', c.ground, 5)}${line('M50 64V72M41 70H59M46 74H54', c.tick, 3)}`;
  return `${svg('face', '0 0 100 100', rim(c, c.dial) + strip + ticks + sign)}${svg('needle', '0 0 100 100',
    `<path d="M45.5 53L50 14L54.5 53Z" fill="${c.needle}" stroke="${c.needle}" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="50" r="7" fill="${c.edge}" stroke="${c.rim}" stroke-width="2.5"/>`)}`;
}

/**
 * root = vrstva haly, cfg = landing.json → gauges (null = pokazené dáta). show(run) volá scéna po každej nakreslenej snímke,
 * remove() pri odchode. Prístroje sú len na pozeranie: ich porucha vypne iba ich, pristáva sa ďalej.
 */
export function createGauges(root, cfg) {
  let made = null;
  const fail = (error) => {
    console.error('[prístroje] vypínam, pristáva sa bez nich', error);
    made?.remove();
    document.getElementById('gauges')?.remove();   // aj napoly postavené
    made = null;
  };
  try { if (cfg?.on) made = build(root, cfg); } catch (error) { fail(error); }
  return {
    show(run) { try { made?.show(run); } catch (error) { fail(error); } },
    remove() { made?.remove(); made = null; },
  };
}

function build(root, cfg) {
  if (!document.getElementById('gaugesCss')) add(document.head, 'style', { id: 'gaugesCss', textContent: CSS });
  const node = add(root, 'div', { id: 'gauges' }, { display: 'none' });
  const att = add(node, 'div', { className: 'att', innerHTML: attitude(cfg.colors) });
  const alt = add(node, 'div', { className: 'alt', innerHTML: altimeter(cfg.colors, cfg) });
  const world = att.querySelector('.world'), hand = alt.querySelector('.needle');
  let on = false;

  const place = () => {
    const f = frame();
    for (const [n, p] of [[att, cfg.att], [alt, cfg.alt]]) {
      Object.assign(n.style, { left: `${f.x + (p.x - cfg.size / 2) * f.k}px`, top: `${f.y + (p.y - cfg.size / 2) * f.k}px`, width: `${cfg.size * f.k}px`, height: `${cfg.size * f.k}px` });
    }
  };
  place();
  addEventListener('resize', place);

  return {
    show(run) {
      const air = FLYING.includes(run.phase);
      if (air !== on) node.style.display = (on = air) ? 'block' : 'none';
      if (!on) return;
      const h = horizon(cfg, run.bank, run.pitch);
      world.style.transform = `rotate(${h.roll.toFixed(2)}deg) translateY(${(h.shift / 2).toFixed(2)}%)`;   // svet = 2 priemery
      hand.style.transform = `rotate(${needle(cfg, run.y).toFixed(2)}deg)`;
    },
    remove() {
      removeEventListener('resize', place);
      node.remove();
    },
  };
}
