import * as THREE from 'three';

/**
 * KILL DEVIL HILLS: the dunes, the sky and the blowing sand of verse 2.
 * The dune height exists twice (JS and GLSL, the same sin/exp terms) so the
 * glider, the rail, the camera and the sand all sit on the surface drawn.
 * Sand is engraved by its own wind ripples (lines across the wind that
 * thicken in the light), shadows are ray-marched along the sun, and the sky
 * has a dusk and a cold-morning variant.
 */

const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const fr = (x: number) => x - Math.floor(x);

/** the big hill's height scale (1 at Kill Devil Hill in 1901; lower for the level ground of 1903) */
export const HILL = { k: 1 };
/** one placeable dune crest (x, z, height, radius): where Wilbur stands against the sky */
export const CREST = { x: 999, z: 999, h: 0, r: 1 };
/** the big hill sits to the north-west; transverse dunes march across the wind (+x) */
export function duneH(x: number, z: number) {
  let h = 0;
  const qx = (x + 40) / 55;
  const qz = (z + 95) / 40;
  h += 26 * HILL.k * Math.exp(-(qx * qx + qz * qz));
  const s = x * 0.96 + z * 0.28;
  const ph = s / 26 + 0.6 * Math.sin(z * 0.035) + 0.3 * Math.sin(z * 0.09 + 1.0);
  const saw = fr(ph);
  const prof = ss(0, 0.82, saw) * (1 - ss(0.82, 1.0, saw));
  h += 2.4 * prof * (0.6 + 0.4 * Math.sin(z * 0.05 + 2.0));
  h += 0.8 * Math.sin(x * 0.05 + 0.3) * Math.sin(z * 0.043 - 1.1) + 0.3 * Math.sin(x * 0.13 - z * 0.07);
  {
    const dx = (x - CREST.x) / CREST.r;
    const dz = (z - CREST.z) / (CREST.r * 1.8);
    h += CREST.h * Math.exp(-(dx * dx + dz * dz));
  }
  // the level ground where the rail is laid: a corridor along +x from the origin
  const sx = Math.max(-6, Math.min(40, x));
  const r = Math.hypot(x - sx, z);
  return h * (0.06 + 0.94 * ss(9, 34, r));
}
export function duneN(x: number, z: number) {
  const e = 0.05;
  const hx = duneH(x + e, z) - duneH(x - e, z);
  const hz = duneH(x, z + e) - duneH(x, z - e);
  return new THREE.Vector3(-hx, 2 * e, -hz).normalize();
}

const DUNE_GLSL = /* glsl */ `
uniform float uHill;
uniform vec4 uCrest;
float duneH(vec2 p){
  float h = 0.0;
  vec2 q = vec2((p.x + 40.0) / 55.0, (p.y + 95.0) / 40.0);
  h += 26.0 * uHill * exp(-dot(q, q));
  float s = p.x * 0.96 + p.y * 0.28;
  float ph = s / 26.0 + 0.6 * sin(p.y * 0.035) + 0.3 * sin(p.y * 0.09 + 1.0);
  float saw = fract(ph);
  float prof = smoothstep(0.0, 0.82, saw) * (1.0 - smoothstep(0.82, 1.0, saw));
  h += 2.4 * prof * (0.6 + 0.4 * sin(p.y * 0.05 + 2.0));
  h += 0.8 * sin(p.x * 0.05 + 0.3) * sin(p.y * 0.043 - 1.1) + 0.3 * sin(p.x * 0.13 - p.y * 0.07);
  vec2 cq = (p - uCrest.xy) / vec2(uCrest.w, uCrest.w * 1.8);
  h += uCrest.z * exp(-dot(cq, cq));
  float sx = clamp(p.x, -6.0, 40.0);
  float r = length(vec2(p.x - sx, p.y));
  return h * (0.06 + 0.94 * smoothstep(9.0, 34.0, r));
}
`;

