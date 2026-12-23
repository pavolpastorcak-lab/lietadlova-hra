// Vlajky kreslené z dát (data/flags.json) na Canvas 2D. Bez Phaseru: dá sa použiť aj ako textúra v 3D.
// Súradnice vrstiev: plocha 300×200 (3:2), vlajka môže mať vlastnú šírku (`width`, švajčiarska 200).
// Vrstva = [typ, ...argumenty], kreslí sa v poradí. Prvá vrstva (fill, h, v) kryje celú plochu.

export const UNIT_W = 300;
export const UNIT_H = 200;
const TEXTURE_RATIO = 0.75;   // textúra 4:3, vlajka 3:2 v strede, okolo miesto na zvlnenie a tieň
const BODY = 0.92;            // šírka vlajky 3:2 voči šírke textúry
const WAVE = 0.026;           // výška vlny voči výške vlajky
const WAVES = 1.15;           // počet vĺn na šírku
const SHADE = 0.11;           // najtmavší záhyb (vrcholy ostávajú čisté, biela ostáva biela)
const TAU = Math.PI * 2;

export const flagWidth = (def) => def.width || UNIT_W;

const fill = (ctx, color, path) => { ctx.fillStyle = color; ctx.fill(path); };
const stroke = (ctx, color, width, path) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke(path); };
const circle = (cx, cy, r) => { const p = new Path2D(); p.arc(cx, cy, r, 0, TAU); return p; };
const polygon = (pts) => {
  const p = new Path2D();
  for (let i = 0; i < pts.length; i += 2) p[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1]);
  p.closePath();
  return p;
};

// Pásy: každý sa ťahá až po koniec plochy a ďalší ho prekryje, takže medzi nimi nie je škára.
function bands(ctx, vertical, [colors, weights], W, H) {
  const sum = colors.reduce((a, _, i) => a + (weights ? weights[i] : 1), 0);
  let at = 0;
  colors.forEach((c, i) => {
    const from = ((vertical ? W : H) * at) / sum;
    ctx.fillStyle = c;
    if (vertical) ctx.fillRect(from, 0, W - from, H); else ctx.fillRect(0, from, W, H - from);
    at += weights ? weights[i] : 1;
  });
}

// Hviezda: prvý hrot v uhle `rot` (0 = hore, v smere hodín), `inner` = pomer vnútorného polomeru.
function star(cx, cy, r, n = 5, rot = 0, inner = 0.382) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (rot * Math.PI) / 180 + (i * Math.PI) / n - Math.PI / 2;
    const k = i % 2 ? r * inner : r;
    pts.push(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
  }
  return polygon(pts);
}

export const LAYERS = {
  fill: (ctx, [c], W, H) => { ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); },
  h: (ctx, a, W, H) => bands(ctx, false, a, W, H),
  v: (ctx, a, W, H) => bands(ctx, true, a, W, H),
  rect: (ctx, [c, x, y, w, h]) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); },
  poly: (ctx, [c, pts]) => fill(ctx, c, polygon(pts)),
  circle: (ctx, [c, cx, cy, r]) => fill(ctx, c, circle(cx, cy, r)),
  ring: (ctx, [c, cx, cy, r, width]) => stroke(ctx, c, width, circle(cx, cy, r)),
  star: (ctx, [c, ...a]) => fill(ctx, c, star(...a)),
  // Lúče slnka: n trojuholníkov od r0 po r1, `half` = polovica šírky lúča v stupňoch.
  rays: (ctx, [c, cx, cy, r0, r1, n, half]) => {
    const at = (deg, r) => [cx + Math.sin((deg * Math.PI) / 180) * r, cy - Math.cos((deg * Math.PI) / 180) * r];
    for (let i = 0; i < n; i++) {
      const a = (i * 360) / n;
      fill(ctx, c, polygon([...at(a - half, r0), ...at(a, r1), ...at(a + half, r0)]));
    }
  },
  // Polmesiac: kruh (cx, cy, r) bez kruhu (cx2, cy2, r2), funguje aj cez dve farby pozadia.
  crescent: (ctx, [c, cx, cy, r, cx2, cy2, r2], W, H) => {
    const outside = circle(cx2, cy2, r2);
    outside.rect(-W, -H, W * 3, H * 3);
    ctx.save();
    ctx.clip(outside, 'evenodd');
    fill(ctx, c, circle(cx, cy, r));
    ctx.restore();
  },
  path: (ctx, [c, d]) => fill(ctx, c, new Path2D(d)),
  line: (ctx, [c, width, d]) => stroke(ctx, c, width, new Path2D(d)),
};

