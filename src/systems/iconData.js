// Kontrola data/icons.json: štýl, farby, počítadlo a kresby ikon. Farba vo vrstve smie byť len `$meno`.
import { LAYERS } from '../ui/layers.js';
import { tokens } from '../ui/iconPaint.js';

export const REQUIRED_ICONS = ['airport', 'coin', 'star', 'starFlight', 'smile', 'smileSad', 'ticket', 'pin', 'pinLocked',
  'drop', 'seat', 'tank', 'engine', 'chevron', 'globe', 'turn', 'fly', 'refuel'];

const HEX = /^#[0-9A-F]{6}([0-9A-F]{2})?$/i;
const COLORS_AT = { shape: [0, 1], rays: [0] };   // ktoré argumenty vrstvy sú farby (inak len prvý)
const num = (v) => typeof v === 'number' && Number.isFinite(v);

function checkLayers(name, layers, t, errors) {
  if (!Array.isArray(layers) || !layers.length) { errors.push(`icons.${name}: chýbajú vrstvy`); return; }
  layers.forEach((layer, i) => {
    const [type, ...args] = Array.isArray(layer) ? layer : [];
    const bad = (why) => errors.push(`icons.${name}: vrstva ${i} (${type}) ${why}`);
    if (!LAYERS[type]) return bad('neznámy typ');
    if (type === 'at') {
      if (args.length !== 5 || !args.slice(0, 4).every(num)) return bad('má zlý tvar');
      return checkLayers(name, args[4], t, errors);
    }
    (COLORS_AT[type] || [0]).forEach((k) => {
      const c = args[k];
      if (typeof c !== 'string' || !c.startsWith('$') || !t[c.slice(1)]) bad(`farba "${c}" nie je odkaz na farbu z dát`);
    });
  });
}

export function checkIconData(store, errors) {
  const cfg = store.icons;
  if (!cfg || !cfg.style || !cfg.colors || !cfg.icons || !cfg.counter) {
    errors.push('icons: chýba style, colors, counter alebo icons');
    return;
  }
  const s = cfg.style;
  if (['bg', 'edge', 'text', 'shadow'].some((k) => !HEX.test(s[k])) || !num(s.radius) || !num(s.edgeWidth) || !s.font) {
    errors.push('icons.style: chýba farba (bg, edge, text, shadow), radius, edgeWidth alebo font');
  }
  Object.entries(cfg.colors).forEach(([k, v]) => { if (!HEX.test(v)) errors.push(`icons.colors.${k}: očakávam #RRGGBB`); });
  ['x', 'y', 'w', 'h', 'coinX', 'coinR', 'pad', 'fontSize'].forEach((k) => {
    if (!num(cfg.counter[k])) errors.push(`icons.counter: chýba číslo "${k}"`);
  });
  const t = tokens(cfg);
  REQUIRED_ICONS.forEach((name) => { if (!cfg.icons[name]) errors.push(`icons: chýba ikona "${name}"`); });
  Object.entries(cfg.icons).forEach(([name, def]) => {
    if (!Array.isArray(def.size) || def.size.length !== 2 || !def.size.every((v) => v > 0)) errors.push(`icons.${name}: chýba "size" [w, h]`);
    checkLayers(name, def.layers, t, errors);
  });
}
