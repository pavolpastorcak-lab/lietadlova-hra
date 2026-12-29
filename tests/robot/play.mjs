// Ako hrať jednotlivé scény. Každý hráč: prečíta stav, urobí jeden krok dotykom a vráti vetu,
// na čo čaká (vypíše sa, keď scéna prekročí strop času). Polohy sa čítajú z hry, neprepisujú sa z kódu.
// ctx.to = špendlík, na ktorý sa ťuká.
import { chooseOnGlobe } from './globeHands.mjs';
import { solveBag } from './hallXrayPlay.mjs';
import { hint } from '../../src/systems/weigh.js';
import { FLIGHT_PLAYERS } from './playFlight.mjs';

// Cieľ na výbere (glóbus alebo plochá mapa): poloha v herných súradniciach, stav a kvapka (null = nie je tu).
export const mapPin = (game, id) => game.run((R, id) => {
  const s = R.scene();
  if (s.sys.settings.key === 'Globe') {
    if (!s.live) return null;
    const m = s.markers().find((o) => o.id === id);
    const r = R.game.canvas.getBoundingClientRect(), k = 1280 / r.width;
    const drop = document.querySelector(`#globe .mark[data-id="${id}"] .drop`);
    return { x: (m.x - r.left) * k, y: (m.y - r.top) * k, front: m.front, level: m.level,
      state: s.zones.find((o) => o.d.id === id).state, drop: getComputedStyle(drop).display !== 'none' };
  }
  const z = s.zones.find((o) => o.d.id === id);
  const cam = s.cameras.main;
  return z ? { x: z.cx - cam.scrollX, y: z.cy - cam.scrollY, state: z.state, drop: !!z.drop } : null;
}, id);

// Číslo na počítadle mincí na výbere cieľa (na glóbuse je to HTML, na mape text Phasera).
export const coinText = (game) => game.run((R) => {
  const s = R.scene();
  const html = { Globe: '#globe', Hangar3d: '#hangar' }[s.sys.settings.key];
  if (html) return Number(document.querySelector(`${html} .coins b`).textContent);
  const t = s.children.list.find((o) => o.type === 'Text' && o.depth === 101);
  return t ? Number(t.text) : null;
});

export async function tapGlobe(game) {
  const g = await game.run((R) => { const c = R.mods.data.get('sprites').globe; return { x: c.x, y: c.y }; });
  await game.tap(g.x, g.y);
  await game.pause(800);
}

// Voľná plocha obrazovky (mimo glóbusu, mincí a nádrže).
export const visible = (p) => p.x > 170 && p.x < 1100 && p.y > 170 && p.y < 620;

// Posunie mapu prstom tak, aby bol bod bližšie k stredu.
async function panTo(game, p) {
  const dx = Math.max(-560, Math.min(560, p.x - 640)), dy = Math.max(-360, Math.min(360, p.y - 400));
  await game.drag(640 + dx / 2, 400 + dy / 2, 640 - dx / 2, 400 - dy / 2);
  await game.pause(150);
}

// Aktuálna stanica letiska a čo s ňou: posledná rozsvietená v poradí (budúce majú alfu 0,35).
export const airportState = (game) => game.run((R) => {
  const s = R.scene(), { data, economy } = R.mods;
  const ap = data.get('airport'), list = s.children.list;
  const tex = (k) => list.find((o) => o.texture && o.texture.key === k);
  const building = (b) => {
    if (b.id === 'boarding') return tex(economy.activePlane().sprites.side);
    if (b.id === 'security') return list.find((o) => o.type === 'Container' && o.x === b.x && o.y === b.y);
    return tex(b.sprite) || tex(b.spriteOpen);
  };
  let cur = null;
  for (const b of ap.stations) {
    const o = building(b);
    if (!o) return { error: `nenašiel som budovu stanice "${b.id}"` };
    if (o.alpha === 1) cur = { id: b.id, x: b.x, o };
  }
  if (!cur) return { error: 'žiadna stanica nesvieti' };
  const at = (o) => ({ x: o.x, y: o.y });
  const out = { id: cur.id };
  if (cur.id === 'checkin') {
    out.people = list.filter((o) => o.type === 'Container' && o.depth === 10).map(at);   // ťuk navyše hre nevadí
  } else if (cur.id === 'bags') {
    const stripes = list.find((o) => o.type === 'Container' && o.depth === 2);
    out.belt = stripes ? { x: cur.x, y: stripes.list[0].y } : null;
    const bag = list.find((o) => o.texture && o.texture.key.startsWith('bag_') && o.alpha === 1 && !s.tweens.isTweening(o));
    out.bag = bag ? at(bag) : null;
  } else if (cur.id === 'security') {
    const cfg = ap.security;
    const panel = list.find((o) => o.type === 'Container' && o.depth === 40);
    if (panel && panel.alpha === 1 && panel.scale === 1) {
      const keys = (type) => new Set(cfg.items.filter((i) => i.type === type).map((i) => i.sprite));
      const item = (type) => panel.list.find((o) => o.texture && keys(type).has(o.texture.key) && o.alpha === 1 && !s.tweens.isTweening(o));
      const bin = panel.list.find((o) => o.texture && o.texture.key === data.get('sprites').roles.bin);
      const abs = (o) => ({ x: panel.x + o.x, y: panel.y + o.y });
      const bad = item('forbidden'), good = item('allowed');
      if (bin && bad) out.move = { from: abs(bad), to: abs(bin) };
      if (bin && good) out.good = { from: abs(good), to: abs(bin) };
    }
  } else if (cur.id === 'boarding') {
    const key = data.get('sprites').roles.stairs;
    const stairs = list.find((o) => o.type === 'Container' && o.list[0] && o.list[0].texture && o.list[0].texture.key === key);
    const mark = list.find((o) => o.type === 'Arc' && o.radius === 60);
    if (stairs && mark && !s.tweens.isTweening(stairs)) out.move = { from: at(stairs), to: at(mark) };
  } else if (cur.id === 'gate') {
    const c = cur.o.getCenter();
    out.door = { x: c.x, y: c.y };
  }
  return out;
});

