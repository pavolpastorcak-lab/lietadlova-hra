// Sekcia „Hranie": dnes, posledných 7 dní (stĺpce), spolu a navštívené miesta. Logika je v systems/stats.js.
import { h } from './kit.js';
import * as data from '../../systems/data.js';
import * as save from '../../systems/save.js';
import * as stats from '../../systems/stats.js';

const DAYS = ['Ne', 'Po', 'Ut', 'St', 'Št', 'Pi', 'So'];

const flights = (n) => `${n} ${n === 1 ? 'let' : n >= 2 && n <= 4 ? 'lety' : 'letov'}`;
const minutes = (sec) => {
  if (sec > 0 && sec < 60) return 'pod 1 min';
  const m = Math.floor(sec / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};
const line = (id, text) => h('p', { id }, text);

export function playSection() {
  const s = stats.summary(Date.now());
  const places = stats.visited(save.get(), data.get('destinations'));
  const max = Math.max(60, ...s.week.map((d) => d.sec));
  const [y, m, d] = s.since.split('-').map(Number);

  const bar = (day, i) => h('div', { class: 'bar' },
    h('span', {}, `${Math.floor(day.sec / 60)} min`),
    h('div', { class: 'col' }, h('i', { style: `height: ${Math.round((100 * day.sec) / max)}%` })),
    h('strong', {}, i === 6 ? 'dnes' : DAYS[day.date.getDay()]),
    h('span', { class: 'note' }, flights(day.flights)));

  return h('section', { id: 'play' }, h('h2', {}, 'Hranie'),
    line('play-today', `Dnes: ${flights(s.today.flights)}, ${minutes(s.today.sec)}`),
    h('div', { class: 'bars' }, ...s.week.map(bar)),
    line('play-week', `Za 7 dní: ${flights(s.sum.flights)}, ${minutes(s.sum.sec)}`),
    line('play-total', `Spolu: ${flights(s.total.flights)}, ${minutes(s.total.sec)}`),
    line('play-places', `Navštívené miesta: ${places.count} z ${places.total}`),
    h('p', { class: 'note' }, `Počíta sa od ${d}. ${m}. ${y}`));
}
