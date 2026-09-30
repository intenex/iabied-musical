import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * A frosted glass pane, pre-fractured: radial cracks and concentric rings
 * from an impact point, every cell a thin prism with its own centre and
 * randomness. Intact until `impact`, when the shards burst outward and
 * toward camera with drag (so they hang in the air), tumbling, as a pure
 * function of time (custom shaders: the intact pane is a controlled fake of
 * frosted glass; shards are additive thin-glass reflections). A hairline crack
 * web can be shown before the break.
 */

function clipPoly(poly: THREE.Vector2[], clip: THREE.Vector2[]) {
  let out = poly;
  for (let i = 0; i < clip.length; i++) {
    const A = clip[i], B = clip[(i + 1) % clip.length];
    const inp = out;
    out = [];
    const side = (p: THREE.Vector2) => (B.x - A.x) * (p.y - A.y) - (B.y - A.y) * (p.x - A.x);
    for (let j = 0; j < inp.length; j++) {
      const P = inp[j], Q = inp[(j + 1) % inp.length];
      const sp = side(P), sq = side(Q);
      if (sp >= 0) out.push(P);
      if (sp >= 0 !== sq >= 0) {
        const t = sp / (sp - sq);
        out.push(new THREE.Vector2(P.x + (Q.x - P.x) * t, P.y + (Q.y - P.y) * t));
      }
    }
    if (!out.length) break;
  }
  return out;
}

function roundedRectPoly(w: number, h: number, r: number, seg = 5) {
  const pts: THREE.Vector2[] = [];
  const cs: [number, number, number][] = [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, Math.PI / 2],
    [-w / 2 + r, -h / 2 + r, Math.PI],
    [w / 2 - r, -h / 2 + r, (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, a0] of cs)
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
  return pts; // counter-clockwise
}

export interface PaneOpts {
  w: number;
  h: number;
  thick?: number;
  radius?: number;
  hit?: THREE.Vector2;
  rays?: number;
  rings?: number;
  seed?: number;
  tint?: THREE.ColorRepresentation;
  roughness?: number;
}

