// Ikona nad terminálom: cestujúci s kuframi čakajú na dokončenie odbavenia (D1c).
// SVG nad plátnom 3D: nestojí žiadne vykreslenie, dotyk prepúšťa (o ťuku rozhoduje Play.tap cez hit).
// Veľkosť na obrazovke je stála. Veľkosť, výška, hojdanie a farby obrázka: data/port/game.json → hud.pending;
// podklad a čiary preberá zo štýlu hry (data/icons.json).

const CSS = `
#port .waiting { position: absolute; left: 0; top: 0; pointer-events: none; visibility: hidden; will-change: transform; }
#port .waiting svg { display: block; width: 100%; height: 100%; overflow: visible; animation: portBob ease-in-out infinite;
  filter: drop-shadow(0 5px 6px rgba(0,0,0,.3)); }
@keyframes portBob { 50% { transform: translateY(var(--bob)); } }`;

const VW = 128, VH = 150, GAP = 10;

// Bublina so šípkou nadol a v nej traja čakajúci, veľký kufor vpredu a menší vedľa.
function drawing(c) {
  const person = (x, y, r, w, fill) => `<path d="M${x - w / 2} 98V${y + r + 17}q0-15 ${w / 2}-15t${w / 2} 15V98z" fill="${fill}"/>`
    + `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.skin}"/>`;
  const bag = (x, y, w, h) => `<path d="M${x + w * 0.28} ${y}v-7h${w * 0.44}v7" fill="none"/>`
    + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${c.case}"/>`
    + `<path d="M${x + w * 0.3} ${y}v${h}M${x + w * 0.7} ${y}v${h}" fill="none"/>`;
  return `<svg viewBox="0 0 ${VW} ${VH}" aria-hidden="true" stroke="${c.line}" stroke-width="3.5" stroke-linejoin="round">`
    + `<path d="M36 4h56a32 32 0 0 1 32 32v44a32 32 0 0 1-32 32h-4L64 146 40 112h-4A32 32 0 0 1 4 80V36A32 32 0 0 1 36 4z" fill="${c.bg}" stroke="${c.edge}" stroke-width="7"/>`
    + `<path d="M47 113h34L64 138z" fill="${c.edge}" stroke="none"/>`
    + person(31, 45, 14, 34, c.people[0])
    + person(98, 49, 13, 32, c.people[2])
    + person(64, 31, 17, 40, c.people[1])
    + bag(48, 71, 34, 33)
    + bag(94, 82, 20, 22)
    + '</svg>';
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createPortIcon(parent, cfg) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const w = cfg.size, h = cfg.size * VH / VW, half = w / 2, top = h + cfg.bob;
  const el = document.createElement('div');
  el.className = 'waiting';
  el.style.width = `${w}px`;
  el.style.height = `${h}px`;
  el.style.setProperty('--bob', `${-cfg.bob}px`);
  el.innerHTML = drawing(cfg);
  el.firstChild.style.animationDuration = `${cfg.bobMs}ms`;
  parent.appendChild(el);

  let box = null;   // { x0, y0, x1, y1 } na obrazovke, null = nie je vidieť
  const hide = () => { box = null; el.style.visibility = 'hidden'; };

  return {
    el, hide,
    get box() { return box; },
    /** Hrot šípky na bod tip; avoid = obdĺžnik lietadla, ktorý nesmie zakryť (inak sa posunie hore alebo vedľa),
     *  keep = ďalšie obdĺžniky (tlačidlo albumu, odznak pilota). */
    place(tip, avoid, keep) {
      const W = innerWidth, H = innerHeight;
      if (tip.x < 0 || tip.x > W || tip.y < 0 || tip.y > H) { hide(); return; }   // terminál je mimo obrazovky
      const cx = clamp(tip.x, half, W - half), cy = clamp(tip.y, top, H);
      const spots = [[cx, cy]];
      if (avoid) {
        spots.push([cx, avoid.y0 - GAP]);
        [avoid.x0 - GAP - half, avoid.x1 + GAP + half].sort((a, b) => Math.abs(a - cx) - Math.abs(b - cx)).forEach((x) => spots.push([x, cy]));
      }
      const kept = [].concat(keep).filter(Boolean);
      // Keby vyšla len na tlačidlo alebo odznak, uhne vedľa neho alebo pod neho.
      kept.forEach((k) => spots.push([clamp(k.x1 + GAP + half, half, W - half), cy], [cx, clamp(k.y1 + GAP + top, top, H)]));
      const clear = (b, x, y) => !b || x + half <= b.x0 || x - half >= b.x1 || y <= b.y0 || y - top >= b.y1;
      const free = (x, y) => clear(avoid, x, y) && kept.every((k) => clear(k, x, y));
      const spot = spots.find(([x, y]) => x >= half && x <= W - half && y >= top && y <= H && free(x, y));
      if (!spot) { hide(); return; }
      const [x, y] = spot;
      box = { x0: x - half, y0: y - top, x1: x + half, y1: y };
      el.style.transform = `translate3d(${x - half}px, ${y - h}px, 0)`;
      el.style.visibility = 'visible';
    },
    hit: (x, y) => !!box && x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1,
  };
}
