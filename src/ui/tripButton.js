// Tlačidlo rozletenej cesty na 3D letisku: nádrž (treba natankovať) alebo lietadlo (letíme ďalej), vedľa vlajka
// ďalšieho mesta a pri tankovaní hladina. Bez textu. Rozmery: data/port/game.json → hud.trip.
import { add, addIcon, frame, onTap } from './hudParts.js';
import { renderFlag } from './flagPaint.js';
import { dropCoins } from './coinFlight.js';

export const TRIP_CSS = `
.trip { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; display: none; }
.trip .press { position: absolute; border-radius: 50%; touch-action: none; }
.trip .press .icon { display: none; transform: scale(.8); opacity: .5; transition: transform .2s, opacity .2s; }
.trip.fuel .press .refuel, .trip.go .press .fly { display: block; }
.trip.ready .press .icon { transform: none; opacity: 1; }
.trip.ready .press { animation: tripGo var(--ms) ease-in-out infinite alternate; }
.trip .to { position: absolute; pointer-events: none; }
.trip .level { position: absolute; box-sizing: border-box; border: 4px solid; border-radius: 8px; overflow: hidden; pointer-events: none; }
.trip .level i { position: absolute; left: 0; right: 0; bottom: 0; }
.trip.go .level { display: none; }
@keyframes tripGo { to { transform: scale(var(--to)); } }`;

/** cfg = hud.trip, icons = data/icons.json, flags = data/flags.json → flags */
export function createTripButton(parent, icons, flags, cfg) {
  const { colors } = icons, { x, y, size, flag: F, bar: B } = cfg;
  const stage = add(parent, 'div', { className: 'trip' });
  const press = add(stage, 'div', { className: 'press' }, { left: `${x - size / 2}px`, top: `${y - size / 2}px`, width: `${size}px`, height: `${size}px` });
  press.style.setProperty('--to', cfg.pulse);
  press.style.setProperty('--ms', `${cfg.pulseMs}ms`);
  ['refuel', 'fly'].forEach((name) => addIcon(press, icons, name, size).classList.add(name));
  const level = add(stage, 'div', { className: 'level' }, { left: `${x + B.dx - B.w / 2}px`, top: `${y - B.h / 2}px`, width: `${B.w}px`, height: `${B.h}px`,
    background: colors.grayLight, borderColor: colors.grayDark });
  const fill = add(level, 'i', {}, { background: colors.orange });
  let act = null, city = null, picture = null;
  onTap(press, () => act?.(), () => stage.classList.contains('ready'));
  const place = () => {
    const f = frame();
    stage.style.transform = `translate(${f.x}px, ${f.y}px) scale(${f.k})`;
  };
  addEventListener('resize', place);

  return {
    stage, press,
    get state() { return !stage.style.display || stage.style.display === 'none' ? null : stage.classList.contains('go') ? 'go' : 'fuel'; },
    get ready() { return stage.classList.contains('ready'); },
    /** Ukáže tlačidlo; kým ho arm() neodomkne, je bledé a nereaguje (dvojťuk na nádrž nesmie odštartovať let). */
    show(state, flag, fn) {
      place();
      act = fn;
      if (flag !== city) {
        picture?.remove();
        picture = null;
        city = flag;
        if (flags[flag]) {
          picture = renderFlag(flags[flag], Math.round(F.w * Math.max(2, devicePixelRatio || 1)));
          picture.className = 'to';
          Object.assign(picture.style, { width: `${F.w}px`, height: `${F.w * 0.75}px`, left: `${x + F.dx - F.w / 2}px`, top: `${y - F.w * 0.375}px` });
          stage.appendChild(picture);
        }
      }
      stage.className = `trip ${state}`;
      stage.style.display = 'block';
    },
    arm() { stage.classList.add('ready'); },
    /** Počas tankovania nereaguje, ale ostane vidno. */
    lock() { stage.classList.remove('ready'); },
    /** Hladina 0..1; `need` = koľko treba na úsek (potom je zelená). */
    level(part, need) {
      fill.style.height = `${Math.min(1, Math.max(0, part)) * 100}%`;
      fill.style.background = part >= need ? colors.green : colors.orange;
    },
    hide() {
      act = null;
      stage.style.display = 'none';
      stage.classList.remove('ready');
      dropCoins(stage);
    },
  };
}
