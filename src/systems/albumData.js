// Kontrola albumu suvenírov v save (volá ju save.normalize a backup.sane). Bez importov, nikdy nevyhodí chybu.
//  album = { visits: { mesto: počet návštev } }. Neznáme mesto ostáva v save (album ho len neukáže).
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const counts = (v) => Number.isInteger(v) && v > 0;

/** Pokazené hodnoty vypadnú, zvyšok ostane. */
export function cleanAlbum(raw) {
  const visits = isObj(raw) && isObj(raw.visits) ? raw.visits : {};
  return { visits: Object.fromEntries(Object.entries(visits).filter(([, n]) => counts(n))) };
}

/** Je záznam taký, aký hra sama zapisuje? (obnova zo zálohy nezmyselný odmietne) */
export const saneAlbum = (raw) => isObj(raw) && isObj(raw.visits) && Object.values(raw.visits).every(counts);
