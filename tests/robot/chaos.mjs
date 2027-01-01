// „Dieťa robí chyby": zlé ťuky, pustenie páky, dlaň počas ťahania a náhodné ťukanie (opakovateľné cez seed). Každá sa urobí raz pred krokom hráča, overí sa, že ju hra zniesla, a hráč dohrá.
import { PLAYERS, airportState, mapPin } from './play.mjs';
import { readSave, until } from './drive.mjs';
import { freeSpot } from './globeHands.mjs';
import { FLIGHT_MISTAKES, dragWithPalm, hold, near, noise } from './chaosFlight.mjs';

const MISTAKES = {
  async Globe(game, { check, rng }, once) {
    if (once.done('Map')) return false;
    if (!(await game.run((R) => R.scene().live))) return hold(game, once, 'Map');   // ešte sa stavia za oponou
    once('Map');
    const before = await readSave(game);
    const here = await mapPin(game, before.location);
    await game.tap(here.x, here.y);
    await game.pause(900);
    const locked = await game.run((R) => {
      const s = R.scene(), k = 1280 / R.game.canvas.getBoundingClientRect().width;
      const m = s.markers().find((o) => o.front && s.zones.find((z) => z.d.id === o.id).state === 'locked'
        && o.x * k > 170 && o.x * k < 1100 && o.y * k > 170 && o.y * k < 620);
      return m ? { x: m.x * k, y: m.y * k, id: m.id } : null;
    });
    if (locked) await game.tap(locked.x, locked.y);
    await game.pause(900);
    const sea = await freeSpot(game);
    if (sea) await game.tap(sea.x, sea.y);
    await game.pause(700);
    const s = await game.snap();
    const after = await readSave(game);
    check(s.scene === 'Globe' && !s.going && !!sea && JSON.stringify(after) === JSON.stringify(before),
      `glóbus: ťuk na „si tu", zamknuté mesto (${locked ? locked.id : 'žiadne'}) a prázdne miesto nič neurobil`);
    const t = await game.run((R) => R.mods.data.get('economy').fuel);
    await game.tap(t.tank.x, t.tank.y);
    await game.pause(1500);
    const tank = await readSave(game);
    const max = await game.run((R) => R.mods.economy.planeRange(R.mods.economy.activePlane()));
    // Keď na najbližšie mesto všetky mince nestačia, chýbajúce km sa doplnia zadarmo (mince ostanú).
    const near = await game.run((R, from) => R.mods.routes.legCost(from, R.mods.routes.nearest(from),
      R.mods.economy.planeRange(R.mods.economy.activePlane())), before.location);
    const free = near - before.fuel > before.coins * t.kmPerCoin;
    const want = free ? 0 : Math.min(before.coins, Math.ceil((max - before.fuel) / t.kmPerCoin));
    const km = free ? near : Math.min(max, before.fuel + want * t.kmPerCoin);
    check(before.coins - tank.coins === want && tank.fuel === km && tank.fuel > before.fuel,
      `mapa: ťuk na nádrž natankoval za ${before.coins - tank.coins} mince (čakané ${want}), palivo ${before.fuel} → ${tank.fuel}`);
    await noise(game, rng, 10);
    return true;
  },

  async Airport(game, ctx, once) {
    const { check, rng } = ctx;
    const st = await airportState(game);
    if (st.error) return false;
    const key = `Airport:${st.id}`;
    if (once.done(key)) { await PLAYERS.Airport(game, ctx, st.id); return true; }   // hrá sa tu: hráč by po prepnutí dohral stanicu bez chýb
    const still = async () => { const s = await game.snap(); return s.scene === 'Airport' && (await airportState(game)).id === st.id; };
    if (st.id === 'checkin') {
      if (!once(key)) return false;
      await game.tap(370, 600); await game.tap(850, 500);   // pás a brána ešte nie sú na rade
      await game.pause(300);
      check(await still(), 'check-in: ťuk na ďalšie stanice nič neurobil');
    } else if (st.id === 'bags') {
      if (!st.bag) return hold(game, once, key);
      if (!once(key)) return false;
      const home = await game.run((R) => {
        R.kufor = R.scene().children.list.find((o) => o.texture && o.texture.key.startsWith('bag_') && o.alpha === 1);
        return { x: R.kufor.x, y: R.kufor.y };
      });
      await dragWithPalm(game, home.x, home.y, 640, 250);
      await game.pause(100);
      const held = await game.run((R) => ({ x: R.kufor.x, y: R.kufor.y }));
      await game.up(); await game.palmUp();
      await game.pause(800);
      const back = await game.run((R) => ({ x: R.kufor.x, y: R.kufor.y }));
      check(near(held.x, 640, 80) && near(held.y, 250, 80), `dlaň: kufor ide za prvým prstom (je na ${held.x.toFixed(0)}, ${held.y.toFixed(0)})`);
      check(near(back.x, home.x) && near(back.y, home.y) && await still(), 'batožina: kufor pustený mimo pásu sa vrátil');
    } else if (st.id === 'security') {
      if (!st.move || !st.good) return hold(game, once, key);
      if (!once(key)) return false;
      const pos = (p) => game.run((R, p) => {
        const panel = R.scene().children.list.find((o) => o.type === 'Container' && o.depth === 40);
        R.vec = panel.list.find((o) => o.texture && Math.abs(panel.x + o.x - p.x) < 4 && Math.abs(panel.y + o.y - p.y) < 4);
        return !!R.vec;
      }, p);
      const at = () => game.run((R) => ({ x: R.vec.parentContainer.x + R.vec.x, y: R.vec.parentContainer.y + R.vec.y }));
      for (const [what, from, to] of [['povolená vec v koši sa vrátila', st.good.from, st.good.to],
        ['zakázaná vec pustená mimo koša sa vrátila', st.move.from, { x: 640, y: 700 }]]) {
        await pos(from);
        await game.drag(from.x, from.y, to.x, to.y);
        await game.pause(1000);
        const back = await at();
        check(near(back.x, from.x, 8) && near(back.y, from.y, 8) && await still(), `kontrola: ${what}`);
      }
    } else if (st.id === 'boarding') {
      if (!st.move) return hold(game, once, key);
      if (!once(key)) return false;
      await game.drag(st.move.from.x, st.move.from.y, 300, 300);
      await game.pause(800);
      const now = await airportState(game);
      check(!!now.move && near(now.move.from.x, st.move.from.x) && near(now.move.from.y, st.move.from.y), 'schody pustené mimo lietadla sa vrátili');
    } else {
      if (!once(key)) return false;
      await game.tap(150, 750); await game.tap(370, 600);
      await game.pause(300);
      check(await still(), 'brána: ťuk inde nič neurobil');
    }
    await noise(game, rng, 5);
    return true;
  },

  ...FLIGHT_MISTAKES,   // Apron3d, Takeoff, Flight, Touchdown (chaosFlight.mjs)

  async Landing(game, ctx, once) {
    const { check, rng } = ctx;
    const flags = await game.run((R) => {
      const s = R.scene();
      const right = R.mods.data.destination(s.sys.settings.data.to).flag;
      return s.children.list.filter((o) => o.texture && o.texture.key.startsWith('flag_') && o.visible)
        .map((o) => ({ x: o.x, y: o.y, right: o.texture.key === right }));
    });
    if (flags.length < 2) return hold(game, once, 'Landing');
    if (!once('Landing')) return false;
    const wrong = flags.find((f) => !f.right);
    await game.tap(wrong.x, wrong.y);
    await game.pause(900);
    check((await game.snap()).scene === 'Landing', 'kvíz: zlá vlajka nepustila ďalej');
    ctx.wrongFlag = true;
    await noise(game, rng, 4, { drags: false });
    return true;
  },

  async Landing3d(game, ctx3d, once) {
    const { check, rng } = ctx3d;
    const s = await game.run((R) => R.scene().robotState());
    if (!s.ready || !s.shown || s.flags.length < 2) return hold(game, once, 'Landing');
    if (!once('Landing')) return false;
    const wrong = s.flags.find((f) => !f.right);
    await game.tap(wrong.x, wrong.y);
    await game.tap(wrong.x, wrong.y);
    await game.pause(900);
    const after = await game.run((R) => R.scene().robotState());
    check((await game.snap()).scene === 'Landing3d' && !after.done && !after.firstTry && after.flags.filter((f) => f.off).length === 1,
      'kvíz 3D: zlá vlajka len zosivie a nepustí ďalej');
    ctx3d.wrongFlag = true;
    await noise(game, rng, 4, { drags: false });
    return true;
  },

  async Payout(game, { rng }, once) {
    if (once.done('Payout')) return false;
    const pile = await game.run((R) => {
      const c = R.scene().children.list.find((o) => o.type === 'Container' && o.list.some((x) => x.type === 'Text'));
      return c ? { x: c.x, y: c.y } : null;
    });
    if (!pile) return hold(game, once, 'Payout');   // pri 3D stará scéna len preblikne
    once('Payout');
    await game.tap(pile.x, pile.y); await game.tap(pile.x, pile.y);
    await noise(game, rng, 6);
    return true;
  },

  async Payout3d(game, { rng }, once) {
    const s = await game.run((R) => R.scene().robotState());
    if (once.done('Payout')) return false;
    if (!s.ready) return hold(game, once, 'Payout');
    once('Payout');
    const pile = s.piles[0];
    if (pile) { await game.tap(pile.x, pile.y); await game.tap(pile.x, pile.y); }
    await noise(game, rng, 6);
    return true;
  },

  async Hangar3d(game, { check, rng }, once) {
    const at = await game.run((R) => R.scene().robotState());
    if (!at.ready || at.busy || !once('Hangar')) return false;
    await game.pause(400);
    const before = await readSave(game);
    const dear = Object.values(at.cards).pop();
    await game.tap(dear.x, dear.y);   // ukážka najdrahšieho lietadla
    await game.pause(900);
    const buy = await game.run((R) => R.scene().robotState().buy);
    if (buy) await game.tap(buy.x, buy.y);
    await game.pause(400);
    check(JSON.stringify(await readSave(game)) === JSON.stringify(before), 'hangár: bez dosť mincí sa lietadlo nekúpilo');
    await noise(game, rng, 14);
    return true;
  },

  async Hangar(game, { check, rng }, once) {
    const dear = await game.run((R) => R.scene().children.list.filter((o) => o.type === 'Container' && o.y === 120)
      .sort((a, b) => a.x - b.x).map((o) => ({ x: o.x, y: o.y })).pop());
    if (!dear || !once('Hangar')) return false;   // pri 3D stará scéna len preblikne a karty nemá
    await game.pause(400);
    const before = await readSave(game);
    await game.tap(dear.x, dear.y);   // najdrahšie lietadlo, na ktoré nie sú mince
    await game.pause(400);
    check(JSON.stringify(await readSave(game)) === JSON.stringify(before), 'hangár: bez dosť mincí sa lietadlo nekúpilo');
    await noise(game, rng, 14);
    return true;
  },
};

