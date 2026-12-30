// Režim stavania na 3D letisku (S3): kladivko → pohľad zhora → vyber kartu → miesto → (pri stavbe cena) → vyrastie.
// Ťuk na postavené ho zdvihne: iné miesto alebo krabica. Pravidlá sú v systems/builds.js; každý krok sa zapíše
// hneď a jedným zápisom, pred animáciou aj hlasom, takže zavretie hry ani strata grafiky nič nezoberie a nič
// nezdvojí. close() vráti letisko do pôvodného stavu a volá sa z fajky aj pri odchode zo scény.
import * as data from '../../systems/data.js';
import * as save from '../../systems/save.js';
import * as audio from '../../systems/audio.js';
import * as builds from '../../systems/builds.js';
import * as album from '../../systems/album.js';
import * as album3d from '../../systems/album3d.js';
import * as pilot from '../../systems/pilot.js';
import { createBuildTray, TRAY_PX } from '../../ui/buildTray.js';
import { createBadge } from '../../ui/pilotBadge.js';
import { add, addIcon } from '../../ui/hudParts.js';

const VOICES = ['st_build_open', 'st_build_place', 'st_build_coins', 'st_build_done', 'alb_missing'];

/** kit = port3d.kit() → { stage, pictures, view }. Vráti null, keď sa v tomto meste nestavia. */
export function createBuildMode({ scene, world, overlay, kit }) {
  const cfg = data.get('port/builds');
  if (!cfg?.view || !world.built || !kit || save.get().location !== cfg.city) return null;
  const icons = data.get('icons'), V = cfg.view;
  const stage = kit.stage.createStage(world, cfg);
  let open = false, tab = 'build', page = 0, sel = null, preview = null, panel = null, show = null, quiet = 0, size = '';
  const cache = new Map();

  const building = (id) => cfg.items.find((i) => i.id === id);
  const spotOf = (id) => builds.spot(cfg, id);
  const placed = () => builds.placed(save.get(), cfg);
  const once = (key, make) => cache.get(key) || cache.set(key, make()).get(key);

  // ---------- obrázky ----------
  const picture = (id, w, h, locked) => once(`b:${id}:${w}:${locked}`, () => kit.pictures.buildingPicture(world, cfg, id, w, h, locked));
  const decorPic = (id) => once(`d:${id}`, () => kit.pictures.decorPicture(data.get('decor/models')?.[id], 92, 66));
  const cities = (id) => data.get('souvenirs')?.collections.find((c) => c.id === building(id).shelf)?.cities || [];
  const tierOf = (city) => album.tier(album.count(save.get().album, city), data.get('souvenirs').tiers);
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
  function cards() {
    const s = save.get(), on = placed();
    if (tab === 'decor') {
      const stock = builds.stock(s, cfg).decor;
      return data.get('economy').pilot.decor.filter((id) => stock[id]).map((id) => (
        { tab, id, kind: 'decor', count: stock[id], selected: sel?.id === id, picture: decorPic(id) }));
    }
    return cfg.items.map(({ id }) => {
      const price = cfg.price[0], got = s.build.got[id];
      let kind = 'locked';
      if (got) kind = on.some((p) => p.id === id) ? 'standing' : 'stock';
      else if (s.build.open[id] >= 1) kind = s.coins >= price ? 'buy' : 'short';
      const locked = kind === 'locked';
      return { tab, id, kind, price, have: s.coins, selected: sel?.id === id,
        picture: picture(id, 104, locked || kind === 'short' ? 58 : 76, locked), souvenirs: locked ? souvenirs(id, 24) : [] };
    });
  }

  // Okno „toto treba zbierať“: stavba so suvenírmi, alebo pri prázdnych ozdobách lietadlo a odznak pilota.
  function panelView() {
    if (!panel) return null;
    if (panel !== 'decor') return { picture: picture(panel, 250, 150, true), souvenirs: souvenirs(panel, 92) };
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

  function render() {
    const big = preview ? { kind: 'price', price: cfg.price[0] } : sel?.from !== undefined ? { kind: 'box' } : null;
    tray.render({ tab, page, cards: cards(), big, panel: panelView() });
  }

  // ---------- miesta ----------
  // Voľné miesta vhodné pre vybranú vec: svietia všetky, v malom okne sú krúžky menšie.
  function lit() {
    if (!sel || show) return [];
    const s = save.get();
    return cfg.spots.filter((p) => builds.fits(cfg, sel.id, p) && builds.free(s, cfg, p.id));
  }
  // Miesto, odkiaľ je vec práve zdvihnutá (ťuk naň ju vráti).
  const origin = () => (sel?.from === undefined || show ? [] : [spotOf(sel.from)]);
  // Priemer krúžku podľa rozostupu všetkých miest tej istej veľkosti: v jednom okne sa nemení, keď sa miesta plnia.
  function ring() {
    const size = sel && cfg.spots.find((p) => builds.fits(cfg, sel.id, p))?.size;
    const gap = kit.view.closest(stage.screen(size ? cfg.spots.filter((p) => p.size === size) : []).map((p) => p.at));
    return Math.round(Math.max(V.pinMin, Math.min(V.pin, gap - 4)));
  }
  // Krúžky; vybrané miesto (náhľad, zdvihnutá vec) má namiesto plusu hrubý prstenec.
  function pins() {
    if (panel) { tray.pins([]); return; }
    const on = preview?.id ?? sel?.from;
    tray.pins(stage.screen([...lit(), ...origin()], true).map((p) => ({ ...p, on: p.id === on })), ring(), !!preview);
  }

  // ---------- kroky ----------
  function cancel() {
    sel = preview = null;
    stage.release();
    render();
  }

  function select(next) {
    preview = null;
    stage.release();
    sel = next;
    render();
    if (lit().length) audio.play('st_build_place'); else tray.shake(next.id);
  }

  function lift(entry) {
    preview = null;
    panel = null;
    sel = { id: entry.id, from: entry.spot.id };
    tab = entry.decor ? 'decor' : 'build';
    stage.hold(entry, 'lift');
    audio.play('st_build_place');
    render();
  }

  // Vec práve pribudla na mieste (už zapísaná): vyrastie; svetlá si potom ukážeme zblízka.
  function arrive(spotId, cheer) {
    sel = preview = null;
    quiet = performance.now() + V.quietMs;
    const entry = placed().find((p) => p.spot.id === spotId);
    audio.play('sfx_star');
    if (cheer) audio.play('st_build_done');
    render();
    if (!entry) return;
    stage.hold(entry, 'grow', () => {
      stage.sparkle(entry.spot);
      if (!V.show.items.includes(entry.id)) return;
      stage.closer(entry.spot, V.show);
      show = scene.time.delayedCall(V.show.ms, () => { show = null; stage.look(TRAY_PX); render(); });
    });
  }

  // Chvíľu po položení sa ťuky neberú: druhý ťuk dvojťuku by trafil to, čo sa pod prstom práve objavilo.
  const held = () => !!show || performance.now() < quiet;

  function act(spot) {
    const s = save.get(), { id, from } = sel, decor = !building(id);
    if (from !== undefined) {   // presun: bez oslavy
      if (!builds.put(s, cfg, id, spot.id, from)) { cancel(); return; }
      save.save();
      arrive(spot.id, false);
    } else if (!decor && !s.build.got[id]) {   // stavba sa ešte len kupuje: náhľad a cena, nič sa nestrhne
      preview = spot;
      stage.hold({ id, tier: 1, spot, decor: false }, 'ghost');
      render();
    } else {
      if (!builds.put(s, cfg, id, spot.id)) { cancel(); return; }
      save.save();
      arrive(spot.id, decor);
    }
  }

  const tray = createBuildTray(overlay.root, icons, {
    hammer() { if (open) close(); else enter(); },
    tab(id) {
      if (held()) return;
      tab = id;
      page = 0;
      panel = id === 'decor' && !cards().length ? 'decor' : null;
      if (panel) audio.play('alb_missing');
      cancel();
    },
    more() { if (!held()) { page += 1; render(); } },
    card(c) {
      if (held()) return;
      panel = null;
      if (c.kind === 'locked') {
        cancel();
        panel = c.id;
        audio.play('alb_missing');
        render();
      } else if (c.kind === 'short') {
        cancel();
        tray.shake(c.id);
        audio.play('st_build_coins');
        overlay.root.querySelector('.coins')?.animate([{ filter: 'none' }, { filter: 'brightness(1.3) drop-shadow(0 0 14px #ffc928)' }, { filter: 'none' }], 900);
      } else if (c.kind === 'standing') lift(placed().find((p) => p.id === c.id));
      else select({ id: c.id });
    },
    price() {
      if (!preview || !sel) return;
      const s = save.get(), spot = preview;
      if (!builds.buy(s, cfg, sel.id, spot.id)) { cancel(); return; }
      save.save();   // jeden zápis: mince, stavba aj miesto
      overlay.setCoins(s.coins);
      audio.play('sfx_coins');
      arrive(spot.id, true);
    },
    box() {
      if (sel?.from === undefined) return;
      if (builds.store(save.get(), cfg, sel.from)) save.save();
      cancel();
    },
    field(x, y) {
      if (held()) return;
      if (panel) { panel = null; render(); return; }
      if (stage.mode === 'grow') return;
      // Ťuk v krúžku patrí jeho miestu; mimo krúžkov najbližšiemu do V.tap px (voľné miesto alebo postavená vec).
      const free = stage.screen([...lit(), ...origin()]).map(({ id, at }) => ({ id, at, free: true }));
      const on = placed(), things = stage.screen(on.map((p) => p.spot)).filter((t) => t.id !== sel?.from);
      const hit = kit.view.target([x, y], free, things, ring() / 2, V.tap);
      if (hit && !hit.free) lift(on.find((p) => p.spot.id === hit.id));
      else if (!hit || hit.id === sel.from) { if (sel) cancel(); }   // ťuk inde alebo späť na to isté miesto
      else if (hit.id !== preview?.id) act(spotOf(hit.id));
    },
  });
  tray.armMs = V.armMs;

  function enter() {
    if (open || scene.busy) return;
    open = true;
    scene.busy = true;
    cache.clear();
    audio.preload(VOICES);
    builds.sync(save.get(), cfg, data.get('souvenirs'));
    overlay.icon.hide();
    stage.enter();
    tray.open();
    size = `${innerWidth}x${innerHeight}`;
    stage.look(TRAY_PX);
    sel = preview = panel = show = null;
    page = 0;
    tab = 'build';
    const list = cards(), stock = Object.keys(builds.stock(save.get(), cfg).decor).length;
    const usable = list.some((c) => c.kind !== 'locked' && c.kind !== 'short');
    if (!usable && stock) tab = 'decor';
    // Všetko zamknuté a žiadne ozdoby: hneď okno so stavbou, ku ktorej chýba najmenej.
    const empty = !stock && !placed().length && list.every((c) => c.kind === 'locked');
    if (empty) {
      const share = (id) => cities(id).filter(tierOf).length / (cities(id).length || 1);
      panel = list.map((c) => c.id).sort((a, b) => share(b) - share(a))[0];
    }
    render();
    audio.play('st_build_open').then(() => { if (empty && open && panel) audio.play('alb_missing'); });
  }

  function close() {
    if (!open) return;
    open = false;
    show?.remove();
    show = null;
    sel = preview = panel = null;
    tray.close();
    stage.leave();
    audio.stopVoice();
    scene.busy = false;
  }

  return {
    get active() { return open; },
    close,
    remove() { close(); tray.remove(); },
    /** Obdĺžnik kladivka (bublina nad terminálom ho nesmie zakryť). */
    box() {
      const r = tray.hammer.getBoundingClientRect();
      return r.width ? { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } : null;
    },
    /** dt v sekundách; volá sa pred kreslením sveta. */
    update(dt) {
      if (!open) return;
      if (size !== `${innerWidth}x${innerHeight}`) {
        size = `${innerWidth}x${innerHeight}`;
        stage.look(TRAY_PX);
        render();
      }
      stage.update(dt);
      pins();
    },
    /** Pre robota: čo je otvorené a kde na obrazovke sú voľné miesta a postavené veci. */
    state() {
      return { open, tab, sel: sel && { ...sel }, preview: preview?.id || null, panel, mode: open ? stage.mode : null, showing: !!show,
        pins: open ? stage.screen(lit().filter((p) => p.id !== preview?.id), true) : [], items: open ? stage.screen(placed().map((p) => p.spot), true) : [] };
    },
  };
}
