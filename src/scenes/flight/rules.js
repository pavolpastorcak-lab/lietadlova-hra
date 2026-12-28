// Pravidlá letu bez Phaseru a Three: pohyb za prstom, vietor, búrka, prekážky, náraz, hviezdičky, tváre a návrat na začiatok
// pristátia. Používa ich 2D let (scenes/Flight.js) aj 3D let (scenes/Flight3d.js), preto sa nemôžu rozísť. Počíta sa v herných
// px (1280×800). Obraz a zvuk rieši scéna podľa udalostí, ktoré vráti step(). Zhodu s letom z v70 stráži tests/flight.test.mjs:
// poradie výpočtov aj náhody je zámerné.
import { createSpawner } from './spawner.js';
import { createGusts } from './gusts.js';

export const SPAWN_X = 1400, GONE_X = -200;
const PLANE_HIT = { w: 160, h: 50 };    // menší než obraz = zhovievavé
const STAR_REACH = { w: 200, h: 70 };   // hviezdička sa zbiera zďalej
export const STORM_SCALE = 1.3;         // búrkový mrak bez čísla v dátach

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Dotykové plochy vecí (px). */
export const hitsOf = (storm) => {
  const k = (storm || {}).cloudScale || STORM_SCALE;
  return { cloud: { w: 150, h: 90 }, stormCloud: { w: 150 * k, h: 90 * k }, bird: { w: 90, h: 50 }, star: { w: 60, h: 60 } };
};

// Tváre cestujúcich: náraz zosmutní najbližšiu usmiatu sprava, po recoverSec bez nárazu sa zľava jedna usmeje.
function createMoods(count, cfg) {
  const n = cfg ? Math.max(0, Math.floor(count || 0)) : 0;
  const happy = Array.from({ length: n }, () => true);
  let calm = 0;   // s bez nárazu
  return {
    happy,
    /** Číslo tváre, ktorá zosmutnela, alebo -1. */
    sad() {
      calm = 0;
      const i = happy.lastIndexOf(true);
      if (i >= 0) happy[i] = false;
      return i;
    },
    /** Číslo tváre, ktorá sa usmiala, alebo -1. */
    update(dt) {
      if (happy.every(Boolean)) { calm = 0; return -1; }
      calm += dt;
      if (calm < cfg.recoverSec) return -1;
      calm = 0;
      const i = happy.indexOf(false);
      happy[i] = true;
      return i;
    },
    smiling: () => happy.filter(Boolean).length,
  };
}

/**
 * o = { flight (routes.flight), cfg (data.flightCfg), storm (sprites.fx.storm), wind (sprites.fx.wind), passengers, rand }
 * Udalosti step(): { type: 'finish', stars, flightSmiles } | 'wind' | { 'happy', i } | { 'spawn', item } | { 'gone', item }
 *   | { 'star', item, stars } | { 'hit', item, sad (číslo tváre alebo -1) }
 */
