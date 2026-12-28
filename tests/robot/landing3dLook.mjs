// Vzhľad a rozpočet 3D pristátia (L3). Hodiny hry sa posúvajú po krokoch, aby bol každý záber presný.
// Scenár pristatie3d-vzhlad v celom behu nejde (len --only=): bez ROBOT_SHOTS len meria, s ROBOT_SHOTS=1 ukladá
// out/pristatie3d-*.png. LANDING_LOOK=a,b = len tieto časti; LANDING_LOOK=fps s --speed=1 meria snímky za sekundu.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { until as waitFor, waitScene } from './drive.mjs';
import { cost } from './hall.mjs';
import { LIMIT } from './places.mjs';
import { atPort, goHome } from './pending.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const SHOTS = !!process.env.ROBOT_SHOTS;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const state = (game) => game.run((R) => { const s = R.scene(); return s && s.sys.settings.key === 'Touchdown3d' ? s.robotState() : null; });

/** Počká, kým 3D pristátie prijíma dotyky a oblak je preč. */
export async function inLanding(game) {
  for (let i = 0; i < 1200; i++) {
    const s = await state(game);
    if (s?.live && !s.cloud) return s;
    await sleep(30);
  }
  throw new Error(`3D pristátie nenabehlo (scéna ${(await game.snap()).scene})`);
}

/** Spustí pristátie z bežiacej scény cez Touchdown, ako po starom lete. plane len v pamäti. */
export async function startLanding(game, { from = 'bts', to = 'zur', plane = 'zelene', smiles = 2, stars = 3, extra = {} } = {}) {
  await game.run((R, o) => {
    const s = R.mods.save.get();
    s.activePlane = o.plane;
    if (!s.owned.includes(o.plane)) s.owned.push(o.plane);
    s.location = o.from;
    const now = R.scene();
    now.live = false;
    now.scene.start('Touchdown', { from: o.from, to: o.to, passengers: 4, smiles: o.smiles, stars: o.stars, ...o.extra });
  }, { from, to, plane, smiles, stars, extra });
  return inLanding(game);
}

export const hold = (game, on) => game.run((R, x) => !!window.__clock && (window.__clock.hold(x), true), on);
export const advance = (game, ms) => game.run((R, x) => window.__clock.advance(x), ms);
/** Lietadlo na priblížení presunie na x s odchýlkou d (vietor od osi na tej istej strane). */
export const put = (game, x, d, more = {}) => game.run((R, o) => {
  const { run, cfg } = R.scene();
  Object.assign(run, { t: (o.x - cfg.approach.x0) / cfg.approach.v, d: o.d, vd: 0, side: o.d < 0 ? -1 : 1 }, o.more);
}, { x, d, more });

/** Posúva hru po 1/30 s, kým cond(stav) neplatí. */
export async function until(game, cond, what, max = 900) {
  for (let i = 0; i < max; i++) {
    const s = await state(game);
    if (cond(s)) return s;
    await advance(game, 33);
    await sleep(8);
  }
  throw new Error(`nedočkal som sa: ${what}`);
}

let cleared = !!process.env.LANDING_LOOK;   // pri časti ostanú ostatné snímky
async function shot(game, name) {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  if (!cleared) readdirSync(OUT).filter((f) => f.startsWith('pristatie3d-') && f.endsWith('.png')).forEach((f) => rmSync(join(OUT, f)));
  cleared = true;
  await sleep(180);   // prehliadač nakreslí poslednú snímku a CSS
  writeFileSync(join(OUT, `pristatie3d-${name}.png`), await game.screenshot());
}

