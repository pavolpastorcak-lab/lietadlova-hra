// Kontrola rozletenej cesty a nevyplateného úseku v save (volá ju save.normalize, aj pri obnove zálohy). Bez importov.
// Nikdy nevyhodí chybu: pokazený záznam je null a zvyšok postupu ostane. data = { planes, economy, destinations }.
//  trip = { route: [štart, …zastávky, cieľ], at (index mesta, kde lietadlo stojí), plane, passengers, smiles (z letiska, nevyplatené) }
//  due  = { from, to, passengers, smiles, stars } = odlietaný úsek, ktorý sa ešte nevyplatil
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const seats = (planes) => Math.max(0, ...planes.flatMap((p) => p.capacity.map((c) => c.value)));

export function cleanTrip(raw, state, { planes, economy, destinations }) {
  if (!isObj(raw)) return null;
  const { route, at, plane, passengers, smiles } = raw;
  if (!Array.isArray(route) || route.length < 3 || new Set(route).size !== route.length) return null;
  if (!route.every((id) => destinations.some((d) => d.id === id))) return null;
  if (!int(at, 0, route.length - 2) || route[at] !== state.location) return null;
  const own = planes.find((p) => p.id === plane);   // pravidlo ako routes.flyable (bez importov)
  if (route.slice(at + 1).some((id) => destinations.some((d) => d.id === id && (d.closed || (d.needs && !own?.[d.needs]))))) return null;
  if (!state.owned.includes(plane)) return null;
  if (!int(passengers, 1, seats(planes)) || !int(smiles, 0, economy.trip.maxSmiles)) return null;
  return { route: [...route], at, plane, passengers, smiles };
}

// Suché lietadlo na vode stáť nemôže (pokazený alebo upravený save): vyberie sa vlastnený hydroplán. Keď ho nemá,
// poloha je Bratislava a nevyplatený úsek i rozletená cesta sa prepíšu tak, aby platili odtiaľ (mince sa nemenia).
export function leaveWater(out, { planes, destinations }) {
  const from = out.location;
  const water = destinations.find((d) => d.id === from)?.needs;
  if (!water || planes.find((p) => p.id === out.activePlane)?.[water]) return;
  const able = planes.find((p) => p[water] && out.owned.includes(p.id));
  if (able) { out.activePlane = able.id; return; }
  out.location = 'bts';
  const { due, trip } = out;
  if (isObj(due) && due.to === from) out.due = { ...due, to: 'bts', from: due.from === 'bts' ? from : due.from };
  if (isObj(trip) && Array.isArray(trip.route) && trip.route[trip.at] === from) {
    out.trip = { ...trip, route: ['bts', ...trip.route.slice(trip.at + 1).filter((id) => id !== 'bts')], at: 0 };
  }
}

export function cleanDue(raw, state, { planes, economy, destinations }) {
  if (!isObj(raw)) return null;
  const { from, to, passengers, smiles, stars } = raw;
  if (to !== state.location || from === to || !destinations.some((d) => d.id === from)) return null;
  if (!int(passengers, 1, seats(planes)) || !int(smiles, 0, economy.trip.maxSmiles) || !int(stars, 0, economy.trip.maxStars)) return null;
  return { from, to, passengers, smiles, stars };
}
