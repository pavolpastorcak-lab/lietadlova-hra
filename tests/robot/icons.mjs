// Ikony a tlačidlá: prehľad ikon v skutočnej veľkosti (out/ikony.png), rozmery HUD nad 3D a kontrola, že zmena
// jednej farby v data/icons.json sa prejaví v Phaseri aj v HUD. Snímky zmenených scén len s ROBOT_SHOTS=1,
// vždy do nového priečinka out/ikony-<čas>/ (prepisovanie veľa obrázkov naraz vie zmraziť proces, pozri weather.mjs).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drive, waitScene, until } from './drive.mjs';
import { airportState, PLAYERS } from './play.mjs';
import { save5 } from './saves.mjs';
import { hangarStart, hangarSave } from './shop.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const NEW_BG = '#C8A0FF';

export const ikonySave = save5({ coins: 12345 });
// live.bg sa nastaví až za behu: server potom podstrčí data/icons.json s inou farbou podkladu.
export const ikonyServer = {
  rewrite: (name, body, live) => (name === '/data/icons.json' && live.bg
    ? Buffer.from(JSON.stringify({ ...JSON.parse(body), style: { ...JSON.parse(body).style, bg: live.bg } })) : body),
};

// HUD nad 3D: počítadlo a tlačidlo otočenia na obrazovke.
const hud = (game) => game.run(() => {
  const box = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, bg: getComputedStyle(el).backgroundColor };
  };
  const num = document.querySelector('#port .coins b').getBoundingClientRect();
  return { coins: box('#port .coins'), turn: box('#port button'), num: { l: num.left, r: num.right }, vw: innerWidth, vh: innerHeight };
});

const inside = (h) => h.coins.l >= 0 && h.coins.t >= 0 && h.coins.r <= h.vw && h.coins.b <= h.vh
  && h.num.l >= h.coins.l && h.num.r <= h.coins.r;
const apart = (a, b) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;

