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
  nums(cfg.sheet.gifts, 'sheet.gifts', ['gap', 'cell', 'top', 'h', 'pad', 'unit', 'fit', 'flag']);
  nums(cfg.payout, 'payout', ['x', 'y', 'size', 'depth', 'popMs', 'spinSec', 'minMs', 'giftMs', 'maxMs', 'flyMs']);
  need(souvenirs?.tiers?.length === 3, 'tiers');
  // prahy poličky: tri rastúce počty návštev od 1
  need((souvenirs?.collections || []).every((c) => !c.tiers || (c.tiers.length === 3 && c.tiers[0] === 1 && c.tiers[1] > 1 && c.tiers[2] > c.tiers[1])), 'collections[].tiers');
  need(Array.isArray(souvenirs.collections), 'collections');
  const placed = (cfg.sheet.pages || []).flat().flatMap((c) => c.shelves);
  nums(cfg.sheet.arrow, 'sheet.arrow', ['right', 'left', 'y', 'size', 'swipe']);
  souvenirs.collections.forEach((c) => need(Array.isArray(c.cities) && placed.includes(c.id), `polica pre ${c.id}`));
}

/** { shelves: [{ id, cities, page, x, y, w, h, unit, foot, mark, flag, k }], cells: [{ city, shelf, page, … }], pages }
 *  v herných px. Stĺpec môže mať vlastnú veľkosť (cell, row, unit, foot, mark, flag; k = jeho mierka). Má ľavý okraj x
 *  alebo stred center, hore top alebo stred na výšku middle. Polička bez zbierky v dátach sa vynechá a prázdna strana
 *  na konci nie je. */
export function layout(cfg, souvenirs) {
  const S = cfg.sheet, shelves = [], cells = [];
  const of = (id) => souvenirs.collections.find((c) => c.id === id)?.cities;
  S.pages.forEach((columns, page) => columns.forEach((column) => {
    const K = { ...S, ...column }, [w, h] = K.cell, ids = column.shelves.filter(of);
    const size = { unit: K.unit, foot: K.foot, mark: K.mark, flag: K.flag, k: K.unit / S.unit };
    const top = column.middle != null ? column.middle - ((ids.length - 1) * K.row + h) / 2 : K.top;
    ids.forEach((id, i) => {
      const cities = of(id);
      const x = column.center != null ? column.center - (w * cities.length) / 2 : column.x;
      const shelf = { id, cities, page, x, y: top + i * K.row, w: w * cities.length, h, ...size };
      shelves.push(shelf);
      cities.forEach((city, k) => cells.push({ city, shelf: id, page, x: shelf.x + k * w, y: shelf.y, w, h, ...size }));
    });
  }));
  return { shelves, cells, pages: Math.max(0, ...shelves.map((s) => s.page)) + 1 };
}

/** Šípka listovania na strane `page`: { x, y, w, h, dir } (stred x, y; dir 1 = ďalšia, -1 = späť). Jedna strana = žiadne. */
export function arrows(cfg, page, pages) {
  const A = cfg.sheet.arrow, box = (cx, dir) => ({ x: cx - A.size / 2, y: A.y - A.size / 2, w: A.size, h: A.size, dir });
  return [...(page + 1 < pages ? [box(A.right, 1)] : []), ...(page > 0 ? [box(A.left, -1)] : [])];
}

/** Polička ozdôb (S2): vonkajší rám a bunky v poradí ids, herné px. Rám je ako pri poličkách o 8 px širší z oboch strán. */
export function decorLayout(cfg, ids) {
  const D = cfg.sheet.decor, rows = Math.max(1, Math.ceil(ids.length / D.cols)), w = D.w / D.cols, h = D.h / rows;
  return {
    box: { x: D.x - 8, y: D.y, w: D.w + 16, h: D.h },
    cells: ids.map((id, i) => ({ id, x: D.x + (i % D.cols) * w, y: D.y + Math.floor(i / D.cols) * h, w, h })),
  };
}

/** Miesta ozdôb za prvú návštevu (N6): vpravo od poličky, ktorá má v souvenirs.gifts aspoň jedno mesto, v poradí jej
 *  miest; mesto bez ozdoby má miesto prázdne. shelves = layout(...).shelves. Vráti { boxes: trávniky, cells }. */
export function giftLayout(cfg, souvenirs, shelves) {
  const G = cfg.sheet.gifts, boxes = [], cells = [];
  for (const s of shelves) {
    if (!s.cities.some((city) => souvenirs.gifts?.[city])) continue;
    const x = s.x + s.w + 8 + G.gap, y = s.y + G.top;
    boxes.push({ page: s.page, x: x - G.pad, y, w: s.cities.length * G.cell + 2 * G.pad, h: G.h });
    s.cities.forEach((city, i) => {
      const id = souvenirs.gifts[city];
      if (id) cells.push({ city, id, page: s.page, x: x + i * G.cell, y, w: G.cell, h: G.h, unit: G.unit,
        foot: s.foot - G.top, mark: s.mark - G.top, flag: G.flag });
    });
  }
  return { boxes, cells };
}

/** Je bod v obdĺžniku { x, y, w, h }? */
export const hit = (box, x, y) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
