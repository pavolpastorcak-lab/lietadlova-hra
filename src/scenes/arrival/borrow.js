// Spoločný nástup 3D vlajok a 3D výplaty: požičané letisko za oponou, HTML vrstva s domčekom a dotykom, snímky a upratanie.
// Scéna má: stage (po open), bail(), animate(dt). Po návrate z borrow() je v scéne world, layer a touch.
import * as data from '../../systems/data.js';
import * as audio from '../../systems/audio.js';
import * as port3d from '../../systems/port3d.js';
import * as hall from '../../systems/hall.js';
import * as fx from '../../ui/fx.js';
import { createInput } from '../../systems/input.js';
import { hallLayer } from '../../ui/hall/layer.js';

const SMILE = 60;   // vrstva je spoločná s halou: šírku smajlíka berie z jej dát

/** city = mesto letiska, open(visit) = async stavba scény, fail(chyba), cleanup() pri odchode, noHome = bez domčeka. */
export function borrow(scene, { city, open, fail, cleanup, noHome }) {
  const { world, overlay } = port3d.get();
  Object.assign(scene, { world, overlay, live: false, gone: false, leaving: null, next: null, home: false, stage: null, last: 0, size: '' });
  const visit = scene.visit = {};
  // Opona skôr ako plátno: letisko sa nesmie mihnúť skôr, než stojí záber.
  overlay.curtain(1, fx.curtainColor());
  overlay.forGlobe(true);
  overlay.icon.hide();
  overlay.show();
  scene.game.canvas.style.visibility = 'hidden';
  world.locked = true;

  const emitter = new Phaser.Events.EventEmitter();
  scene.touch = createInput({ input: emitter, events: scene.events, time: scene.time });
  scene.layer = hallLayer(data.get('icons'), hall.config()?.hall.smile || SMILE);
  const onHome = () => { scene.home = true; fx.leave(scene, () => port3d.homeScene()); };
  scene.layer.show({ emitter, onHome: noHome ? null : onHome });
  audio.init(data.get('voice'));

  const off = port3d.onChange((state) => { if (state !== 'ok') scene.bail(); });
  const resume = () => { world.last = 0; world.perf.settle(); scene.last = 0; };
  scene.game.events.on('visible', resume);
  scene.events.once('shutdown', () => {
    off();
    scene.game.events.off('visible', resume);
    scene.live = false;
    scene.visit = null;
    scene.layer.hide();
    cleanup();
    scene.stage?.restore(scene.home);
    scene.stage = null;
    overlay.forGlobe(false);
    overlay.hide();
    scene.game.canvas.style.visibility = '';
    audio.stopVoice();
  });

  // Chvíľa na nakreslenie opony; stavba iného mesta a shadery trvajú za ňou.
  scene.time.delayedCall(60, () => {
    if (scene.visit !== visit) return;
    world.wake();
    world.locked = true;
    try {
      if (port3d.stale(city)) port3d.setPlace(city);
    } catch (error) {
      port3d.fail(error);   // onChange spustí plochú verziu
      return;
    }
    open(visit).catch((error) => { fail(error); if (scene.visit === visit) scene.bail(); });
  });
}

/** Index aktívneho lietadla (v poradí data/planes.json). */
export const planeIndex = (active) => Math.max(0, data.get('planes').findIndex((p) => p.id === active));

/** Po postavení: prvá snímka za oponou a otvorenie. */
export function reveal(scene) {
  scene.live = true;
  scene.world.last = 0;
  scene.world.frame(scene.time.now);
  fx.openCurtain(scene);
}

/** Z update scény: jedna snímka letiska. */
export function frameStep(scene, t) {
  if (!scene.live) return;
  const ms = scene.last ? t - scene.last : 16;
  try {
    if (!scene.world.frame(t)) return;
  } catch (error) {
    port3d.fail(error);
    return;
  }
  scene.last = t;
  scene.world.perf.tick(ms, true);   // len meria: tieto obrazovky nesmú znížiť kvalitu letiska
}

/** Zmenilo sa okno? (záber a HTML prvky treba prepočítať) */
export function resized(scene) {
  const size = `${innerWidth}x${innerHeight}`;
  if (size === scene.size) return false;
  scene.size = size;
  return true;
}

export function drawn(world) {
  const { render, memory } = world.renderer.info;
  return { calls: render.calls, triangles: render.triangles, geometries: memory.geometries, textures: memory.textures };
}
