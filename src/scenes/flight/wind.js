import { fxCfg } from '../../ui/fx.js';

// Čiary vetra v 2D lete (poryvy a ich vplyv na lietadlo sú v gusts.js). Čísla: sprites.fx.wind.
export function createWindLines(scene, flight) {
  const c = fxCfg().wind;
  if (!flight.wind || !c) return { draw() {}, stop() {} };
  const W = scene.scale.width, H = scene.scale.height;
  const g = scene.add.graphics().setDepth(c.depth);
  const streaks = Array.from({ length: c.lines }, () => ({
    x: Math.random() * W, y: Math.random() * H, len: c.len[0] + Math.random() * (c.len[1] - c.len[0]),
  }));
  let done = false, drawn = false;

  const self = {
    /** show = { alpha, dir } z pravidiel, alebo null = bez čiar. */
    draw(dt, show) {
      if (done) return;
      if (!show) { if (drawn) { g.clear(); drawn = false; } return; }
      const { alpha, dir } = show;
      g.clear().lineStyle(c.w, Number(c.color), c.alpha * alpha);
      streaks.forEach((s) => {
        s.y += dir * c.speed * dt;
        if (dir < 0 && s.y < -s.len) { s.y = H + s.len; s.x = Math.random() * W; }
        if (dir > 0 && s.y > H + s.len) { s.y = -s.len; s.x = Math.random() * W; }
        g.lineBetween(s.x, s.y, s.x, s.y - dir * s.len);
      });
      drawn = true;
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
