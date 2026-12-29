// Dráha lietadla a kamera 3D pristátia, čisté (bez Three, testuje tests/landing3d.test.mjs). Jednotky letiska, lietadlo letí na
// +x nad osou dráhy, d = odchýlka na +z (vpravo). Čísla v data/port/landing.json. Kreslenie kamery: takeoff/math.js (camPose).
import { clamp01, smooth } from '../takeoff/math.js';
import { bonus, drift, inGreen, startTry, verdict } from './guide.js';

const STEP = 1 / 120;   // pohyb po krokoch: rovnaká dráha pri každej dĺžke snímky
const lerp = (a, b, t) => a + (b - a) * t;
const near = (v, to, tau, dt) => v + (to - v) * (1 - Math.exp(-dt / tau));

/** Cesta na stojisko: po pojazdovej zo strany +x, oblúk doprava, rovno na miesto. s = prejdená dráha. */
export function taxiPath(S, taxiZ, pad, from, stopZ) {
  const R = S.turnR, a = from - R, arc = R * Math.PI / 2, b = taxiZ - R - stopZ, length = a + arc + b;
  return {
    length, bend: a, straight: a + arc,
    at(s) {
      if (s < a) return { x: pad + from - s, z: taxiZ, yaw: Math.PI * 1.5 };
      if (s < a + arc) { const u = (s - a) / R; return { x: pad + R - R * Math.sin(u), z: taxiZ - R + R * Math.cos(u), yaw: Math.PI * 1.5 - u }; }
      return { x: pad, z: taxiZ - R - (s - a - arc), yaw: Math.PI };
    },
  };
}

/**
 * Pohyb lietadla. phase: 'approach' → 'flare' → 'roll' → 'stand' → 'leave' → 'taxi' → 'parked', pri zlom pokuse 'around'
 * a znova 'approach'. opt = { level (vietor 0..2), gearFixed, runwayZ, taxiZ, rnd }. Udalosti (events) si scéna vyberie po kroku:
 * ask, repeat, extend, decide, around, cloud, touch, parked.
 * Klapky a kolesá sú povinné: prvé dva pokusy sa nič samo nevysunie, posledný po autoSec. covered = tlačidlo sa nedá
 * stlačiť (oblak), výzva počká. urge 0..2 = ako výrazne tlačidlo bliká.
 */
