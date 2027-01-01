// Načítanie a validácia JSON dát z data/. Obsah hry je len tu, nie v kóde.
import { validateLevel } from '../scenes/apron/board.js';
import { checkPort } from './portData.js';
import { checkBuilds } from './buildData.js';
import { checkPlaces } from './placeData.js';
import { checkFlagData } from './flagData.js';
import { checkIconData } from './iconData.js';
import * as voiceData from './voiceData.js';

const KEYS = ['destinations', 'planes', 'airport', 'flights', 'economy', ...voiceData.FILES, 'sprites', 'puzzles', 'parent', 'flags', 'icons',
  'port/game', 'port/layout', 'port/models', 'port/palette', 'port/day'];   // 3D letisko

// Povinné polia pre položky (pole = zoznam položiek, objekt = priamo).
const REQUIRED = {
  destinations: ['id', 'country', 'flag', 'maps', 'weather', 'voice', 'geo'],
  planes: ['id', 'sprites', 'capacity', 'range', 'engine', 'cost', 'scale', 'kmh'],
  tiers: ['durationSec', 'speed', 'payMult'],
  stations: ['id', 'x', 'voice'],
  economy: ['startCoins', 'basePerPassenger', 'tipPerStar', 'tipPerSmile'],
};

const TIMES = ['day', 'dusk', 'night'];

const FLIGHT_DEFAULTS = {
  minX: 160, maxX: 900, minY: 140, maxY: 700, followMs: 120, followXMs: 220, speed: 420,
  invulnMs: 1200, fingerOffsetX: -140, returnMs: 800, returnX: 300, returnY: 400,
  tiltMaxDeg: 12, tiltVy: 400, tiltSmoothMs: 80, homeZone: { x: 70, y: 70, w: 130, h: 130 },
};

const CRUISE_DEFAULTS = { rateMin: 0.85, rateMax: 1.25, vxForMax: 500, smoothMs: 250 };

const store = {};
const warnedLang = new Set();

// Čítajú sa ako text: chýbajúci ani pokazený súbor nesmie zhodiť hru (letisko bude mierne a bez vlajky, resp. bez stavieb).
const PLACES = 'port/places';
const SOFT = [PLACES, 'port/builds', 'souvenirs', 'decor/models'];

export function queueLoad(scene) {
  KEYS.forEach((k) => scene.load.json(k, `./data/${k}.json`));
  SOFT.forEach((k) => scene.load.text(k, `./data/${k}.json`));
}

function readSoft(scene, key) {
  try {
    const text = scene.cache.text && scene.cache.text.get(key);
    return text ? JSON.parse(text) : scene.cache.json.get(key) || null;   // Node testy majú len json
  } catch {
    return null;
  }
}

function checkItems(name, items, fields, errors) {
  if (!Array.isArray(items) || items.length === 0) {
    errors.push(`${name}: očakávam neprázdne pole`);
    return;
  }
  items.forEach((it, i) => {
    fields.forEach((f) => {
      if (it == null || (it[f] === undefined && !(f === 'voice' && it.needs))) errors.push(`${name}[${i}]: chýba "${f}"`);
    });
  });
}

// Bezpečnostná kontrola: každý kufor sa musí dať zložiť z dostupných vecí.
function checkSecurity(sec, errors) {
  if (!sec) { errors.push('airport.security: chýba blok'); return; }
  ['bags', 'itemsPerBag', 'firstBagForbidden', 'idleHintSec'].forEach((f) => {
    if (typeof sec[f] !== 'number') errors.push(`airport.security: chýba "${f}"`);
  });
  const fpb = sec.forbiddenPerBag;
  if (!Array.isArray(fpb) || !fpb.length) { errors.push('airport.security: "forbiddenPerBag" má byť neprázdne pole'); return; }
  if (!Array.isArray(sec.items)) { errors.push('airport.security: chýba "items"'); return; }
  const forb = sec.items.filter((i) => i.type === 'forbidden').length;
  const allowed = sec.items.filter((i) => i.type === 'allowed').length;
  if (forb < Math.max(...fpb, sec.firstBagForbidden)) errors.push('airport.security: málo zakázaných vecí');
  if (allowed < sec.itemsPerBag - Math.min(...fpb, sec.firstBagForbidden)) errors.push('airport.security: málo povolených vecí');
  const p = sec.panel;
  ['x', 'y', 'w', 'h', 'itemSize', 'binX', 'binSize'].forEach((f) => {
    if (!p || typeof p[f] !== 'number') errors.push(`airport.security.panel: chýba "${f}"`);
  });
  if (!p || !Array.isArray(p.itemXs) || p.itemXs.length < sec.itemsPerBag) errors.push('airport.security.panel: "itemXs" má mať položku pre každú vec');
}

