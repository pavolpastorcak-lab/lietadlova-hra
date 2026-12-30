// Kontrola albumu suvenírov v save (volá ju save.normalize a backup.sane). Bez importov, nikdy nevyhodí chybu.
//  album = { visits: { mesto: počet návštev }, kept: { mesto: získaný stupeň 1–3 } }. Neznáme mesto ostáva v save.
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const counts = (v) => Number.isInteger(v) && v > 0;
const tiers = (v) => Number.isInteger(v) && v >= 1 && v <= 3;
const pick = (raw, ok) => Object.fromEntries(Object.entries(isObj(raw) ? raw : {}).filter(([, v]) => ok(v)));

/** Pokazené hodnoty vypadnú, zvyšok ostane. */
export const cleanAlbum = (raw) => ({ visits: pick(raw?.visits, counts), kept: pick(raw?.kept, tiers) });

/** Je záznam taký, aký hra sama zapisuje? (obnova zo zálohy nezmyselný odmietne) Zálohy do save 9 `kept` nemajú. */
export const saneAlbum = (raw) => isObj(raw) && isObj(raw.visits) && Object.values(raw.visits).every(counts)
  && (raw.kept === undefined || (isObj(raw.kept) && Object.values(raw.kept).every(tiers)));

// Prahy, podľa ktorých sa stupne počítali do save 9. Napevno: migrácia ich potrebuje aj po zmene dát.
const SAVE9 = [1, 3, 6];

/** Migrácia 9 → 10: zapamätá stupne, ktoré dieťa malo pred zvýšením prahov. */
export function keepOld(raw) {
  const album = cleanAlbum(raw);
  for (const [city, n] of Object.entries(album.visits)) album.kept[city] = Math.max(album.kept[city] || 0, SAVE9.filter((t) => n >= t).length);
  return album;
}
