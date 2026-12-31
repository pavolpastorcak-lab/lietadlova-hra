// Cudzie lietadlo na druhej dráhe (K3), len v domácom meste: stojí tam, keď sa letisko ukáže, a po chvíli pokoja
// raz za návštevu vzlietne. Bez ťuku, zvuku a save; nič sa kvôli nemu neskrýva: ak sa nezmestí do rozpočtu,
// neukáže sa. Počíta sa v update() scény, takže pauza ani skrytá karta ho neposunú. Model: three/foreign.js.
import * as data from '../../systems/data.js';
import * as port3d from '../../systems/port3d.js';

/** kit = port3d.buildKit(), room(trojuholníky) = poistka rozpočtu. Vráti null, kde druhá dráha nie je (iné mesto). */
export function createForeign({ scene, world, kit, room = port3d.room }) {
  const cfg = data.get('port/game').foreign, strip = world.place?.shape?.strip;
  const model = cfg && data.get('port/models').find((m) => m.id === cfg.plane);
  if (!model || !strip || !kit?.foreign) return null;
  const F = kit.foreign;
  const mesh = F.build(model, world.pal, cfg.livery);
  F.place(mesh, F.flight(cfg, 0), strip.z);
  mesh.visible = false;
  world.scene.add(mesh);

  let waited = 0, flew = -1, gone = false, fits = false, key = '';

  // Rozpočet sa prepočíta, len keď sa letisko zmenilo (stavba, väčší terminál, druhá polovica stromov).
  function fit() {
    const now = `${world.buildings.terminal.geometry.id}:${world.meshes.things.geometry.id}:${world.extraTrees.visible}:${world.clouds.visible}:${world.night > 0}`;
    if (now === key) return fits;
    key = now;
    mesh.visible = false;
    fits = room(mesh.userData.triangles);
    return fits;
  }
  const finish = () => { gone = true; mesh.visible = false; };

  return {
    update(ms) {
      if (gone) return;
      if (scene.construction?.active) {   // stojace sa skryje a po fajke vráti, letiace už nie
        waited = 0;
        key = '';
        mesh.visible = false;
        if (flew >= 0) finish();
        return;
      }
      if (flew >= 0) {
        flew += ms / 1000;
        const p = F.flight(cfg, flew);
        if (p.done) finish(); else F.place(mesh, p, strip.z);
        return;
      }
      mesh.visible = fit();
      if (!mesh.visible || scene.busy || scene.zooming || world.locked || !F.inView(world.rig.cam, mesh.position)) return;
      waited += ms;
      if (waited >= cfg.waitMs) flew = 0;
    },
    /** Testovací robot: nečakaj na pokoj. */
    go() { if (!gone && flew < 0 && mesh.visible) flew = 0; },
    state: () => ({ visible: mesh.visible, flying: flew >= 0 && !gone, gone, waited,
      x: mesh.position.x, y: mesh.position.y, triangles: mesh.userData.triangles }),
    remove() {
      world.scene.remove(mesh);
      mesh.geometry.dispose();
    },
  };
}
