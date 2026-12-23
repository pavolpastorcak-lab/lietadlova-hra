// Snímka rontgen-veci.png: každá vec ako obrys v röntgene a ako predmet v ruke, v skutočnej veľkosti hry
// (herné px pri okne 1280×800), s menom. Kreslí ju stránka tými istými modulmi ako hra.
export async function itemSheet(game, shot) {
  if (!process.env.ROBOT_SHOTS) return;
  await game.run(async () => {
    const get = (p) => import(new URL(p, document.baseURI).href);
    const [hall, xray, draw, item, THREE] = await Promise.all(
      ['src/systems/hall.js', 'src/systems/xray.js', 'src/ui/hall/xrayScreen.js', 'src/three/hall/xrayItem.js', 'src/three/three.js'].map(get));
    const { items, hall: cfg } = hall.config(), lib = xray.library(items);
    const CW = 426, CH = 200, W = 1280, H = CH * Math.ceil(items.items.length / 3);
    const sheet = document.createElement('canvas');
    sheet.id = 'sheet';
    sheet.width = W; sheet.height = H;
    sheet.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#eaf6f4';
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#eaf6f4';
    ctx.fillRect(0, 0, W, H);

    const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    gl.setSize(214, CH);
    const scene = new THREE.Scene(), l = cfg.light;
    const sun = new THREE.DirectionalLight(l.sun, l.sunI);
    sun.position.set(...l.dir);
    scene.add(sun, new THREE.HemisphereLight(l.sky, l.ground, l.hemiI));
    const cam = new THREE.OrthographicCamera(-107, 107, CH / 2, -CH / 2, 1, 1000);
    cam.position.z = 400;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });

    items.items.forEach((def, n) => {
      const { shape } = lib.get(def.id), col = n % 3, row = Math.floor(n / 3), x = col * CW, y = row * CH;
      ctx.save();
      ctx.translate(x + CW / 4, y + CH / 2 - 8);
      ctx.globalCompositeOperation = 'multiply';
      const c = document.createElement('canvas');
      c.width = 220; c.height = 200;
      const g = c.getContext('2d');
      g.translate(110, 100);
      draw.drawItem(g, shape);
      ctx.drawImage(c, -110, -100);
      ctx.restore();
      const mesh = new THREE.Mesh(item.itemGeometry(shape), mat);
      mesh.rotation.set(-0.12, 0.25, 0);
      mesh.scale.setScalar(1.12);   // ako v ruke
      scene.add(mesh);
      gl.render(scene, cam);
      ctx.drawImage(gl.domElement, x + CW / 2, y - 8);
      scene.remove(mesh);
      mesh.geometry.dispose();
      ctx.fillStyle = '#14202e';
      ctx.font = '16px system-ui';
      ctx.fillText(`${def.name}${def.bad ? ' (zakázané)' : ''}`, x + 6, y + CH - 6);
      ctx.strokeStyle = '#b9d6d4';
      ctx.strokeRect(x, y, CW, CH);
    });
    gl.dispose();
    document.body.appendChild(sheet);
  });
  await game.viewport(1280, 1400);
  await game.pause(300);
  await shot(game, 'veci');
  await game.run(() => document.getElementById('sheet').remove());
  await game.viewport(1280, 800);
}
