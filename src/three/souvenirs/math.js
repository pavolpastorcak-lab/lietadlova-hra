// Album suvenírov: kontrola dát a rozloženie políc v herných px (1280×800). Bez Three, overuje tests/album.test.mjs.

export function check(cfg, souvenirs) {
  const need = (ok, what) => { if (!ok) throw new Error(`album (data/port/album.json, souvenirs.json): chýba alebo je zlé "${what}"`); };
  const nums = (o, name, keys) => keys.forEach((k) => need(Number.isFinite(o?.[k]), `${name}.${k}`));
  ['bronze', 'silver', 'gold', 'enamel'].forEach((k) => need(typeof cfg.matcaps?.[k]?.base === 'string', `matcaps.${k}`));
  need(cfg.shades?.length === 3, 'shades');
  need(Array.isArray(cfg.pedestal), 'pedestal');
  nums(cfg.view, 'view', ['fov', 'tilt', 'far', 'y', 'yaw']);
  nums(cfg.sheet, 'sheet', ['top', 'row', 'unit', 'foot', 'mark', 'flag']);
  nums(cfg.sheet.detail, 'sheet.detail', ['x', 'y', 'unit', 'spinSec', 'drag', 'marks']);
  nums(cfg.button, 'button', ['size', 'margin', 'armMs']);
  nums(cfg.payout, 'payout', ['x', 'y', 'size', 'depth', 'popMs', 'spinSec', 'minMs', 'maxMs', 'flyMs']);
  need(souvenirs?.tiers?.length === 3, 'tiers');
  need(Array.isArray(souvenirs.collections), 'collections');
  const placed = cfg.sheet.columns.flatMap((c) => c.shelves);
  souvenirs.collections.forEach((c) => need(Array.isArray(c.cities) && placed.includes(c.id), `polica pre ${c.id}`));
}

/** { shelves: [{ id, cities, x, y, w, h }], cells: [{ city, shelf, x, y, w, h }] } v herných px. */
export function layout(cfg, souvenirs) {
  const { cell: [w, h], top, row, columns } = cfg.sheet, shelves = [], cells = [];
  columns.forEach((column) => column.shelves.forEach((id, i) => {
    const cities = souvenirs.collections.find((c) => c.id === id)?.cities;
    if (!cities) return;
    const shelf = { id, cities, x: column.x, y: top + i * row, w: w * cities.length, h };
    shelves.push(shelf);
    cities.forEach((city, k) => cells.push({ city, shelf: id, x: shelf.x + k * w, y: shelf.y, w, h }));
  }));
  return { shelves, cells };
}

/** Je bod v obdĺžniku { x, y, w, h }? */
export const hit = (box, x, y) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
