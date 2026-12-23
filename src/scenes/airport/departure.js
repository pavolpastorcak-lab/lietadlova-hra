// Kam vedie odbavenie. Výsledok [scéna, argumenty] pre fx.go; používa letisko, mapa aj terminál na 3D letisku.
import * as data from '../../systems/data.js';
import * as pending from '../../systems/pending.js';
import * as trip from '../../systems/trip.js';
import { pickLevel } from '../apron/pick.js';

// Po poslednej stanici: hádanka, ak ju trasa má, inak rovno vzlet. args = { from, to, passengers, smiles }.
export function departure(args) {
  const level = pickLevel(args.from, args.to);
  return level ? ['Apron', { level, next: 'Takeoff', args }] : ['Takeoff', args];
}

// Rozrobený let (systems/pending.js): chýbajú stanice → odbavenie, inak to, čo ide po ňom.
export function resume({ from, to, done, capacity, smiles, route }) {
  const args = { from, to, ...(route && { route }) };
  if (done.length < data.get('airport').stations.length) return ['Airport', args];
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
  return ['Airport', { from: route[0], to: route[1], ...(route.length > 2 && { route }) }];
}
