// Kontroly častí dát, ktoré volá data.js → collect: bezpečnostná kontrola, trasy, hádanky, mapy, počasie, sezóna, čas dňa, vietor.
import { validateLevel } from '../scenes/apron/board.js';

const TIMES = ['day', 'dusk', 'night'];
const TIER_FIELDS = ['durationSec', 'speed', 'payMult'];   // povinné polia stupňa flights.byKm

// Bezpečnostná kontrola: každý kufor sa musí dať zložiť z dostupných vecí.
export function checkSecurity(sec, errors) {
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
export function checkFlights(fl, dests, errors) {
  if (!fl || !fl.base || !Array.isArray(fl.base.obstacles) || !fl.base.stars) { errors.push('flights.base: chýba (obstacles, stars)'); return; }
  const fc = fl.base.faces;
  ['recoverSec', 'size', 'gap', 'maxRow', 'x', 'y', 'shakeMs'].forEach((f) => {
    if (!fc || typeof fc[f] !== 'number' || !(fc[f] > 0)) errors.push(`flights.base.faces: "${f}" má byť číslo > 0`);
  });
  if (!Array.isArray(fl.byKm) || !fl.byKm.length) { errors.push('flights.byKm: očakávam neprázdne pole'); return; }
  fl.byKm.forEach((t, i) => {
    TIER_FIELDS.forEach((f) => { if (t[f] === undefined) errors.push(`flights.byKm[${i}]: chýba "${f}"`); });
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
export function checkPuzzles(list, flights, errors) {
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
export function checkMaps(dests, sprites, errors) {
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

export function checkWeather(dests, sprites, errors) {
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
export function checkSeason(sprites, errors) {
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
export function checkTime(sprites, errors) {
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
export function checkWind(dests, tiers, sprites, errors) {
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
