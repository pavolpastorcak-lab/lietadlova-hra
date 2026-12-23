// Malé pomôcky bez závislostí.
const SEED = 20261222;
let seed = SEED;
/** Začiatok radu znova (pred každou stavbou krajiny) alebo skok na daný stav. */
export const reseed = (value = SEED) => { seed = value >>> 0; };
export const seedNow = () => seed;
/** Náhoda s pevným začiatkom: letisko vyzerá zakaždým rovnako. */
export function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
export const pick = (arr) => arr[Math.floor(rand() * arr.length)];
export const range = (a, b) => a + rand() * (b - a);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Tlmenie nezávislé od počtu snímok. */
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

function hash(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** Hladký šum 0..1 */
export function noise(x, z) {
  const ix = Math.floor(x); const iz = Math.floor(z);
  const fx = smooth(0, 1, x - ix); const fz = smooth(0, 1, z - iz);
  return lerp(lerp(hash(ix, iz), hash(ix + 1, iz), fx), lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), fx), fz);
}

// Priebehy animácií
export const easeOutBack = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export const easeInOut = (t) => t * t * (3 - 2 * t);
export const elastic = (t) => (t >= 1 ? 1 : 1 + 2 ** (-9 * t) * Math.sin((t * 9 - 0.75) * 2.1));

/** Zoznam krátkych animácií: anims.add(sekundy, fn(0..1), hotovo, oneskorenie) */
export class Anims {
  constructor() { this.list = []; }
  add(dur, fn, done, delay = 0) { this.list.push({ t: -delay, dur, fn, done }); }
  update(dt) {
    const now = this.list;
    this.list = [];
    for (const a of now) {
      a.t += dt;
      if (a.t < 0) { this.list.push(a); continue; }
      const u = Math.min(1, a.t / a.dur);
      a.fn(u);
      if (u < 1) this.list.push(a); else if (a.done) a.done();
    }
  }
  get busy() { return this.list.length > 0; }
}
