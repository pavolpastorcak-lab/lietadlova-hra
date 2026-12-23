// Kto kde stojí na stanici kontroly (D4): majiteľ práve kontrolovaného kufra pri koši, ostatní mimo záberu,
// kufre troch majiteľov na páse. Miesta vychádzajú z rozloženia v herných px (three/hall/xrayMath.js).
import { owners } from '../../systems/xray.js';
import { beltPoint, onFloor } from '../../three/hall/xrayMath.js';
import { PERSON } from '../../three/hall/math.js';

const AWAY = 22;       // tak ďaleko od stredu stanice nie je nikto vidno ani v širokom okne
const ENTRY = -130;    // herné x, z ktorého na pás príde tretí kufor

/** X = data/hall/xray.json, seed = semienko letu, actors = scenes/hall/actors.createActors(). */
export function xraySpots(X, seed, actors) {
  const C = X.camera, L = X.layout, who = owners(seed, actors.people.length);
  const feet = onFloor(C, L.owner.x + L.owner.w / 2, L.owner.y + L.owner.h, 0);
  const owner = { x: feet.x, z: feet.z, grow: (L.owner.h * 0.92 * feet.unit) / (PERSON.h * 1.07) };
  return {
    who, owner,
    people: actors.people.map((a, i) => (i === who[0] ? owner : { x: C.x - AWAY - (i % 4) * 0.8, z: feet.z + (i % 3) * 1.4, grow: 1 })),
    wait: (k) => beltPoint(C, L, k < L.wait.length ? L.wait[k] : ENTRY),
    tunnel: beltPoint(C, L, L.tunnel.x + L.tunnel.w / 2),
    exit: beltPoint(C, L, L.exit),
    away: C.x + AWAY,
  };
}

export const onBelt = (bag, p) => Object.assign(bag, { x: p.x, y: p.y, z: p.z, floor: p.y + 0.02, yaw: 0 });

/** Kufre troch majiteľov položí na pás (ostatné ostanú za prvým pásom) a vráti, kam majú dôjsť cestujúci. */
export function arrive(actors, spots) {
  actors.bags.forEach((b, i) => {
    const k = spots.who.indexOf(i);
    b.scale = k >= 0 && k <= spots.who.length - 2 ? 1 : 0;
    if (k >= 0) onBelt(b, spots.wait(k));
  });
  return spots.people.map((p) => ({ x: p.x, z: p.z, grow: p.grow, bag: null }));
}

/** Cestujúci hneď na svojich miestach (po príchode aj pri návrate rovno na kontrolu). */
export function snap(actors, spots) {
  actors.people.forEach((a, i) => {
    const p = spots.people[i];
    Object.assign(a, { x: p.x, z: p.z, home: { x: p.x, z: p.z }, grow: p.grow, hop: 0, yaw: 0, ticket: 1, smile: 0 });
  });
}
