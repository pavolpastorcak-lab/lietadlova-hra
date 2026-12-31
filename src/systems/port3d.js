// 3D letisko ako domov: načíta Three až za behu (hra musí nabehnúť aj bez neho), drží jediný svet
// po celý beh hry a stará sa o poistku. Keď 3D zlyhá, domovom je mapa ako predtým.
// Vzhľad letiska sa riadi mestom, v ktorom lietadlo stojí (systems/places.js), a počasím (systems/weather.js).
import * as data from './data.js';
import * as save from './save.js';
import * as places from './places.js';
import * as weather from './weather.js';
import * as builds from './builds.js';
import * as terminal from './terminal.js';
import { paintFlag, flagWidth, UNIT_H } from '../ui/flagPaint.js';

const STEPS = 10;                 // približný počet krokov stavby (ukazovateľ načítania)
const FLAG = { w: 384, h: 256 };  // plátno vlajky je pre všetky krajiny rovnako veľké
let world = null, overlay = null, flagCanvas = null, built = null, budget = null, kit = null;
let state = 'off';                // off = nenačítané, ok, lost = grafika stratila kontext, dead = do obnovenia stránky
let lostAt = -Infinity;
const subs = new Set();
let bridges = {};                 // mestá so zasunutým rukávom: { mesto: podoba }, z boarding.json (dodá hall.js)
export const setBridges = (cities) => { bridges = cities || {}; };

export const ready = () => state === 'ok';
export const homeScene = () => (ready() ? 'Port' : 'Map');
export const get = () => ({ world, overlay, state });
/** 3D časti režimu stavania (scenes/port/build.js ich nesmie načítať staticky: hra musí nabehnúť aj bez 3D). */
export const buildKit = () => kit;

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

// Namaľuje vlajku krajiny na plátno a doplní jej tvar; bez kresby v dátach vlajka nie je.
function dressFlag(flag, dest) {
  const def = flag && ((data.get('flags') || {}).flags || {})[dest.flag];
  if (!def) return null;
  const ctx = flagCanvas.getContext('2d');
  const width = Math.round((flagWidth(def) / UNIT_H) * FLAG.h);
  ctx.clearRect(0, 0, FLAG.w, FLAG.h);
  paintFlag(ctx, def, 0, 0, width, FLAG.h);
  ctx.strokeStyle = 'rgba(45,55,75,0.7)';   // obrys: biela nezapadne do oblohy
  ctx.lineWidth = 7;
  ctx.strokeRect(3.5, 3.5, width - 7, FLAG.h - 7);
  return { ...flag, aspect: width / FLAG.h, used: width / FLAG.w };
}

// Väčší terminál (K2) stojí len doma; jeho stupeň patrí do kľúča, aby sa letisko po zmene postavilo nanovo.
const home = (city) => { const cfg = data.get('port/builds'); return city === cfg?.city ? cfg : null; };
const keyNow = (city) => `${places.keyOf(city, weather.at(city))}|${home(city) ? terminal.built(save.get(), home(city)) : 0}`;

/** Letisko mesta. Neznáme mesto = mierne okolie bez vlajky. */
function placeFor(city) {
  const dest = data.destination(city);
  const place = places.spec(data.get('port/places'), data.get('port/palette'), dest, weather.at(city));
  place.flag = dressFlag(place.flag, dest);
  if (home(city)) {
    place.terminal = terminal.shapeOf(save.get(), home(city));
    place.shape = { ...place.shape, strip: data.get('port/layout').strip };   // druhá dráha na pohľad (K3)
  } else place.standing = bridges[city] || 0;   // zasunutý rukáv v cudzine (K4)
  return place;
}

/** Treba letisko postaviť nanovo (iné mesto alebo počasie)? */
export const stale = (city) => ready() && keyNow(city) !== built;

/** Postaví letisko mesta nanovo. Volá sa za oponou; chybu vyhodí volajúcemu. */
export function setPlace(city) {
  world.setPlace(placeFor(city));
  built = keyNow(city);
  dress(city);
}

/** Po kúpe väčšieho terminálu doma: vymení len terminál (scenes/port/buildTerminal.js). */
export function raiseTerminal(city) {
  world.setTerminal(home(city) ? terminal.shapeOf(save.get(), home(city)) : undefined);
  built = keyNow(city);
}

// Postavené veci (len v meste stavania), pozri three/build/layer.js.
function dress(city) {
  if (!world.built) return;   // bez port/builds.json sa nestavia nič
  world.built.city = city;
  world.built.show();
}

/** Vstup na letisko (za oponou): dnešné stavby a poistka rozpočtu; release() ju pri odchode zruší. */
export function tidy() {
  world.built?.show();
  const limit = data.get('port/builds')?.budget?.triangles;
  return limit > 0 ? budget.tidy(world, limit) : null;
}
export const release = () => { if (world) budget?.release(world); };
/** Zmestí sa ešte jedna sieť (vykreslenie a trojuholníky) popri tom, čo je na letisku? Kvôli nej sa nič neskrýva. */
export function room(triangles) {
  const max = data.get('port/builds')?.budget || {};
  return (!(max.triangles > 0) || budget.census(world.scene) + triangles <= max.triangles)
    && (!(max.calls > 0) || budget.draws(world.scene) + 1 <= max.calls);
}

function worldData(city) {
  const models = data.get('port/models');
  const game = data.get('port/game');
  const layout = data.get('port/layout');
  const camera = { ...layout.camera, home: { ...layout.camera.home, ...game.home } };   // v hre je domáci pohľad bližšie k hangáru
  return {
    pal: data.get('port/palette'), layout: { ...layout, camera }, day: data.get('port/day'),
    quality: game.quality,
    planes: data.get('planes').map((p) => ({ ...models.find((m) => m.id === p.model.type), livery: p.model.livery })),
    place: placeFor(city), flagCanvas,
  };
}

/** Postaví letisko. progress(0..1). Nikdy nevyhodí chybu a nezasekne sa. */
export async function load(progress = () => {}) {
  if (state !== 'off') return;
  try {
    const cfg = data.get('port/game');
    // Limit len na sťahovanie modulov, stavba potom beží po krokoch.
    const late = new Promise((_, no) => setTimeout(() => no(new Error('3D sa nenačítalo včas')), cfg.loadTimeoutMs));
    const [{ World }, ui, { BuildLayer }, guard, stage, pictures, view, foreign] = await Promise.race([Promise.all(['../three/world.js',
      '../ui/portOverlay.js', '../three/build/layer.js', '../three/build/budget.js', '../three/build/stage.js',
      '../three/build/pictures.js', '../three/build/view.js', '../three/foreign.js'].map((m) => import(m))), late]);
    budget = guard;
    kit = { stage, pictures, view, foreign };
    overlay = ui.createOverlay(cfg.hud, data.get('icons'), (data.get('flags') || {}).flags || {});
    flagCanvas = Object.assign(document.createElement('canvas'), { width: FLAG.w, height: FLAG.h });
    const city = save.get().location;
    world = new World(overlay.canvas, worldData(city), new URLSearchParams(location.search),
      { turn: overlay.turn, fps: overlay.fps, builds: false, coins: false });
    built = keyNow(city);
    watchContext(overlay.canvas, cfg.contextLoss.repeatMs);
    let n = 0;
    for (const _ of world.steps()) {
      progress(Math.min(1, ++n / STEPS));
      await pause();
    }
    const cfgBuild = data.get('port/builds');
    if (cfgBuild) world.built = new BuildLayer(world, cfgBuild, data.get('decor/models'), () => builds.placed(save.get(), cfgBuild));
    dress(city);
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
