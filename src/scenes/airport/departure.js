// Kam vedie odbavenie. Výsledok [scéna, argumenty] pre fx.go; používa letisko, mapa aj terminál na 3D letisku.
import * as data from '../../systems/data.js';
import { pickLevel } from '../apron/pick.js';

// Po poslednej stanici: hádanka, ak ju trasa má, inak rovno vzlet. args = { from, to, passengers, smiles }.
export function departure(args) {
  const level = pickLevel(args.from, args.to);
  return level ? ['Apron', { level, next: 'Takeoff', args }] : ['Takeoff', args];
}

// Rozrobený let (systems/pending.js): chýbajú stanice → odbavenie, inak to, čo ide po ňom.
export function resume({ from, to, done, capacity, smiles }) {
  if (done.length < data.get('airport').stations.length) return ['Airport', { from, to }];
  return departure({ from, to, passengers: capacity, smiles });
}
