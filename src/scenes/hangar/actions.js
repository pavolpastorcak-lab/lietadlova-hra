// Čo sa dá v 3D hangári robiť: výber lietadla, prezretie cudzieho, kúpa a vylepšenie. Peniaze a save menia len
// funkcie z economy.js (rovnako ako starý hangár); prezretie nevlastného lietadla je iba v pamäti scény.
// Zámok scene.busy bráni, aby dvojťuk odpočítal dvakrát.
import * as data from '../../systems/data.js';
import * as save from '../../systems/save.js';
import * as economy from '../../systems/economy.js';
import * as routes from '../../systems/routes.js';
import * as audio from '../../systems/audio.js';

/** Všetko, čo ukazuje HUD. look = id prezeraného nevlastného lietadla alebo null; bought = práve kúpené sedadlá od. */
export function model(look, bought = null) {
  const s = save.get(), planes = data.get('planes'), active = economy.activePlane();
  const cards = planes.map((p) => {
    const owned = s.owned.includes(p.id);
    return { id: p.id, price: owned ? null : p.cost, poor: !owned && s.coins < p.cost, active: p.id === active.id, look: p.id === look,
      dry: !economy.canUse(p) };   // na vode sa suché lietadlo nedá ani vybrať, ani kúpiť
  });
  if (look) {
    const p = planes.find((x) => x.id === look);
    return { cards, panels: null, buy: { price: p.cost, poor: s.coins < p.cost } };
  }
  return { cards, buy: null, panels: { capacity: capacityPanel(active, bought), range: rangePanel(active), engine: enginePanel(active) } };
}

// Sedadlá ostávajú vidno aj na maxime (bez ceny); po kúpe sa nové zvýraznia a cena zmizne do odchodu.
function capacityPanel(plane, bought) {
  const info = economy.capacityInfo(plane);
  const done = info.maxed || bought !== null;
  return {
    owned: info.current, total: done ? info.current : info.next, from: bought ?? info.current,
    price: done ? null : info.cost, add: done ? 0 : info.next - info.current, poor: !done && !info.affordable,
  };
}

function rangePanel(plane) {
  const info = economy.upgradeInfo(plane, 'range');
  if (info.maxed) return null;
  const here = save.get().location;
  const opens = data.get('destinations')
    .filter((d) => d.id !== routes.HOME && routes.flyable(d.id, plane) && routes.km(here, d.id) > info.current && routes.km(here, d.id) <= info.next).slice(0, 3);
  return { flags: opens.map((d) => d.flag), price: info.cost, poor: !info.affordable };
}

function enginePanel(plane) {
  const info = economy.engineInfo(plane);
  if (info.maxed) return null;
  return { level: save.get().planes[plane.id].engine + 1, price: info.cost, poor: !info.affordable };
}

/** scene = scenes/Hangar3d.js (busy, look, refresh, leave, delay), layer = ui/hangar/layer.js */
export function createActions(scene, layer) {
  const celebrate = (id) => {
    layer.coins(save.get().coins, true);
    layer.confetti(id);
    audio.play('sfx_upgrade');
  };

  // Na vode: pokojné „nie" bez straty mincí — karta sa zatrasie, poskočí hydroplán a zaznie prečo.
  const onlyWater = (id) => {
    if (economy.canUse(data.get('planes').find((p) => p.id === id))) return false;
    layer.shake(id);
    const fit = data.get('planes').find((p) => economy.canUse(p) && save.get().owned.includes(p.id));
    if (fit) layer.hop(fit.id);
    audio.play('st_water_only');
    return true;
  };

  return {
    card(id) {
      if (scene.busy || onlyWater(id)) return;
      const s = save.get();
      if (!s.owned.includes(id)) {   // cudzie lietadlo len ukáže, kúpi ho až tlačidlo
        if (scene.look === id) return;
        scene.look = id;
        layer.press(id);
        scene.refresh();
        return;
      }
      if (s.activePlane === id) {
        if (!scene.look) return;
        scene.look = null;
        scene.refresh();
        return;
      }
      scene.busy = true;
      scene.look = null;
      economy.setActivePlane(id);
      scene.refresh();
      layer.press(id);
      scene.delay(scene.cfg.timing.selectMs, () => { scene.busy = false; });
    },

    buy() {
      if (scene.busy || !scene.look || onlyWater(scene.look)) return;
      const id = scene.look, plane = data.get('planes').find((p) => p.id === id);
      if (save.get().coins < plane.cost) { layer.shake('buy'); return; }
      scene.busy = true;
      layer.press('buy');
      economy.buyPlane(id);
      celebrate('buy');
      scene.delay(scene.cfg.timing.buyMs, () => {
        scene.look = null;
        scene.busy = false;
        scene.refresh();
      });
    },

    panel(kind) {
      if (scene.busy || scene.look) return;
      const plane = economy.activePlane(), info = economy.upgradeInfo(plane, kind);
      if (info.maxed) return;
      if (!info.affordable) { layer.shake(kind); return; }
      layer.press(kind);
      scene.busy = true;
      economy.buyUpgrade(plane, kind);
      if (kind === 'range') economy.fillTank(plane);   // darček: nádrž na nový maximálny objem
      celebrate(kind);
      if (kind === 'capacity') scene.refresh(info.current);
      layer.pulse(kind);
      scene.delay(scene.cfg.timing.leaveMs, () => scene.leave());
    },

    gate() {
      if (scene.busy) return;
      layer.press('gate');
      scene.leave();
    },
  };
}
