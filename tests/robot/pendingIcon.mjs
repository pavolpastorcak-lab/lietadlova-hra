// Ikona nad terminálom a zahodenie rozrobeného letu (D1c): tri lietadlá, otáčanie, neplatné záznamy,
// sedadlá, iné lietadlo a iný cieľ, plné úložisko. Snímky (ROBOT_SHOTS=1) idú do tests/robot/out/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drive, waitScene } from './drive.mjs';
import { PLAYERS, airportState, planePoint } from './play.mjs';
import { hangarSpots } from './shop.mjs';
import { KEY, atPort, goHome, icon, record, tapTerminal } from './pending.mjs';
import { save5 } from './saves.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const shot = async (game, name) => {
  if (!process.env.ROBOT_SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, name), await game.screenshot());
};
const PLANES = { zelene: 4, modre: 6, cervene: 10 };   // cestujúcich bez kúpených sedadiel
const all = (activePlane, over) => save5({ coins: 50, activePlane, owned: Object.keys(PLANES), ...over });
const rec = (over) => ({ version: 1, from: 'bts', to: 'lon', plane: 'zelene', capacity: 4, done: ['checkin'], smiles: 0, ...over });

// Záznam a save pripravené pred štartom hry.
async function plant(game, value, save) {
  await game.run((R, v) => localStorage.setItem(v.key, v.text), { key: KEY, text: typeof value === 'string' ? value : JSON.stringify(value) });
  await game.goto({ stoj: '1' }, save);
  await atPort(game);
  await game.pause(600);
}
const planeRect = (game) => game.run((R) => R.scene().world.play.planeRect());
const overlaps = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const inside = (b, p) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1;

async function home(game, ctx) {
  for (const [id, capacity] of Object.entries(PLANES)) {
    await plant(game, rec({ plane: id, capacity }), all(id));
    const b = await icon(game), r = await planeRect(game), p = await planePoint(game);
    ctx.check(!!b && b.x1 - b.x0 >= 96 && b.y1 - b.y0 >= 96 && !overlaps(b, r) && !inside(b, p),
      `${id}: ikona ${b ? `${Math.round(b.x1 - b.x0)}×${Math.round(b.y1 - b.y0)} px na ${Math.round(b.x0)},${Math.round(b.y0)}` : 'chýba'}, lietadlo ${Math.round(r.x0)},${Math.round(r.y0)}–${Math.round(r.x1)},${Math.round(r.y1)}`);
    await shot(game, `ikona-${id}-cele.png`);
    if (!b) continue;
    await game.run((R) => {
      const w = R.scene().world;
      R.taps = [];
      w.tapPlane = () => R.taps.push('plane');
      w.tapHouse = (house) => R.taps.push(house);
    });
    const cx = (b.x0 + b.x1) / 2;
    for (const at of [{ x: cx, y: (b.y0 + b.y1) / 2 }, { x: cx, y: b.y1 - 6 }, { x: b.x0 + 4, y: b.y1 - 4 }, { x: b.x1 - 4, y: b.y1 - 4 }, p]) {
      await game.tap(at.x, at.y);
      await game.pause(200);
    }
    const taps = await game.run((R) => R.taps.join());
    ctx.check(taps === 'terminal,terminal,terminal,terminal,plane', `${id}: ťuky na ikonu idú na terminál, na lietadlo na lietadlo (${taps})`);
    // Plochy sa doma neprekrývajú, preto ešte: keby ikona ležala na lietadle, vyhrá ona.
    await game.run((R) => { R.taps = []; R.scene().world.iconHit = () => true; });
    await game.tap(p.x, p.y);
    await game.pause(200);
    const over = await game.run((R) => R.taps.join());
    ctx.check(over === 'terminal', `${id}: ikona na lietadle má prednosť (${over})`);
  }
}

