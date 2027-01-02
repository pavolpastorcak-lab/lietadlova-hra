// Letisko počas 3D vzletu: lietadlo z hangára na začiatku dráhy, jeho chvenie, kamera a obnova do pôvodného stavu.
// Poloha sa zapisuje do world.hero pred world.frame(), kamera sa nastaví v world.beforeRender (po rig a pred kreslením).
// Na vode (W2a) ide lietadlo po hladine medzi bójkami a za plavákmi ostáva biela brázda.
import * as THREE from '../three.js';
import { camPose, camShot, toWindow } from './math.js';

/** index = lietadlo v data/planes.json. */
export function createStage(world, cfg, runway, index) {
  const hero = world.hero, rig = world.rig, cam = rig.cam;
  const P = () => hero.cur.P;
  const nose = () => P().length * (P().wing.at + 0.07);
  let ground = 0, pose = null, clock = 0, foam = 0;
  const wake = new THREE.Vector3();

  const place = (run, speed, dt) => {
    clock += dt;
    const R = cfg.run, on = run.phase !== 'climb' ? speed : 0;   // chveje sa len na zemi
    hero.pos.set(run.x, ground + run.y + Math.abs(Math.sin(clock * 38)) * R.shake * on, runway.z);
    hero.yaw = Math.PI / 2;
    hero.pitch = run.pitch;
    hero.bank = Math.sin(clock * 23) * R.roll * on;
    hero.gearK = P().gearFixed ? 1 : run.gear;
    hero.engine = Math.min(1, 0.15 + speed);   // vrtuľa sa točí už na voľnobeh
    if (hero.wet && on > 0.15 && (foam += dt) > 0.07) { foam = 0; world.fx.puff(wake.set(run.x - P().length * 0.25, 0, runway.z), 3, 0.8 + on, hero.wet.spray); }
    // Dážď a sneh sa držia okolo cieľa rig; bez toho by pri dráhe nepršalo.
    for (const to of [rig.goal, rig.now]) Object.assign(to, { x: run.x, z: runway.z });
  };

  /** Kamera pre toto okno; volá sa tesne pred každou snímkou. */
  const aim = (run) => {
    const w = innerWidth, h = innerHeight;
    pose = camPose(cfg, camShot(cfg, run), { x: run.x, y: ground + run.y, z: runway.z }, P().length, cam.fov, w, h);
    cam.position.set(...pose.pos);
    cam.lookAt(...pose.target);
    cam.setViewOffset(w, h, pose.offX, pose.offY, w, h);
    cam.updateMatrixWorld();
    world.day.sky.mesh.position.copy(cam.position);
  };

  return {
    place,
    /** Lietadlo na začiatku dráhy a kamera za ním. Volá sa za oponou. */
    enter(run) {
      hero.show(index);
      ground = hero.pos.y;
      hero.state = 'roll';
      hero.calm = true;
      world.extraTrees.visible = false;   // rozpočet: polovica stromov v hájikoch je zo vzletu takmer nevidno
      place(run, 0, 0);
      world.beforeRender = () => aim(run);
    },
    /** Za oponou: keď je na letisku toľko postavené, že by snímka presiahla limit trojuholníkov, skryje mraky. */
    trim(limit) {
      if (!(limit > 0)) return;
      world.step(0);
      world.step(0);   // prvá snímka kreslí aj tiene
      if (world.renderer.info.render.triangles > limit) world.clouds.visible = false;
    },
    /** Pixel okna pred nosom lietadla (odtiaľ vyrastie oblak). */
    ahead(run) { if (!pose) aim(run); return toWindow(pose, [run.x + nose() + 3, ground + run.y + 2, runway.z]); },
    /** Obrys lietadla v pixeloch okna (pre robota: je celé vidno a mimo páky). */
    outline(run) {
      if (!pose) aim(run);
      const L = P().length, tail = nose() - L, half = P().wing.span / 2, top = P().gear + P().radius + P().fin.height;
      const pts = [[nose(), 1.5, 0], [tail, 2, 0], [tail, top, 0], [0, 0, -half], [0, 0, half]]
        .map(([x, y, z]) => toWindow(pose, [run.x + x, ground + run.y + y, runway.z + z]));
      return { x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) };
    },
    /** Letisko ako pred vzletom: lietadlo na stojisku, podvozok, vrtuľa stojí, kamera, stromy, tiene. */
    restore() {
      world.beforeRender = null;
      cam.clearViewOffset();
      rig.reset();
      hero.engine = null;
      hero.rpm = 0;
      hero.state = 'stand';
      hero.calm = false;
      hero.show(index);
      world.extraTrees.visible = !world.lite;
      world.clouds.visible = world.place?.clouds !== false;
      hero.update(0);
      world.shadows();
    },
  };
}
