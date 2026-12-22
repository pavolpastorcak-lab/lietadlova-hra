import { fxCfg } from './fx.js';

// Zima kódom (P1): zimné stromy a zasnežené kópie obrázkov (strechy panorámy a veže, zelené palmy).
// Každá textúra sa vyrobí raz a potom sa len používa. Čísla: sprites.json → fx.weather.winter.
const cfg = () => fxCfg().weather.winter;
const num = (v) => Number(v);
const TREE_W = 200, TREE_H = 256;

// Snehová kôpka: bledomodrý spodok a biely vrch, nech je vidieť aj na svetlej oblohe.
function lump(g, x, y, w, h) {
  g.fillStyle(0xc4d6ee, 1).fillEllipse(x, y + 3, w, h);
  g.fillStyle(num(cfg().cap), 1).fillEllipse(x, y, w * 0.94, h * 0.8);
}

function bareTree(g) {
  const c = cfg();
  const branches = [[100, 150, 48, 92], [100, 150, 154, 88], [100, 115, 100, 30], [100, 178, 40, 150], [100, 172, 164, 142],
    [68, 115, 62, 62], [134, 112, 146, 56], [100, 80, 70, 44], [100, 72, 130, 40]];
  [[num(c.outline), 8], [num(c.bark), 0]].forEach(([color, extra]) => {
    branches.forEach(([x1, y1, x2, y2], i) => {
      const w = (i < 5 ? 11 : 7) + extra;
      g.lineStyle(w, color, 1).lineBetween(x1, y1, x2, y2);
      g.fillStyle(color, 1).fillCircle(x2, y2, w / 2);
    });
    g.fillStyle(color, 1).fillRect(88 - extra / 2, 140 - extra / 2, 24 + extra, 116 + extra / 2);
  });
  [[48, 89, 32], [154, 85, 34], [100, 28, 36], [40, 147, 26], [164, 139, 26], [62, 60, 28], [146, 54, 28], [72, 42, 24], [128, 37, 24]]
    .forEach(([x, y, w]) => lump(g, x, y, w, w * 0.5));
  lump(g, 100, 250, 110, 18);
}

function firTree(g) {
  const c = cfg();
  g.fillStyle(num(c.outline), 1).fillRect(84, 200, 32, 56);
  g.fillStyle(num(c.bark), 1).fillRect(88, 200, 24, 52);
  [[222, 92, 118], [168, 76, 66], [116, 58, 14]].forEach(([base, half, top]) => {
    g.fillStyle(num(c.needles), 1).fillTriangle(100 - half, base, 100, top, 100 + half, base);
    g.lineStyle(7, num(c.outline), 1).strokeTriangle(100 - half, base, 100, top, 100 + half, base);
    const hs = half * 0.5, ys = top + (base - top) * 0.5;
    g.fillStyle(num(c.cap), 1).fillTriangle(100 - hs, ys, 100, top + 4, 100 + hs, ys);
    [-1, -0.33, 0.33, 1].forEach((k) => g.fillCircle(100 + k * hs * 0.82, ys, hs * 0.2));
    [-1, 1].forEach((k) => lump(g, 100 + k * half * 0.72, base - 6, half * 0.42, 14));
  });
  lump(g, 100, 250, 110, 18);
}

// Kľúč textúry zimného stromu namiesto letného (ihličnatý ostane smrekom, ostatné sú holé).
export function winterTreeKey(scene, sprite) {
  const fir = String(sprite).includes('ihlicnaty');
  const key = fir ? 'zima_ihlicnaty' : 'zima_listnaty';
  if (!scene.textures.exists(key)) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    (fir ? firTree : bareTree)(g);
    g.generateTexture(key, TREE_W, TREE_H);
    g.destroy();
  }
  return key;
}

// Zasnežená kópia obrázka: vrch každého stĺpca (strechy, kupoly, koruny) dostane bielu čiapku, tmavý obrys ostáva;
// zelené listy v oblastiach z dát (palmy) zbelejú. Bez obrázka vráti pôvodný kľúč.
export function snowKey(scene, key) {
  if (!key || !scene.textures.exists(key)) return key;
  const out = `${key}_zima`;
  if (scene.textures.exists(out)) return out;
  const c = cfg(), src = scene.textures.get(key).getSourceImage();
  const w = src.width, h = src.height;
  const tex = scene.textures.createCanvas(out, w, h);
  const ctx = tex.getContext();
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  const rgb = (v) => [(num(v) >> 16) & 255, (num(v) >> 8) & 255, num(v) & 255];
  const frost = rgb(c.frost), cap = rgb(c.cap);
  for (const [x0, y0, x1, y1] of (c.frostRects || {})[key] || []) {
    for (let y = Math.floor(y0 * h); y < y1 * h; y++) {
      for (let x = Math.floor(x0 * w); x < x1 * w; x++) {
        const i = (y * w + x) * 4;
        if (d[i + 1] > d[i] + 20 && d[i + 1] > d[i + 2] + 20) {
          for (let k = 0; k < 3; k++) d[i + k] = frost[k] * 0.88 + d[i + k] * 0.12;   // kúsok kresby presvitá
        }
      }
    }
  }
  const depth = Math.round(h * c.capFrac);
  for (let x = 0; x < w; x++) {
    let top = 0;
    while (top < h && d[(top * w + x) * 4 + 3] < 128) top++;
    const end = Math.min(h, top + depth + Math.round(depth * 0.3 * Math.sin(x / (depth * 0.55))));
    for (let y = top; y < end; y++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 128 || d[i] + d[i + 1] + d[i + 2] < 210) continue;   // diery a čierny obrys
      for (let k = 0; k < 3; k++) d[i + k] = cap[k];
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.refresh();
  return out;
}