// Veľké letisko s vlastnou ikonou na streche (Istanbul): bublina stojí nad ňou, nie na osi terminálu (N1).
// Londýn vlastnú ikonu nemá, jeho bublina ostáva na osi.
async function roofIcon(game, ctx) {
  for (const [from, to] of [['ist', 'ath'], ['lon', 'par']]) {
    await plant(game, rec({ from, to }), all('zelene', { location: from }));
    await game.pause(900);
    const s = await game.run((R) => {
      const s = R.scene(), w = s.world, T = w.layout.terminal, t = w.place.terminal, a = R.mods.data.get('port/game').hud.pending.anchor;
      const at = (y, z) => w.play.screen(w.hero.pos.clone().set(T.x, y, T.z + z));
      const i = t.icon;   // vrch lietadielka je asi 1,5 × s nad jeho stredom
      return { box: s.overlay.icon.box, mid: i ? at(i.y, i.z) : at(t.iconY, a.z), top: i ? at(i.y + 1.5 * i.s, i.z) : null };
    });
    const dx = s.box ? (s.box.x0 + s.box.x1) / 2 - s.mid.x : NaN, over = s.box && s.top ? s.top.y - s.box.y1 : 0;
    ctx.check(!!s.box && Math.abs(dx) <= 3 && over >= -3,
      `${from}: bublina ${s.box ? `${Math.round(dx)} px od ${s.top ? 'ikony na streche' : 'osi terminálu'}${s.top ? `, hrot ${Math.round(over)} px nad jej vrchom` : ''}` : 'chýba'}`);
    if (!process.env.ROBOT_SHOTS) continue;
    for (const [width, height] of [[1280, 800], [1024, 900], [1600, 720]]) {
      await game.viewport(width, height);
      await game.pause(900);
      await shot(game, `ikona-mesto-${from}-${width}x${height}.png`);
    }
    await game.viewport();
  }
}

// Otáčanie, priblíženie a pohľad inam: ikona neprekryje lietadlo a bez terminálu na obrazovke nie je.
async function turning(game, ctx) {
  await plant(game, rec(), all('zelene'));
  const state = () => game.run((R) => {
    const s = R.scene(), w = s.world, T = w.layout.terminal, a = R.mods.data.get('port/game').hud.pending.anchor;
    const tip = w.play.screen(w.hero.pos.clone().set(T.x + a.x, a.y, T.z + a.z));
    return { box: s.overlay.icon.box, plane: w.play.planeRect(), on: !!tip && tip.x >= 0 && tip.x <= innerWidth && tip.y >= 0 && tip.y <= innerHeight, tip };
  });
  const bad = [];
  let shown = 0;
  for (let i = 1; i <= 8; i++) {
    await game.run((R) => R.scene().world.rig.turn());
    await game.pause(1800);
    const s = await state();
    if (s.box) shown++;
    if (s.box && (!s.on || (s.plane && overlaps(s.box, s.plane)))) bad.push(i);
    if (i === 2 || i === 4 || i === 6) await shot(game, `ikona-otocene-${i * 45}.png`);
  }
  ctx.check(shown >= 6 && !bad.length, `8× otočenie: ikona vidieť ${shown}×, prekryv alebo mimo terminálu: ${bad.join() || 'nikdy'}`);
  await game.run((R) => R.scene().world.rig.focus({ x: -4, y: 3, z: -30, dist: 46, pitch: 0.36 }));
  await game.pause(2500);
  const near = await state();
  ctx.check(!!near.box && near.box.x1 - near.box.x0 >= 96, `zblízka: ikona ${near.box ? Math.round(near.box.x1 - near.box.x0) : 0} px (stála veľkosť)`);
  await shot(game, 'ikona-zblizka.png');
  await game.run((R) => { const w = R.scene().world, H = w.layout.hangar; w.rig.focus({ x: H.x - 10, y: 3, z: H.z + 40, dist: 40, pitch: 0.46 }); });
  await game.pause(2500);
  const away = await state();
  ctx.check(!away.on && !away.box, `terminál mimo obrazovky: ikona ${away.box ? 'ostala' : 'sa skryla'}`);
}

// Neplatný záznam sa potichu zahodí.
async function invalid(game, ctx) {
  const cases = [
    ['iné lietadlo', rec(), all('modre')],
    ['iný počet sedadiel', rec({ capacity: 6 }), all('zelene')],
    ['iné mesto', rec({ from: 'lon', to: 'bts' }), all('zelene')],
    ['cieľ bez paliva', rec({ to: 'par' }), all('zelene', { fuel: 100 })],
    ['poškodený text', '{"version":1,', all('zelene')],
  ];
  for (const [name, value, save] of cases) {
    await plant(game, value, save);
    ctx.check(await record(game) === null && await icon(game) === null, `${name}: záznam zahodený, ikona nie je`);
  }
  await tapTerminal(game);
  await waitScene(game, 'Map');
  ctx.check(true, 'bez záznamu: ťuk na terminál vedie na mapu');
}

