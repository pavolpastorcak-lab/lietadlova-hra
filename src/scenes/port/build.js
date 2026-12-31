// Režim stavania na 3D letisku (S3): kladivko → pohľad zhora → vyber kartu → miesto → (pri stavbe cena) → vyrastie.
// Ťuk na postavené ho zdvihne: iné miesto alebo krabica. Pravidlá sú v systems/builds.js; každý krok sa zapíše
// hneď a jedným zápisom, pred animáciou aj hlasom, takže zavretie hry ani strata grafiky nič nezoberie a nič
// nezdvojí. close() vráti letisko do pôvodného stavu a volá sa z fajky aj pri odchode zo scény.
import * as data from '../../systems/data.js';
import * as save from '../../systems/save.js';
import * as audio from '../../systems/audio.js';
import * as builds from '../../systems/builds.js';
import { createBuildTray, TRAY_PX } from '../../ui/buildTray.js';
import { createCards } from './buildCards.js';
import { createTerminal, ID as HOUSE } from './buildTerminal.js';
import * as terminal from '../../systems/terminal.js';

const VOICES = ['st_build_open', 'st_build_place', 'st_build_coins', 'st_build_done', 'st_build_up', 'alb_missing', 'st_term_level'];

/** kit = port3d.kit() → { stage, pictures, view }. Vráti null, keď sa v tomto meste nestavia. */
export function createBuildMode({ scene, world, overlay, kit }) {
  const cfg = data.get('port/builds');
  if (!cfg?.view || !world.built || !kit || save.get().location !== cfg.city) return null;
  const icons = data.get('icons'), V = cfg.view;
  const stage = kit.stage.createStage(world, cfg);
  let open = false, tab = 'build', page = 0, sel = null, preview = null, panel = null, show = null, quiet = 0, size = '';
  const house = createTerminal({ scene, world, cfg, kit });   // väčší terminál (K2)
  const shelf = createCards({ world, cfg, kit, icons, house });

  const building = (id) => cfg.items.find((i) => i.id === id);
  const spotOf = (id) => builds.spot(cfg, id);
  const placed = () => builds.placed(save.get(), cfg);
  const cards = () => shelf.cards(tab, sel?.id);

  // Ďalšia podoba stojacej stavby, keď je za ňu plná polička: { price, have }, inak null.
  const upOf = (id) => {
    const s = save.get(), o = builds.offers(s, cfg).find((x) => x.id === id && x.have);
    return o ? { price: o.price, have: s.coins } : null;
  };

  function render() {
    const big = preview ? { kind: 'price', price: sel.id === HOUSE ? house.price() : builds.price(save.get(), cfg, sel.id) }
      : sel?.from !== undefined ? { kind: 'box', up: upOf(sel.id) } : null;
    tray.render({ tab, page, cards: cards(), big, panel: shelf.panel(panel) });
  }

  // ---------- miesta ----------
  // Voľné miesta vhodné pre vybranú vec: svietia všetky, v malom okne sú krúžky menšie.
  function lit() {
    if (!sel || show || sel.id === HOUSE) return [];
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
    const on = preview?.id ?? sel?.from, own = sel?.id === HOUSE ? [house.spot()] : [];
    tray.pins(stage.screen([...lit(), ...origin(), ...own], true).map((p) => ({ ...p, on: p.id === on })), ring(), !!preview);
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
    const up = upOf(entry.id);
    audio.play(up && up.have >= up.price ? 'st_build_up' : 'st_build_place');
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
      if (c.kind === 'locked' || c.kind === 'level') {
        cancel();
        panel = c.id;
        audio.play(c.kind === 'level' ? 'st_term_level' : 'alb_missing');
        render();
      } else if (c.kind === 'short') {
        cancel();
        tray.shake(c.id);
        audio.play('st_build_coins');
        overlay.root.querySelector('.coins')?.animate([{ filter: 'none' }, { filter: 'brightness(1.3) drop-shadow(0 0 14px #ffc928)' }, { filter: 'none' }], 900);
      } else if (c.kind === 'standing') lift(placed().find((p) => p.id === c.id));
      else if (c.kind === 'done') cancel();
      else if (c.id === HOUSE) {   // miesto má dané: hneď veľké tlačidlo s cenou
        cancel();
        sel = { id: HOUSE };
        preview = { id: HOUSE };
        audio.play('st_build_up');
        render();
      } else select({ id: c.id });
    },
    price() {
      if (!preview || !sel) return;
      const s = save.get(), spot = preview;
      if (sel.id === HOUSE) {
        if (!house.buy()) { cancel(); return; }
        overlay.setCoins(s.coins);
        audio.play('sfx_coins');
        close();
        house.raise();
        return;
      }
      if (!builds.buy(s, cfg, sel.id, spot.id)) { cancel(); return; }
      save.save();   // jeden zápis: mince, stavba aj miesto
      overlay.setCoins(s.coins);
      audio.play('sfx_coins');
      arrive(spot.id, true);
    },
    up() {
      if (sel?.from === undefined) return;
      const s = save.get(), { id, from } = sel;
      if (!builds.upgrade(s, cfg, id)) { tray.shakeUp(); audio.play('st_build_coins'); return; }
      save.save();   // jeden zápis: mince aj podoba
      overlay.setCoins(s.coins);
      audio.play('sfx_coins');
      arrive(from, true);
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
      const own = sel?.id === HOUSE ? [house.spot()] : [];   // ťuk do krúžku terminálu výber nezruší
      const free = stage.screen([...lit(), ...origin(), ...own]).map(({ id, at }) => ({ id, at, free: true }));
      const on = placed(), things = stage.screen(on.map((p) => p.spot)).filter((t) => t.id !== sel?.from);
      const hit = kit.view.target([x, y], free, things, ring() / 2, V.tap);
      if (hit && !hit.free) lift(on.find((p) => p.spot.id === hit.id));
      else if (!hit || hit.id === sel.from) { if (sel) cancel(); }   // ťuk inde alebo späť na to isté miesto
      else if (hit.id !== preview?.id) act(spotOf(hit.id));
    },
  });
  tray.armMs = V.armMs;

  // Odznak na kladivku sa obnoví, keď sa zmenia mince (tankovanie, kúpa).
  let seen = null;
  const notice = () => {
    const coins = save.get().coins;
    if (coins === seen) return;
    seen = coins;
    tray.mark(builds.offers(save.get(), cfg).some((o) => coins >= o.price) || terminal.ready(save.get(), cfg));
  };
  builds.sync(save.get(), cfg, data.get('souvenirs'));
  notice();

  function enter() {
    if (open || scene.busy) return;
    open = true;
    scene.busy = true;
    shelf.clear();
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
    const usable = list.some((c) => !['locked', 'short', 'level', 'done'].includes(c.kind));
    if (!usable && stock) tab = 'decor';
    // Všetko zamknuté a žiadne ozdoby: hneď okno so stavbou, ku ktorej chýba najmenej.
    const mine = list.filter((c) => c.id !== HOUSE);
    const empty = !stock && !usable && !placed().length && mine.every((c) => c.kind === 'locked');
    if (empty) {
      const share = (id) => shelf.cities(id).filter(shelf.tierOf).length / (shelf.cities(id).length || 1);
      panel = mine.map((c) => c.id).sort((a, b) => share(b) - share(a))[0];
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
    house.highlight(false);
    tray.close();
    stage.leave();
    audio.stopVoice();
    scene.busy = false;
    seen = null;
    notice();
  }

  return {
    get active() { return open; },
    close,
    remove() { close(); house.stop(); tray.remove(); },
    /** Obdĺžnik kladivka (bublina nad terminálom ho nesmie zakryť). */
    box() {
      const r = tray.hammer.getBoundingClientRect();
      return r.width ? { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } : null;
    },
    /** dt v sekundách; volá sa pred kreslením sveta. */
    update(dt) {
      if (!open) { notice(); return; }
      if (size !== `${innerWidth}x${innerHeight}`) {
        size = `${innerWidth}x${innerHeight}`;
        stage.look(TRAY_PX);
        render();
      }
      stage.update(dt);
      house.highlight(sel?.id === HOUSE, dt);
      pins();
    },
    /** Pre robota: čo je otvorené a kde na obrazovke sú voľné miesta a postavené veci. */
    state() {
      return { open, tab, sel: sel && { ...sel }, preview: preview?.id || null, panel, mode: open ? stage.mode : null, showing: !!show,
        pins: open ? stage.screen(lit().filter((p) => p.id !== preview?.id), true) : [], items: open ? stage.screen(placed().map((p) => p.spot), true) : [] };
    },
  };
}