export function duneUniforms() {
  return {
    uSun: { value: new THREE.Vector3(-0.9, 0.12, -0.4).normalize() },
    uSunCol: { value: new THREE.Color(1.0, 0.9, 0.78) },
    uSunI: { value: 1.0 },
    uSky: { value: new THREE.Color(0.05, 0.07, 0.12) },
    uFog: { value: new THREE.Color(0.08, 0.09, 0.12) },
    uFogD: { value: 0.006 },
    uLine: { value: new THREE.Color(0.93, 0.88, 0.78) },
    uBase: { value: new THREE.Color(0.02, 0.019, 0.018) },
    uWind: { value: new THREE.Vector2(1, 0.12).normalize() },
    uTime: { value: 0 },
    uZen: { value: new THREE.Color(0.01, 0.015, 0.04) },
    uHor: { value: new THREE.Color(0.25, 0.24, 0.26) },
    uStars: { value: 0 },
    uClouds: { value: 0.6 },
    /** skid furrows: two segments (x0, z0, x1, z1) */
    uSkid0: { value: new THREE.Vector4(999, 999, 999, 999) },
    uSkid1: { value: new THREE.Vector4(999, 999, 999, 999) },
    uSkidAmt: { value: 0 },
    uHill: { value: 1 },
    uCrest: { value: new THREE.Vector4(999, 999, 0, 1) },
  };
}
export type DuneU = ReturnType<typeof duneUniforms>;

export function duneMaterial(U: DuneU) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U },
    vertexShader: /* glsl */ `
      ${DUNE_GLSL}
      varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); w.y = duneH(w.xz); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${DUNE_GLSL}
      uniform vec3 uSun, uSunCol, uSky, uFog, uLine, uBase;
      uniform float uSunI, uFogD, uTime, uSkidAmt;
      uniform vec2 uWind;
      uniform vec4 uSkid0, uSkid1;
      varying vec3 vW;
      float segD(vec2 p, vec4 s){ vec2 a = s.xy, b = s.zw; vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
      float eline(float f, float w){
        float fw = max(fwidth(f), 1e-5);
        float x = abs(fract(f) - 0.5);
        float ww = max(w, 0.8 * fw);
        float L = 1.0 - smoothstep(ww * 0.5 - fw * 0.6, ww * 0.5 + fw * 0.6, x);
        L *= clamp(w / (0.8 * fw), 0.0, 1.0);
        return mix(L, w, smoothstep(0.3, 0.6, fw));
      }
      void main(){
        vec2 p = vW.xz;
        float e = 0.04;
        vec3 n = normalize(vec3(duneH(p - vec2(e, 0.0)) - duneH(p + vec2(e, 0.0)), 2.0 * e, duneH(p - vec2(0.0, e)) - duneH(p + vec2(0.0, e))));
        float ndl = dot(n, uSun);
        // soft shadow: march toward the sun over the analytic dunes
        float sh = 1.0;
        float t = 0.15;
        for(int i = 0; i < 28; i++){
          vec3 q = vW + uSun * t;
          float d = q.y - duneH(q.xz);
          sh = min(sh, 9.0 * d / t);
          t += 0.25 + t * 0.12;
          if(sh < 0.0 || t > 140.0) break;
        }
        sh = clamp(sh, 0.0, 1.0);
        float lit = clamp(max(ndl, 0.0) * sh * uSunI, 0.0, 1.0);
        // wind ripples as micro-relief: an asymmetric sawtooth across the wind (gentle stoss, steep lee),
        // so each ripple's sun-facing slope lights up as a line and its lee falls into shadow
        vec2 wd = uWind; vec2 wp = vec2(-wd.y, wd.x);
        float rp = dot(p, wd) * 6.0 + 1.3 * sin(dot(p, wp) * 0.8 + 0.8 * sin(dot(p, wd) * 0.5)) + 0.4 * sin(dot(p, wp) * 2.7);
        float fw0 = max(fwidth(rp), 1e-5);
        float lod = clamp(log2(fw0 / 0.16), 0.0, 8.0);
        float k = floor(lod); float s1 = exp2(k);
        float fade = smoothstep(0.0, 1.0, fract(lod));
        // slope of the ripple at this point (derivative of the sawtooth), blended across the LOD
        float r1 = fract(rp / s1), r2 = fract(rp / (s1 * 2.0));
        float sl1 = r1 < 0.78 ? 0.35 : -1.25;
        float sl2 = r2 < 0.78 ? 0.35 : -1.25;
        float slope = mix(sl1, sl2, fade) * (1.0 - smoothstep(0.2, 0.6, fw0 / s1)) * 0.55;
        vec3 nr = normalize(n + vec3(wd.x, 0.0, wd.y) * slope);
        float ndr = dot(nr, uSun);
        float litR = clamp(max(ndr, 0.0) * sh * uSunI, 0.0, 1.0);
        // engraved: the lit stoss faces carry the bone lines; lee faces stay dark
        float w = mix(0.05, 0.6, litR);
        float L = mix(eline(rp / s1 + 0.39, w), eline(rp / (s1 * 2.0) + 0.39, w), fade);
        vec3 sand = uLine;
        vec3 col = uBase * (0.4 + 0.6 * max(ndl, 0.0));
        col = mix(col, sand * uSunCol * (0.015 + 1.1 * pow(litR, 1.1)), L);
        // sand snakes: streams of drifting sand sliding across the surface with the wind
        float sn = sin(dot(p, wp) * 1.7 + sin(dot(p, wd) * 0.21 + uTime * 0.3) * 2.0) * 0.5 + 0.5;
        float flow = fract(dot(p, wd) * 0.18 - uTime * 0.9 + sn * 0.6);
        float snake = smoothstep(0.75, 1.0, sn) * smoothstep(0.0, 0.3, flow) * (1.0 - smoothstep(0.3, 1.0, flow));
        col += sand * uSunCol * snake * 0.08 * (0.3 + litR) * uSunI;
        // skid furrows from the bad landing: dark grooves with a lit lip of thrown sand
        if(uSkidAmt > 0.0){
          float d0 = min(segD(p, uSkid0), segD(p, uSkid1));
          float groove = exp(-d0 * d0 / 0.004);
          float lip = exp(-pow((d0 - 0.11) / 0.035, 2.0));
          col *= 1.0 - 0.8 * groove * uSkidAmt;
          col += sand * uSunCol * lip * 0.35 * uSkidAmt * (0.2 + litR);
        }
        // sky fill in the shadows (cool), so shaded sand still has form
        col += uSky * (0.5 + 0.5 * n.y) * (0.25 + 0.75 * L) * 0.9;
        float d = length(cameraPosition - vW);
        col = mix(col, uFog, 1.0 - exp(-d * uFogD));
        gl_FragColor = vec4(col, 1.0);
      }`,
    extensions: { derivatives: true } as never,
  });
}

