// Kreslenie albumu suvenírov: police, figúrky spojené po materiáloch (bronz, striebro, zlato, smalt, tiene) a detail
// jednej figúrky nad závojom. Jednotky sveta = herné px (X doprava, Y = −gy), kamera s malým zorným uhlom, takže
// v rovine z = 0 sedí všetko presne na herné súradnice. Rozloženie: math.js, čísla: data/port/album.json → sheet.
import * as THREE from '../three.js';
import { Geo } from '../geo.js';
import { buildSouvenir } from './shape.js';
import { decorLayout, giftLayout, layout } from './math.js';
import { decorGeometry } from './decor.js';
import { decorShelf } from './lawn.js';
import { figure, materials, merge } from './stock.js';

const FOV = 10, RAD = Math.PI / 180, BASE = -0.09;
const Z = { shelf: -120, veil: 150, detail: 320 };

/** data = { cfg (album.json), souvenirs, models }, tiers = { mesto: 0–3 }, lit = { polica: 0–3 },
 *  decor = [{ id, n, recipe }] v poradí získavania (polička ozdôb; prázdne = nie je), gifts = { mesto: to isté }
 *  (ozdoby za prvú návštevu vpravo od poličiek, math.giftLayout) */
export function albumView({ cfg, souvenirs, models }, tiers, lit, decor = [], gifts = {}) {
  const S = cfg.sheet, C = S.colors, { shelves, cells, pages } = layout(cfg, souvenirs), mats = materials(cfg);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.back);
  const camera = new THREE.PerspectiveCamera(FOV, 1.6, 100, 20000);
  const made = [], own = [];   // geometrie a materiály na uvoľnenie

  // Police: každá strana v jednej sieti. Plná polica svieti farbou najnižšieho stupňa.
  const boards = Array.from({ length: pages }, () => new Geo());
  for (const s of shelves) {
    const quad = (x, y, w, h, color, z) => {
      const g = new THREE.PlaneGeometry(w, h);
      boards[s.page].add(g, color, { x: x + w / 2, y: -(y + h / 2), z });
      g.dispose();
    };
    // zlatá polička má aj hrubší zlatý rám, lebo svetlé pozadie by samo od prázdnej nerozoznal
    const gold = lit[s.id] === 3, rim = gold ? 8 : 4;
    quad(s.x - 8, s.y, s.w + 16, s.h, gold ? C.goldFrame : C.edge, Z.shelf);
    quad(s.x - 8 + rim, s.y + rim, s.w + 16 - 2 * rim, s.h - 2 * rim, lit[s.id] ? C.tiers[lit[s.id] - 1] : C.panel, Z.shelf + 1);
    quad(s.x - 8, s.y + s.foot, s.w + 16, 12 * s.k, C.board, Z.shelf + 2);
    quad(s.x - 8, s.y + s.foot + 12 * s.k, s.w + 16, 3 * s.k, C.edge, Z.shelf + 2);
  }
  const garden = decorLayout(cfg, decor.map((d) => d.id));
  if (decor.length) decorShelf(boards[0], S.decor, garden.box, Z.shelf);   // ozdoby sú na prvej strane
  const side = giftLayout(cfg, souvenirs, shelves), slots = side.cells.filter((c) => gifts[c.city]);
  if (slots.length) for (const box of side.boxes) decorShelf(boards[box.page], S.decor, box, Z.shelf);
  const basic = (options) => { const m = new THREE.MeshBasicMaterial({ fog: false, ...options }); own.push(m); return m; };
  const add = (geometry, material, z = 0, parent = scene) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.z = z;
    mesh.frustumCulled = false;
    parent.add(mesh);
    made.push(geometry);
    return mesh;
  };
  const sheets = boards.map(() => { const group = new THREE.Group(); group.visible = false; scene.add(group); return group; });
  sheets[0].visible = true;
  const boardLook = basic({ vertexColors: true });
  const backs = boards.map((g, i) => add(g.build(), boardLook, 0, sheets[i]));

  // Figúrky na policiach: podľa materiálu do spoločných sietí; nezískaná je plochá tieňová silueta bez lesku.
  const sorted = sheets.map(() => ({ bronze: [], silver: [], gold: [], enamel: [], missing: [] }));
  const names = ['bronze', 'silver', 'gold'];
  const place = (cell) => new THREE.Matrix4().compose(
    new THREE.Vector3(cell.x + cell.w / 2, -(cell.y + cell.foot) - BASE * cell.unit, 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(cfg.view.tilt * RAD, cfg.view.yaw * RAD, 0, 'XYZ')),
    new THREE.Vector3(cell.unit, cell.unit, cell.unit));
  for (const cell of cells) {
    const tier = tiers[cell.city] || 0, b = buildSouvenir(models[cell.city], cfg, { allMetal: !tier }), matrix = place(cell);
    const groups = sorted[cell.page];
    if (tier) {
      groups[names[tier - 1]].push({ city: cell.city, geometry: b.metal, matrix });
      if (b.enamel) groups.enamel.push({ city: cell.city, geometry: b.enamel, matrix });
    } else groups.missing.push({ city: cell.city, geometry: b.metal, matrix });
  }
  // Ozdoby: získané v prirodzených farbách (k smaltu), nezískané ako tieň, takže polička nestojí vykreslenie navyše.
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(cfg.view.tilt * RAD, cfg.view.yaw * RAD, 0, 'XYZ'));
  // fit = najväčšia šírka v px (trávnik pri poličke je úzky): širšia ozdoba (taxík) sa zmenší, aby neprečnievala.
  const plant = (page, cell, d, foot, unit, fit = Infinity) => {
    const { geometry } = decorGeometry(d.recipe);
    const turned = geometry.clone().applyQuaternion(tilt);
    turned.computeBoundingBox();
    const { min, max } = turned.boundingBox, U = Math.min(unit, fit / 2 / Math.max(-min.x, max.x));
    turned.dispose();
    sorted[page][d.n > 0 ? 'enamel' : 'missing'].push({ city: `deco:${d.id}`, geometry,
      matrix: new THREE.Matrix4().compose(new THREE.Vector3(cell.x + cell.w / 2, -(cell.y + foot), 0), tilt, new THREE.Vector3(U, U, U)) });
  };
  decor.forEach((d, i) => plant(0, garden.cells[i], d, S.decor.foot, S.decor.unit));
  slots.forEach((c) => plant(c.page, c, gifts[c.city], c.foot, c.unit, S.gifts.fit));
  const material = {
    bronze: mats.metal[0], silver: mats.metal[1], gold: mats.metal[2], enamel: mats.enamel, missing: basic({ color: C.missing }),
  };
  const ghosts = [];
  sorted.forEach((groups, page) => {
    for (const [name, list] of Object.entries(groups)) {
      if (!list.length) continue;
      const mesh = add(merge(list), material[name], 0, sheets[page]);
      if (name === 'missing') {
        const at = mesh.geometry.attributes.position;
        let from = 0;
        const ranges = new Map(list.map((l) => { const r = [from, from + l.geometry.attributes.position.count]; from = r[1]; return [l.city, r]; }));
        ghosts.push({ at, ranges, rest: at.array.slice() });
      }
      list.forEach((l) => l.geometry.dispose());
    }
  });

  // Detail: závoj cez police a jedna veľká figúrka, ktorou sa dá otáčať.
  const veil = add(new THREE.PlaneGeometry(6000, 6000), basic({ color: C.veil, transparent: true, opacity: 0.9, depthWrite: false }), Z.veil);
  veil.visible = false;
  let big = null, dist = 1000, eye = { x: 0, y: 0 }, win = null;

  const pose = () => {
    if (!big) return;
    const D = S.detail, k = (dist - Z.detail) / dist, x = D.x, y = -D.y - BASE * D.unit;
    big.holder.position.set(eye.x + (x - eye.x) * k, eye.y + (y - eye.y) * k, Z.detail);
    big.holder.scale.setScalar(D.unit * k);
    veil.position.set(eye.x, eye.y, Z.veil);
  };

  const close = () => {
    if (!big) return;
    scene.remove(big.holder);
    big.fig.dispose();
    big = null;
    veil.visible = false;
  };

  let page = 0;
  return {
    scene, camera, pages,
    get page() { return page; },
    /** Bunky, poličky a ozdoby len z otvorenej strany: ťuk a vlajky sa na druhej nemajú čoho chytiť. */
    get cells() { return cells.filter((c) => c.page === page); },
    get shelves() { return shelves.filter((s) => s.page === page); },
    get garden() { return decor.length && page === 0 ? garden : null; },
    get slots() { return slots.filter((c) => c.page === page); },
    setPage(n) {
      if (!sheets[n] || n === page) return false;
      close();
      page = n;
      sheets.forEach((group, i) => { group.visible = i === n; });
      return true;
    },
    get open() { return big?.city || null; },
    /** Okno w×h CSS px, f = mierka a roh hernej plochy (ui/hudParts.frame). */
    aim(w, h, f) {
      const vh = h / f.k;
      dist = vh / 2 / Math.tan((FOV * RAD) / 2);
      win = { h, f };
      eye = { x: (w / 2 - f.x) / f.k, y: -(h / 2 - f.y) / f.k };
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      camera.position.set(eye.x, eye.y, dist);
      camera.lookAt(eye.x, eye.y, 0);
      // dosky sú za figúrkami: zväčšiť okolo oka, nech ich perspektíva neposunie oproti figúrkam a vlajkám
      const k = (dist - Z.shelf) / dist;
      for (const b of backs) {
        b.scale.set(k, k, 1);
        b.position.set(eye.x * (1 - k), eye.y * (1 - k), 0);
      }
      pose();
    },
    detail(city, tier) {
      close();
      const fig = figure(cfg, models[city], tier), holder = new THREE.Group(), spin = new THREE.Group();
      holder.rotation.x = cfg.view.tilt * RAD;
      spin.add(fig.group);
      holder.add(spin);
      scene.add(holder);
      big = { city, fig, holder, spin };
      veil.visible = true;
      pose();
    },
    turn(yaw) { if (big) big.spin.rotation.y = yaw; },
    /** Pre robota: kde je na obrazovke (herné px) vrch dosky každej poličky; má sedieť na want = päta figúrok. */
    boardTops() {
      camera.updateMatrixWorld();
      backs[page].updateMatrixWorld(true);
      const v = new THREE.Vector3();
      return this.shelves.map((s) => {
        v.set(s.x + s.w / 2, -(s.y + s.foot), Z.shelf + 2).applyMatrix4(backs[page].matrixWorld).project(camera);
        return { want: s.y + s.foot, at: (((1 - v.y) / 2) * win.h - win.f.y) / win.f.k };
      });
    },
    close,
    /** Zatrasie tieňovou siluetou mesta; u = 0..1, pri 1 je späť na mieste. */
    wiggle(city, u) {
      const ghost = ghosts.find((g) => g.ranges.has(city)), range = ghost?.ranges.get(city);
      if (!range) return;
      const dx = u >= 1 ? 0 : Math.sin(u * Math.PI * 6) * (1 - u) * 9;
      for (let i = range[0]; i < range[1]; i++) ghost.at.array[i * 3] = ghost.rest[i * 3] + dx;
      ghost.at.needsUpdate = true;
    },
    dispose() {
      close();
      made.forEach((g) => g.dispose());
      own.forEach((m) => m.dispose());
    },
  };
}
