// Hlasitosti v rodičovskom kútiku: zvuk na mape pred prvým letom, posuvníky potiahnuté dotykom,
// uloženie, obnovenie stránky, záloha a obnova.
import { until, waitScene } from './drive.mjs';
import { closePage, download, exists, openPage, withDir } from './parent.mjs';

const KEY = 'lietadla.settings';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const raw = (game) => game.run((R, key) => localStorage.getItem(key), KEY);
const levels = (game) => game.run(async (R) => { await R.load(); return R.mods.audio.masterVolumes(); });
const heard = (game, key) => until(game, (R, k) => R.played.includes(k), key, `zvuk ${key}`);
const sliders = (game) => game.run(() => ['voice', 'sfx'].map((k) => {
  const el = document.querySelector(`#volume-${k}`);
  return [el.value, el.parentElement.querySelector('output').textContent, el.disabled];
}));

export async function hlasitost(game, ctx) {
  await waitScene(game, 'Map');
  await game.run((R) => R.listen());
  const tank = await game.run((R) => { const c = R.mods.data.get('economy').fuel.tank; return { x: c.x, y: c.y }; });
  await game.tap(tank.x, tank.y);
  await heard(game, 'st_fuel_full');
  ctx.check(true, 'na mape pred prvým letom zaznie „Nádrž je plná"');
  ctx.check(await raw(game) === null && same(await levels(game), { voice: 1, sfx: 1 }), 'bez nastavení je všetko na 100 %');

  await withDir(game, async (dir) => {
    await openPage(game);
    ctx.check(same(await sliders(game), [['100', '100 %', false], ['100', '100 %', false]]), 'posuvníky ukazujú 100 %');
    await game.run((R) => {
      R.played.length = 0;
      window.__zmeny = 0;
      document.querySelector('#volume').addEventListener('change', () => { window.__zmeny++; });
    });
    await game.dragSlider('#volume-voice', 0.4);
    await heard(game, 'st_gate');
    await game.dragSlider('#volume-sfx', -0.1);
    await heard(game, 'sfx_coins');
    const saved = JSON.parse(await raw(game));
    const { voice, sfx } = saved.volume;
    ctx.check(saved.version === 1 && voice >= 0.35 && voice <= 0.45 && sfx === 0, `ťah prstom sa uložil: hlasy ${voice}, zvuky ${sfx}`);
    ctx.check(same(await levels(game), saved.volume), 'zvuk hrá s uloženou hlasitosťou');
    const shown = await sliders(game);
    ctx.check(shown[0][1] === `${Math.round(voice * 100)} %` && shown[1][1] === '0 %', `percentá vedľa posuvníkov: ${shown[0][1]}, ${shown[1][1]}`);
    const heardNow = await game.run((R) => ({ played: R.played, changes: window.__zmeny }));
    ctx.check(heardNow.changes === 2 && same(heardNow.played, ['st_gate', 'sfx_coins']), `po pustení ukážka: ${heardNow.played.join(', ')}`);

    const out = await download(game, dir);
    const exported = await raw(game);
    ctx.check(out.file.extra[KEY] === exported, 'nastavenia sú v zálohe');

    await game.dragSlider('#volume-voice', 1.1);
    await closePage(game);
    await until(game, (R) => R.mods.audio.activeSources() === 0, null, 'ukážka po zatvorení stíchla', 300);
    ctx.check((await levels(game)).voice === 1, 'po zatvorení ostáva nová hlasitosť');

    await game.goto();
    await waitScene(game, 'Map');
    ctx.check(same(await levels(game), { voice: 1, sfx: 0 }), 'po obnovení stránky platí nastavenie už na mape, pred otvorením kútika');
    await openPage(game);
    ctx.check(same((await sliders(game)).map((s) => s[0]), ['100', '0']), 'posuvníky ukazujú uložené hodnoty');

    await game.chooseFile('#backup-load', out.path);
    await exists(game, '#backup-confirm');
    await game.tapElement('#backup-confirm');
    await exists(game, '#backup-reload');
    ctx.check((await sliders(game)).every((s) => s[2]), 'po obnove zálohy sa posuvníky nedajú hýbať');
    await game.reloadBy(() => game.tapElement('#backup-reload'));
    await waitScene(game, 'Map');
    ctx.check(same(await levels(game), saved.volume) && await raw(game) === exported, 'obnova zálohy vrátila aj hlasitosti');
  });
}