// Trasy: base + stupne podľa km (zoradené, posledný bez upTo), geo v destináciách.
function checkFlights(fl, dests, errors) {
  if (!fl || !fl.base || !Array.isArray(fl.base.obstacles) || !fl.base.stars) { errors.push('flights.base: chýba (obstacles, stars)'); return; }
  const fc = fl.base.faces;
  ['recoverSec', 'size', 'gap', 'maxRow', 'x', 'y', 'shakeMs'].forEach((f) => {
    if (!fc || typeof fc[f] !== 'number' || !(fc[f] > 0)) errors.push(`flights.base.faces: "${f}" má byť číslo > 0`);
  });
  if (!Array.isArray(fl.byKm) || !fl.byKm.length) { errors.push('flights.byKm: očakávam neprázdne pole'); return; }
  fl.byKm.forEach((t, i) => {
    REQUIRED.tiers.forEach((f) => { if (t[f] === undefined) errors.push(`flights.byKm[${i}]: chýba "${f}"`); });
    const last = i === fl.byKm.length - 1;
    if (last && t.upTo !== undefined) errors.push('flights.byKm: posledný stupeň nemá mať "upTo"');
    if (!last && !(t.upTo > 0)) errors.push(`flights.byKm[${i}]: chýba "upTo"`);
    if (!last && i > 0 && !(t.upTo > fl.byKm[i - 1].upTo)) errors.push(`flights.byKm[${i}]: "upTo" musí rásť`);
    if (t.time !== undefined && !TIMES.includes(t.time)) errors.push(`flights.byKm[${i}]: "time" má byť day, dusk alebo night`);
  });
  (dests || []).forEach((d) => {
    const g = d.geo;
    if (!g || typeof g.lat !== 'number' || typeof g.lon !== 'number') errors.push(`destinations ${d.id}: geo.lat/lon musia byť čísla`);
    const n = d.countryName;
    if (!n || !n.intl || !n.local) errors.push(`destinations ${d.id}: countryName.intl a .local sú povinné`);
  });
}

// Hádanky: tvar levelu a riešiteľnosť (slepá ulička = chyba dát).
function checkPuzzles(list, flights, errors) {
  if (!Array.isArray(list) || !list.length) { errors.push('puzzles: očakávam neprázdne pole'); return; }
  list.forEach((lv, i) => validateLevel(lv).forEach((e) => errors.push(`puzzles[${i}] ${lv && lv.id}: ${e}`)));
  const ids = new Set(list.map((lv) => lv && lv.id));
  ((flights && flights.byKm) || []).forEach((t, i) => {
    if (t.puzzles === undefined) return;
    if (!Array.isArray(t.puzzles)) { errors.push(`flights.byKm[${i}]: "puzzles" má byť pole`); return; }
    t.puzzles.forEach((id) => { if (!ids.has(id)) errors.push(`flights.byKm[${i}]: neznáma hádanka "${id}"`); });
  });
}

// Voliteľná búrka v lete: destinations[].flightWeather + sprites.fx.storm (ak ju niektoré mesto používa).
// Mapy: maps z sprites.json → maps s číselným x, y. Prázdne {} = mesto len na glóbuse (na plochej mape nie je).
function checkMaps(dests, sprites, errors) {
  const known = (sprites && sprites.maps) || {};
  if (!Object.keys(known).length) errors.push('sprites: chýba "maps"');
  (dests || []).forEach((d) => {
    if (!d.maps || typeof d.maps !== 'object') errors.push(`destinations ${d.id}: chýba "maps" (aj prázdne {})`);
    const ks = Object.keys(d.maps || {});
    ks.forEach((m) => {
      const p = d.maps[m];
      if (!known[m]) errors.push(`destinations ${d.id}: mapa "${m}" nie je v sprites.json → maps`);
      if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') errors.push(`destinations ${d.id}: maps.${m} potrebuje čísla x, y`);
    });
  });
}

