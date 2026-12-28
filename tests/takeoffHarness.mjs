// Starý vzlet bez prehliadača: skutočný update() zo src/scenes/Takeoff.js nad zástupnou scénou. Záznam z v71
// (tests/data/takeoff-v71.json) vznikol pred oddelením pravidiel do scenes/takeoff/rules.js. Záznam znova:
// node tests/takeoffHarness.mjs --zaznam (len keď sa pravidlá vzletu menia zámerne).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
export const RECORD = new URL('./data/takeoff-v71.json', import.meta.url);
export const CFG = JSON.parse(readFileSync(new URL('data/airport.json', ROOT), 'utf8')).takeoff;

// Priebehy páky: [meno, plyn(snímka), delta(snímka) v ms, počet snímok]
const F = 1000 / 60;
export const CASES = [
  ['plny', () => 1, () => F, 240],
  ['polovica', () => 0.5, () => F, 240],
  ['tahy', (i) => Math.min(1, i / 90) * (i % 160 < 110 ? 1 : 0.2), () => F, 480],
  ['tuk-093', (i) => (i < 150 ? 0.9 : 0.93), () => F, 240],
  ['nerovne', (i) => (i < 20 ? 0.6 : 1), (i) => [7, 33, 16, 50, 12][i % 5], 200],
];

/** Odohrá jeden priebeh na starom (alebo novom) Takeoff.update: rýchlosť, motor, lietadlo a snímka odlepenia. */
export async function fly([, gas, delta, frames]) {
  Object.assign(globalThis, { window: globalThis, location: { search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
  globalThis.Phaser ||= { Scene: class {} };
  const { default: Takeoff } = await import(new URL('src/scenes/Takeoff.js', ROOT).href);
  const out = { speed: [], rate: [], x: [], y: [], lift: -1 };
  const scene = {
    cfg: CFG, speed: 0, throttle: 0, state: 'roll', groundY: 500, plane: { x: 200, y: 500 }, marks: [],
    wx: { update() {} }, engine: { setRate: (r) => out.rate.push(r) },
    liftOff() { this.state = 'lift'; },
  };
  let time = 0;
  for (let i = 0; i < frames; i++) {
    scene.throttle = gas(i);
    time += delta(i);
    Takeoff.prototype.update.call(scene, time, delta(i));
    out.speed.push(scene.speed);
    out.x.push(scene.plane.x);
    out.y.push(scene.plane.y);
    if (out.lift < 0 && scene.state === 'lift') out.lift = i;
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes('--zaznam')) {
  const all = {};
  for (const c of CASES) all[c[0]] = await fly(c);
  writeFileSync(RECORD, JSON.stringify(all));
  console.log(Object.entries(all).map(([k, v]) => `${k}: odlepenie na snímke ${v.lift}`).join('\n'));
}
