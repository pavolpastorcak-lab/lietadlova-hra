// Stránka pre rodiča: HTML vrstva nad hrou. Kým je otvorená, scéna stojí a neberie dotyky.
// Obsah je stĺpec sekcií; každá = funkcia(page) v samostatnom module, ktorá vráti <section>.
import { h, CSS } from './kit.js';
import { playSection } from './playSection.js';
import { restSection } from './restSection.js';
import { volumeSection } from './volumeSection.js';
import { backupSection } from './backupSection.js';
import * as stats from '../../systems/stats.js';

const SECTIONS = [playSection, restSection, volumeSection, backupSection];

export function openParentPage(scene) {
  if (document.getElementById('parent-page')) return;
  if (!document.getElementById('parent-style')) document.head.append(h('style', { id: 'parent-style' }, CSS));
  scene.scene.pause();
  stats.flush(Date.now());   // prehľad aj záloha majú aktuálne čísla

  const closing = [], locking = [];
  const close = () => { closing.forEach((fn) => fn()); root.remove(); scene.scene.resume(); };
  const back = h('button', { type: 'button', id: 'parent-close', onclick: close }, 'Späť do hry');
  // lockClose: po obnove zálohy sa smie pokračovať len obnovením stránky.
  // onClose / onLock: sekcia sa dozvie o zatvorení stránky a o zámku po obnove.
  const page = {
    lockClose: () => { back.hidden = true; locking.forEach((fn) => fn()); },
    onClose: (fn) => closing.push(fn),
    onLock: (fn) => locking.push(fn),
  };
  const root = h('div', { id: 'parent-page' },
    h('div', { class: 'page' },
      h('header', {}, h('h1', {}, 'Pre rodiča'), back),
      ...SECTIONS.map((build) => build(page))));
  document.body.append(root);
}
