// Kreslenie vecí na 2D plátno (D4): obrys v röntgene a farebná podoba (bublina, snímka všetkých vecí).
// Obrazovka je jedno plátno ako textúra: svetlé pozadie a veci násobené cez seba, takže prekrytie stmavne.
// Prekresľuje sa len pri zdvihnutí a položení veci, počas ťahania nie.

const PAD = 8;      // okraj sprite okolo veci v herných px
const EDGE = 9;     // šírka obrysu (vidno z neho polovicu)

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (hex, to, k) => `rgb(${rgb(hex).map((v, i) => Math.round(v + (rgb(to)[i] - v) * k)).join(',')})`;

function trace(ctx, part) {
  ctx.beginPath();
  for (const ring of [part.outer, ...part.holes]) {
    ring.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    ctx.closePath();
  }
}

const fill = (ctx, part, color) => { trace(ctx, part); ctx.fillStyle = color; ctx.fill('evenodd'); };
const line = (ctx, part, color, width) => { trace(ctx, part); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); };

/** Vec so stredom v (0, 0). mode 'xray' = obrys s priesvitnou farbou, 'solid' = skutočné farby. */
export function drawItem(ctx, shape, mode = 'xray') {
  const xray = mode === 'xray';
  ctx.lineJoin = 'round';
  // najprv obrys celej siluety, výplne ho zvnútra zakryjú
  for (const p of shape.body) line(ctx, p, mix(p.color, '#0d1726', xray ? 0.5 : 0.55), xray ? EDGE : EDGE * 0.7);
  for (const p of shape.body) fill(ctx, p, xray ? mix(p.color, '#ffffff', 0.3) : p.color);
  for (const p of shape.detail) {
    fill(ctx, p, xray ? mix(p.color, '#ffffff', p.color === '#ffffff' ? 0 : 0.12) : p.color);
    if (xray) line(ctx, p, mix(p.color, '#0d1726', 0.55), 2.4);
  }
}

function sprite(shape, scale) {
  const { x0, x1, y0, y1 } = shape.box, c = document.createElement('canvas');
  c.width = Math.ceil((x1 - x0 + 2 * PAD) * scale);
  c.height = Math.ceil((y1 - y0 + 2 * PAD) * scale);
  const ctx = c.getContext('2d');
  ctx.scale(scale, scale);
  ctx.translate(PAD - x0, PAD - y0);
  drawItem(ctx, shape);
  return { canvas: c, x: x0 - PAD, y: y0 - PAD, w: c.width / scale, h: c.height / scale };
}

/** lib = systems/xray.library(), S = layout.screen, scale = bodov textúry na herný px. */
export function createScreen(lib, S, scale) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(S.w * scale);
  canvas.height = Math.round(S.h * scale);
  const ctx = canvas.getContext('2d'), sprites = new Map();
  const of = (id) => sprites.get(id) || sprites.set(id, sprite(lib.get(id).shape, scale)).get(id);

  return {
    canvas,
    /** items = [{ id, x, y, a, gone }] zdola nahor; skip = index veci v ruke. */
    draw(items, skip = -1) {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#eaf6f4';
      ctx.fillRect(0, 0, S.w, S.h);
      ctx.strokeStyle = '#d3e9e8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 52; x < S.w; x += 52) { ctx.moveTo(x, 0); ctx.lineTo(x, S.h); }
      for (let y = 50; y < S.h; y += 50) { ctx.moveTo(0, y); ctx.lineTo(S.w, y); }
      ctx.stroke();
      ctx.globalCompositeOperation = 'multiply';
      items.forEach((o, i) => {
        if (o.gone || i === skip) return;
        const s = of(o.id);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.translate(o.x, o.y);
        ctx.rotate(o.a);
        ctx.drawImage(s.canvas, s.x, s.y, s.w, s.h);
      });
    },
  };
}
