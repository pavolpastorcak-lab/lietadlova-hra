// Mraky, búrky, vtáky a hviezdy letu: obraz vecí, ktoré vedú pravidlá (scenes/flight/rules.js). Pevný počet miest v troch
// inštancovaných sieťach a žiara hviezd. Vpravo sa obraz posunie za okraj okna, vľavo letí ďalej, kým nezmizne (math.js).
import * as THREE from '../three.js';
import { cloudShape, birdShape, starShape } from './shapes.js';
import { edgeShift, edgeSlope, outside, toWorld } from './math.js';

const KIND = { cloud: 'cloud', stormCloud: 'cloud', bird: 'bird', star: 'star' };
// Poradie ako v 2D: lietadlo pred všetkým, hviezda pred mrakom. Posun hĺbky, poloha na obraze ostáva presná.
const BIAS = { cloud: 0.02, bird: 0.018, star: 0.0158 };
const GOLDEN = 2.399;

function toneMat(u, bias) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: u.time, uTint: u.tint, uFlap: u.flap, uBias: { value: bias } },
    vertexShader: `
      attribute vec3 tone, alt; attribute float flap; attribute vec2 info;
      uniform float uTime, uFlap, uBias; varying vec3 vC;
      void main() {
        vec3 p = position;
        if (flap > 0.0) {
          float r = abs(p.z), a = sin(uTime * uFlap + info.y - r * 0.16) * 0.72 + 0.16;
          p.y += r * sin(a); p.z *= cos(a);
        }
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        // Hĺbka veci sa sploští a každá má svoju vrstvu, aby sa dva mraky cez seba nezarezávali.
        vec4 mid = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        gl_Position.z = (mix(mid.z / mid.w, gl_Position.z / gl_Position.w, 0.02) + uBias + info.y * 0.00024) * gl_Position.w;
        vC = mix(tone, alt, info.x);
      }`,
    fragmentShader: `
      uniform vec3 uTint; varying vec3 vC;
      void main() { gl_FragColor = vec4(vC * uTint, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

const GLOW_BIAS = 0.019;

function glowMat(c) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(c.glow) }, uSize: { value: c.glowSize }, uAlpha: { value: c.glowAlpha }, uBias: { value: GLOW_BIAS } },
    vertexShader: `
      uniform float uSize, uBias; varying vec2 vP;
      void main() {
        vP = position.xy;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mv.xy += position.xy * uSize * 0.5 * length(instanceMatrix[1].xyz);
        gl_Position = projectionMatrix * mv;
        gl_Position.z += uBias * gl_Position.w;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uAlpha; varying vec2 vP;
      void main() {
        float a = smoothstep(1.0, 0.25, length(vP));
        gl_FragColor = vec4(uColor, a * a * uAlpha);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
}

export class Actors {
  /** u = spoločné hodnoty letu { time, tint, flap }, spawnX = kde pravidlá veci tvoria */
  constructor(scene, cfg, u, spawnX) {
    Object.assign(this, { cfg, spawnX, live: [], count: 0 });
    const a = cfg.actors;
    this.meshes = {};
    for (const [kind, make] of [['cloud', cloudShape], ['bird', birdShape], ['star', starShape]]) {
      const n = a.slots[kind], geo = make(a[kind]), info = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
      geo.setAttribute('info', info);
      const m = this.meshes[kind] = new THREE.InstancedMesh(geo, toneMat(u, BIAS[kind]), n);
      m.frustumCulled = false;
      m.userData.info = info;
      scene.add(m);
    }
    const n = a.slots.star;
    this.glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), glowMat(a.star), n);
    this.glow.frustumCulled = false;
    this.glow.renderOrder = 7;
    scene.add(this.glow);
    this.o = new THREE.Object3D();
  }

  /** Veľkosť obrazu v px vrátane obrysu. */
  size(item, storm) {
    const s = this.cfg.actors[KIND[item.kind]], k = item.kind === 'stormCloud' ? storm : 1;
    const w = Math.max(s.w, (s.glowSize || 0) * 10);   // žiara hviezdy nesmie vykuknúť skôr než hviezda
    return { w: w * k, h: s.h * k, depth: s.depth * k };
  }

  reset(storm) { this.storm = storm; this.live = []; this.count = 0; }

  setWindow(win) {
    this.win = win;
    for (const s of this.live) s.slope = this.slopeOf(s);
  }

  slopeOf(s) { return edgeSlope(this.win, s.size, this.cfg.edge, this.spawnX); }

  spawn(item) {
    const kind = KIND[item.kind], same = this.live.filter((s) => s.kind === kind);
    if (same.length >= this.cfg.actors.slots[kind]) {   // najstarší už preletený ustúpi
      const old = same.find((s) => s.left || s.pop > 0) || same[0];
      this.live.splice(this.live.indexOf(old), 1);
    }
    const s = { item, kind, x: item.x, y: item.y, size: this.size(item, this.storm), phase: (this.count++ * GOLDEN) % 6.283, pulse: 0, pop: 0, left: false };
    s.slope = this.slopeOf(s);
    this.live.push(s);
  }

  find(item) { return this.live.find((s) => s.item === item); }
  gone(item) { const s = this.find(item); if (s) s.left = true; }
  collect(item) { const s = this.find(item); if (s) s.pop = 1e-6; }
  hit(item) { const s = this.find(item); if (s) s.pulse = 1; }

  /** Stred obrazu veci v herných px. */
  imageX(s) { return s.x + edgeShift(s.x - (s.item.dx || 0), s.slope, this.cfg.edge); }

  update(dt, speed, time) {
    const { pulse: P } = this.cfg.effects, A = this.cfg.actors, n = { cloud: 0, bird: 0, star: 0 }, o = this.o;
    this.live = this.live.filter((s) => {
      if (s.left) s.x -= speed * dt; else if (!s.pop) s.x = s.item.x;
      if (s.pop) { s.pop += dt / 0.25; if (s.pop >= 1) return false; }
      s.pulse = Math.max(0, s.pulse - (dt * 1000) / P.ms);
      return !(s.left && outside(this.imageX(s), this.win, s.size));
    });
    for (const s of this.live) {
      const m = this.meshes[s.kind], i = n[s.kind]++, p = toWorld(this.imageX(s), s.y);
      let k = s.item.kind === 'stormCloud' ? this.storm : 1;
      k *= 1 + P.scale * Math.sin(s.pulse * Math.PI);
      o.rotation.set(0, 0, 0);
      if (s.kind === 'star') {
        o.rotation.y = A.star.sway * Math.sin((time / A.star.swaySec) * Math.PI + s.phase);
        if (s.pop) { k *= s.pop < 0.4 ? 1 + s.pop * 1.6 : 1.64 * (1 - (s.pop - 0.4) / 0.6); p.y += 4 * s.pop; }
      } else if (s.kind === 'bird') { o.rotation.y = A.bird.yaw; p.y += 0.25 * Math.sin(time * 4 + s.phase); }
      o.position.set(p.x, p.y, 0);
      o.scale.setScalar(Math.max(k, 1e-3));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.userData.info.setXY(i, s.item.kind === 'stormCloud' ? 1 : 0, s.phase);
      if (s.kind === 'star') this.glow.setMatrixAt(i, o.matrix);
    }
    for (const [kind, m] of Object.entries(this.meshes)) {
      m.count = n[kind];
      m.visible = n[kind] > 0;
      m.instanceMatrix.needsUpdate = m.userData.info.needsUpdate = true;
    }
    this.glow.count = n.star;
    this.glow.visible = n.star > 0;
    this.glow.instanceMatrix.needsUpdate = true;
  }

  /** Pohľad zozadu: mraky a vtáky zboku sa nekreslia a hviezdy stoja naozaj v hĺbke (bez posunu vrstiev by zapadli za zem). */
  behind(on) {
    this.meshes.cloud.visible = this.meshes.bird.visible = this.meshes.star.visible = this.glow.visible = false;
    this.meshes.star.material.uniforms.uBias.value = on ? 0 : BIAS.star;
    this.glow.material.uniforms.uBias.value = on ? 0.00005 : GLOW_BIAS;
  }

  /** Hviezdy medzihry: list = [{ pos: [x, y, z], k (veľkosť), phase }], otočené k hráčovi. */
  stars(list, time) {
    const m = this.meshes.star, o = this.o, A = this.cfg.actors.star;
    list.forEach((s, i) => {
      o.position.set(...s.pos);
      o.rotation.set(0, -Math.PI / 2 + A.sway * Math.sin((time / A.swaySec) * Math.PI + s.phase), 0);
      o.scale.setScalar(Math.max(s.k, 1e-3));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      this.glow.setMatrixAt(i, o.matrix);
      m.userData.info.setXY(i, 0, 0);   // shader z fázy posúva hĺbku a žiara by hviezdu prekryla
    });
    m.count = this.glow.count = list.length;
    m.visible = this.glow.visible = list.length > 0;
    m.instanceMatrix.needsUpdate = this.glow.instanceMatrix.needsUpdate = m.userData.info.needsUpdate = true;
  }

  /** Všetky druhy naraz do záberu (príprava programov grafiky za oponou). */
  warm() {
    const at = new THREE.Matrix4();
    for (const m of [...Object.values(this.meshes), this.glow]) { m.count = 1; m.visible = true; m.setMatrixAt(0, at); m.instanceMatrix.needsUpdate = true; }
  }
}
