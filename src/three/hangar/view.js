// Kreslenie hangára vykresľovačom letiska na jeho plátne (svet letiska je zamknutý, ako pri hale). Lietadlá berú
// hotové geometrie z letiska (world.hero.planes), materiály a svetlá sú vlastné: noc letiska sa hangára netýka
// a letisko ostáva nedotknuté. Zdieľané geometrie sa nikdy neuvoľňujú. Scéna sa postaví raz a ostáva v pamäti.
import * as THREE from '../three.js';
import { patch } from '../material.js';
import { basis } from '../hall/math.js';
import { hull, ringPoints } from './math.js';
import { roomGeometry, propsGeometry, outsideGeometry } from './room.js';
import { compiled } from '../compiled.js';

let built = null;

/** card = farba podkladu kariet (náhľady sa kreslia na nej). */
export async function hangarView(world, cfg, card) {
  if (!built) {
    const view = new HangarView(world, cfg);
    await compiled(world.renderer, view.scene, view.camera);
    view.thumbs = view.takeThumbs(card);
    built = view;
  }
  built.outlook(world.hero.wet, world.place?.pal || world.pal);   // farby mora sú v palete miesta
  return built;
}

class HangarView {
  constructor(world, cfg) {
    this.renderer = world.renderer;
    this.cfg = cfg;
    this.scene = new THREE.Scene();
    this.sky = new THREE.Color(cfg.outside.sky[1]);
    this.scene.background = this.sky;
    this.camera = new THREE.PerspectiveCamera(cfg.camera.fov, 1.6, cfg.camera.near, cfg.camera.far);

    const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.room = new THREE.Mesh(roomGeometry(cfg.room), lambert);
    this.props = new THREE.Mesh(propsGeometry(cfg.props), lambert);
    this.outside = new THREE.Mesh(outsideGeometry(cfg.outside, cfg.room), new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.seen = 'null';   // postavený výhľad na zemi
    this.set = new THREE.Group();   // hangár okolo; mení veľkosť so vzdialenosťou kamery
    this.set.add(this.room, this.props, this.outside);
    this.scene.add(this.set);

    const L = cfg.light;
    const sun = new THREE.DirectionalLight(L.sun, L.sunI);
    sun.position.set(...L.dir);
    this.scene.add(sun, new THREE.HemisphereLight(L.sky, L.ground, L.hemiI));

    const own = { night: { value: 0 }, warm: { value: new THREE.Color() } };
    const mat = patch(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: cfg.plane.shininess, specular: cfg.plane.gloss }), own);
    mat.customProgramCacheKey = () => 'hangar';
    // tieň = lietadlo premietnuté na podlahu; stencil bráni dvojitému stmaveniu
    const shade = new THREE.MeshBasicMaterial({
      color: cfg.shadow.color, transparent: true, opacity: cfg.shadow.opacity, depthWrite: false,
      stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp,
    });
    const [x, y, z] = L.dir;
    this.flatten = new THREE.Matrix4().set(1, -x / y, 0, 0, 0, 0, 0, 0.05, 0, -z / y, 1, 0, 0, 0, 0, 1);

