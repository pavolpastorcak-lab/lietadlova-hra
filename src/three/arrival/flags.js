// Štyri (alebo jedna) vlajky na stožiaroch pred lietadlom. Všetky látky sú jedna sieť s jedným plátnom (1 vykreslenie),
// stožiare druhá. Látka nesvieti zo scény (vlastné farby), takže v noci aj v snehu má pravé farby.
// Po zlom ťuku sa zatrasie a zosivie, po správnom sa zlé spustia a správna vyletí dopredu uprostred.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { worldMat } from '../material.js';
import { paintFlag, flagWidth, UNIT_H } from '../../ui/flagPaint.js';
import { clamp, easeInOut } from '../util.js';
import { clothCorners, loweredCorners } from './math.js';

const CW = 384, CH = 256, U = 16, V = 4, N = 4, STEP = (U + 1) * (V + 1);
let shared = null;   // plátno, textúra, materiál a sieť látok: raz za beh hry

function make() {
  const canvas = Object.assign(document.createElement('canvas'), { width: CW * 2, height: CH * 2 });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const g = new THREE.BufferGeometry(), index = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * STEP * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * STEP * 2), 2));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * STEP * 3), 3));
  for (let c = 0; c < N; c++) {
    for (let j = 0; j < V; j++) {
      for (let i = 0; i < U; i++) {
        const a = c * STEP + j * (U + 1) + i, b = a + U + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  g.setIndex(index);
  const material = new THREE.MeshBasicMaterial({ map, vertexColors: true, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  return { canvas, map, mesh };
}

const mix = (a, b, k) => a + (b - a) * k;


/** defs = flags.json → flags, keys = vlajky zľava, slots = math.flagSlots, pal = paleta. Jediná vlajka pulzuje stále. */
export function createFlags(scene, pal, cfg, defs, keys, slots) {
  const F = cfg.flags, { canvas, map, mesh } = (shared ||= make()), ctx = canvas.getContext('2d');
  const geo = mesh.geometry, pos = geo.attributes.position, uv = geo.attributes.uv, col = geo.attributes.color;
  const aspect = keys.map((k) => flagWidth(defs[k]) / UNIT_H);
  const cloth = keys.map(() => ({ shake: null, lower: null, win: null, beat: null }));
  const single = keys.length === 1;

  function paint(i, grey) {
    const x = (i % 2) * CW, y = Math.floor(i / 2) * CH, w = Math.round(aspect[i] * CH);
    ctx.clearRect(x, y, CW, CH);
    paintFlag(ctx, defs[keys[i]], x, y, w, CH);
    ctx.strokeStyle = F.edge;   // obrys: biela nezapadne do oblohy
    ctx.lineWidth = 7;
    ctx.strokeRect(x + 3.5, y + 3.5, w - 7, CH - 7);
    if (grey) {
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = '#808080';
      ctx.fillRect(x, y, w, CH);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = F.greyTint;
      ctx.fillRect(x, y, w, CH);
    }
    map.needsUpdate = true;
  }

  if (single) cloth[0].beat = 0;
  keys.forEach((_, c) => {
    paint(c, false);
    const u0 = (c % 2) * 0.5, v0 = 1 - Math.floor(c / 2) * 0.5, used = (aspect[c] * CH) / CW;
    for (let j = 0; j <= V; j++) {
      for (let i = 0; i <= U; i++) uv.setXY(c * STEP + j * (U + 1) + i, u0 + (i / U) * used * 0.5, v0 - (j / V) * 0.5);
    }
  });
  uv.needsUpdate = true;
  geo.setDrawRange(0, keys.length * U * V * 6);

  const g = new Geo();
  for (const s of slots) {
    g.cyl(0.16, 0.1, s.mast, 8, pal.trim, { x: s.x, y: s.mast / 2, z: s.z });
    g.cyl(0.5, 0.4, 0.35, 8, pal.concrete, { x: s.x, y: 0.3, z: s.z });
    g.ball(0.24, 0, pal.coin, { x: s.x, y: s.mast + 0.15, z: s.z });
  }
  const masts = new THREE.Mesh(g.build(), worldMat);
  scene.add(masts, mesh);
  mesh.visible = true;

  /** Rohy látky teraz (bez vlnenia). target(i) = kde má skončiť správna. */
  function corners(i, target) {
    const c = cloth[i], slot = slots[i];
    let at = clothCorners(slot, cfg, slot.h * aspect[i]);
    if (c.shake !== null) {
      const u = c.shake / F.shakeSec, dx = Math.sin(c.shake * 38) * F.shake * Math.max(0, 1 - u);
      const along = [Math.cos(cfg.camera.yaw) * dx, 0, -Math.sin(cfg.camera.yaw) * dx];
      at = at.map((p) => p.map((v, k) => v + along[k]));
    }
    if (c.lower !== null) at = loweredCorners(slot, cfg, at, easeInOut(clamp(c.lower / F.lowerSec, 0, 1)));
    if (c.win !== null) {
      const k = easeInOut(clamp(c.win / F.rightSec, 0, 1)), to = target(aspect[i]);
      at = at.map((p, n) => p.map((v, m) => mix(v, to[n][m], k)));
    }
    if (c.beat !== null) {   // pulz okolo stredu látky
      const u = c.beat / F.beatSec, grow = u < 1 || single ? 1 + F.pulse * Math.sin(Math.PI * (u % 1)) : 1;
      const mid = [0, 1, 2].map((m) => (at[0][m] + at[3][m]) / 2);
      at = at.map((p) => p.map((v, m) => mid[m] + (v - mid[m]) * grow));
    }
    return at;
  }

  return {
    aspect,
    update(dt, time, target) {
      const back = [Math.sin(cfg.camera.yaw), 0, Math.cos(cfg.camera.yaw)];
      cloth.forEach((c, n) => {
        for (const k of ['shake', 'lower', 'win', 'beat']) if (c[k] !== null) c[k] += dt;
        const [a, b, d, e] = corners(n, target), h = Math.hypot(a[0] - d[0], a[1] - d[1], a[2] - d[2]);
        for (let j = 0; j <= V; j++) {
          for (let i = 0; i <= U; i++) {
            const u = i / U, v = j / V, at = n * STEP + j * (U + 1) + i, wave = u * 7 - time * 5 + n;
            const p = [0, 1, 2].map((m) => mix(mix(a[m], b[m], u), mix(d[m], e[m], u), v));
            const ripple = Math.sin(wave) * F.ripple * h * u;
            pos.setXYZ(at, p[0] + back[0] * ripple, p[1] + Math.sin(u * 5.5 - time * 4.2 + n) * F.wave * h * u, p[2] + back[2] * ripple);
            const shade = 1 - F.shade * Math.max(0, Math.cos(wave)) * Math.min(1, u * 3);   // záhyby
            col.setXYZ(at, shade, shade, shade);
          }
        }
      });
      pos.needsUpdate = col.needsUpdate = true;
    },
    wrong(i) { cloth[i].shake = 0; paint(i, true); },
    right(i) { cloth.forEach((c, n) => { if (n === i) c.win = 0; else c.lower = 0; }); },
    pulse(i) { cloth[i].beat = 0; },
    /** Látky sa ukážu až po hlase pristátia; stožiare stoja od začiatku. */
    show(on) { mesh.visible = on; },
    dispose() {
      scene.remove(masts, mesh);
      masts.geometry.dispose();
    },
  };
}
