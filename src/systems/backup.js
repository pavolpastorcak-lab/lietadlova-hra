// Záloha a obnova postupu (rodičovský kútik). Bez DOM, overuje tests/backup.test.mjs.
// Obnova je jediná akcia, ktorá môže postup zničiť, preto:
//  - pred potvrdením sa nič nezapisuje (read() pracuje len v pamäti),
//  - dnešný stav sa najprv odloží do UNDO_KEY, save sa zapisuje ako posledný,
//  - pri chybe zápisu sa všetko vráti a po úspechu ostane zámok zápisov až do obnovenia stránky.
import * as save from './save.js';
import { KEY as PENDING_KEY } from './pending.js';   // rozrobený let: nezálohuje sa, obnova ho zmaže
import { saneAlbum } from './albumData.js';
import { sanePilot, saneDecor } from './pilotData.js';
import { saneBuild } from './buildData.js';

export const APP = 'lietadla';
export const BACKUP_VERSION = 1;
// Ďalšie kľúče hry, ktoré patria do zálohy (T2b a T2c). Ich zápisy musia rešpektovať save.writesLocked().
export const EXTRA_KEYS = ['lietadla.settings', 'lietadla.stats'];
export const UNDO_KEY = `${save.KEY}.pred-obnovou`;
export const LAST_KEY = 'lietadla.backup.last';
export const MAX_BYTES = 1024 * 1024;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => Number.isFinite(v) && v >= 0;
const pad = (n) => String(n).padStart(2, '0');

const get = (key) => localStorage.getItem(key);
const put = (key, value) => (value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value));
const readKeys = () => Object.fromEntries([save.KEY, ...EXTRA_KEYS].map((k) => [k, get(k)]));

