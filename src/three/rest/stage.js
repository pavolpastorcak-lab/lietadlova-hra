// Nočné letisko na prestávke (H3): hodiny stoja v noci, lietadlo spí (zhasnuté, v mesačnom svetle, pomaly dýcha),
// po uplynutí svitá a zobudí sa. Všetko požičané sa v restore() vráti. Mení sa len za oponou a pri svitaní.
import * as THREE from '../three.js';
import { Lights, glossMat, patch, uniforms, worldMat } from '../material.js';
import { basis } from '../boarding/math.js';
import { secondsOf } from '../../systems/skyClock.js';
import { easeInOut, lerp } from '../util.js';
import { skyDisc } from './math.js';

const SIZE = 256, DISC = 0.3 * SIZE;   // plátno kotúča a polomer kotúča na ňom (zvyšok je žiara)
const BLINK = 2;                       // položka blikania v info svetelných bodov (material.js → Lights)

// Mesiac alebo slnko so žiarou na plátne; spot = farba kráterov (slnko ich nemá).
function discMesh({ color, glow, spot }) {
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  const g = canvas.getContext('2d'), c = SIZE / 2;
  const halo = g.createRadialGradient(c, c, DISC * 0.9, c, c, c);
  halo.addColorStop(0, glow);
  halo.addColorStop(1, glow.replace(/[\d.]+\)$/, '0)'));   // tá istá farba: k čiernej by žiara oblohu stmavovala
  g.fillStyle = halo;
  g.fillRect(0, 0, SIZE, SIZE);
  const dot = (x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(c + x * DISC, c + y * DISC, r * DISC, 0, Math.PI * 2); g.fill(); };
  dot(0, 0, 1, color);
  if (spot) { dot(-0.3, -0.22, 0.22, spot); dot(0.32, 0.3, 0.15, spot); dot(0.25, -0.45, 0.09, spot); }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }));
  mesh.frustumCulled = false;
  return mesh;
}

