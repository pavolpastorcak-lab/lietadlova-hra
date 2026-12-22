// Sekcia „Prestávka": po koľkých letoch a na ako dlho. Ponuka je v data/parent.json → rest.
// Vybrané tlačidlo má okrem farby aj fajku a hrubý rám.
import { h } from './kit.js';
import * as data from '../../systems/data.js';
import * as rest from '../../systems/rest.js';
import * as settings from '../../systems/settings.js';

export function restSection(page) {
  const opts = data.get('parent').rest;
  const choices = [];

  function refresh() {
    const now = settings.rest();
    choices.forEach(({ el, field, value, text }) => {
      const on = now[field] === value;
      el.setAttribute('aria-pressed', String(on));
      el.textContent = on ? `✓ ${text}` : text;
    });
  }

  const choice = (field, value, text) => {
    const el = h('button', {
      type: 'button', id: `rest-${field}-${value}`,
      onclick: () => {
        settings.setRest({ [field]: value });
        rest.beat(Date.now());   // zmena hneď vynuluje počítadlo, vypnutie zruší prestávku
        refresh();
      },
    });
    choices.push({ el, field, value, text });
    return el;
  };

  const section = h('section', { id: 'rest' },
    h('h2', {}, 'Prestávka'),
    h('p', {}, 'Po dolietaní sa na mape ukáže spiace lietadlo. Nič sa nestráca.'),
    h('h3', {}, 'Po koľkých letoch'),
    h('div', { class: 'row choice' }, choice('after', 0, 'Vypnutá'), ...opts.after.map((n) => choice('after', n, `po ${n} letoch`))),
    h('h3', {}, 'Na ako dlho'),
    h('div', { class: 'row choice' }, ...opts.minutes.map((n) => choice('minutes', n, `${n} minút`))),
    h('p', { class: 'note' }, 'Skôr ju skončíte podržaním prsta 3 sekundy vpravo hore, kde sú na mape mince.'));

  // Po obnove zálohy sa už nič nezapisuje.
  page.onLock(() => choices.forEach(({ el }) => { el.disabled = true; }));
  refresh();
  return section;
}
