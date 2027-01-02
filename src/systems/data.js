// Načítanie a validácia JSON dát z data/. Obsah hry je len tu, nie v kóde.
import { checkPort } from './portData.js';
import { checkBuilds } from './buildData.js';
import { checkPlaces } from './placeData.js';
import { withTypes } from './places.js';
import { checkFlagData } from './flagData.js';
import { checkIconData } from './iconData.js';
import * as voiceData from './voiceData.js';
import { checkSecurity, checkFlights, checkPuzzles, checkMaps, checkWeather, checkWind } from './dataChecks.js';

const KEYS = ['destinations', 'planes', 'airport', 'flights', 'economy', ...voiceData.FILES, 'sprites', 'puzzles', 'parent', 'flags', 'icons',
  'port/game', 'port/layout', 'port/models', 'port/palette', 'port/day'];   // 3D letisko

// Povinné polia pre položky (pole = zoznam položiek, objekt = priamo).
const REQUIRED = {
  destinations: ['id', 'country', 'flag', 'maps', 'weather', 'voice', 'geo'],
  planes: ['id', 'sprites', 'capacity', 'range', 'engine', 'cost', 'scale', 'kmh'],
  stations: ['id', 'x', 'voice'],
  economy: ['startCoins', 'basePerPassenger', 'tipPerStar', 'tipPerSmile'],
};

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
const WATER = 'port/water';   // vodné miesta mimo places.json (W3): typy sa pridajú k typom letísk
const SOFT = [PLACES, WATER, 'port/builds', 'souvenirs', 'decor/models', 'planeArt'];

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

// Prevezme dáta z Phaser cache, overí ich a vráti zoznam chýb (prázdny = OK).
export function collect(scene) {
  KEYS.forEach((k) => { store[k] = scene.cache.json.get(k); });
  store.voice = voiceData.merge((k) => store[k]);
  const errors = [];
  KEYS.forEach((k) => { if (store[k] == null) errors.push(`${k}.json sa nenačítal`); });
  SOFT.forEach((k) => { store[k] = readSoft(scene, k); if (store[k] == null) console.warn(`[data] ${k}.json sa nenačítal`); });
  store[PLACES] = withTypes(store[PLACES], store[WATER]);
  checkPlaces(store, errors);
  checkItems('destinations', store.destinations, REQUIRED.destinations, errors);
  checkItems('planes', store.planes, REQUIRED.planes, errors);
  (store.destinations || []).forEach((d) => {
    if (d.needs && ![d.needVoice, d.needVoiceOwned || d.needVoice].every((k) => store.voice?.[k])) errors.push(`destinations ${d.id}: "needVoice" a "needVoiceOwned" musia byť hlasy z data/voice`);
    if (d.needs && (!d.needIcon || !(store.planes || []).some((p) => p[d.needs]))) errors.push(`destinations ${d.id}: "needs" potrebuje needIcon a lietadlo s touto vlastnosťou`);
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
