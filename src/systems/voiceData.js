// Hlasy a zvuky sú v data/voice/ po častiach (súbory pod 300 riadkov); hra ich vidí ako jeden objekt 'voice'.
// Nová časť: sem a do PRECACHE v sw.js (zhodu stráži tests/voiceData.test.mjs). Kľúč smie byť len v jednej časti.
export const PARTS = ['sk', 'cities', 'numbers', 'lang', 'sfx'];
export const FILES = PARTS.map((p) => `voice/${p}`);   // kľúče v cache Phasera a cesty data/<kľúč>.json

/** read(kľúč) → obsah časti alebo null; vráti jeden spoločný objekt. */
export function merge(read) {
  return Object.assign({}, ...FILES.map(read));
}
