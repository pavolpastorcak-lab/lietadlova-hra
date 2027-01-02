// Statická scenéria: jedna spojená sieť pre krajinu a plochy, budovy zvlášť, svetlá zvlášť.
// Pri zmene mesta (w.place) sa postaví znova do tých istých sietí; stará geometria sa uvoľní.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { worldMat, uniforms, Lights } from './material.js';
import { makeTerrain, setTerrain } from './terrain.js';
import { FLAT, waterSurface, waterThings, waterHouses } from './water.js';
import { addMarks } from './shoreMarks.js';
import { setCreature } from './creatures.js';
import { addGround, addStrip } from './ground.js';
import { tower, radar, hangar } from './buildings.js';
import { terminalGeo } from './standing.js';
import { addLandmark, landmarkFlat } from './landmarks.js';
import { addGeyser, geyserFlats, setSteam } from './geyser.js';
import { addAnimals, animalFlats } from './animals.js';
import { addLamps, addProps } from './nature.js';
import { addTrees } from './flora.js';
import { addTown, addTowers } from './homes.js';
import { rand, range, reseed } from './util.js';

export function* buildScenery(w) {
  const { layout: L, scene } = w;
  const P = w.place || {};
  const pal = P.pal || w.pal;
  const made = w.meshes || (w.meshes = {});
  const mesh = (name, geo, cast = true) => {
    let m = made[name];
    if (m) { m.geometry.dispose(); m.geometry = geo; return m; }
    m = made[name] = new THREE.Mesh(geo, worldMat);
    m.castShadow = cast; m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  reseed(); // to isté mesto vyzerá zakaždým rovnako
  const mark = landmarkFlat(P.landmark), marks = [...geyserFlats(P.geyser), ...animalFlats(P.animals)];   // pod dominantou, gejzírmi a zvieratami je rovina bez stromov
  const shape = mark || marks.length ? { ...P.shape, ...(mark && { mark }), marks } : P.shape;
  const wet = P.water && L.pier ? P.water : null;   // letisko na vode (water.js) namiesto krajiny a plôch
  const lake = wet && !!P.shape?.shore;   // jazero: okolo hladiny skutočný breh, kopce a stromy (more má len rovinu)
  // Zem tieň len prijíma, veci na nej ho aj vrhajú
  if (lake) {
    const ground = makeTerrain(L, pal, P.shape);
    waterSurface(L, pal, wet, ground, true);
    mesh('ground', ground.build(), false);
  } else if (wet) {
    setTerrain(L, FLAT);
    mesh('ground', waterSurface(L, pal, wet).build(), false);
  } else {
    const ground = makeTerrain(L, pal, shape);
    addGround(ground, L, pal);
    if (P.shape?.strip) addStrip(ground, P.shape.strip, pal);
    mesh('ground', ground.build(), false);
  }
  yield;

  const lights = []; const pools = [];
  const things = new Geo();
  const extra = new Geo(); // polovica stromov zvlášť: úsporný režim ju skryje
  if (wet) {
    waterThings(things, extra, L, pal, wet, lights);
    if (lake) addTrees(things, L, pal, [], extra, P.trees, [P.shape.flat]);
    if (P.towers) addTowers(things, pal, P.towers);   // Vancouver (W5): mesto za jazerom
    addMarks(things, wet.marks, pal, wet);
  } else {
    const houses = addTown(things, L, pal, P.homes);
    addTrees(things, L, pal, houses, extra, P.trees, [shape?.flat, shape?.mark, ...(shape?.marks || [])], P.shape?.strip);
    yield;
    addLamps(things, L, pal, lights, pools);
    addProps(things, L, pal);
    runwayLights(things, L, pal, lights);
    if (P.towers) addTowers(things, pal, P.towers);
    addLandmark(things, P.landmark);
    addGeyser(things, P.geyser);
    addAnimals(things, P.animals);
  }
  if (P.flag) mast(things, P.flag, pal);
  mesh('things', things.build());
  w.extraTrees = mesh('extra', extra.build());
  setSteam(w, P.geyser);
  setCreature(w, wet?.creature, wet?.level);
  yield;

  const place = (name, geo, p) => { const m = mesh(name, geo); m.position.set(p.x, 0, p.z); return m; };
  const own = wet ? waterHouses(L, pal, wet) : { terminal: terminalGeo(L, pal, P), tower: tower(L, pal), hangar: hangar(L, pal) };
  w.buildings = {
    terminal: place('terminal', own.terminal, L.terminal),
    tower: place('tower', own.tower, L.tower),
    hangar: place('hangar', own.hangar, L.hangar),
  };
  yield;
  if (!w.lights) { // radar, svetlá pevniny a kruhy svetla sú na všetkých suchých letiskách rovnaké
    w.radar = new THREE.Mesh(radar(pal), worldMat);
    w.radar.position.set(-1.1, 23.2, 0);
    w.radarBox = new THREE.Group();   // na vode radar nie je; etapy si zapínajú len sieť w.radar
    w.radarBox.add(w.radar);
    w.buildings.tower.add(w.radarBox);
    const land = wet ? [] : lights, rings = wet ? [] : pools;
    if (wet) { const unused = new Geo(); addLamps(unused, L, pal, land, rings); runwayLights(unused, L, pal, land); }   // hra sa začala na vode
    land.push({ x: L.tower.x + 0.9, y: 27.4, z: L.tower.z, color: pal.lightRed, size: 5, day: 0.35, blink: 0.5 });
    w.landLights = w.lightList = land; // stavby k nim pridávajú svoje (three/build/layer.js)
    w.lights = new Lights(land);
    scene.add(w.lights.mesh);
    scene.add(w.pools = lightPools(rings, pal));
  }
  setLights(w, wet ? lights : w.landLights);
  const sky = clouds(pal);
  if (w.clouds) { w.clouds.geometry.dispose(); w.clouds.geometry = sky; } else {
    scene.add(w.clouds = new THREE.Mesh(sky, new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: pal.cloud, emissiveIntensity: 0.4 })));
  }
  w.clouds.visible = P.clouds !== false;
  // Autá na parkovisku a ceste majú rovnaké farby, nech bola predtým postavená ktorákoľvek krajina.
  if (L.seedAfterScenery) reseed(L.seedAfterScenery);
}

