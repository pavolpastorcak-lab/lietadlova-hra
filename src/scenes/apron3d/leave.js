// Pohyb vozidiel pri uvoľňovaní (C1), čisté výpočty bez Three: odchod za okraj plochy, kde sa vozidlo stratí,
// náraz zablokovaného a zdržanie odchodu, aby sa dve vozidlá na obraze nikdy nestretli.
import { boxes, poseAt } from '../../three/apron/math.js';

const STEP = 0.025;       // krok kontroly stretnutia (s)
const WAIT = 0.12;        // o koľko sa posúva začiatok, kým dráha nie je voľná

/** Prejdená dráha (m) po t sekundách od začiatku: rozbeh a potom stála rýchlosť. */
export function travelled(drive, t) {
  if (t <= 0) return 0;
  const up = drive.speed / drive.accel;
  return t < up ? 0.5 * drive.accel * t * t : 0.5 * drive.accel * up * up + drive.speed * (t - up);
}

function timeFor(drive, d) {
  const up = drive.speed / drive.accel, ramp = 0.5 * drive.accel * up * up;
  return d < ramp ? Math.sqrt((2 * Math.max(0, d)) / drive.accel) : up + (d - ramp) / drive.speed;
}

/** Odchod vozidla (lay z math.layout) z plochy n×n: kde je hranica, po ktorej sa dieliky stratia, a trvanie. */
export function departure(cfg, lay, n) {
  const { place, drive } = cfg, [dx, dy] = lay.forward, head = lay.parts[0];
  const front = poseAt(lay.line, head.s + head.l / 2);
  const half = (n * place.cell) / 2;
  const edge = (dx ? (place.x + dx * half - front.x) * dx : (place.z + dy * half - front.z) * dy);
  const past = (dy > 0 ? drive.beyondSouth : drive.beyond) * place.cell;
  const gate = head.s + head.l / 2 + edge + past;   // poloha hranice na čiare
  const reach = lay.parts.map((p) => gate - p.s - p.l / 2);
  return { lay, drive, gate, reach, duration: timeFor(drive, Math.max(...reach)) + drive.shrinkSec, start: 0 };
}

/** Kvádre dielikov v čase t od začiatku odchodu; scale 1 = celé, 0 = už preč. */
export function framesAt(dep, t) {
  const { lay, drive, gate, reach } = dep, d = travelled(drive, t);
  return lay.parts.map((p, i) => {
    if (d < reach[i]) return { ...poseAt(lay.line, p.s + d), l: p.l, w: p.w, h: p.h, type: p.type, scale: 1 };
    const k = Math.max(0, 1 - (t - timeFor(drive, reach[i])) / drive.shrinkSec);
    return { ...poseAt(lay.line, gate - (p.l / 2) * k), l: p.l * k, w: p.w * k, h: p.h * k, type: p.type, scale: k };
  });
}

/** Posun zablokovaného: k prekážke a späť. gap = voľné políčka pred ním. */
export function bumpAt(cfg, gap, t) {
  const { bumpSec, bumpMax } = cfg.drive;
  if (t <= 0 || t >= bumpSec) return 0;
  return Math.min(bumpMax, gap * cfg.place.cell + 0.3) * Math.sin((Math.PI * t) / bumpSec);
}

// Prekrývajú sa dva natočené obdĺžniky na zemi? (oddeľujúce osi), margin zmenší oba.
export function overlap(a, b, margin = 0) {
  const axes = (r) => [[Math.sin(r.ry), Math.cos(r.ry)], [Math.cos(r.ry), -Math.sin(r.ry)]];
  const half = (r, [x, z]) => {
    const [f, s] = axes(r);
    return Math.max(0, r.l - margin) / 2 * Math.abs(f[0] * x + f[1] * z) + Math.max(0, r.w - margin) / 2 * Math.abs(s[0] * x + s[1] * z);
  };
  return [...axes(a), ...axes(b)].every((u) => Math.abs((b.x - a.x) * u[0] + (b.z - a.z) * u[1]) < half(a, u) + half(b, u));
}

// Kde sú dieliky odchodu v čase `now` hodín hry (pred začiatkom stojí na mieste, po konci už nič).
const at = (dep, now) => (now - dep.start >= dep.duration ? [] : framesAt(dep, Math.max(0, now - dep.start)).filter((b) => b.scale > 0));

/** Nastaví začiatok odchodu `dep` tak, aby sa cestou nestretol so žiadnym z bežiacich `others`. */
export function schedule(cfg, dep, others, now) {
  for (let wait = 0; wait < 12; wait += WAIT) {
    dep.start = now + wait;
    const end = Math.max(dep.start + dep.duration, ...others.map((o) => o.start + o.duration));
    let clash = false;
    for (let t = now; t < end && !clash; t += STEP) {
      const mine = at(dep, t);
      clash = others.some((o) => at(o, t).some((b) => mine.some((a) => overlap(a, b, cfg.drive.margin))));
    }
    if (!clash) return dep;
  }
  return dep;
}

/** Stojace dieliky vozidla (zhodné s math.boxes pri d = 0), pre Node test. */
export const standing = (lay) => boxes(lay).map((b) => ({ ...b, scale: 1 }));
