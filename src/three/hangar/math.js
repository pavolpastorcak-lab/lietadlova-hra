// Hangár bez Three: kontrola dát, obrys lietadla pri točení, kamera, voľná plocha medzi HUD a otáčanie prstom.
// Berie z neho kreslenie (view.js), scéna aj Node test. Čísla: data/port/hangar.json.
import { basis, frameOf, screenBox } from '../hall/math.js';

/** Overí to, bez čoho by sa hangár nedal postaviť alebo ovládať. Vyhodí chybu s menom chýbajúcej veci. */
export function check(cfg) {
  const need = (ok, what) => { if (!ok) throw new Error(`data/port/hangar.json: chýba alebo je zlé "${what}"`); };
  const nums = (o, name, keys) => keys.forEach((k) => need(Number.isFinite(o?.[k]), `${name}.${k}`));
  const texts = (o, name, keys) => keys.forEach((k) => need(typeof o?.[k] === 'string' && o[k], `${name}.${k}`));
  nums(cfg?.camera, 'camera', ['pitch', 'fov', 'sizeKeep', 'lookY', 'near', 'far']);
  nums(cfg.turn, 'turn', ['start', 'auto', 'idleSec', 'tau', 'ease', 'perPx', 'maxVel']);
  nums(cfg.switch, 'switch', ['ms', 'pop', 'jump']);
  nums(cfg.timing, 'timing', ['selectMs', 'buyMs', 'leaveMs']);
  nums(cfg.light, 'light', ['sunI', 'hemiI']);
  need(cfg.light.dir?.length === 3, 'light.dir');
  nums(cfg.plane, 'plane', ['shininess']);
  nums(cfg.shadow, 'shadow', ['opacity']);
  const R = cfg.room;
  nums(R, 'room', ['refDist', 'half', 'back', 'front', 'height']);
  nums(R.door, 'room.door', ['w', 'h']);
  texts(R.colors, 'room.colors', ['floor', 'joint', 'spot', 'wall', 'wallSide', 'plinth', 'frame', 'frameDark', 'ceiling', 'beam', 'lamp', 'glass', 'trim']);
  nums(R.spot, 'room.spot', ['r', 'width']);
  nums(R.joints, 'room.joints', ['every', 'width']);
  need(R.joints.every > 0, 'room.joints.every');
  need(Array.isArray(R.windows?.z) && Array.isArray(R.beams?.lampX) && R.beams.every > 0, 'room.windows/beams');
  texts(cfg.outside, 'outside', ['grass', 'hill', 'runway', 'line', 'cloud']);
  need(cfg.outside.sky?.length === 2 && Array.isArray(cfg.outside.clouds) && Array.isArray(cfg.outside.hills) && Number.isFinite(cfg.outside.z), 'outside');
  need(cfg.props?.colors && Array.isArray(cfg.props.list), 'props');
  const L = cfg.layout;
  nums(L?.stage, 'layout.stage', ['top', 'bottom', 'side']);
  nums(L.home, 'layout.home', ['x', 'y', 'icon', 'hit']);
  nums(L.cards, 'layout.cards', ['x', 'y', 'w', 'h', 'gap']);
  nums(L.panels, 'layout.panels', ['y', 'h']);
  for (const kind of ['capacity', 'range', 'engine']) nums(L.panels[kind], `layout.panels.${kind}`, ['x', 'w']);
  nums(L.gate, 'layout.gate', ['x', 'y', 'w', 'h', 'icon']);
  nums(L.buy, 'layout.buy', ['x', 'y', 'w', 'h']);
  nums(cfg.thumb, 'thumb', ['w', 'h', 'yaw', 'lift', 'dist']);
  nums(cfg.seats, 'seats', ['art']);
}

/** Obrys lietadla pri točení okolo zvislej osi: pre každú výšku najväčší polomer. parts = [{ array, off }], mid = os pozdĺž lietadla. */
export function hull(parts, mid, step = 0.3) {
  const rings = new Map();
  for (const { array, off = [0, 0, 0] } of parts) {
    for (let i = 0; i < array.length; i += 3) {
      const y = array[i + 1] + off[1];
      const r = Math.hypot(array[i] + off[0], array[i + 2] + off[2] - mid);
      const key = Math.round(y / step);
      const have = rings.get(key);
      if (!have || r > have.r) rings.set(key, { r, y });
    }
  }
  return [...rings.values()];
}

/** Body obrysu dookola: z nich sa počíta kamera, takže lietadlo sa zmestí pri každom natočení. */
export const ringPoints = (rings, n = 36) => rings.flatMap(({ r, y }) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2, out = r / Math.cos(Math.PI / n);   // mnohouholník opísaný kružnici
  return [Math.cos(a) * out, y, Math.sin(a) * out];
}));

