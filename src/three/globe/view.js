// Scéna glóbusu pre vykresľovač letiska: more, pevniny, atmosféra, hviezdy a lietadlo „tu stojíš".
// Svetlo je pripevnené ku kamere (vždy deň). Nočná strana neskôr: slnko pridať do `globe`, aby sa točilo s ňou.
import * as THREE from '../three.js';
import { landGeometry } from './land.js';
import { borderMesh } from './borders.js';
import { RouteLine } from './route.js';
import { RAD, ramp } from './math.js';
import { compiled } from '../compiled.js';

const FAR = 20000;   // kamera v pixeloch obrazovky: guľa má polomer s (najviac pár tisíc)

// Žiara okolo okraja: zadná strana o kúsok väčšej gule, smerom von sa stráca.
function atmosphere(cfg) {
  const { size, strength } = cfg.atmosphere;
  const mat = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(cfg.colors.atmosphere) }, strength: { value: strength }, rim: { value: Math.sqrt(1 - 1 / (size * size)) } },
    vertexShader: 'varying float f; void main() { f = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 color; uniform float strength; uniform float rim; varying float f; void main() { gl_FragColor = vec4(color, smoothstep(0.0, rim, f) * strength);\n#include <colorspace_fragment>\n}',
    side: THREE.BackSide, transparent: true, depthWrite: false,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(size, 48, 32), mat);
}

function stars(cfg) {
  const at = new Float32Array(cfg.stars * 3);
  const rnd = (i) => { const v = Math.sin(i * 91.7 + 13.3) * 43758.5453; return v - Math.floor(v) - 0.5; };
  for (let i = 0; i < cfg.stars; i++) at.set([rnd(i * 2), rnd(i * 2 + 1), 0], i * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: cfg.colors.stars, size: 2.4, sizeAttenuation: false, depthWrite: false }));
  points.position.z = -FAR / 2;
  points.frustumCulled = false;
  return points;
}

export class GlobeView {
  /** renderer = vykresľovač letiska, cfg a land z data/globe, borders = hranice štátov alebo null */
  constructor(renderer, cfg, land, borders) {
    this.renderer = renderer;
    this.cfg = cfg;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(cfg.colors.space);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, FAR * 2);
    this.camera.position.z = FAR;

    this.globe = new THREE.Group();
    const flat = () => new THREE.MeshLambertMaterial({ flatShading: true });
    const sea = new THREE.Mesh(new THREE.IcosahedronGeometry(1, cfg.mesh.seaDetail), flat());
    sea.material.color.set(cfg.colors.sea);
    const ground = new THREE.Mesh(landGeometry(land, cfg), flat());
    ground.material.vertexColors = true;
    this.air = atmosphere(cfg);
    this.globe.add(sea, ground, this.air);
    this.borders = borders ? borderMesh(borders, cfg) : null;
    if (this.borders) this.globe.add(this.borders);

    this.route = new RouteLine(cfg.route);
    this.scene.add(this.route.mesh);

    const L = cfg.light;
    const sun = new THREE.DirectionalLight(L.sun, L.sunI);
    sun.position.set(-0.45, 0.55, 0.7);
    this.stars = stars(cfg);
    this.model = new THREE.Group();
    this.model.visible = false;
    this.planeMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.scene.add(this.globe, this.stars, this.model, sun, new THREE.HemisphereLight(L.sky, L.ground, L.hemiI));
  }

  /** view = stred { lon, lat }, s = polomer gule v CSS pixeloch, w×h = okno. */
  set(view, s, w, h) {
    const c = this.camera;
    if (c.right !== w / 2 || c.top !== h / 2) {
      c.left = -w / 2; c.right = w / 2; c.top = h / 2; c.bottom = -h / 2;
      c.updateProjectionMatrix();
      this.stars.scale.set(w, h, 1);
    }
    this.globe.rotation.set(view.lat * RAD, -view.lon * RAD, 0, 'XYZ');
    this.globe.scale.setScalar(s);
    this.radius = s;
  }

  /** Hranice štátov podľa priblíženia (1 = pri otvorení nad mestom); pri celej guli sa nekreslia vôbec. */
  showBorders(near) {
    if (!this.borders) return;
    const opacity = ramp(this.cfg.borders.fade, near);
    this.borders.material.opacity = opacity;
    this.borders.visible = opacity > 0.01;
  }

  /** Model aktívneho lietadla z letiska (spoločné tvary, vlastný materiál). */
  setPlane(hero) {
    if (this.shown === hero) return;
    this.shown = hero;
    this.model.clear();
    const body = new THREE.Group();
    const part = (geo, pos) => { const m = new THREE.Mesh(geo, this.planeMat); if (pos) m.position.copy(pos); body.add(m); };
    part(hero.shadow.geometry);
    part(hero.gear.geometry);
    hero.props.forEach((p) => part(p.m.geometry, p.m.position));
    const box = new THREE.Box3().setFromObject(body);
    const size = box.getSize(new THREE.Vector3());
    body.position.sub(box.getCenter(new THREE.Vector3()));
    this.long = Math.max(size.x, size.z);
    this.model.add(body);
  }

  /** at = { x, y } v CSS pixeloch (null = skryť), length = dĺžka lietadla v pixeloch. */
  placePlane(at, length, w, h) {
    this.model.visible = !!at;
    if (!at) return;
    const p = this.cfg.plane;
    this.model.scale.setScalar(length / this.long);
    this.model.rotation.set(p.pitch, p.heading, 0, 'XYZ');
    this.model.position.set(at.x - w / 2, h / 2 - at.y, this.radius * 1.1 + length);
  }

  /** Trasa vybratého letu: čiary z path.trace alebo null, k = herná jednotka v px. */
  setRoute(lines, k, w, h) {
    this.route.set(lines, this.radius, k, w, h);
  }

  /** Úsporný stupeň kvality: bez hviezd a žiary. */
  lite(on) {
    this.stars.visible = this.air.visible = !on;
  }

  async compile() {
    await compiled(this.renderer, this.scene, this.camera);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
