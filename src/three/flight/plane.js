// Lietadlo hráča v 3D lete: tie isté geometrie ako na letisku (three/hero.js), vlastné materiály a poloha. Všetky typy sú na obraze
// rovnako dlhé, lebo majú rovnakú dotykovú plochu. Nakláňanie okolo osi a chvenie v poryve (turbulence.js) sú len obraz.
import * as THREE from '../three.js';
import { patch, Lights } from '../material.js';
import { damp, clamp, smooth } from '../util.js';
import { toWorld } from './math.js';

export class FlightPlane {
  /** u = hodnoty letu (noc, čas, teplé svetlo, veľkosť bodov) */
  constructor(scene, cfg, pal, u) {
    Object.assign(this, { cfg: cfg.plane, u, sets: new Map(), lift: { value: 0 } });
    const mat = this.mat = patch(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: pal.gloss, fog: false, transparent: true }), u);
    // Lietadlo je hlavný hrdina: cez deň kúsok vlastného svetla, aby v daždi ani v snehu nezaniklo (v noci ho uberá shade).
    const base = mat.onBeforeCompile;
    mat.onBeforeCompile = (s) => {
      base(s);
      s.uniforms.uLift = this.lift;
      s.fragmentShader = s.fragmentShader.replace('uniform float uNight;', 'uniform float uNight; uniform float uLift;')
        .replace('totalEmissiveRadiance += lamp', 'totalEmissiveRadiance += vColor.rgb * uLift * (1.0 - lit);\n        totalEmissiveRadiance += lamp');
    };
    mat.customProgramCacheKey = () => 'let';
    this.discMat = new THREE.MeshBasicMaterial({ color: pal.propBlur, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.root.add(this.tilt);
    scene.add(this.root);
    this.reset();
  }

  /** hero = lietadlo letiska (world.hero.planes[i]); siete sa postavia raz pre každý typ. */
  use(hero) {
    if (!this.sets.has(hero)) this.sets.set(hero, this.build(hero));
    this.tilt.clear();
    this.now = this.sets.get(hero);
    this.tilt.add(this.now.group);
  }

  build(hero) {
    const P = hero.P, group = new THREE.Group(), body = new THREE.Group(), k = this.cfg.length / P.length;
    const part = (geo, mat, at, order = 20) => { const m = new THREE.Mesh(geo, mat); if (at) m.position.copy(at); m.renderOrder = order; body.add(m); return m; };
    part(hero.shadow.geometry, this.mat);
    if (P.gearFixed) part(hero.gear.geometry, this.mat);
    const props = hero.props.map((p) => { part(p.d.geometry, this.discMat, p.d.position, 21); return part(p.m.geometry, this.mat, p.m.position); });
    const lamps = new Lights(hero.lamps, this.u);
    lamps.mesh.renderOrder = 22;
    body.add(lamps.mesh);
    body.position.set(0, -(P.gear + P.radius * P.squash), -hero.mid);
    group.add(body);
    group.rotation.y = Math.PI / 2;   // nos na +x
    group.scale.setScalar(k);
    return { group, props, lamps: lamps.mesh, grow: lamps.grow };
  }

  reset() { this.roll = 0; this.open = 0; this.lastY = null; this.tilt.position.y = this.tilt.rotation.z = 0; }

  /** plane = { x, y, angle } z pravidiel, o = { shake (chvenie v poryve), calm (návrat na pristátie), light (sila svetla 0..1), alpha, eye (kamera) } */
  update(dt, plane, o) {
    const c = this.cfg, p = toWorld(plane.x, plane.y), vy = this.lastY === null || dt <= 0 ? 0 : (plane.y - this.lastY) / dt;
    this.lastY = plane.y;
    this.open = clamp(this.open + (o.calm ? -dt / 0.6 : dt / c.openSec), 0, 1);   // začína aj končí vodorovne
    const bank = o.calm ? 0 : clamp(vy * c.bankVy, -c.bankMax, c.bankMax);
    this.roll = damp(this.roll, bank, 5, dt);
    this.root.position.set(p.x, p.y, 0);
    this.root.rotation.z = -plane.angle * Math.PI / 180;
    const eye = Math.atan2(p.y - o.eye.y, o.eye.dist);   // krídla vidno rovnako, nech letí hore alebo dole
    this.tilt.rotation.x = (c.bankOpen + eye) * o.eye.side * smooth(0, 1, this.open) + this.roll + o.shake.roll;
    this.tilt.rotation.z = o.shake.pitch;   // nos hore a dole
    this.tilt.position.y = o.shake.bob;      // len pohup: root ostáva tam, kde je lietadlo pre pravidlá (berie ho stopa)
    for (const m of this.now.props) m.rotation.z += c.propSpin * dt;
    this.mat.opacity = o.alpha;
    this.shade(o.light);
  }

  /** Jas podľa oblohy: čím menej svetla, tým viac vlastného; v noci ho takmer niet (farbí ho modré svetlo oblohy) a svetlá sú väčšie. */
  shade(light) {
    const c = this.cfg, night = this.u.night.value, day = c.lift[0] + (c.lift[1] - c.lift[0]) * (1 - light);
    this.lift.value = day + (c.night.lift - day) * night;
    this.now.grow.value = 1 + (c.night.lamps - 1) * night;
  }

  /** Pohľad zozadu (medzihra): poloha vo svete a náklon do zatáčky (kladný = pravé krídlo dole). */
  behind(dt, at, roll, light, time) {
    const c = this.cfg;
    this.roll = damp(this.roll, roll, 5, dt);
    this.root.position.set(...at);
    this.root.rotation.z = 0;
    this.tilt.rotation.set(this.roll, 0, 0);
    this.tilt.position.y = 0.25 * Math.sin(time * 2.2);
    for (const m of this.now.props) m.rotation.z += c.propSpin * dt;
    this.mat.opacity = 1;
    this.shade(light);
  }

  /** Obrázok lietadla z boku do ukazovateľa trasy (vždy denný): plátno w × h. */
  picture(renderer, w, h) {
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-12.5, 12.5, 12.5 * h / w, -12.5 * h / w, 1, 200);
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }), data = new Uint8Array(w * h * 4), night = this.u.night.value, lift = this.lift.value;
    const { root, tilt } = this, home = root.parent;
    scene.add(root, new THREE.DirectionalLight('#ffffff', 2.4), new THREE.HemisphereLight('#ffffff', '#c3cfae', 1.6));
    scene.children[1].position.set(-0.3, 0.8, 0.6);
    this.u.night.value = 0;
    this.lift.value = this.cfg.lift[0];
    this.now.lamps.visible = false;   // žiara svetiel by na priehľadnom obrázku nechala štvorčeky
    root.position.set(0, 0, 0); root.rotation.z = 0; tilt.rotation.x = 0.2;
    cam.position.z = 100;
    const old = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, data);
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(old);
    rt.dispose();
    this.u.night.value = night;
    this.lift.value = lift;
    this.now.lamps.visible = true;
    home.add(root);
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), ctx = canvas.getContext('2d'), img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, a = data[i + 3];
        for (let j = 0; j < 3; j++) img.data[o + j] = a ? 255 * Math.min(1, data[i + j] / a) ** (1 / 2.2) : 0;   // lineárne farby → obrazovka
        img.data[o + 3] = a;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }
}
