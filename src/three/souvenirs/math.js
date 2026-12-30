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
  nums(cfg.sheet.decor, 'sheet.decor', ['x', 'y', 'w', 'h', 'cols', 'unit', 'foot', 'radius']);
  nums(cfg.payout, 'payout', ['x', 'y', 'size', 'depth', 'popMs', 'spinSec', 'minMs', 'maxMs', 'flyMs']);
  need(souvenirs?.tiers?.length === 3, 'tiers');
  // prahy poličky: tri rastúce počty návštev od 1
  need((souvenirs?.collections || []).every((c) => !c.tiers || (c.tiers.length === 3 && c.tiers[0] === 1 && c.tiers[1] > 1 && c.tiers[2] > c.tiers[1])), 'collections[].tiers');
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

/** Polička ozdôb (S2): vonkajší rám a bunky v poradí ids, herné px. Rám je ako pri poličkách o 8 px širší z oboch strán. */
export function decorLayout(cfg, ids) {
  const D = cfg.sheet.decor, rows = Math.max(1, Math.ceil(ids.length / D.cols)), w = D.w / D.cols, h = D.h / rows;
  return {
    box: { x: D.x - 8, y: D.y, w: D.w + 16, h: D.h },
    cells: ids.map((id, i) => ({ id, x: D.x + (i % D.cols) * w, y: D.y + Math.floor(i / D.cols) * h, w, h })),
  };
}

/** Je bod v obdĺžniku { x, y, w, h }? */
export const hit = (box, x, y) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
