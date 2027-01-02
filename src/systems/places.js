// Letisko mesta (D1b): z data/port/places.json poskladá jedno miesto v poradí typ okolia → mesto → počasie.
// Čisté funkcie bez Phaseru aj Three (Node test: tests/places.test.mjs). Chýbajúce dáta nikdy nevyhodia chybu.

const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** Hĺbkové zlúčenie objektov; null kľúč zmaže, polia a čísla sa nahradia. */
function merge(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over || {})) {
    if (v === null) delete out[k];
    else out[k] = plain(v) && plain(out[k]) ? merge(out[k], v) : v;
  }
  return out;
}

/** places.json doplnený o typy z data/port/water.json (typy s rovnakým menom má prednosť places.json). */
export const withTypes = (cfg, more) => (cfg?.types && more?.types ? { ...cfg, types: { ...ruled(more), ...cfg.types } } : cfg);
// more.creature = spoločné pravidlo zvieratiek (v noci vykukujú, prvýkrát po príchode); typ ho smie prepísať
const ruled = ({ types, creature }) => Object.fromEntries(Object.entries(types).map(([id, t]) => [id,
  t.water?.creature ? { ...t, water: { ...t.water, creature: { ...creature, ...t.water.creature } } } : t]));

/** Typ okolia mesta; neznámy alebo chýbajúci = predvolený (mierne). */
export function typeOf(cfg, dest) {
  const types = (cfg && cfg.types) || {};
  const id = types[dest && dest.place] ? dest.place : (cfg && cfg.default);
  return { id, def: types[id] || {} };
}

export const keyOf = (cityId, weather) => `${cityId}|${weather}`;

/** cfg = places.json, pal = základná paleta, dest = mesto z destinations.json (undefined = neznáme), weather = weather.at. */
export function spec(cfg, pal, dest, weather) {
  const type = typeOf(cfg, dest);
  const own = merge(type.def, dest && cfg && cfg.cities && cfg.cities[dest.id]);
  const sky = (cfg && cfg.weather && cfg.weather[weather]) || {};
  const shape = { ...own.shape };
  const towers = own.towers || null;
  // Pod mrakodrapmi je rovina, aby ich kopec nezakryl a nestáli v ňom stromy.
  if (towers) shape.flat = { x0: towers.x0 - 12, x1: towers.x1 + 12, z0: towers.z - 22, z1: towers.z + 14 };
  return {
    type: type.id,
    pal: { ...pal, ...own.pal, ...sky.pal },
    shape, towers,
    trees: own.trees || null,
    homes: own.homes || 'house',
    clouds: own.clouds !== false,
    fog: own.fog || null,
    mood: sky.mood || own.mood || null,
    precip: sky.precip || null,
    flag: dest && cfg && cfg.flag ? { ...cfg.flag } : null,   // neznáme mesto: bez vlajky
    // Veľké cudzie letisko (K4): tvar terminálu (three/terminal.js, roofs.js) a dominanta za mestom (landmarks.js).
    ...(own.terminal && { terminal: own.terminal }),
    ...(own.landmark && { landmark: own.landmark }),
    ...(own.geyser && { geyser: own.geyser }),   // Island (N2): three/geyser.js
    ...(own.animals && { animals: own.animals }),   // Keňa (N5): three/animals.js
    ...(own.water && { water: own.water }),   // letisko na vode (W2): three/water.js
  };
}