export function createRun(cfg, opt) {
  const A = cfg.approach, P = cfg.parts, G = cfg.around, B = cfg.brake, S = cfg.stands, rnd = opt.rnd || Math.random;
  const sec = (A.xDecide - A.x0) / A.v, slope = (A.yDecide - A.y0) / (A.xDecide - A.x0), flareSec = A.flareDist / A.v;
  const o = {
    phase: 'approach', attempt: 0, level: opt.level, t: 0, x: A.x0, y: A.y0, z: 0, v: A.v, pitch: A.pitch, bank: 0, yaw: Math.PI / 2,
    flap: 0, gear: opt.gearFixed ? 1 : 0, ask: null, asked: 0, urge: 0, repeated: false, covered: false, gearFrom: P.gearAt,
    out: { flaps: false, gear: !!opt.gearFixed }, idle: 0, hint: 0, s: 0,
    good: false, smiles: 0, perfect: false, wheel: 0, events: [], sec, flareSec, ...startTry(cfg, 0, rnd),
  };
  let rest = 0, d0 = 0, vy = 0, turn = 0, path = null, along = 0;
  const say = (type, more = {}) => o.events.push({ type, ...more });
  const go = (phase) => { o.phase = phase; o.t = 0; };

  const out = (part) => {
    o.out[part] = true;
    say('extend', { part });
    if (part === 'flaps') o.gearFrom = Math.max(o.gearFrom, o.t + P.nextSec);   // kolesá až chvíľu po klapkách
  };
  // Vždy jedno tlačidlo: najprv klapky, potom kolesá. Výzva sa raz zopakuje, keď ju stihne dopovedať.
  const parts = (dt) => {
    if (o.ask) {
      o.asked += dt;
      o.urge = Math.min(2, o.attempt + Math.floor(o.asked / P.urgeSec));
      const auto = cfg.tries[o.attempt].autoSec;
      if (auto && o.asked >= auto) o.extend();
      else if (!o.repeated && o.asked >= P.repeatSec && sec - o.t >= P.askMinSec) { o.repeated = true; say('repeat', { part: o.ask }); }
      return;
    }
    const next = !o.out.flaps ? 'flaps' : !o.out.gear ? 'gear' : null;
    if (!next || o.covered || o.t < (next === 'flaps' ? P.flapsAt : o.gearFrom)) return;
    Object.assign(o, { ask: next, asked: 0, repeated: false, urge: Math.min(2, o.attempt) });
    say('ask', { part: next, quiet: sec - o.t < P.askMinSec });
  };
  const moving = (dt) => {
    if (o.out.flaps) o.flap = Math.min(1, o.flap + dt / P.moveSec);
    if (o.out.gear) o.gear = Math.min(1, o.gear + dt / P.moveSec);
  };

  const approach = (dt) => {
    drift(cfg, o, o.level, o.s, dt);
    o.x = A.x0 + A.v * o.t;
    o.y = A.y0 + slope * (o.x - A.x0);
    o.good = inGreen(cfg, o);
    o.idle = o.s ? 0 : o.idle + dt;
    o.hint = !o.good && o.idle >= cfg.steer.hintSec ? -Math.sign(o.d) : 0;
    const k = o.vd / cfg.steer.v;
    o.bank = near(o.bank, k * cfg.steer.bank, 0.18, dt);
    o.yaw = Math.PI / 2 - k * cfg.steer.yaw;
    o.pitch = near(o.pitch, A.pitch, 0.3, dt);
    parts(dt);
    if (o.t < sec) return;
    Object.assign(o, { ask: null, urge: 0, hint: 0 });
    if (o.attempt >= cfg.tries.length - 1) for (const part of ['flaps', 'gear']) if (!o.out[part]) out(part);   // posledný pokus vyjde vždy
    const why = verdict(cfg, o), ok = !why;
    say('decide', { ok, d: o.d, why });
    if (ok) { const b = bonus(cfg, o); o.smiles = b.smiles; o.perfect = b.perfect; d0 = o.d; go('flare'); } else { vy = slope * A.v; turn = 0; say('around', { why }); go('around'); }
  };

  const flare = (dt) => {
    const u = clamp01(o.t / flareSec), m = slope * A.flareDist;
    o.x = A.xDecide + A.flareDist * u;
    o.y = Math.max(0, A.yDecide * (2 * u ** 3 - 3 * u * u + 1) + m * (u ** 3 - 2 * u * u + u) - 0.03 * A.flareDist * (u ** 3 - u * u));
    o.d = d0 * (1 - smooth(u / 0.8));
    o.bank = near(o.bank, 0, 0.3, dt);
    o.yaw = near(o.yaw, Math.PI / 2, 0.3, dt);
    o.pitch = lerp(A.pitch, A.flarePitch, smooth(u * 1.4));
    if (u >= 1) { o.y = o.d = o.bank = 0; o.yaw = Math.PI / 2; say('touch', { smiles: o.smiles, perfect: o.perfect }); go('roll'); }
  };

  const around = (dt) => {
    vy = near(vy, G.climb, G.climbTau, dt);
    o.v = near(o.v, G.v, G.vTau, dt);
    const k = smooth((o.t - G.turnAt) / 0.9);
    turn += G.turn * k * dt;
    o.x += o.v * Math.cos(turn) * dt;
    o.d += o.v * Math.sin(turn) * dt;
    o.y += vy * dt;
    o.yaw = Math.PI / 2 - turn;
    o.bank = near(o.bank, k * G.bank, 0.35, dt);
    o.pitch = near(o.pitch, G.pitch, 0.4, dt);
    if (o.t >= G.cloudAt && o.t - dt < G.cloudAt) say('cloud');
  };

  const roll = (dt, speed) => {
    o.v = near(o.v, Math.min(speed * B.v, B.k * Math.max(0, B.xLimit - o.x)), 0.12, dt);
    o.x += o.v * dt;
    o.pitch = A.flarePitch * (1 - smooth(o.t / 0.7));
  };

  const taxi = (dt) => {
    const cap = along > path.bend - 6 && along < path.straight ? S.turnV : S.v;
    o.v = near(o.v, Math.min(cap, Math.sqrt(2 * S.slow * Math.max(0, path.length - along)) + 0.5), 0.12, dt);
    along = Math.min(path.length, along + o.v * dt);
    const q = path.at(along);
    Object.assign(o, { x: q.x, d: q.z - opt.runwayZ, yaw: q.yaw });
    if (along >= path.length) { o.v = 0; say('parked'); go('parked'); }
  };

  const move = (dt, speed) => {
    o.t += dt;
    moving(dt);
    o.wheel += dt;
    if (o.phase === 'approach') approach(dt);
    else if (o.phase === 'flare') flare(dt);
    else if (o.phase === 'around') around(dt);
    else if (o.phase === 'roll') roll(dt, speed);
    else if (o.phase === 'stand') { o.v = near(o.v, 0, 0.2, dt); o.x += o.v * dt; o.pitch = near(o.pitch, 0, 0.2, dt); }
    else if (o.phase === 'leave') {
      o.v = near(o.v, S.leaveV, 0.5, dt);
      o.x += o.v * dt;
      if (o.t >= S.leaveSec) go('taxi');
    } else if (o.phase === 'taxi') taxi(dt);
  };

  /** dt v sekundách, s = šípka, speed = rýchlosť 1..0 z pravidiel brzdenia. */
  o.step = (dt, s = 0, speed = 1) => {
    o.s = s;
    rest += dt;
    while (rest >= STEP) { rest -= STEP; move(STEP, speed); }
  };
  /** Klapky alebo kolesá, na ktoré sa práve pýta tlačidlo. */
  o.extend = () => {
    const part = o.ask;
    if (!part) return;
    o.ask = null;
    o.urge = 0;
    out(part);
  };
  o.touch = () => { o.idle = 0; o.hint = 0; };
  /** Ďalší pokus zo začiatku priblíženia (pod oblakom). Čo je vysunuté, ostane. */
  o.again = () => {
    o.attempt = Math.min(cfg.tries.length - 1, o.attempt + 1);
    Object.assign(o, startTry(cfg, o.attempt, rnd), { x: A.x0, y: A.y0, v: A.v, pitch: A.pitch, bank: 0, yaw: Math.PI / 2, idle: 0, hint: 0, ask: null, urge: 0, gearFrom: o.out.flaps ? P.flapsAt : P.gearAt });
    go('approach');
  };
  /** Lietadlo zastalo na dráhe. */
  o.stop = () => go('stand');
  /** Na stojisko č. i; plane = { length, mid (stred lietadla od podvozku) }, width = šírka okna v herných px (príde spoza okraja). */
  o.toStand = (i, plane, width = 1280) => {
    path = taxiPath(S, opt.taxiZ, S.xs[i], width / 2 * cfg.camera.park.size * S.edge + plane.length / 2 + 3, S.z + plane.mid);
    along = 0;
    go('leave');
  };
  return o;
}

