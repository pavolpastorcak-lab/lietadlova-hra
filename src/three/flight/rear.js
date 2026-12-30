// Obraz medzihry „Pohľad zozadu“ (M5): kamera za lietadlom, hviezdy prilietajú z diaľky a krajina beží vlastným posunom
// okolo miesta, kde let stojí. Kreslí ten istý pohľad ako let zboku (view.js); po medzihre ho vráti, ako bol.
// Poloha a zber: scenes/flight/rearRules.js. Čísla: data/port/flight.json → rear.
import { U, onPlane, rearShot } from './math.js';
import { shakeAt } from './turbulence.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CENTER = { x: 640, y: 400 };

/** view = FlightView, cfg = flight.json → rear */
export function createRearView(view, cfg) {
  const { camera, weather, turbulence } = view.cfg;
  const shot = rearShot({ ...camera, rear: cfg.shot }, CENTER);
  const at = (x, y, ahead = 0) => onPlane(shot, camera.dist, x, y, ahead);
  let base = 0, travel = 0;

  // Obe polovice krajiny sa prepíšu pre nový posun. Volá sa len pod plným oblakom.
  function jump(to) {
    view.travel = to;
    view.lands.forEach((s) => view.fill(s));
  }

  return {
    /** Pod oblakom: záber zozadu; veci zboku, mraky pozadia a stopa zmiznú. */
    enter() {
      base = view.travel;
      travel = base - (cfg.speed * cfg.sec) / 2;   // krajina okolo miesta letu: cieľ krátkej trasy ešte nevidno
      jump(travel);
      view.near(true);
      view.shot = shot;
      view.shake = view.blink = 0;
      view.turb = shakeAt(0, 0, turbulence);
      view.sky.clouds.visible = false;
      view.effects.reset();
      view.effects.points.visible = false;
      view.plane.reset();
      view.precip.u.uCenter.value.set(...cfg.precip);
      view.actors.behind(true);
    },

    /** state = rearRules.createRear, L = počasie z chvíle, keď let zastal. */
    step(dt, state, L) {
      view.u.time.value += dt;
      travel += cfg.speed * dt;
      view.travel = travel;
      for (const s of view.lands) { s.ground.advance(travel); s.things.advance(travel); }
      const land = view.lands[0].ground.land, sky = view.sky;
      view.sea.update(travel, view.u.time.value, land.water(travel + 60), sky.light, sky.cur.fog, land.sea(travel + 60));
      view.rainfall(L);
      const p = state.plane;
      view.plane.behind(dt, at(p.x, p.y), clamp(p.vx * cfg.bankVx, -cfg.bank, cfg.bank), sky.light, view.u.time.value);
      view.actors.stars(state.stars.map((s, i) => {
        const wait = s.at - state.t;   // s do príletu k lietadlu
        if (wait > cfg.showSec) return null;
        const pop = s.got ? (s.popT = (s.popT || 0) + dt / cfg.popSec) : 0;
        if (pop >= 1) return null;
        const pos = at(s.x, s.y, s.got ? 0 : wait * cfg.closing);
        // Nechytená sa za lietadlom hneď stratí, inak by pred kamerou narástla cez celý obraz.
        const gone = s.got ? 0 : clamp((-wait - cfg.windowSec) / cfg.popSec, 0, 1);
        if (gone >= 1) return null;
        let k = clamp((cfg.showSec - wait) / 0.5, 0, 1) * (1 - gone);
        if (pop) { k *= pop < 0.4 ? 1 + pop * 1.6 : 1.64 * (1 - (pop - 0.4) / 0.6); pos[1] += 40 * U * pop; }
        return { pos, k, phase: i * 2.399 };
      }).filter(Boolean), view.u.time.value);
    },

    /** Pod oblakom: všetko ako pred medzihrou, pravidlá letu medzitým stáli. */
    leave() {
      jump(base);
      view.lookSide();
      view.sky.clouds.visible = view.clouds;
      view.plane.reset();
      view.effects.reset();
      view.precip.u.uCenter.value.set(...weather.center);
      view.actors.behind(false);
    },
  };
}