export function createRules({ flight, cfg, storm, wind, passengers, rand = Math.random }) {
  const speed = flight.speed || cfg.speed;       // rýchlosť trasy (px/s), inak predvolená
  const hits = hitsOf(storm), bounds = { minY: cfg.minY, maxY: cfg.maxY };
  const spawner = createSpawner(flight, bounds, rand);
  const weather = storm && flight.weather;       // búrkové mraky len podľa cieľa
  const home = cfg.homeZone;
  let steering = false, returnT = 0, from = null;

  const r = {
    flight, cfg, speed,
    plane: { x: cfg.returnX, y: cfg.returnY, angle: 0 },
    targetX: cfg.returnX, targetY: cfg.returnY,
    items: [],           // { kind, x, y, hit, dx }
    stars: 0, elapsed: 0, invuln: 0, stormT: 0,
    returning: false, ended: false,
    faces: createMoods(passengers, flight.faces),
    get steering() { return steering; },
    get progress() { return r.elapsed / flight.durationSec; },
  };
  r.wind = createGusts(flight, wind, spawner, { speed, ...bounds, spawnX: SPAWN_X, plane: () => ({ x: r.plane.x, y: r.plane.y, targetY: r.targetY }) }, rand);

  r.drag = (p) => {
    if (!steering) return;
    r.targetX = clamp(p.x + cfg.fingerOffsetX, cfg.minX, cfg.maxX);
    r.targetY = clamp(p.y, cfg.minY, cfg.maxY);
  };
  r.dragStart = (p) => {   // ťah z ikony domov neriadi
    steering = !(p.x >= home.x - home.w / 2 && p.x <= home.x + home.w / 2 && p.y >= home.y - home.h / 2 && p.y <= home.y + home.h / 2);
    r.drag(p);
  };
  r.dragEnd = () => { steering = false; };

  function follow(delta) {
    const p = r.plane;
    p.x += (r.targetX - p.x) * (1 - Math.exp(-delta / cfg.followXMs));
    const ty = clamp(r.targetY + r.wind.offset, cfg.minY, cfg.maxY);   // vietor posúva len cieľ, nie prst
    p.y += (ty - p.y) * (1 - Math.exp(-delta / cfg.followMs));
  }

  // Plynulý návrat na začiatok pristátia (smoothstep). Vráti true, keď je lietadlo na mieste.
  function goBack(delta) {
    returnT = Math.min(1, returnT + delta / cfg.returnMs);
    const e = returnT * returnT * (3 - 2 * returnT);
    r.plane.x = from.x + (cfg.returnX - from.x) * e;
    r.plane.y = from.y + (cfg.returnY - from.y) * e;
    return returnT >= 1;
  }

  const touches = (o, box) => Math.abs(o.x - r.plane.x) < (o.hit.w + box.w) / 2 && Math.abs(o.y - r.plane.y) < (o.hit.h + box.h) / 2;

  r.step = (delta) => {
    const events = [];
    if (r.ended) return events;
    const dt = delta / 1000, p = r.plane, prevY = p.y;
    r.elapsed += dt;
    r.invuln = Math.max(0, r.invuln - delta);
    if (r.elapsed >= flight.durationSec && !r.returning) { r.returning = true; from = { x: p.x, y: p.y }; }
    if (!r.returning) follow(delta);
    else if (goBack(delta)) {
      r.ended = true;
      r.wind.stop();
      p.angle = 0;
      events.push({ type: 'finish', stars: r.stars, flightSmiles: r.faces.smiling() });   // usmiate tváre = smajlíky do prepitného
    }
    // Nos hore pri stúpaní, dole pri klesaní (max tiltMaxDeg, plynulo).
    const want = clamp((p.y - prevY) / dt / cfg.tiltVy, -1, 1) * cfg.tiltMaxDeg;
    p.angle += (want - p.angle) * (1 - Math.exp(-delta / cfg.tiltSmoothMs));

    if (weather) {
      r.stormT = clamp((r.elapsed / flight.durationSec - weather.stormFrom) * flight.durationSec / storm.rampSec, 0, 1);
      spawner.setStorm(weather, r.stormT);
    }
    if (r.wind.update(r.elapsed)) events.push({ type: 'wind' });
    const smiled = r.faces.update(dt);
    if (smiled >= 0) events.push({ type: 'happy', i: smiled });

    if (!r.returning) {
      spawner.tick(dt).forEach((s) => {
        if (!hits[s.kind]) return;
        const item = { kind: s.kind, x: SPAWN_X + (s.dx || 0), y: s.y, dx: s.dx || 0, hit: hits[s.kind] };
        r.items.push(item);
        events.push({ type: 'spawn', item });
      });
    }

    r.items = r.items.filter((o) => {
      o.x -= speed * dt;
      if (o.x < GONE_X) { events.push({ type: 'gone', item: o }); return false; }
      if (!touches(o, o.kind === 'star' ? STAR_REACH : PLANE_HIT)) return true;
      if (o.kind === 'star') {
        r.stars += 1;                       // hviezdičky sa nikdy neodpočítavajú
        events.push({ type: 'star', item: o, stars: r.stars });   // dve naraz: počítadlo ukáže obe čísla
        return false;
      }
      if (r.invuln <= 0 && !r.returning) {
        spawner.hit();
        r.invuln = cfg.invulnMs;
        events.push({ type: 'hit', item: o, sad: r.faces.sad() });
      }
      return true;
    });
    return events;
  };
  return r;
}
