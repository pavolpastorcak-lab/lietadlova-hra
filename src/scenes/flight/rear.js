// Medzihra „Pohľad zozadu“ (M5) v 3D lete: raz za let, v pokojnej chvíli okolo polovice trasy, oblak, 12 s zozadu so
// zbieraním hviezd, oblak a let pokračuje presne tam, kde zastal (pravidlá letu medzitým stoja, počasie padá ďalej).
// Prst riadi aj ten, čo už ťahá. Pravidlá: rearRules.js, obraz: three/flight/rear.js, čísla: data/port/flight.json → rear.
import * as data from '../../systems/data.js';
import * as audio from '../../systems/audio.js';
import * as flight3d from '../../systems/flight3d.js';
import * as weather from '../../systems/weather.js';
import { fxCfg } from '../../ui/fx.js';
import { createCloud } from '../../ui/cloudWipe.js';
import { cloudColor } from '../../three/takeoff/math.js';
import { createRearView } from '../../three/flight/rear.js';
import { frame } from '../../ui/hudParts.js';
import { MIN_FRAME } from '../../three/perf.js';
import { createRear, inHome, pickStart } from './rearRules.js';

/** scene = Flight3d s hotovými pravidlami a obrazom. Fázy: wait → in (oblak) → play → out (oblak) → back (rozostup) → done. */
export function createInterlude(scene) {
  const { rules, view, visit } = scene, cfg = flight3d.config().rear, cloud = flight3d.takeoffConfig()?.cloud;
  const at = cfg && cloud ? pickStart(rules.flight, fxCfg().wind, cfg) : null;
  const rear = at === null ? null : createRearView(view, cfg);
  let phase = at === null ? 'done' : 'wait', state = null, sky = null;
  let finger = null, fromHome = false, last = 0, late = 0;
  const steer = () => (finger && !fromHome ? finger : null);
  const gone = () => scene.gone || scene.leaving || scene.visit !== visit;

  // Oblak z bodu pred lietadlom; pod ním swap() vymení obraz a oblak sa rozostúpi.
  function wipe(from, swap, done) {
    const night = view.u.night.value, f = frame();
    const cover = scene.cover = createCloud(cloud, cloudColor(cloud, weather.at(scene.args.to), night), night);
    cover.close([f.x + from.x * f.k, f.y + from.y * f.k], () => {
      if (gone()) return;
      try {
        swap();
      } catch (error) {
        flight3d.fail(error);
        scene.bail();
        return;
      }
      cover.open(null, () => {
        if (scene.cover === cover) scene.cover = null;
        if (!gone()) done();
      });
    });
  }

  // Obraz pohľadu zozadu; pravidlá letu sa tu nevolajú.
  function draw(dt) {
    scene.fit(view);
    rear.step(dt, state, sky);
    view.draw();
  }

  function enter() {
    state = createRear(cfg, Math.random() < 0.5);
    rear.enter();
    phase = 'play';
    draw(0);
    audio.play('fly_rear');
  }

  function leave() {
    rear.leave();
    phase = 'back';
    last = late = 0;
    scene.paint(0);
  }

  // Oblak je preč: let ide ďalej, lietadlo stojí, kde stálo, a chvíľu do ničoho nenarazí.
  function resume() {
    phase = 'done';
    scene.last = scene.late = 0;
    rules.invuln = Math.max(rules.invuln, cfg.invulnMs);
    const p = steer();
    if (p) rules.dragStart(p);   // prst, ktorý ostal na obrazovke, riadi hneď; lietadlo za ním priletí plynulo
  }

  return {
    get active() { return phase !== 'wait' && phase !== 'done'; },
    get phase() { return phase; },
    get at() { return at; },
    get state() { return state; },

    /** Každý dotyk letu, aj mimo medzihry: poloha prsta a či ťah začal na domove. */
    touch(name, p) {
      if (name === 'dragStart') fromHome = inHome(p, rules.cfg.homeZone);
      finger = name === 'dragEnd' ? null : { x: p.x, y: p.y };
    },

    /** Po kroku pravidiel: prešiel práve čas začiatku? (Preskočený čas medzihru nespustí.) */
    due(before) { return phase === 'wait' && before < at && rules.elapsed >= at && !rules.returning && !scene.leaving; },

    start() {
      phase = 'in';
      rules.dragEnd();
      sky = scene.sky.at(Math.min(1, rules.progress));
      last = late = 0;
      wipe(rules.plane, enter, () => {});
    },

    update(t, delta) {
      if (scene.leaving) return;   // domov: posledný obraz ostane pod oponou
      late += delta;
      const ms = last ? t - last : MIN_FRAME;
      if (ms < MIN_FRAME) return;
      const dt = Math.min(0.2, late / 1000);
      last = t;
      late = 0;
      if (phase === 'in' || phase === 'back') { scene.paint(Math.min(0.05, dt)); return; }   // svet stojí, obraz žije
      for (let n = state.step(dt, steer()).length; n > 0; n--) {
        rules.stars += 1;
        scene.hud.setStars(rules.stars);
        audio.play('sfx_star');
      }
      scene.world.perf.tick(ms, true);
      draw(dt);
      if (phase === 'play' && state.done) {
        phase = 'out';
        wipe(state.plane, leave, resume);
      }
    },

    /** Robot: scenáre, ktoré medzihru neskúšajú. */
    skip() { if (phase === 'wait') phase = 'done'; },
  };
}
