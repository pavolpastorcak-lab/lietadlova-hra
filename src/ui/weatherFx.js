import * as audio from '../systems/audio.js';
import * as data from '../systems/data.js';
import { fxCfg } from './fx.js';
import { addSprite, role } from '../systems/sprites.js';
import { addSnow } from './snow.js';

// Jediné kreslenie dažďa a snehu pre vzlet, let, pristátie a Landing (P1).
// Dážď: tmavší závoj, voliteľné sivé mraky, kvapky (jeden Graphics) a slučka sfx_rain. Čísla: sprites.fx.storm.
// Sneh: ľahký sivý závoj pod vločkami a vločky (ui/snow.js). Čísla: sprites.fx.weather.snow a fx.season.xmas.snow.
// o = { rain, snow (sila 0..1 na začiatku), canRain, canSnow (či scéna môže dážď/sneh vôbec mať),
//       veil (false = bez závojov), veilDepth (závoj dažďa), dropDepth, flakeDepth, volume (násobok hlasitosti dažďa),
//       clouds [{x,y,w}], cloudDepth, cloudK (0..1 viditeľnosť mrakov, dá sa tweenovať) }
// Vráti { rain, snow, cloudK, flakes (vločky alebo null), set(rain, snow), update(dt), stop() }.
export function createWeatherFx(scene, o = {}) {
  const canRain = o.canRain ?? o.rain > 0, canSnow = o.canSnow ?? o.snow > 0;
  const storm = fxCfg().storm, W = scene.scale.width, H = scene.scale.height;
  const objs = [], clouds = [];
  let rainVeil = null, snowVeil = null, g = null, loop = null, done = false;
  const r = storm && storm.rain;
  const veil = (color, depth) => {
    const v = scene.add.rectangle(W / 2, H / 2, W, H, Number(color), 0).setDepth(depth);
    objs.push(v);
    return v;
  };
  let drops = [], dx = 0, dy = 0, rainVol = 0;
  if (canRain && r) {
    if (o.veil !== false) rainVeil = veil(storm.veilColor, o.veilDepth ?? r.depth - 1);
    const cloudKey = role('stormCloud') || (role('cloud') || [])[0];
    for (const c of o.clouds || []) {
      const obj = addSprite(scene, cloudKey, c.x, c.y, { w: c.w }) || scene.add.ellipse(c.x, c.y, c.w, c.w * 0.4, Number(storm.farTint));
      obj.setDepth(o.cloudDepth ?? 0.5).setTint?.(Number(storm.farTint));
      clouds.push(obj);
      objs.push(obj);
    }
    g = scene.add.graphics().setDepth(o.dropDepth ?? r.depth);
    objs.push(g);
    drops = Array.from({ length: r.max }, () => ({ x: Math.random() * (W + 200), y: Math.random() * H }));
    const speed = Math.hypot(r.vx, r.vy);
    dx = r.vx / speed * r.len; dy = r.vy / speed * r.len;   // šikmo dole a doľava
    rainVol = (((data.get('voice') || {}).sfx_rain || {}).volume ?? 0.5) * (o.volume ?? 1);
    audio.preload(['sfx_rain']);
  }
  const sc = (fxCfg().weather || {}).snow;
  let flakes = null;
  if (canSnow && sc) {
    if (o.veil !== false) snowVeil = veil(sc.veilColor, sc.veilDepth);
    flakes = addSnow(scene, { depth: o.flakeDepth });
  }

  const applyClouds = () => clouds.forEach((c) => c.setAlpha(self.rain * self.cloudK));
  const self = {
    rain: 0, snow: 0, cloudK: o.cloudK ?? 1, flakes, drops: 0,
    get sounding() { return !!loop; },
    set(rain, snow) {
      if (done) return;
      self.rain = canRain ? rain : 0;
      self.snow = canSnow ? snow : 0;
      if (rainVeil) rainVeil.setFillStyle(Number(storm.veilColor), storm.veilAlpha * self.rain);
      if (snowVeil) snowVeil.setFillStyle(Number(sc.veilColor), sc.veilAlpha * self.snow);
      if (flakes) flakes.setLevel(self.snow);
      if (self.rain > 0 && !loop) loop = audio.loop('sfx_rain');
      if (self.rain <= 0 && loop) { loop.stop(); loop = null; }
      if (loop) loop.setVolume(rainVol * self.rain);
      applyClouds();
    },
    update(dt) {
      if (done) return;
      if (flakes) flakes.update(dt);
      applyClouds();
      if (!g) return;
      const n = self.drops = Math.ceil(r.max * self.rain);
      g.clear().lineStyle(r.w, Number(r.color), r.alpha);
      for (let i = 0; i < n; i++) {
        const d = drops[i];
        d.x += r.vx * dt; d.y += r.vy * dt;
        if (d.y > H + r.len || d.x < -r.len) { d.x = Math.random() * (W + 200); d.y = -r.len; }
        g.lineBetween(d.x, d.y, d.x + dx, d.y + dy);
      }
    },
    stop() {
      if (done) return;
      done = true;
      if (loop) { loop.stop(); loop = null; }
      if (flakes) flakes.stop();
      objs.forEach((x) => x.destroy());
    },
  };
  self.set(o.rain || 0, o.snow || 0);
  self.update(0);
  scene.events.once('shutdown', () => self.stop());
  return self;
}
