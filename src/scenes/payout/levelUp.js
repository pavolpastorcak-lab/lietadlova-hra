// Nová úroveň pilota vo výplate (S2): odznak naskočí na nové číslo, vysypú sa konfety, zaznie veta a na mieste suveníru
// vyskočí ozdoba, ktorá potom odletí do albumu. Najviac maxMs, po skipMs ju ťuk pošle hneď. Ozdoba aj úroveň sú už
// zapísané (trip.settle). Bez albumu alebo receptu ozdoby ostane odznak, konfety a hlas.
// Časy a konfety: data/port/game.json → hud.levelUp, miesto figúrky: data/port/album.json → payout.
import * as data from '../../systems/data.js';
import * as audio from '../../systems/audio.js';
import * as album3d from '../../systems/album3d.js';
import * as THREE from '../../three/three.js';
import { basis } from '../../three/boarding/math.js';
import { atScreen } from '../../three/arrival/math.js';
import { materials } from '../../three/souvenirs/stock.js';
import { decorGeometry } from '../../three/souvenirs/decor.js';
import { frame } from '../../ui/hudParts.js';
import { confetti } from '../../ui/confetti.js';

const SIZE = 0.8;   // najväčší rozmer ozdoby oproti miestu suveníru
const ease = (u) => u * u * (3 - 2 * u);
const popped = (u) => 1 + 2.70158 * (u - 1) ** 3 + 1.70158 * (u - 1) ** 2;

/** up = { from, level, decor: [...] }; behind = pred ňou beží suvenír (ozdoba je dovtedy skrytá a nič nestojí). */
export function createLevelUp(scene, up, dock, behind) {
  const L = data.get('port/game').hud.levelUp, id = up.decor.at(-1);
  const fig = figure(scene, id, behind);
  audio.preload(['lvl_up', 'sfx_star']);
  const said = [];
  let from = null, flyAt = null, spoken = false, done = false, gone = false, waiting = null, party = null;
  const elapsed = () => (from === null ? 0 : scene.time.now - from);
  const flight = () => (flyAt === null ? 0 : Math.min(1, (scene.time.now - flyAt) / L.flyMs));

  const pose = () => fig?.pose({ t: elapsed(), u: ease(flight()), grow: from === null ? 0.001 : popped(Math.min(1, elapsed() / L.popMs)), to: dock.at() });
  const finished = () => {
    done = true;
    fig?.hide();
    party?.remove();
    party = null;
    if (fig) dock.bump();
    const fn = waiting;
    waiting = null;
    if (fn) scene.time.delayedCall(0, fn);
  };
  const fly = () => { if (flyAt === null && from !== null) flyAt = scene.time.now; };

  return {
    get done() { return done; },
    start() {
      from = scene.time.now;
      fig?.show();
      if (fig) dock.show();
      party = confetti(scene.layer.root, L.confetti);
      scene.badge?.set(scene.level());
      scene.badge?.pulse();
      audio.play('sfx_star');
      said.push('lvl_up');
      audio.play('lvl_up').then(() => { if (!gone) spoken = true; });
    },
    update() {
      if (done) return;
      const t = elapsed();
      if (from !== null && ((spoken && t >= L.minMs) || t >= L.maxMs - L.flyMs)) fly();
      pose();
      if (flight() >= 1) finished();
    },
    place() { if (!done) pose(); },
    skip() { if (elapsed() >= L.skipMs) fly(); },
    whenDone(fn) { if (done) fn(); else waiting = fn; },
    dispose() {
      gone = true;
      party?.remove();
      fig?.dispose();
    },
    /** Pre robota. */
    state() {
      const P = album3d.ready() ? album3d.config().album.payout : null;
      return { number: up.level + 1, decor: fig ? id : null, said: [...said], ms: elapsed(), flying: flyAt !== null, done,
        box: P && { x: P.x - P.size / 2, y: P.y - P.size / 2, w: P.size, h: P.size } };
    },
  };
}

// 3D ozdoba na mieste suveníru (jedna sieť = jedno vykreslenie), alebo null.
function figure(scene, id, behind) {
  const cfg = album3d.ready() ? album3d.config() : null, recipe = cfg?.decor?.[id];
  if (!recipe) return null;
  const P = cfg.album.payout, view = cfg.album.view, rad = Math.PI / 180;
  const made = decorGeometry(recipe), mesh = new THREE.Mesh(made.geometry, materials(cfg.album).enamel);
  const pivot = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group();
  tilt.rotation.x = view.tilt * rad;
  mesh.position.y = -made.height / 2;
  spin.add(mesh);
  tilt.add(spin);
  pivot.add(tilt);
  pivot.visible = !behind;   // bez suveníru je od začiatku v scéne (drobná), nech ju meranie rozpočtu započíta
  pivot.scale.setScalar(0.001);
  scene.world.scene.add(pivot);
  return {
    show() { pivot.visible = true; },
    hide() { pivot.visible = false; },
    /** t = ms od začiatku, u = let 0..1, grow = vyskočenie, to = cieľ v herných px. */
    pose({ t, u, grow, to }) {
      const shot = scene.shot, w = innerWidth, h = innerHeight, depth = shot.dist * P.depth;
      const x = P.x + (to.x - P.x) * u, y = P.y + (to.y - P.y) * u - Math.sin(Math.PI * u) * 90;
      pivot.position.set(...atScreen(shot, x, y, depth, w, h));
      pivot.quaternion.copy(scene.world.rig.cam.quaternion);
      const unit = (P.size * SIZE * frame().k * 2 * depth * basis(shot).tan) / h;
      pivot.scale.setScalar(unit * Math.max(0.001, grow * (1 - 0.8 * u)));
      spin.rotation.y = view.yaw * rad + (t / 1000 / P.spinSec) * Math.PI * 2;
    },
    dispose() {
      scene.world.scene.remove(pivot);
      made.geometry.dispose();
    },
  };
}
