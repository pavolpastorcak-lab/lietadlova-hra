// Kontrola úrovne pilota a ozdôb v save (volá ju save.normalize a backup.sane). Bez importov, nikdy nevyhodí chybu.
//  pilot = { level: počet postupov, step: lety od posledného postupu }, decor = { druh: koľko kusov získal spolu }.
//  Neznámy druh ozdoby ostáva v save (album ho len neukáže).
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const whole = (v) => Number.isInteger(v) && v >= 0 && v <= 100000;   // väčšie číslo hra nezapíše
const some = (v) => whole(v) && v > 0;

/** Pokazené hodnoty sa nahradia nulou. */
export const cleanPilot = (raw) => ({ level: isObj(raw) && whole(raw.level) ? raw.level : 0, step: isObj(raw) && whole(raw.step) ? raw.step : 0 });

/** Pokazené kusy vypadnú, zvyšok ostane. */
export const cleanDecor = (raw) => Object.fromEntries(Object.entries(isObj(raw) ? raw : {}).filter(([, n]) => some(n)));

/** Sú záznamy také, aké hra sama zapisuje? (obnova zo zálohy nezmyselné odmietne) */
export const sanePilot = (raw) => isObj(raw) && whole(raw.level) && whole(raw.step);
export const saneDecor = (raw) => isObj(raw) && Object.values(raw).every(some);
