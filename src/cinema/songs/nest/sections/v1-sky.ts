import * as THREE from 'three';

/**
 * STAR GLINTS (builder B: v1, v2). The sky itself is builder A's CnSky (in
 * space mode); this adds a few bright self-defocusing star sprites at world
 * positions: a far world reads as a star until it's close enough to show a
 * disc. setPoint(i, pos, colour, intensity) per sub-frame, then commit().
 */

const LENS = /* glsl */ `
  uniform mat4 uBaseView, uBaseProj; uniform float uFocus, uCoC, uPxH;
`;

/**
 * Bright star sprites at world positions (self-defocusing): a far world's
 * star-glint, the warm star the needles point at. Positions/colours/intensity
 * are set per sub-frame with setPoint().
 */
export class Glints {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private col: Float32Array;
  private amt: Float32Array;
  private size: Float32Array;
  private g: THREE.BufferGeometry;
  constructor(lens: Record<string, THREE.IUniform>, readonly n: number) {
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.amt = new Float32Array(n);
    this.size = new Float32Array(n).fill(1);
    const g = (this.g = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('amt', new THREE.BufferAttribute(this.amt, 1));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...lens },
      vertexShader: /* glsl */ `
        ${LENS}
        attribute vec3 color; attribute float amt, size; varying vec3 vC; varying float vSoft, vCore;
        void main(){
          vec4 mv = uBaseView * modelMatrix * vec4(position, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          float core = size * 3.0 * uPxH / 1080.0;
          float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
          float sz = max(core * 6.0, coc);
          vSoft = clamp(coc / max(sz, 1.0), 0.0, 1.0);
          vCore = core / sz;
          float energy = clamp((core * 6.0) * (core * 6.0) / (sz * sz), 0.01, 1.0);
          gl_PointSize = clamp(sz, 2.0, 220.0);
          vC = color * amt * energy;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vSoft, vCore;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if(r > 1.0) discard;
          // a hot core with a soft halo and four faint diffraction spikes
          float core = exp(-pow(r / max(vCore, 0.02), 2.0) * 2.0);
          float halo = exp(-r * 4.5) * 0.35;
          float spikes = (exp(-abs(c.x) * 90.0) + exp(-abs(c.y) * 90.0)) * (1.0 - r) * 0.25;
          float sharp = core * 3.0 + halo + spikes;
          float soft = 0.8 + 0.2 * smoothstep(0.6, 0.97, r);
          float f = mix(sharp, soft, vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
          gl_FragColor = vec4(vC * f, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
  }
  setPoint(i: number, p: THREE.Vector3, c: THREE.Color, amt: number, size = 1) {
    this.pos.set([p.x, p.y, p.z], i * 3);
    this.col.set([c.r, c.g, c.b], i * 3);
    this.amt[i] = amt;
    this.size[i] = size;
  }
  commit() {
    for (const k of ['position', 'color', 'amt', 'size']) (this.g.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
  }
}
