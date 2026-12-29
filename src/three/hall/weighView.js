// Váha na kufre (M2): stojan s košíkom, rameno, misky, otvorený kufor s vekom, závažie, lampa a veci ako jedna
// sieť. Kreslí sa v herných px na rovine pred kamerou (ako obrazovka kontroly), takže sedí s dotykom v každom okne.
// Rozloženie a farby: data/hall/weigh.json. Po odchode sa uvoľní všetko, čo patrí jednému kufru.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { planePoint, unit } from './xrayMath.js';
import { itemGeometry } from './xrayItem.js';
import { merge, crowdMaterial, setActor } from './crowd.js';

const X = (gx) => gx - 640, Y = (gy) => 400 - gy;

export class WeighProps {
  constructor(scene, W) {
    this.W = W;
    const C = W.camera, L = W.layout, c = W.colors;
    this.near = 400 / Math.tan((C.fov * Math.PI) / 360);   // vzdialenosť kamery v herných px
    this.root = new THREE.Group();
    this.root.position.set(...planePoint(C, 640, 400));
    this.root.rotation.x = -C.pitch;
    this.root.scale.setScalar(unit(C));
    this.root.visible = false;
    scene.add(this.root);
    this.flat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.itemMat = crowdMaterial();
    const mesh = (geo, mat = this.flat) => {
      const m = new THREE.Mesh(geo, mat);
      this.root.add(m);
      return m;
    };

    const [px, py] = L.pivot, B = L.basket, g = new Geo();
    const wide = B.dx * 4 + B.slot[0] + 40, floor = C.floor;
    g.box(30, floor - py, 30, c.post, { x: X(px), y: Y((floor + py) / 2), z: -90 });
    g.box(260, 30, 120, c.post, { x: X(px), y: Y(floor - 12), z: -90 });
    g.cyl(26, 16, 60, 10, c.post, { x: X(px), y: Y(L.lamp[1] + 70), z: -20 });
    g.box(wide, 116, 8, c.basketDark, { x: X(B.x), y: Y(B.y - 1), z: -30 });
    g.box(wide + 20, 18, 30, c.basket, { x: X(B.x), y: Y(B.y - 58), z: -20 });
    g.box(wide + 20, 30, 40, c.basket, { x: X(B.x), y: Y(B.y + 46), z: 40 });   // predný lem zakryje spodok vecí
    for (let i = 0; i <= 12; i++) g.box(12, 32, 6, c.basketDark, { x: X(B.x - wide / 2 + (i * wide) / 12), y: Y(B.y + 46), z: 62 });
    for (const s of [-1, 1]) g.box(20, 120, 40, c.basket, { x: X(B.x + (s * wide) / 2), y: Y(B.y - 1), z: 10 });
    mesh(g.build());

    const b = new Geo();
    b.box(L.arm * 2 + 30, 20, 20, c.beam);
    b.cyl(30, 30, 46, 16, c.cap, { rx: Math.PI / 2 });
    for (const s of [-1, 1]) b.cyl(17, 17, 40, 12, c.cap, { x: s * L.arm, rx: Math.PI / 2 });
    this.beam = mesh(b.build());
    this.beam.position.set(X(px), Y(py), 0);

    this.lamp = mesh(new THREE.SphereGeometry(30, 16, 10), new THREE.MeshBasicMaterial({ color: c.lampOff }));
    this.lamp.position.set(X(L.lamp[0]), Y(L.lamp[1]), 0);
    this.left = mesh(new THREE.BufferGeometry());
    this.right = mesh(new THREE.BufferGeometry());
    this.lid = mesh(new THREE.BufferGeometry());
    this.items = mesh(new THREE.BufferGeometry(), this.itemMat);
    this.items.frustumCulled = false;   // vrcholy posúva až shader
    this.scales = [];
  }

  /** Obrys otvoreného kufra v px. */
  caseBox() {
    const { case: K } = this.W.layout;
    return { x0: K.x - 1.5 * K.dx - 10, x1: K.x + 1.5 * K.dx + 10, y0: K.y - K.slot[1] / 2 - 12, y1: K.y + K.dy + K.slot[1] / 2 + 12 };
  }

  // reťaze od konca ramena (x, pivot.y) na kraje misky vo výške `end`
  chains(g, x, half, z, end) {
    const L = this.W.layout, top = L.pivot[1];
    for (const s of [-1, 1]) {
      const dx = s * half, dy = end - top;
      g.box(7, Math.hypot(dx, dy), 7, this.W.colors.chain, { x: X(x + dx / 2), y: Y(top + dy / 2), z, rz: Math.atan2(dx, dy) });
    }
  }

