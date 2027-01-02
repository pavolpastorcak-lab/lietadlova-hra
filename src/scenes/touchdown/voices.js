// Hlasy priblíženia 3D pristátia (hlas je jeden kanál): výzvy čakajú, kým predošlá veta dohrá, veta o oblete ju
// preruší. Po prvej výzve zaznie „drž lietadlo v strede".
import * as audio from '../../systems/audio.js';

const PART = { flaps: 'st_land_flaps', gear: 'st_land_gear' };
const AROUND = { flaps: 'st_land_noflaps', gear: 'st_land_nogear', center: 'st_land_again' };   // podľa toho, čo chýbalo
const VOICES = [...Object.values(PART), ...Object.values(AROUND), 'st_land_great'];
const SFX = ['sfx_engine', 'sfx_touchdown', 'sfx_gear', 'sfx_wind'];

/** Zvuky celého pristátia; rules = airport.json → landing (na vode s jeho časťou water), nums = čísla stojísk (na obsadenom null). */
export const preloadSounds = (rules, nums) => audio.preload([rules.steerVoice || 'st_land_steer', ...VOICES, rules.brakeVoice, rules.standVoice, ...SFX, ...nums.filter(Boolean).map((n) => `num_${n}`)]);

/** wait(s) = Promise po s sekundách herného času, alive() = scéna ešte hrá, max = po koľkých sekundách sa na koniec
 *  vety prestane čakať (keby ho zvuk neohlásil, ďalšie nezostanú visieť). */
export function createVoices(wait, alive, max, steerVoice = 'st_land_steer') {
  let tail = Promise.resolve(), steer = false;
  const one = (key) => Promise.race([audio.play(key), wait(max)]);
  const queue = (key, still) => { tail = tail.then(() => (alive() && still() ? one(key) : null)); };
  return {
    /** Výzva alebo jej zopakovanie; keď už tlačidlo medzitým nesvieti, nepovie sa. */
    ask(part, run) {
      queue(PART[part], () => run.ask === part);
      if (!steer) { steer = true; queue(steerVoice, () => run.phase === 'approach' && run.attempt === 0); }
    },
    around(why) { tail = one(AROUND[why]); },
  };
}
