// Požičané letisko pre vlajky a výplatu (H2): deň z konca letu, lietadlo na domácom stojisku, kamera a obnova.
// Vzor landing/stage.js. Všetko sa mení za oponou.
import { basis } from '../boarding/math.js';
import { secondsOf } from '../../systems/skyClock.js';

/** opt = { index (lietadlo v planes.json), sky (poloha dňa z konca letu), time ('day' | 'dusk' | 'night' | undefined),
 *  cityFlag (false = vlajku mesta na stožiari schovať, prezradila by odpoveď) }. */
export function createStage(world, cfg, opt) {
  const { hero, rig, day } = world, cam = rig.cam;
  const saved = { t: day.t, hold: day.hold };
  const groups = {
    clouds: () => [world.clouds], cars: () => Object.values(world.fleet.kinds), radar: () => [world.radar, world.pools], trees: () => [world.extraTrees],
  };
  let hidden = [], shot = null;

  // Čas dňa, ktorý syn videl na konci letu; po 2D lete podľa trasy. Bez oboch hodiny ostávajú, kde sú.
  const setDay = () => {
    const s = day.s, now = day.phase;
    if (opt.sky !== undefined) {
      if (Math.abs(day.pos - opt.sky) > 1e-6) day.t = secondsOf(opt.sky, s);
    } else if (opt.time === 'dusk') day.t = s.day + s.toEvening / 2;
    else if (opt.time === 'night' ? now !== 1 : opt.time === 'day' && now !== 0) day.t = opt.time === 'night' ? s.day + s.toEvening : 0;
    day.hold = true;
    day.apply();
  };

  const aim = () => {
    cam.position.set(...basis(shot).pos);
    cam.lookAt(shot.x, shot.y, shot.z);
    cam.updateMatrixWorld();
    day.sky.mesh.position.copy(cam.position);
  };

  const hide = (o) => {
    if (!o || !o.visible) return;
    o.visible = false;
    hidden.push(o);
  };

  return {
    get night() { return world.night; },
    enter() {
      setDay();
      hero.show(opt.index);
      hero.calm = true;
      if (opt.cityFlag === false) hide(world.flag?.mesh);
    },
    /** Záber z math.js. Volá sa pri vstupe aj po zmene okna. */
    look(next) {
      shot = next;
      for (const to of [rig.goal, rig.now]) Object.assign(to, { x: shot.x, z: shot.z });   // dážď a sneh okolo cieľa
      aim();
    },
    /** Pred kreslením snímky; own() hýbe vecami scény. */
    run(own) { world.beforeRender = (dt) => { aim(); own?.(dt); }; },
    /** Vlajka mesta je po správnej odpovedi späť. */
    cityFlag() { world.flag?.set(world.place?.flag); },
    /**
     * Za oponou: keď je vykreslení alebo trojuholníkov priveľa, skryje po jednom veci z budget.hide (mraky, autá,
     * radar, polovica stromov). extra = koľko vykreslení pribudne neskôr. Vráti { calls (aj s extra), triangles, hidden }.
     */
    trim(extra = 0) {
      const info = world.renderer.info.render;
      const count = () => { world.step(0); world.step(0); return info.calls + extra; };   // prvá snímka kreslí aj tiene
      const order = [...cfg.budget.hide], dropped = [];
      let calls = count();
      while ((calls > cfg.budget.calls || info.triangles > cfg.budget.triangles) && order.length) {
        const name = order.shift();
        groups[name]().forEach(hide);
        dropped.push(name);
        calls = count();
      }
      return { calls, triangles: info.triangles, hidden: dropped };
    },
    /** Letisko ako predtým. home = syn odišiel domov: aj hodiny dňa sa vrátia. */
    restore(home) {
      world.beforeRender = null;
      for (const o of hidden) o.visible = true;
      hidden = [];
      world.extraTrees.visible = !world.lite;
      world.clouds.visible = world.place?.clouds !== false;
      world.flag?.set(world.place?.flag);
      hero.calm = false;
      hero.show(opt.index);
      if (home) day.t = saved.t;
      day.hold = saved.hold;
      day.apply();
      hero.update(0);
      rig.reset();
      world.shadows();
    },
  };
}
