// Zlyhané načítanie: kedy má scenár hneď skončiť a kedy sa smie raz zopakovať.

export const NO_BUFFER = 'net::ERR_NO_BUFFER_SPACE';   // prechodný výpadok siete Windows
const GAME_FILE = /\/(src\/.+\.js|vendor\/.+\.js|data\/.+\.json)$/;

// outage = výpadok siete Windows na vlastnom serveri (jediné, čo sa opakuje).
export class LoadFail extends Error {
  constructor(message, outage = false) { super(message); this.outage = outage; }
}

// url = čo zlyhalo, why = chyba alebo HTTP kód, base = adresa hry, own = server spustil robot,
// type = druh požiadavky z DevTools. Vráti LoadFail, alebo null (hra to smie prežiť: sprite, mp3…).
export function loadFail(url, why, { base, own, type }) {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (u.origin !== new URL(base).origin) return null;
  if (own && u.hostname === '127.0.0.1' && why.includes(NO_BUFFER)) return new LoadFail(`sieť Windows: ${NO_BUFFER} ${url}`, true);
  if (type === 'Document' || GAME_FILE.test(u.pathname)) return new LoadFail(`nenačítal sa súbor hry (${why}): ${url}`);
  return null;
}