export function duneMesh(U: DuneU, size = 420, seg = 560, center = { x: 0, z: -40 }) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  g.translate(center.x, 0, center.z);
  const m = new THREE.Mesh(g, duneMaterial(U));
  m.frustumCulled = false;
  return m;
}

/** the sky dome (full-screen, drawn first): gradient, sun, cloud streaks, a few stars at dusk */
export class DuneSky {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(U: DuneU) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uInvPV: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform mat4 uInvPV; uniform vec3 uCamPos, uSun, uSunCol, uZen, uHor, uFog; uniform float uSunI, uStars, uClouds, uTime;
        varying vec2 vUv;
        float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
        float fb(vec2 p){ float s = 0.0, a = 0.5; for(int i = 0; i < 5; i++){ s += a * n2(p); p = p * 2.07 + 13.1; a *= 0.5; } return s; }
        void main(){
          vec4 wp = uInvPV * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); wp /= wp.w;
          vec3 rd = normalize(wp.xyz - uCamPos);
          float up = rd.y;
          vec3 sd = normalize(uSun);
          float az = max(dot(normalize(rd.xz), normalize(sd.xz)), 0.0);
          vec3 col = mix(uHor, uZen, smoothstep(-0.03, 0.35, up));
          col += uHor * 0.6 * exp(-abs(up) * 40.0);
          // the glow around the sun's bearing, strongest at the horizon
          col += uSunCol * uSunI * (pow(az, 6.0) * 0.35 * exp(-max(up, 0.0) * 5.0) + pow(max(dot(rd, sd), 0.0), 60.0) * 0.6 + smoothstep(0.99955, 0.99985, dot(rd, sd)) * 3.0 * step(0.0, sd.y));
          // streaks of high cloud lit from below
          if(up > 0.0){
            vec2 cp = rd.xz / (up + 0.08) * 1.6 + vec2(uTime * 0.01, 0.0);
            float c = smoothstep(0.6, 0.85, fb(cp * vec2(0.5, 2.8)));
            vec3 cc = mix(uZen * 1.4, uSunCol * 0.5 * uSunI + uHor * 0.4, pow(az, 3.0));
            col = mix(col, cc, c * uClouds * smoothstep(0.0, 0.08, up) * (1.0 - smoothstep(0.5, 0.9, up)));
          }
          if(uStars > 0.0 && up > 0.05){
            vec3 q = rd * 260.0; vec3 c = floor(q); vec3 f = fract(q) - 0.5;
            float h = fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            col += vec3(0.8, 0.85, 1.0) * step(0.997, h) * smoothstep(0.15, 0.0, length(f)) * uStars * smoothstep(0.05, 0.4, up);
          }
          gl_FragColor = vec4(col, 1.0);
        }`,
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    const pv = new THREE.Matrix4();
    this.mesh.onBeforeRender = (_r, _s, camera) => {
      camera.updateMatrixWorld();
      this.mat.uniforms.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      this.mat.uniforms.uInvPV.value.copy(pv).invert();
    };
  }
}

/** sand blowing over the dunes: grains hopping downwind, posed in the vertex shader from time */
export class SandDrift {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(count = 14000, half = 26) {
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    const R = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const h = (k: number) => {
        const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
        return x - Math.floor(x);
      };
      R.set([h(1), h(2), h(3), h(4)], i * 4);
    }
    g.setAttribute('aR', new THREE.InstancedBufferAttribute(R, 4));
    g.instanceCount = count;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uC: { value: new THREE.Vector3() },
        uHalf: { value: half },
        uWind: { value: new THREE.Vector2(1, 0.12).normalize() },
        uSpeed: { value: 6 },
        uAmt: { value: 1 },
        uSize: { value: 0.02 },
        uCol: { value: new THREE.Color(0.9, 0.85, 0.75) },
        uLift: { value: 0.6 },
        uHill: { value: 1 },
        uCrest: { value: new THREE.Vector4(999, 999, 0, 1) },
      },
      vertexShader: /* glsl */ `
        ${DUNE_GLSL}
        attribute vec4 aR;
        uniform float uTime, uHalf, uSpeed, uSize, uLift;
        uniform vec3 uC; uniform vec2 uWind;
        varying float vA;
        void main(){
          vec2 wp = vec2(-uWind.y, uWind.x);
          float L = uHalf * 2.0;
          float along = fract(aR.x + uTime * uSpeed * (0.6 + 0.8 * aR.z) / L) * L - uHalf;
          float across = (aR.y - 0.5) * L;
          vec2 xz = uC.xz + uWind * along + wp * across;
          // saltation: low hops downwind, a few grains lifted higher into a haze
          float hop = abs(sin(uTime * (6.0 + 5.0 * aR.w) + aR.z * 40.0)) * 0.12 + pow(aR.w, 6.0) * uLift * (0.5 + 0.5 * sin(uTime * 0.7 + aR.x * 30.0));
          vec3 c = vec3(xz.x, duneH(xz) + 0.03 + hop, xz.y);
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float s = uSize * (0.5 + aR.z);
          vec3 p = c + (right * position.x + up * position.y) * s;
          float edge = 1.0 - smoothstep(0.8, 1.0, abs(along) / uHalf);
          float dc = length(cameraPosition - c);
          vA = edge * smoothstep(0.4, 1.2, dc) * (0.35 + 0.65 * aR.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform float uAmt; varying float vA;
        void main(){ gl_FragColor = vec4(uCol * vA * uAmt, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
}

/** a planar projected shadow of an object onto a plane (normal n through point p) along the light direction */
export function shadowMatrix(n: THREE.Vector3, p: THREE.Vector3, L: THREE.Vector3) {
  // plane: n.x x + n.y y + n.z z + d = 0 ; light direction L (pointing toward the light), w = 0
  const d = -n.dot(p);
  const dot = n.dot(L);
  const m = new THREE.Matrix4();
  const P = [n.x, n.y, n.z, d];
  const Lv = [L.x, L.y, L.z, 0];
  const e: number[] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) e[c * 4 + r] = (r === c ? dot : 0) - Lv[r] * P[c];
  m.fromArray(e);
  return m;
}

export function shadowCaster(src: THREE.Object3D, opacity = 0.6) {
  const g = new THREE.Group();
  g.matrixAutoUpdate = false;
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const meshes: { m: THREE.Mesh; src: THREE.Mesh }[] = [];
  src.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = new THREE.Mesh((o as THREE.Mesh).geometry, mat);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      g.add(m);
      meshes.push({ m, src: o as THREE.Mesh });
    }
  });
  return {
    group: g,
    mat,
    /** call after the source is posed: plane (n, p), light dir L (toward the light) */
    update(n: THREE.Vector3, p: THREE.Vector3, L: THREE.Vector3) {
      src.updateMatrixWorld(true);
      const S = shadowMatrix(n, p.clone().addScaledVector(n, 0.01), L);
      for (const { m, src: s } of meshes) m.matrix.multiplyMatrices(S, s.matrixWorld);
      g.matrix.identity();
      g.updateMatrixWorld(true);
    },
  };
}
