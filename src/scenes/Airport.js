import { createInput } from '../systems/input.js';
import * as data from '../systems/data.js';
import * as save from '../systems/save.js';
import * as economy from '../systems/economy.js';
import * as audio from '../systems/audio.js';
import { addHome } from '../ui/home.js';
import * as fx from '../ui/fx.js';
import { desaturate, addVeil } from '../ui/haze.js';
import { runFlow } from './airport/flow.js';
import * as voiceLocal from '../systems/voiceLocal.js';
import { checkin } from './airport/checkin.js';
import { bags } from './airport/bags.js';
import { stairs } from './airport/stairs.js';
import { gate } from './airport/gate.js';
import * as pending from '../systems/pending.js';
import * as trip from '../systems/trip.js';
import { departure } from './airport/departure.js';
import { FINISHED } from './airport/finished.js';
import { security } from './airport/security.js';
import { addXmasTree } from './airport/xmasTree.js';
import { addPlane, addSprite, role, personKey } from '../systems/sprites.js';
import { makePerson, makeScanner, PERSON_COLORS, prepareMarks } from './airport/shapes.js';

const COLORS = { checkin: 0xf0ad4e, bags: 0x5bc0de, gate: 0x9b59b6 };
const RUNNERS = { checkin, bags, security, boarding: stairs, gate };

// Záznam tohto letu (rovnaké odkiaľ, kam aj zastávky), inak nový: tým sa zruší rozletená cesta. Bez trasy (test z URL) sa nič nepamätá.
function openRecord(args) {
  if (!args || !args.from || !args.to) return null;
  const rec = pending.read();
  if (rec && rec.from === args.from && rec.to === args.to && String(rec.route) === String(args.route)) return rec;
  trip.drop();
  return pending.start(args.from, args.to, args.route);
}

// Letisko zboku: stanice z airport.json idú po poradí (check-in, batožina, schody, gate) → let.
// Sprity (pozadie, budovy, ľudia) idú z dát; keď chýbajú, kreslia sa zástupné tvary.
// Rozrobené odbavenie sa pamätá (systems/pending.js): po návrate pokračuje prvou nehotovou stanicou.
export default class Airport extends Phaser.Scene {
  constructor() { super('Airport'); }

  create(args) {
    if (trip.due()) { this.scene.start('Payout', {}); return; }   // najprv vyplatiť odlietaný úsek
    this.cameras.main.setBackgroundColor('#b8c4cc');
    const bg = addSprite(this, role('bgAirport'), 640, 400, { w: 1280 });
    if (bg) { bg.setDepth(-20); desaturate(bg, 'airport'); }
    else this.add.rectangle(640, 680, 1280, 240, 0x7f8c8d);  // podlaha
    addVeil(this, 'airport', -5);  // závoj len nad pozadím a budovami, pod stanicami a ľuďmi
    const ap = data.get('airport');
    const stations = ap.stations;
    (ap.backdrop || []).forEach((b) => {
      const s = addSprite(this, b.sprite, b.x, b.y, { w: b.w, h: b.h, origin: [0.5, 1] });
      if (s) { s.setDepth(b.depth || -10); desaturate(s, 'airportBackdrop'); }
    });
    addXmasTree(this);   // Vianoce: stromček pri termináli (mimo sezóny nič)
    const ctx = { scene: this, buildings: {}, smiles: 0, from: args && args.from };

    stations.forEach((s) => {
      if (s.id === 'boarding') {
        const k = economy.activePlane().scale || 1;   // väčšie lietadlo rastie doľava, pravý okraj ostáva
        const cx = s.x + 10 - Math.round(s.w * (k - 1) / 2);
        ctx.buildings[s.id] = addPlane(this, 'side', cx, 450, s.w, { scaled: true })
          || this.add.rectangle(s.x, 470, 380, 120, 0xeeeeee).setStrokeStyle(6, 0x555555);
        ctx.plane = {
          door: { x: cx - Math.round(143 * k), y: 540 },
          stairsStart: { x: cx - Math.round(143 * k) - 147, y: 700 },
        };
        return;
      }
      if (s.id === 'security') {   // skener: sprite z role, inak tvary
        ctx.buildings[s.id] = makeScanner(this, s.x, s.y, s.w, ap.security.bags);
        return;
      }
      const spr = addSprite(this, s.sprite, s.x, s.y, { w: s.w, origin: [0.5, 1] });
      ctx.buildings[s.id] = spr || this.add.rectangle(s.x, 460, 200, 240, COLORS[s.id] || 0x999999);
      if (s.id === 'bags') {
        ctx.belt = { x: s.x, y: 610, w: 220 };
        if (!spr) this.add.rectangle(ctx.belt.x, ctx.belt.y, ctx.belt.w, 40, 0x444444);
      }
      if (s.id === 'gate') {
        const door = spr ? null : this.add.rectangle(s.x, 500, 100, 150, 0x6b4a2b).setDepth(1);
        ctx.gateInfo = { x: s.x, y: spr ? 540 : 460, door, sprite: spr, openKey: s.spriteOpen, opened: false };
      }
    });

    // Cestujúci: počet = kapacita lietadla zo save, v 2 radoch.
    const plane = economy.activePlane();
    const n = plane.capacity[save.get().planes[plane.id].capacity].value;
    const cols = Math.ceil(n / 2);
    ctx.people = [];
    for (let i = 0; i < n; i++) {
      const x = 80 + (i % cols) * 100;
      const y = i < cols ? 610 : 715;
      const c = makePerson(this, x, y, PERSON_COLORS[i % PERSON_COLORS.length], personKey(i)).setDepth(10);
      ctx.people.push({ x, y, c });
      fx.sway(this, c, i);
    }
    const boarding = ctx.buildings.boarding;
    if (boarding) ctx.breath = fx.breathe(this, boarding);   // flow.js ho pozastaví počas pulzu stanice

    ctx.input = createInput(this);
    addHome(this, ctx.input);
    prepareMarks(this);
    audio.init(data.get('voice'));
    audio.preload([...stations.map((s) => s.voice), 'sfx_airport', 'sfx_belt', 'sfx_gate', 'sfx_bin']);
    voiceLocal.preloadLocal(stations.map((s) => s.voice), ctx.from);
    const hall = audio.loop('sfx_airport');
    this.events.once('shutdown', () => hall.stop());

    const rec = openRecord(args);
    ctx.smiles = rec ? rec.smiles : 0;
    runFlow(ctx, stations, RUNNERS, () => fx.go(this, ...departure({ ...args, passengers: n, smiles: ctx.smiles })), {
      done: rec ? rec.done : [],
      finished: FINISHED,
      onStation: (id) => {
        if (!rec) return;
        rec.done.push(id);
        rec.smiles = ctx.smiles;
        pending.write(rec);
      },
    });
  }
}
