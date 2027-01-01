// Karty na policiach stavania a okno „toto treba zbierať“ (obrázky z 3D modelov na 2D plátnach). Len číta save; čo sa
// stane po ťuku, rozhoduje port/build.js.
import * as data from '../../systems/data.js';
import * as save from '../../systems/save.js';
import * as builds from '../../systems/builds.js';
import * as album from '../../systems/album.js';
import * as album3d from '../../systems/album3d.js';
import * as pilot from '../../systems/pilot.js';
import { createBadge } from '../../ui/pilotBadge.js';
import { add, addIcon } from '../../ui/hudParts.js';

export function createCards({ world, cfg, kit, icons, house }) {
  const cache = new Map();
  const once = (key, make) => cache.get(key) || cache.set(key, make()).get(key);
  const building = (id) => cfg.items.find((i) => i.id === id);

  // ---------- obrázky ----------
  const picture = (id, w, h, locked, tier = 1) => once(`b:${id}:${w}:${locked}:${tier}`, () => kit.pictures.buildingPicture(world, cfg, id, w, h, locked, tier));
  const decorPic = (id) => once(`d:${id}`, () => kit.pictures.decorPicture(data.get('decor/models')?.[id], 92, 66));
  const cities = (id) => data.get('souvenirs')?.collections.find((c) => c.id === building(id).shelf)?.cities || [];
  const tierOf = (city) => album.cityTier(save.get().album, city, album.tiersOf(data.get('souvenirs'), city));
  function souvenirs(id, px) {
    const A = album3d.config();
    if (!A) return [];
    return cities(id).map((city) => once(`s:${id}:${city}:${px}`, () => {
      const node = kit.pictures.souvenirPicture(A.models[city], A.album, tierOf(city), px);
      node.dataset.city = city;
      node.dataset.got = tierOf(city) ? '1' : '';
      return node;
    }));
  }

  // ---------- čo je na policiach ----------
  function cards(tab, selected) {
    const s = save.get(), on = builds.placed(s, cfg);
    if (tab === 'decor') {
      const stock = builds.stock(s, cfg).decor;
      // Ozdoby za prvú návštevu miest sú prvé, nech ich dieťa nemusí hľadať na ďalšej strane police.
      const kinds = [...Object.values(data.get('souvenirs')?.gifts || {}), ...data.get('economy').pilot.decor];
      return kinds.filter((id) => stock[id]).map((id) => (
        { tab, id, kind: 'decor', count: stock[id], selected: selected === id, picture: decorPic(id) }));
    }
    const offers = builds.offers(s, cfg);
    const list = cfg.items.map(({ id }) => {
      const price = builds.price(s, cfg, id), got = s.build.got[id];
      let kind = 'locked';
      if (got) kind = on.some((p) => p.id === id) ? 'standing' : 'stock';
      else if (s.build.open[id] >= 1) kind = s.coins >= price ? 'buy' : 'short';
      const locked = kind === 'locked', up = kind === 'standing' && offers.some((o) => o.id === id);
      return { tab, id, kind, up, price, have: s.coins, selected: selected === id, souvenirs: locked ? souvenirs(id, 24) : [],
        picture: picture(id, 104, locked || kind === 'short' || (up && s.coins < price) ? 58 : 76, locked, got || 1) };
    });
    // Väčší terminál (K2) je druhý: prvé, čo dieťa uvidí, je stavba, ktorú si vie kúpiť.
    const own = house.card(selected === 'terminal');
    if (own) list.splice(1, 0, own);
    return list;
  }

  // Okno „toto treba zbierať“: stavba so suvenírmi, alebo pri prázdnych ozdobách lietadlo a odznak pilota.
  function panel(which) {
    if (!which) return null;
    if (which === 'terminal') return house.panel();
    if (which !== 'decor') return { picture: picture(which, 250, 150, true), souvenirs: souvenirs(which, 92) };
    return { picture: once('p:decor', () => {
      const box = add(document.createDocumentFragment(), 'div', {}, { display: 'flex', alignItems: 'center', gap: '22px', padding: '6px 10px' });
      addIcon(box, icons, 'fly', 110);
      const B = data.get('port/game').hud.badge, badge = createBadge(box, B);
      badge.set(pilot.badge(save.get().pilot, data.get('economy').pilot));
      badge.node.style.position = 'relative';
      addIcon(box, icons, 'flower', 100);
      return box;
    }), souvenirs: [] };
  }

  return { cards, panel, cities, tierOf, clear: () => { cache.clear(); house.clear(); } };
}
