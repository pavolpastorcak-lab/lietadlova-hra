// Vlajky: každá z dát má textúru bez priehľadných miest, mapa ich ukazuje a prehľad sa uloží
// do out/vlajky.png (veľké ako v kvíze, na mape s tyčkou, 34 px ako v hangári, svetlé aj tmavé pozadie).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { waitScene } from './drive.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');

// V stránke: po stĺpcoch (vlna posúva stĺpce hore-dole) musí byť vlajka súvisle nepriehľadná a biela naozaj biela.
const pixels = async (R) => {
  await R.load();
  const paint = await import(new URL('src/ui/flagPaint.js', document.baseURI).href);
  const flags = await import(new URL('src/ui/flags.js', document.baseURI).href);
  const bad = [];
  const defs = R.mods.data.get('flags').flags;
  for (const [key, def] of Object.entries(defs)) {
    for (const name of [flags.bigFlag(R.scene(), key), flags.smallFlag(R.scene(), key)]) {
      if (!R.game.textures.exists(name)) { bad.push(`${name}: chýba textúra`); continue; }
      const img = R.game.textures.get(name).getSourceImage();
      const box = paint.bodyBox(def, img.width);
      const px = img.getContext('2d').getImageData(0, 0, img.width, img.height).data;
      let holes = 0, short = 0, white = 0;
      for (let x = box.x + 1; x < box.x + box.w - 1; x++) {
        const solid = [];
        for (let y = 0; y < img.height; y++) {
          const i = (y * img.width + x) * 4;
          if (px[i + 3] === 255) { solid.push(y); white = Math.max(white, Math.min(px[i], px[i + 1], px[i + 2])); }
        }
        if (!solid.length || solid[solid.length - 1] - solid[0] + 1 !== solid.length) holes++;
        if (solid.length < box.h - 3) short++;
      }
      if (holes || short) bad.push(`${name}: priehľadné miesta (${holes} stĺpcov s dierou, ${short} krátkych)`);
      if (JSON.stringify(def.layers).includes('#FFFFFF') && white < 250) bad.push(`${name}: biela nie je biela (${white})`);
    }
  }
  return { total: Object.keys(defs).length, bad, missing: R.mods.data.get('destinations').filter((d) => !defs[d.flag]).map((d) => d.id) };
};

const mapFlags = (R, view) => {
  const scene = R.scene();
  const dests = R.mods.data.get('destinations').filter((d) => d.maps[view]);
  const shown = new Set(scene.children.list.flatMap((o) => (o.list || []).map((c) => c.texture && c.texture.key)));
  return { total: dests.length, missing: dests.filter((d) => !shown.has(`${d.flag}_s`)).map((d) => d.id) };
};

// Prehľad kreslí Phaser (rovnaké zmenšovanie ako v hre), 3 stĺpce po 426 px.
const overview = async (R, height) => {
  const { addSprite } = await import(new URL('src/systems/sprites.js', document.baseURI).href);
  const { flagPole, bigFlag, smallFlag } = await import(new URL('src/ui/flags.js', document.baseURI).href);
  const keys = Object.keys(R.mods.data.get('flags').flags);
  const game = R.game;
  game.scene.getScenes(true).forEach((s) => game.scene.stop(s.sys.settings.key));
  game.scale.setGameSize(1280, height);
  game.scene.add('FlagOverview', {
    create() {
      this.cameras.main.setBackgroundColor('#cfe6f7');
      keys.forEach((key, i) => {
        const x = (i % 3) * 426, y = Math.floor(i / 3) * 170;
        this.add.rectangle(x + 328, y + 85, 96, 162, 0x1d2b4a);
        this.add.text(x + 8, y + 4, key.slice(5).toUpperCase(), { fontFamily: 'Arial', fontSize: '22px', fontStyle: 'bold', color: '#1d2b4a' });
        addSprite(this, bigFlag(this, key), x + 115, y + 90, { w: 220 });
        flagPole(this, key, x + 254, y + 52, 96);
        const small = smallFlag(this, key);
        [[254, 52, 96], [254, 130, 34], [328, 52, 96], [328, 130, 34]].forEach(([dx, dy, w]) => addSprite(this, small, x + dx, y + dy, { w }));
      });
    },
  }, true);
};

export async function vlajky(game, ctx) {
  await waitScene(game, 'Map');
  const tex = await game.run(pixels);
  ctx.check(!tex.missing.length && tex.total >= 30, `${tex.total} vlajok, každá destinácia má svoju (${tex.missing.join(', ') || 'nič nechýba'})`);
  ctx.check(!tex.bad.length, `textúry bez priehľadných miest, biela je biela${tex.bad.length ? `: ${tex.bad.slice(0, 6).join('; ')}` : ''}`);
  const map = await game.run(mapFlags, 'europa');
  ctx.check(map.total > 0 && !map.missing.length, `mapa Európy: vlajka pri každom z ${map.total} špendlíkov ${map.missing.join(', ')}`);

  const height = Math.ceil(tex.total / 3) * 170;
  await game.run(overview, height);
  const shot = await game.fullShot(height);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'vlajky.png'), shot);
  ctx.log('  prehľad vlajok: tests/robot/out/vlajky.png');
}
