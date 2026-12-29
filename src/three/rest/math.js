// Prestávka na nočnom letisku (H3): čistá geometria bez kreslenia. Spiace lietadlo na domácom stojisku, nízky pevný
// záber pre veľkosť okna, plocha na ťuk a miesto mesiaca a slnka. Čísla: data/port/rest.json.
// Kreslí stage.js, hrá scenes/Rest3d.js, overuje tests/rest3d.test.mjs.
import { GROUND, frameShot, hitBox } from '../boarding/math.js';
import { atScreen } from '../arrival/math.js';

export function check(cfg) {
  const need = (ok, what) => { if (!ok) throw new Error(`data/port/rest.json: chýba alebo je zlé "${what}"`); };
  const nums = (o, name, keys) => keys.forEach((k) => need(Number.isFinite(o?.[k]), `${name}.${k}`));
  nums(cfg, 'rest', ['nightFps', 'skyDepth', 'lift']);
  need(cfg.nightFps > 0, 'nightFps');
  nums(cfg.camera, 'camera', ['yaw', 'pitch']);
  nums(cfg.camera.safe, 'camera.safe', ['top', 'side', 'bottom']);
  nums(cfg.moon, 'moon', ['x', 'y', 'r']);
  nums(cfg.sun, 'sun', ['x', 'fromY', 'toY', 'r']);
  ['color', 'glow'].forEach((k) => need(typeof cfg.moon[k] === 'string' && typeof cfg.sun[k] === 'string', `moon/sun.${k}`));
  need(typeof cfg.moon.spot === 'string', 'moon.spot');
  nums(cfg.hop, 'hop', ['height', 'ms', 'roll']);
  nums(cfg.precip, 'precip', ['count', 'alpha']);
  nums(cfg.budget, 'budget', ['calls', 'reserve', 'triangles']);
  need(Array.isArray(cfg.budget.hide), 'budget.hide');
}

/** Obrys lietadla na domácom stojisku (nos na sever): nos, chvost, kýlovka, konce krídel, kolesá a strecha kabíny. */
export function planePoints(P, stand) {
  const cy = P.gear + P.radius * P.squash, { x, noseZ } = stand, L = P.length;
  const wz = noseZ + L * P.wing.at + 2;
  return [
    [x, cy, noseZ], [x, cy, noseZ + L], [x, cy + P.radius + P.fin.height, noseZ + L],
    [x - P.wing.span / 2, cy, wz], [x + P.wing.span / 2, cy, wz],
    [x, GROUND, noseZ + L * 0.2], [x, GROUND, noseZ + L * 0.6], [x, cy + P.radius * P.squash, noseZ + L * 0.25],
  ];
}

/** Pevný záber: celé lietadlo v dolnej časti okna, nad ním obloha. */
export const restShot = (P, stand, cfg, fov, w, h) => frameShot(planePoints(P, stand), cfg, fov, w, h);

/** Plocha na ťuk lietadla v herných px (stred a rozmer). */
export const planeZone = (shot, P, stand, w, h) => hitBox(shot, planePoints(P, stand), w, h);

/** Kotúč na oblohe: stred a polomer vo svete pre stred (x, y) a polomer r v herných px, ďaleko za letiskom. */
export function skyDisc(shot, x, y, r, depth, w, h) {
  const pos = atScreen(shot, x, y, depth, w, h), edge = atScreen(shot, x + r, y, depth, w, h);
  return { pos, radius: Math.hypot(edge[0] - pos[0], edge[1] - pos[1], edge[2] - pos[2]) };
}
