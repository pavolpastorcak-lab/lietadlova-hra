// Letisko počas 3D pristátia: lietadlo, kamera, hodiny dňa, diely (parts.js) a obnova do pôvodného stavu. Vzor takeoff/stage.js:
// poloha sa zapisuje do world.hero pred world.frame(), kamera sa nastaví v world.beforeRender (po rig a pred kreslením).
import * as THREE from '../three.js';
import { camPose, clamp01, smooth, toGame, toWindow } from '../takeoff/math.js';
import { blend, poseArgs, shotName, shots } from './math.js';
import { secondsOf } from '../../systems/skyClock.js';
import * as parts from './parts.js';
import { visitor } from './visitor.js';
import { control, controlKind } from './controls.js';

const AIR = ['approach', 'flare', 'around'];

/** opt = { index (lietadlo v planes.json), time ('day' | 'dusk' | 'night'), sky (poloha dňa z konca letu), nums (stojiská:
 *  null obsadené, '' tmavé, na správnom číslo), busy (obsadené stojisko), other (model cudzieho lietadla) }. */
export function createStage(world, cfg, opt) {
  const { hero, rig, day } = world, cam = rig.cam, { runway, taxiway } = world.layout, S = cfg.stands;
  const saved = { t: day.t, hold: day.hold }, plane = hero.planes[opt.index], P = plane.P;
  const kind = controlKind(P), hand = cfg.controls[kind];   // knipel alebo barany
  const size = { length: P.length, span: P.wing.span, mid: plane.mid }, at = new THREE.Vector3();
  const kinds = world.fleet.kinds, moves = [];   // moves: prebiehajúce pohyby čísel { i, kind, t }
  const padY = () => (hero.wet ? hero.wet.level - 0.14 : 0);
  let foam = 0, made = null, ground = 0, pose = null, clock = 0, shot = null, name = '', from = null, since = 0, lean = 0, turned = 0, shown = 0, pad = 0;

  // Čas dňa, ktorý syn videl na konci letu. Hodiny počas pristátia stoja, potom idú ďalej odtiaľto.
  const setDay = () => {
    const s = day.s, now = day.phase;
    if (opt.sky !== undefined) {   // presne tá poloha, v ktorej skončil let; deň ani noc, kde hodiny už sú, sa nepretáčajú
      if (Math.abs(day.pos - opt.sky) > 1e-6) day.t = secondsOf(opt.sky, s);
    } else if (opt.time === 'dusk') day.t = s.day + s.toEvening / 2;
    else if (opt.time === 'night' ? now !== 1 : now !== 0) day.t = opt.time === 'night' ? s.day + s.toEvening : 0;
    day.hold = true;
    day.apply();
  };

  // Čo sa v ktorej fáze nekreslí (rozpočet). Vlajka mesta je vidno vždy.
  const dress = (run) => {
    const air = AIR.includes(run.phase), ground2 = !air && run.phase !== 'roll', dark = world.night > 0.05;
    world.pools.visible = dark && ground2;
    world.radar.visible = ground2;
    made.sock.visible = air || run.phase === 'roll';
    made.pads.visible = shown > 0;
  };

  const place = (run, speed, dt) => {
    clock += dt;
    const B = cfg.brake, air = AIR.includes(run.phase), on = run.phase === 'roll' ? speed : 0;
    if (hero.wet && on > 0.15 && (foam += dt) > 0.07) { foam = 0; world.fx.puff(at.set(run.x - P.length * 0.25, 0, runway.z + run.d), 3, 0.8 + on, hero.wet.spray); }   // brázda za plavákmi
    const flare = run.phase === 'flare' ? run.t / run.flareSec : 0, fade = !air ? 0 : 1 - smooth((flare - 0.35) / 0.35);
    hero.pos.set(run.x, ground + run.y + Math.abs(Math.sin(clock * 38)) * B.shake * on, runway.z + run.d);
    Object.assign(hero, { yaw: run.yaw, pitch: run.pitch, bank: run.bank, gearK: P.gearFixed ? 1 : run.gear, engine: air ? 1 : Math.min(1, 0.2 + run.v / 14) });
    made.flaps.userData.open(run.flap);
    const wind = cfg.wind.streaks[run.level] * cfg.tries[run.attempt].wind;
    at.set(run.x, ground + run.y, runway.z + run.d);
    made.guide.userData.set(run.good, fade * (run.phase === 'around' ? 1 - smooth(run.t / 0.8) : 1), wind, run.side, at, dt);
    lean += ((air ? run.s : 0) - lean) * (1 - Math.exp(-dt / 0.09));
    made.yoke.visible = fade > 0.01 && run.phase !== 'around';
    made.sock.rotation.y = -run.side * Math.PI / 2 + Math.sin(clock * 1.9) * 0.12 + Math.sin(clock * 5.3) * 0.04;
    turned = fade;
    if (shown && shown < 1) { shown = Math.min(1, shown + dt / 0.45); S.xs.forEach((_, i) => made.pads.userData.pose(i, 0, 0.3 + 0.7 * smooth(shown))); }
    for (const m of [...moves]) {
      m.t += dt;
      const u = clamp01(m.t / (m.kind === 'shake' ? 0.45 : 1.2));
      const dx = m.kind === 'shake' ? Math.sin(m.t * 42) * 0.7 * (1 - u) : 0;
      made.pads.userData.pose(m.i, dx, m.kind === 'pulse' ? 1 + 0.14 * Math.sin(u * Math.PI * 4) ** 2 * (u < 1 ? 1 : 0) : 1);
      if (m.i === opt.busy) made.visitor.position.x = S.xs[m.i] + dx;   // zatrasie sa aj s lietadlom
      if (u >= 1) moves.splice(moves.indexOf(m), 1);
    }
    dress(run);
    // Dážď a sneh sa držia okolo cieľa rig: pri priblížení kus pred lietadlom, inak pri tom, na čo hľadí kamera.
    const next = shotName(run.phase);
    if (next !== name) { from = shot; name = next; since = 0; } else since += dt;
    const target = air ? { x: run.x + 55, z: runway.z } : { x: run.x, z: runway.z + run.d };
    for (const to of [rig.goal, rig.now]) Object.assign(to, target);
  };

  /** Kamera pre toto okno; volá sa tesne pred každou snímkou. */
  const aim = (run) => {
    const w = innerWidth, h = innerHeight;
    shot = blend(cfg, from, shots(cfg, run, size, runway.z, ground, pad)[name], name, since);
    const [c, look, target, len] = poseArgs(shot, w, h);
    pose = camPose(c, look, target, len, cam.fov, w, h);
    cam.position.set(...pose.pos);
    cam.lookAt(...pose.target);
    cam.setViewOffset(w, h, pose.offX, pose.offY, w, h);
    cam.updateMatrixWorld();
    world.day.sky.mesh.position.copy(cam.position);
    if (world.precip) world.precip.u.uCenter.value.y = Math.max(0, run.y - 35);   // kváder zrážok je vysoký 62
    if (made.yoke.visible) stick(w, h);
  };

  // Knipel alebo barany visia pred kamerou na pevnom mieste obrazu, pri dosadaní klesnú pod okraj.
  const stick = (w, h) => {
    const Y = hand, m = made.yoke, per = (h / 2) / (Y.dist * pose.tan), low = (1 - turned) * Y.drop;
    const x = w / 2 + (Y.x - 640) * pose.k, y = h / 2 + (Y.y + low - 400) * pose.k;
    m.position.set((x - (w / 2 - pose.offX)) / per, -(y - (h / 2 - pose.offY)) / per, -Y.dist).applyMatrix4(cam.matrixWorld);
    m.quaternion.copy(cam.quaternion);
    m.rotateX(Y.look);
    m.userData.turn(lean);
    m.scale.setScalar(Y.width * pose.k / per);
  };

  const draws = () => { world.step(0); return world.renderer.info.render.calls; };

  return {
    size, place,
    /** Typ riadenia a jeho natočenie −1..1 (pre robota). */
    get control() { return { kind, lean, shown: made.yoke.visible }; },
    get night() { return world.night; },
    /** Lietadlo na priblížení, diely a kamera. Volá sa pod oblakom alebo za oponou. */
    enter(run) {
      setDay();
      hero.show(opt.index);
      ground = hero.pos.y;
      hero.state = 'roll';
      hero.calm = true;
      made = {
        flaps: parts.flaps(P, plane.wing, cfg.parts.flapAngle), guide: parts.guide(cfg.guide, runway.z, ground), yoke: control(kind, cfg.controls),
        sock: parts.sock(cfg.sock, [1, 0.6, 0.12][run.level]), pads: parts.pads(S, cfg.pads, opt.nums),
        visitor: visitor(opt.other, world.pal, cfg.visitor, hero.wet ? { under: hero.wet.level + 0.06 - ground, sea: { line: hero.wet.level - ground, spray: hero.wet.spray, water: (world.place.pal || world.pal).water, night: world.night } } : undefined),
      };
      made.visitor.position.set(S.xs[opt.busy], ground, cfg.visitor.z + made.visitor.userData.mid);
      made.pads.position.y = padY();   // na vode ležia čísla na hladine
      plane.g.add(made.flaps);
      world.scene.add(made.guide, made.yoke, made.sock, made.pads, made.visitor);
      world.clouds.visible = false;   // mraky sú nad kamerou
      world.extraTrees.visible = !!hero.wet && !world.lite;   // polovica stromov v hájikoch nechýba; na vode sú to loďky a slnečníky
      world.lights.mesh.visible = world.night > 0.05;
      place(run, 0, 0);
      world.beforeRender = () => aim(run);
    },
    /**
     * Pred otvorením oblaku nakreslí najnáročnejšie zábery a keď je vykreslení priveľa, skryje postupne veci z budget.hide
     * (druhy áut). Počas pristátia sa potom nič nemení. Zároveň sa tým všetko nahrá do grafiky.
     */
    trim(run) {
      const A = cfg.approach, end = { ...run, t: 0, d: 0, y: 0, pitch: 0, bank: 0, gear: 1, flap: 1, good: true, v: 0 };
      const views = [
        run, { ...end, phase: 'approach', x: -190, y: 34 }, { ...end, phase: 'approach', x: A.xDecide, y: A.yDecide }, { ...end, phase: 'flare', x: -70, y: 2 },
        { ...end, phase: 'roll', x: -56, extra: 1 }, { ...end, phase: 'stand', x: 0 }, { ...end, phase: 'parked', x: S.xs[1], d: S.z + plane.mid - runway.z, yaw: Math.PI },   // konfety a prach po dosadnutí už dávno spadli
      ];
      const hide = [...cfg.budget.hide], count = (v) => {
        shown = ['stand', 'parked'].includes(v.phase) ? 1 : 0;
        pad = 1;
        from = shot = null; name = '';
        place(v, 0, 0);
        hero.rpm = 1;   // s kotúčom roztočenej vrtule
        world.beforeRender = () => aim(v);
        return draws() + (v.extra || 0);   // extra: konfety a prach od kolies pri dojazde
      };
      let most = Math.max(...views.map(count));
      const first = most;
      while (most > cfg.budget.calls && hide.length) { kinds[hide.shift()].visible = false; most = Math.max(...views.map(count)); }
      shown = pad = 0;
      from = shot = null; name = '';
      place(run, 0, 0);
      world.beforeRender = () => aim(run);
      return { first, most, hidden: cfg.budget.hide.filter((k) => !kinds[k].visible) };
    },
    /** Nový pokus: kamera skočí na začiatok (pod oblakom). */
    snap() { from = shot = null; },
    showPads() { shown = 0.01; },
    /** Iné čísla na podložkách (snímky pre architekta), null = tam stojí cudzie lietadlo. */
    renumber(nums) { const old = made.pads; made.pads = parts.pads(S, cfg.pads, nums); made.pads.position.y = padY(); world.scene.add(made.pads); old.removeFromParent(); old.geometry.dispose(); made.pads.visible = false; const k = nums.indexOf(null); if (k >= 0) made.visitor.position.x = S.xs[opt.busy = k]; },
    choose(i) { pad = i; },
    shake(i) { moves.push({ i, kind: 'shake', t: 0 }); },
    pulse(i) { moves.push({ i, kind: 'pulse', t: 0 }); },
    /** Na stojisku i sa rozsvieti poskladané číslo. */
    light(i) { made.pads.userData.light(i); },
    padPoint(i) { return pose && toGame(pose, toWindow(pose, [S.xs[i], 0.2 + padY(), S.z])); },
    /** Pixel okna nad lietadlom (smajlíky) alebo pred nosom (odtiaľ vyrastie oblak). */
    above(run, dx, up) { return toWindow(pose, [run.x + dx, ground + run.y + P.gear + P.radius * 2 + up, runway.z + run.d]); },
    /** Najvyšší pixel okna, kam siaha lietadlo (nos alebo zvislá plocha): smajlíky ho nesmú zakryť. */
    top(run) {
      const L = P.length, nose = L * (P.wing.at + 0.07), s = Math.sin(run.yaw), c = Math.cos(run.yaw), h = P.gear + P.radius * 2;
      return Math.min(...[[h, nose], [h, 0], [P.gear + P.radius + P.fin.height, nose - L]].map(([y, z]) => toWindow(pose, [run.x + z * s, ground + run.y + y, runway.z + run.d + z * c])[1]));
    },
    dust(run) {   // na vode spŕška po oboch stranách plavákov
      if (!hero.wet) { world.fx.puff(at.set(run.x, 0.5, runway.z), 14, 1.7); return; }
      for (const side of [-4.5, 4.5]) world.fx.puff(at.set(run.x - 1.5, 0.6, runway.z + run.d + side), 22, 2.8, hero.wet.spray);
    },
    confetti(run) { world.fx.confetti(at.set(run.x, 6, runway.z + run.d), 60, 1.15); },
    /** Obrys lietadla v herných px (pre robota). */
    outline(run) {
      const L = P.length, nose = plane.g.position && L * (P.wing.at + 0.07), s = Math.sin(run.yaw), c = Math.cos(run.yaw), top = P.gear + P.radius + P.fin.height;
      const pts = [[0, 1.5, nose], [0, 2, nose - L], [0, top, nose - L], [-P.wing.span / 2, 2, 0], [P.wing.span / 2, 2, 0]]
        .map(([x, y, z]) => toGame(pose, toWindow(pose, [run.x + x * c + z * s, ground + run.y + y, runway.z + run.d - x * s + z * c])));
      return { x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) };
    },
    /** Letisko ako pred pristátím. home = syn odišiel domov: aj hodiny dňa sa vrátia. */
    restore(home) {
      world.beforeRender = null;
      cam.clearViewOffset();
      rig.reset();
      if (made) for (const m of Object.values(made)) { m.removeFromParent(); m.geometry.dispose(); }
      made = null;
      Object.assign(hero, { engine: null, rpm: 0, state: 'stand', calm: false });
      hero.show(opt.index);
      for (const k of cfg.budget.hide) kinds[k].visible = true;
      world.clouds.visible = world.place?.clouds !== false;
      world.radar.visible = world.pools.visible = world.lights.mesh.visible = true;
      world.extraTrees.visible = !world.lite;
      if (home) day.t = saved.t;
      day.hold = saved.hold;
      day.apply();
      hero.update(0);
      world.shadows();
    },
    taxiZ: taxiway.z, runwayZ: runway.z,
  };
}