function checkWeather(dests, sprites, errors) {
  const list = (dests || []).filter((d) => d.flightWeather !== undefined);
  list.forEach((d) => {
    const w = d.flightWeather;
    if (!w || typeof w.stormFrom !== 'number' || w.stormFrom < 0 || w.stormFrom >= 1) errors.push(`destinations ${d.id}: flightWeather.stormFrom má byť číslo 0–1`);
    if (!w || !(w.stormCloudEvery > 0)) errors.push(`destinations ${d.id}: flightWeather.stormCloudEvery má byť > 0`);
  });
  checkTime(sprites, errors);
  checkSeason(sprites, errors);
  const wx = sprites && sprites.fx && sprites.fx.weather;
  if (!wx || !wx.flight || !Array.isArray(wx.flight.out) || !wx.snow || !wx.winter || !wx.backdrop) {
    errors.push('sprites.fx.weather: chýba blok (flight.out, snow, winter, backdrop)');
  }
  const st = sprites && sprites.fx && sprites.fx.storm;
  if (list.length && (!st || !st.rain || !(st.rampSec > 0))) errors.push('sprites.fx.storm: chýba blok (rampSec, rain)');
}

// Vianoce (V1, voliteľné): sprites.fx.season.xmas = rozsah dátumov, sneh, stromček, darčeky. Bez bloku sa sezóna nikdy nezapne.
function checkSeason(sprites, errors) {
  const x = sprites && sprites.fx && sprites.fx.season && sprites.fx.season.xmas;
  if (!x) return;
  const md = /^\d\d-\d\d$/, e = (m) => errors.push('sprites.fx.season.xmas: ' + m);
  if (!md.test(x.from) || !md.test(x.to)) e('from a to majú byť "MM-DD"');
  const s = x.snow, t = x.tree, g = x.gifts;
  if (!s || typeof s.minLat !== 'number' || !(s.max > 0 && s.max <= 60) || !Array.isArray(s.size) || !Array.isArray(s.vy) || !s.strip
    || !(s.strip.bumps > 0)) e('snow: chýba minLat, max (1 až 60), size, vy alebo strip');
  if (!t || !t.sprite || typeof t.x !== 'number' || typeof t.y !== 'number' || !(t.h > 0) || !t.lights || !(t.lights.count > 0)
    || !(t.lights.blinkMs > 0) || !Array.isArray(t.lights.colors)) e('tree: chýba sprite, x, y, h alebo lights (count, blinkMs, colors)');
  if (!g || !(g.share > 0 && g.share <= 1) || !Array.isArray(g.sprites) || !g.sprites.length || !Array.isArray(g.colors) || !g.colors.length
    || g.ribbon === undefined) e('gifts: chýba share (0 až 1), sprites, colors alebo ribbon');
}

// Čas dňa (R2d): sprites.fx.time má farby pre day/dusk/night, hviezdy, okná a svetielko krídla.
function checkTime(sprites, errors) {
  const tm = sprites && sprites.fx && sprites.fx.time;
  if (!tm) { errors.push('sprites.fx.time: chýba blok'); return; }
  TIMES.forEach((k) => { if (!tm[k] || typeof tm[k].sky !== 'string') errors.push(`sprites.fx.time.${k}: chýba "sky"`); });
  ['dusk', 'night'].forEach((k) => {
    if (tm[k] && (tm[k].veil === undefined || !(tm[k].veilAlpha >= 0) || tm[k].tint === undefined)) errors.push(`sprites.fx.time.${k}: chýba veil, veilAlpha alebo tint`);
  });
  if (!tm.stars || !(tm.stars.count > 0) || !Array.isArray(tm.stars.size)) errors.push('sprites.fx.time.stars: chýba count alebo size');
  if (!tm.windows || !(tm.windows.perTile > 0)) errors.push('sprites.fx.time.windows: chýba perTile');
  if (!tm.wing || !(tm.wing.blinkMs > 0)) errors.push('sprites.fx.time.wing: chýba blinkMs');
}