/** cfg = data/port/rest.json, look = data/parent.json → rest.scene (časy), index = aktívne lietadlo. */
export function createStage(world, cfg, look, index) {
  const { hero, rig, day, scene, pal } = world, cam = rig.cam, k = hero.planes[index];
  const nightT = day.s.day + day.s.toEvening;   // začiatok večera: poloha 2 v kruhu dňa
  const saved = { hold: day.hold, sunDir: day.sky.u.sunDir.value.clone(), blink: null, mats: [], lamps: null };
  const groups = { radar: () => [world.radar, world.pools], trees: () => [world.extraTrees] };
  // Vlastné hodnoty lietadla: nočné okná a svetlá sa ho netýkajú, rozsvieti sa až pri svitaní.
  const own = { night: { value: 0 }, lift: { value: cfg.lift } };
  const mat = patch(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: pal.gloss }), { night: own.night, warm: uniforms.warm });
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (s) => {   // mesačné svetlo na trupe: farby ostanú čitateľné aj zo strany v tieni
    base(s);
    s.uniforms.uLift = own.lift;
    s.fragmentShader = s.fragmentShader.replace('uniform float uNight;', 'uniform float uNight; uniform float uLift;')
      .replace('#include <lights_fragment_begin>', 'totalEmissiveRadiance += diffuseColor.rgb * uLift;\n#include <lights_fragment_begin>');
  };
  mat.customProgramCacheKey = () => 'oddych';
  const lamps = new Lights(k.lamps, { night: own.night, time: uniforms.time, pointScale: uniforms.pointScale });
  lamps.mesh.visible = false;
  const moon = discMesh(cfg.moon), sun = discMesh(cfg.sun);
  sun.visible = false;
  let hidden = [], shot = null, size = null, wokeAt = null, awake = false, dawnK = 0, clock = 0;

  const hide = (o) => {
    if (!o || !o.visible) return;
    o.visible = false;
    hidden.push(o);
  };

  const place = (mesh, spec, y) => {
    const d = skyDisc(shot, spec.x, y, spec.r, cfg.skyDepth, ...size);
    mesh.position.set(...d.pos);
    mesh.scale.setScalar((d.radius * SIZE) / DISC);
    mesh.quaternion.copy(cam.quaternion);
  };
  const placeDiscs = () => {
    place(moon, cfg.moon, cfg.moon.y);
    place(sun, cfg.sun, lerp(cfg.sun.fromY, cfg.sun.toY, easeInOut(dawnK)));
  };

  const aim = () => {
    cam.position.set(...basis(shot).pos);
    cam.lookAt(shot.x, shot.y, shot.z);
    cam.updateMatrixWorld();
    day.sky.mesh.position.copy(cam.position);
  };

  // Spánok: pomalé dýchanie. Po svitaní: občasné poskočenie. hero.update() polohu každú snímku nastaví nanovo.
  const pose = () => {
    const g = k.g;
    if (!awake) {
      g.scale.y = 1 + look.breathe.scale * (0.5 - 0.5 * Math.cos((Math.PI * clock) / look.breathe.ms));
      return;
    }
    const t = (clock - wokeAt) % look.hopEveryMs;
    if (t >= cfg.hop.ms) return;
    const u = t / cfg.hop.ms;
    g.position.y += cfg.hop.height * Math.sin(Math.PI * u);
    g.rotation.z += cfg.hop.roll * Math.sin(Math.PI * 2 * u);
  };

  const setClock = (t) => { day.t = t; day.apply(); };

  // Blikajúce svetlá letiska počas prestávky svietia pokojne.
  const steady = (on) => {
    const info = world.lights.mesh.geometry.getAttribute('info');
    if (on) {
      saved.blink = info.array.slice();
      for (let i = BLINK; i < info.array.length; i += info.itemSize) info.array[i] = 0;
    } else if (saved.blink) info.array.set(saved.blink);
    info.needsUpdate = true;
  };

  return {
    enter() {
      day.hold = true;
      setClock(nightT);
      day.sky.u.sunDir.value.set(0, -1, 0);   // vstavaný kotúč oblohy by bol druhý mesiac
      hero.show(index);
      hero.calm = true;
      for (const o of k.g.children) {
        if (o.isPoints) { saved.lamps = o; o.visible = false; continue; }
        if (o.material !== glossMat && o.material !== worldMat) continue;
        saved.mats.push([o, o.material]);
        o.material = mat;
      }
      k.g.add(lamps.mesh);
      steady(true);
      hide(world.clouds);
      Object.values(world.fleet.kinds).forEach(hide);
      scene.add(moon, sun);
      const p = world.precip;
      if (p?.mesh.visible) {   // dážď či sneh ostávajú jemné
        p.u.uAlpha.value *= cfg.precip.alpha;
        p.mesh.geometry.setDrawRange(0, Math.round(p.mesh.geometry.drawRange.count * cfg.precip.count));
      }
    },
    /** Záber z math.js. Volá sa pri vstupe aj po zmene okna. */
    look(next, w, h) {
      shot = next;
      size = [w, h];
      for (const to of [rig.goal, rig.now]) Object.assign(to, { x: shot.x, z: shot.z });   // dážď a sneh okolo cieľa
      aim();
      placeDiscs();
      world.built?.show({ scene: 'rest', cameras: [cam] });   // v zábere len to, čo je vidno, a bez mosta
    },
    /** Pred kreslením každej snímky; time() = herný čas scény v ms. */
    run(time) { world.beforeRender = () => { clock = time(); aim(); pose(); }; },
    /** Začiatok svitania: lietadlo sa zobudí. */
    wake() {
      awake = true;
      wokeAt = clock;
      sun.visible = true;
      lamps.mesh.visible = true;
    },
    /** Priebeh svitania 0..1: hodiny letiska idú z noci do rána, mesiac hasne, slnko vychádza, svetlá sa rozžnú. */
    dawn(u) {
      dawnK = u;
      setClock(secondsOf(2 + easeInOut(u), day.s));
      own.night.value = u;
      own.lift.value = cfg.lift * (1 - u);
      moon.material.opacity = 1 - u;
      moon.visible = u < 1;
      placeDiscs();
    },
    /** Za oponou: pri prekročení rozpočtu skryje radar a polovicu stromov. extra = čo pribudne pri svitaní. */
    trim(extra = 0) {
      const info = world.renderer.info.render;
      const count = () => { world.step(0); world.step(0); return info.calls + extra; };   // prvá snímka kreslí aj tiene
      const order = [...cfg.budget.hide], dropped = [];
      let calls = count();
      while ((calls > cfg.budget.calls || info.triangles > cfg.budget.triangles) && order.length) {
        const name = order.shift();
        groups[name]().forEach(hide);
        dropped.push(name);
        calls = count();
      }
      return { calls, triangles: info.triangles, hidden: dropped };
    },
    get state() {
      return { awake, lamps: lamps.mesh.visible, moon: moon.visible, sun: sun.visible, cars: Object.values(world.fleet.kinds).some((m) => m.visible) };
    },
    /** Letisko ako predtým. Po svitaní hodiny pokračujú z toho istého svetla (po celom svitaní ráno), inak je večer. */
    restore() {
      world.beforeRender = null;
      for (const o of hidden) o.visible = true;
      hidden = [];
      world.extraTrees.visible = !world.lite;
      world.clouds.visible = world.place?.clouds !== false;
      for (const [o, m] of saved.mats) o.material = m;
      saved.mats = [];
      if (saved.lamps) saved.lamps.visible = true;
      k.g.remove(lamps.mesh);
      lamps.mesh.geometry.dispose();
      lamps.mesh.material.dispose();
      mat.dispose();
      for (const m of [moon, sun]) {
        scene.remove(m);
        m.geometry.dispose();
        m.material.map.dispose();
        m.material.dispose();
      }
      steady(false);
      day.sky.u.sunDir.value.copy(saved.sunDir);
      world.precip?.set(world.place?.precip, world.lite);
      hero.calm = false;
      hero.show(index);
      day.hold = saved.hold;
      setClock(awake ? day.t : nightT);
      hero.update(0);
      rig.reset();
      world.built?.show();
      world.shadows();
    },
  };
}