    this.planes = world.hero.planes.map((hero) => this.plane(hero, mat, shade));
    this.now = null;
    this.use(0);
  }

  /** Výhľad za vrátami podľa miesta, kde hangár stojí (water = blok miesta, alebo nič). Sieť sa prestaví len pri zmene. */
  outlook(water, pal) {
    const sea = water ? { water: pal.water, light: water.light, stripe: water.stripe, wood: water.wood, woodDark: water.woodDark, roof: water.roof,
      wall: pal.wall, sand: water.shore || pal.sand, palm: pal.palm, leaf: pal.leaf, isle: water.isle } : null;
    const key = JSON.stringify(sea);
    if (key === this.seen) return;
    this.seen = key;
    this.outside.geometry.dispose();
    this.outside.geometry = outsideGeometry(this.cfg.outside, this.cfg.room, sea);
  }

  /** hero = lietadlo letiska; nové sú len siete, geometrie sú tie isté. */
  plane(hero, mat, shade) {
    const group = new THREE.Group(), body = new THREE.Group();
    const parts = [hero.shadow.geometry, hero.gear.geometry].map((geo) => ({ geo, pos: null }))
      .concat(hero.props.map((p) => ({ geo: p.m.geometry, pos: p.m.position })));
    for (const { geo, pos } of parts) {
      const mesh = new THREE.Mesh(geo, mat);
      if (pos) mesh.position.copy(pos);
      body.add(mesh);
    }
    body.position.z = -hero.mid;   // otáča sa okolo svojho stredu
    group.add(body);
    group.visible = false;
    const shadow = new THREE.Mesh(hero.shadow.geometry, shade);
    shadow.matrixAutoUpdate = false;
    shadow.frustumCulled = false;
    shadow.renderOrder = 3;
    shadow.visible = false;
    this.scene.add(group, shadow);
    const rings = hull(parts.map((p) => ({ array: p.geo.attributes.position.array, off: p.pos ? [p.pos.x, p.pos.y, p.pos.z] : undefined })), hero.mid);
    return { group, body, shadow, points: ringPoints(rings), id: hero.P.id };
  }

  use(i) {
    if (this.now) this.now.group.visible = this.now.shadow.visible = false;
    this.now = this.planes[i];
    this.now.group.visible = this.now.shadow.visible = true;
  }

  pose(yaw, scale) {
    const { group, body, shadow } = this.now;
    group.rotation.y = yaw;
    group.scale.setScalar(scale);
    group.updateMatrixWorld(true);
    shadow.matrix.multiplyMatrices(this.flatten, body.matrixWorld);
  }

  /** cam = výsledok math.shots, prípadne medzikrok pri výmene lietadla. */
  setCamera(cam, w, h) {
    this.set.scale.setScalar(cam.dist / this.cfg.room.refDist);   // na obraze stále ten istý hangár, líši sa lietadlo
    const c = this.camera, b = basis(cam);
    if (c.aspect !== w / h || c.fov !== cam.fov) { c.aspect = w / h; c.fov = cam.fov; c.updateProjectionMatrix(); }
    c.position.set(...b.pos);
    c.lookAt(cam.tx, cam.ty, cam.tz);
  }

  /** Úsporný stupeň: bez vecí okolo. */
  lite(on) { this.props.visible = !on; }

  render() { this.renderer.render(this.scene, this.camera); }

  /** Náhľady na karty z tých istých modelov: kreslia sa raz do rohu plátna (za oponou) a skopírujú. */
  takeThumbs(card) {
    const r = this.renderer, t = this.cfg.thumb, ratio = r.getPixelRatio(), size = r.getSize(new THREE.Vector2());
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
    const hidden = [this.room, this.props, this.outside];
    hidden.forEach((m) => { m.visible = false; });
    this.scene.background = new THREE.Color(card);
    r.setScissorTest(true);
    const out = this.planes.map((p, i) => {
      this.use(i);
      this.pose(Math.PI / 2 + t.yaw, 1);   // nos vpravo, trochu k divákovi
      p.shadow.visible = false;
      const box = new THREE.Box3().setFromObject(p.group), mid = box.getCenter(new THREE.Vector3()), dim = box.getSize(new THREE.Vector3());
      const half = Math.max(dim.x / 2, (dim.y / 2) * (t.w / t.h)) * 1.04;
      Object.assign(cam, { left: -half, right: half, top: (half * t.h) / t.w, bottom: -(half * t.h) / t.w });
      cam.updateProjectionMatrix();
      cam.position.set(mid.x, mid.y + t.lift, mid.z + t.dist);
      cam.lookAt(mid);
      r.setViewport(0, 0, t.w, t.h);
      r.setScissor(0, 0, t.w, t.h);
      r.render(this.scene, cam);
      const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(t.w * ratio), height: Math.round(t.h * ratio) });
      canvas.getContext('2d').drawImage(r.domElement, 0, r.domElement.height - canvas.height, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
      return canvas;
    });
    r.setScissorTest(false);
    r.setViewport(0, 0, size.x, size.y);
    hidden.forEach((m) => { m.visible = true; });
    this.scene.background = this.sky;
    this.use(0);
    return out;
  }
}
