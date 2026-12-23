// Vlajka krajiny na stožiari (stožiar je v scenérii): jedna látka, ktorá vlaje a otáča sa ku kamere,
// aby bola čitateľná z každej strany. Obrázok namaľuje ten, kto svet stavia, na jedno stále plátno.
import * as THREE from './three.js';
import { uniforms } from './material.js';

export class Flag {
  constructor(scene, canvas) {
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const g = new THREE.PlaneGeometry(1, 1, 16, 4);
    g.translate(0.5, -0.5, 0); // ľavý horný roh je na stožiari
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    this.base = g.attributes.position.array.slice();
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, vertexColors: true, fog: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** f = {x, z, mast, height, aspect (šírka : výška), used (využitá šírka plátna 0..1)} alebo null. */
  set(f) {
    this.mesh.visible = !!f;
    if (!f) return;
    this.mesh.position.set(f.x, f.mast - 0.2, f.z);
    this.mesh.scale.set(f.height * f.aspect, f.height, f.height);
    const { map } = this.mesh.material;
    map.repeat.x = f.used; map.needsUpdate = true;
  }

  update(time, cam) {
    const m = this.mesh;
    if (!m.visible) return;
    m.rotation.y = Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z);
    const p = m.geometry.attributes.position; const c = m.geometry.attributes.color; const b = this.base;
    const day = 1 - 0.35 * uniforms.night.value;
    for (let i = 0; i < p.count; i++) {
      const u = b[i * 3]; const wave = u * 7 - time * 5;
      p.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(u * 5.5 - time * 4.2) * 0.05 * u;
      p.array[i * 3 + 2] = Math.sin(wave) * 0.09 * u;
      const k = day * (1 - 0.22 * Math.max(0, Math.cos(wave)) * Math.min(1, u * 3)); // záhyby
      c.array[i * 3] = c.array[i * 3 + 1] = c.array[i * 3 + 2] = k;
    }
    p.needsUpdate = c.needsUpdate = true;
  }
}
