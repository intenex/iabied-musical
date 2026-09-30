import * as THREE from 'three';

/**
 * Attention threads: many cubic-Bézier ribbons of light (screen-space width,
 * real geometry in the scene so they defocus and motion-blur), each carrying
 * pulses that travel toward the end point. Curve data lives in a float
 * texture (P0..P3 + params per row) set from JS per sub-frame.
 */
export class Threads {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  private data: Float32Array;
  private tex: THREE.DataTexture;

  constructor(readonly n = 128, segs = 64) {
    const verts = n * (segs + 1) * 2;
    const aU = new Float32Array(verts);
    const aSide = new Float32Array(verts);
    const aCurve = new Float32Array(verts);
    const idx: number[] = [];
    let k = 0;
    for (let c = 0; c < n; c++) {
      const base = k;
      for (let s = 0; s <= segs; s++) {
        for (const side of [-1, 1]) {
          aU[k] = s / segs;
          aSide[k] = side;
          aCurve[k] = c;
          k++;
        }
        if (s < segs) {
          const a = base + s * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
    g.setAttribute('aU', new THREE.BufferAttribute(aU, 1));
    g.setAttribute('aSide', new THREE.BufferAttribute(aSide, 1));
    g.setAttribute('aCurve', new THREE.BufferAttribute(aCurve, 1));
    g.setIndex(idx);
    this.data = new Float32Array(6 * n * 4);
    this.tex = new THREE.DataTexture(this.data, 6, n, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter;
    this.tex.needsUpdate = true;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uData: { value: this.tex },
        uRes: { value: new THREE.Vector2(1920, 1080) },
        uTime: { value: 0 },
        uColA: { value: new THREE.Color(0.93, 0.89, 0.82) },
        uColB: { value: new THREE.Color(0.24, 0.48, 1.0) },
        uGain: { value: 1 },
      },
      vertexShader: /* glsl */ `
        precision highp float;
        precision highp sampler2D;
        attribute float aU; attribute float aSide; attribute float aCurve;
        uniform sampler2D uData; uniform vec2 uRes;
        varying float vU; varying float vSide; varying vec4 vPar; varying vec4 vPar2;
        vec3 F(int k){ return texelFetch(uData, ivec2(k, int(aCurve)), 0).xyz; }
        vec3 bez(vec3 a, vec3 b, vec3 c, vec3 d, float u){ float v = 1.0 - u; return v*v*v*a + 3.0*v*v*u*b + 3.0*v*u*u*c + u*u*u*d; }
        void main(){
          vec4 par = texelFetch(uData, ivec2(4, int(aCurve)), 0);  // alpha, width px, phase, reveal (0..1 drawn)
          vec4 par2 = texelFetch(uData, ivec2(5, int(aCurve)), 0); // hue(0 bone..1 blue), pulse amt, pulse speed, taper
          vPar = par; vPar2 = par2;
          vec3 a = F(0), b = F(1), c = F(2), d = F(3);
          float u = aU * par.w;
          vec3 p = bez(a, b, c, d, u);
          vec3 p2 = bez(a, b, c, d, min(u + 0.01, 1.0));
          vec3 p0 = bez(a, b, c, d, max(u - 0.01, 0.0));
          mat4 PV = projectionMatrix * viewMatrix;
          vec4 c1 = PV * vec4(p, 1.0);
          vec4 c2 = PV * vec4(p2, 1.0);
          vec4 c0 = PV * vec4(p0, 1.0);
          vec2 s2 = c2.xy / max(c2.w, 1e-4) * uRes;
          vec2 s0 = c0.xy / max(c0.w, 1e-4) * uRes;
          vec2 dir = s2 - s0; float L = length(dir);
          dir = L > 1e-5 ? dir / L : vec2(1.0, 0.0);
          vec2 perp = vec2(-dir.y, dir.x);
          float taper = mix(1.0, smoothstep(0.0, 0.12, aU) * smoothstep(1.0, 0.8, aU), par2.w);
          float w = par.y * taper;
          c1.xy += perp * w / uRes * c1.w * aSide;
          vU = aU; vSide = aSide;
          if(par.x <= 0.0) c1 = vec4(0.0, 0.0, 2.0, 1.0);
          gl_Position = c1;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColA, uColB; uniform float uTime, uGain;
        varying float vU; varying float vSide; varying vec4 vPar; varying vec4 vPar2;
        void main(){
          float edge = 1.0 - vSide*vSide;
          float core = pow(edge, 3.0);
          float u = vU * vPar.w;
          float pulse = 0.0;
          for(int k = 0; k < 3; k++){
            float ph = fract(u*1.2 - uTime*vPar2.z - vPar.z - float(k)*0.33);
            pulse += exp(-ph*ph*120.0) + exp(-(1.0-ph)*(1.0-ph)*120.0);
          }
          vec3 col = mix(uColA, uColB, vPar2.x);
          float head = smoothstep(0.97, 1.0, vU) * (vPar.w < 0.999 ? 2.0 : 0.0);
          float I = vPar.x * (0.35 + vPar2.y * pulse * 2.5 + head) * (edge*0.35 + core*0.9) * uGain;
          gl_FragColor = vec4(col * I, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.onBeforeRender = (r) => {
      const s = r.getDrawingBufferSize(new THREE.Vector2());
      this.mat.uniforms.uRes.value.set(s.x, s.y);
    };
  }

  /** hide every curve (call before setting this sub-frame's curves) */
  clear() {
    for (let c = 0; c < this.n; c++) this.data[(c * 6 + 4) * 4] = 0;
  }

  set(
    c: number,
    p0: THREE.Vector3Like,
    p1: THREE.Vector3Like,
    p2: THREE.Vector3Like,
    p3: THREE.Vector3Like,
    o: { alpha: number; width: number; phase?: number; reveal?: number; hue?: number; pulse?: number; speed?: number; taper?: number },
  ) {
    if (c >= this.n) return;
    const D = this.data;
    const w = (k: number, x: number, y: number, z: number, q: number) => {
      const i = (c * 6 + k) * 4;
      D[i] = x;
      D[i + 1] = y;
      D[i + 2] = z;
      D[i + 3] = q;
    };
    w(0, p0.x, p0.y, p0.z, 0);
    w(1, p1.x, p1.y, p1.z, 0);
    w(2, p2.x, p2.y, p2.z, 0);
    w(3, p3.x, p3.y, p3.z, 0);
    w(4, o.alpha, o.width, o.phase ?? 0, o.reveal ?? 1);
    w(5, o.hue ?? 0, o.pulse ?? 0.6, o.speed ?? 0.8, o.taper ?? 1);
  }

  commit(t: number) {
    this.tex.needsUpdate = true;
    this.mat.uniforms.uTime.value = t;
  }
}