// Voliteľný vietor v lete: destinations[].wind a flights.byKm[].wind + sprites.fx.wind (ak ho niekto používa).
function checkWind(dests, tiers, sprites, errors) {
  const list = [...(dests || []).map((d) => [`destinations ${d.id}`, d]), ...(tiers || []).map((t, i) => [`flights.byKm[${i}]`, t])]
    .filter(([, d]) => d.wind !== undefined);
  list.forEach(([who, d]) => {
    ['every', 'durationSec', 'push'].forEach((k) => {
      if (!d.wind || !(d.wind[k] > 0)) errors.push(`${who}: wind.${k} má byť > 0`);
    });
  });
  const wc = sprites && sprites.fx && sprites.fx.wind;
  if (list.length && (!wc || !(wc.warnSec > 0) || !(wc.rampSec > 0) || !(wc.lines > 0) || !Array.isArray(wc.len))) {
    errors.push('sprites.fx.wind: chýba blok (warnSec, rampSec, lines, len)');
  }
}

// Prevezme dáta z Phaser cache, overí ich a vráti zoznam chýb (prázdny = OK).
export function collect(scene) {
  KEYS.forEach((k) => { store[k] = scene.cache.json.get(k); });
  store.voice = voiceData.merge((k) => store[k]);
  const errors = [];
  KEYS.forEach((k) => { if (store[k] == null) errors.push(`${k}.json sa nenačítal`); });
  SOFT.forEach((k) => { store[k] = readSoft(scene, k); if (store[k] == null) console.warn(`[data] ${k}.json sa nenačítal`); });
  checkPlaces(store, errors);
  checkItems('destinations', store.destinations, REQUIRED.destinations, errors);
  checkItems('planes', store.planes, REQUIRED.planes, errors);
  (store.destinations || []).forEach((d) => {
    if (d.needs && !store.voice?.[d.needVoice]) errors.push(`destinations ${d.id}: "needVoice" musí byť hlas z data/voice`);
    if (typeof d.lang !== 'string' || !d.lang) errors.push(`destinations ${d.id}: chýba "lang" (jazyk hlásení)`);
    else if (d.lang !== 'sk' && store.voice && !store.voice[`st_checkin_${d.lang}`] && !warnedLang.has(d.lang)) {
      warnedLang.add(d.lang);   // len varovanie: jazyky nových miest (ru, kk, mn, ar, ka, az) dodá R4b3, dovtedy sú len slovenské pokyny
      console.warn(`[data] voice: chýba st_checkin_${d.lang} (pokyny v jazyku ${d.lang} zatiaľ nie sú)`);
    }
  });
  if (store.airport && !(store.airport.localVoicePauseMs >= 0)) errors.push('airport.localVoicePauseMs: má byť číslo >= 0');
  checkFlights(store.flights, store.destinations, errors);
  checkItems('airport.stations', store.airport && store.airport.stations, REQUIRED.stations, errors);
  const bs = ((store.airport && store.airport.stations) || []).find((s) => s.id === 'boarding');
  if (bs && bs.sprite !== '$plane') errors.push('airport.stations.boarding: sprite má byť "$plane" (sprite aktívneho lietadla)');
  if (!store.airport || typeof store.airport.flight !== 'object') errors.push('airport.flight: chýba blok');
  const cr = store.airport && store.airport.audio && store.airport.audio.cruise;
  ['rateMin', 'rateMax', 'vxForMax', 'smoothMs'].forEach((f) => {
    if (!cr || typeof cr[f] !== 'number') errors.push(`airport.audio.cruise: chýba "${f}"`);
  });
  checkSecurity(store.airport && store.airport.security, errors);
  if (!store.sprites || typeof store.sprites.fx !== 'object') errors.push('sprites.fx: chýba blok');
  (store.planes || []).forEach((p) => {
    if (typeof p.cost !== 'number' || typeof p.scale !== 'number' || p.scale <= 0 || !(p.kmh > 0)) errors.push(`planes.${p.id}: cost, scale a kmh musia byť čísla`);
  });
  const ck = store.airport && store.airport.checkin;
  if (!ck || typeof ck.maxTaps !== 'number' || ck.maxTaps < 1) errors.push('airport.checkin.maxTaps: chýba číslo');
  const hp = store.sprites && store.sprites.hangarPanels;
  ['capacity', 'range', 'engine'].forEach((k) => {
    (store.planes || []).forEach((p) => {
      if (!Array.isArray(p[k]) || !p[k].length || p[k].some((s) => typeof s.value !== 'number' || typeof s.cost !== 'number')) {
        errors.push(`planes.${p.id}.${k}: chýbajú stupne {value, cost}`);
      }
    });
    ['x', 'y', 'w', 'h'].forEach((f) => {
      if (!hp || !hp[k] || hp[k][f] === undefined) errors.push(`sprites.hangarPanels.${k}: chýba "${f}"`);
    });
  });
  const pa = store.parent;   // rodičovský kútik; chýbajúce meno lietadla nie je chyba (ukáže sa id)
  if (!pa || !(pa.holdMs > 0) || typeof pa.planeNames !== 'object') errors.push('parent: chýba holdMs (> 0) alebo planeNames');
  const pv = pa && pa.preview;   // ukážky posuvníkov hlasitosti: hlas a efekt z data/voice/
  if (!pv || !store.voice || !store.voice[pv.voice] || !store.voice[pv.sfx] || pv.voice.startsWith('sfx_') || !pv.sfx.startsWith('sfx_')) {
    errors.push('parent: preview.voice (hlas) a preview.sfx (sfx_*) musia byť kľúče z data/voice/');
  }
  const rs = pa && pa.rest;       // prestávka: ponuka pre rodiča a kreslenie scény Rest
  if (!rs || !Array.isArray(rs.after) || !Array.isArray(rs.minutes) || !(rs.voiceRepeatMs > 0)
    || !rs.scene || !rs.scene.plane || !rs.scene.moon || !rs.scene.sun || !rs.scene.breathe) {
    errors.push('parent.rest: chýba after, minutes, voiceRepeatMs alebo scene (plane, moon, sun, breathe)');
  }
  checkPuzzles(store.puzzles, store.flights, errors);
  checkPort(store, errors);
  try { checkBuilds(store, errors); } catch { errors.push('port/builds: nečitateľná štruktúra'); }
  checkFlagData(store, errors);
  checkIconData(store, errors);
  checkMaps(store.destinations, store.sprites, errors);
  checkWeather(store.destinations, store.sprites, errors);
  checkWind(store.destinations, store.flights?.byKm, store.sprites, errors);
  checkItems('economy', [store.economy], REQUIRED.economy, errors);
  const fu = store.economy && store.economy.fuel;
  if (!fu || !(fu.kmPerCoin > 0) || !(fu.fillSec > 0) || !fu.tank) errors.push('economy.fuel: chýba kmPerCoin, fillSec alebo tank');
  const tr = store.economy && store.economy.trip;
  if (!tr || ['maxStops', 'maxSmiles', 'maxStars'].some((k) => !(Number.isInteger(tr[k]) && tr[k] >= 0))) errors.push('economy.trip: chýba celé číslo maxStops, maxSmiles alebo maxStars');
  const qz = store.economy && store.economy.quiz;
  ['options', 'tipFirstTry', 'flagW', 'gap', 'y', 'gapMs', 'maxWaitMs', 'idleMs', 'tapAfterMs'].forEach((f) => {
    if (!qz || typeof qz[f] !== 'number') errors.push(`economy.quiz: chýba "${f}"`);
  });
  if (qz && !Array.isArray(qz.extraFlags)) errors.push('economy.quiz: chýba "extraFlags"');
  errors.forEach((e) => console.error('[data]', e));
  return errors;
}

export function get(key) {
  return store[key];
}

// Nastavenia letu: airport.flight doplnené o predvolené hodnoty.
export function flightCfg() {
  return { ...FLIGHT_DEFAULTS, ...((store.airport && store.airport.flight) || {}) };
}

// Nastavenia zvuku motora v lete (výška tónu podľa pohybu do strán).
export function cruiseCfg() {
  return { ...CRUISE_DEFAULTS, ...((store.airport && store.airport.audio && store.airport.audio.cruise) || {}) };
}

export function destination(id) {
  return (store.destinations || []).find((d) => d.id === id);
}

// Level hádanky podľa id (neznáme id → prvý level).
export function puzzle(id) {
  const list = store.puzzles || [];
  return list.find((p) => p.id === id) || list[0];
}
