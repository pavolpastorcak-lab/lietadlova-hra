// Veci nástupu vo svete 3D letiska (D5, K1): schody alebo rukáv a ich obrys pri dverách, brána, dvere lietadla,
// cestujúci a tiene.
// Pridajú sa pri vstupe a pri odchode zmiznú; čo letisko v tomto zábere netreba, sa medzitým nekreslí.
import * as THREE from '../three.js';
import { uniforms, worldMat } from '../material.js';
import { personParts } from '../hall/people.js';
import { MAX, merge, crowdMaterial, setActor } from '../hall/crowd.js';
import { bodySurface } from '../plane.js';
import * as stage from './stage.js';
import { armGeo, bridgePal } from './bridge.js';
import { merge as joinGeo } from '../build/layer.js';
import { poseOf } from './way.js';
import { GROUND } from './math.js';

let shared = null;   // materiály a tieňový kruh sa vytvoria raz (rovnaké programy pri každom vstupe)

// Postavy ako v hale, ale s hmlou a večerom letiska: v noci si nechajú svoje farby.
function crowdAtNight(lift) {
  const m = crowdMaterial();
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    s.uniforms.uNight = uniforms.night;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNight * ${lift.toFixed(3)};`);
  };
  m.customProgramCacheKey = () => 'nastup-ludia';
  return m;
}

function materials(night) {
  return shared ||= {
    crowd: crowdAtNight(night),
    ghost: new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.5, depthWrite: false }),
    shadow: new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.2, depthWrite: false }),
    sign: new THREE.MeshBasicMaterial({ color: '#ffd23f', depthTest: false, depthWrite: false, fog: false }),   // šípka je vždy navrchu, nezakryje ju strecha
    disc: stage.discGeo(),
  };
}

export class BoardingView {
  /** o = { cfg (boarding.json), look (people.json), who (systems/hallPeople), P (model lietadla), door,
   *        way (way.js), parts (bridge.js → bridgeParts, pri schodoch null) } */
  constructor(world, { cfg, look, who, P, door, way, parts }) {
    this.world = world;
    this.cfg = cfg;
    this.way = way;
    this.at = '';
    this.meshes = [];
    this.geos = new Set();
    const pal = world.pal, mat = this.mat = materials(cfg.night);
    const add = (geo, material, parent = world.scene, own = true) => {
      const m = new THREE.Mesh(geo, material);
      m.receiveShadow = material === worldMat;
      parent.add(m);
      this.meshes.push(m);
      if (own) this.geos.add(geo);
      return m;
    };
    this.access = add(parts ? parts.arm : way.kind === 'gangway' ? stage.gangGeo(way.st, pal, world.place.water) : stage.stairsGeo(way.st, pal), worldMat);
    this.access.frustumCulled = !parts;   // rameno rukáva sa prepisuje na mieste
    this.ghost = add(parts ? parts.ghost : this.access.geometry, mat.ghost, world.scene, !!parts);
    if (!parts) this.ghost.position.set(way.st.end, 0, way.st.z);
    this.ghost.renderOrder = 3;
    const flag = world.place?.flag;
    const spot = flag && { ...flag, ...cfg.flag };
    const gate = way.gate, mast = stage.gateGeo(parts ? null : cfg.gate, spot, pal);
    add(parts ? joinGeo([parts.base, mast]) : mast, worldMat);
    if (parts) { parts.base.dispose(); mast.dispose(); }
    this.leaf = add(stage.leafGeo(gate, pal), worldMat);
    if (parts) {
      this.leaf.position.set(gate.x, gate.y + gate.h - 0.6, gate.z);
      this.leaf.rotation.y = gate.ry;
      this.leaf.translateZ(0.1);
    } else this.leaf.position.set(gate.x, GROUND + gate.h - 0.68, gate.z - 0.12);
    this.beacon = add(stage.beaconGeo(), mat.sign);
    this.beacon.renderOrder = 10;
    this.beacon.position.set(...way.beacon);
    if (spot) world.flag?.set(spot);   // skutočný stožiar je mimo záberu, vlajka stojí počas nástupu pri bráne
    world.built?.show({ scene: 'boarding' });   // stojaci most by stál cez bránu a rukáv

    // Dvere visia na lietadle. Vrábček má na trupe len okienka, jeho dvere vidno iba tu.
    const surf = bodySurface(P), plane = world.hero.cur.g;
    const panel = (open) => {
      const { geo, z } = stage.doorGeo(P, surf, door.t, open, pal);
      const m = add(geo, worldMat, plane);
      m.position.z = z;
      return m;
    };
    this.closed = P.gearFixed ? panel(false) : null;
    this.opening = panel(true);

    this.shadows = new THREE.InstancedMesh(mat.disc, mat.shadow, MAX + 1);
    this.shadows.frustumCulled = false;
    this.shadows.count = who.people.length + 1;
    this.mat4 = new THREE.Matrix4();
    world.scene.add(this.shadows);
    this.meshes.push(this.shadows);

    const bodies = who.people.flatMap((p, i) => personParts(p, look, true).map((x) => ({ ...x, pid: i })));
    this.crowd = add(merge(bodies), mat.crowd);
    this.crowd.frustumCulled = false;   // vrcholy posúva až shader
    who.people.forEach((_, i) => this.person(i, null));
  }

  /** Schody sa posunú, rukáv sa prepíše (otočí sa a vysunie). off = posun od dverí. */
  moveTo(off) {
    const way = this.way;
    if (way.kind !== 'bridge') {
      const st = way.st, x = st.end + off.dx, z = st.z + off.dz, half = (st.run + st.landing) / 2;
      this.access.position.set(x, 0, z);
      if (way.kind === 'gangway') this.shade(MAX, st.foot + off.dx + 0.4, GROUND + 0.02, z, 0.8, st.width / 2 + 0.2);   // tieň len pri päte na móle
      else this.shade(MAX, x - half, GROUND + 0.02, z, half + 0.2, st.width / 2 + 0.2);
      return;
    }
    const key = `${off.dx},${off.dz}`;
    if (key === this.at) return;
    this.at = key;
    const next = armGeo(way, off, bridgePal(this.world.place, this.world.pal)).build(), now = this.access.geometry;
    for (const [name, a] of Object.entries(now.attributes)) { a.array.set(next.attributes[name].array); a.needsUpdate = true; }
    next.dispose();
    const q = poseOf(way, off);
    this.shade(MAX, q.x, GROUND + 0.02, q.z, 1.7, 1.2);
  }

  shade(i, x, y, z, rx, rz) {
    const at = i === MAX ? this.shadows.count - 1 : i;
    this.shadows.setMatrixAt(at, this.mat4.makeScale(rx, 1, rz).setPosition(x, y, z));
    this.shadows.instanceMatrix.needsUpdate = true;
  }

  /** a = { x, y, z, yaw, roll, size, smile } alebo null (ešte nevyšiel / už je dnu). */
  person(i, a) {
    setActor(this.mat.crowd, i, a ? { ...a, scale: 1, grow: a.size } : { x: 0, y: 0, z: 0, scale: 0 });
    if (a) this.shade(i, a.x, a.floor + 0.02, a.z, 0.85 * a.size, 0.6 * a.size);
    else this.shade(i, 0, -10, 0, 0, 0);
  }

  /** Čo je práve vidno: ghost = obrys, kam patria schody; beacon = šípka nad bránou; gate a door = otvorenie 0..1. */
  set({ ghost, beacon, gate, door, people }, t) {
    this.ghost.visible = ghost;
    if (ghost) this.mat.ghost.opacity = 0.55 + 0.25 * Math.sin(t * 5);
    this.beacon.visible = beacon;
    if (beacon) {
      this.beacon.position.y = this.way.beacon[1] + 0.35 * Math.sin(t * 4.5);
      this.beacon.scale.setScalar(1 + 0.08 * Math.sin(t * 9));
    }
    this.leaf.visible = gate < 0.98;
    this.leaf.scale.y = 1 - 0.95 * gate;
    this.opening.visible = door > 0.02;
    this.opening.scale.z = Math.max(0.02, door);
    if (this.closed) this.closed.visible = door < 0.98;
    this.crowd.visible = people;
  }

  /** Mraky, autá a polovica stromov: v zábere ich nevidno, ale stáli by trojuholníky. Volá sa pred každou snímkou. */
  trim() {
    const w = this.world;
    w.clouds.visible = false;
    w.extraTrees.visible = false;
    for (const m of Object.values(w.fleet.kinds)) m.visible = false;
  }

  /** Letisko presne ako predtým. */
  dispose() {
    const w = this.world;
    w.clouds.visible = w.place?.clouds !== false;
    w.extraTrees.visible = !w.lite;
    for (const m of Object.values(w.fleet.kinds)) m.visible = true;
    w.built?.show();
    w.flag?.set(w.place?.flag);
    this.meshes.forEach((m) => m.removeFromParent());
    this.geos.forEach((g) => g.dispose());
    this.shadows.dispose();
    this.meshes = [];
    this.geos.clear();
  }
}
