// Ikony a rámy z data/icons.json na Canvas 2D (bez Phaseru, aby ich vedel použiť aj HUD nad 3D).
// Farby vo vrstvách sú len odkazy `$meno` na style alebo colors, takže jedna zmena platí všade.
import { LAYERS } from './layers.js';

/** Všetky pomenované farby: colors a farby zo style. */
export function tokens(cfg) {
  const { bg, edge, text, shadow } = cfg.style;
  return { ...cfg.colors, bg, edge, text, shadow };
}

export function resolve(value, t) {
  if (Array.isArray(value)) return value.map((v) => resolve(v, t));
  return typeof value === 'string' && value.startsWith('$') ? t[value.slice(1)] : value;
}

/** Rozmer ikony v jednotkách dát: w×h, okraj na tieň (pad) a kotva (bod, ktorý sa kladie na súradnicu). */
export function iconBox(def) {
  const [w, h] = def.size;
  const [ax, ay] = def.anchor || [w / 2, h / 2];
  return { w, h, ax, ay, pad: Math.ceil(Math.max(w, h) * 0.16) };
}

// willReadFrequently = kreslí procesor: tiene cez grafickú kartu spôsobovali pri prvom otvorení scény záseky.
function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(width);
  c.height = Math.ceil(height);
  c.getContext('2d', { willReadFrequently: true });
  return c;
}

// Tvar z `flat` s mäkkým tieňom (hodnoty tieňa v px plátna).
function withShadow(flat, color, blur, dy) {
  const out = canvas(flat.width, flat.height);
  const ctx = out.getContext('2d');
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = dy;
  ctx.drawImage(flat, 0, 0);
  return out;
}

/** Ikona, ktorej plocha `size` je na plátne široká `width` px; okolo nej okraj `pad` (v mierke). */
export function renderIcon(cfg, name, width) {
  const def = cfg.icons[name], t = tokens(cfg), box = iconBox(def), s = width / box.w;
  const flat = canvas((box.w + 2 * box.pad) * s, (box.h + 2 * box.pad) * s);
  const ctx = flat.getContext('2d');
  ctx.scale(s, s);
  ctx.translate(box.pad, box.pad);
  ctx.lineCap = 'round';
  def.layers.forEach(([type, ...args]) => LAYERS[type](ctx, resolve(args, t), box.w, box.h));
  if (def.shadow === false) return flat;
  const unit = Math.max(box.w, box.h) * s;
  const shade = def.shadow || { color: '$shadow', blur: 8, dy: 4 };   // blur a dy v stotinách veľkosti ikony
  return withShadow(flat, resolve(shade.color, t), (shade.blur / 100) * unit, (shade.dy / 100) * unit);
}

export const CARD_PAD = 18;

/** Rám (krémový podklad, obrys, mäkký tieň) w×h herných px, na plátne `s`-krát väčší, okraj CARD_PAD. */
export function renderCard(cfg, w, h, s, { edge = cfg.style.edge, edgeWidth = cfg.style.edgeWidth } = {}) {
  const t = tokens(cfg);
  const radius = Math.min(cfg.style.radius, h / 2);
  const flat = canvas((w + 2 * CARD_PAD) * s, (h + 2 * CARD_PAD) * s);
  const ctx = flat.getContext('2d');
  ctx.scale(s, s);
  ctx.translate(CARD_PAD, CARD_PAD);
  const body = new Path2D();
  body.roundRect(0, 0, w, h, radius);
  ctx.fillStyle = t.bg;
  ctx.fill(body);
  const rim = new Path2D();
  rim.roundRect(edgeWidth / 2, edgeWidth / 2, w - edgeWidth, h - edgeWidth, Math.max(0, radius - edgeWidth / 2));
  ctx.strokeStyle = resolve(edge, t);
  ctx.lineWidth = edgeWidth;
  ctx.stroke(rim);
  return withShadow(flat, t.shadow, 12 * s, 4 * s);
}
