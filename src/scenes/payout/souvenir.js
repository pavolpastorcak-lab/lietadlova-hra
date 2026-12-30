// Predstavenie suveníru vo výplate (S1): figúrka vyskočí nad kôpkami, točí sa, zaznie jej meno a odletí do albumu.
// Odchod zo scény počká na meno (aspoň minMs, najviac maxMs), po minMs ho ťuk mimo kôpok preskočí.
// Čísla: data/port/album.json → payout. Bez 3D alebo s chybou nie je (mince a zápis návštevy idú ďalej).
import * as data from '../../systems/data.js';
import * as save from '../../systems/save.js';
import * as audio from '../../systems/audio.js';
import * as album from '../../systems/album.js';
import * as album3d from '../../systems/album3d.js';
import * as THREE from '../../three/three.js';
import { basis } from '../../three/boarding/math.js';
import { atScreen } from '../../three/arrival/math.js';
import { figure } from '../../three/souvenirs/stock.js';
import { add, addIcon, frame, rim } from '../../ui/hudParts.js';
import { dots, sparkles, stars } from '../../ui/albumMarks.js';

const UP_VOICE = [null, 'alb_new', 'alb_silver', 'alb_gold'];
const BASE = -0.09;   // spodok podstavca v jednotkách figúrky
const WIDE = 1.2;     // šírka figúrky pri otáčaní; nízke sa zmenšia podľa nej, nech nezasiahnu kôpky
const ease = (u) => u * u * (3 - 2 * u);
const popped = (u) => 1 + 2.70158 * (u - 1) ** 3 + 1.70158 * (u - 1) ** 2;   // prestrelí a usadí sa

/** got = { city, n } z trip.settle. Vráti predstavenie alebo null. Figúrku pridá do sveta hneď (kvôli shaderom a meraniu). */
export function createShow(scene, got) {
  if (!got || !album3d.ready()) return null;
  try {
    const cfg = album3d.config(), out = album.outcome(save.get().album, got, cfg.souvenirs);
    if (!out || !cfg.models[got.city]) return null;
    return show(scene, cfg, out, figure(cfg.album, cfg.models[got.city], out.tier));
  } catch (error) {
    console.error('[album] predstavenie suveníru zlyhalo', error);
    return null;
  }
}

function show(scene, cfg, out, fig) {
  const P = cfg.album.payout, view = cfg.album.view, rad = Math.PI / 180;
  // Pri zaplnenej poličke zaznie namiesto „nový suvenír“ jej veta: tri by sa do maxMs nezmestili.
  const name = `sou_${out.city}`, keys = out.shelf ? [name, 'alb_shelf'] : [UP_VOICE[out.up], name].filter(Boolean);
  audio.preload(keys);
  // poloha a mierka → naklonenie k divákovi → otáčanie → figúrka so stredom v počiatku
  const pivot = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group();
  tilt.rotation.x = view.tilt * rad;
  fig.group.position.y = -(fig.height + BASE) / 2;
  spin.add(fig.group);
  tilt.add(spin);
  pivot.add(tilt);
  scene.world.scene.add(pivot);

  const marks = [], said = [];
  let from = null, flyAt = null, spoken = false, done = false, gone = false, waiting = null, icon = null;
  const elapsed = () => (from === null ? 0 : scene.time.now - from);
  const flight = () => (flyAt === null ? 0 : Math.min(1, (scene.time.now - flyAt) / P.flyMs));

  // Miesto ikony albumu vľavo dole v herných px (tam, kde je na letisku tlačidlo).
  const home = () => {
    const f = frame(), B = cfg.album.button;
    return { x: (B.margin + B.size / 2 - f.x) / f.k, y: (innerHeight - B.margin - B.size / 2 - f.y) / f.k };
  };

  const clearMarks = () => { marks.splice(0).forEach((m) => m.remove()); };

  const drawMarks = () => {
    clearMarks();
    if (from === null || flyAt !== null) return;
    const f = frame(), css = (x, y) => [f.x + x * f.k, f.y + y * f.k], low = P.y + P.size / 2;
    marks.push(stars(scene.layer.root, out.tier, ...css(P.x, low + 24), 40 * f.k));
    const next = album.dots(out.n, cfg.souvenirs.tiers);
    if (next) marks.push(dots(scene.layer.root, next.have, next.need, ...css(P.x, low + 64), 22 * f.k));
    if (out.tier === 3) {
      const [x, y] = css(P.x - P.size / 2, P.y - P.size / 2);
      marks.push(...sparkles(scene.layer.root, { x, y, w: P.size * f.k, h: P.size * f.k }, 34 * f.k));
    }
  };

  const drawIcon = () => {
    icon?.remove();
    const B = cfg.album.button, icons = data.get('icons');
    icon = add(scene.layer.root, 'div', {}, { ...rim(icons.style), position: 'absolute', left: `${B.margin}px`, bottom: `${B.margin}px`,
      width: `${B.size}px`, height: `${B.size}px`, boxSizing: 'border-box', borderStyle: 'solid', borderRadius: '50%',
      display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' });
    addIcon(icon, icons, 'album', Math.round(B.size * 0.7));
  };

  // Figúrka na svojom mieste: pred kamerou, čelom k nej; mierka podľa výšky v herných px.
  const pose = () => {
    const shot = scene.shot, w = innerWidth, h = innerHeight, depth = shot.dist * P.depth, u = ease(flight()), t = elapsed();
    const to = home();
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
    icon?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 220);
    const fn = waiting;
    waiting = null;
    if (fn) scene.time.delayedCall(0, fn);
  };

  const fly = () => {
    if (flyAt !== null || from === null) return;
    flyAt = scene.time.now;
    clearMarks();
  };

  return {
    get done() { return done; },
    /** Po otvorení opony: vyskočí a ozve sa; po hlasoch o suveníre nasleduje after(). */
    async start(after) {
      from = scene.time.now;
      drawMarks();
      drawIcon();
      audio.play('sfx_star');
      for (const key of keys) {
        if (gone) return;
        said.push(key);
        await audio.play(key);
      }
      spoken = true;
      if (!gone) after?.();
    },
    update() {
      if (done) return;
      const t = elapsed();
      if (from !== null && ((spoken && t >= P.minMs) || t >= P.maxMs - P.flyMs)) fly();
      pose();
      if (flight() >= 1) finished();
    },
    /** Po zmene okna. */
    place() {
      if (from !== null) { drawIcon(); drawMarks(); }
      if (!done) pose();
    },
    /** Ťuk mimo kôpok: po minMs sa nečaká na koniec mena. */
    skip() { if (elapsed() >= P.minMs) fly(); },
    /** fn zavolá, keď figúrka doletí (hneď, ak už doletela). */
    whenDone(fn) { if (done) fn(); else waiting = fn; },
    dispose() {
      gone = true;
      clearMarks();
      icon?.remove();
      scene.world.scene.remove(pivot);
      fig.dispose();
    },
    /** Pre robota: stupeň, čo zaznelo a kde je figúrka aj so značkami (herné px). */
    state: () => ({
      city: out.city, tier: out.tier, up: out.up, shelf: out.shelf, said: [...said], ms: elapsed(), flying: flyAt !== null, done,
      box: { x: P.x - P.size / 2, y: P.y - P.size / 2, w: P.size, h: P.size + 80 },
    }),
  };
}
