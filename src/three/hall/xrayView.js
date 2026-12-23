// Pohyblivé diely stanice kontroly: plocha veľkej obrazovky (textúra z plátna) a vec v ruke. Plocha stojí kolmo
// na pohľad, takže bod na nej zodpovedá bodu v herných px (xrayMath.js). Po odchode sa uvoľní textúra aj veci.
import * as THREE from '../three.js';
import { planePoint, unit } from './xrayMath.js';
import { itemGeometry } from './xrayItem.js';

const DIM = new THREE.Color('#2a3a4e'), LIT = new THREE.Color('#ffffff');

const texture = (canvas) => {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
};
const blank = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 2;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 2, 2);
  return texture(c);
};

export class XrayProps {
  constructor(scene, X) {
    this.X = X;
    const C = X.camera, S = X.layout.screen, u = unit(C);
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(S.w * u, S.h * u), new THREE.MeshBasicMaterial({ color: DIM, map: blank() }));
    this.screen.position.set(...planePoint(C, S.x + S.w / 2, S.y + S.h / 2));
    this.home = this.screen.position.x;
    this.screen.rotation.x = -C.pitch;
    this.item = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.item.visible = false;
    this.geos = new Map();
    scene.add(this.screen, this.item);
  }

  /** canvas z ui/hall/xrayScreen.js; po zmene obsahu volať znova. */
  show(canvas) {
    const map = this.screen.material.map;
    if (map.image === canvas) { map.needsUpdate = true; return; }
    map.dispose();
    this.screen.material.map = texture(canvas);
  }

  /** Zatrasenie obrazovkou o px herných bodov do strany. */
  nudge(px) { this.screen.position.x = this.home + px * unit(this.X.camera); }

  /** 0 = zhasnutá, 1 = svieti. */
  light(k) { this.screen.material.color.copy(DIM).lerp(LIT, k); }

  /** Vec v ruke: shape z knižnice, stred v (gx, gy) herných px, a = natočenie na obrazovke, k = zväčšenie. */
  hold(shape, gx, gy, a, k = 1.12, sway = 0) {
    const C = this.X.camera;
    let geo = this.geos.get(shape.id);
    if (!geo) this.geos.set(shape.id, geo = itemGeometry(shape));
    this.item.geometry = geo;
    this.item.position.set(...planePoint(C, gx, gy, C.lift));
    this.item.scale.setScalar(unit(C, C.lift) * k);
    this.item.rotation.set(-C.pitch - 0.12, 0.3 * Math.sin(sway), -a);
    this.item.visible = true;
  }

  drop() { this.item.visible = false; }

  /** Po odchode zo stanice: nič z návštevy nezostane v pamäti grafiky. */
  clear() {
    this.drop();
    this.nudge(0);
    for (const g of this.geos.values()) g.dispose();
    this.geos.clear();
    this.screen.material.map.dispose();
    this.screen.material.map = blank();
    this.light(0);
  }
}
