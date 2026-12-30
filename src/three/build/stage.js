// 3D časť režimu stavania (S3): pohľad zhora, čo sa vtedy nekreslí (mraky a autá, lebo by zacláňali) a vec, ktorá sa
// práve hýbe (náhľad, zdvihnutá, rastúca). Tá je dočasne samostatná sieť (o jedno vykreslenie viac), ostatné stavby
// ostávajú v `things`. leave() všetko vráti, svet je jeden na celý beh hry.
import * as THREE from '../three.js';
import { camera, footprint, frame, outline, project } from './view.js';

const overshoot = (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;   // dorastie trochu vyššie a sadne si

export function createStage(w, cfg) {
  let mesh = null, spot = null, mode = null, t = 0, then = null, hidden = null, pose = null;
  const layer = w.built, fleet = () => Object.values(w.fleet.kinds);
  const skip = () => (spot && mode !== 'ghost' ? [spot.id] : []);

  function drop() {
    if (mesh) w.scene.remove(mesh);   // geometria patrí vrstve stavieb, materiál letisku
    mesh = spot = mode = then = null;
  }

  // Mierka okolo stredu miesta, nie okolo stredu letiska.
  const scale = (s, sy) => {
    mesh.scale.set(s, sy, s);
    mesh.position.set(spot.x * (1 - s), mesh.position.y, spot.z * (1 - s));
  };

  return {
    get mode() { return mode; },
    get pose() { return pose; },
    enter() {
      hidden = [w.clouds, ...fleet()].map((m) => [m, m.visible]);
      hidden.forEach(([m]) => { m.visible = false; });
      w.locked = true;
    },
    /** Kamera zhora pre toto okno; bottom = koľko px dole zaberá polica. */
    look(bottom) {
      pose = frame(cfg, w.rig.cam.fov, innerWidth, innerHeight, bottom);
      w.rig.focus({ x: pose.x, y: 0, z: pose.z, dist: pose.dist / w.rig.fit, pitch: pose.pitch, yaw: 0 });
      return pose;
    },
    /** Na chvíľu bližšie k miestu (svetlá sú zdola nevýrazné, z domova ich nevidno). */
    closer(where, { dist, pitch }) { w.rig.focus({ x: where.x, y: 0, z: where.z, dist: dist / w.rig.fit, pitch, yaw: 0 }); },
    /** Stredy miest a ich obrysy na obrazovke: podľa cieľového pohľadu (stále, na výber) alebo podľa kamery práve teraz. */
    screen(spots, now = false) {
      const W = innerWidth, H = innerHeight, cam = now || !pose ? w.rig.cam : camera(w.rig.cam.fov, W, H, pose);
      return spots.map((s) => ({ id: s.id, at: project(cam, W, H, s.x, 0, s.z), poly: outline(cam, W, H, footprint(cfg, s)) }));
    },
    /** entry = { id, tier, spot, decor } (ako builds.placed); how = 'ghost' | 'lift' | 'grow'; done po doraste. */
    hold(entry, how, done) {
      drop();
      const part = layer.part(entry);
      if (part) {
        spot = entry.spot;
        mode = how;
        then = done || null;
        t = 0;
        mesh = new THREE.Mesh(part.geo, w.meshes.things.material);
        mesh.frustumCulled = false;
        w.scene.add(mesh);
        if (how === 'grow') scale(0.3, 0.05);
      }
      layer.show({ skip: skip() });
      if (!part) done?.();
    },
    release() {
      drop();
      layer.show();
    },
    update(dt) {
      if (!mesh) return;
      t += dt;
      if (mode === 'lift') { scale(1.18, 1.18); mesh.position.y = 7 + Math.sin(t * 5) * 1.6; }
      else if (mode === 'ghost') { mesh.position.y = 0.3; scale(1.12 + 0.08 * Math.sin(t * 6), 1.12 + 0.08 * Math.sin(t * 6)); }
      else {
        const u = Math.min(1, t / (cfg.view.growMs / 1000));
        scale(0.3 + 0.7 * Math.min(1, u * 2), Math.max(0.05, overshoot(u)));
        if (u < 1) return;
        const fn = then;
        this.release();
        fn?.();
      }
    },
    /** Iskry nad miestom (rovnaké ako pri zbere mincí). */
    sparkle(where) {
      for (let i = 0; i < 26; i++) {
        const p = new THREE.Vector3(where.x + (Math.random() - 0.5) * 14, 2 + Math.random() * 8, where.z + (Math.random() - 0.5) * 10);
        w.fx.spark(p);
      }
    },
    leave() {
      drop();
      hidden?.forEach(([m, was]) => { m.visible = was; });
      hidden = pose = null;
      w.locked = false;
      w.rig.home();
      layer.show();
    },
  };
}
