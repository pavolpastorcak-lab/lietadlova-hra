// Batožina v hale: kufor potiahni na pás. Vedľa pásu sa vráti k majiteľovi. Za každý kufor na páse 1 úsmev.
import * as audio from '../../systems/audio.js';
import { BAG, inZone, onPlane, pickZone } from '../../three/hall/math.js';

export function bags(h, done) {
  const { people, bags: list, time, timing, scene, layout: L, drag } = h;
  const B = L.belt, from = L.bagsX + B.from, to = L.bagsX + B.to;
  let left = list.length, held = -1;
  const sound = audio.loop('sfx_belt');
  h.cleanup(() => sound.stop());
  h.moving = true;

  // Kufor je pod prstom: stred kufra leží na vodorovnej rovine vo výške drag.y.
  const follow = (pt) => {
    const at = h.toScreen(pt), bag = list[held];
    const p = onPlane(h.cam, at.x, at.y, innerWidth, innerHeight, drag.y);
    if (!p) return;
    bag.x = Math.min(to + 2, Math.max(from - 3, p.x));
    bag.z = Math.min(L.rowZ[1] + 4, Math.max(L.wallZ + 1, p.z));
    bag.y = drag.y - (BAG.h * bag.size) / 2;
    bag.top = true;
    const over = inZone(h.beltZone(), at.x, at.y);
    bag.floor = over && bag.y > B.y ? B.y + 0.02 : 0.02;
    h.glow(over ? 0.7 : 0.28);
  };

  const ride = (i) => {
    const bag = list[i];
    bag.floor = B.y + 0.02;
    scene.tweens.add({
      targets: bag, x: Math.min(to - 1.5, Math.max(from + 1, bag.x)), y: B.y, z: B.z, yaw: 0, duration: timing.toBeltMs,
      onComplete: () => scene.tweens.add({
        targets: bag, x: to + 2.2, duration: timing.rideMs,
        onComplete: () => {
          bag.scale = 0;
          people[i].smile = 1;
          h.smiled();
          h.hop(i);
          if (--left === 0) time.delayedCall(timing.doneMs, () => { sound.stop(); h.moving = false; done(); });
        },
      }),
    });
  };

  h.on('dragStart', (pt) => {
    const at = h.toScreen(pt);
    held = pickZone(h.bagZones((k) => !list[k].done), at.x, at.y);
    if (held < 0) return;
    scene.tweens.killTweensOf(list[held]);   // chytený ešte počas návratu k majiteľovi
    follow(pt);
  });
  h.on('drag', (pt) => { if (held >= 0) follow(pt); });
  h.on('dragEnd', (pt) => {
    if (held < 0) return;
    const i = held, at = h.toScreen(pt);
    held = -1;
    list[i].top = false;
    h.glow(0);
    if (inZone(h.beltZone(), at.x, at.y)) { list[i].done = true; ride(i); return; }
    scene.tweens.add({ targets: list[i], x: list[i].home.x, y: 0, z: list[i].home.z, duration: timing.backMs, onComplete: () => { list[i].floor = 0.02; } });
  });
}
