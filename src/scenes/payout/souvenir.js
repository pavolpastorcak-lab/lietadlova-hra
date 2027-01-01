// Predstavenie suveníru vo výplate (S1): figúrka vyskočí nad kôpkami, točí sa, zaznie jej meno a odletí do albumu.
// Odchod zo scény počká na meno (aspoň minMs, najviac maxMs), po minMs ho ťuk mimo kôpok preskočí.
// Pri prvej návšteve mesta s ozdobou po giftMs vyskočí vpravo aj jej karta (giftCard.js).
// Čísla: data/port/album.json → payout. Bez 3D alebo s chybou nie je (mince a zápis návštevy idú ďalej).
import * as save from '../../systems/save.js';
import * as audio from '../../systems/audio.js';
import * as album from '../../systems/album.js';
import * as album3d from '../../systems/album3d.js';
import * as THREE from '../../three/three.js';
import { basis } from '../../three/boarding/math.js';
import { atScreen } from '../../three/arrival/math.js';
import { figure } from '../../three/souvenirs/stock.js';
import { frame } from '../../ui/hudParts.js';
import { dots, sparkles, stars } from '../../ui/albumMarks.js';
import { createShelfPanel } from './shelfPanel.js';
import { createGiftCard } from './giftCard.js';

const UP_VOICE = [null, 'alb_new', 'alb_silver', 'alb_gold'];
const BASE = -0.09;   // spodok podstavca v jednotkách figúrky
const WIDE = 1.2;     // šírka figúrky pri otáčaní; nízke sa zmenšia podľa nej, nech nezasiahnu kôpky
const ease = (u) => u * u * (3 - 2 * u);
const popped = (u) => 1 + 2.70158 * (u - 1) ** 3 + 1.70158 * (u - 1) ** 2;   // prestrelí a usadí sa

/** got = { city, n } z trip.settle. Vráti predstavenie alebo null. Figúrku pridá do sveta hneď (kvôli shaderom a meraniu).
 *  dock = ikona albumu (dock.js); followed = po ňom ide oslava úrovne: kratšie (bez „nový suvenír“) a po odlete mlčí. */
export function createShow(scene, got, dock, followed) {
  if (!got || !album3d.ready()) return null;
  try {
    const cfg = album3d.config(), out = album.outcome(save.get().album, got, cfg.souvenirs);
    if (!out || !cfg.models[got.city]) return null;
    return show(scene, cfg, out, figure(cfg.album, cfg.models[got.city], out.tier), dock, followed);
  } catch (error) {
    console.error('[album] predstavenie suveníru zlyhalo', error);
    return null;
  }
}

