// Fjord a Viktóriino jazero (W4): steny, vodopády a červená dedinka, hroch, nórske stanovištia, rozpočet vykreslenia.
// `fjordy3d` = krátke kontroly v celom behu; `fjordy` = aj skutočný prílet z Bratislavy (Nessie a hroch sa po ňom
// do pár sekúnd ukážu) a zábery, len --only=fjordy.
import { until as waitFor, waitScene } from './drive.mjs';
import { boardingState, mapPin } from './play.mjs';
import { atPort, icon, pendingStore } from './pending.mjs';
import { pull, startTakeoff, state as takeoffState } from './takeoff3dLook.mjs';
import { advance, hold, put, startLanding, state as landingState } from './landing3dLook.mjs';
import { boardingPhase, budget, clock, heard, lake, listen, move, pier, port, ready, scenery, setup, shot, summon } from './jazera.mjs';

const WINDOWS = [[1280, 800], [1024, 900], [1600, 720]];
export const fjordSave = lake('gei');
let extra = false;

// Hroch sa vynorí a v noci ho vidno (svietia mu oči), nič nepresiahne strop.
async function hippo(game, ctx) {
  await summon(game);
  await game.pause(3500);
  ctx.check((await scenery(game)).nessie, 'hroch sa vynorí');
  await budget(game, ctx, 'hroch vynorený');
  await shot(game, 'vik-hroch');
  await clock(game, 1);
  await game.pause(700);
  ctx.check((await scenery(game)).nessie, 'aj v noci hroch vykukuje');
  await shot(game, 'vik-hroch-noc');
  await clock(game, 0);
}

export async function fjordy3d(game, ctx) {
  setup('fjordy');
  await atPort(game);
  await game.pause(900);
  await pier(game, ctx, 'gei');
  await move(game, 'vik');
  await pier(game, ctx, 'vik');
  await hippo(game, ctx);
}

const creatureUp = (game) => game.run((R) => !!R.scene().world.creature?.visible);
const airport = (game) => game.run((R) => !!R.scene().world && !R.scene().world.beforeRender);

// Skutočný prílet z Bratislavy: kvíz s vlajkami nad letiskom → výplata → letisko. Po ňom musí zvieratko do 6 s vykuknúť.
// Správna vlajka a podobná, ktorú kvíz pri nej nesmie ponúknuť.
const FLAGS = { vik: ['flag_ug', 'flag_de'], van: ['flag_ca', 'flag_at'], baj: ['flag_ru', 'flag_sk'] };

export async function arrive(game, ctx, from, at, sky) {
  await game.goto({ stoj: '1' }, lake(from));
  await atPort(game);
  await game.run((R, o) => { const s = R.scene(); s.live = false; s.scene.start('Landing', o); }, { from, to: at, passengers: 8, smiles: 3, stars: 2, skyTo: sky });
  await waitFor(game, (R) => R.scene()?.sys.settings.key === 'Landing3d' && !!R.scene().robotState().shown && !!R.scene().robotState().ready, null, 'vlajky', 30000);
  const q = await game.run((R) => R.scene().robotState());
  await shot(game, `${at}-kviz`);
  const right = q.flags.find((f) => f.right);
  ctx.check(!FLAGS[at] || (right.key === FLAGS[at][0] && !q.flags.some((f) => f.key === FLAGS[at][1])), `kvíz ${at}: ${q.flags.map((f) => f.key).join(', ')}`);
  await game.tap(right.x, right.y);
  await waitFor(game, (R) => !!R.scene().robotState().done, null, 'správna vlajka', 15000);
  await game.pause(1500);   // po odpovedi sa dá pokračovať až o chvíľu
  await game.tap(q.winner.x, q.winner.y);
  await ready(game, 'Payout3d');
  await game.pause(1200);
  await budget(game, ctx, `prílet do ${at}: výplata`);
  await shot(game, `${at}-prilet-vyplata`);
  for (const p of (await game.run((R) => R.scene().robotState())).piles) await game.tap(p.x, p.y);
  await waitScene(game, 'Hangar');
  await game.pause(1500);
  await game.tap(70, 70);   // domček: z hangára na letisko
  await waitScene(game, 'Port');
  await atPort(game);
  ctx.check(await airport(game), `prílet do ${at}: sme na letisku`);
  const start = Date.now();
  await waitFor(game, (R) => !!R.scene().world.creature?.visible, null, 'zvieratko po prílete', 12000);
  const sec = (Date.now() - start) / 1000;
  ctx.check(sec <= 6, `po prílete z ${from} do ${at} vykuklo za ${sec.toFixed(1)} s`);
  await game.pause(2500);   // úplne hore
  ctx.check(await creatureUp(game), `${at}: zvieratko je hore`);
  await shot(game, `${at}-prilet-${sky ? 'noc' : 'den'}`);
}

