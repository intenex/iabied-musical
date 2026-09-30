import * as THREE from 'three';

/**
 * Floating motes: GPU points posed entirely in the vertex shader from uTime,
 * so they motion-blur and fall in and out of focus with the rest of the frame.
 */
export class Dust {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  /** pass cin.lensUniforms: motes skip the lens jitter and draw their own smooth bokeh */
  constructor(lens: Record<string, THREE.IUniform>, n = 2500, box = new THREE.Vector3(16, 9, 16), color = new THREE.Color(0.35, 0.55, 1.0)) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const h = (k: number) => {
        const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
        return x - Math.floor(x);
      };
      pos[i * 3] = (h(1) - 0.5) * box.x;
      pos[i * 3 + 1] = (h(2) - 0.5) * box.y;
      pos[i * 3 + 2] = (h(3) - 0.5) * box.z;
      seed[i] = h(4);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...lens, uTime: { value: 0 }, uColor: { value: color }, uAmt: { value: 1 }, uScale: { value: 1 }, uRise: { value: 0.05 } },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uTime, uScale, uRise, uFocus, uCoC, uPxH;
        uniform mat4 uBaseView, uBaseProj; varying float vA; varying float vSoft;
        void main(){
          vec3 p = position;
          p.y += mod(uTime*uRise*(0.5+seed) + seed*8.0, 8.0) - 4.0;
          p.x += sin(uTime*0.3 + seed*40.0)*0.15; p.z += cos(uTime*0.25 + seed*31.0)*0.15;
          vec4 mv = uBaseView * modelMatrix * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.2, -mv.z);
          float core = uScale * (0.6 + 1.4*seed) * uPxH * 0.0025 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 180.0);
          // energy conserving: a mote spread over a bigger disc gets dimmer
          vA = (0.25 + 0.75*fract(seed*7.3)) * clamp((core*core)/(size*size), 0.015, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          if(z < 0.6) vA = 0.0;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uAmt; varying float vA; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = sqrt(dot(c,c))*2.0; if(r>1.0) discard;
          // in focus: a soft point; defocused: a flat bokeh disc with a slightly brighter rim
          float fall = mix(1.0 - r*r, 0.85 + 0.15*smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.92, 1.0, r));
          gl_FragColor = vec4(uColor*vA*uAmt*fall*2.2, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }
  update(t: number) {
    this.mat.uniforms.uTime.value = t;
  }
}
