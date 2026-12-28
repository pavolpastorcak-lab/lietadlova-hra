// Plynová páka lietadla nakreslená kódom (SVG nad 3D, vo vrstve haly): kvadrant so zárezmi, drážka, kovové rameno
// a veľká rukoväť. Ťahá sa prstom cez systems/input.js, po pustení ostane, kde je. Zelený cieľ: goal 'top' (plyn)
// alebo 'bottom' (brzda v L3). Kým ju dieťa nechytí a nie je v cieli, jemne pulzuje. Bez textu.
import { add, frame } from './hudParts.js';

const VIEW = { x: 1065, y: 150, w: 190, h: 560 };   // výrez herných px, v ktorom sa kreslí (pri x = 1160)
const CSS = `
#throttle { position: absolute; pointer-events: none; transition: opacity .6s; }
#throttle svg { display: block; width: 100%; height: 100%; overflow: visible; }
#throttle .grip { transform-box: fill-box; transform-origin: center; }
#throttle.pulse .grip { animation: throttle-pulse .9s ease-in-out infinite; }
@keyframes throttle-pulse { 50% { transform: scale(1.12); } }`;

function draw(c, goal, top, bottom) {
  const x = 1160, end = goal === 'top' ? top : bottom, dir = goal === 'top' ? -1 : 1;
  const ticks = Array.from({ length: 9 }, (_, i) => {
    const y = top + (bottom - top) * i / 8, len = i % 4 === 0 ? 24 : 14;
    return `<path d="M${x - 24 - len} ${y}h${len}M${x + 24} ${y}h${len}" stroke="${c.tick}" stroke-width="6" stroke-linecap="round"/>`;
  }).join('');
  const chevron = (y) => `<path d="M${x - 26} ${y - 9 * dir}l26 ${18 * dir}l26 ${-18 * dir}" fill="none" stroke="${c.shine}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg viewBox="${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}">
  <rect x="${x - 72}" y="${top - 62}" width="144" height="${bottom - top + 124}" rx="44" fill="${c.base}" stroke="${c.baseEdge}" stroke-width="8"/>
  <rect x="${x - 15}" y="${top - 12}" width="30" height="${bottom - top + 24}" rx="15" fill="${c.slot}"/>
  ${ticks}
  <rect x="${x - 62}" y="${end - 40}" width="124" height="80" rx="30" fill="${c.goal}" stroke="${c.goalEdge}" stroke-width="6"/>
  ${chevron(end - 6 + 14 * dir)}${chevron(end - 6 - 10 * dir)}
  <g class="move">
    <path d="M${x - 16} 0h32l-5 66h-22z" fill="${c.stalk}" stroke="${c.stalkEdge}" stroke-width="5" stroke-linejoin="round"/>
    <g class="grip">
      <rect x="${x - 82}" y="-30" width="164" height="70" rx="32" fill="${c.knobDark}"/>
      <rect class="face" x="${x - 82}" y="-40" width="164" height="68" rx="32" fill="${c.knob}" stroke="${c.shine}" stroke-width="7"/>
      <path d="M${x - 50} -22h26M${x + 24} -22h26" stroke="${c.knobLight}" stroke-width="9" stroke-linecap="round"/>
      <path d="M${x - 24} -18v26M${x - 8} -18v26M${x + 8} -18v26M${x + 24} -18v26" stroke="${c.knobDark}" stroke-width="8" stroke-linecap="round"/>
    </g>
  </g>
</svg>`;
}

/**
 * root = vrstva haly, input = createInput nad jej udalosťami, cfg = takeoff.json → lever.
 * opts: goal ('top' | 'bottom'), start (0..1), onChange(value). Vráti { value, grabbed, at(), lock(), hide(), remove() }.
 */
export function createThrottle(root, input, cfg, { goal = 'top', start = goal === 'top' ? 0 : 1, onChange = () => {} } = {}) {
  if (!document.getElementById('throttleCss')) add(document.head, 'style', { id: 'throttleCss', textContent: CSS });
  const node = add(root, 'div', { id: 'throttle', innerHTML: draw(cfg, goal, cfg.top, cfg.bottom) });
  const knob = node.querySelector('.move'), face = node.querySelector('.face');
  const place = () => {
    const f = frame(), dx = cfg.x - 1160;
    Object.assign(node.style, { left: `${f.x + (VIEW.x + dx) * f.k}px`, top: `${f.y + VIEW.y * f.k}px`, width: `${VIEW.w * f.k}px`, height: `${VIEW.h * f.k}px` });
  };
  const y = (v) => cfg.bottom - v * (cfg.bottom - cfg.top);
  const done = () => (goal === 'top' ? lever.value >= 1 : lever.value <= 0);
  let locked = false;
  const lever = { value: start, grabbed: false };
  const show = () => {
    knob.setAttribute('transform', `translate(0 ${y(lever.value)})`);
    node.classList.toggle('pulse', !locked && !lever.grabbed && !done());
    face.setAttribute('stroke', done() ? cfg.goal : cfg.shine);   // v cieli rúčka zakryje zelený terč, preto zozelenie jej okraj
    face.setAttribute('stroke-width', done() ? 14 : 7);
  };
  const set = (v) => { lever.value = Math.min(1, Math.max(0, v)); show(); onChange(lever.value); };

  input.on('dragStart', (p) => {
    lever.grabbed = !locked && input.hitZone(cfg.x, y(lever.value), cfg.hit, cfg.hit).contains(p.x, p.y);
    show();
  });
  input.on('drag', (p) => { if (lever.grabbed) set((cfg.bottom - p.y) / (cfg.bottom - cfg.top)); });
  input.on('dragEnd', () => { lever.grabbed = false; show(); });
  addEventListener('resize', place);
  place();
  show();

  lever.at = () => ({ x: cfg.x, y: y(lever.value) });   // rúčka v herných px
  lever.lock = () => { locked = true; lever.grabbed = false; show(); };
  lever.hide = () => { node.style.opacity = '0'; };
  lever.remove = () => { removeEventListener('resize', place); node.remove(); };
  return lever;
}
