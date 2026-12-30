// Rodičovský kútik: podržanie prsta na počítadle mincí a záloha s obnovou cez stránku pre rodiča.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drive, readSave, until, waitScene, timed } from './drive.mjs';
import { mapPin, coinText } from './play.mjs';
import { turnGlobe } from './globeHands.mjs';
import { save5 } from './saves.mjs';

const COINS = [1170, 70];
const RUNNING = 5, PAUSED = 6;   // stavy scény v Phaseri
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Výber cieľa (glóbus): či je otvorený kútik, či scéna beží a kam sa pozerá.
const state = (game) => game.run((R) => {
  const s = R.game.scene.getScene('Globe');
  return { page: !!document.getElementById('parent-page'), status: s.sys.settings.status,
    look: [Math.round(s.steer.view.lon * 10), Math.round(s.steer.view.lat * 10)] };
});
const stored = (game) => game.run(() => localStorage.getItem('lietadla.save'));
export const exists = (game, selector) => until(game, (R, sel) => !!document.querySelector(sel), selector, `prvok ${selector}`);
const message = (game, text) => until(game, (R, t) => {
  const el = document.querySelector('#backup-msg:not([data-videl])');
  if (!el || !el.textContent.includes(t)) return null;
  el.setAttribute('data-videl', '1');
  return el.textContent;
}, text, `hláška „${text}"`);

// Prst na počítadle mincí s drobným chvením. Krátke podržanie ide v presnom hernom čase: pod záťažou sa z 1 s
// stávalo až 2,6 s, blízko hranice 3 s.
export async function holdCoins(game, ms = 3500) {
  const [x, y] = COINS;
  const hold = async (wait) => {
    await game.down(x, y);
    for (let t = 0; t < ms; t += 250) {
      await wait(250);
      await game.move(x + (t % 500 ? 5 : -5), y);
    }
    await game.up();
  };
  if (ms < 3000) await timed(game, hold); else await hold((t) => game.pause(t));
}

export async function openPage(game) {
  await holdCoins(game);
  await exists(game, '#parent-page');
}

export async function closePage(game) {
  await game.tapElement('#parent-close');
  await until(game, () => !document.getElementById('parent-page'), null, 'stránka sa zavrela');
}

