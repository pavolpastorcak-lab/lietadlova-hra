// Trasa letu nad zemeguľou: stopa na zemi a oblúk s okrajom, spolu jedno vykreslenie. Kreslí sa v pixeloch obrazovky
// (kamera glóbusu ich používa), preto je rovnako hrubá pri každom priblížení. Sieť je jedna a len sa prepisuje.
import * as THREE from '../three.js';

const FRONT = 0.012;   // o koľko polomerov gule je čiara pred pevninou (aby sa do nej nezarývala)

export class RouteLine {
  /** R = view.json → route */
  constructor(R) {
    const color = (hex, alpha) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b, alpha]; };
    this.bands = [   // poradie = čo je navrchu
      { line: 'ground', width: R.groundWidth, color: color(R.ground, R.groundAlpha) },
      { line: 'air', width: R.width + 2 * R.edge, color: color(R.casing, 1) },
      { line: 'air', width: R.width, color: color(R.color, 1) },
    ];
    this.steps = R.steps;
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    this.room(1);
  }

  /** Miesto pre trasu s `legs` úsekmi; väčšia sieť sa vytvorí len pri dlhšej trase, než bola doteraz. */
  room(legs) {
    if (legs <= this.legs) return;
    this.legs = legs;
    const points = legs * this.bands.length * (this.steps + 1) * 2, index = [];
    this.mesh.geometry.dispose();
    const geo = this.mesh.geometry = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(points * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.color = new THREE.BufferAttribute(new Float32Array(points * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.position);
    geo.setAttribute('color', this.color);
    for (let band = 0; band < legs * this.bands.length; band++) {
      for (let i = 0; i < this.steps; i++) {
        const q = (band * (this.steps + 1) + i) * 2;
        index.push(q, q + 1, q + 2, q + 2, q + 1, q + 3);
      }
    }
    geo.setIndex(index);
  }

  /** lines = výsledok path.trace (null = nič), s = polomer gule v px, k = herná jednotka v px, w×h = okno. */
  set(lines, s, k, w, h) {
    const drawn = (lines || []).filter((l) => l.air.length);
    this.mesh.visible = drawn.length > 0;
    if (!drawn.length) return;
    this.room(drawn.length);
    let v = 0;
    for (const band of this.bands) {
      for (const l of drawn) {
        const pts = l[band.line], half = (band.width * k) / 2;
        let nx = 0, ny = 1;
        pts.forEach((p, i) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          if (d > 1e-3) { nx = -dy / d; ny = dx / d; }   // smer sa v jednom bode nedá určiť: platí predošlý
          for (const side of [-half, half]) {
            this.position.setXYZ(v, p.x + nx * side - w / 2, h / 2 - (p.y + ny * side), (p.z + FRONT) * s);
            this.color.setXYZW(v, ...band.color);
            v += 1;
          }
        });
      }
    }
    this.position.needsUpdate = this.color.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, drawn.length * this.bands.length * this.steps * 6);
  }
}
