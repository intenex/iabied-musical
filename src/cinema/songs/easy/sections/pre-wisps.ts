import * as THREE from 'three';

/**
 * "I can't see the path": banks of cloud drift slowly across the crest, some between the lens and the hill (they veil
 * it), some past it (the hill hides their feet). They are the fog itself, a little lit, so they match the cloud the
 * crest sits in; each is a soft plane facing along the ridge shot's view, with a streaky noise that drifts.
 *
 * Edit here: WISPS (how many banks, where they sit along the view from the crest, their size, drift, opacity, how much
 * brighter than the fog a bank is). Shown in the ridge shot and fading over the crane's first moments (pre.ts).
 */
export const WISPS = {
  n: 7,
  /** where the banks sit along the view, from the crest (page-free world units; negative = toward the lens) */
  near: -2.0,
  far: 3.6,
  /** a bank's size (across, up), its drift across the view (units/s), its peak opacity */
  w: 7.5,
  h: 2.4,
  drift: 0.2,
  amt: 0.5,
  /** how much brighter than the fog a lit bank is */
  lift: 1.5,
  /** no bank closer to the lens than this (it fades out from twice this) */
  clear: 0.9,
};

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export class Wisps {
  readonly group = new THREE.Group();
  private readonly banks: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; d: number; s: number; y: number; sp: number }[] = [];
  constructor(fogCol: THREE.Color) {
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let k = 0; k < WISPS.n; k++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uCol: { value: fogCol },
          uLift: { value: WISPS.lift },
          uAmt: { value: WISPS.amt },
          uT: { value: 0 },
          uSeed: { value: h1(k + 3.1) * 40 },
          uClear: { value: WISPS.clear },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv; varying float vDepth;
          void main(){
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vDepth = -mv.z;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uCol; uniform float uLift, uAmt, uT, uSeed, uClear;
          varying vec2 vUv; varying float vDepth;
          float hh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
          float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
          float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int o = 0; o < 5; o++){ s += a * vn(p); p = p * 2.02 + 7.3; a *= 0.5; } return s; }
          void main(){
            // streaks drawn out across the view, slowly churning
            vec2 q = vec2(vUv.x * 3.2, vUv.y * 1.1) + uSeed;
            float n = fbm(q + vec2(uT * 0.05, uT * 0.013)) + 0.35 * fbm(q * 2.7 - vec2(uT * 0.08, 0.0));
            float m = smoothstep(0.55, 0.95, n);
            float edge = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x) * smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
            float nearFade = smoothstep(uClear, uClear * 2.0, vDepth);
            float a = m * edge * nearFade * uAmt;
            if(a < 0.002) discard;
            gl_FragColor = vec4(uCol * uLift, a);
          }`,
        transparent: true,
        depthWrite: false,
        depthTest: true,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.scale.set(WISPS.w * (0.8 + 0.4 * h1(k * 2.3)), WISPS.h * (0.8 + 0.4 * h1(k * 5.7)), 1);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      this.group.add(mesh);
      this.banks.push({
        mesh,
        mat,
        d: WISPS.near + (WISPS.far - WISPS.near) * ((k + 0.5) / WISPS.n) + (h1(k * 1.7) - 0.5) * 0.5,
        s: (h1(k * 4.1) - 0.5) * 5,
        y: (h1(k * 6.3) - 0.5) * 1.3,
        sp: WISPS.drift * (0.6 + 0.8 * h1(k * 8.9)) * (h1(k * 9.7) > 0.3 ? 1 : -1),
      });
    }
  }
  /** t: seconds since the ridge shot began; P: the crest; fwd: the ridge shot's view along the ground (unit, x/z); vis: 0..1 */
  update(t: number, P: THREE.Vector3, fwd: THREE.Vector2, vis: number) {
    this.group.visible = vis > 0.001;
    if (!this.group.visible) return;
    const side = new THREE.Vector2(-fwd.y, fwd.x);
    const yaw = Math.atan2(-fwd.x, -fwd.y);
    for (const b of this.banks) {
      const s = b.s + b.sp * t;
      b.mesh.position.set(P.x + fwd.x * b.d + side.x * s, P.y + b.y, P.z + fwd.y * b.d + side.y * s);
      b.mesh.rotation.set(0, yaw, 0);
      b.mat.uniforms.uT.value = t;
      b.mat.uniforms.uAmt.value = WISPS.amt * vis;
    }
  }
}
