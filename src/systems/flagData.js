// Kontrola data/flags.json: každá vlajka z destinácií a kvízu má kresbu a vrstvy majú správny tvar.
// Zoznam typov drží kreslenie (ui/flagPaint.js → LAYERS).
import { LAYERS, UNIT_H, flagWidth } from '../ui/flagPaint.js';

const COLOR = /^#[0-9A-F]{6}$/i;
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const nums = (list) => list.every(num);
const bands = ([colors, weights]) => Array.isArray(colors) && colors.length > 0 && colors.every((c) => COLOR.test(c))
  && (weights === undefined || (Array.isArray(weights) && weights.length === colors.length && weights.every((w) => w > 0)));
const color = ([c]) => COLOR.test(c);
const colorNums = (n) => (a) => color(a) && a.length === n + 1 && nums(a.slice(1));

const SHAPES = {
  fill: colorNums(0),
  h: bands,
  v: bands,
  rect: colorNums(4),
  poly: (a) => color(a) && Array.isArray(a[1]) && a[1].length >= 6 && a[1].length % 2 === 0 && nums(a[1]),
  circle: colorNums(3),
  ring: colorNums(4),
  star: (a) => color(a) && a.length >= 4 && nums(a.slice(1)),
  rays: colorNums(6),
  crescent: colorNums(6),
  path: (a) => color(a) && typeof a[1] === 'string' && a[1].startsWith('M'),
  line: (a) => color(a) && a[1] > 0 && typeof a[2] === 'string' && a[2].startsWith('M'),
};
const FULL = ['fill', 'h', 'v'];   // prvá vrstva kryje celú plochu, inak by vlajka mala priehľadné miesta

function checkFlag(key, def, errors) {
  const e = (m) => errors.push(`flags.${key}: ${m}`);
  if (!def || !Array.isArray(def.layers) || !def.layers.length) return e('chýba "layers"');
  if (def.width !== undefined && !(def.width > 0 && def.width <= (UNIT_H * 3) / 2)) e('"width" má byť číslo do 300');
  if (!FULL.includes(def.layers[0][0])) e(`prvá vrstva musí byť ${FULL.join(', ')}`);
  def.layers.forEach((layer, i) => {
    const [type, ...args] = Array.isArray(layer) ? layer : [];
    if (!LAYERS[type] || !SHAPES[type] || !SHAPES[type](args)) e(`vrstva ${i} (${type}) má zlý tvar`);
    if (type === 'rect' && !(args[1] >= 0 && args[1] + args[3] <= flagWidth(def) + 0.1 && args[2] >= 0 && args[2] + args[4] <= UNIT_H + 0.1)) e(`vrstva ${i} presahuje vlajku`);
  });
}

export function checkFlagData(store, errors) {
  const flags = (store.flags || {}).flags;
  if (!flags || typeof flags !== 'object') { errors.push('flags: chýba "flags"'); return; }
  Object.entries(flags).forEach(([key, def]) => checkFlag(key, def, errors));
  const used = [...(store.destinations || []).map((d) => d.flag), ...((((store.economy || {}).quiz || {}).extraFlags) || [])];
  [...new Set(used)].forEach((key) => { if (!flags[key]) errors.push(`flags: chýba vlajka "${key}"`); });
}
