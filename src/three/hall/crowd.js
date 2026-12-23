// Všetci cestujúci (a zvlášť všetky kufre) sú jedna sieť = jedno vykreslenie. Vrchol vie, komu patrí (pid) a kedy
// sa kreslí (mood); poloha, natočenie, nádych, náklon, úsmev a letenka idú cez polia uniform, sieť sa neprepisuje.
import * as THREE from '../three.js';

export const MAX = 24;                                        // najviac postáv v jednej sieti
export const MOOD = { always: 0, calm: 1, smile: 2, ticket: 3 };

/** parts = [{ geo (z Geo.build), pid, mood }] → jedna geometria; vstupné uvoľní. */
export function merge(parts) {
  const total = parts.reduce((n, p) => n + p.geo.attributes.position.count, 0);
  const position = new Float32Array(total * 3), normal = new Float32Array(total * 3), color = new Float32Array(total * 3);
  const pid = new Float32Array(total), mood = new Float32Array(total);
  let at = 0;
  for (const p of parts) {
    const a = p.geo.attributes, n = a.position.count;
    position.set(a.position.array, at * 3);
    normal.set(a.normal.array, at * 3);
    color.set(a.color.array, at * 3);
    pid.fill(p.pid, at, at + n);
    mood.fill(p.mood || 0, at, at + n);
    at += n;
    p.geo.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('pid', new THREE.BufferAttribute(pid, 1));
  g.setAttribute('mood', new THREE.BufferAttribute(mood, 1));
  return g;
}

const HEAD = `#include <common>
attribute float pid;
attribute float mood;
uniform vec4 uPose[${MAX}];   // x, y, z, natočenie
uniform vec4 uAnim[${MAX}];   // mierka (0 = skryté), náklon, úsmev, letenka
uniform float uSize[${MAX}];  // zväčšenie celej postavy (majiteľ pri kontrole)
vec3 crowdTurn(vec3 v, float roll, float yaw) {
  float cr = cos(roll), sr = sin(roll), cy = cos(yaw), sy = sin(yaw);
  v = vec3(cr * v.x - sr * v.y, sr * v.x + cr * v.y, v.z);
  return vec3(cy * v.x + sy * v.z, v.y, cy * v.z - sy * v.x);
}`;

const NORMAL = `#include <beginnormal_vertex>
int who = int(pid + 0.5);
vec4 pose = uPose[who];
vec4 anim = uAnim[who];
objectNormal = crowdTurn(objectNormal, anim.y, pose.w);`;

const VERTEX = `#include <begin_vertex>
float shown = 1.0;
if (mood > 0.5 && mood < 1.5) shown = step(anim.z, 0.5);
else if (mood > 1.5 && mood < 2.5) shown = step(0.5, anim.z);
else if (mood > 2.5) shown = step(0.5, anim.w);
transformed = crowdTurn(transformed * vec3(1.0, anim.x, 1.0) * uSize[who] * shown * step(0.001, anim.x), anim.y, pose.w) + pose.xyz;`;

// Držaný kufor sa kreslí pred všetkým ostatným (hĺbka stlačená k prednej rovine, tvar sám seba kryje správne).
const ON_TOP = `#include <project_vertex>
if (anim.w > 0.5) gl_Position.z = (gl_Position.z + gl_Position.w) * 0.05 - gl_Position.w;`;

/** Vlastný materiál haly: deň a noc letiska (worldMat, uniforms.night) sa ho netýkajú. lift = smie byť navrchu. */
export function crowdMaterial(lift = false) {
  const list = () => Array.from({ length: MAX }, () => new THREE.Vector4());
  const uniforms = { uPose: { value: list() }, uAnim: { value: list() }, uSize: { value: new Float32Array(MAX).fill(1) } };
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uPose = uniforms.uPose;
    s.uniforms.uAnim = uniforms.uAnim;
    s.uniforms.uSize = uniforms.uSize;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', HEAD)
      .replace('#include <beginnormal_vertex>', NORMAL)
      .replace('#include <begin_vertex>', VERTEX);
    if (lift) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', ON_TOP);
  };
  m.customProgramCacheKey = () => (lift ? 'hala-kufre' : 'hala-ludia');
  m.userData.uniforms = uniforms;
  return m;
}

/** a = { x, y, z, yaw, scale, roll, smile, ticket, grow } (kufor: top = navrchu) */
export function setActor(material, i, a) {
  const u = material.userData.uniforms;
  u.uPose.value[i].set(a.x, a.y, a.z, a.yaw || 0);
  u.uAnim.value[i].set(a.scale ?? 1, a.roll || 0, a.smile ? 1 : 0, a.ticket || a.top ? 1 : 0);
  u.uSize.value[i] = a.grow ?? 1;
}