  /** task = systems/weigh.plan(); look = { color, trim } farby kufra majiteľa; lib = xray.library(items). */
  setup(task, look, lib) {
    this.clear();
    const W = this.W, L = W.layout, c = W.colors, r = this.caseBox();
    const w = r.x1 - r.x0, h = r.y1 - r.y0, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;

    const left = new Geo();
    this.chains(left, L.case.x, w / 2 - 12, 62, r.y0 + 10);   // nad kufrom, pred vekom
    left.box(w + 70, 18, 90, c.tray, { x: X(L.case.x), y: Y(L.tray) });
    left.box(w, h, 8, c.inside, { x: X(cx), y: Y(cy), z: -24 });
    for (const y of [r.y0 + 9, r.y1 - 9]) left.box(w, 18, 56, look.color, { x: X(cx), y: Y(y), z: 0 });
    for (const x of [r.x0 + 9, r.x1 - 9]) left.box(18, h, 56, look.color, { x: X(x), y: Y(cy), z: 0 });
    for (const x of [r.x0 + 44, r.x1 - 44]) left.cyl(22, 22, 30, 12, c.handle, { x: X(x), y: Y(r.y1 + 8), rx: Math.PI / 2 });
    left.add(new THREE.TorusGeometry(46, 13, 8, 18, Math.PI), c.handle, { x: X(cx), y: Y(r.y0) });   // rúčka na vrchu kufra
    this.left.geometry = left.build();

    const sum = task.target, R = 56 + sum * 5, H = 110 + sum * 11, rx = L.weight.x, base = L.tray - 9;
    const right = new Geo();
    this.chains(right, rx, R + 34, 0, L.tray);
    right.box(R * 2 + 90, 18, 90, c.tray, { x: X(rx), y: Y(L.tray) });
    right.cyl(R, R * 0.74, H, 20, c.weight, { x: X(rx), y: Y(base - H / 2) });
    right.cyl(R * 0.79, R * 0.76, 24, 20, c.weightTop, { x: X(rx), y: Y(base - H * 0.62) });
    right.add(new THREE.TorusGeometry(R * 0.4, 12, 8, 20, Math.PI), c.weight, { x: X(rx), y: Y(base - H) });
    this.right.geometry = right.build();

    // veko je zavesené hore na kufri a otvára sa dozadu
    const lid = new Geo();
    lid.box(w, h, 24, look.color, { y: -h / 2 });
    for (const s of [-1, 1]) lid.box(34, h + 2, 30, look.trim, { x: s * w * 0.28, y: -h / 2 });
    for (const s of [-1, 1]) lid.box(52, 30, 14, c.clasp, { x: s * w * 0.28, y: -h + 26, z: 20 });
    this.lid.geometry = lid.build();
    this.lid.position.set(X(cx), Y(r.y0), 58);
    this.hingeY = r.y0;

    this.scales = task.items.map((o) => {
      const box = lib.get(o.id).shape.box;
      return W.size[o.w - 1] / Math.max(box.x1 - box.x0, box.y1 - box.y0);
    });
    this.items.geometry = merge(task.items.map((o, i) => ({ geo: itemGeometry(lib.get(o.id).shape), pid: i })));
  }

  show() { this.root.visible = true; }

  /** Vec i na (gx, gy) px, z = o koľko bližšie ku kamere; na obrazovke ostáva presne na mieste. */
  item(i, gx, gy, z, k = 1, roll = 0) {
    const n = 1 - z / this.near;
    setActor(this.itemMat, i, { x: X(gx) * n, y: Y(gy) * n, z, yaw: 0.22, roll, grow: this.scales[i] * k * n });
  }

  /** d = výchylka v px (+ kufor dole), open = 1 otvorený … 0 zavretý, on = zelená lampa. */
  pose(d, open, on) {
    this.beam.rotation.z = Math.asin(Math.max(-1, Math.min(1, d / this.W.layout.arm)));
    this.left.position.y = -d;
    this.right.position.y = d;
    this.lid.position.y = Y(this.hingeY) - d;
    this.lid.rotation.x = open * this.W.lid;
    this.lamp.material.color.set(on ? this.W.colors.lampOn : this.W.colors.lampOff);
    this.lamp.scale.setScalar(on ? 1.25 : 1);
  }

  /** Po vážení: nič z kufra nezostane v pamäti grafiky; stojan sa len skryje. */
  clear() {
    this.root.visible = false;
    for (const m of [this.left, this.right, this.lid, this.items]) {
      m.geometry.dispose();
      m.geometry = new THREE.BufferGeometry();
    }
  }
}