// Farba v strede všetkých nakreslených rámov (podklad tlačidiel a počítadla v Phaseri).
const cardColors = (game) => game.run((R) => Object.keys(R.game.textures.list).filter((k) => k.startsWith('ic_card_')).map((k) => {
  const img = R.game.textures.get(k).getSourceImage();
  const p = img.getContext('2d').getImageData(Math.floor(img.width / 2), Math.floor(img.height / 2), 1, 1).data;
  return `#${[p[0], p[1], p[2]].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}));

// Prehľad všetkých ikon v skutočnej veľkosti na svetlom, modrom, sivom a nočnom pozadí.
const overview = async (R) => {
  const { addIcon, addCard, textStyle } = await import(new URL('src/ui/icons.js', document.baseURI).href);
  const { tinyFlag } = await import(new URL('src/ui/flags.js', document.baseURI).href);
  const port = R.mods.data.get('port/game');
  const list = [['airport', 104], ['airport', port.mapButton.size], ['coin', 48], ['coin', 34],
    ['star', 52], ['starFlight', 84], ['smile', 42], ['smileSad', 64], ['ticket', 50], ['pin', 80], ['pinLocked', 80],
    ['drop', 34], ['tank', 56], ['seat', 46], ['engine', 56], ['chevron', 28], ['globe', 120], ['turn', 70], ['fly', 132]];
  const game = R.game;
  game.scene.getScenes(true).forEach((s) => game.scene.stop(s.sys.settings.key));
  game.scene.add('IconOverview', {
    create() {
      [0xcfe6f7, 0x6ec6ff, 0x8a97a5, 0x14213d].forEach((bg, row) => {
        const y = 100 + row * 175;
        this.add.rectangle(640, y - 12, 1280, 175, bg);
        let x = 10;
        list.slice(0, 11).forEach(([name, w]) => {
          const img = addIcon(this, name, 0, 0, { w });
          const half = w / 2;
          img.setPosition(x + half, y + (name.startsWith('pin') ? 45 : 0));
          x += w + 24;
        });
      });
      let x = 20;
      this.add.rectangle(640, 745, 1280, 110, 0x8d6e63);
      list.slice(11).forEach(([name, w]) => { addIcon(this, name, 0, 0, { w }).setPosition(x + w / 2, 745); x += w + 26; });
      addCard(this, x + 100, 745, 200, 70);
      addIcon(this, 'coin', x + 34, 745, { w: 48 });
      this.add.text(x + 180, 745, '12345', textStyle(38)).setOrigin(1, 0.5);
      tinyFlag(this, 'flag_gb'); x += 215;
      this.add.image(x + 30, 745, tinyFlag(this, 'flag_gb')).setDisplaySize(33, 33 * 0.72);
    },
  }, true);
};

export async function ikony(game, ctx) {
  const dir = `ikony-${Date.now()}`;
  const shot = async (name) => {
    if (!process.env.ROBOT_SHOTS) return;
    mkdirSync(join(OUT, dir), { recursive: true });
    writeFileSync(join(OUT, dir, `${name}.png`), await game.screenshot());
    ctx.log(`  snímka: tests/robot/out/${dir}/${name}.png`);
  };

  // 3D letisko: počítadlo a tlačidlo na 1280×800 aj na širokom a vysokom displeji.
  await waitScene(game, 'Port');
  await game.pause(2500);
  for (const [w, h, name] of [[1280, 800, 'ikony-letisko'], [1920, 800, 'ikony-letisko-siroke'], [1280, 960, 'ikony-letisko-vysoke']]) {
    await game.viewport(w, h);
    await game.pause(300);
    const at = await hud(game);
    ctx.check(inside(at) && apart(at.coins, at.turn) && Math.min(at.turn.w, at.turn.h) >= 96,
      `HUD ${w}×${h}: počítadlo celé aj s 5 ciframi, neprekrýva tlačidlo (${Math.round(at.turn.w)} px)`);
    await shot(name);
  }
  await game.viewport();

  await waitScene(game, 'Map');
  await game.pause(1200);
  await shot('ikony-mapa');

  // Jeden let do Londýna, snímka pri každej zmenenej scéne.
  ctx.to = 'lon';
  const done = new Set();
  const once = async (name, ready) => { if (!done.has(name) && ready) { done.add(name); await shot(name); } };
  let steps = 0;
  await drive(game, ctx, { to: 'Payout', hook: async (scene) => {
    if (scene === 'Airport') {
      const st = await airportState(game);
      if (st.id === 'checkin' && !done.has('ikony-checkin')) {
        await PLAYERS.Airport(game);
        await game.pause(500);
        await once('ikony-checkin', true);
      }
      if (st.id === 'security') await once('ikony-kontrola', true);   // cestujúci už majú letenky aj smajlíkov
    }
    if (scene === 'Flight' || scene === 'Flight3d') await once('ikony-let', ++steps > 60);
    return false;
  } });
  await game.pause(1500);
  await shot('ikony-vyplata');
  ctx.check(['ikony-checkin', 'ikony-kontrola', 'ikony-let'].every((n) => done.has(n)), 'prešiel letiskom a letom');

  // Hangár: na časť vecí mince sú (plná farba) a na časť nie (vyblednuté); potom aj na lietadlo.
  for (const [coins, name] of [[250, 'ikony-hangar'], [1600, 'ikony-hangar-bohaty']]) {
    await game.goto(hangarStart, { ...hangarSave, coins });
    await drive(game, ctx, { to: 'Hangar', next: { Apron: ['Hangar'] } });
    await game.pause(1200);
    await shot(name);
  }

  await game.run(overview);
  await game.pause(500);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'ikony.png'), await game.screenshot());
  ctx.log('  prehľad ikon: tests/robot/out/ikony.png');

  // Zmena jednej farby v dátach: nový podklad všade.
  if (!ctx.server) { ctx.log('  zmena farby sa pri --url neskúša'); return; }
  ctx.server.live.bg = NEW_BG;
  await game.goto({});
  await waitScene(game, 'Port');
  await game.pause(1500);
  const rgb = 'rgb(200, 160, 255)';
  const after = await hud(game);
  ctx.check(after.coins.bg === rgb && after.turn.bg === rgb, `zmena farby v dátach: počítadlo a tlačidlo nad 3D (${after.coins.bg})`);
  await waitScene(game, 'Map');
  await game.pause(800);
  const globeHud = await game.run(() => ['#globe .coins', '#globe .tank']
    .map((sel) => getComputedStyle(document.querySelector(sel)).backgroundColor));
  // Tlačidlo letiska má podklad nakreslený v plátne ikony.
  const button = await game.run(() => {
    const c = document.querySelector('#globe .airport canvas');
    const p = c.getContext('2d').getImageData(Math.floor(c.width / 2), Math.floor(c.height * 0.24), 1, 1).data;
    return `rgb(${p[0]}, ${p[1]}, ${p[2]})`;
  });
  ctx.check([...globeHud, button].every((c) => c === rgb), `zmena farby v dátach: počítadlo, nádrž a tlačidlo na glóbuse (${[...globeHud, button].join(' | ')})`);
  await shot('ikony-farba');
  // Karty a panely 3D hangára sú HTML, rámy v Phaseri ukáže plochá mapa (nádrž a mince).
  await game.run((R) => { R.scene().scene.start('Hangar'); });
  await waitScene(game, 'Hangar');
  const hangarHud = await game.run(() => ['#hangar .card', '#hangar .panel', '#hangar .coins']
    .map((sel) => getComputedStyle(document.querySelector(sel)).backgroundColor));
  ctx.check(hangarHud.every((c) => c === rgb), `zmena farby v dátach: karty, panely a mince v 3D hangári (${hangarHud.join(' | ')})`);
  await game.run((R) => { R.scene().scene.start('Map'); });
  const colors = await until(game, (R) => Object.keys(R.game.textures.list).some((k) => k.startsWith('ic_card_')), null, 'rámy v Phaseri')
    && await cardColors(game);
  ctx.check(colors.length > 0 && colors.every((c) => c === NEW_BG), `zmena farby v dátach: rámy v Phaseri (${colors.join(', ')})`);
}