// Kde je na 3D letisku lietadlo (body obrazovky 1280×800); null, kým sa naň nedá ťuknúť.
export const planePoint = (game) => game.run((R) => {
  const s = R.scene();
  return s && s.sys.settings.key === 'Port' ? s.planePoint() : null;
});

// 3D hala: stav dáva scéna (polohy stredov v herných súradniciach).
export const hallState = (game) => game.run((R) => {
  const s = R.scene();
  return s && s.sys.settings.key === 'Hall' && s.live ? s.robotState() : { ready: false };
});

// Nástup vonku (D5): fáza a plochy na dotyk v herných súradniciach.
export const boardingState = (game) => game.run((R) => {
  const s = R.scene();
  return s && s.sys.settings.key === 'Boarding' && s.live ? s.robotState() : { ready: false, phase: null };
});

// Špička vykreslení po ťuku na 3D vlajkách a výplate (konfety, stožiar mesta, letiace mince): strop letiska.
const arrivalBudget = async (game, ctx, what) => {
  for (let i = 0; i < 3; i++) {
    await game.pause(100);
    const d = await game.run((R) => { const s = R.scene(); return /^(Landing|Payout)3d$/.test(s?.sys.settings.key) && s.live ? s.robotState().drawn : null; });
    if (d && (d.calls > 22 || d.triangles > 62246)) { ctx?.check(false, `${what} 3D: ${d.calls} vykreslení, ${d.triangles} trojuholníkov (strop 22 a 62 246)`); return; }
  }
};