/** Voľná plocha okna medzi panelmi (pri dolnom okraji) a kartami, domovom a mincami (tie dva sedia v ráme hry). */
export function stageArea(layout, w, h) {
  const f = frameOf(w, h), k = f.k, s = layout.stage;
  return { x0: s.side * k, y0: f.y + s.top * k, x1: w - s.side * k, y1: h - (800 - s.bottom) * k };
}

/** Kde v okne leží HUD: karty hore, panely a tlačidlá dole, domov a mince ako v ostatných scénach. */
export function hudBoxes(layout, counter, w, h) {
  const f = frameOf(w, h), k = f.k;
  const box = (x, y, bw, bh, top) => ({
    x0: f.x + (x - bw / 2) * k, x1: f.x + (x + bw / 2) * k,
    y0: top + (y - bh / 2) * k, y1: top + (y + bh / 2) * k,
  });
  const bottom = h - 800 * k, C = layout.cards, P = layout.panels, H = layout.home, G = layout.gate, B = layout.buy;
  return {
    cards: box(C.x, C.y, 3 * C.w + 2 * C.gap, C.h, 0),
    capacity: box(P.capacity.x, P.y, P.capacity.w, P.h, bottom),
    range: box(P.range.x, P.y, P.range.w, P.h, bottom),
    engine: box(P.engine.x, P.y, P.engine.w, P.h, bottom),
    gate: box(G.x, G.y, G.w, G.h, bottom),
    buy: box(B.x, B.y, B.w, B.h, bottom),
    home: box(H.x, H.y, H.hit, H.hit, f.y),
    coins: box(counter.x + counter.w / 2, counter.y + counter.h / 2, counter.w, counter.h, f.y),
  };
}

// Kamera v danej vzdialenosti s obrysom vystredeným vo voľnej ploche; fits = či sa do nej zmestil.
function aim(points, view, dist, w, h, area) {
  const cam = { tx: 0, ty: view.lookY, tz: 0, dist, pitch: view.pitch, fov: view.fov };
  for (let i = 0; i < 7; i++) {
    const box = screenBox(cam, points, w, h), b = basis(cam), per = (dist * b.tan) / (h / 2);
    const dy = (box.y0 + box.y1 - area.y0 - area.y1) / 2;
    cam.tx += ((box.x0 + box.x1 - area.x0 - area.x1) / 2) * per;
    cam.ty -= dy * per * b.up[1];
    cam.tz -= dy * per * b.up[2];
  }
  const box = screenBox(cam, points, w, h);
  return { cam, fits: box.x1 - box.x0 <= area.x1 - area.x0 + 0.5 && box.y1 - box.y0 <= area.y1 - area.y0 + 0.5 };
}

function nearest(points, view, w, h, area) {
  let near = 10, far = 600;
  for (let i = 0; i < 20; i++) {
    const m = (near + far) / 2;
    if (aim(points, view, m, w, h, area).fits) far = m; else near = m;
  }
  return far;
}

/**
 * Zábery pre všetky lietadlá: najväčšie čo najbližšie, menšie o kúsok ďalej, než by sa dalo
 * (sizeKeep 0 = každé cez celú plochu, 1 = všetky z rovnakej diaľky), aby bolo poznať, ktoré je väčšie.
 */
export function shots(sets, view, w, h, area) {
  const best = sets.map((points) => nearest(points, view, w, h, area));
  const max = Math.max(...best);
  return sets.map((points, i) => aim(points, view, best[i] + (max - best[i]) * view.sizeKeep, w, h, area).cam);
}

export const mixCam = (a, b, t) => Object.fromEntries(Object.keys(b).map((k) => [k, a[k] + (b[k] - a[k]) * t]));

// --- otáčanie: ťahom prstom, po pustení dobehne, po chvíli sa zase pomaly točí samo ---

export const newSpin = (turn) => ({ yaw: turn.start, vel: turn.auto, idle: turn.idleSec, held: false });

/** dx = posun prsta v herných px, dt = sekundy od predošlého posunu. */
export function dragSpin(s, dx, dt, turn) {
  const da = dx * turn.perPx;
  s.yaw += da;
  const v = da / Math.max(dt, 0.016);
  s.vel = Math.max(-turn.maxVel, Math.min(turn.maxVel, v));
  s.idle = 0;
}

export function stepSpin(s, dt, turn) {
  if (s.held) { s.vel *= Math.exp(-dt * 8); return s.yaw; }   // prst stojí: po pustení sa nerozletí
  s.idle += dt;
  if (s.idle < turn.idleSec) s.vel *= Math.exp(-dt / turn.tau);
  else s.vel += (turn.auto - s.vel) * (1 - Math.exp(-dt * turn.ease));
  s.yaw += s.vel * dt;
  return s.yaw;
}