async function changes(game, ctx) {
  // Kúpené sedadlá a iné lietadlo v hangári.
  const toHangar = async () => {
    const at = await game.run((R) => { const w = R.scene().world, H = w.layout.hangar; return w.play.screen(w.hero.pos.clone().set(H.x - 9, 5, H.z + 9)); });
    await game.tap(Math.min(1240, at.x), at.y);
    await waitScene(game, 'Hangar');
    await game.pause(600);
    return hangarSpots(game);
  };
  await plant(game, rec(), all('zelene', { coins: 250 }));
  let spots = await toHangar();
  await game.tap(spots.capacity.x, spots.capacity.y);
  await atPort(game);
  ctx.check(await record(game) === null && await icon(game) === null, 'po kúpe sedadiel sa záznam zahodil');
  await plant(game, rec(), all('zelene'));
  spots = await toHangar();
  await game.tap(spots.cervene.x, spots.cervene.y);
  await game.pause(1500);
  await game.tap(70, 70);
  await atPort(game);
  ctx.check(await record(game) === null && await icon(game) === null, 'po prepnutí lietadla sa záznam zahodil');

  // Ťuk na lietadlo nič nezahodí; ten istý cieľ pokračuje, iný cieľ záznam nahradí.
  const toMap = async () => {
    const p = await planePoint(game);
    await game.tap(p.x, p.y);
    await waitScene(game, 'Map');
  };
  await plant(game, rec(), all('zelene'));
  await toMap();
  ctx.check((await record(game))?.to === 'lon', 'ťuk na lietadlo otvorí mapu, záznam ostal');
  ctx.to = 'lon';
  await drive(game, ctx, { to: 'Airport' });
  await game.pause(900);
  ctx.check((await airportState(game)).id === 'bags', 'ten istý cieľ na mape pokračuje batožinou');
  await goHome(game);
  await toMap();
  ctx.to = 'ber';
  await drive(game, ctx, { to: 'Airport' });
  await game.pause(900);
  const now = await record(game);
  ctx.check(now?.to === 'ber' && now.done.length === 0 && (await airportState(game)).id === 'checkin', `iný cieľ záznam nahradil: ${now?.to}, hotové ${now?.done.length}`);

  // Plné úložisko: zápis zlyhá, odbavenie ide ďalej.
  await goHome(game);
  await game.run((R, key) => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === key) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); };
  }, KEY);
  await toMap();
  ctx.to = 'lon';
  await drive(game, ctx, { to: 'Airport' });
  await game.pause(900);
  for (let i = 0; i < 40 && (await airportState(game)).id === 'checkin'; i++) await PLAYERS.Airport(game, ctx, 'checkin');
  await game.pause(900);
  ctx.check((await airportState(game)).id === 'bags' && await record(game) === null, 'plné úložisko: check-in sa dokončil a pokračuje batožina');
}

// Rozrobené vo v100 do najbližšieho mesta bez paliva (od N7 sa tam tankuje): zahodí sa len postup v hale,
// save sa nezmení, nič sa nezasekne a po ťuku na nádrž (zadarmo po najbližšie mesto) sa letí ďalej.
async function dryNearest(game, ctx) {
  const disk = () => game.run(() => localStorage.getItem('lietadla.save'));
  await game.goto({ stoj: '1' }, all('zelene', { coins: 3, fuel: 100 }));
  await atPort(game);
  await game.pause(600);
  const before = await disk();   // save už prevedený na dnešnú verziu, bez záznamu
  await plant(game, rec({ to: 'ber', done: ['checkin', 'bags'], smiles: 4 }));
  await game.pause(900);
  ctx.check(await record(game) === null && await icon(game) === null && await disk() === before
    && (await game.snap()).scene === 'Port' && !!(await planeRect(game)),
  'rozrobené do Berlína bez paliva: záznam preč, letisko s lietadlom stojí doma, save bez zmeny');
  await shot(game, 'rozrobene-bez-paliva.png');
  await tapTerminal(game);
  await waitScene(game, 'Map');
  await game.pause(900);
  const tank = await game.run((R) => R.mods.data.get('economy').fuel.tank);
  await game.tap(tank.x, tank.y);
  await game.pause(1800);
  const s = JSON.parse(await disk());
  ctx.check(s.fuel === 530 && s.coins === 3, `nádrž doplnila po Berlín zadarmo (${s.fuel} km), mince ostali ${s.coins}`);
  ctx.to = 'ber';
  await drive(game, ctx, { to: 'Airport' });
  await game.pause(900);
  ctx.check((await record(game))?.to === 'ber' && (await airportState(game)).id === 'checkin', 'potom sa dá odbaviť let do Berlína od začiatku');
}

export async function rozrobeneZahod(game, ctx) {
  await atPort(game);
  await home(game, ctx);
  await roofIcon(game, ctx);
  await turning(game, ctx);
  await invalid(game, ctx);
  await changes(game, ctx);
  await dryNearest(game, ctx);
}
