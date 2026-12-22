import * as weather from '../../systems/weather.js';
import { fxCfg } from '../../ui/fx.js';
import { createWeatherFx } from '../../ui/weatherFx.js';

// Počasie počas letu. Dve veci oddelene:
// 1) obtiažnosť (len trasy s flight.weather): po stormFrom sa počas rampSec (t) zapnú búrkové mraky cez
//    spawner.setStorm() a vtáky prestanú lietať. Žiadne blesky. Čísla: flights.weather + sprites.fx.storm.
// 2) obraz a zvuk (look): počasie odletu plynulo ustúpi a počasie cieľa nabehne (systems/weather.flightLevels),
//    závoj, kvapky, sneh, sfx_rain a stmavnutie ďalekých mrakov (ui/weatherFx.js).
export function createWeather(scene, flight, spawner, far, from, to) {
  const c = fxCfg().storm, wc = fxCfg().weather;
  const w = c && flight.weather;
  const a = weather.at(from), b = weather.at(to);
  const o = {
    out: wc.flight.out,
    inFrom: b === 'rain' && w ? w.stormFrom : wc.flight.snowFrom,
    inLen: c.rampSec / flight.durationSec,
  };
  const rains = a === 'rain' || b === 'rain', snows = a === 'snow' || b === 'snow';
  const look = createWeatherFx(scene, { canRain: rains, canSnow: snows, veilDepth: c.rain.depth - 1 });
  const draw = (dt, p) => {
    const L = weather.flightLevels(a, b, p, o);
    look.set(L.rain, L.snow);
    look.update(dt);
    if (!rains && !snows) return;
    if (L.rain >= L.snow) far.tint(L.rain, Number(c.farTint)); else far.tint(L.snow, Number(wc.snow.farTint));
  };
  draw(0, 0);   // prvý snímok = počasie odletu v plnej sile
  return {
    t: 0, look, rains,
    update(dt, elapsed) {
      if (w) {
        const t = this.t = Phaser.Math.Clamp((elapsed / flight.durationSec - w.stormFrom) * flight.durationSec / c.rampSec, 0, 1);
        spawner.setStorm(w, t);
      }
      draw(dt, elapsed / flight.durationSec);
    },
  };
}
