// Dráha lietadla a kamera 3D vzletu, čisté (bez Three, testuje tests/takeoff3d.test.mjs). Jednotky letiska, lietadlo letí
// na +x po osi dráhy. Čísla v data/port/takeoff.json. Rýchlosť 0..1 a chvíľu vzletu určujú pravidlá (scenes/takeoff/rules.js).
// Uhly kamery ako three/camera.js: yaw 0 = zboku z +z, záporný = zozadu (v lete je to naopak).

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const smooth = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const STEP = 1 / 120;   // pohyb po krokoch: rovnaká dráha pri každej dĺžke snímky

/**
 * Pohyb lietadla. phase: 'roll' (pred rozhodnutím) → 'run' (dorozbeh a zdvihnutie nosa) → 'climb'.
 * x = po dráhe, y = výška nad zemou, pitch = nos hore, gear = 1 vysunutý … 0 zatiahnutý, t = sekundy v tejto fáze.
 */
export function createRun(cfg) {
  const R = cfg.run, C = cfg.climb;
  const o = { x: R.x0, v: 0, y: 0, pitch: 0, gear: 1, t: 0, phase: 'roll', runSec: 0 };
  let from = 0, acc = 0, rest = 0;

  const roll = (dt, full, speed) => {
    // Pod plným plynom lietadlo len popolezie po začiatku dráhy; brzda na xLimit ho nikdy nepustí ďalej.
    const creep = o.x < R.creepTo ? R.creep * speed * (R.creepTo - o.x) / (R.creepTo - R.x0) : 0;
    const cap = R.brake * Math.max(0, R.xLimit - o.x);
    const want = Math.min(full ? R.vmax * speed * speed : creep, cap);
    o.v = Math.max(0, Math.min(cap, o.v + (want - o.v) * (1 - Math.exp(-dt / R.tau))));
    o.x += o.v * dt;
  };

  const move = (dt, full, speed) => {
    o.t += dt;
    if (o.phase === 'roll') { roll(dt, full, speed); return; }
    if (o.phase === 'run') {
      const t = Math.min(o.t, o.runSec), v = from + acc * t;
      o.x += (o.v + v) / 2 * dt;
      o.v = v;
      o.pitch = R.noseUp * smooth((o.t - (o.runSec - R.rotateSec)) / R.rotateSec);
      if (o.t >= o.runSec) { o.phase = 'climb'; o.t -= o.runSec; }
      return;
    }
    const u = clamp01(o.t / C.sec);
    o.x += R.vLift * dt;
    o.y = C.height * u ** 1.7;
    o.pitch = lerp(R.noseUp, C.pitch, smooth(u * 3)) * (1 - 0.5 * smooth((u - 0.6) / 0.4));
    o.gear = 1 - clamp01((o.t - C.gearAt) / C.gearSec);
  };

  /** dt v sekundách, full = páka na plnom (≥ fullAt), speed 0..1 z pravidiel. */
  o.step = (dt, full, speed) => {
    rest += dt;
    while (rest >= STEP) { rest -= STEP; move(STEP, full, speed); }
  };
  /** Pravidlá povedali vzlet: zvyšok rozbehu sa dohrá sám. */
  o.decide = () => {
    if (o.phase !== 'roll') return;
    from = o.v;
    acc = (R.vLift ** 2 - from ** 2) / (2 * R.dist);
    o.runSec = 2 * R.dist / (from + R.vLift);
    o.phase = 'run';
    o.t = 0;
  };
  return o;
}

const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k], b[k], t)]));

/** Záber kamery podľa fázy: { yaw, pitch, len (dĺžka lietadla na obraze v herných px), x, y (herný bod), ahead }. */
export function camShot(cfg, run) {
  const c = cfg.camera;
  if (run.phase === 'roll') return c.start;
  if (run.phase === 'run') return mix(c.start, c.liftoff, smooth(run.t / c.toLiftSec));
  const lifted = mix(c.start, c.liftoff, smooth(run.runSec / c.toLiftSec));   // dorozbeh mohol byť kratší než prechod
  return mix(lifted, c.end, smooth(run.t / cfg.climb.sec));
}

/**
 * Kamera v okne w×h. at = { x, y, z } lietadla (bod pod hlavným podvozkom), length = dĺžka lietadla, fov = zvislý v stupňoch.
 * Vráti polohu, cieľ a posun obrazu pre setViewOffset; herné px sú ako plátno Phaseru (1280×800, FIT na stred).
 */
export function camPose(cfg, shot, at, length, fov, w, h) {
  const k = Math.min(w / 1280, h / 800), tan = Math.tan(fov * Math.PI / 360);
  const dist = length * (h / k) / (2 * tan * shot.len);
  const target = [at.x + shot.ahead, at.y + cfg.camera.up, at.z];
  const back = [Math.sin(shot.yaw) * Math.cos(shot.pitch), Math.sin(shot.pitch), Math.cos(shot.yaw) * Math.cos(shot.pitch)];
  const pos = target.map((v, i) => v + back[i] * dist);
  return { pos, target, back, dist, tan, k, w, h, offX: -(shot.x - 640) * k, offY: -(shot.y - 400) * k, right: [Math.cos(shot.yaw), 0, -Math.sin(shot.yaw)] };
}

const up = ({ back: b, right: r }) => [b[1] * r[2] - b[2] * r[1], b[2] * r[0] - b[0] * r[2], b[0] * r[1] - b[1] * r[0]];

/** Bod sveta → pixel okna [sx, sy] (rovnako, ako ho nakreslí kamera). */
export function toWindow(pose, p) {
  const r = p.map((v, i) => v - pose.pos[i]), dot = (a) => a[0] * r[0] + a[1] * r[1] + a[2] * r[2];
  const per = (pose.h / 2) / (-dot(pose.back) * pose.tan);
  return [pose.w / 2 - pose.offX + dot(pose.right) * per, pose.h / 2 - pose.offY - dot(up(pose)) * per];
}

/** Pixel okna → herné px. */
export const toGame = (pose, [sx, sy]) => [(sx - pose.w / 2) / pose.k + 640, (sy - pose.h / 2) / pose.k + 400];

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mixColor = (a, b, t) => { const B = hex(b); return `#${hex(a).map((v, i) => Math.round(v + (B[i] - v) * clamp01(t)).toString(16).padStart(2, '0')).join('')}`; };

/** Farba oblaku podľa oblohy letiska: počasie a noc 0..1 (uniforms.night: 0,6 = západ slnka, 1 = noc). */
export function cloudColor(C, weather, night) {
  const base = weather === 'rain' ? C.rain : weather === 'snow' ? C.snow : C.clear;
  const dusk = mixColor(base, C.dusk, base === C.clear ? 1 : 0.4);
  return night <= 0.6 ? mixColor(base, dusk, night / 0.6) : mixColor(dusk, C.night, (night - 0.6) / 0.4);
}
