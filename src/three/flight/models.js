// Ľahké stromy a domy do krajiny pod letom: každý model je krátky zoznam trojuholníkov s menom farby a svietením, zapisuje sa
// priamo do spoločnej siete bloku (ring.js). Tvary a farby ako na letisku (three/flora.js, homes.js), len s menej trojuholníkmi.
const TAU = Math.PI * 2;

// Zbierka trojuholníkov: p = body, c = meno farby, g = svietenie v noci (0..1).
function model(fn) {
  const m = { p: [], c: [], g: [] };
  const tri = (a, b, c, color, glow = 0) => { m.p.push(...a, ...b, ...c); m.c.push(color); m.g.push(glow); };
  const quad = (a, b, c, d, color, glow) => { tri(a, b, c, color, glow); tri(a, c, d, color, glow); };
  const ring = (n, r, y, turn = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + turn; return [Math.sin(a) * r, y, Math.cos(a) * r]; });
  /** Plášť medzi dvoma prstencami; r1 = 0 je kužeľ. */
  const cone = (n, r0, y0, r1, y1, color, turn) => {
    const a = ring(n, r0, y0, turn), b = r1 ? ring(n, r1, y1, turn) : null;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (b) quad(a[i], a[j], b[j], b[i], color); else tri(a[i], a[j], [0, y1, 0], color);
    }
  };
  /** Steny kvádra (bez podlahy a stropu), stred v osi. */
  const walls = (w, h, d, color, y = 0) => {
    const c = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];
    c.forEach(([x, z], i) => { const [x2, z2] = c[(i + 1) % 4]; quad([x, y, z], [x2, y, z2], [x2, y + h, z2], [x, y + h, z], color); });
  };
  const top = (w, d, y, color) => quad([-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y, -d / 2], [-w / 2, y, -d / 2], color);
  /** Okno alebo dvere na prednej stene (z = d). */
  const pane = (x, y, w, h, z, color, glow) => quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], color, glow);
  fn({ tri, quad, cone, walls, top, pane });
  return { p: new Float32Array(m.p), c: m.c, g: m.g, tris: m.c.length };
}

function ball(tri, r, y, color) {   // dvadsaťsten
  const t = (1 + Math.sqrt(5)) / 2, k = r / Math.hypot(1, t);
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map(([a, b, c]) => [a * k, b * k * 0.95 + y, c * k]);
  for (const [a, b, c] of [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]) tri(v[a], v[b], v[c], color);
}

const TREES = {
  pine: model(({ cone }) => {
    cone(3, 0.35, 0, 0.3, 1.3, 'trunk');
    cone(6, 1.8, 1.1, 0.5, 3.4, 'leaf');
    cone(6, 1.3, 2.8, 0, 5.4, 'leaf', 0.5);
  }),
  round: model(({ cone, tri }) => { cone(3, 0.4, 0, 0.32, 1.8, 'trunk'); ball(tri, 1.75, 3, 'leafRound'); }),
  cypress: model(({ cone }) => { cone(3, 0.3, 0, 0.25, 0.9, 'trunk'); cone(6, 0.6, 0.7, 1.1, 2.2, 'cypress'); cone(6, 1.1, 2.2, 0, 6.8, 'cypress'); }),
  palm: model(({ cone, tri }) => {
    cone(3, 0.36, 0, 0.22, 4.8, 'trunk');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, at = (u, y, v) => [u * Math.cos(a) - v * Math.sin(a), 4.7 + y, u * Math.sin(a) + v * Math.cos(a)];
      const l = at(1.7, 0.7, 0.8), t = at(3.4, -0.8, 0), r = at(1.7, 0.7, -0.8), o = at(0, 0, 0);
      tri(o, l, t, 'palm'); tri(o, t, l, 'palm'); tri(o, t, r, 'palm'); tri(o, r, t, 'palm');
    }
  }),
};

TREES.acacia = model(({ cone }) => {
  cone(3, 0.4, 0, 0.26, 2.5, 'trunk'); cone(4, 0.24, 2.4, 1.5, 4.1, 'trunk');
  cone(7, 3.4, 4, 2.4, 4.8, 'acacia'); cone(7, 2.4, 4.8, 0, 5.4, 'acacia');
});

const windows = (pane, z, w, y) => { for (const k of [-1, 1]) pane(k * w * 0.29, y, 1.5, 1.5, z, 'glassDark', 0.95); };
const HOMES = {
  house: model(({ quad, tri, walls, pane }) => {
    const w = 7.6, h = 4, d = 5.8, e = 0.6, t = 2.7, x = w / 2 + e, z = d / 2 + e;
    walls(w, h, d, 'houseWall');
    quad([-x, h - 0.3, z], [x, h - 0.3, z], [x, h + t, 0], [-x, h + t, 0], 'houseRoof');
    quad([x, h - 0.3, -z], [-x, h - 0.3, -z], [-x, h + t, 0], [x, h + t, 0], 'houseRoof');
    tri([w / 2, h, d / 2], [w / 2, h, -d / 2], [w / 2, h + t, 0], 'houseWall');
    tri([-w / 2, h, -d / 2], [-w / 2, h, d / 2], [-w / 2, h + t, 0], 'houseWall');
    windows(pane, d / 2 + 0.08, w, 1.6);
    pane(0, 0, 1.4, 2.3, d / 2 + 0.08, 'wood');
  }),
  flat: model(({ walls, top, pane }) => {
    walls(7.6, 4.8, 5.8, 'houseWall'); walls(8.1, 0.6, 6.3, 'wallShade', 4.6); top(8.1, 6.3, 5.2, 'wallShade');
    windows(pane, 2.98, 7.6, 2.2);
    pane(0, 0, 1.4, 2.3, 2.98, 'wood');
  }),
  yurt: model(({ cone, pane }) => {
    cone(8, 3.8, 0, 3.8, 2.7, 'yurt', 0.39); cone(8, 4.1, 2.5, 0.7, 4.8, 'yurt', 0.39); cone(8, 3.92, 1.9, 3.92, 2.4, 'accentRed', 0.39);
    pane(0, 0, 1.7, 2.1, 3.75, 'accent', 0.6);
  }),
};

// Mrakodrap má vlastnú výšku, preto sa skladá pri zápise.
export const tower = ({ h, w, spire }) => model(({ walls, top, pane, cone }) => {
  const d = w * 0.85, n = Math.min(7, Math.floor(h / 7));
  walls(w, h, d, 'tower');
  top(w, d, h, 'trim');
  for (let i = 0; i < n; i++) pane(0, 4 + i * ((h - 6) / n), w * 0.86, 2.6, d / 2 + 0.15, 'glassDark', i % 3 === 1 ? 0.35 : 0.8);
  if (spire) cone(4, 1.3, h, 0, h + 16, 'trim');
});

export const modelOf = (o) => (o.kind === 'tower' ? tower(o) : TREES[o.kind] || HOMES[o.kind] || HOMES.house);
