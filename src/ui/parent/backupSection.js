// Sekcia „Záloha postupu": uloženie do súboru, obnova zo súboru a „Vrátiť späť". Logika je v systems/backup.js.
import { h } from './kit.js';
import * as backup from '../../systems/backup.js';
import * as data from '../../systems/data.js';
import * as save from '../../systems/save.js';

const UNCHANGED = 'V hre sa nič nezmenilo.';
const ERRORS = {
  unreadable: 'Súbor sa nedá prečítať.',
  foreign: 'Toto nie je záloha z hry Lietadlá.',
  newer: 'Záloha je z novšej verzie hry, najprv aktualizuj hru.',
  damaged: 'Záloha je poškodená.',
  write: 'Tablet nedovolil zapísať.',
};

const gameData = () => ({ planes: data.get('planes'), economy: data.get('economy'), destinations: data.get('destinations') });

function date(iso, withTime = false) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return 'neznámy';
  const day = `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`;
  return withTime ? `${day} o ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : day;
}

// Riadky súhrnu jedného stavu hry: mince, lietadlá, miesto. Neznáme id sa ukáže tak, ako je.
function facts(s) {
  const names = (data.get('parent') || {}).planeNames || {};
  const planes = s.owned.map((id) => names[id] || id);
  const place = data.destination(s.location);
  return [String(s.coins), `${planes.length}: ${planes.join(', ')}`, place ? place.name : s.location];
}

const table = (heads, rows) => h('table', {},
  h('tr', {}, h('th', {}), ...heads.map((t) => h('th', {}, t))),
  ...rows.map(([label, ...cells]) => h('tr', {}, h('th', {}, label), ...cells.map((c) => h('td', {}, c)))));

const button = (id, text, onclick, main = false) => h('button', { type: 'button', id, class: main && 'main', onclick }, text);

export function backupSection(page) {
  const box = h('section', { id: 'backup' });
  // Sekcia je na konci dlhej stránky: po zmene obsahu (súhrn, hláška) sa sama ukáže celá.
  const show = (...parts) => {
    box.replaceChildren(h('h2', {}, 'Záloha postupu'), ...parts.filter(Boolean));
    if (box.isConnected) box.scrollIntoView({ block: 'nearest' });
  };

  function home(message, bad = false) {
    // Bez accept: Android niekedy .json zašedne. O platnosti rozhoduje kontrola obsahu.
    const input = h('input', { type: 'file', id: 'backup-file', hidden: 'hidden', onchange: () => pick(input) });
    const undo = backup.undoInfo(gameData());
    const last = backup.lastSaved();
    show(
      h('p', {}, `Posledná záloha: ${last ? date(last) : 'zatiaľ žiadna'}`),
      h('div', { class: 'row' },
        button('backup-save', 'Uložiť zálohu', saveFile, true),
        button('backup-load', 'Obnoviť zo súboru', () => input.click())),
      input,
      message && h('p', { class: bad ? 'msg bad' : 'msg', id: 'backup-msg' }, message),
      undo && h('div', { class: 'row' }, button('backup-undo', 'Vrátiť späť', () => confirmUndo(undo))),
      undo && h('p', { class: 'note' }, `Stav spred obnovy ${date(undo.created, true)}`),
    );
  }

  const failed = (key) => home(`${ERRORS[key]} ${UNCHANGED}`, true);

  function saveFile() {
    try {
      const file = backup.create();
      const url = URL.createObjectURL(new Blob([file.text], { type: 'application/json' }));
      const link = h('a', { href: url, download: file.name, hidden: 'hidden' });
      document.body.append(link);
      link.click();
      setTimeout(() => { link.remove(); URL.revokeObjectURL(url); }, 60000);   // neskoro: tablet si súbor ešte číta
      backup.markSaved();
      home(`Súbor ${file.name} by mal byť v Stiahnutých súboroch.`);
    } catch (e) {
      console.warn('[backup] uloženie zlyhalo', e);
      home('Zálohu sa nepodarilo uložiť.', true);
    }
  }

  async function pick(input) {
    const file = input.files[0];
    input.value = '';   // ten istý súbor sa dá vybrať aj druhýkrát
    if (!file) return;
    if (file.size > backup.MAX_BYTES) { failed('foreign'); return; }
    let text;
    try { text = await file.text(); } catch { failed('unreadable'); return; }
    const res = backup.read(text, gameData());
    if (res.ok) confirmRestore(res); else failed(res.error);
  }

  function confirmRestore(res) {
    const now = facts(save.get()), then = facts(res.save);
    show(
      table(['Teraz v hre', 'V zálohe'], [
        ['Mince', now[0], then[0]], ['Lietadlá', now[1], then[1]], ['Miesto', now[2], then[2]],
        ['Dátum zálohy', '—', date(res.created)]]),
      h('p', {}, 'Dnešný postup sa nahradí. Odloží sa a dá sa vrátiť.'),
      h('div', { class: 'row' },
        button('backup-cancel', 'Zrušiť', () => home()),
        button('backup-confirm', 'Obnoviť', () => (backup.restore(res) ? done('Hotovo, postup je obnovený.') : failed('write')), true)),
    );
  }

  function confirmUndo(undo) {
    const now = facts(save.get()), then = facts(undo.save);
    show(
      table(['Teraz v hre', 'Po vrátení'], [
        ['Mince', now[0], then[0]], ['Lietadlá', now[1], then[1]], ['Miesto', now[2], then[2]],
        ['Stav z', 'dnešok', date(undo.created, true)]]),
      h('p', {}, 'Dnešný postup sa odloží a dá sa znova vrátiť.'),
      h('div', { class: 'row' },
        button('backup-cancel', 'Zrušiť', () => home()),
        button('backup-confirm', 'Vrátiť', () => (backup.undo() ? done('Hotovo, stav je vrátený.') : failed('write')), true)),
    );
  }

  // Hra má v pamäti ešte starý postup (zápisy sú zamknuté), pokračuje sa len obnovením stránky.
  function done(message) {
    page.lockClose();
    show(h('p', { class: 'msg', id: 'backup-msg' }, message),
      h('div', { class: 'row' }, button('backup-reload', 'Zobraziť hru', () => location.reload(), true)));
  }

  home();
  return box;
}