function show(scene, cfg, out, fig, dock, followed) {
  const P = cfg.album.payout, view = cfg.album.view, rad = Math.PI / 180;
  // Keď polička stúpne o stupeň, zaznie namiesto vety o suveníri jej veta: tri by sa do maxMs nezmestili.
  const up = followed && out.up === 1 ? null : UP_VOICE[out.up];
  const name = `sou_${out.city}`, keys = out.shelf ? [name, 'alb_shelf'] : [up, name].filter(Boolean);
  audio.preload(keys);
  let panel = null;
  try { panel = out.shelf ? createShelfPanel(scene, cfg, out) : null; } catch (error) { console.error('[album] tabuľka poličky zlyhala', error); }
  let card = null;
  try { card = createGiftCard(scene, cfg, out); } catch (error) { console.error('[album] karta ozdoby zlyhala', error); }
  const minMs = panel || card ? P.shelfMinMs ?? P.minMs : P.minMs;   // tabuľku aj kartu treba stihnúť vidieť
  // poloha a mierka → naklonenie k divákovi → otáčanie → figúrka so stredom v počiatku
  const pivot = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group();
  tilt.rotation.x = view.tilt * rad;
  fig.group.position.y = -(fig.height + BASE) / 2;
  spin.add(fig.group);
  tilt.add(spin);
  pivot.add(tilt);
  scene.world.scene.add(pivot);

  const marks = [], said = [];
  let from = null, flyAt = null, spoken = false, done = false, gone = false, waiting = null;
  const elapsed = () => (from === null ? 0 : scene.time.now - from);
  const flight = () => (flyAt === null ? 0 : Math.min(1, (scene.time.now - flyAt) / P.flyMs));

  const clearMarks = () => { marks.splice(0).forEach((m) => m.remove()); };

  const drawMarks = () => {
    clearMarks();
    if (from === null || flyAt !== null) return;
    const f = frame(), css = (x, y) => [f.x + x * f.k, f.y + y * f.k], low = P.y + P.size / 2;
    marks.push(stars(scene.layer.root, out.tier, ...css(P.x, low + 24), 40 * f.k));
    const next = album.dots(out.n, album.tiersOf(cfg.souvenirs, out.city), out.tier);
    if (next) marks.push(dots(scene.layer.root, next.have, next.need, ...css(P.x, low + 64), 22 * f.k));
    if (out.tier === 3) {
      const [x, y] = css(P.x - P.size / 2, P.y - P.size / 2);
      marks.push(...sparkles(scene.layer.root, { x, y, w: P.size * f.k, h: P.size * f.k }, 34 * f.k));
    }
  };

  // Figúrka na svojom mieste: pred kamerou, čelom k nej; mierka podľa výšky v herných px.
  const pose = () => {
    const shot = scene.shot, w = innerWidth, h = innerHeight, depth = shot.dist * P.depth, u = ease(flight()), t = elapsed();
    const to = dock.at();
    const x = P.x + (to.x - P.x) * u, y = P.y + (to.y - P.y) * u - Math.sin(Math.PI * u) * 90;
    pivot.position.set(...atScreen(shot, x, y, depth, w, h));
    pivot.quaternion.copy(scene.world.rig.cam.quaternion);
    const unit = (P.size * frame().k * 2 * depth * basis(shot).tan) / h / Math.max(fig.height - BASE, WIDE);
    const grow = from === null ? 0.001 : popped(Math.min(1, t / P.popMs));
    pivot.scale.setScalar(unit * Math.max(0.001, grow * (1 - 0.8 * u)));
    spin.rotation.y = view.yaw * rad + (t / 1000 / P.spinSec) * Math.PI * 2;
  };

  const finished = () => {
    done = true;
    pivot.visible = false;
    dock.bump();
    const fn = waiting;
    waiting = null;
    if (fn) scene.time.delayedCall(0, fn);
  };

  const fly = () => {
    if (flyAt !== null || from === null) return;
    flyAt = scene.time.now;
    clearMarks();
    panel?.remove();
    card?.remove();
  };

  return {
    get done() { return done; },
    /** Po otvorení opony: vyskočí a ozve sa; po hlasoch o suveníre nasleduje after(). */
    async start(after) {
      from = scene.time.now;
      drawMarks();
      panel?.show();
      dock.show();
      audio.play('sfx_star');
      for (const key of keys) {
        if (gone || (followed && flyAt !== null)) return;
        said.push(key);
        if (key === 'alb_shelf') panel?.light();
        await audio.play(key);
      }
      spoken = true;
      if (!gone) after?.();
    },
    update() {
      if (done) return;
      const t = elapsed();
      if (card && !card.shown && from !== null && flyAt === null && t >= P.giftMs) card.show();
      if (from !== null && ((spoken && t >= minMs) || t >= P.maxMs - P.flyMs)) fly();
      pose();
      if (flight() >= 1) finished();
    },
    /** Po zmene okna. */
    place() {
      if (from !== null) drawMarks();
      if (flyAt === null) { panel?.place(); card?.place(); }
      if (!done) pose();
    },
    /** Ťuk mimo kôpok: po minMs (s tabuľkou poličky shelfMinMs) sa nečaká na koniec hlasov. */
    skip() { if (elapsed() >= minMs) fly(); },
    /** fn zavolá, keď figúrka doletí (hneď, ak už doletela). */
    whenDone(fn) { if (done) fn(); else waiting = fn; },
    dispose() {
      gone = true;
      clearMarks();
      panel?.remove();
      card?.remove();
      scene.world.scene.remove(pivot);
      fig.dispose();
    },
    /** Pre robota: stupeň, čo zaznelo a kde je figúrka aj so značkami (herné px). */
    state: () => ({
      city: out.city, tier: out.tier, up: out.up, shelf: out.shelf, said: [...said], ms: elapsed(), flying: flyAt !== null, done,
      panel: panel?.state() || null, gift: card?.state() || null, box: { x: P.x - P.size / 2, y: P.y - P.size / 2, w: P.size, h: P.size + 80 },
    }),
  };
}
