// Sekcia „Hlasitosť": posuvníky pre hlasy a pre efekty s motorom (sfx_*). Ťahanie mení hlasitosť hneď,
// pustenie ju uloží a zahrá krátku ukážku (kľúče v data/parent.json → preview).
import { h } from './kit.js';
import * as audio from '../../systems/audio.js';
import * as data from '../../systems/data.js';
import * as settings from '../../systems/settings.js';

const ROWS = [['voice', 'Hlasy'], ['sfx', 'Zvuky a motor']];

export function volumeSection(page) {
  const preview = data.get('parent').preview;
  const saved = settings.volume();
  let stop = null;                               // stíši bežiacu ukážku
  const silence = () => { if (stop) stop(); stop = null; };
  const inputs = [];

  const rows = ROWS.map(([kind, label]) => {
    const id = `volume-${kind}`;
    const percent = Math.round(saved[kind] * 100);
    const output = h('output', { for: id }, `${percent} %`);
    const input = h('input', {
      type: 'range', id, min: '0', max: '100', step: '1', value: String(percent),
      oninput: () => {
        output.textContent = `${input.value} %`;
        audio.setMasterVolumes({ [kind]: input.value / 100 });
      },
      onchange: () => {
        settings.setVolume(kind, input.value / 100);
        silence();
        stop = audio.sample(preview[kind]);
      },
    });
    inputs.push(input);
    return h('div', { class: 'slider' }, h('label', { for: id }, label), input, output);
  });

  page.onClose(silence);
  // Po obnove zálohy sa už nič nezapisuje, posuvníky by klamali.
  page.onLock(() => { silence(); inputs.forEach((i) => { i.disabled = true; }); });
  return h('section', { id: 'volume' }, h('h2', {}, 'Hlasitosť'), ...rows);
}
