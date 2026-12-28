import * as weather from '../../systems/weather.js';
import { fxCfg } from '../../ui/fx.js';
import { createWeatherFx } from '../../ui/weatherFx.js';

// Obraz a zvuk počasia počas letu: počasie odletu plynulo ustúpi a počasie cieľa nabehne (systems/weather.flightLevels), závoj,
// kvapky, sneh, sfx_rain a stmavnutie ďalekých mrakov (ui/weatherFx.js). Búrkové mraky (obtiažnosť) riadia pravidlá (rules.js).

/** Priebeh počasia trasy: { rains, snows, at(p) → { rain, snow } }. Spoločné pre 2D aj 3D let. */
export function flightWeather(flight, from, to) {
  const c = fxCfg().storm, wc = fxCfg().weather, w = c && flight.weather;
  const a = weather.at(from), b = weather.at(to);
  const o = {
    out: wc.flight.out,
    inFrom: b === 'rain' && w ? w.stormFrom : wc.flight.snowFrom,
    inLen: c.rampSec / flight.durationSec,
  };
  return { rains: a === 'rain' || b === 'rain', snows: a === 'snow' || b === 'snow', at: (p) => weather.flightLevels(a, b, p, o) };
}

export function createWeather(scene, flight, far, from, to) {
  const c = fxCfg().storm, wc = fxCfg().weather;
  const { rains, snows, at } = flightWeather(flight, from, to);
  const look = createWeatherFx(scene, { canRain: rains, canSnow: snows, veilDepth: c.rain.depth - 1 });
  const draw = (dt, p) => {
    const L = at(p);
    look.set(L.rain, L.snow);
    look.update(dt);
    if (!rains && !snows) return;
    if (L.rain >= L.snow) far.tint(L.rain, Number(c.farTint)); else far.tint(L.snow, Number(wc.snow.farTint));
  };
  draw(0, 0);   // prvý snímok = počasie odletu v plnej sile
  return { look, rains, update: draw };
}
