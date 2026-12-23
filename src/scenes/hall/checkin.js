// Check-in v hale: ťuk na cestujúceho → dostane letenku. Po `checkin.maxTaps` ťukoch dostanú letenky ostatní sami
// (ako scenes/airport/checkin.js, rovnaké dáta).
import * as data from '../../systems/data.js';
import { pickZone } from '../../three/hall/math.js';

export function checkin(h, done) {
  const cfg = data.get('airport').checkin || { maxTaps: 6, autoMs: 180 };
  const { people, time, timing } = h;
  let left = people.length, taps = 0, auto = false;

  const give = (i) => {
    people[i].ticket = 1;
    h.hop(i);
    if (--left === 0) time.delayedCall(timing.doneMs, done);
  };

  h.on('tap', (pt) => {
    if (auto) return;
    const at = h.toScreen(pt);
    const i = pickZone(h.personZones((k) => !people[k].ticket), at.x, at.y);
    if (i < 0) return;
    give(i);
    if (++taps >= cfg.maxTaps && left > 0) {
      auto = true;
      people.map((p, k) => k).filter((k) => !people[k].ticket)
        .forEach((k, n) => time.delayedCall((n + 1) * cfg.autoMs, () => give(k)));
    }
  });
}
