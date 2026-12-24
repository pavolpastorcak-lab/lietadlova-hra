// Kam vedie odbavenie. Výsledok [scéna, argumenty] pre fx.go; používa letisko, mapa aj terminál na 3D letisku.
import * as data from '../../systems/data.js';
import * as pending from '../../systems/pending.js';
import * as trip from '../../systems/trip.js';
import * as hall from '../../systems/hall.js';
import * as clear from '../../systems/clear.js';
import { pickLevel } from '../apron/pick.js';

// Odbavenie od stanice č. done: v novej 3D scéne, ak ju tá stanica má (systems/hall.js), inak na letisku zboku.
export const station = (args, done = 0) => [hall.sceneFor(done) || 'Airport', args];

// Záznam tohto letu (rovnaké odkiaľ, kam aj zastávky), inak nový: tým sa zruší rozletená cesta. Bez trasy (test z URL)
// sa nič nepamätá. args.carry = záznam, ktorý nesie hala: platí len vtedy, keď má viac hotových staníc než uložený
// (zápis do úložiska zlyhal).
export function openRecord(args) {
  if (!args || !args.from || !args.to) return null;
  const same = (r) => !!r && r.from === args.from && r.to === args.to && String(r.route) === String(args.route);
  const stored = pending.read();
  const carried = args.carry ? pending.check(args.carry) : null;
  if (same(carried) && carried.done.length > (same(stored) ? stored.done.length : 0)) { pending.write(carried); return carried; }
  if (same(stored)) return stored;
  trip.drop();
  return pending.start(args.from, args.to, args.route);
}

// Po poslednej stanici: hádanka, ak ju trasa má (v 3D na letisku, systems/clear.js, inak 2D), inak rovno vzlet.
// args = { from, to, passengers, smiles }.
export function departure(args) {
  const level = pickLevel(args.from, args.to);
  if (!level) return ['Takeoff', args];
  return clear.ready() ? ['Apron3d', args] : ['Apron', { level, next: 'Takeoff', args }];
}

// Rozrobený let (systems/pending.js): chýbajú stanice → odbavenie, inak to, čo ide po ňom.
export function resume({ from, to, done, capacity, smiles, route }) {
  const args = { from, to, ...(route && { route }) };
  if (done.length < data.get('airport').stations.length) return station(args, done.length);
  return departure({ ...args, passengers: capacity, smiles });
}

// Rozrobený let alebo null (neplatný sa zahodí). Rozletená cesta má prednosť: cestujúci už sedia v lietadle.
export function waiting() {
  if (!trip.current()) return pending.read();
  pending.clear();
  return null;
}

// Potvrdený cieľ (glóbus aj mapa), route = [štart, …zastávky, cieľ]. Cieľ alebo najbližšia zastávka rozletenej cesty
// v nej pokračuje rovno vzletom, rozrobené odbavenie s tou istou trasou pokračuje, inak sa začne nové.
export function begin(route) {
  const next = trip.leg(route[route.length - 1]);
  if (next) return ['Takeoff', next];
  const rec = pending.read();
  if (rec && (rec.route || [rec.from, rec.to]).join() === route.join()) return resume(rec);
  return station({ from: route[0], to: route[1], ...(route.length > 2 && { route }) });
}
