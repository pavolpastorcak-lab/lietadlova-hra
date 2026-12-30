// Turbulencie 3D letu bez Three: z poryvu pravidiel (scenes/flight/gusts.js) spočíta chvenie obrazu. Je to len obraz,
// pravidlá o ňom nevedia. Čísla: data/port/flight.json → turbulence. Testy: tests/turbulence.test.mjs.
const TAU = Math.PI * 2;
export const CAM_MAX = 0.01;   // posun kamery v jednom smere najviac 1 % šírky obrazu, nech nie je nevoľno

// Dve vlny s nesúdeliteľnou frekvenciou: pohyb sa neopakuje pravidelne a nikdy neskočí.
const wave = (t, [a, b], phase) => 0.65 * Math.sin(t * a * TAU + phase) + 0.35 * Math.sin(t * b * TAU + 2 * phase + 1.7);

/** Sila 0..1 z posunu poryvu (px): pri varovaní 0, nábeh a dobeh ako v pravidlách, slabší poryv = slabšie chvenie. */
export const strength = (offset, c) => Math.min(1, Math.abs(offset) / c.full);

/** roll (krídla) a pitch (nos) v radiánoch, bob (pohup) vo svete, camX a camY ako podiel šírky obrazu. */
export function shakeAt(time, env, c) {
  const cam = (a, phase) => env * Math.min(CAM_MAX, a) * wave(time, c.camHz, phase);
  return {
    env,
    roll: env * c.roll * wave(time, c.rollHz, 0),
    pitch: env * c.pitch * wave(time, c.pitchHz, 2.1),
    bob: env * c.bob * wave(time, c.bobHz, 4.2),
    camX: cam(c.camX, 0.9),
    camY: cam(c.camY, 3.3),
  };
}
