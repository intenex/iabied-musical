import * as THREE from 'three';

/**
 * THE NIGHT SEA (v2, sweep 7): a calm, gently rippled open sea at night, authored in SILVER, for the split's dinghy
 * half (and anywhere a lantern sits on the water). The surface is a sum of travelling ripple trains (deep-water
 * speeds) in a shader, so each lantern lays a glittering path across it toward the lens, the starless horizon glow
 * reflects as a faint band where the sea meets the sky, and the far water calms into it (ripples finer than a pixel
 * fade out, so nothing shimmers). Pure in t.
 *
 *   const sea = new NightSea({ size: 400 });  group.add(sea.mesh);  sea.mesh.position.y = waterline
 *   sea.update(t, [lanternWorldPos, ...])   per sub-frame (up to SEA_LIGHTS lights)
 *   nightSky(r) → a dome with the same horizon glow (BackSide, drawn first)
 *
 * Tweak here: SEA (the ripples' wavelength and slope, the glitter's sharpness and gain, the horizon glow).
 */
export const SEA = {
  /** the longest ripple train's wavelength (m); the others step down from it */
  wave: 2.6,
  /** the ripples' slope (how wide the glitter path spreads; 0 = a mirror) */
  slope: 0.2,
  /** the glints' sharpness (Blinn exponent) and their gain (a lantern's glitter) */
  shine: 900,
  gain: 9,
  /** a lantern's soft pool on the water right under it */
  pool: 0.05,
  /** the night sky's glow at the horizon (linear; overhead is `zenith`) and how fast it falls off with elevation */
  horizon: 0.07,
  zenith: 0.004,
  falloff: 9,
  /** the water's own tone (near black) */
  base: 0.006,
};
const SEA_LIGHTS = 3;

const SKY_GLSL = /* glsl */ `
  uniform float uHor; uniform float uZen; uniform float uFall;
  vec3 nightSky(vec3 d) { float el = max(d.y, 0.0); return vec3(uZen + uHor * exp(-el * uFall)); }
`;

export class NightSea {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;

  constructor(o: { size?: number } = {}) {
    const size = o.size ?? 400;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uLP: { value: Array.from({ length: SEA_LIGHTS }, () => new THREE.Vector3(0, -1e4, 0)) },
        uLI: { value: new Array(SEA_LIGHTS).fill(0) },
        uWave: { value: SEA.wave },
        uSlope: { value: SEA.slope },
        uShine: { value: SEA.shine },
        uGain: { value: SEA.gain },
        uPool: { value: SEA.pool },
        uBase: { value: SEA.base },
        uHor: { value: SEA.horizon },
        uZen: { value: SEA.zenith },
        uFall: { value: SEA.falloff },
      },
      vertexShader: /* glsl */ `
        varying vec3 vW;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uLP[${SEA_LIGHTS}]; uniform float uLI[${SEA_LIGHTS}];
        uniform float uWave; uniform float uSlope; uniform float uShine; uniform float uGain; uniform float uPool; uniform float uBase;
        varying vec3 vW;
        ${SKY_GLSL}
        // the surface's slope: travelling ripple trains, each faded out once it's finer than the pixel's footprint
        vec2 slope(vec2 p, float foot) {
          vec2 s = vec2(0.0);
          float lambda = uWave;
          for (int i = 0; i < 9; i++) {
            float fi = float(i);
            float a = 0.35 + fi * 2.39996;
            vec2 d = vec2(cos(a), sin(a) * 0.55 + 0.45 * sign(sin(a)));
            d = normalize(d);
            float k = 6.28318 / lambda;
            float w = sqrt(9.81 * k);
            float fade = 1.0 - smoothstep(0.25, 0.6, foot / lambda);
            s += d * cos(dot(d, p) * k - w * uTime + fi * 1.913) * fade * pow(0.86, fi);
            lambda *= 0.68;
          }
          return s * uSlope;
        }
        void main() {
          vec3 V = cameraPosition - vW;
          float dist = length(V);
          V /= dist;
          float foot = length(fwidth(vW.xz));
          vec2 s = slope(vW.xz, foot);
          vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
          float NV = max(dot(N, V), 0.0);
          float F = 0.02 + 0.98 * pow(max(1.0 - NV, 0.0), 5.0);
          vec3 R = reflect(-V, N);
          vec3 col = vec3(uBase) + F * nightSky(R);
          for (int i = 0; i < ${SEA_LIGHTS}; i++) {
            vec3 L = uLP[i] - vW;
            float d2 = dot(L, L);
            L *= inversesqrt(d2);
            vec3 H = normalize(L + V);
            float spec = pow(max(dot(N, H), 0.0), uShine) * (uShine + 8.0) / 25.13;
            col += uLI[i] * (uGain * F * spec + uPool * max(dot(N, L), 0.0)) / max(d2, 0.25);
          }
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 1, 1), this.mat);
    this.mesh.rotation.x = -Math.PI / 2;
  }

  /** per sub-frame: the clock (s) and the lanterns over the water (world positions, intensity each) */
  update(t: number, lights: { pos: THREE.Vector3; power: number }[]) {
    const u = this.mat.uniforms;
    u.uTime.value = t;
    for (let i = 0; i < SEA_LIGHTS; i++) {
      const l = lights[i];
      if (l) (u.uLP.value[i] as THREE.Vector3).copy(l.pos);
      u.uLI.value[i] = l ? l.power : 0;
    }
  }
}

/** the night sky dome (radius r) with SEA's horizon glow: BackSide, no depth, drawn first; stars draw over it */
export function nightSky(r: number) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uHor: { value: SEA.horizon }, uZen: { value: SEA.zenith }, uFall: { value: SEA.falloff } },
    vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec3 vD; ${SKY_GLSL} void main(){ gl_FragColor = vec4(nightSky(vD), 1.0); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), m);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  return sky;
}