export async function pristatie3dVzhlad(game, ctx) {
  const { check } = ctx, worst = { calls: 0, triangles: 0 };
  const only = (process.env.LANDING_LOOK || '').split(',').filter(Boolean), wants = (part) => (only.length ? only.includes(part) : part !== 'fps');
  const gpu = () => game.run((R) => { const i = R.scene().world.renderer.info; return `${i.memory.geometries}/${i.memory.textures}/${i.programs.length}`; });
  await waitScene(game, 'Port');
  await game.run((R) => R.load());

  const measure = async (what) => {
    const c = await cost(game);
    if (c.calls > worst.calls) Object.assign(worst, { calls: c.calls, what });
    worst.triangles = Math.max(worst.triangles, c.triangles);
    check(c.calls <= LIMIT.calls && c.triangles <= LIMIT.tris, `${what}: ${c.calls} vykreslení, ${c.triangles} trojuholníkov (strop ${LIMIT.calls} a ${LIMIT.tris})`);
  };
  const ALL = ['daleko', 'stred', 'prah', 'dosadnutie', 'brzdenie', 'cisla', 'stojisko'];

  /** Jedno pristátie: vybrané fázy odfotí, všetky zmeria. pad = 0..2 určí správne stojisko. */
  const run = async (name, o, { window = null, phases = ALL, nums, pad } = {}) => {
    if (window) await game.viewport(...window);
    await game.run((R, x) => { R.fix = x; }, { nums, pad });
    await startLanding(game, o);
    await game.pause(700);   // opona sa ešte otvára
    await hold(game, true);
    const cut = (await state(game)).trimmed;
    ctx.log(`  ${name}: najviac ${cut.first} vykreslení pred skrytím, ${cut.most} po ňom (${cut.hidden.join(', ') || 'nič sa neskrylo'})`);
    if (nums) await game.run((R) => { const s = R.scene(); Object.assign(s.stands, { nums: R.fix.nums, target: R.fix.pad ?? 1 }); s.stage.renumber(R.fix.nums); });
    const snap = async (phase) => { await measure(`${name} ${phase}`); if (phases.includes(phase)) await shot(game, `${name}-${ALL.indexOf(phase) + 1}-${phase}`); };
    await put(game, -250, 13);
    await advance(game, 60);
    await snap('daleko');
    const built = await gpu();
    // Ďalej beží skutočný čas (klapky a kolesá sa vysunú samy), posúva sa len odchýlka od osi.
    const side = (d) => game.run((R, v) => { Object.assign(R.scene().run, { d: v, vd: 0, side: 1 }); }, d);
    await until(game, (s) => s.ask === 'flaps', 'tlačidlo klapiek');
    await until(game, (s) => s.x > -162, 'stred');
    await side(5);
    await advance(game, 60);
    await snap('stred');
    await until(game, (s) => s.x > -107, 'prah');
    await side(1.8);
    await advance(game, 420);
    await snap('prah');
    await side(1);
    await until(game, (s) => s.phase === 'roll', 'dosadnutie');
    await advance(game, 200);
    await snap('dosadnutie');
    check(await gpu() === built, `${name}: počas priblíženia na grafike nič nevzniklo (${built} → ${await gpu()})`);
    await advance(game, 1400);
    const { lever } = await state(game);
    await game.drag(lever.x, lever.y, lever.x, lever.bottom + 40);
    await advance(game, 500);
    await snap('brzdenie');
    await until(game, (s) => s.state === 'stand', 'zastavenie');
    await advance(game, 1700);
    await sleep(700);   // páka zmizne prechodom CSS
    await snap('cisla');
    const s = await state(game);
    if (pad !== undefined) { await game.run((R, i) => { R.scene().stands.target = i; }, pad); s.target = pad; }
    await hold(game, false);
    await game.tap(s.pads[s.target][0], s.pads[s.target][1]);
    await hold(game, true);
    await until(game, (q) => q.state === 'done', 'stojisko');
    await advance(game, 120);
    await snap('stojisko');
    await hold(game, false);
    await game.pause(1500);
    if (window) await game.viewport(1280, 800);
  };

  if (wants('lietadla')) {
    await run('male-den', { plane: 'zelene', to: 'zur' }, { nums: [1, 2, 3], pad: 0 });
    await run('stredne-den', { plane: 'modre', to: 'rim' }, { nums: [4, 5, 6], pad: 1 });
    await run('velke-den', { plane: 'cervene', to: 'bts', from: 'rim' }, { nums: [7, 8, 9], pad: 2 });
  }
  if (wants('noc')) {
    await run('male-noc-dazd', { plane: 'zelene', from: 'dxb', to: 'sto' }, { phases: ['daleko', 'stred', 'prah', 'brzdenie', 'cisla', 'stojisko'] });
    await run('male-noc-dublin', { plane: 'zelene', from: 'dxb', to: 'dub' }, { phases: ['daleko', 'stred', 'prah'] });
    await run('stredne-sumrak', { plane: 'modre', from: 'bts', to: 'ath' }, { phases: ['daleko', 'stred', 'cisla'] });
    await run('velke-noc', { plane: 'cervene', from: 'bts', to: 'dxb' }, { phases: ['daleko', 'prah', 'dosadnutie', 'cisla'] });
  }
  if (wants('pocasie')) {
    await run('dazd-londyn', { plane: 'modre', to: 'lon' }, { phases: ['daleko', 'stred', 'cisla'] });
    await run('vietor-madrid', { plane: 'cervene', to: 'mad', from: 'rim' }, { phases: ['daleko', 'stred', 'prah'] });
  }
  if (wants('mesta')) {
    for (const [to, what] of [['zur', 'hory'], ['dxb', 'mrakodrapy'], ['sll', 'more-tropy'], ['mct', 'mct'], ['uln', 'jurty'], ['ast', 'step']]) await run(`mesto-${what}`, { plane: 'modre', from: 'rim', to }, { phases: ['daleko', 'prah'] });
  }
  if (wants('okna')) {
    for (const w of [[1280, 752], [1600, 720], [1024, 900]]) await run(`okno-${w.join('x')}`, { plane: 'cervene', from: 'rim', to: 'bts' }, { window: w, phases: ['daleko', 'prah', 'cisla', 'stojisko'] });
  }
  if (wants('ovladanie')) {
    await startLanding(game, { plane: 'modre', to: 'rim' });
    await hold(game, true);
    const B = (await state(game)).buttons;
    await put(game, -240, 12);
    await advance(game, 60);
    await shot(game, 'knipel-stred');
    for (const [side, d] of [['left', 12], ['right', -12]]) {
      await put(game, -235, d);
      await game.down(B[side].x, B[side].y);
      await advance(game, 450);
      await shot(game, `knipel-${side === 'left' ? 'vlavo' : 'vpravo'}`);
      await game.up();
      await advance(game, 500);
    }
    await put(game, -240, 13, { idle: 2.9 });
    await advance(game, 400);
    check((await state(game)).hint === -1, 'mimo zeleného pásu bez dotyku pulzuje šípka k osi');
    await sleep(350);
    await shot(game, 'napoveda-pulzuje-lava-sipka');
    await put(game, -213, 2);
    await shot(game, 'klapky-1-zasunute');
    await until(game, (s) => s.ask === 'flaps', 'klapky');
    await shot(game, 'klapky-2-tlacidlo');
    await game.down(B.part.x, B.part.y);
    await game.up();
    await advance(game, 1100);
    await put(game, -190, 2);
    await advance(game, 60);
    await shot(game, 'klapky-3-vysunute');
    await until(game, (s) => s.ask === 'gear', 'kolesá');
    await shot(game, 'kolesa-1-tlacidlo');
    await game.down(B.part.x, B.part.y);
    await game.up();
    await advance(game, 1100);
    await shot(game, 'kolesa-2-vysunute');
    await hold(game, false);
    await goHome(game);
  }
  // Knipel alebo barany podľa lietadla: vľavo, v strede, vpravo.
  if (wants('barany')) {
    const day = { from: 'bts', to: 'rim' }, night = { from: 'dxb', to: 'sto' }, wide = [1600, 720], tall = [1024, 900];
    for (const [name, o, win] of [
      ['lastovicka-den', { plane: 'modre', ...day }], ['albatros-den', { plane: 'cervene', ...day }], ['vrabcek-den', { plane: 'zelene', ...day }],
      ['lastovicka-noc-dazd', { plane: 'modre', ...night }], ['albatros-noc-dazd', { plane: 'cervene', ...night }],
      ['lastovicka-okno-1024x900', { plane: 'modre', ...day }, tall], ['albatros-okno-1024x900', { plane: 'cervene', ...day }, tall],
      ['lastovicka-okno-1600x720', { plane: 'modre', ...day }, wide], ['albatros-okno-1600x720', { plane: 'cervene', ...day }, wide],
    ]) {
      if (win) await game.viewport(...win);
      await startLanding(game, o);
      await game.pause(700);
      await hold(game, true);
      const B = (await state(game)).buttons;
      for (const [part, side, d] of [['1-vlavo', 'left', 7], ['2-stred', null, 1], ['3-vpravo', 'right', -7]]) {
        if (part !== '2-stred' && o.plane === 'zelene') continue;
        await put(game, -170, d);
        if (side) await game.down(B[side].x, B[side].y);
        await advance(game, 450);
        const { control } = await state(game);
        check(Math.abs(control.lean - ({ left: -1, right: 1 }[side] || 0)) < 0.03, `${name}: ${control.kind} natočené ${control.lean.toFixed(2)}`);
        await measure(`${name} ${part}`);
        await shot(game, `ovladanie-${name}-${part}`);
        await game.up();
        await advance(game, 600);
      }
      await hold(game, false);
      await goHome(game);
      if (win) await game.viewport(1280, 800);
    }
  }
  if (wants('oblet')) {
    for (const [name, o] of [['velke', { plane: 'cervene', from: 'rim', to: 'bts' }], ['male-noc', { plane: 'zelene', from: 'dxb', to: 'sto' }]]) {
      await startLanding(game, o);
      await hold(game, true);
      await put(game, -96, 14);
      await until(game, (s) => s.phase === 'around', 'oblet');
      await measure(`oblet ${name} začiatok`);
      await advance(game, 500);
      await shot(game, `oblet-${name}-1-stupa`);
      await advance(game, 900);
      await measure(`oblet ${name} stred`);
      await shot(game, `oblet-${name}-2-stred`);
      await until(game, (s) => s.cloud, 'oblak');
      await advance(game, 200);
      await shot(game, `oblet-${name}-3-oblak`);
      for (let i = 0; i < 200 && (await state(game)).attempt !== 1; i++) { await advance(game, 33); await sleep(20); }
      await hold(game, false);
      await inLanding(game);
      const s = await state(game);
      check(s.attempt === 1 && s.phase === 'approach' && Math.abs(s.d) < 12, `druhý pokus zo začiatku, odchýlka ${s.d.toFixed(1)}`);
      await shot(game, `oblet-${name}-4-druhy-pokus`);
      await goHome(game);
    }
  }
  if (wants('odmena')) {
    await startLanding(game, { plane: 'modre', to: 'rim' });
    await hold(game, true);
    await put(game, -93, 0.5);
    await until(game, (s) => s.phase === 'roll', 'dosadnutie');
    await advance(game, 900);
    await measure('odmena s konfetami');
    await shot(game, 'odmena-konfety-smajliky');
    await hold(game, false);
    await goHome(game);
  }
  if (wants('sneh')) {
    await game.goto({ let3d: '1', season: 'xmas' });
    await atPort(game);
    await game.run((R) => R.load());
    await run('sneh-velke', { plane: 'cervene', from: 'rim', to: 'bts' }, { phases: ['daleko', 'prah', 'cisla'] });
    await run('sneh-male-noc', { plane: 'zelene', from: 'dxb', to: 'zur' }, { phases: ['stred', 'stojisko'] });
  }
  if (only.includes('fps')) await frameRate(game, ctx);
  if (worst.calls) ctx.log(`  najhoršie: ${worst.calls} vykreslení (${worst.what}), ${worst.triangles} trojuholníkov`);
}

