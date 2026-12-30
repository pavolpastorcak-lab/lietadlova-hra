// Rad vo výplate (S2): najprv suvenír, po ňom nová úroveň pilota. Navonok je to jedno predstavenie (rovnaké rozhranie
// ako suvenír): odchod počká na posledné, ťuk mimo kôpok preskočí to, čo práve beží. Každá položka má svoj strop
// (suvenír album.json → payout.maxMs, úroveň port/game.json → hud.levelUp.maxMs), spolu teda najviac 8 s.
import { createDock } from './dock.js';
import { createShow } from './souvenir.js';
import { createLevelUp } from './levelUp.js';

/** got = návšteva mesta alebo null, up = postup z trip.settle alebo null. Vráti rad alebo null (nič neukazovať). */
export function createQueue(scene, got, up) {
  const rising = !!up && up.level > up.from.level;
  if (!got && !rising) return null;
  const dock = createDock(scene);
  const souvenir = createShow(scene, got, dock, rising);
  let level = null;
  try {
    if (rising) level = createLevelUp(scene, up, dock, !!souvenir);
  } catch (error) {
    console.error('[pilot] oslava úrovne zlyhala', error);
  }
  const items = [souvenir, level].filter(Boolean);
  if (!items.length) return null;

  let at = -1, done = false, waiting = null, talk = null;
  const next = () => {
    const item = items[++at];
    if (item) {
      // Veta o lete počká, kým doznejú hlasy: samotný suvenír ju pustí po mene, po úrovni až keď úroveň skončí.
      item.start(item === souvenir && !level ? talk : null);
      item.whenDone(next);
      return;
    }
    done = true;
    if (level) talk?.();
    const fn = waiting;
    waiting = null;
    fn?.();
  };

  return {
    get done() { return done; },
    /** Postup úrovne sa ukáže až vo svojej položke: dovtedy odznak drží starý stav. */
    rising: !!level,
    start(after) { talk = after; next(); },
    update() { items.forEach((i) => { if (!i.done) i.update(); }); },
    place() { dock.place(); items.forEach((i) => i.place()); },
    skip() { items[at]?.skip(); },
    whenDone(fn) { if (done) fn(); else waiting = fn; },
    dispose() {
      items.forEach((i) => i.dispose());
      dock.remove();
    },
    /** Pre robota: polia suveníru navrchu (ako doteraz), úroveň a ikona albumu zvlášť. */
    state() {
      const own = souvenir?.state(), lvl = level?.state() || null;
      return { ...(own || {}), box: own?.box || lvl?.box, level: lvl, item: at, done, dock: dock.box() };
    },
  };
}