// Súbor zálohy z dnešného stavu.
export function create(now = new Date()) {
  const extra = {};
  EXTRA_KEYS.forEach((k) => { const v = get(k); if (v !== null) extra[k] = v; });
  const file = { app: APP, backupVersion: BACKUP_VERSION, created: now.toISOString(), save: save.get(), extra };
  const name = `lietadla-zaloha-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
  return { name, text: JSON.stringify(file, null, 1) };
}

export function markSaved(now = new Date()) {
  try { put(LAST_KEY, now.toISOString()); } catch (e) { console.warn('[backup] dátum zálohy sa nezapísal', e); }
}

export function lastSaved() {
  try { return get(LAST_KEY); } catch { return null; }
}

// Hodnoty, ktoré hra sama nikdy nezapíše. load() ich kvôli starým save neprísni, obnova ich odmietne.
function sane(s) {
  const tiers = (p) => isObj(p) && ['capacity', 'range', 'engine']
    .every((k) => p[k] === undefined || (Number.isInteger(p[k]) && p[k] >= 0));
  return count(s.coins)
    && isObj(s.planes) && Object.values(s.planes).every(tiers)
    && (s.owned === undefined || Array.isArray(s.owned))
    && (s.bestStars === undefined || (isObj(s.bestStars) && Object.values(s.bestStars).every(count)))
    && (s.fuel === undefined || s.fuel === null || count(s.fuel))
    && (s.album === undefined || saneAlbum(s.album))
    && (s.pilot === undefined || sanePilot(s.pilot)) && (s.decor === undefined || saneDecor(s.decor))
    && (s.build === undefined || saneBuild(s.build))
    && (s.terminal === undefined || (Number.isInteger(s.terminal) && s.terminal >= 0));
}

// Overí obsah súboru. data = { planes, economy, destinations }. Nič nezapisuje.
// Vráti { ok: true, save, extra, created } alebo { ok: false, error: 'unreadable' | 'foreign' | 'newer' | 'damaged' }.
export function read(text, data) {
  const fail = (error) => ({ ok: false, error });
  let file;
  try { file = JSON.parse(text); } catch { return fail('unreadable'); }
  if (!isObj(file) || file.app !== APP) return fail('foreign');
  if (!Number.isInteger(file.backupVersion) || file.backupVersion < 1) return fail('damaged');
  if (file.backupVersion > BACKUP_VERSION) return fail('newer');
  const s = file.save;
  if (!isObj(s) || !Number.isInteger(s.saveVersion) || s.saveVersion < 1) return fail('damaged');
  if (s.saveVersion > save.SAVE_VERSION) return fail('newer');
  const extra = file.extra === undefined ? {} : file.extra;
  if (!sane(s) || !isObj(extra) || EXTRA_KEYS.some((k) => extra[k] !== undefined && typeof extra[k] !== 'string')) return fail('damaged');
  let normalized;
  try { normalized = save.normalize(s, data); } catch { return fail('damaged'); }
  return {
    ok: true,
    save: normalized,
    extra: Object.fromEntries(EXTRA_KEYS.filter((k) => extra[k] !== undefined).map((k) => [k, extra[k]])),
    created: Number.isNaN(Date.parse(file.created)) ? null : file.created,
  };
}

// Odložený stav { created, after, keys } alebo null. keys = surové hodnoty, null = kľúč vtedy nebol.
function slot(raw) {
  try {
    const u = JSON.parse(raw);
    return u && isObj(u.keys) && typeof u.keys[save.KEY] === 'string' ? u : null;
  } catch { return null; }
}

// Vráti kľúče do stavu pred pokusom (každý zvlášť, aby jedna chyba nezastavila ostatné).
function rollback(keys) {
  Object.entries(keys).forEach(([k, v]) => {
    try { put(k, v); } catch (e) { console.warn(`[backup] nepodarilo sa vrátiť ${k}`, e); }
  });
}

// Zapíše zálohu z read(). Po true ostáva zámok zapnutý: volajúci musí obnoviť stránku.
export function restore(parsed, now = new Date()) {
  save.lockWrites(true);
  let before = null;
  try {
    const current = readKeys();
    before = { ...current, [UNDO_KEY]: get(UNDO_KEY), [PENDING_KEY]: get(PENDING_KEY) };
    const next = JSON.stringify(parsed.save);
    // Ak sa od poslednej obnovy nehralo, odklad ostáva pôvodný: dve obnovy po sebe ho nezmažú.
    const prev = slot(before[UNDO_KEY]);
    const keep = prev && prev.after === current[save.KEY] ? prev : { created: now.toISOString(), keys: current };
    const text = JSON.stringify({ created: keep.created, after: next, keys: keep.keys });
    put(UNDO_KEY, text);
    if (get(UNDO_KEY) !== text) throw new Error('odklad sa nezapísal');
    Object.entries(parsed.extra).forEach(([k, v]) => put(k, v));
    put(PENDING_KEY, null);
    put(save.KEY, next);   // posledný zápis: dovtedy platí celý starý postup
    return true;
  } catch (e) {
    console.warn('[backup] obnova zlyhala, vraciam pôvodný stav', e);
    if (before) rollback(before);
    save.lockWrites(false);
    return false;
  }
}

// Odložený stav na zobrazenie: { created, save } alebo null, keď niet čo vrátiť.
export function undoInfo(data) {
  try {
    const u = slot(get(UNDO_KEY));
    return u ? { created: u.created, save: save.normalize(JSON.parse(u.keys[save.KEY]), data) } : null;
  } catch { return null; }
}

// „Vrátiť späť": odložený stav ↔ dnešný. Save sa zapisuje prvý, odklad posledný, takže sa nestratí ani jeden.
export function undo(now = new Date()) {
  save.lockWrites(true);
  let before = null, record = null;
  try {
    const u = slot(get(UNDO_KEY));
    if (!u) throw new Error('niet čo vrátiť');
    before = readKeys();
    record = get(PENDING_KEY);
    put(save.KEY, u.keys[save.KEY]);
    EXTRA_KEYS.forEach((k) => put(k, typeof u.keys[k] === 'string' ? u.keys[k] : null));
    put(PENDING_KEY, null);
    try { put(UNDO_KEY, JSON.stringify({ created: now.toISOString(), after: null, keys: before })); }
    catch (e) { console.warn('[backup] vrátený stav sa neodložil', e); }   // odklad ostal = práve vrátený stav
    return true;
  } catch (e) {
    console.warn('[backup] vrátenie zlyhalo', e);
    if (before) rollback({ ...before, [PENDING_KEY]: record });
    save.lockWrites(false);
    return false;
  }
}
