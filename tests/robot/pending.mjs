// Rozrobené odbavenie (D1c). `rozrobene`: jeden let s odchodom po každej stanici aj uprostred nej, pokračovanie
// ťukom na ikonu a terminál, zatvorenie hry, výplata ako bez prerušenia. `rozrobene-bez3d`: pokračovanie cez mapu.
import { drive, flight, landed, readSave, until, waitScene } from './drive.mjs';
import { PLAYERS, airportState, mapPin, planePoint } from './play.mjs';
import { save5 } from './saves.mjs';

export const KEY = 'lietadla.pending';
export const HALL_DONE = ['checkin', 'bags', 'security'];
/** Odbavenie s hotovou halou: scenáre, ktoré halu neskúšajú, ním začnú rovno nástupom. */
export const pendingStore = (extra) => ({ [KEY]: { version: 1, from: 'bts', to: 'lon', plane: 'zelene', capacity: 4, done: HALL_DONE, smiles: 2, ...extra } });
export const record = (game) => game.run((R, k) => JSON.parse(localStorage.getItem(k)), KEY);
const scene = async (game) => (await game.snap()).scene;
export const icon = (game) => game.run((R) => { const s = R.scene(); return s && s.sys.settings.key === 'Port' ? s.overlay.icon.box : null; });
export const atPort = async (game) => {
  await waitScene(game, 'Port');
  await game.pause(600);   // opona
};
export async function goHome(game) {
  await game.up();
  await game.pause(300);
  await game.tap(70, 70);
  await atPort(game);
}
export async function tapIcon(game) {
  const b = await icon(game);
  await game.tap((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
}
// Ťuk na terminál vedľa ikony (dolná časť budovy).
export async function tapTerminal(game) {
  const at = await game.run((R) => { const w = R.scene().world, T = w.layout.terminal; return w.play.screen(w.hero.pos.clone().set(T.x + 20, 5, T.z + 6)); });
  await game.tap(at.x, at.y);
}

// Čo je na letisku vidieť: letenky, smajlíky, kufre, svetlo a bodky skenera, schody.
const look = (game) => game.run((R) => {
  const s = R.scene(), { data } = R.mods, roles = data.get('sprites').roles, list = s.children.list;
  const people = list.filter((o) => o.type === 'Container' && o.depth === 10);
  const count = (icon) => people.filter((c) => c.list.some((o) => o.texture && o.texture.key.startsWith(`ic_${icon}_`))).length;
  const sec = data.get('airport').stations.find((b) => b.id === 'security');
  const scanner = list.find((o) => o.type === 'Container' && o.x === sec.x && o.y === sec.y);
  const stairs = list.find((o) => o.type === 'Container' && o.list[0] && o.list[0].texture && o.list[0].texture.key === roles.stairs);
  return {
    people: people.length, tickets: count('ticket'), smiles: count('smile'),
    bags: list.filter((o) => o.texture && o.texture.key.startsWith('bag_')).length,
    green: !!scanner && [scanner.light, ...scanner.dots].every((d) => d.fillColor === 0x2ecc71),
    stairs: stairs ? { x: stairs.x, y: stairs.y } : null,
  };
});

// Hrá, kým nie je stanica `id` hotová. Ďalšej stanice sa nedotkne (inak by bola hotová skôr, než ju scenár skúsi).
async function finish(game, id) {
  for (let i = 0; i < 80; i++) {
    const rec = await record(game);
    if (!rec || rec.done.includes(id)) return;
    await PLAYERS.Airport(game, null, id);
  }
  throw new Error(`stanica ${id} sa nedohrala`);
}

// Odchod domov (alebo zatvorenie hry) a návrat cez ikonu: musí pokračovať stanica `want` s hotovými pred ňou.
async function leaveAndReturn(game, ctx, done, want, { reload = false, stairs } = {}) {
  const before = await record(game);
  if (reload) {
    await game.goto({ stoj: '1' });
    await atPort(game);
  } else await goHome(game);
  const box = await icon(game);
  ctx.check(!!box && JSON.stringify(await record(game)) === JSON.stringify(before) && before.done.length === done,
    `${reload ? 'zatvorenie hry' : 'odchod'} pred stanicou ${want}: ikona je, hotové stanice ${before.done.join(', ') || '–'}, úsmevy ${before.smiles}`);
  await tapIcon(game);
  await waitScene(game, 'Airport');
  await game.pause(900);
  const st = await airportState(game), v = await look(game);
  const ok = st.id === want
    && v.tickets === (done > 0 ? v.people : 0)
    && (done >= 2 ? v.smiles === v.people && v.bags === 0 : true)
    && v.green === (done >= 3)
    && (done >= 4 ? Math.hypot(v.stairs.x - stairs.x, v.stairs.y - stairs.y) < 2 : true);
  ctx.check(ok, `pokračuje stanica ${st.id}: letenky ${v.tickets}/${v.people}, smajlíky ${v.smiles}, kufre ${v.bags}, skener ${v.green ? 'zelený' : 'červený'}`);
}

export async function rozrobene(game, ctx) {
  const { check } = ctx;
  ctx.to = 'lon';
  await waitScene(game, 'Map');
  const start = await readSave(game);
  await drive(game, ctx, { to: 'Airport' });
  await game.pause(600);
  let rec = await record(game);
  check(rec && rec.to === 'lon' && rec.done.length === 0 && rec.capacity === 4 && rec.smiles === 0, `vstup do odbavenia zapísal záznam ${JSON.stringify(rec)}`);
  await leaveAndReturn(game, ctx, 0, 'checkin');

  // Pri rozrobenom lete sa hlas na letisku neozýva.
  await goHome(game);
  await game.run((R) => R.listen());
  await game.pause(27000);
  check(await game.run((R) => !R.played.includes('st_home')), 'rozrobený let: ani po 27 s nečinnosti neznie st_home');
  await tapTerminal(game);
  await waitScene(game, 'Airport');
  await game.pause(600);

  await finish(game, 'checkin');
  await leaveAndReturn(game, ctx, 1, 'bags');
  // Jeden kufor na páse a odchod: stanica začne od začiatku, úsmev sa nezapočíta dvakrát.
  await PLAYERS.Airport(game);
  await game.pause(1400);
  check((await look(game)).smiles === 1, 'jeden kufor na páse = jeden smajlík');
  await leaveAndReturn(game, ctx, 1, 'bags');
  check((await look(game)).smiles === 0, 'rozrobená batožina začína od začiatku');

  await finish(game, 'bags');
  await leaveAndReturn(game, ctx, 2, 'security', { reload: true });
  await finish(game, 'security');
  await leaveAndReturn(game, ctx, 3, 'boarding');
  await finish(game, 'boarding');
  const stairs = (await look(game)).stairs;
  await leaveAndReturn(game, ctx, 4, 'gate', { stairs });
  // Odchod počas nástupu: brána od začiatku.
  await PLAYERS.Airport(game);
  await leaveAndReturn(game, ctx, 4, 'gate', { stairs });

  await finish(game, 'gate');
  await waitScene(game, 'Apron3d');
  rec = await record(game);
  check(rec && rec.done.length === 5 && rec.smiles === 7, `po bráne: všetko hotové, úsmevy ${rec && rec.smiles} (4 kufre + 3 kontroly)`);
  await goHome(game);
  check(!!(await icon(game)), 'odchod z hádanky: ikona je nad terminálom');
  await tapTerminal(game);
  await waitScene(game, 'Apron3d');
  check(true, 'ťuk na terminál vedie rovno do hádanky');

  await drive(game, ctx, { to: 'Takeoff' });
  check(await record(game) === null, 'pri vzlete sa záznam zmazal');
  await drive(game, ctx, { to: 'Hangar' });
  const p = ctx.entries.Payout.data;
  const end = await readSave(game);
  const pay = await game.run((R, a) => R.mods.economy.payout(4, a.smiles, a.stars, R.mods.routes.flight('bts', 'lon').payMult, a.quiz).total,
    { smiles: p.smiles, stars: p.stars, quiz: !!p.quizFirstTry });
  // Do vzletu odchádza to isté ako bez prerušenia; úsmevy z letu sa pripočítajú až potom a menia sa s behom.
  const off = ctx.entries.Takeoff.data;
  const smiles = await landed(game, ctx, p, off.smiles);
  check(off.passengers === 4 && off.smiles === 8 && p.passengers === 4 && smiles.ok && end.coins - start.coins === pay,
    `výplata ako bez prerušenia: ${off.passengers} cestujúci, ${off.smiles} úsmevov z letiska (4 + 3 + 1 za hádanku), mince +${end.coins - start.coins}; ${smiles.text}`);
  await drive(game, ctx, { to: 'Port' });
  await game.pause(600);
  check(await icon(game) === null && await record(game) === null, 'po lete na letisku ikona nie je');
}

// Bez 3D niet terminálu: rozrobený let pokračuje výberom toho istého mesta na mape.
export async function rozrobeneBez3d(game, ctx) {
  await waitScene(game, 'Map');
  ctx.to = 'lon';
  await drive(game, ctx, { to: 'Airport' });
  await game.pause(600);
  await finish(game, 'checkin');
  await game.pause(600);
  await game.tap(70, 70);
  await waitScene(game, 'Map');
  await game.pause(1500);
  ctx.check((await record(game)).done.join() === 'checkin', 'domov bez 3D vedie na mapu, záznam ostal');
  await game.goto({ stoj: '1' });
  await drive(game, ctx, { to: 'Airport' });
  await game.pause(900);
  const st = await airportState(game);
  ctx.check(st.id === 'bags' && (await look(game)).tickets === 4, `ten istý cieľ na mape pokračuje stanicou ${st.id}`);
}

// Domov a strata grafiky, keď sa už zaťahuje opona (scéna s 3D svetom): ide sa domov, žiadny iný odchod sa nezačne.
export async function lostGoingHome(game, { check }, what) {
  await game.run((R) => {
    const s = R.scene(), close = s.closeCurtain;
    s.closeCurtain = (...a) => { close.apply(s, a); s.world.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); };
  });
  await game.tap(70, 70);
  await waitScene(game, 'Map');
  await game.pause(1500);
  check(await game.run((R) => R.scene().sys.settings.key === 'Map' && document.getElementById('hall').style.display !== 'block'), `${what}: domov so stratou grafiky počas opony vedie domov`);
}