// Snímky za sekundu na priblížení a brzdení s Albatrosom v snehu (skutočné hodiny, preto --speed=1).
async function frameRate(game, ctx) {
  await game.goto({ let3d: '1', season: 'xmas' });
  await atPort(game);
  await game.run((R) => R.load());
  for (let round = 1; round <= 2; round++) {
    await startLanding(game, { plane: 'cervene', from: 'rim', to: 'bts' });
    await game.run((R) => {
      const log = (R.frames = []), tick = (t) => { if (R.scene().sys.settings.key !== 'Touchdown3d') return; log.push(t); requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      R.scene().run.d = 1; R.scene().run.wave = 0;
    });
    await waitFor(game, (R) => R.scene().robotState().phase === 'around' || R.scene().robotState().t > 9, null, 'priblíženie', 30000);
    const r = await game.run((R) => { const g = R.frames.slice(1).map((v, i) => v - R.frames[i]); return { n: g.length, fps: g.length * 1000 / g.reduce((a, b) => a + b, 0), worst: Math.max(...g) }; });
    ctx.check(r.fps >= 55, `${round}. priblíženie: ${r.fps.toFixed(1)} snímok/s z ${r.n}, najdlhšia ${r.worst.toFixed(1)} ms`);
    await goHome(game);
  }
}
