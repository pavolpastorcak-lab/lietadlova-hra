// Obrázok 3D modelu na 2D plátne (karty pri stavaní): priemet bez perspektívy, plochy od najvzdialenejšej alebo
// s hĺbkou po bodoch (depth).
// Nekreslí sa grafickou kartou, takže nestojí nič z rozpočtu letiska. Farby vo vrcholoch sú lineárne (three/geo.js).

const srgb = (c) => Math.round(255 * Math.min(1, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
const LIGHT = [-0.36, 0.8, 0.48];
const GROUND = 0.6;   // plochy pri zemi idú ako prvé a od spodných k horným, inak by doska prekryla čiary a autá na nej
const CUT = [0.17, 0.42];   // hranice odtieňov siluety (lineárny jas)

const rgbOf = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).map(Number));
const FINE = 2;      // vrstva s hĺbkou sa kreslí dvojnásobne veľká a zmenší sa, aby boli hrany hladké
const TIE = 0.01;    // v (takmer) rovnakej hĺbke vyhráva neskôr pridaná plocha (detail na stene)

// Plochy po bodoch s pamäťou hĺbky (väčšie číslo = bližšie k divákovi); vráti priehľadné plátno FINE-krát väčšie.
function depthLayer(faces, k, ox, oy, width, height) {
  const W = width * FINE, H = height * FINE;
  const img = new ImageData(W, H), near = new Float32Array(W * H).fill(-Infinity);
  for (const f of faces) {
    const [a, b, c] = f.pts.map((q) => [(q[0] * k + ox) * FINE, (q[1] * k + oy) * FINE, q[2]]);
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (!area) continue;
    const [r, g, bl] = rgbOf(f.color);
    const to = (i, limit) => Math.min(limit, Math.ceil(Math.max(a[i], b[i], c[i])));
    const from = (i) => Math.max(0, Math.floor(Math.min(a[i], b[i], c[i])));
    for (let y = from(1), yEnd = to(1, H); y < yEnd; y++) {
      for (let x = from(0), xEnd = to(0, W); x < xEnd; x++) {
        const px = x + 0.5, py = y + 0.5;
        const u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
        const v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
        const t = 1 - u - v;
        if (u < -1e-4 || v < -1e-4 || t < -1e-4) continue;
        const z = u * a[2] + v * b[2] + t * c[2], i = y * W + x;
        if (z < near[i] - TIE) continue;
        near[i] = Math.max(near[i], z);
        img.data.set([r, g, bl, 255], i * 4);
      }
    }
  }
  const layer = Object.assign(document.createElement('canvas'), { width: W, height: H });
  layer.getContext('2d').putImageData(img, 0, 0);
  return layer;
}

/**
 * geos = [BufferGeometry] (position a color), w×h v CSS px. opts: yaw a pitch pohľadu (stupne), flat = jedna farba
 * (silueta), shades = [tmavá, stredná, svetlá] (silueta, v ktorej vidno plochy), tint = [r, g, b] lineárne, ktorým sa
 * farby násobia, dots = [{ x, y, z, color }] (svetielka), depth = hĺbka po bodoch: pre model s dlhými stenami pred
 * malými oknami, kde poradie celých plôch nestačí.
 */
export function paintModel(geos, w, h, { yaw = -35, pitch = 34, flat = null, shades = null, tint = null, dots = [], depth = false } = {}) {
  const a = (yaw * Math.PI) / 180, b = (pitch * Math.PI) / 180;
  const cy = Math.cos(a), sy = Math.sin(a), cp = Math.cos(b), sp = Math.sin(b);
  // otočenie okolo zvislej osi a naklonenie k divákovi: [vodorovne, zvislo na obrazovke, hĺbka k divákovi]
  const turn = (x, y, z) => {
    const rx = x * cy + z * sy, rz = z * cy - x * sy;
    return [rx, rz * sp - y * cp, y * sp + rz * cp];
  };
  const faces = [];
  for (const g of geos) {
    const p = g.attributes.position.array, c = g.attributes.color.array;
    for (let i = 0; i < p.length; i += 9) {
      const pts = [0, 3, 6].map((k) => turn(p[i + k], p[i + k + 1], p[i + k + 2]));
      const [A, B, C] = pts;
      if ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) >= 0) continue;   // odvrátená strana (os y ide dole)
      let color = flat;
      if (!color) {
        const u = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]];
        const v = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const len = Math.hypot(...n) || 1;
        const light = 0.66 + 0.42 * Math.max(0, (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / len);
        if (shades) {   // odtieň podľa jasu plochy pod svetlom
          const y = (0.21 * c[i] + 0.72 * c[i + 1] + 0.07 * c[i + 2]) * light;
          color = shades[y < CUT[0] ? 0 : y < CUT[1] ? 1 : 2];
        } else color = `rgb(${[0, 1, 2].map((k) => srgb(c[i + k] * (tint ? tint[k] : 1) * light)).join(',')})`;
      }
      const top = Math.max(p[i + 1], p[i + 4], p[i + 7]), low = top < GROUND;
      faces.push({ pts, color, low, level: low ? Math.round(top * 50) : 0, depth: (A[2] + B[2] + C[2]) / 3 });
    }
  }
  if (!depth) faces.sort((p, q) => q.low - p.low || p.level - q.level || p.depth - q.depth);

  const dpr = Math.max(2, devicePixelRatio || 1), canvas = document.createElement('canvas');
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  Object.assign(canvas.style, { width: `${w}px`, height: `${h}px`, display: 'block', pointerEvents: 'none' });
  const ctx = canvas.getContext('2d');
  const all = faces.flatMap((f) => f.pts);
  if (!all.length) return canvas;
  const xs = all.map((q) => q[0]), ys = all.map((q) => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min((canvas.width * 0.94) / (x1 - x0 || 1), (canvas.height * 0.94) / (y1 - y0 || 1));
  const ox = canvas.width / 2 - ((x0 + x1) / 2) * k, oy = canvas.height / 2 - ((y0 + y1) / 2) * k;
  if (depth) ctx.drawImage(depthLayer(faces, k, ox, oy, canvas.width, canvas.height), 0, 0, canvas.width, canvas.height);
  ctx.translate(ox, oy);
  ctx.lineWidth = 0.8;
  ctx.lineJoin = 'round';
  for (const f of depth ? [] : faces) {
    ctx.beginPath();
    f.pts.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q[0] * k, q[1] * k));
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = f.color;
    ctx.fill();
    ctx.stroke();
  }
  for (const d of dots) {
    const q = turn(d.x, d.y, d.z);
    ctx.beginPath();
    ctx.arc(q[0] * k, q[1] * k, dpr * 1.6, 0, Math.PI * 2);
    ctx.fillStyle = d.color;
    ctx.fill();
  }
  return canvas;
}