// Ťuky „dieťaťa" patria scéne, v ktorej vznikli: ak sa medzitým vymenila (výplata → hangár), stránka ich zahodí
// ešte pred hrou. Inak by náhodný ťuk občas kúpil upgrade alebo otvoril bránu v ďalšej scéne.
const aim = (game, scene) => game.run((R, key) => {
  if (!R.aimed) {
    let dropped = false;
    const stop = (e) => {
      if (e.type === 'touchstart') { const s = R.snap(); dropped = !!R.aim && (s.scene !== R.aim || s.going); }
      if (!dropped) return;
      e.preventDefault(); e.stopImmediatePropagation();
    };
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((t) => window.addEventListener(t, stop, { capture: true, passive: false }));
    R.aimed = true;
  }
  R.aim = key;
}, scene);

export function createChaos(game, ctx) {
  const done = new Set();
  const once = (k) => !done.has(k) && !!done.add(k);
  once.done = (k) => done.has(k);
  const hook = async (scene) => {
    if (!MISTAKES[scene]) return false;
    await aim(game, scene);
    try { return await MISTAKES[scene](game, ctx, once); } finally { await aim(game, null); }
  };
  hook.noisy = true;
  hook.done = done;   // ktoré chyby sa naozaj urobili
  return hook;
}
