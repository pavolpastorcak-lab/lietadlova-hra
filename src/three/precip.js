// Dážď a sneh: drobné častice v kvádri okolo miesta, na ktoré sa kamera pozerá. Jedno vykreslenie,
// žiadne veľké priehľadné plochy, pohyb počíta grafika. Čísla: data/port/places.json → weather.*.precip.
import * as THREE from './three.js';
import { uniforms } from './material.js';

const MAX = 1600;
const BOX = [210, 62, 210];

export class Precip {
  /** own = vlastné hodnoty letu (čas, veľkosť bodov), box = kváder častíc; bez nich ako na letisku. */
  constructor(scene, own = uniforms, box = BOX) {
    const pos = new Float32Array(MAX * 3).map(() => Math.random());
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.u = {
      uTime: own.time, uScale: own.pointScale, uDrift: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...box) },
      uFall: { value: 0 }, uSize: { value: 1 }, uMax: { value: 10 }, uSnow: { value: 0 }, uColor: { value: new THREE.Color() }, uAlpha: { value: 1 },
    };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `
        uniform float uTime, uScale, uFall, uSize, uMax, uSnow, uDrift; uniform vec3 uCenter, uBox;
        varying float vA;
        void main() {
          vec3 p = position * uBox;
          p.y -= uTime * uFall * (0.8 + 0.4 * fract(position.x * 17.0));
          p.x += uSnow * sin(uTime * 0.9 + position.z * 40.0) * 2.0 - uTime * uDrift;
          vec3 lo = uCenter - vec3(uBox.x * 0.5, 0.0, uBox.z * 0.5);
          p = mod(p - lo, uBox) + lo;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          vA = smoothstep(16.0, 50.0, -mv.z);
          gl_PointSize = clamp(uSize * uScale / -mv.z, 2.0, uMax * uScale / 1040.0);
        }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uAlpha, uSnow; varying float vA;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float a = uSnow > 0.5 ? smoothstep(0.5, 0.22, length(d))
            : smoothstep(0.1, 0.035, abs(d.x + d.y * 0.2)) * smoothstep(0.5, 0.3, abs(d.y));
          if (a * vA < 0.03) discard;
          gl_FragColor = vec4(uColor, a * vA * uAlpha);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** p = precip miesta alebo null; lite = úsporný režim (polovica častíc). */
  set(p, lite) {
    this.mesh.visible = !!p;
    if (!p) return;
    const u = this.u;
    u.uSnow.value = p.mode === 'snow' ? 1 : 0;
    u.uFall.value = p.fall; u.uSize.value = p.size; u.uMax.value = p.max; u.uAlpha.value = p.alpha;
    u.uColor.value.set(p.color);
    this.mesh.geometry.setDrawRange(0, Math.min(MAX, Math.round(p.count * (lite ? 0.5 : 1))));
  }

  update(target) { this.u.uCenter.value.set(target.x, 0, target.z); }
}