const mix = (a, b, t) => ({
  ...Object.fromEntries(['yaw', 'pitch', 'size', 'x', 'y', 'low'].map((k) => [k, lerp(a[k], b[k], t)])), at: a.at.map((v, i) => lerp(v, b.at[i], t)),
});

/** Zábery: size = jednotiek na herný px, at = bod sveta v hernom bode x, y; low = 1: y sa meria od spodku okna. plane = { length, span }, ground = výška betónu. */
export function shots(cfg, run, plane, runwayZ, ground, pad = 0) {
  const c = cfg.camera, a = c.approach, r = c.roll, s = c.stands, p = c.park;
  return {
    approach: { yaw: -Math.PI / 2, pitch: a.pitch, size: plane.span / (a.len + a.lenBySpan * plane.span), x: a.x, y: a.y, low: 0, at: [run.x, ground + run.y + c.up, runwayZ + run.d * c.follow] },
    roll: { yaw: r.yaw, pitch: r.pitch, size: plane.length / r.len, x: r.x, y: r.y, low: 0, at: [run.x + r.ahead, ground + run.y + c.up, runwayZ] },
    stands: { yaw: 0, pitch: s.pitch, size: s.size, x: s.x, y: s.y, low: 0, at: s.at },
    park: { yaw: 0, pitch: p.pitch, size: p.size, x: p.x, y: p.y, low: 1, at: [cfg.stands.xs[pad], 0, p.z] },
  };
}

/** Kamera medzi zábermi. state = { name, from, t } vedie stage, t = sekundy od začiatku prechodu. */
export function blend(cfg, from, to, name, t) {
  const c = cfg.camera, sec = { roll: c.toRollSec, stands: c.toStandsSec, park: c.toParkSec }[name] || 0;
  return from && t < sec ? mix(from, to, smooth(t / sec)) : to;
}
export const shotName = (phase) => ({ approach: 'approach', flare: 'approach', around: 'approach', roll: 'roll', stand: 'stands' })[phase] || 'park';

/** Vstup pre camPose z takeoff/math.js v okne w × h. */
export const poseArgs = (shot, w, h) => [{ camera: { up: 0 } },
  { yaw: shot.yaw, pitch: shot.pitch, len: 1, x: shot.x, y: shot.y + shot.low * (h / Math.min(w / 1280, h / 800) - 800) / 2, ahead: 0 }, { x: shot.at[0], y: shot.at[1], z: shot.at[2] }, shot.size];
