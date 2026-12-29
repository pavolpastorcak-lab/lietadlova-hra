// Kreslenie haly spoločným vykresľovačom letiska. Miestnosť sa postaví raz a ostáva v pamäti; cestujúci a kufre
// sa skladajú pri každom vstupe a uvoľňujú pri odchode. Vlastné svetlá a materiály: noc letiska sa haly netýka.
import * as THREE from '../three.js';
import * as data from '../../systems/data.js';
import * as hall from '../../systems/hall.js';
import * as season from '../../ui/season.js';
import { basis } from './math.js';
import { MAX, merge, crowdMaterial, setActor } from './crowd.js';
import { personParts } from './people.js';
import { bagParts } from './bags.js';
import { roomGeometry, decorGeometry, treeGeometry, lightGeometry, stripeGeometry, beltSpan } from './room.js';
import { XrayProps } from './xrayView.js';
import { WeighProps } from './weighView.js';
import { compiled } from '../compiled.js';

let built = null;

/** Hala sa stavia raz za beh hry. renderer = vykresľovač letiska. */
export async function hallView(renderer) {
  if (!built) {
    const view = new HallView(renderer, hall.config(), data.get('port/palette'));
    view.setCrowd({ people: [], bags: [] }, []);
    await compiled(renderer, view.scene, view.camera);
    built = view;
  }
  return built;
}

class HallView {
  constructor(renderer, { hall: cfg, xray, weigh }, pal) {
    this.renderer = renderer;
    this.cfg = cfg;
    this.pal = pal;
    const L = cfg.layout;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(pal.wall);
    this.camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);

    const flat = () => new THREE.MeshLambertMaterial({ vertexColors: true });
    const mat = flat();
    this.room = new THREE.Mesh(roomGeometry(L, pal, xray), mat);
    this.decor = new THREE.Mesh(decorGeometry(L, pal), mat);
    this.stripes = new THREE.Mesh(stripeGeometry(L, pal, xray), mat);
    const { x0, x1 } = beltSpan(L);
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, L.belt.depth + 0.4),
      new THREE.MeshBasicMaterial({ color: pal.paintYellow, transparent: true, opacity: 0.45, depthWrite: false }));
    this.glow.rotation.x = -Math.PI / 2;
    this.glow.position.set((x0 + x1) / 2, L.belt.y + 0.04, L.belt.z);
    this.glow.visible = false;
    this.scene.add(this.room, this.decor, this.stripes, this.glow);

    // mäkké tieňové kruhy pod ľuďmi a kuframi: jedna inštancovaná sieť, skutočné tiene sa nepočítajú
    const disc = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(disc,
      new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.16, depthWrite: false }), MAX * 2);
    this.shadows.frustumCulled = false;
    this.scene.add(this.shadows);

    this.christmas = season.active();
    if (this.christmas) {
      this.tree = new THREE.Mesh(treeGeometry(L, pal), mat);
      const shine = new THREE.MeshBasicMaterial({ vertexColors: true });
      this.lights = [0, 1].map((i) => new THREE.Mesh(lightGeometry(L, pal.confetti, i, xray), shine));
      this.scene.add(this.tree, ...this.lights);
    }

    const l = cfg.light;
    const sun = new THREE.DirectionalLight(l.sun, l.sunI);
    sun.position.set(...l.dir);
    this.scene.add(sun, new THREE.HemisphereLight(l.sky, l.ground, l.hemiI));

    this.xray = new XrayProps(this.scene, xray);
    this.weigh = weigh ? new WeighProps(this.scene, weigh) : null;

    this.mats = [crowdMaterial(), crowdMaterial(true)];   // [ľudia, kufre]
    this.crowds = null;
    this.mat4 = new THREE.Matrix4();
  }

  /** recipes = { people, bags } zo systems/hallPeople.js, gifts = darček alebo null pre každý kufor. */
  setCrowd({ people, bags }, gifts) {
    this.clear();
    const { people: look, bags: { parts } } = hall.config();
    const lists = [
      people.map((p, i) => personParts(p, look).map((x) => ({ ...x, pid: i }))),
      bags.map((b, i) => bagParts(b, parts, gifts[i]).map((x) => ({ ...x, pid: i }))),
    ];
    this.crowds = lists.map((list, n) => {
      const mesh = new THREE.Mesh(merge(list.flat()), this.mats[n]);
      mesh.frustumCulled = false;   // vrcholy posúva až shader, obálka geometrie by klamala
      this.scene.add(mesh);
      return mesh;
    });
    this.count = people.length;
    this.shadows.count = people.length * 2;
  }

  clear() {
    this.xray?.clear();
    this.weigh?.clear();
    for (const m of this.crowds || []) { this.scene.remove(m); m.geometry.dispose(); }
    this.crowds = null;
  }

  /** kind 0 = cestujúci, 1 = kufor; a viď crowd.setActor; r = polomer tieňa. */
  place(kind, i, a, r) {
    setActor(this.mats[kind], i, a);
    const s = a.scale === 0 ? 0 : r * (a.grow ?? 1);
    this.mat4.makeScale(s, 1, s * 0.7).setPosition(a.x, a.floor ?? 0.02, a.z);
    this.shadows.setMatrixAt(kind * this.count + i, this.mat4);
    this.shadows.instanceMatrix.needsUpdate = true;
  }

  /** Úsporný stupeň: bez ozdôb. */
  lite(on) { this.decor.visible = !on; }

  /** cam = výsledok math.fit, prípadne medzikrok pri presune. */
  setCamera(cam, w, h) {
    const c = this.camera, b = basis(cam);
    if (c.aspect !== w / h || c.fov !== cam.fov) { c.aspect = w / h; c.fov = cam.fov; c.updateProjectionMatrix(); }
    c.position.set(...b.pos);
    c.lookAt(cam.tx, cam.ty, cam.tz);
  }

  /** t = sekundy v hale; moving = pás beží. */
  animate(t, moving) {
    const B = this.cfg.layout.belt;
    if (moving) this.stripes.position.x = (t * B.speed) % B.step;
    if (this.lights) {
      const on = Math.floor(t / 0.65) % 2;
      this.lights.forEach((m, i) => { m.visible = i === on; });
    }
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
