// Figúrka suveníru z receptu v data/souvenirs/models-*.json: kovová sieť (farbu dodá stupeň, vrcholy nesú len
// odtieň) a prípadne smalt v skutočnej farbe (rovnaký vo všetkých stupňoch). Podstavec je spoločný.
//
// Diel receptu (dĺžky v jednotkách figúrky: podstavec má vrch v y = 0, výška do 1,2, polomer do 0,6):
//  { "box": [š, v, h] } | { "panel": [š, v] } (jedna plôška čelom k +z) | { "face": [[x, y], …] } (to isté, mnohouholník)
//  | { "disc": [r, hrán] } (kruh čelom k +z) | { "cyl": [dole, hore, v, hrán] } | { "ball": [r, jemnosť] }
//  | { "lathe": [[r, y], …] (zdola hore), "seg", "phi": [od°, oblúk°] } | { "plate": [[x, y], …], "h" hrúbka, "bevel" }
//  | { "torus": [R, r, oblúk°, hrán prierezu, dielov] } | { "bar": [x0,y0,z0, x1,y1,z1, r0, r1, hrán] }
//  Spoločné: "p" poloha, "r" natočenie v stupňoch, "sc" mierka, "c" odtieň 0–2, "e" farba smaltu, "flat" ostré hrany,
//  "at" zoznam polôh pre kópie (namiesto "p"), "ry" zoznam natočení ku kópiám,
//  "ring": [R, počet, od°, oblúk°, stlačenie z] = kópie dookola osi y, natočené čelom von.
//  Len ozdoby letiska: "glow" svetlo v noci (1 teplé okno, 2 vlastnou farbou).
import * as THREE from '../three.js';
import { Geo } from '../geo.js';

const RAD = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const vec2 = (list) => list.map(([x, y]) => new THREE.Vector2(x, y));

// Geometria dielu a jeho vlastná matica (len tyč ju potrebuje).
function make(part) {
  if (part.box) return { g: new THREE.BoxGeometry(...part.box), flat: true };
  if (part.panel) return { g: new THREE.PlaneGeometry(...part.panel), flat: true };
  if (part.face) return { g: new THREE.ShapeGeometry(new THREE.Shape(vec2(part.face))), flat: true };
  if (part.disc) return { g: new THREE.CircleGeometry(...part.disc), flat: true };
  if (part.cyl) {
    const [r0, r1, h, seg] = part.cyl;
    return { g: new THREE.CylinderGeometry(r1, r0, h, seg, 1), flat: seg < 7 };
  }
  if (part.ball) return { g: new THREE.IcosahedronGeometry(part.ball[0], part.ball[1]), flat: part.ball[1] === 0 };
  if (part.lathe) {
    const [from, arc] = part.phi || [0, 360];
    return { g: new THREE.LatheGeometry(vec2(part.lathe), part.seg || 10, from * RAD, arc * RAD) };
  }
  if (part.plate) {
    const b = part.bevel || 0;
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(vec2(part.plate)),
      { depth: part.h, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1 });
    g.translate(0, 0, -part.h / 2);
    return { g, flat: true };
  }
  if (part.torus) {
    const [R, r, arc, radial, tubular] = part.torus;
    return { g: new THREE.TorusGeometry(R, r, radial, tubular, arc * RAD) };
  }
  if (part.bar) {
    const [x0, y0, z0, x1, y1, z1, r0, r1, seg] = part.bar;
    const from = new THREE.Vector3(x0, y0, z0), to = new THREE.Vector3(x1, y1, z1);
    const dir = to.clone().sub(from), len = dir.length();
    const matrix = new THREE.Matrix4().compose(from.add(to).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), new THREE.Vector3(1, 1, 1));
    return { g: new THREE.CylinderGeometry(r1, r0, len, seg, 1), flat: seg < 7, matrix };
  }
  throw new Error(`neznámy diel: ${Object.keys(part)[0]}`);
}

// Kópie dielu: [x, y, z, natočenie okolo y v radiánoch].
function places(part) {
  const [, ry] = part.r || [0, 0, 0], [px, py, pz] = part.p || [0, 0, 0];
  if (part.ring) {
    const [R, n, from, arc, squeeze = 1] = part.ring;
    return Array.from({ length: n }, (_, i) => {
      const a = (from + (arc * i) / (arc >= 360 ? n : Math.max(1, n - 1))) * RAD;
      return [px + R * Math.cos(a), py, pz + R * squeeze * Math.sin(a), Math.PI / 2 - a + ry * RAD];
    });
  }
  return (part.at || [[px, py, pz]]).map((at, i) => [...at, (part.ry ? part.ry[i] : ry) * RAD]);
}

function put(geo, part, color) {
  const { g, flat, matrix } = make(part);
  const [rx, , rz] = (part.r || [0, 0, 0]).map((v) => v * RAD);
  places(part).forEach(([x, y, z, ry]) => {
    geo.add(g, color, { x, y, z, rx, ry, rz, s: part.sc, matrix, smooth: !(part.flat || flat), glow: part.glow });
  });
  g.dispose();
}

// Kov: farba stúpa zdola hore a sprava doľava tmavne, aby rovné plochy neboli jednoliate (matné).
function shine(geo, from) {
  for (let i = from; i < geo.p.length; i += 3) {
    const u = Math.min(1, Math.max(0, (geo.p[i + 1] - 0.4 * geo.p[i] + 0.1) / 1.25));
    const k = 0.78 + 0.42 * u;
    geo.c[i] *= k; geo.c[i + 1] *= k; geo.c[i + 2] *= k;
  }
}

/** Ozdoba letiska (data/decor/models.json): rovnaké diely, ale v metroch, pätou na y = 0, bez podstavca a kovu;
 *  každý diel má prirodzenú farbu "e". Vráti { geometry, triangles }. */
export function buildDecor(recipe) {
  const geo = new Geo();
  recipe.parts.forEach((part) => put(geo, part, part.e));
  const triangles = geo.triangles;
  return { geometry: geo.build(), triangles };
}

/** recipe = { parts: […] }; look = { shades: [3 sivé], pedestal: diely }. allMetal = smalt sa preleje do kovu.
 *  Vráti { metal, enamel (alebo null), triangles }. Geometrie uvoľní volajúci. */
export function buildSouvenir(recipe, look, { allMetal = false } = {}) {
  const metal = new Geo(), enamel = new Geo();
  look.pedestal.forEach((part) => put(metal, part, look.shades[part.c || 0]));
  const stand = metal.p.length;
  recipe.parts.forEach((part) => {
    if (part.e && !allMetal) put(enamel, part, part.e);
    else put(metal, part, look.shades[part.c || 0]);
  });
  shine(metal, stand);
  const triangles = metal.triangles + enamel.triangles;
  return { metal: metal.build(), enamel: enamel.triangles ? enamel.build() : null, triangles };
}
