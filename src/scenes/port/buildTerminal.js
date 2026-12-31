// Väčší terminál v kladivku (K2): karta, okno s potrebným odznakom, zvýraznenie, kúpa a radostný rast. Terminál stojí
// vždy na svojom mieste, preto sa nevyberá miesto a nedá sa zdvihnúť. Po kúpe sa stavanie zavrie a kamera ukáže
// terminál zboku (zhora by rast do výšky nebolo vidno). Pravidlá sú v systems/terminal.js, čísla v builds.json.
import * as data from '../../systems/data.js';
import * as save from '../../systems/save.js';
import * as audio from '../../systems/audio.js';
import * as port3d from '../../systems/port3d.js';
import * as terminal from '../../systems/terminal.js';
import { createBadge } from '../../ui/pilotBadge.js';
import { add } from '../../ui/hudParts.js';

export const ID = 'terminal';
const smooth = (u) => u * u * (3 - 2 * u);
// Výška pri raste: z nízkej pomaly hore, dorastie trochu vyššie a sadne si (aby rast bolo naozaj vidno).
const rise = (u) => (u < 0.75 ? 0.45 + 0.63 * smooth(u / 0.75) : 1.08 - 0.08 * smooth((u - 0.75) / 0.25));

export function createTerminal({ scene, world, cfg, kit }) {
  const T = cfg.terminal, cache = new Map(), timers = [];
  const once = (key, make) => cache.get(key) || cache.set(key, make()).get(key);
  const picture = (shape, w, h, locked) => once(`${!!shape?.wing}:${w}:${h}:${locked}`, () => kit.pictures.terminalPicture(world, shape, w, h, locked));
  const badge = (parent, number, size) => {
    const b = createBadge(parent, { ...data.get('port/game').hud.badge, size });
    b.set({ number, part: 0 });
    return b.node;
  };
  let t = 0, pulsing = false;

  const mesh = () => world.buildings.terminal;
  const still = () => { mesh().scale.setScalar(1); pulsing = false; };

  return {
    /** Karta do police stavieb, alebo null bez dát. */
    card(selected) {
      if (!T?.stages?.length) return null;
      const s = save.get(), n = terminal.next(s, cfg);
      const kind = !n ? 'done' : !n.open ? 'level' : s.coins >= n.price ? 'buy' : 'short';
      const c = { tab: 'build', id: ID, kind, price: n?.price, have: s.coins, selected,
        picture: picture(n ? n.shape : terminal.shapeOf(s, cfg), 104, kind === 'short' ? 58 : 76, kind === 'level') };
      if (kind === 'level') {
        c.corner = once(`c:${n.badge}`, () => {
          const node = badge(document.createDocumentFragment(), n.badge, 58);
          Object.assign(node.style, { right: '0', bottom: '0' });
          return node;
        });
      }
      return c;
    },
    /** Okno pre zamknutý stupeň: ako bude terminál vyzerať a aký odznak treba. */
    panel() {
      const n = terminal.next(save.get(), cfg);
      if (!n) return null;
      return { souvenirs: [], picture: once(`p:${n.stage}`, () => {
        const box = add(document.createDocumentFragment(), 'div', {}, { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' });
        box.appendChild(kit.pictures.terminalPicture(world, n.shape, 420, 170, false));
        badge(box, n.badge, 132).style.position = 'relative';
        return box;
      }) };
    },
    price: () => terminal.next(save.get(), cfg)?.price,
    /** Stred terminálu pre krúžok v pohľade zhora. */
    spot: () => ({ id: ID, x: world.layout.terminal.x, z: world.layout.terminal.z, w: world.layout.terminal.width, d: world.layout.terminal.depth }),
    /** Vybraný terminál mierne „dýcha“. */
    highlight(on, dt) {
      if (!on) { if (pulsing) still(); return; }
      pulsing = true;
      t += dt;
      mesh().scale.setScalar(1.02 + 0.025 * Math.sin(t * 6));
    },
    /** Kúpa (jeden zápis: mince aj stupeň). false = nie je za čo alebo nie je odomknuté. */
    buy() {
      if (!terminal.buy(save.get(), cfg)) return false;
      save.save();
      return true;
    },
    /** Po kúpe: kamera k terminálu, nový tvar vyrastie, iskry a pochvala; potom späť domov. */
    raise() {
      const view = T.view, later = (ms, fn) => timers.push(scene.time.delayedCall(ms, fn));
      scene.busy = world.locked = true;
      world.rig.focus({ ...view });   // v užšom okne kamera ustúpi (rig.fit), krídlo ostane v zábere
      later(T.cameraMs, () => {
        port3d.raiseTerminal(cfg.city);
        const m = mesh();
        m.scale.y = rise(0);
        world.anims.add(T.growMs / 1000, (u) => { m.scale.y = rise(u); }, () => { m.scale.y = 1; world.shadows(); });
        const at = world.layout.terminal;
        for (let i = 0; i < 40; i++) {
          world.fx.spark(m.position.clone().set(at.x + (Math.random() - 0.5) * at.width, 6 + Math.random() * 14, at.z + Math.random() * 10));
        }
        audio.play('sfx_star');
        audio.play('st_build_done');
      });
      later(T.cameraMs + T.showMs, () => {
        timers.length = 0;
        world.rig.home();
        scene.busy = world.locked = false;
      });
    },
    /** Odchod zo scény uprostred rastu: nič nezostane zväčšené ani zamknuté. */
    stop() {
      if (timers.length) world.locked = false;
      timers.splice(0).forEach((x) => x.remove());
      still();
    },
    clear: () => cache.clear(),
  };
}
