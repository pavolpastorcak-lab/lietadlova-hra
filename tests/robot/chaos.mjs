// „Dieťa robí chyby": zlé ťuky, pustenie páky, dlaň počas ťahania a náhodné ťukanie (opakovateľné cez seed). Každá sa urobí raz pred krokom hráča, overí sa, že ju hra zniesla, a hráč dohrá.
import { PLAYERS, airportState, mapPin } from './play.mjs';
import { leverHandle } from './playFlight.mjs';
import { readSave, until } from './drive.mjs';
import { freeSpot } from './globeHands.mjs';

const near = (a, b, tol = 4) => Math.abs(a - b) <= tol;

// Scéna ešte nie je pripravená na chybu: kým sa chyba `key` neurobila, hráč čaká (vráti true).
// Inak by hráč mohol stanicu dohrať medzi dvoma čítaniami stavu a chyba by sa nevyskúšala.
async function hold(game, once, key) {
  if (once.done(key)) return false;
  await game.pause(100);
  return true;
}

// Náhodné ťuky a ťahy v aktuálnej scéne. Ľavý horný roh (domov) sa vynecháva, ten má vlastný scenár.
export async function noise(game, rng, n, { drags = true } = {}) {
  const { scene } = await game.snap();
  const point = () => {
    let x, y;
    do { x = 10 + rng() * 1260; y = 10 + rng() * 780; } while (x < 170 && y < 170);
    return [x, y];
  };
  for (let i = 0; i < n; i++) {
    const s = await game.snap();
    if (s.scene !== scene || s.going) return;
    const [x, y] = point();
    if (!drags || rng() < 0.65) await game.tap(x, y);
    else {
      const [x2, y2] = point();
      if (Math.hypot(x2 - x, y2 - y) < 60) continue;   // krátky ťah by bol ťuk (aj na domove)
      await game.drag(x, y, x2, y2, 4);
    }
    await game.pause(60);
  }
}

// Potiahne a počas toho položí dlaň (druhý dotyk) na domov, pohne ňou a zdvihne ju. Hra ju má ignorovať.
// Vráti sa s prvým prstom ešte na obrazovke v bode (x2, y2).
async function dragWithPalm(game, x1, y1, x2, y2) {
  await game.down(x1, y1);
  await game.move((x1 + x2) / 2, (y1 + y2) / 2);
  await game.palm(70, 70);
  await game.palm(120, 300);
  await game.palm(70, 70);
  await game.palmUp();          // keby hra dlaň brala ako ťuk, skočila by na mapu
  await game.palm(640, 100);
  await game.move(x2, y2);
  await game.palm(200, 500);
}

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
    const want = Math.min(before.coins, Math.ceil((max - before.fuel) / t.kmPerCoin));
    check(before.coins - tank.coins === want && tank.fuel > before.fuel,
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

  async Apron(game, { check, rng }, once) {
    if (!once('Apron')) return false;
    const blocked = await game.run((R) => {
      const s = R.scene();
      const p = s.board.pieces.find((q) => !R.mods.board.canMove(s.board, q));
      return p ? { x: s.cx(p.x), y: s.cy(p.y), left: s.board.pieces.length } : null;
    });
    if (blocked) {
      await game.tap(blocked.x, blocked.y);
      await game.pause(600);
      const left = await game.run((R) => R.scene().board.pieces.length);
      check(left === blocked.left, 'hádanka: zablokované vozidlo sa nepohlo');
    } else check(false, 'hádanka: čakal som aspoň jedno zablokované vozidlo');
    await noise(game, rng, 6);
    return true;
  },

  async Takeoff(game, { check, rng }, once) {
    if (!once('Takeoff')) return false;
    const h = await leverHandle(game);
    await dragWithPalm(game, h.x, h.y, h.x, h.y - 195);
    await game.up(); await game.palmUp();
    const half = (await leverHandle(game)).value;
    await game.pause(2500);
    const s = await game.snap();
    const later = s.scene === 'Takeoff' ? (await leverHandle(game)).value : null;
    check(s.scene === 'Takeoff' && near(half, 0.5, 0.06) && later === half,
      `vzlet: pustená páka ostala na ${half.toFixed(2)} a lietadlo nevzlietlo`);
    await noise(game, rng, 6, { drags: false });
    return true;
  },

  async Flight(game, { check, rng }, once) {
    if (!once('Flight')) return false;
    await game.down(400, 220);
    await game.move(430, 220);
    await game.palm(900, 650);
    await game.palm(940, 690);
    await game.pause(900);
    const y = await game.run((R) => R.scene().plane.y);
    check(y < 425, `let: s dlaňou na obrazovke letí lietadlo za prvým prstom (y ${y.toFixed(0)}, prst 220, dlaň 690)`);
    await game.palmUp();
    await game.palm(70, 70);
    await game.palmUp();
    await game.pause(600);
    check((await game.snap()).scene === 'Flight', 'let: dlaň na ikone domov počas riadenia nič neurobila');
    await game.up();
    await noise(game, rng, 10);
    return true;
  },

  async Touchdown(game, { check, rng }, once) {
    const state = await game.run((R) => R.scene().state);
    if (state === 'brake' && once('brake')) {
      await game.pause(600);
      const h = await leverHandle(game);
      await dragWithPalm(game, h.x, h.y, h.x, h.y + 195);
      await game.up(); await game.palmUp();
      await game.pause(2500);
      const after = await game.run((R) => ({ state: R.scene().state, value: R.scene().lever.value }));
      check(after.state === 'brake' && near(after.value, 0.5, 0.06), `pristátie: pustená páka ostala na ${after.value.toFixed(2)}, hra čaká`);
      await noise(game, rng, 5, { drags: false });
      return true;
    }
    if (state === 'stand' && once('stand')) {
      await game.pause(600);
      const wrong = await game.run((R) => { const st = R.scene().stands; return st.pads.filter((p, i) => i !== st.target).map((p) => ({ x: p.x, y: p.y })); });
      for (const p of wrong) await game.tap(p.x, p.y);
      await game.pause(500);
      check(await game.run((R) => R.scene().state === 'stand'), 'pristátie: zlé stojisko nič nepokazilo');
      await noise(game, rng, 5);
      return true;
    }
    if (state === 'brake') return false;
    return hold(game, once, 'stand');
  },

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

  async Payout(game, { rng }, once) {
    if (!once('Payout')) return false;
    const pile = await game.run((R) => {
      const c = R.scene().children.list.find((o) => o.type === 'Container' && o.list.some((x) => x.type === 'Text'));
      return c ? { x: c.x, y: c.y } : null;
    });
    if (pile) { await game.tap(pile.x, pile.y); await game.tap(pile.x, pile.y); }
    await noise(game, rng, 6);
    return true;
  },

  async Hangar(game, { check, rng }, once) {
    if (!once('Hangar')) return false;
    await game.pause(400);
    const before = await readSave(game);
    const dear = await game.run((R) => R.scene().children.list.filter((o) => o.type === 'Container' && o.y === 120)
      .sort((a, b) => a.x - b.x).map((o) => ({ x: o.x, y: o.y })).pop());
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
