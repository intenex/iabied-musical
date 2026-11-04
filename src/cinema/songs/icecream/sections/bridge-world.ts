import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';

/**
 * THE UNRECOGNISABLE WORLD (builder E, "Real life? Twist on twist: a world you
 * wouldn't recognize"). The book's MORE THAN ONE COMPLICATION: "a strange world
 * full of unrecognizable stuff that has roughly nothing to do with happy,
 * healthy people". Every door opens and impossible Cherenkov forms spill into
 * the aisle: glassy gyroid sponges, twisted square rings, nested gimbals,
 * crystal spines; nothing human, nothing nameable. One raymarch on a
 * full-screen quad (like heroes/singularity.ts) that writes gl_FragDepth, so it
 * composites with the aisle and gets the lens.
 *
 * Aisle frame (A's): the aisle runs along -z, walls at x = ±W/2. Forms repeat
 * once per door (period DOOR_W along z) on both walls, each kind chosen by its
 * cell; `grow` pushes them out of the cabinets into the aisle and swells them.
 *
 *   const F = new Flood({ W, doorW, z0, z1 })   // aisle width, door pitch, z range of the flood
 *   group.add(F.mesh)
 *   F.pose(t, { grow, glow })                   grow 0..1 (0 = inside the doors), glow 0..1
 */

