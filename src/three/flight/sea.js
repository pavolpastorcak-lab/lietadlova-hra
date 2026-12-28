// Hladina pod letom: jedna rovina po obzor (rieky, jazerá aj more). Do diaľky bledne pomalšie než zem, aby bolo more vidno
// až po obzor, a svetlé vlnky ubiehajú s krajinou, takže aj nad vodou je cítiť rýchlosť.
import * as THREE from '../three.js';

export class Sea {
  /** cfg = flight.json → land, wave = sky.wave { size: [x, z], share, alpha, fade: [od, do] } */
  constructor(scene, cfg, wave) {
    this.fade = wave.fade;
    this.u = {
      uNear: { value: new THREE.Color() }, uFar: { value: new THREE.Color() }, uTravel: { value: 0 }, uTime: { value: 0 },
      uSize: { value: new THREE.Vector2(...wave.size) }, uShare: { value: wave.share }, uAlpha: { value: wave.alpha }, uFade: { value: new THREE.Vector2(...wave.fade) },
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: `
        varying vec3 vW;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `
        uniform vec3 uNear, uFar; uniform float uTravel, uTime, uShare, uAlpha; uniform vec2 uSize, uFade; varying vec3 vW;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          float d = distance(cameraPosition, vW);
          float far = smoothstep(uFade.x, uFade.y, d);
          vec2 q = vec2(vW.x + uTravel, vW.z) / uSize, id = floor(q);
          q.x += hash(vec2(id.y, 7.0)); id = floor(q);
          vec2 f = fract(q) - 0.5;
          float h = hash(id), on = step(1.0 - uShare, h);
          float dash = smoothstep(0.42, 0.3, abs(f.x)) * smoothstep(0.16, 0.08, abs(f.y + 0.06 * cos(f.x * 6.0)));
          dash *= on * (0.6 + 0.4 * sin(uTime * 1.6 + h * 40.0)) * smoothstep(620.0, 260.0, d);
          vec3 c = mix(uNear, uFar, far);
          gl_FragColor = vec4(mix(c, vec3(1.0), dash * uAlpha), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.position.y = cfg.ground + cfg.water;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  /** near = farba vody [r, g, b], light = sila svetla 0..1, far = farba pri obzore, open = podiel mora (0 = voda končí v hmle) */
  update(travel, time, near, light, far, open) {
    const u = this.u;
    u.uTravel.value = travel;
    u.uTime.value = time;
    u.uNear.value.setRGB(near[0] * light, near[1] * light, near[2] * light).lerp(far, 0.12);
    u.uFar.value.copy(u.uNear.value).lerp(far, 1 - 0.28 * open);
    u.uFade.value.set(this.fade[0], this.fade[1] * open + 560 * (1 - open));
  }
}