// Priečinok pre stiahnuté súbory, po scenári sa zmaže.
export async function withDir(game, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'lietadla-robot-zaloha-'));
  try {
    await game.downloadsTo(dir);
    await fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

// Je prvok celý v okne? Stránka je dlhšia než obrazovka, hlášky a potvrdenia sa majú posunúť samé.
const inView = (game, selector) => game.run((R, sel) => {
  const r = document.querySelector(sel).getBoundingClientRect();
  return r.top >= 0 && r.bottom <= window.innerHeight;
}, selector);

// Ťukne „Uložiť zálohu" a počká na naozaj stiahnutý súbor.
export async function download(game, dir) {
  await game.tapElement('#backup-save');
  for (let i = 0; i < 500; i++) {
    const name = readdirSync(dir).find((n) => /^lietadla-zaloha-\d{4}-\d{2}-\d{2}\.json$/.test(n));
    if (name) return { name, path: join(dir, name), file: JSON.parse(readFileSync(join(dir, name), 'utf8')) };
    await sleep(20);
  }
  throw new Error('záloha sa nestiahla');
}

// Pre offline scenár: z mapy sa kútik otvorí a záloha sa uloží.
export async function exportCheck(game, ctx) {
  await withDir(game, async (dir) => {
    await openPage(game);
    const { file } = await download(game, dir);
    ctx.check(file.app === 'lietadla' && JSON.stringify(file.save) === await stored(game), 'kútik a uloženie zálohy fungujú aj bez siete');
    await closePage(game);
  });
}

export async function kutik(game, ctx) {
  await waitScene(game, 'Map');
  await withDir(game, async () => {   // keby ťuk cez stránku trafil „Uložiť", súbor neskončí v Stiahnutých
    const closed = async (what) => {
      await game.pause(600);
      const s = await state(game);
      ctx.check(!s.page && s.status === RUNNING, `${what}: kútik sa neotvoril`);
    };
    await game.tap(...COINS);
    await closed('krátky ťuk na mince');
    await holdCoins(game, 1000);
    await closed('podržanie 1 s');
    await game.down(...COINS);
    await game.pause(1000);
    await game.move(870, 230);
    await game.pause(3000);
    await game.up();
    await closed('prst odišiel z počítadla');
    await game.down(1230, 400);
    await game.pause(4000);
    await game.up();
    await closed('podržanie inde');

    const pin = await mapPin(game, 'lon');
    const before = await stored(game);
    await holdCoins(game);
    await game.pause(800);
    let s = await state(game);
    ctx.check(s.page && s.status === PAUSED, 'podržanie 3 s s chvením otvorí kútik, hra stojí a pustenie prsta nič neťukne');
    await game.tap(pin.x, pin.y);
    await game.pause(800);
    s = await state(game);
    ctx.check(s.page && s.status === PAUSED && await stored(game) === before, 'ťuk cez stránku sa do hry nedostane');
    await closePage(game);
    await game.pause(300);
    ctx.check((await state(game)).status === RUNNING, 'po „Späť do hry" mapa beží');

    const pan = async (what, [x1, y1], [x2, y2]) => {
      const a = (await state(game)).look;
      await turnGlobe(game, x2 - x1, y2 - y1);
      const b = (await state(game)).look;
      ctx.check(String(a) !== String(b), `${what}: pohľad ${a} → ${b}`);
    };
    await pan('otáčanie glóbusu funguje', [900, 500], [600, 350]);
    await game.down(...COINS);
    await game.move(900, 260);
    await game.pause(3500);
    await game.up();
    await closed('posun začatý na minciach');

    await game.down(1120, 60);
    await game.move(1150, 80);   // posun vnútri počítadla: podržanie beží
    await game.pause(3500);
    await exists(game, '#parent-page');
    s = await state(game);
    await game.move(700, 400);
    await game.up();
    ctx.check(String((await state(game)).look) === String(s.look), 'po otvorení už prst glóbusom nehýbe');
    await closePage(game);
    await pan('po zavretí vstup nie je zaseknutý', [600, 350], [900, 500]);

    ctx.to = 'lon';
    await drive(game, ctx, { to: 'Airport' });
    await game.pause(500);
    await holdCoins(game);
    await game.pause(500);
    ctx.check(!(await game.run(() => document.getElementById('parent-page'))), 'mimo mapy sa kútik neotvorí');
  });
}

export const backupSave = save5({
  coins: 777, location: 'lon', fuel: 1200, bestStars: { 'bts-lon': 7 }, planes: { zelene: { capacity: 2, range: 3, engine: 1 } },
});

export async function zaloha(game, ctx) {
  await waitScene(game, 'Map');
  await withDir(game, async (dir) => {
    // Záloha nesie aj album.
    await game.run((R) => { Object.assign(R.mods.save.get(), { album: { visits: { lon: 2, par: 6 }, kept: { lon: 2 } }, pilot: { level: 5, step: 2 }, decor: { strom: 2 } }); R.mods.save.save(); });
    const mine = await stored(game);
    ctx.check(JSON.parse(mine).album.visits.par === 6 && JSON.parse(mine).pilot.level === 5 && JSON.parse(mine).decor.strom === 2, 'v zálohovanom save je album, úroveň pilota aj ozdoby');
    const checks = () => game.run(() => JSON.parse(localStorage.getItem('lietadla.stats')).checks);
    await game.run(() => localStorage.setItem('lietadla.stats', JSON.stringify({ version: 1, since: '2026-01-01', days: {}, total: { flights: 0, sec: 0 }, checks: 7 })));
    await openPage(game);
    const out = await download(game, dir);
    ctx.check(out.file.app === 'lietadla' && out.file.backupVersion === 1 && JSON.stringify(out.file.save) === mine,
      `záloha ${out.name} obsahuje dnešný save`);
    const info = await message(game, out.name);
    ctx.check(info.includes('by mal byť'), `hláška po uložení netvrdí naisto: „${info}"`);
    await closePage(game);

    await game.goto({}, save5({ coins: 5 }));   // „zmena": iný postup v hre
    await waitScene(game, 'Map');
    await game.run(() => localStorage.setItem('lietadla.stats', JSON.stringify({ ...JSON.parse(localStorage.getItem('lietadla.stats')), checks: 0 })));
    const changed = await stored(game);
    await openPage(game);
    const foreign = join(dir, 'cudzi.json');
    writeFileSync(foreign, '{"x":1}');
    for (const what of ['cudzí súbor', 'ten istý súbor druhýkrát']) {
      await game.chooseFile('#backup-load', foreign);
      const text = await message(game, 'Toto nie je záloha');
      ctx.check(text.includes('V hre sa nič nezmenilo') && await stored(game) === changed, `${what}: odmietnutý, postup ostal`);
      ctx.check(await inView(game, '#backup-msg'), `${what}: hláška je na obrazovke`);
    }

    const table = () => game.run(() => [...document.querySelectorAll('#backup tr')].map((r) => [...r.cells].map((c) => c.textContent).join('|')));
    const confirm = async (path = out.path) => {
      await game.chooseFile('#backup-load', path);
      await exists(game, '#backup-confirm');
      ctx.check(await inView(game, '#backup-confirm'), 'potvrdenie obnovy sa samo posunulo do okna');
      return table();
    };

    // Lietadlo, ktoré hra pozná, ale parent.json preň nemá meno (nové lietadlá), a id, ktoré hra nepozná vôbec.
    const extraPlane = join(dir, 'nove-lietadlo.json');
    writeFileSync(extraPlane, JSON.stringify({ ...out.file, save: { ...out.file.save, owned: ['zelene', 'zlte', 'ufo'] } }));
    await game.run((R) => { const list = R.mods.data.get('planes'); list.push({ ...list[0], id: 'zlte' }); });
    let rows = await confirm(extraPlane);
    ctx.check(rows.includes('Lietadlá|1: zelené|2: zelené, zlte'), `lietadlo bez mena sa ukáže ako id, neznáme hre vypadne: ${rows[2]}`);
    await game.tapElement('#backup-cancel');
    await exists(game, '#backup-load');
    await game.run((R) => { R.mods.data.get('planes').pop(); });

    rows = await confirm();
    ctx.check(rows.includes('Mince|5|777') && rows.includes('Miesto|Bratislava|Londýn') && rows.includes('Lietadlá|1: zelené|1: zelené'),
      `súhrn pred obnovou: ${rows.slice(1).join('  ')}`);
    ctx.check(await stored(game) === changed, 'pred potvrdením sa nič nezapísalo');
    await game.tapElement('#backup-cancel');
    await exists(game, '#backup-load');
    ctx.check(await stored(game) === changed, '„Zrušiť" nič nezmení');
    await confirm();   // ten istý súbor znova
    await game.tapElement('#backup-confirm');
    await exists(game, '#backup-reload');
    ctx.check(await stored(game) === mine, 'po obnove je v úložisku rovnaký save ako pred exportom');
    ctx.check(await checks() === 7, `po obnove je späť aj počítadlo kontrol kufrov (${await checks()})`);
    ctx.check(await game.run(() => { const b = [...document.querySelectorAll('#rest button')]; return b.length === 7 && b.every((x) => x.disabled); }), 'po obnove zálohy sa prestávka nedá meniť');
    // Kontrola zámku: hra má v pamäti starý postup, jej zápis nesmie obnovený prepísať.
    await game.run((R) => R.mods.save.save());
    const locked = await game.run(() => document.getElementById('parent-close').hidden);
    ctx.check(await stored(game) === mine && locked, 'do obnovenia stránky hra obnovený save neprepíše a „Späť" je skryté');
    await game.reloadBy(() => game.tapElement('#backup-reload'));
    await waitScene(game, 'Map');
    let s = await readSave(game);
    ctx.check(s.coins === 777 && s.location === 'lon' && await coinText(game) === 777 && await stored(game) === mine,
      `mapa po obnove: ${s.coins} mincí v "${s.location}"`);

    await openPage(game);
    await game.tapElement('#backup-undo');
    await exists(game, '#backup-confirm');
    rows = await table();
    ctx.check(rows.includes('Mince|777|5') && await stored(game) === mine, '„Vrátiť späť" najprv ukáže súhrn');
    await game.tapElement('#backup-confirm');
    await exists(game, '#backup-reload');
    await game.reloadBy(() => game.tapElement('#backup-reload'));
    await waitScene(game, 'Map');
    s = await readSave(game);
    ctx.check(await stored(game) === changed && s.coins === 5 && await coinText(game) === 5, `„Vrátiť späť" vrátilo hru: ${s.coins} mincí`);
  });
}