// Plochá vlajka do obdĺžnika (bez zvlnenia a tieňa), ľubovoľná veľkosť.
export function paintFlag(ctx, def, x, y, w, h) {
  const W = flagWidth(def);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / W, h / UNIT_H);
  ctx.beginPath();
  ctx.rect(0, 0, W, UNIT_H);
  ctx.clip();
  def.layers.forEach(([type, ...args]) => LAYERS[type](ctx, args, W, UNIT_H));
  ctx.restore();
}

// Kde v textúre šírky `width` (výška 0,75 × width) leží samotná vlajka.
export function bodyBox(def, width) {
  const height = Math.round(width * TEXTURE_RATIO);
  const h = Math.round((width * BODY * UNIT_H) / UNIT_W);
  const w = Math.round((h * flagWidth(def)) / UNIT_H);
  return { x: Math.round((width - w) / 2), y: Math.round((height - h) / 2), w, h };
}

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

// Vlajka v štýle 3D letiska: jemné zvlnenie (pri tyčke rovná), tmavšie záhyby, obrys a mäkký tieň.
export function renderFlag(def, width, { wave = true, shadow = true } = {}) {
  const height = Math.round(width * TEXTURE_RATIO);
  const box = bodyBox(def, width);
  const flat = canvas(box.w, box.h);
  paintFlag(flat.getContext('2d'), def, 0, 0, box.w, box.h);

  const amp = wave ? box.h * WAVE : 0;
  const dy = (u) => amp * Math.sin(u * TAU * WAVES) * Math.min(1, u * 2.5);
  const cloth = canvas(width, height);
  const ctx = cloth.getContext('2d');
  for (let i = 0; i < box.w; i++) ctx.drawImage(flat, i, 0, 1, box.h, box.x + i, box.y + dy(i / box.w), 1, box.h);

  if (amp) {   // záhyby podľa sklonu vlny, len na látke (source-atop)
    const slope = (u) => dy(Math.min(1, u + 0.01)) - dy(u);
    const max = Math.max(...Array.from({ length: 33 }, (_, i) => slope(i / 32)));
    const g = ctx.createLinearGradient(box.x, 0, box.x + box.w, 0);
    for (let i = 0; i <= 32; i++) g.addColorStop(i / 32, `rgba(10,20,50,${(Math.max(0, slope(i / 32) / max) * SHADE).toFixed(3)})`);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
  }

  const edge = new Path2D();
  const step = Math.max(1, Math.round(box.w / 60));
  const xs = [];
  for (let i = 0; i < box.w; i += step) xs.push(i);
  xs.push(box.w);
  xs.forEach((i, k) => edge[k ? 'lineTo' : 'moveTo'](box.x + i, box.y + dy(i / box.w)));
  [...xs].reverse().forEach((i) => edge.lineTo(box.x + i, box.y + box.h + dy(i / box.w)));
  edge.closePath();
  stroke(ctx, 'rgba(45,55,75,0.6)', Math.max(1, width / 190), edge);   // obrys: biela nezapadne do pozadia

  if (!shadow) return cloth;
  const out = canvas(width, height);
  const o = out.getContext('2d');
  o.shadowColor = 'rgba(15,25,50,0.4)';
  o.shadowBlur = width * 0.018;
  o.shadowOffsetX = width * 0.006;
  o.shadowOffsetY = width * 0.012;
  o.drawImage(cloth, 0, 0);
  return out;
}
