// Materiály suvenírov: „matcap“ (nakreslený odlesk na guli) z farieb v data/port/album.json. Nezávisí od svetiel
// scény ani od noci, takže bronz, striebro a zlato vyzerajú vždy rovnako.
import * as THREE from '../three.js';

export const TIERS = ['bronze', 'silver', 'gold'];   // stupeň 1, 2, 3
const SIZE = 256, R = SIZE / 2;

function radial(g, x, y, r, stops) {
  const fill = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([at, color]) => fill.addColorStop(at, color));
  g.fillStyle = fill;
  g.fillRect(0, 0, SIZE, SIZE);
}

// { shadow, base, light, glint, center (svetlý stred = rovné plochy k divákovi), band (tmavý pás dole = kov, 0..1) }
function paint(c) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d');
  radial(g, R - 24, R - 40, R * 1.35, [[0, c.light], [0.45, c.base], [1, c.shadow]]);
  if (c.center) radial(g, R - 6, R - 14, R * 0.62, [[0, `${c.light}${c.center}`], [1, `${c.light}00`]]);
  if (c.band) {
    const band = g.createLinearGradient(0, R - 10, 0, SIZE);
    band.addColorStop(0, `${c.shadow}00`);
    band.addColorStop(0.35, c.shadow);
    band.addColorStop(0.75, `${c.light}ff`);
    band.addColorStop(1, c.base);
    g.globalAlpha = c.band;
    g.fillStyle = band;
    g.fillRect(0, 0, SIZE, SIZE);
    g.globalAlpha = 1;
  }
  radial(g, R - 40, R - 54, R * 0.42, [[0, c.glint], [0.35, `${c.glint}cc`], [1, `${c.glint}00`]]);
  radial(g, R + 62, R + 20, R * 0.3, [[0, `${c.glint}88`], [1, `${c.glint}00`]]);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** matcaps = { bronze, silver, gold, enamel } → { metal: [3 materiály podľa stupňa], enamel, dispose() }. */
export function createMaterials(matcaps) {
  const mat = (c) => new THREE.MeshMatcapMaterial({ matcap: paint(c), vertexColors: true, fog: false });
  const metal = TIERS.map((id) => mat(matcaps[id])), enamel = mat(matcaps.enamel);
  return {
    metal, enamel,
    dispose() { [...metal, enamel].forEach((m) => { m.matcap.dispose(); m.dispose(); }); },
  };
}