async function windows(game, ctx) {
  for (const at of ['gei', 'vik']) {
    await port(game, ctx, at);
    if (at === 'vik') { await summon(game); await game.pause(3000); }
    for (const [w, h] of WINDOWS.slice(1)) {
      await game.viewport(w, h);
      await game.pause(700);
      await shot(game, `${at}-okno-${w}`);
    }
    await game.viewport(1280, 800);
    await game.pause(400);
  }
}

// Fjord z každej strany: stojisko ostáva spoza stien vidno (krajné polohy počíta water.test).
async function around(game, ctx) {
  await port(game, ctx, 'gei');
  for (let i = 1; i <= 4; i++) {
    await game.run((R) => R.scene().world.rig.turn());
    await game.pause(1500);
    const hidden = await game.run(async (R) => {
      const t = await import(new URL('./src/three/terrain.js', location.href).href);
      const w = R.scene().world, p = w.rig.cam.position, s = w.layout.stand;
      let n = 0;
      for (let k = 0.04; k < 1; k += 0.02) if (p.y + (3 - p.y) * k < t.heightAt(p.x + (s.x - p.x) * k, p.z + (s.noseZ - p.z) * k)) n++;
      return n;
    });
    ctx.check(!hidden, `gei, otočenie ${i}: stojisko vidno`);
    await shot(game, `gei-otocene-${i}`);
  }
}

async function boarding(game, ctx) {
  await game.run((R, r) => { Object.entries(r).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))); },
    pendingStore({ from: 'gei', to: 'ber', plane: 'hydro', capacity: 8 }));
  await game.goto({}, lake('gei'));
  await atPort(game);
  await listen(game);
  const b = await icon(game), r = await game.run((R) => { const c = R.game.canvas.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height }; });
  await game.tap((((b.x0 + b.x1) / 2 - r.x) * 1280) / r.w, (((b.y0 + b.y1) / 2 - r.y) * 800) / r.h);
  const st = await boardingPhase(game, 'stairs');
  await waitFor(game, (R) => R.played.includes('st_boarding_water_no'), null, 'nórska veta pri lávke', 15000);
  const said = await heard(game, ['st_boarding_water', 'st_boarding_water_no', 'st_boarding_water_en']);
  ctx.check(st.kind === 'gangway' && said.join() === 'st_boarding_water,st_boarding_water_no', `nástup vo fjorde: ${st.kind}, ${said.join(', ')}`);
  await budget(game, ctx, 'nástup vo fjorde');
  await shot(game, 'gei-nastup-1');
  await game.drag(st.stairs.x, st.stairs.y, st.target.x, st.target.y);
  const gate = (await boardingPhase(game, 'gate')).gate;
  await game.tap(gate.x, gate.y);
  await boardingPhase(game, 'walk');
  await game.pause(3500);
  ctx.check(!!(await boardingState(game)), 'cestujúci idú po móle');
  await shot(game, 'gei-nastup-2-chodza');
}

async function flight(game, ctx) {
  await port(game, ctx, 'gei');
  await game.run((R) => R.load());
  await startTakeoff(game, { from: 'gei', to: 'ber', plane: 'hydro' });
  await game.pause(500);
  await shot(game, 'gei-vzlet-1');
  await hold(game, true);
  await pull(game);
  for (let i = 0; i < 400 && !((await takeoffState(game))?.phase === 'run' && (await takeoffState(game)).x > -8); i++) await advance(game, 33);
  await budget(game, ctx, 'vzlet z fjordu');
  await shot(game, 'gei-vzlet-2');
  for (let i = 0; i < 100 && (await takeoffState(game))?.y < 4; i++) await advance(game, 33);
  await shot(game, 'gei-vzlet-3');
  await hold(game, false);
  await port(game, ctx, 'gei');
  await game.run((R) => R.load());
  await startLanding(game, { from: 'ber', to: 'gei', plane: 'hydro', extra: { skyTo: 0 } });
  await game.pause(500);
  await hold(game, true);
  await put(game, -250, 13);
  await advance(game, 60);
  await budget(game, ctx, 'pristátie vo fjorde');
  await shot(game, 'gei-pristatie-1');
  await put(game, -100, 5);
  await advance(game, 600);
  await shot(game, 'gei-pristatie-2');
  await hold(game, false);
  await landingState(game);
}

