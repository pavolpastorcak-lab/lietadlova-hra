// Ikony a štýl tlačidiel (data/icons.json): node tests/icons.test.mjs
// Dáta sú platné, farby sú len na jednom mieste a zmena jednej farby sa prejaví všade, kde sa používa.
import { readFileSync } from 'node:fs';
import { checkIconData } from '../src/systems/iconData.js';
import { tokens, resolve } from '../src/ui/iconPaint.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const cfg = JSON.parse(read('data/icons.json'));
const bad = [];
const check = (ok, text) => { if (!ok) bad.push(text); };
const copy = () => JSON.parse(JSON.stringify(cfg));
const problems = (icons) => { const errors = []; checkIconData({ icons }, errors); return errors; };

check(!problems(cfg).length, `data/icons.json: ${problems(cfg).join('; ')}`);

// Kontrola musí chyby naozaj nájsť.
const broken = (change) => { const c = copy(); change(c); return problems(c).length > 0; };
check(broken((c) => { c.icons.coin.layers[0][1] = '#FF0000'; }), 'farba priamo vo vrstve neprekáža');
check(broken((c) => { c.icons.coin.layers[0][1] = '$neexistuje'; }), 'neznáme meno farby neprekáža');
check(broken((c) => { delete c.icons.pinLocked; }), 'chýbajúca ikona neprekáža');
check(broken((c) => { c.style.bg = 'krémová'; }), 'zlá farba štýlu neprekáža');
check(broken((c) => { delete c.counter.fontSize; }), 'chýbajúce číslo počítadla neprekáža');

// Zmena farby v dátach = iné vrstvy pri každej ikone, ktorá ju používa.
const painted = (c, name) => {
  const { layers, shadow } = c.icons[name], t = tokens(c);
  return JSON.stringify([layers.map(([type, ...args]) => [type, ...resolve(args, t)]), resolve(shadow && shadow.color, t)]);
};
const usedColors = [...new Set(JSON.stringify(cfg.icons).match(/"\$\w+"/g))].map((m) => m.slice(2, -1));
usedColors.forEach((key) => {
  const changed = copy();
  if (key in changed.colors) changed.colors[key] = '#123456';
  else changed.style[key] = '#123456';
  Object.keys(cfg.icons).forEach((name) => {
    const uses = JSON.stringify(cfg.icons[name]).includes(`"$${key}"`);
    check(uses === (painted(cfg, name) !== painted(changed, name)), `ikona ${name}: farba $${key} sa neprejavila správne`);
  });
});

// Kód tlačidiel a HUD nemá vlastné farby (všetky sú v dátach).
['src/ui/icons.js', 'src/ui/iconPaint.js', 'src/ui/coins.js', 'src/ui/home.js', 'src/ui/airportButton.js',
  'src/scenes/hangar/upgradePanel.js', 'src/scenes/map/globe.js', 'src/ui/globe/confirm.js'].forEach((file) => {
  const found = read(file).match(/#[0-9a-f]{6}\b|0x[0-9a-f]{6}\b/gi);
  check(!found, `${file}: farba v kóde ${found && found.join(', ')}`);
});

if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`OK: ${Object.keys(cfg.icons).length} ikon, ${usedColors.length} farieb, zmena farby sa prejaví.`);
