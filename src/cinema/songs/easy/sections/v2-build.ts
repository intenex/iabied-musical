import * as THREE from 'three';
import { brainOutline } from './v2-paper.ts';

/**
 * SOMEBODY BUILDS IT: the brain blueprint's outline lifts off the paper into
 * a glowing wall, and inside it a datacenter assembles under a construction
 * front: rack after rack rising out of the drawing (engraved rack units,
 * blinking lights once they are up), a hot seam where the front passes,
 * sparks. A mind-shaped building built by somebody, because the drawing
 * (the brain) proves the thing is possible.
 *
 * Local space: the blueprint lies in the xz plane, centred at the origin,
 * W x H world units (x across, z down the sheet), y up.
 */

export class Build {
  readonly group = new THREE.Group();
  readonly racks: THREE.Mesh;
  readonly rackMat: THREE.ShaderMaterial;
  readonly wall: THREE.Mesh;
  readonly wallMat: THREE.ShaderMaterial;
  readonly sparks: THREE.Points;
  readonly dome: THREE.Mesh;
  readonly domeMat: THREE.ShaderMaterial;
  readonly sparkMat: THREE.ShaderMaterial;
  readonly count: number;
  readonly extent: { x0: number; x1: number };

  constructor(readonly W = 1.4, readonly H = 1.0) {
    const CW = 1400;
    const CH = 1000;
    const b = brainOutline(CW, CH);
    const toLocal = (px: number, py: number) => new THREE.Vector2((px / CW - 0.5) * W, (py / CH - 0.5) * H);
    const poly = b.pts.map(([x, y]) => toLocal(x, y));
    const inside = (p: THREE.Vector2) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i];
        const d = poly[j];
        if (a.y > p.y !== d.y > p.y && p.x < ((d.x - a.x) * (p.y - a.y)) / (d.y - a.y) + a.x) c = !c;
      }
      return c;
    };
    // racks: rows with aisles, only inside the outline
    const rw = 0.011;
    const rd = 0.018;
    const aisle = 0.02;
    const P: number[] = [];
    const S: number[] = [];
    let x0 = Infinity;
    let x1 = -Infinity;
    const h = (n: number) => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    let k = 0;
    for (let z = -H / 2; z < H / 2; z += rd + aisle)
      for (let x = -W / 2; x < W / 2; x += rw + 0.002) {
        const p = new THREE.Vector2(x, z);
        // keep a margin from the wall
        if (!inside(p) || !inside(new THREE.Vector2(x + 0.03, z)) || !inside(new THREE.Vector2(x - 0.03, z)) || !inside(new THREE.Vector2(x, z + 0.04)) || !inside(new THREE.Vector2(x, z - 0.04))) continue;
        const hh = 0.045 + 0.02 * Math.floor(h(k * 1.3) * 3);
        P.push(x, z, hh);
        S.push(h(k * 2.9 + 1));
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        k++;
      }
    this.count = S.length;
    this.extent = { x0, x1 };
    const box = new THREE.BoxGeometry(rw, 1, rd);
    box.translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = box.index;
    g.setAttribute('position', box.getAttribute('position'));
    g.setAttribute('normal', box.getAttribute('normal'));
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 3));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(S), 1));
    g.instanceCount = this.count;
    this.rackMat = new THREE.ShaderMaterial({
      uniforms: {
        uFront: { value: -10 },
        uSpan: { value: 0.12 },
        uLed: { value: 0 },
        uTime: { value: 0 },
        uKey: { value: new THREE.Vector3(-0.4, 0.8, 0.5).normalize() },
        uCher: { value: new THREE.Color(0.24, 0.48, 1.0) },
        uLine: { value: new THREE.Color(0xece6d8) },
        uHot: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aP; attribute float aSeed;
        uniform float uFront, uSpan;
        varying vec3 vL; varying vec3 vN; varying float vSeed; varying float vK; varying float vH; varying vec3 vW;
        void main(){
          // the construction front sweeps across x; each rack grows as it passes (with a little overshoot)
          float k = clamp((uFront - aP.x) / uSpan - aSeed * 0.35, 0.0, 1.0);
          float e = k < 1.0 ? 1.0 - pow(1.0 - k, 3.0) + 0.08 * sin(k * 3.14159) : 1.0;
          vec3 p = position;
          p.y *= aP.z * e;
          vec4 w = modelMatrix * vec4(p + vec3(aP.x, 0.0, aP.y), 1.0);
          vW = w.xyz; vL = position; vN = normalize(mat3(modelMatrix) * normal); vSeed = aSeed; vK = k; vH = aP.z;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uLed, uTime, uHot; uniform vec3 uKey, uCher, uLine;
        varying vec3 vL; varying vec3 vN; varying float vSeed; varying float vK; varying float vH; varying vec3 vW;
        float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float line(float f, float w){ float x = abs(fract(f) - 0.5); float aa = fwidth(f) * 1.2; float L = 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x); return mix(L, w*0.6, smoothstep(0.3, 0.9, aa)); }
        void main(){
          if(vK <= 0.0) discard;
          vec3 n = normalize(vN);
          float dif = clamp(dot(n, uKey), 0.0, 1.0);
          float top = step(0.5, n.y);
          float front = step(0.5, abs(n.z));
          vec3 col = vec3(0.006, 0.007, 0.01);
          // rack units engraved across the faces
          float ru = line(vL.y * vH / 0.006, 0.14) * (1.0 - top);
          col += uLine * ru * (0.03 + 0.5 * dif);
          col += uLine * top * 0.06 * (0.2 + dif);
          // lights on the front faces once the rack is up
          if(front > 0.5){
            vec2 q = vec2(vL.x * 6.0 + 0.5, vL.y * vH / 0.006);
            vec2 cell = floor(q * vec2(4.0, 1.0));
            float on = step(0.5, h12(cell + vec2(vSeed * 91.0, floor(uTime * (3.0 + 7.0 * h12(cell + vSeed)) + h12(cell) * 9.0))));
            col += uCher * on * uLed * 3.0 * step(0.999, vK) * step(0.15, fract(q.y));
          }
          // the hot seam of the construction front
          col += mix(uCher, vec3(1.0), 0.5) * (1.0 - smoothstep(0.0, 0.25, vK)) * 3.0 * step(vK, 0.999) * uHot;
          gl_FragColor = vec4(col, 1.0);
        }`,
      extensions: { derivatives: true } as never,
    });
    this.racks = new THREE.Mesh(g, this.rackMat);
    this.racks.frustumCulled = false;
    this.group.add(this.racks);

    // the outline lifting into a wall of light
    const n = poly.length;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const p = poly[i % n];
      pos.push(p.x, 0, p.y, p.x, 1, p.y);
      uvs.push(i / n, 0, i / n, 1);
      if (i < n) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    wg.setIndex(idx);
    this.wallMat = new THREE.ShaderMaterial({
      uniforms: { uH: { value: 0 }, uAmt: { value: 1 }, uCher: { value: new THREE.Color(0.3, 0.55, 1.2) }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `uniform float uH; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.y *= uH; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uAmt, uTime; uniform vec3 uCher; varying vec2 vUv;
        void main(){
          // MSAA can shade a pixel centre outside an edge-on triangle: clamp the extrapolated varying (exp would overflow to Inf)
          float y = clamp(vUv.y, 0.0, 1.0);
          float edge = exp(-y * 9.0) * 0.7 + exp(-(1.0 - y) * 30.0) * 1.2;
          float scan = 0.5 + 0.5 * sin(y * 60.0 - uTime * 6.0);
          gl_FragColor = vec4(uCher * (edge + 0.08 * scan) * uAmt, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.wall = new THREE.Mesh(wg, this.wallMat);
    this.wall.frustumCulled = false;
    this.group.add(this.wall);

    // the cortex: a translucent dome over the outline, folded into gyri (glowing labyrinth lines)
    {
      let mnx = Infinity;
      let mxx = -Infinity;
      let mnz = Infinity;
      let mxz = -Infinity;
      for (const p of poly) {
        mnx = Math.min(mnx, p.x);
        mxx = Math.max(mxx, p.x);
        mnz = Math.min(mnz, p.y);
        mxz = Math.max(mxz, p.y);
      }
      const segD = (p: THREE.Vector2) => {
        let d = Infinity;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          const a = poly[j];
          const b = poly[i];
          const ab = b.clone().sub(a);
          const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq()));
          d = Math.min(d, p.distanceTo(a.clone().addScaledVector(ab, t)));
        }
        return d;
      };
      const NX = 110;
      const NZ = Math.round((NX * (mxz - mnz)) / (mxx - mnx));
      const pos: number[] = [];
      const ins: number[] = [];
      const dd: number[] = [];
      let dmax = 0;
      for (let j = 0; j <= NZ; j++)
        for (let i = 0; i <= NX; i++) {
          const p = new THREE.Vector2(mnx + ((mxx - mnx) * i) / NX, mnz + ((mxz - mnz) * j) / NZ);
          const inn = inside(p);
          const d = inn ? segD(p) : 0;
          dmax = Math.max(dmax, d);
          pos.push(p.x, 0, p.y);
          ins.push(inn ? 1 : 0);
          dd.push(d);
        }
      const idx: number[] = [];
      for (let j = 0; j < NZ; j++)
        for (let i = 0; i < NX; i++) {
          const a = j * (NX + 1) + i;
          const b = a + 1;
          const c = a + NX + 1;
          const d = c + 1;
          if (ins[a] + ins[b] + ins[c] + ins[d] < 3) continue;
          idx.push(a, c, b, b, c, d);
        }
      const hgt = new Float32Array(dd.length);
      for (let k = 0; k < dd.length; k++) hgt[k] = Math.pow(Math.min(1, dd[k] / dmax), 0.5);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aH', new THREE.BufferAttribute(hgt, 1));
      g.setIndex(idx);
      this.domeMat = new THREE.ShaderMaterial({
        uniforms: { uH: { value: 0 }, uAmt: { value: 0 }, uTime: { value: 0 }, uCher: { value: new THREE.Color(0.3, 0.55, 1.2) } },
        vertexShader: /* glsl */ `
          attribute float aH; uniform float uH; varying vec3 vW; varying vec2 vP; varying float vHt;
          void main(){
            vec3 p = position; p.y = aH * uH;
            vP = position.xz; vHt = aH;
            vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uAmt, uTime; uniform vec3 uCher; varying vec3 vW; varying vec2 vP; varying float vHt;
          float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
          float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
          float fb(vec2 p){ float s = 0.0, a = 0.5; for(int i = 0; i < 4; i++){ s += a * n2(p); p = p * 2.07 + 5.3; a *= 0.5; } return s; }
          void main(){
            // gyri: isolines of a warped noise field make a folded labyrinth
            vec2 q = vP * 7.0;
            q += 0.8 * vec2(fb(q * 0.7 + 3.1), fb(q * 0.7 - 1.7));
            float f = fb(q) * 6.0;
            float fw = max(fwidth(f), 1e-4);
            float L = 1.0 - smoothstep(0.0, 0.11 + fw, abs(fract(f) - 0.5));
            vec3 v = normalize(cameraPosition - vW);
            float edge = 1.0 - smoothstep(0.0, 0.25, vHt);
            vec3 col = uCher * (0.03 + 1.25 * L * (0.35 + 0.65 * vHt) + 0.45 * edge);
            gl_FragColor = vec4(col * uAmt, 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        extensions: { derivatives: true } as never,
      });
      this.dome = new THREE.Mesh(g, this.domeMat);
      this.dome.frustumCulled = false;
      this.group.add(this.dome);
    }

    // sparks at the construction front
    const NS = 900;
    const sp = new Float32Array(NS * 3);
    for (let i = 0; i < NS; i++) sp.set([h(i * 1.7), h(i * 3.1 + 2), h(i * 5.3 + 4)], i * 3);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
    sg.setAttribute('aR', new THREE.BufferAttribute(sp, 3));
    this.sparkMat = new THREE.ShaderMaterial({
      uniforms: { uFront: { value: -10 }, uTime: { value: 0 }, uAmt: { value: 0 }, uH: { value: H }, uSize: { value: 3 } },
      vertexShader: /* glsl */ `
        attribute vec3 aR; uniform float uFront, uTime, uH, uSize; varying float vA;
        void main(){
          float life = fract(aR.x * 7.0 + uTime * (1.2 + aR.y));
          float x = uFront + (aR.y - 0.5) * 0.03 + (aR.z - 0.5) * 0.08 * life;
          float z = (aR.z - 0.5) * uH * 0.8;
          float y = 0.09 * life * (1.4 + aR.x) - 0.6 * life * life * 0.25;
          vA = (1.0 - life) * step(0.0, y);
          vec4 mv = modelViewMatrix * vec4(x, max(y, 0.0), z, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uSize * (0.5 + aR.x);
        }`,
      fragmentShader: /* glsl */ `uniform float uAmt; varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; if(dot(c,c) > 0.25) discard; gl_FragColor = vec4(vec3(0.8, 0.9, 1.0) * 3.0 * vA * uAmt, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparks = new THREE.Points(sg, this.sparkMat);
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
  }

  /** k: 0..1 build progress (front sweeps across the extent); wallH: outline height */
  set(k: number, wallH: number, led: number, t: number) {
    const { x0, x1 } = this.extent;
    const front = x0 - 0.1 + (x1 - x0 + 0.3) * k;
    const u = this.rackMat.uniforms;
    u.uFront.value = front;
    u.uLed.value = led;
    u.uTime.value = t;
    u.uHot.value = k > 0 && k < 1 ? 1 : 0;
    this.wallMat.uniforms.uH.value = wallH;
    this.wallMat.uniforms.uTime.value = t;
    // the cortex closes over the datacenter as it completes
    const dk = Math.max(0, Math.min(1, (k - 0.35) / 0.65));
    this.domeMat.uniforms.uH.value = 0.34 * (0.35 + 0.65 * dk) * (wallH > 0 ? 1 : 0);
    this.domeMat.uniforms.uAmt.value = (wallH > 0 ? 0.35 : 0) + 0.65 * dk;
    this.domeMat.uniforms.uTime.value = t;
    this.sparkMat.uniforms.uFront.value = front;
    this.sparkMat.uniforms.uTime.value = t;
    this.sparkMat.uniforms.uAmt.value = k > 0.02 && k < 0.98 ? 1 : 0;
  }
}