async function payout(game, ctx) {
  for (const [at, what, q] of [['gei', 'den', { stoj: '1' }], ['vik', 'noc', { cas: 'vecer', stoj: '1' }]]) {
    await game.goto(q, lake(at, { due: { from: 'ber', to: at, passengers: 8, smiles: 4, stars: 3 } }));
    await ready(game, 'Payout3d');
    await game.pause(1100);
    await budget(game, ctx, `výplata ${at} ${what}`);
    await shot(game, `${at}-vyplata-${what}`);
  }
}

async function hangar(game, ctx) {
  for (const at of ['gei', 'vik']) {
    await port(game, ctx, at);
    await game.run((R) => { R.scene().scene.start('Hangar'); });
    await waitScene(game, 'Hangar');
    await game.pause(900);
    await budget(game, ctx, `hangár ${at}`);
    await shot(game, `${at}-hangar`);
  }
}

async function album(game, ctx) {
  await game.goto({ stoj: '1' }, lake('gei', { album: { visits: { gei: 6, vik: 2 }, kept: {} } }));
  await atPort(game);
  await game.run((R) => { R.scene().scene.start('Album'); });
  await ready(game, 'Album');
  await game.pause(900);
  for (let page = 1; page < 3; page++) {
    const next = (await game.run((R) => R.scene().robotState())).arrows.find((a) => a.dir === 1);
    await game.tap(next.x, next.y);
    await game.pause(500);
  }
  await shot(game, 'album');
  await listen(game);
  const s = await game.run((R) => R.scene().robotState());
  ctx.check(s.page === 2 && s.cells.map((c) => c.city).join() === 'bled,ness,baj,gei,vik,van', `album strana 3: ${s.cells.map((c) => c.city).join(', ')}`);
  for (const c of s.cells.filter((x) => x.city === 'gei' || x.city === 'vik')) {
    await game.tap(c.x, c.y);
    await game.pause(900);
    await shot(game, `album-${c.city}-zblizka`);
    await game.tap(1150, 400);
    await game.pause(400);
  }
  const said = await heard(game, ['sou_gei', 'sou_vik']);
  ctx.check(said.join() === 'sou_gei,sou_vik', `vety suvenírov: ${said.join(', ')}`);
}

async function globe(game, ctx) {
  for (const [from, id, lon, lat, name] of [['ber', 'gei', 10, 55, 'sever'], ['nbo', 'vik', 35, 5, 'afrika']]) {
    await game.goto({}, lake(from));
    await waitScene(game, 'Map');
    await game.pause(1200);
    await game.run((R, view) => { const s = R.scene(); R.picked = []; s.pick = (i) => R.picked.push(s.cities[i].id); const c = s.steer; c.reset(); c.view = view; c.z = s.cfg.zoom.max; }, { lon, lat });
    await game.pause(900);
    await shot(game, `globus-${name}`);
    const pin = await mapPin(game, id);
    await game.tap(pin.x, pin.y);
    await game.pause(900);
    const got = await game.run((R) => R.picked.join());
    ctx.check(pin.level > 0 && got === id, `glóbus: ťuk na ${id} (úroveň ${pin.level}) vybral ${got || 'nič'}`);
  }
}

export async function fjordy(game, ctx) {
  extra = true;
  setup('fjordy', extra);
  await fjordy3d(game, ctx);
  await arrive(game, ctx, 'bts', 'ness', 2);   // Nessie v noci
  await arrive(game, ctx, 'sll', 'vik', 0);    // z Bratislavy sa na Viktóriino jazero priamo neletí
  for (const part of [windows, around, boarding, flight, payout, hangar, album, globe]) await part(game, ctx);
}