export const PLAYERS = {
  async Boarding(game) {
    const st = await boardingState(game);
    if (st.phase === 'stairs') {
      await game.drag(st.stairs.x, st.stairs.y, st.target.x, st.target.y);
      await game.pause(600);
      return 'nástup: schody k dverám';
    }
    if (st.phase === 'gate') {
      await game.tap(st.gate.x, st.gate.y);
      await game.pause(400);
      return 'nástup: ťuk na bránu';
    }
    await game.pause(400);
    return `nástup: čaká sa (${st.phase || 'scéna sa stavia'})`;
  },

  async Hall(game) {
    const st = await hallState(game);
    if (!st.ready) { await game.pause(200); return 'hala: čaká sa na scénu'; }
    if (st.station === 'checkin') {
      for (const p of st.people.filter((o) => !o.done)) await game.tap(p.x, p.y);
      await game.pause(600);
      return 'hala, check-in: letenky pre cestujúcich';
    }
    if (st.station === 'security') {
      if (!st.xray?.ready) { await game.pause(200); return 'hala, kontrola: kufor prichádza'; }
      return `hala, kontrola: kufor (${await solveBag(game)})`;
    }
    if (st.weigh) {   // váženie na začiatku batožiny: ťuká, kým sa rameno nevyrovná
      const W = st.weigh, k = hint(W.items.map((o) => o.weight), W.target, W.items.map((o) => o.out));
      if (W.phase === 'play' && k >= 0) await game.tap(W.items[k].x, W.items[k].y);
      await game.pause(500);
      return 'hala, váženie kufra';
    }
    const bag = st.bags.find((o) => !o.done);
    if (bag) await game.drag(bag.x, bag.y, st.belt.x, st.belt.y);
    await game.pause(150);
    return 'hala, batožina: kufre na pás';
  },

  async Port(game) {
    const at = await planePoint(game);
    if (at) await game.tap(at.x, at.y);
    await game.pause(400);
    return 'letisko: ťuk na lietadlo otvorí mapu';
  },

  Globe: (game, ctx) => chooseOnGlobe(game, ctx.to),

  async Map(game, ctx) {
    const z = await mapPin(game, ctx.to);
    if (!z) {
      await tapGlobe(game);
      return `špendlík "${ctx.to}" nie je na otvorenej mape`;
    }
    if (z.state !== 'open') return `špendlík "${ctx.to}" nie je otvorený (stav ${z.state})`;
    if (!visible(z)) {
      await panTo(game, z);
      if (!visible(await mapPin(game, ctx.to))) await game.pause(200);
      else return `posun mapy k "${ctx.to}"`;
    }
    const at = await mapPin(game, ctx.to);
    await game.tap(at.x, at.y);
    await game.pause(1000);
    return `odchod na letisko po ťuku na "${ctx.to}"`;
  },

  // only = smie hrať len túto stanicu: medzi pozretím scenára a krokom sa môže prepnúť na ďalšiu.
  async Airport(game, ctx, only) {
    if ((await game.snap()).scene === 'Hall') return PLAYERS.Hall(game);   // scenáre píšu 'Airport' aj pre halu
    const st = await airportState(game);
    if (st.error) return st.error;
    if (only && st.id !== only) { await game.pause(100); return `čaká sa, svieti už stanica ${st.id}`; }
    if (st.id === 'checkin') {
      for (const p of st.people) await game.tap(p.x, p.y);
      await game.pause(600);
      return 'check-in: letenky pre cestujúcich';
    }
    if (st.id === 'bags') {
      if (st.bag && st.belt) await game.drag(st.bag.x, st.bag.y, st.belt.x, st.belt.y);
      await game.pause(150);
      return 'batožina: kufre na pás';
    }
    if (st.id === 'security' || st.id === 'boarding') {
      if (st.move) await game.drag(st.move.from.x, st.move.from.y, st.move.to.x, st.move.to.y);
      await game.pause(500);
      return st.id === 'security' ? 'bezpečnostná kontrola: zakázané veci do koša' : 'nástupné schody k lietadlu';
    }
    await game.tap(st.door.x, st.door.y);
    await game.pause(800);
    return 'brána: cestujúci nastúpia a letisko sa skončí';
  },

  ...FLIGHT_PLAYERS,   // Apron, Takeoff, Flight, Touchdown (playFlight.mjs)

  // Správna vlajka; po správnej odpovedi v kvíze treba ťuknúť ešte raz.
  async Landing(game) {
    const flag = await game.run((R) => {
      const s = R.scene();
      const dest = R.mods.data.destination(s.sys.settings.data.to);
      const f = s.children.list.find((o) => o.texture && o.texture.key === dest.flag && o.visible);
      return f ? { x: f.x, y: f.y } : null;
    });
    if (flag) await game.tap(flag.x, flag.y);
    await game.pause(1200);
    return flag ? 'pristátie: ťuk na správnu vlajku pustí ďalej na výplatu' : 'pristátie: ukáže sa vlajka';
  },

  async Landing3d(game, ctx) {
    const s = await game.run((R) => R.scene().robotState());
    if (!s.ready || !s.shown) { await game.pause(150); return 'pristátie 3D: čakám na vlajky'; }
    const at = s.done ? s.winner : s.flags.find((f) => f.right);   // po správnej odpovedi stačí ťuk hocikam
    await game.tap(at.x, at.y);
    await arrivalBudget(game, ctx, 'vlajky');
    await game.pause(600);
    return 'pristátie 3D: ťuk na správnu vlajku pustí ďalej na výplatu';
  },

  async Payout3d(game, ctx) {
    const s = await game.run((R) => R.scene().robotState());
    if (!s.ready) { await game.pause(150); return 'výplata 3D: čakám na kôpky'; }
    for (const p of s.piles.filter((q) => !q.taken)) await game.tap(p.x, p.y);
    await arrivalBudget(game, ctx, 'výplata');
    await game.pause(500);
    return 'výplata 3D: obe kôpky mincí a potom hangár';
  },

  async Payout(game) {
    const piles = await game.run((R) => R.scene().children.list
      .filter((o) => o.type === 'Container' && o.list.some((c) => c.type === 'Text'))
      .map((o) => ({ x: o.x, y: o.y })));
    for (const p of piles) await game.tap(p.x, p.y);
    await game.pause(800);
    return 'výplata: obe kôpky mincí a potom hangár';
  },

  async Hangar3d(game) {
    const s = await game.run((R) => R.scene().robotState());
    if (!s.ready || s.busy) { await game.pause(100); return 'hangár: čakám, kým sa postaví'; }
    await game.pause(400);
    await game.tap(s.gate.x, s.gate.y);
    await game.pause(800);
    return 'hangár: odchod zeleným tlačidlom';
  },

  async Hangar(game) {
    const gate = await game.run((R) => {
      const g = R.scene().children.list.find((o) => o.type === 'Rectangle' && o.width === 260 && o.height === 340);
      return g ? { x: g.x, y: g.y } : null;
    });
    if (!gate) return 'nenašiel som bránu hangára';
    await game.pause(400);
    await game.tap(gate.x, gate.y);
    await game.pause(800);
    return 'hangár: odchod bránou na mapu';
  },
};

