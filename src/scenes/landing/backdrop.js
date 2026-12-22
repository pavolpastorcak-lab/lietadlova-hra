import { fxCfg } from '../../ui/fx.js';
import { dim } from '../../ui/daytime.js';

// Pozadie Landing kódom (P1) pre dážď, sneh a noc: rozloženie ako bg_pristatie_den (obloha, tráva, dráha, tráva),
// bez slnka. Slnečný deň a podvečer ostávajú na obrázku. Farby: sprites.json → fx.weather.backdrop.
const num = (v) => Number(v);
const HORIZON = 405, RUNWAY_TOP = 510, RUNWAY_BOTTOM = 718;

// Vlnitá čiara ako od fixky.
function wavy(g, y, width, color) {
  g.lineStyle(width, color, 1).beginPath();
  g.moveTo(-10, y);
  for (let x = 0; x <= 1300; x += 40) g.lineTo(x, y + Math.sin(x / 57) * 4 + Math.sin(x / 23) * 2);
  g.strokePath();
}

function cloud(g, x, y, k, color, outline) {
  const parts = [[-90, 14, 42], [-38, -14, 56], [36, -22, 62], [94, 12, 44], [8, 18, 52]];
  g.fillStyle(outline, 1);
  parts.forEach(([dx, dy, r]) => g.fillCircle(x + dx * k, y + dy * k, r * k + 7));
  g.fillStyle(color, 1);
  parts.forEach(([dx, dy, r]) => g.fillCircle(x + dx * k, y + dy * k, r * k));
}

export function drawBackdrop(scene, wx, time) {
  const c = fxCfg().weather.backdrop, snowGround = num(fxCfg().weather.snow.ground);
  const outline = num(c.outline);
  const sky = num((c.sky[wx] || {})[time] || c.sky.sun.night);
  const tone = (color) => dim(color, time);
  scene.cameras.main.setBackgroundColor(sky);
  const g = scene.add.graphics().setDepth(-10);
  g.fillStyle(sky, 1).fillRect(0, 0, 1280, 800);

  if (wx === 'sun') {   // jasná noc: hviezdy
    let seed = 11;   // stále rovnaké, ale nepravidelné
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 45; i++) g.fillStyle(num(c.star), 0.8).fillCircle(rnd() * 1280, 15 + rnd() * 370, 1.2 + rnd() * 2);
  } else {
    const color = tone(num(c.cloud[wx]));
    [[210, 130, 1], [610, 90, 1.15], [1010, 150, 0.9]].forEach(([x, y, k]) => cloud(g, x, y, k, color, tone(outline)));
  }

  const snow = wx === 'snow';
  const ground = tone(snow ? snowGround : num(c.grass[wx] || c.grass.sun));
  g.fillStyle(ground, 1).fillRect(0, HORIZON, 1280, 800 - HORIZON);
  g.fillStyle(tone(num(c.runway)), 1).fillRect(0, RUNWAY_TOP, 1280, RUNWAY_BOTTOM - RUNWAY_TOP);
  if (snow) {   // jemné záveje
    g.fillStyle(tone(0xffffff), 1);
    for (let i = 0; i < 9; i++) g.fillEllipse(70 + i * 148, i % 2 ? 452 : 478, 120, 26).fillEllipse(20 + i * 160, 772, 150, 28);
  }
  [HORIZON, RUNWAY_TOP, RUNWAY_BOTTOM].forEach((y) => wavy(g, y, 11, outline));

  [0, 230, 470, 710, 960, 1205].forEach((x) => {
    g.fillStyle(tone(num(c.line)), 1).fillRect(x - 40, 590, 150, 30);
    g.lineStyle(8, outline, 1).strokeRect(x - 40, 590, 150, 30);
  });
}
