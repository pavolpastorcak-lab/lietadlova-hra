// Hranice štátov: jedna sieť z tenkých pásov (obyčajná čiara WebGL má len 1 px). Svetlý stred a jemne tmavší
// okraj, aby bolo čiaru vidieť na zelenej, piesku aj ľade. Viditeľnosť mení view.js podľa priblíženia.
import * as THREE from '../three.js';
import { decodeLines, unit } from './math.js';

// Dlhý úsek by sa ako tetiva zaryl pod povrch, preto sa doplnia medziľahlé body.
function densify(line, step) {
  const out = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  return out;
}

/** data = data/globe/borders.json, cfg = data/globe/view.json. Guľa má polomer 1, čiary ležia tesne nad pevninou. */
export function borderMesh(data, cfg) {
  const B = cfg.borders, r = 1 + cfg.mesh.lift + B.lift;
  const position = [], color = [], index = [];
  const core = new THREE.Color(B.color), edge = new THREE.Color(B.edge);
  const across = [[-B.width / 2, edge, B.edgeAlpha], [0, core, 1], [B.width / 2, edge, B.edgeAlpha]];
  for (const line of decodeLines(data)) {
    const pts = densify(line, B.step).map(([lon, lat]) => new THREE.Vector3(...unit(lon, lat)));
    const base = position.length / 3;
    pts.forEach((p, i) => {
      const side = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).cross(p).normalize();
      for (const [off, c, a] of across) {
        const v = p.clone().addScaledVector(side, off).normalize().multiplyScalar(r);
        position.push(v.x, v.y, v.z);
        color.push(c.r, c.g, c.b, a);
      }
      if (!i) return;
      for (const j of [0, 1]) {
        const q = base + (i - 1) * 3 + j, s = base + i * 3 + j;
        index.push(q, s, q + 1, q + 1, s, s + 1);
      }
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  geo.setIndex(index);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, forceSinglePass: true });   // jedno vykreslenie navyše, nie dve
  return new THREE.Mesh(geo, mat);
}