// Iné body svetiel (voda ↔ pevnina) do tej istej siete.
function setLights(w, list) {
  if (w.lightList === list) return;
  w.lightList = list;
  const made = new Lights(list);
  w.lights.mesh.geometry.dispose();
  w.lights.mesh.geometry = made.mesh.geometry;
  made.mesh.material.dispose();
}

function mast(g, f, pal) {
  g.cyl(0.42, 0.26, f.mast, 8, pal.trim, { x: f.x, y: f.mast / 2, z: f.z });
  g.cyl(1.1, 0.8, 0.8, 8, pal.concrete, { x: f.x, y: 0.4, z: f.z });
  g.ball(0.65, 0, pal.coin, { x: f.x, y: f.mast + 0.4, z: f.z });
}

function runwayLights(g, L, pal, lights) {
  const r = L.runway; const hw = r.width / 2 + 0.5;
  const lamp = (x, z, color, size = 2.4) => {
    g.cyl(0.22, 0.16, 0.45, 6, pal.trim, { x, y: 0.3, z });
    lights.push({ x, y: 0.65, z, color, size, day: 0 });
  };
  for (let x = r.x0; x <= r.x1 + 0.1; x += 14) for (const s of [-1, 1]) lamp(x, r.z + s * hw, pal.lightWhite, 2.8);
  for (let i = 0; i < 5; i++) { // zelený prah, červený koniec
    const z = r.z - 5.6 + i * 2.8;
    lights.push({ x: r.x0 - 1.5, y: 0.4, z, color: pal.lightGreen, size: 2.6 }, { x: r.x1 + 1.5, y: 0.4, z, color: pal.lightRed, size: 2.6 });
  }
  const t = L.taxiway;
  for (let x = t.x0 + 9; x <= t.x1 - 8; x += 12) {
    lamp(x, t.z + t.width / 2 + 0.4, pal.lightBlue, 1.9);
    if (x < L.apron.x0 - 2 || x > L.apron.x1 + 2) lamp(x, t.z - t.width / 2 - 0.4, pal.lightBlue, 1.9);
  }
}

/** Teplé kruhy svetla pod lampami, viditeľné len večer. */
function lightPools(list, pal) {
  const pos = []; const col = []; const c = new THREE.Color(pal.lightWarm); const n = 18;
  for (const p of list) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2; const b = ((i + 1) / n) * Math.PI * 2;
      pos.push(p.x, 0.2, p.z, p.x + Math.sin(a) * p.r, 0.2, p.z + Math.cos(a) * p.r, p.x + Math.sin(b) * p.r, 0.2, p.z + Math.cos(b) * p.r);
      col.push(c.r, c.g, c.b, 0, 0, 0, 0, 0, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('tint', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uNight: uniforms.night }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'attribute vec3 tint; varying vec3 vC; void main() { vC = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uNight; varying vec3 vC; void main() { gl_FragColor = vec4(vC * vC * 0.5 * uNight, 1.0); }',
  }));
  m.renderOrder = 2;
  // Cez deň pripočítavajú čiernu, teda ich nevidno: nekreslia sa. Poistka trojuholníkov ich ráta stále.
  Object.defineProperty(m.material, 'visible', { get: () => uniforms.night.value > 0, set() {} });
  return m;
}

function clouds(pal) {
  const g = new Geo();
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + rand() * 0.3; const r = range(150, 330); const y = range(78, 125); const s = range(0.8, 1.5);
    const n = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const q = range(5, 9) * s * (1 - Math.abs(i - (n - 1) / 2) * 0.18);
      g.ball(q, 1, pal.cloud, { x: Math.cos(a) * r + (i - n / 2) * 8 * s, y: y + rand() * 2, z: Math.sin(a) * r + range(-4, 4), s: [1.15, 0.62, 1], jitter: 0.02 });
    }
  }
  return g.build();
}
