// Materiály: jeden pre celý svet (farby vo vrcholoch + nočné svietenie), duch stavby, svetelné body, obloha.
import * as THREE from './three.js';

/** Zdieľané hodnoty pre všetky shadery. night 0..1, time v sekundách. */
export const uniforms = {
  night: { value: 0 },
  time: { value: 0 },
  warm: { value: new THREE.Color() },
  pointScale: { value: 800 },
};

/** own = vlastné hodnoty (3D let má svoju noc, čas aj svetlo); bez nich spoločné hodnoty letiska. */
// skin = glow pod 0,7 svieti vlastnou farbou (zvieratká: v noci ostanú zelené či fialovosivé, oči nad 0,7 ostanú teplé).
export function patch(m, own = uniforms, skin = false) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = own.night;
    s.uniforms.uWarm = own.warm;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;')
      .replace('#include <color_vertex>', `
        vColor = vec4(color, 1.0);
        #ifdef USE_INSTANCING_COLOR
          if (glow < -0.5) vColor.rgb *= instanceColor.rgb;
        #endif
        vGlow = glow;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;\nuniform vec3 uWarm;\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', `
        float lit = clamp(vGlow, 0.0, 1.0) * uNight;
        vec3 lamp = ${skin ? 'vGlow > 1.5 || vGlow < 0.7' : 'vGlow > 1.5'} ? vColor.rgb : uWarm;
        diffuseColor.rgb *= 1.0 - lit * 0.75;
        totalEmissiveRadiance += lamp * lit * (vGlow > 1.5 ? 1.0 : min(vGlow, 1.0));`);
  };
  m.customProgramCacheKey = () => (skin ? 'tvor' : 'svet');
  return m;
}

export const worldMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }));
export const creatureMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), uniforms, true);
/** Lesklejší lak pre lietadlá a autá. */
export const glossMat = patch(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 45 }));

export const ghostMat = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.4, depthWrite: false });

/** Tieň lietadla premietnutý na zem; stencil bráni tomu, aby sa prekryté časti stmavili dvakrát. */
export const planarShadowMat = new THREE.MeshBasicMaterial({
  transparent: true, opacity: 0.32, depthWrite: false, fog: false,
  stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0,
  stencilZPass: THREE.IncrementStencilOp,
});

/** Farby spoločných materiálov z palety. Volá sa raz pri štarte. */
export function paintMaterials(pal) {
  uniforms.warm.value.set(pal.windowGlow); glossMat.specular.set(pal.gloss); planarShadowMat.color.set(pal.planeShadow);
}

/** Svetelné body (dráha, lampy, svetlá lietadla) = jedno vykreslenie na skupinu. */
export class Lights {
  /** items: { x, y, z, color, size, day (0..1 svieti aj cez deň), blink (Hz), phase } */
  constructor(items, own = uniforms) {
    const n = items.length;
    const pos = new Float32Array(n * 3); const color = new Float32Array(n * 3); const info = new Float32Array(n * 4);
    const c = new THREE.Color();
    items.forEach((q, i) => {
      pos.set([q.x, q.y, q.z], i * 3);
      c.set(q.color); color.set([c.r, c.g, c.b], i * 3);
      info.set([q.size || 2, q.day || 0, q.blink || 0, q.phase || 0], i * 4);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('tint', new THREE.BufferAttribute(color, 3));
    g.setAttribute('info', new THREE.BufferAttribute(info, 4));
    this.grow = { value: 1 };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uNight: own.night, uTime: own.time, uScale: own.pointScale, uGrow: this.grow },
      vertexShader: `
        attribute vec3 tint; attribute vec4 info;
        uniform float uNight; uniform float uTime; uniform float uScale; uniform float uGrow;
        varying vec3 vC;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float on = max(uNight, info.y);
          if (info.z > 0.0) on *= smoothstep(0.55, 0.95, fract(uTime * info.z + info.w));
          vC = tint * on;
          gl_PointSize = on * uGrow < 0.02 ? 0.0 : clamp(info.x * uGrow * uScale / -mv.z, 2.0, 90.0);
        }`,
      fragmentShader: `
        varying vec3 vC;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = smoothstep(1.0, 0.0, d);
          float core = smoothstep(0.34, 0.12, d);
          gl_FragColor = vec4(vC * a * a * 0.55 + (vC * 0.6 + 0.4 * max(vC.r, max(vC.g, vC.b))) * core, 1.0);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    this.mesh.renderOrder = 6;
  }
}

/** Obloha: prechod troch farieb, slnko alebo mesiac, hviezdy. Kreslí sa až za svetom, aby šetrila výkon. */
/** span = výšky, medzi ktorými sa farby miešajú [low → mid, mid → top od, do]. */
export function makeSky(own = uniforms, span = ['0.2', '0.14', '0.7']) {
  const u = {
    top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() },
    sunCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, uNight: own.night,
  };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `
      varying vec3 vD;
      void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 sunCol; uniform vec3 sunDir; uniform float uNight;
      varying vec3 vD;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
      void main() {
        vec3 d = normalize(vD);
        vec3 c = mix(low, mid, smoothstep(0.0, ${span[0]}, d.y));
        c = mix(c, top, smoothstep(${span[1]}, ${span[2]}, d.y));
        float s = dot(d, sunDir);
        c += sunCol * (0.28 * pow(max(s, 0.0), 24.0) + smoothstep(0.9975, 0.9982, s)) * (1.0 - 0.35 * uNight);
        if (uNight > 0.3 && d.y > 0.03) {
          vec3 q = d * 70.0; vec3 id = floor(q); vec3 f = fract(q) - 0.5;
          float h = hash(id);
          c += step(0.955, h) * smoothstep(0.22, 0.02, length(f)) * (uNight - 0.3) * (0.5 + h * 0.6);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  return { mesh, u };
}
