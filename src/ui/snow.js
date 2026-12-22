import * as season from './season.js';

// Sneh (V1): jeden Graphics s max `snow.max` vločkami (malé biele bodky, nie hviezdičky), pomalý, bez zvuku.
// Či sneží, rozhoduje volajúci (systems/weather.js). Po odchode zo scény sa sám upratá.
// Čísla: data/sprites.json → fx.season.xmas.snow. Vločky sú pod prekážkami, hviezdičkami a lietadlom (depth 8 < 10).
export function addSnow(scene, { depth } = {}) {
  const c = season.cfg().snow, W = scene.scale.width, H = scene.scale.height;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const g = scene.add.graphics().setDepth(depth ?? c.depth);
  const color = Number(c.color);
  const flakes = Array.from({ length: c.max }, () => ({
    x: rnd(0, W), y: rnd(0, H), r: rnd(c.size[0], c.size[1]), vy: rnd(c.vy[0], c.vy[1]), ph: rnd(0, 6.28),
  }));
  let t = 0, level = 1, done = false;
  const self = {
    count: c.max,
    setLevel(k) { level = Math.max(0, Math.min(1, k)); },   // sila 0..1 = koľko vločiek padá
    update(dt) {
      if (done) return;
      t += dt;
      g.clear().fillStyle(color, c.alpha);
      const n = self.count = Math.round(c.max * level);
      flakes.forEach((f, i) => {
        f.y += f.vy * dt;
        f.x += (c.vx + Math.sin(t * 1.3 + f.ph) * c.sway) * dt;
        if (f.y > H + f.r) { f.y = -f.r; f.x = rnd(0, W + 100); }
        if (f.x < -f.r) f.x += W + 2 * f.r;
        if (i < n) g.fillCircle(f.x, f.y, f.r);
      });
    },
    stop() {
      if (done) return;
      done = true;
      g.destroy();
    },
  };
  scene.events.once('shutdown', () => self.stop());
  return self;
}

// Biely pás snehu na okraji trávy pri dráhe, kódom. edges: [{ y, h, up }] v súradniciach `world`
// (up = hrbolky smerom hore, inak dole). Pridá sa do `world`, takže sa hýbe a stmavne spolu so zemou.
export function addSnowStrip(scene, world, edges) {
  const s = season.cfg().snow.strip, W = scene.scale.width;
  const g = scene.add.graphics();
  g.fillStyle(Number(s.color), s.alpha);
  edges.forEach((e) => {
    g.fillRect(0, e.y, W, e.h);
    const step = W / s.bumps, edge = e.up ? e.y : e.y + e.h;
    for (let i = 0; i <= s.bumps; i++) g.fillEllipse(i * step + (i % 2) * 9, edge, step * 0.85, e.h * (i % 3 === 0 ? 1.1 : 0.8));
  });
  world.add(g);
  return g;
}
