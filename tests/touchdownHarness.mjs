// Staré brzdenie bez prehliadača: skutočný update() zo src/scenes/Touchdown.js nad zástupnou scénou. Záznam z v72
// (tests/data/touchdown-v72.json) vznikol pred oddelením pravidiel do scenes/touchdown/rules.js. Záznam znova:
// node tests/touchdownHarness.mjs --zaznam (len keď sa pravidlá brzdenia menia zámerne).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
export const RECORD = new URL('./data/touchdown-v72.json', import.meta.url);
export const CFG = JSON.parse(readFileSync(new URL('data/airport.json', ROOT), 'utf8')).landing;

// Priebehy páky (1 = hore, 0 = dole): [meno, páka(snímka), delta(snímka) v ms, počet snímok]
const F = 1000 / 60;
export const CASES = [
  ['hned', () => 0, () => F, 300],
  ['neskoro', (i) => (i < 200 ? 1 : 0), () => F, 480],
  ['pomaly', (i) => Math.max(0, 1 - i / 240), () => F, 480],
  ['napoly', (i) => (i < 260 ? 0.5 : 0.02), () => F, 520],
  ['nerovne', (i) => (i % 70 < 45 || i > 200 ? 0 : 0.7), (i) => [7, 33, 16, 50, 12][i % 5], 420],
];

/** Odohrá jeden priebeh v Touchdown.update: rýchlosť, motor, lietadlo a snímka zastavenia (−1 = nezastavilo). */
export async function brake([, lever, delta, frames]) {
  Object.assign(globalThis, { window: globalThis, location: { search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
  globalThis.Phaser ||= { Scene: class {} };
  const { default: Touchdown } = await import(new URL('src/scenes/Touchdown.js', ROOT).href);
  const out = { speed: [], rate: [], x: [], stop: -1 };
  const scene = {
    cfg: CFG, speed: 1, brake: 1, state: 'brake', groundY: 500, plane: { x: 300, y: 500 }, marks: [],
    wx: { update() {} }, sky: { update() {} }, scenery: { lights: [], scroll() {} }, engine: { setRate: (r) => out.rate.push(r) },
    stopped() { this.state = 'stand'; },
  };
  let time = 0;
  for (let i = 0; i < frames; i++) {
    scene.brake = lever(i);
    time += delta(i);
    Touchdown.prototype.update.call(scene, time, delta(i));
    if (out.stop < 0 && scene.state === 'stand') { out.stop = i; break; }
    out.speed.push(scene.speed);
    out.x.push(scene.plane.x);
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes('--zaznam')) {
  const all = {};
  for (const c of CASES) all[c[0]] = await brake(c);
  writeFileSync(RECORD, JSON.stringify(all));
  console.log(Object.entries(all).map(([k, v]) => `${k}: zastavenie na snímke ${v.stop}`).join('\n'));
}