const FRAG = /* glsl */ `
uniform vec3 uCamPos; uniform mat4 uInvPV; uniform mat4 uPV;
uniform float uTime, uGrow, uGlow, uW, uDoor, uZ0, uZ1, uPix, uClearZ, uLight;
varying vec2 vUv;
${NOISE}

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float sdTorus(vec3 p, vec2 t){ vec2 q = vec2(length(p.xz) - t.x, p.y); return length(q) - t.y; }
float gyroid(vec3 p, float s){ p *= s; return abs(dot(sin(p), cos(p.yzx))) / s; }

// one form, in its own frame (unit ~0.35 m), kind k in 0..3
float form(vec3 p, float k, float id){
  float tt = uTime * (0.35 + 0.2 * fract(id * 7.1)) + id * 4.0;
  if (k < 1.0) {
    // a gyroid sponge sphere, breathing
    float s = length(p) - 0.34 * (1.0 + 0.05 * sin(tt * 2.0));
    return max(s, gyroid(p + vec3(0.0, tt * 0.05, 0.0), 14.0) - 0.022);
  } else if (k < 2.0) {
    // a twisted square ring (a band that turns as it goes around)
    vec3 q = p;
    q.xz *= rot(tt * 0.4);
    float a = atan(q.z, q.x);
    vec2 r2 = vec2(length(q.xz) - 0.28, q.y);
    r2 *= rot(a * 1.5 + tt);
    return sdBox(vec3(r2, 0.0), vec3(0.055, 0.02, 1.0)) * 0.7;
  } else if (k < 3.0) {
    // nested gimbals: three rings on three axes, each turning
    vec3 q = p;
    float d = 1e3;
    for (int i = 0; i < 3; i++) {
      q.xy *= rot(tt * (0.5 + 0.3 * float(i)));
      q.yz *= rot(tt * 0.37);
      d = min(d, sdTorus(q, vec2(0.33 - 0.08 * float(i), 0.012)));
    }
    return min(d, length(p) - 0.07);
  }
  // crystal spines: a star of long rhombic prisms
  vec3 q = p;
  q.xz *= rot(tt * 0.2);
  float d = 1e3;
  for (int i = 0; i < 5; i++) {
    float an = float(i) * 1.2566;
    vec3 r = q;
    r.xy *= rot(an + 0.4);
    r.yz *= rot(an * 0.7);
    d = min(d, sdBox(r, vec3(0.03, 0.42, 0.03)) - 0.004);
  }
  return d;
}

// the whole field: per door cell on both walls, forms pushed out by uGrow
float field(vec3 p, out float glowAcc){
  glowAcc = 0.0;
  float side = sign(p.x);
  float zc = p.z / uDoor;
  float d = 1e3;
  for (int j = -1; j <= 1; j++) {
    float cell = floor(zc) + float(j);
    float id = cell * 1.37 + (side > 0.0 ? 11.0 : 0.0);
    float h = fract(sin(id * 91.7) * 4375.5);
    float k = floor(h * 4.0);
    float g = clamp(uGrow * 1.25 - h * 0.25, 0.0, 1.0);
    // keep the aisle clear around the spinner rack: forms there stay near the walls
    float clear = smoothstep(1.6, 0.6, abs((cell + 0.5) * uDoor - uClearZ));
    g *= 1.0 - 0.75 * clear;
    // where it sits: from deep in the cabinet out into the aisle, rising as it comes
    vec3 c = vec3(side * (uW * 0.5 + 0.25 - g * (0.55 + 0.35 * fract(h * 13.0))), 0.6 + 1.2 * fract(h * 5.3) + g * 0.25 * sin(uTime * 0.6 + id), (cell + 0.5) * uDoor);
    float sc = 0.35 + 1.0 * g * (0.7 + 0.6 * fract(h * 3.1));
    vec3 q = (p - c) / sc;
    q.xz *= rot(id + uTime * 0.1);
    float f = form(q, k, id) * sc;
    d = min(d, f);
    glowAcc += exp(-max(f, 0.0) * 18.0) * g;
  }
  // a low blue mist along the floor between them (glow only)
  float mist = p.y - 0.12 * uGrow * (0.5 + 0.5 * fbm3(vec3(p.xz * 2.0, uTime * 0.2)));
  glowAcc += exp(-max(mist, 0.0) * 14.0) * uGrow * 0.25;
  return d;
}

void main(){
  vec2 ndc = vUv * 2.0 - 1.0;
  vec4 wp = uInvPV * vec4(ndc, 1.0, 1.0); wp /= wp.w;
  vec3 ro = uCamPos; vec3 rd = normalize(wp.xyz - ro);
  // the flood's box: the aisle plus the cabinets, between uZ1 (far) and uZ0 (near)
  vec3 bmin = vec3(-uW * 0.5 - 0.75, 0.0, uZ1);
  vec3 bmax = vec3(uW * 0.5 + 0.75, 3.2, uZ0);
  vec3 inv = 1.0 / rd;
  vec3 t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv;
  vec3 tmin = min(t0, t1), tmax = max(t0, t1);
  float tn = max(max(tmin.x, tmin.y), max(tmin.z, 0.0));
  float tf = min(min(tmax.x, tmax.y), tmax.z);
  if (tf < tn || uGrow <= 0.001) { discard; }
  float t = tn;
  float glow = 0.0;
  bool hit = false;
  vec3 p;
  for (int i = 0; i < 96; i++) {
    p = ro + rd * t;
    float ga;
    float d = field(p, ga);
    glow += ga * 0.012;
    if (d < 0.0015 * t) { hit = true; break; }
    t += max(d * 0.8, 0.004);
    if (t > tf) break;
  }
  vec3 CH = vec3(0.16, 0.38, 1.0);
  vec3 col = CH * glow * 1.1 * uGlow;
  col *= uLight;
  if (!hit) {
    if (glow < 0.004) discard;
    gl_FragDepth = 0.99999;
    gl_FragColor = vec4(col, 1.0);
    return;
  }
  // normal, glassy Cherenkov shading: inner glow, fresnel rim, a bone-white specular
  float ga;
  vec2 e = vec2(0.0015, 0.0);
  vec3 n = normalize(vec3(field(p + e.xyy, ga) - field(p - e.xyy, ga), field(p + e.yxy, ga) - field(p - e.yxy, ga), field(p + e.yyx, ga) - field(p - e.yyx, ga)));
  float fr = pow(max(1.0 - abs(dot(n, -rd)), 0.0), 3.0);
  vec3 L = normalize(vec3(0.3, 1.0, 0.2));
  float sp = pow(max(dot(reflect(rd, n), L), 0.0), 40.0);
  float band = 0.5 + 0.5 * sin(dot(p, vec3(9.0, 13.0, 7.0)) + uTime * 1.5);
  col += CH * (0.04 + 0.9 * fr + 0.5 * band * fr) * (0.4 + 1.2 * uGlow) + vec3(0.8, 0.9, 1.0) * sp * 0.7;
  col *= uLight / (1.0 + 0.04 * t);
  vec4 clip = uPV * vec4(p, 1.0);
  gl_FragDepth = clamp((clip.z / clip.w) * 0.5 + 0.5, 0.0, 0.99999);
  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class Flood {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(o: { W: number; doorW: number; z0: number; z1: number; clearZ?: number }) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uCamPos: { value: new THREE.Vector3() },
        uInvPV: { value: new THREE.Matrix4() },
        uPV: { value: new THREE.Matrix4() },
        uTime: { value: 0 },
        uGrow: { value: 0 },
        uGlow: { value: 1 },
        uW: { value: o.W },
        uDoor: { value: o.doorW },
        uZ0: { value: o.z0 },
        uZ1: { value: o.z1 },
        uPix: { value: 0.001 },
        uClearZ: { value: o.clearZ ?? 1e3 },
        uLight: { value: 1 },
      },
      depthTest: true,
      depthWrite: true,
      transparent: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    const pv = new THREE.Matrix4();
    this.mesh.onBeforeRender = (_r, _s, camera) => {
      const u = this.mat.uniforms;
      camera.updateMatrixWorld();
      u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      u.uPV.value.copy(pv);
      u.uInvPV.value.copy(pv).invert();
    };
  }
  /** grow 0..1, glow 0..1 (the emission), light 0..1 (everything: 0 when the tube dies) */
  pose(t: number, o: { grow: number; glow: number; light?: number }) {
    const u = this.mat.uniforms;
    u.uLight.value = o.light ?? 1;
    u.uTime.value = t;
    u.uGrow.value = o.grow;
    u.uGlow.value = o.glow;
    this.mesh.visible = o.grow > 0.001;
  }
}
