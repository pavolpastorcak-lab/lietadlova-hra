// 3D letisko ako domov: načíta Three až za behu (hra musí nabehnúť aj bez neho), drží jediný svet
// po celý beh hry a stará sa o poistku. Keď 3D zlyhá, domovom je mapa ako predtým.
import * as data from './data.js';

const STEPS = 10;                 // približný počet krokov stavby (ukazovateľ načítania)
let world = null, overlay = null;
let state = 'off';                // off = nenačítané, ok, lost = grafika stratila kontext, dead = do obnovenia stránky
let lostAt = -Infinity;
const subs = new Set();

export const ready = () => state === 'ok';
export const homeScene = () => (ready() ? 'Port' : 'Map');
export const get = () => ({ world, overlay, state });

/** Zmena stavu (ok/lost/dead). Vráti funkciu na odhlásenie. */
export function onChange(fn) { subs.add(fn); return () => subs.delete(fn); }

function set(next) {
  if (state === next || state === 'dead') return;
  state = next;
  if (state !== 'ok') overlay?.hide();
  [...subs].forEach((fn) => fn(state));
}

export function fail(error) {
  console.warn('[3D] vypínam, hra pokračuje s mapou', error);
  set('dead');
}

// Medzi krokmi stavby dostane prehliadač snímku, aby sa ukazovateľ pohol.
const pause = () => new Promise((done) => {
  let go = () => { go = () => {}; setTimeout(done, 0); };
  requestAnimationFrame(() => go());
  setTimeout(() => go(), 100);    // skrytá stránka nekreslí
});

function worldData() {
  const models = data.get('port/models');
  const game = data.get('port/game');
  const layout = data.get('port/layout');
  const camera = { ...layout.camera, home: { ...layout.camera.home, ...game.home } };   // v hre je domáci pohľad bližšie k hangáru
  return {
    pal: data.get('port/palette'), layout: { ...layout, camera }, day: data.get('port/day'),
    quality: game.quality,
    planes: data.get('planes').map((p) => ({ ...models.find((m) => m.id === p.model.type), livery: p.model.livery })),
  };
}

/** Postaví letisko. progress(0..1). Nikdy nevyhodí chybu a nezasekne sa. */
export async function load(progress = () => {}) {
  if (state !== 'off') return;
  try {
    const cfg = data.get('port/game');
    // Limit len na sťahovanie modulov, stavba potom beží po krokoch.
    const late = new Promise((_, no) => setTimeout(() => no(new Error('3D sa nenačítalo včas')), cfg.loadTimeoutMs));
    const [{ World }, ui] = await Promise.race([Promise.all([import('../three/world.js'), import('../ui/portOverlay.js')]), late]);
    overlay = ui.createOverlay(cfg.hud, data.get('icons'));
    world = new World(overlay.canvas, worldData(), new URLSearchParams(location.search),
      { turn: overlay.turn, fps: overlay.fps, builds: false, coins: false });
    watchContext(overlay.canvas, cfg.contextLoss.repeatMs);
    let n = 0;
    for (const _ of world.steps()) {
      progress(Math.min(1, ++n / STEPS));
      await pause();
    }
    await world.warm();
    progress(1);
    if (state === 'off') set('ok');
  } catch (error) {
    fail(error);
  }
}

// Jednorazový výpadok grafiky: na mapu a po obnovení späť. Druhý krátko po prvom: koniec do obnovenia stránky.
function watchContext(canvas, repeatMs) {
  canvas.addEventListener('webglcontextlost', () => {
    const now = performance.now();
    set(now - lostAt < repeatMs ? 'dead' : 'lost');
    lostAt = now;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (state !== 'lost') return;
    world.shadows();
    set('ok');
  });
}
