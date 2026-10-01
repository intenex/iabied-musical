import * as THREE from 'three';

/**
 * Wind-blown sand for the end of chorus 1 (the hall gives way to Kitty Hawk's dunes): tens of thousands of
 * individual grains skimming low over the marble in hops (saltation), drifting downwind at walking pace and
 * settling, lit warm by the low sun from +x, glinting when they catch it. Round point sprites that defocus
 * themselves (cin.lensUniforms) so near grains bokeh and far grains stay crisp; the shutter gives each a
 * short streak. Posed entirely in the vertex shader from uTime (a pure function of time).
 */
export class SandStream {
  readonly mesh: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  constructor(lens: Record<string, THREE.IUniform>, n = 42000, readonly box = new THREE.Vector3(36, 2.6, 15), center = new THREE.Vector3(-2, 0, 8.2)) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    const h = (i: number, k: number) => {
      const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    for (let i = 0; i < n; i++) {
      pos[i * 3] = h(i, 1);
      pos[i * 3 + 1] = Math.pow(h(i, 2), 2.2);
      pos[i * 3 + 2] = h(i, 3);
      seed[i * 4] = h(i, 4);
      seed[i * 4 + 1] = h(i, 5);
      seed[i * 4 + 2] = h(i, 6);
      seed[i * 4 + 3] = h(i, 7);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...lens,
        uTime: { value: 0 },
        uAmt: { value: 0 },
        uWind: { value: 1 },
        uBox: { value: box.clone() },
        uCenter: { value: center.clone() },
        uSun: { value: new THREE.Vector3(1.0, 0.62, 0.32) },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; uniform float uTime, uWind, uFocus, uCoC, uPxH; uniform vec3 uBox, uCenter;
        uniform mat4 uBaseView, uBaseProj;
        varying float vA; varying float vSoft; varying float vGlint;
        void main(){
          // each grain lives a cycle: lifts off, hops downwind a few times, settles; then re-enters upwind
          float life = 2.6 + 3.0 * aSeed.x;
          float cyc = uTime / life + aSeed.y * 7.0;
          float ph = fract(cyc);
          float idx = floor(cyc);
          float rx = fract(position.x + idx * 0.618);
          float rz = fract(position.z + idx * 0.382);
          float speed = (1.2 + 2.6 * aSeed.z) * uWind;
          float x = (rx - 0.5) * uBox.x - speed * ph * life * 0.5;
          // saltation: parabolic hops whose height decays as the grain settles
          float hops = 2.0 + floor(aSeed.w * 3.0);
          float hp = fract(ph * hops);
          float hh = (0.04 + position.y * uBox.y) * (1.0 - ph * 0.85);
          float y = 0.012 + hh * 4.0 * hp * (1.0 - hp);
          vec3 p = uCenter + vec3(x, y, (rz - 0.5) * uBox.z);
          vec4 mv = uBaseView * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.2, -mv.z);
          float core = (0.55 + 0.9 * aSeed.w) * uPxH * 0.011 / z;
          float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 64.0);
          float fade = smoothstep(0.0, 0.08, ph) * (1.0 - smoothstep(0.9, 1.0, ph));
          vA = fade * (0.35 + 0.65 * aSeed.x) * clamp((core * core) / (size * size), 0.02, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          vGlint = step(0.93, fract(aSeed.z * 13.7 + floor(uTime * 9.0) * 0.37));
          if(z < 0.5) vA = 0.0;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun; uniform float uAmt; varying float vA; varying float vSoft; varying float vGlint;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if(r > 1.0) discard;
          float fall = mix(1.0 - r * r, 0.9, vSoft) * (1.0 - smoothstep(0.85, 1.0, r));
          gl_FragColor = vec4(uSun * vA * uAmt * fall * (1.0 + 5.0 * vGlint), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Points(g, this.mat);
    this.mesh.frustumCulled = false;
  }
  update(t: number, amt: number, wind = 1) {
    this.mat.uniforms.uTime.value = t;
    this.mat.uniforms.uAmt.value = amt;
    this.mat.uniforms.uWind.value = wind;
    this.mesh.visible = amt > 0.001;
  }
}
