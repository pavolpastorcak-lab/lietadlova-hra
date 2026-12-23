// Stav postáv a kufrov v hale (čísla, ktoré mení tween) a ich plochy na obrazovke.
import { bagPoints, hitZone, personPoints, places, screenBox, frameOf } from '../../three/hall/math.js';

/** who = systems/hallPeople.crowd(); station 'bags' = cestujúci už stoja pri páse a majú letenku. */
export function createActors(L, who, station) {
  const spots = places(L, who.people.length, station === 'security' ? 'bags' : station);   // kontrola si ich preloží sama
  const people = spots.map((s, i) => ({
    x: s.x, z: s.z, hop: 0, yaw: 0, ticket: station === 'checkin' ? 0 : 1, smile: 0, grow: 1,
    height: who.people[i].height, home: { x: s.x, z: s.z },
  }));
  const bags = spots.map((s, i) => ({
    x: s.bag.x, y: 0, z: s.bag.z, yaw: ((i % 3) - 1) * 0.12, scale: station === 'security' ? 0 : 1, floor: 0.02, done: false,
    size: who.bags[i].size, home: { x: s.bag.x, z: s.bag.z },
  }));
  return { people, bags };
}

/** Presun na ďalšiu stanicu (a kamerou za nimi). to[i] = { x, z, grow?, bag: {x, z} | null }. Vráti po `ms`. */
export function walk(scene, actors, to, ms, done) {
  const n = actors.people.length, lag = 0.25;
  const run = { t: 0 };
  const moving = [
    ...actors.people.map((a, i) => ({ a, i, from: { ...a.home }, to: to[i] })),
    ...actors.bags.map((a, i) => ({ a, i, from: { ...a.home }, to: to[i].bag })).filter((m) => m.to),
  ];
  scene.tweens.add({
    targets: run, t: 1, duration: ms,
    onUpdate: () => {
      for (const m of moving) {
        const u = Math.min(1, Math.max(0, (run.t - lag * (1 - m.i / Math.max(1, n - 1))) / (1 - lag)));
        const e = u * u * (3 - 2 * u);
        m.a.x = m.from.x + (m.to.x - m.from.x) * e;
        m.a.z = m.from.z + (m.to.z - m.from.z) * e;
        if (m.to.grow) m.a.grow = 1 + (m.to.grow - 1) * e;
        if ('hop' in m.a) { m.a.hop = u > 0 && u < 1 ? Math.abs(Math.sin(u * 22)) * 0.22 : 0; m.a.yaw = u > 0 && u < 1 ? 0.7 : 0; }
      }
    },
    onComplete: () => {
      for (const m of moving) {
        m.a.home = { x: m.to.x, z: m.to.z };
        Object.assign(m.a, m.a.home, m.to.grow && { grow: m.to.grow });
        if ('hop' in m.a) { m.a.hop = 0; m.a.yaw = 0; }
      }
      done();
    },
  });
}

/** Plochy na ťuk v pixeloch okna; keep(i) false = preskočiť (hotový). */
export function zones(cam, w, h, list, points, keep) {
  const { k } = frameOf(w, h);
  return list.map((a, i) => (keep(i) ? hitZone(screenBox(cam, points(a), w, h), k) : null));
}

export const personBox = (a) => personPoints(a.home.x, a.home.z, a.height);
export const bagBox = (a) => bagPoints(a.home.x, 0, a.home.z, a.size);