export class GlassPane {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly intact: THREE.Mesh;
  readonly intactMat: THREE.ShaderMaterial;
  readonly cracks: THREE.LineSegments;
  readonly crackMat: THREE.ShaderMaterial;
  readonly uniforms = {
    uTime: { value: 0 },
    uImpact: { value: 1e9 },
    uHit: { value: new THREE.Vector3() },
    uPush: { value: new THREE.Vector3(0, 0, 1) },
    uPower: { value: 1 },
    uCrack: { value: 0 },
    uCrackCol: { value: new THREE.Color(2.0, 0.25, 0.15) },
    uEdgeGlow: { value: new THREE.Color(0, 0, 0) },
  };
  constructor(o: PaneOpts) {
    const thick = o.thick ?? 0.035;
    const hit = o.hit ?? new THREE.Vector2(0, 0);
    const rays = o.rays ?? 18;
    const rings = o.rings ?? 6;
    const seed = o.seed ?? 1;
    const hash = (x: number) => {
      const v = Math.sin(x * 127.1 + seed * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const outline = roundedRectPoly(o.w, o.h, o.radius ?? 0.12);
    const maxR = Math.hypot(o.w, o.h);
    const ang: number[] = [];
    for (let i = 0; i < rays; i++) ang.push(((i + 0.5 * (hash(i) - 0.5)) / rays) * Math.PI * 2);
    const rad: number[] = [0];
    for (let k = 1; k <= rings; k++) rad.push(0.06 * Math.pow(maxR / 0.06, k / rings));
    const pos: number[] = [], nrm: number[] = [], ctr: number[] = [], rnd: number[] = [], edg: number[] = [];
    const crk: number[] = [];
    let sid = 0;
    const addShard = (poly: THREE.Vector2[]) => {
      if (poly.length < 3) return;
      const c = new THREE.Vector2();
      poly.forEach((p) => c.add(p));
      c.divideScalar(poly.length);
      const r4 = [hash(sid * 3.1 + 1), hash(sid * 5.7 + 2), hash(sid * 7.3 + 3), hash(sid * 9.9 + 4)];
      sid++;
      const push = (p: THREE.Vector2, z: number, n: THREE.Vector3, e: number) => {
        pos.push(p.x, p.y, z);
        nrm.push(n.x, n.y, n.z);
        ctr.push(c.x, c.y, 0);
        rnd.push(...r4);
        edg.push(e);
      };
      const zf = thick / 2, zb = -thick / 2;
      const F = new THREE.Vector3(0, 0, 1), Bk = new THREE.Vector3(0, 0, -1);
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        crk.push(a.x, a.y, thick / 2 + 0.002, b.x, b.y, thick / 2 + 0.002);
        // front fan
        push(c, zf, F, 0); push(a, zf, F, 1); push(b, zf, F, 1);
        // back fan
        push(c, zb, Bk, 0); push(b, zb, Bk, 1); push(a, zb, Bk, 1);
        // side
        const n = new THREE.Vector3(b.y - a.y, -(b.x - a.x), 0).normalize();
        push(a, zf, n, 1); push(a, zb, n, 1); push(b, zf, n, 1);
        push(b, zf, n, 1); push(a, zb, n, 1); push(b, zb, n, 1);
      }
    };
    for (let k = 0; k < rings; k++)
      for (let i = 0; i < rays; i++) {
        const a0 = ang[i], a1 = ang[(i + 1) % rays] + (i === rays - 1 ? Math.PI * 2 : 0);
        const r0 = rad[k] * (k === 0 ? 1 : 0.85 + 0.3 * hash(i * 13 + k * 7));
        const r1 = rad[k + 1] * (0.85 + 0.3 * hash(i * 17 + k * 11 + 5));
        const r1b = rad[k + 1] * (0.85 + 0.3 * hash(((i + 1) % rays) * 17 + k * 11 + 5));
        const r0b = rad[k] * (k === 0 ? 1 : 0.85 + 0.3 * hash(((i + 1) % rays) * 13 + k * 7));
        const P = (a: number, r: number) => new THREE.Vector2(hit.x + Math.cos(a) * r, hit.y + Math.sin(a) * r);
        let cell = k === 0 ? [P(a0, 0.0001), P(a0, r1), P(a1, r1b)] : [P(a0, r0), P(a0, r1), P(a1, r1b), P(a1, r0b)];
        // make sure the polygon is counter-clockwise for clipping
        let ar = 0;
        for (let j = 0; j < cell.length; j++) {
          const p = cell[j], q = cell[(j + 1) % cell.length];
          ar += p.x * q.y - q.x * p.y;
        }
        if (ar < 0) cell = cell.reverse();
        const clipped = clipPoly(cell, outline);
        if (clipped.length < 3) continue;
        // split big outer cells once more, along a jittered diagonal
        if (k >= rings - 3 && clipped.length >= 4 && hash(i * 3 + k) > 0.35) {
          const m = Math.floor(clipped.length / 2);
          addShard(clipped.slice(0, m + 1));
          addShard([...clipped.slice(m), clipped[0]]);
        } else addShard(clipped);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
    g.setAttribute('aCenter', new THREE.BufferAttribute(new Float32Array(ctr), 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(new Float32Array(rnd), 4));
    g.setAttribute('aEdge', new THREE.BufferAttribute(new Float32Array(edg), 1));
    // the intact pane: a convincing fake of frosted glass (full control, no transmission
    // pass): a dark tinted slab, frost grain, diffused lights behind it (soft blobs
    // computed on the surface), a hairline bevel highlight, a slow sheen
    const W = o.w, H = o.h, R = o.radius ?? 0.12;
    this.intactMat = new THREE.ShaderMaterial({
      uniforms: {
        uSize: { value: new THREE.Vector3(W, H, R) },
        uLit: { value: 1 },
        uBlob: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0.5, 0)) },
        uBlobCol: { value: [0, 1, 2, 3].map(() => new THREE.Color(0.3, 0.55, 1.6)) },
        uRedGlow: { value: new THREE.Vector4(0, 0, 1, 0) },
        uRim: { value: new THREE.Color(0.35, 0.5, 0.9) },
        uRedRim: { value: 0 },
        uTint: { value: new THREE.Color(0.05, 0.06, 0.085) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vL; varying vec3 vW; varying vec3 vN;
        void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSize, uRim, uTint; uniform float uLit, uRedRim; uniform vec4 uBlob[4]; uniform vec3 uBlobCol[4]; uniform vec4 uRedGlow;
        varying vec3 vL; varying vec3 vW; varying vec3 vN;
        float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
        float sdRR(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
        void main(){
          vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
          vec3 V = normalize(cameraPosition - vW);
          vec2 p = vL.xy;
          float d = sdRR(p, uSize.xy*0.5, uSize.z);
          float fres = pow(1.0 - clamp(abs(dot(n, V)), 0.0, 1.0), 3.0);
          // lights behind the frost, diffused
          vec3 glow = vec3(0.0);
          for(int i=0;i<4;i++){ vec2 q = (p - uBlob[i].xy) / uBlob[i].z; glow += uBlobCol[i] * uBlob[i].w * exp(-dot(q, q)); }
          vec2 rq = (p - uRedGlow.xy) / uRedGlow.z;
          glow += vec3(1.0, 0.044, 0.028) * uRedGlow.w * exp(-dot(rq*vec2(0.55, 1.4), rq*vec2(0.55, 1.4)));
          float frost = 0.85 + 0.3 * vn(p * 90.0) * vn(p * 23.0 + 7.0);
          vec3 col = uTint * (0.1 + 0.9*uLit) * frost + glow * frost * 0.9;
          // a cool vertical gradient of screen light
          col += vec3(0.03, 0.04, 0.07) * uLit * smoothstep(-uSize.y*0.5, uSize.y*0.5, p.y);
          // sheen: a soft diagonal band
          float band = exp(-pow((p.x*0.55 + p.y - 0.25 + (cameraPosition.x - vW.x)*0.08) * 2.4, 2.0));
          col += vec3(0.05, 0.06, 0.08) * band * uLit;
          // the bevel: a hairline highlight around the edge, brighter at the top
          float edge = exp(-abs(d) * 90.0) + 0.35*exp(-abs(d + 0.035) * 60.0);
          float top = 0.4 + 0.6 * smoothstep(-0.3, 0.9, (p.y + p.x*0.3) / uSize.y);
          col += (uRim * uLit + vec3(1.0, 0.12, 0.08) * uRedRim) * edge * top * 1.2;
          col += (uRim * 0.25 * uLit + vec3(1.0, 0.1, 0.07) * uRedRim * 0.5) * fres;
          float a = clamp(0.84 + 0.15*fres, 0.0, 1.0);
          gl_FragColor = vec4(col, a);
        }`,
      transparent: true,
      depthWrite: true,
    });
    this.intact = new THREE.Mesh(new RoundedBoxGeometry(o.w, o.h, thick * 1.6, 3, Math.min(o.radius ?? 0.12, thick * 0.8)), this.intactMat);
    this.intact.renderOrder = 1;
    // hairline cracks, growing out from the impact point
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(crk), 3));
    this.crackMat = new THREE.ShaderMaterial({
      uniforms: { uR: { value: 0 }, uHit: this.uniforms.uHit, uCol: { value: new THREE.Color(2.4, 0.3, 0.18) } },
      vertexShader: `uniform vec3 uHit; varying float vD; void main(){ vD = length(position.xy - uHit.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uR; uniform vec3 uCol; varying float vD; void main(){ float a = 1.0 - smoothstep(uR*0.85, uR, vD); if(a < 0.01) discard; gl_FragColor = vec4(uCol * a * (1.0 + 2.0*exp(-vD*3.0)), 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.cracks = new THREE.LineSegments(cg, this.crackMat);
    this.cracks.frustumCulled = false;
    this.cracks.renderOrder = 2;
    // the shards: thin glass that is almost all reflection. Fresnel picks up a
    // dark studio environment plus the hot red light of the type; the cut
    // edges glow. Additive, so they read as light in the dark.
    const U = this.uniforms;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...U,
        uHotPos: { value: new THREE.Vector3(0, 0, 2) },
        uHotCol: { value: new THREE.Color(1.0, 0.044, 0.028) },
        uHotPow: { value: 4 },
        uCool: { value: new THREE.Color(0.35, 0.45, 0.7) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aCenter; attribute vec4 aRand; attribute float aEdge;
        uniform float uTime, uImpact, uPower; uniform vec3 uHit, uPush;
        varying float vEdge; varying vec3 vW; varying vec3 vN; varying float vR;
        vec3 rotA(vec3 v, vec3 k, float a){ return v*cos(a) + cross(k, v)*sin(a) + k*dot(k, v)*(1.0 - cos(a)); }
        void main(){
          vec2 d = aCenter.xy - uHit.xy;
          float dist = length(d);
          float tt = max(0.0, uTime - uImpact - dist * 0.025);
          vec3 dir = normalize(vec3(d / max(dist, 1e-3) * (0.5 + 0.9*aRand.x), 0.0) + uPush * (0.55 + 0.9*aRand.y) / (1.0 + dist*0.6));
          float v0 = uPower * (3.0 + 6.0*aRand.z) / (1.0 + dist*0.9);
          float drag = 2.6;
          float travel = v0 * (1.0 - exp(-tt*drag)) / drag;
          vec3 off = dir * travel + vec3(0.0, -0.18*tt*tt, 0.0);
          vec3 ax = normalize(vec3(aRand.w - 0.5, aRand.x - 0.5, aRand.y - 0.3));
          float ang = (2.0 + 9.0*aRand.w) * (1.0 - exp(-tt*1.8)) * uPower;
          vec3 pos = aCenter + rotA(position - aCenter, ax, ang) + off;
          vec4 w = modelMatrix * vec4(pos, 1.0);
          vW = w.xyz; vN = normalize(mat3(modelMatrix) * rotA(normal, ax, ang)); vEdge = aEdge; vR = aRand.z;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uHotPos, uHotCol, uCool, uEdgeGlow; uniform float uHotPow;
        varying float vEdge; varying vec3 vW; varying vec3 vN; varying float vR;
        void main(){
          vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW);
          if(dot(n, V) < 0.0) n = -n;
          float fres = 0.04 + 0.96 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0);
          vec3 r = reflect(-V, n);
          // environment: a dark studio with a soft overhead strip
          vec3 env = uCool * (0.03 + 0.5 * pow(max(r.y, 0.0), 6.0) + 0.15 * pow(max(-r.z, 0.0), 8.0));
          vec3 L = uHotPos - vW; float dl = length(L); L /= dl;
          float att = uHotPow / (1.0 + dl*dl*0.3);
          vec3 spec = uHotCol * pow(max(dot(r, L), 0.0), 30.0) * att * 3.0 + uHotCol * max(dot(n, L), 0.0) * att * 0.04;
          vec3 col = env * fres * 1.5 + spec + uHotCol * att * 0.012;
          col += uEdgeGlow * smoothstep(0.9, 1.0, vEdge) * (0.5 + vR);
          gl_FragColor = vec4(col, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.group.add(this.intact, this.mesh, this.cracks);
  }

  /** pose for time t: intact + growing cracks before the impact, shards after */
  set(t: number, crackR: number) {
    const broken = t >= this.uniforms.uImpact.value;
    this.uniforms.uTime.value = t;
    this.intact.visible = !broken;
    this.mesh.visible = broken;
    this.cracks.visible = !broken && crackR > 0.001;
    this.crackMat.uniforms.uR.value = crackR;
  }
}
