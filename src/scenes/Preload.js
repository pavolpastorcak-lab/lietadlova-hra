import * as data from '../systems/data.js';
import * as save from '../systems/save.js';
import * as audio from '../systems/audio.js';
import * as settings from '../systems/settings.js';
import * as stats from '../systems/stats.js';
import * as rest from '../systems/rest.js';
import * as port3d from '../systems/port3d.js';
import * as globe from '../systems/globe.js';
import * as hall from '../systems/hall.js';
import * as hangar3d from '../systems/hangar3d.js';
import * as arrival from '../systems/arrival.js';
import * as rest3d from '../systems/rest3d.js';
import * as clear from '../systems/clear.js';
import * as flight3d from '../systems/flight3d.js';
import * as album3d from '../systems/album3d.js';
import { queuePlaneSprites, queueSprites } from '../systems/sprites.js';
import { makePlaneArt } from '../ui/planeArt.js';

// Načíta JSON dáta, overí ich a načíta save (predvolené hodnoty berie z dát).
export default class Preload extends Phaser.Scene {
  constructor() { super('Preload'); }

  preload() {
    const bar = this.add.rectangle(340, 400, 0, 40, 0xffffff).setOrigin(0, 0.5);
    this.add.rectangle(640, 400, 604, 48).setStrokeStyle(4, 0xffffff);
    // Jeden pás cez tri fázy: dáta 0–10 %, obrázky 10–60 %, 3D letisko 60–100 %.
    this.span = [0, 0.1];
    this.bar = (v) => { bar.width = 600 * (this.span[0] + v * (this.span[1] - this.span[0])); };
    this.load.on('progress', this.bar);
    data.queueLoad(this);
    globe.queueLoad(this);
    hall.queueLoad(this);
    hangar3d.queueLoad(this);
    arrival.queueLoad(this);
    rest3d.queueLoad(this);
    clear.queueLoad(this);
    flight3d.queueLoad(this);
    album3d.queueLoad(this);
  }

  create() {
    data.collect(this);
    globe.collect(this);
    hall.collect(this);
    hangar3d.collect(this);
    arrival.collect(this);
    rest3d.collect(this);
    clear.collect(this);
    flight3d.collect(this);
    album3d.collect(this);
    save.load({
      planes: data.get('planes'),
      flights: data.get('flights'),
      economy: data.get('economy'),
      destinations: data.get('destinations'),
    });
    // Zvuk už tu: hlasitosti z rodičovského kútika a zvuky na mape aj pred prvým letom.
    audio.init(data.get('voice'));
    audio.setMasterVolumes(settings.volume());
    stats.start(rest.beat);   // čas hrania pre rodiča
    // Sprity lietadiel: mená až z načítaných dát. Chýbajúci súbor hru nezhodí (záložný tvar).
    const go = async () => {
      this.span = [0.6, 1];
      await port3d.load(this.bar);   // keď 3D zlyhá, pokračuje sa na mapu
      await globe.load();
      await hall.load(this);
      await hangar3d.load(this);
      await arrival.load(this);
      await rest3d.load(this);
      await clear.load(this);
      await flight3d.load(this);
      await album3d.load(this);
      this.scene.start(...startTarget());
    };
    this.span = [0.1, 0.6];
    makePlaneArt(this, data.get('planes'));
    queuePlaneSprites(this, data.get('planes'));
    queueSprites(this);
    if (!this.load.list.size) { go(); return; }
    this.load.once('complete', go);
    this.load.start();
  }
}

// Domov je 3D letisko, bez neho mapa. Test hádanky (zatiaľ nie je v slučke): ?scene=Apron&level=p1&next=Map. Iné scény sa z URL nespúšťajú.
const NEXT_OK = ['Map', 'Airport', 'Hangar'];
function startTarget() {
  const q = new URLSearchParams(location.search);
  if (q.get('scene') !== 'Apron') return [port3d.homeScene()];
  const next = q.get('next');
  return ['Apron', { level: q.get('level') || undefined, next: NEXT_OK.includes(next) ? next : undefined, args: {} }];
}
