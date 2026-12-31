// Vrstva postavených vecí na letisku (S3). Všetko sa spojí do geometrie `things` (žiadne vykreslenie navyše)
// a prekladá sa, len keď sa zmení zoznam, mesto, počasie alebo záber. Svetelné body stavieb idú do svetiel letiska.
// Chyba tu nesmie zhodiť letisko: ostane bez stavieb.
import * as THREE from '../three.js';
import { Lights } from '../material.js';
import { buildDecor } from '../souvenirs/shape.js';
import { buildingModel, lampsOf } from './models.js';

const ATTR = { position: 3, normal: 3, color: 3, glow: 1 };

/** Spojí geometrie s atribútmi skladačky (geo.js) do jednej. */
export function merge(list) {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of Object.entries(ATTR)) {
    const out = new Float32Array(list.reduce((sum, p) => sum + p.attributes[name].array.length, 0));
    let at = 0;
    for (const p of list) { out.set(p.attributes[name].array, at); at += p.attributes[name].array.length; }
    g.setAttribute(name, new THREE.BufferAttribute(out, size));
  }
  g.computeBoundingSphere();
  return g;
}

const frustumOf = (cam) => {
  cam.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
};

export class BuildLayer {
  /** cfg = data/port/builds.json, decor = data/decor/models.json, list() = builds.placed(...); city nastavuje port3d. */
  constructor(w, cfg, decor, list) {
    Object.assign(this, { w, cfg, decor, list, city: null, pal: null, base: null, out: null, key: '', lampKey: '', lamps: null, made: new Map(), shown: [] });
  }

  /**
   * scene = kľúč cfg.scenes (čo sa v zábere nekreslí), cameras = vynechať aj veci mimo týchto záberov
   * (kamera sa v zábere nesmie hýbať tak, aby sa vynechaná vec objavila), skip = miesta, ktoré sa teraz nekreslia.
   */
  show({ scene, cameras, skip = [] } = {}) {
    this.w.showBridge?.(!this.cfg?.scenes?.[scene]?.hide?.includes('bridge') && !skip.includes('bridge'));   // stojaci rukáv cudzieho letiska
    try {
      this.fresh();
      const on = this.city === this.cfg.city ? this.list() : [];
      const hide = new Set(this.cfg.scenes[scene]?.hide);
      const kept = on.filter((p) => !hide.has(p.id) && !skip.includes(p.spot.id));
      let parts = kept.map((p) => this.part(p)).filter(Boolean);
      if (cameras) {
        const views = cameras.map(frustumOf);
        parts = parts.filter((q) => views.some((v) => v.intersectsBox(q.geo.boundingBox)));
      }
      this.mount(parts);
      this.glow(kept);
    } catch (error) {
      console.warn('[stavby] nedajú sa nakresliť', error);
      this.mount([]);
    }
  }

  // Po prestavbe letiska (iné mesto, počasie) je tu nová krajina a paleta: všetko sa spraví nanovo.
  fresh() {
    const mesh = this.w.meshes.things, pal = this.w.place?.pal || this.w.pal;
    if (mesh.geometry !== this.out && mesh.geometry !== this.base) {
      this.base?.dispose();
      this.base = mesh.geometry;
      this.out = null;
      this.key = '';
    }
    if (pal === this.pal) return;
    for (const q of this.made.values()) q.geo.dispose();
    this.made.clear();
    this.pal = pal;
    this.key = '';
  }

  part({ id, tier, spot, decor }) {
    const key = `${spot.id}:${id}:${tier}`;
    if (this.made.has(key)) return this.made.get(key);
    let geo;
    if (decor) {
      const recipe = this.decor?.[id];
      if (!recipe) return null;
      const s = this.cfg.look.decorScale;
      geo = buildDecor(recipe).geometry.scale(s, s, s).translate(spot.x, 0, spot.z);
    } else {
      const list = buildingModel(id, { L: this.w.layout, pal: this.pal, look: this.cfg.look, tier });
      if (!list) return null;
      geo = merge(list);
      for (const g of list) g.dispose();
      if (!this.cfg.items.find((i) => i.id === id).at) geo.translate(spot.x, 0, spot.z);
    }
    geo.computeBoundingBox();
    const q = { key, id, geo, decor };
    this.made.set(key, q);
    return q;
  }

  mount(parts) {
    const mesh = this.w.meshes.things, key = parts.map((q) => q.key).join('|');
    if (key === this.key && mesh.geometry === (this.out || this.base)) return;
    const next = parts.length ? merge([this.base, ...parts.map((q) => q.geo)]) : null;
    this.out?.dispose();
    this.out = next;
    mesh.geometry = next || this.base;
    this.key = key;
    this.shown = parts.map((q) => q.id);
    this.w.shadows();
  }

  glow(on) {
    const extra = on.flatMap((p) => lampsOf(p.id, this.w.layout, this.w.pal, p.tier));
    const key = extra.map((l) => `${l.x}:${l.y}:${l.z}`).join('|'), mesh = this.w.lights.mesh;
    if (key === this.lampKey && (!key || mesh.geometry === this.lamps)) return;   // iná podoba = iné body
    const made = new Lights(this.w.lightList.concat(extra));
    mesh.geometry.dispose();
    mesh.geometry = made.mesh.geometry;
    made.mesh.material.dispose();
    this.lampKey = key;
    this.lamps = mesh.geometry;
  }
}
