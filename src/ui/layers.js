// Kresliace vrstvy na Canvas 2D, spoločné pre vlajky (data/flags.json) a ikony (data/icons.json).
// Vrstva = [typ, ...argumenty], kreslí sa v poradí. Bez Phaseru.
const TAU = Math.PI * 2;

const fill = (ctx, color, path) => { ctx.fillStyle = color; ctx.fill(path); };
export const stroke = (ctx, color, width, path) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke(path); };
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
  rrect: (ctx, [c, x, y, w, h, r]) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); fill(ctx, c, p); },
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
  // Plocha s obrysom navonok (`width` = viditeľná hrúbka).
  shape: (ctx, [c, edge, width, d]) => { const p = new Path2D(d); stroke(ctx, edge, width * 2, p); fill(ctx, c, p); },
  // Posunutá a otočená skupina vrstiev (napr. lietadlo naklonené o 45°).
  at: (ctx, [x, y, deg, scale, layers], W, H) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.scale(scale, scale);
    layers.forEach(([type, ...args]) => LAYERS[type](ctx, args, W, H));
    ctx.restore();
  },
};
