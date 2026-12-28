// Pravidlá vzletu, spoločné pre 2D (scenes/Takeoff.js) aj 3D (scenes/Takeoff3d.js). Čisté, čísla v airport.json → takeoff.
// Zhodu so vzletom vo v71 stráži tests/takeoff.test.mjs.

/** Rýchlosť (0..1) plynulo dobieha polohu páky, nikdy neklesá rýchlo = žiadny trest. dt v sekundách. */
export const takeoffSpeed = (speed, throttle, dt, cfg) => speed + (throttle - speed) * (1 - Math.exp(-dt / cfg.accelTauSec));

/** Výška zvuku motora (audio loop setRate). */
export const engineRate = (speed) => 0.7 + speed * 0.9;

/** Plný plyn a dosť rýchle = vzlet. */
export const liftsOff = (throttle, speed, cfg) => throttle >= cfg.fullAt && speed >= cfg.rotateSpeed;
