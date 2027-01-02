// Kontrola data/port/places.json (letiská miest). Chyby pridá do zoznamu; hra beží aj bez súboru.
export function checkPlaces(store, errors) {
  const cfg = store['port/places'];
  if (!cfg || !cfg.types) { errors.push('port/places.json sa nenačítal alebo nie je platný'); return; }
  const e = (m) => errors.push('port/places: ' + m);
  if (!cfg.types[cfg.default]) e('"default" musí byť jeden z typov');
  const f = cfg.flag;
  if (!f || ['x', 'z', 'mast', 'height'].some((k) => typeof f[k] !== 'number')) e('flag: chýba x, z, mast alebo height');
  ['rain', 'snow'].forEach((k) => {
    const p = cfg.weather && cfg.weather[k] && cfg.weather[k].precip;
    if (!p || ['count', 'fall', 'size', 'max', 'alpha'].some((n) => !(p[n] > 0)) || !p.color) e(`weather.${k}.precip: chýba count, fall, size, max, color alebo alpha`);
  });
  (store.destinations || []).forEach((d) => {
    if (!cfg.types[d.place]) errors.push(`destinations ${d.id}: neznámy typ okolia "${d.place}" (port/places.json)`);
  });
  Object.entries(cfg.types).forEach(([id, t]) => {
    if (t.geyser && ![t.geyser].flat().every((p) => Number.isFinite(p?.x) && Number.isFinite(p?.z))) e(`types.${id}.geyser: chýba x, z`);
    if (t.animals && !t.animals.every((p) => Number.isFinite(p?.x) && Number.isFinite(p?.z))) e(`types.${id}.animals: chýba x, z`);
  });
  (store.destinations || []).forEach((d) => {
    const w = cfg.types[d.place]?.water;
    if (!!d.needs !== !!w) errors.push(`destinations ${d.id}: "needs" a typ okolia s "water" musia byť spolu`);
    if (w && !(w.draft > 0 && w.level < 0)) e(`types.${d.place}.water: chýba draft alebo level`);
  });
  const ids = new Set((store.destinations || []).map((d) => d.id));
  Object.keys(cfg.cities || {}).forEach((id) => { if (!ids.has(id)) e(`cities: neznáme mesto "${id}"`); });
}
