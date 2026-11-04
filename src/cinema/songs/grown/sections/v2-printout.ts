import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { CURVE_GLSL } from './v2-curve.ts';
import { GLYPH_GLSL, type Atlas } from './v2-atlas.ts';

/**
 * THE PRINTOUT: a continuous-feed ribbon of bone paper (tractor holes, page
 * perforations, faint bands) printed with a genome in GenBank layout
 * (position number + four blocks of ten bases per row). The ribbon is swept
 * along a baked curve in the vertex shader; the same shader twists it into a
 * double helix (the edges become the strands) and burns the paper away into
 * Cherenkov light behind the transformation front.
 */

export const PAPER_COLS = 52;

export interface PrintoutParams {
  /** text feed (arc-length offset of the printed rows) */
  feed: number;
  /** morph front: |s - sC| < front is twisted onto the helix path */
  front: number;
  frontW: number;
  /** burn front: paper within this distance of sC is gone */
  burn: number;
  dsEnd: number;
  /** helix twist phase */
  phase: number;
  /** CATTCA row: index, glow 0..1, per-letter lift 0..1 */
  hiRow: number;
  hi: number;
  lift: number[];
  lampPos: THREE.Vector3;
  lampDir: THREE.Vector3;
  cone: [number, number];
  fill: number;
  lampPow: number;
  rim: number;
  flutter: number;
  time: number;
  opacity: number;
}

export class Printout {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(
    curveTex: THREE.Texture,
    curveN: number,
    readonly lenR: number,
    readonly lenH: number,
    readonly sCR: number,
    readonly sCH: number,
    atlas: Atlas,
    lens: Record<string, THREE.IUniform>,
    opts: { width?: number; s0?: number; s1?: number; seg?: number; across?: number; rowH?: number; pitch?: number } = {},
  ) {
    const width = opts.width ?? 1.6;
    const s0 = opts.s0 ?? 0;
    const s1 = opts.s1 ?? lenR;
    const seg = opts.seg ?? 0.025;
    const nx = opts.across ?? 10;
    const ns = Math.ceil((s1 - s0) / seg);
    const pos = new Float32Array((ns + 1) * (nx + 1) * 3);
    const sv = new Float32Array((ns + 1) * (nx + 1) * 2);
    const idx: number[] = [];
    for (let i = 0; i <= ns; i++) {
      for (let j = 0; j <= nx; j++) {
        const k = i * (nx + 1) + j;
        sv[k * 2] = s0 + (i / ns) * (s1 - s0);
        sv[k * 2 + 1] = (j / nx) * 2 - 1;
        if (i < ns && j < nx) {
          const a = k;
          const b = k + 1;
          const c = k + nx + 1;
          const d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSV', new THREE.BufferAttribute(sv, 2));
    g.setIndex(idx);
    const rowH = opts.rowH ?? ((width * 0.78 * 2) / 2 / PAPER_COLS) * 1.9;
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: false,
      uniforms: {
        ...lens,
        uCurve: { value: curveTex },
        uCurveN: { value: curveN },
        uCurveRows: { value: 6 },
        uLenR: { value: lenR },
        uLenH: { value: lenH },
        uSCR: { value: sCR },
        uSCH: { value: sCH },
        uWidth: { value: width },
        uFront: { value: -1 },
        uFrontW: { value: 3 },
        uBurn: { value: -1 },
        uDsEnd: { value: 1e9 },
        uPitch: { value: 2.9 },
        uPhase: { value: 0 },
        uFlutter: { value: 1 },
        uTime: { value: 0 },
        uFeed: { value: 0 },
        uRowH: { value: rowH },
        uAtlas: { value: atlas.tex },
        uGrid: { value: new THREE.Vector2(atlas.cols, atlas.rows) },
        uHiRow: { value: -9999 },
        uHi: { value: 0 },
        uLift: { value: [0, 0, 0, 0, 0, 0] },
        uLampPos: { value: new THREE.Vector3(-2, 3, 2) },
        uLampDir: { value: new THREE.Vector3(0.5, -0.8, -0.4).normalize() },
        uLampCone: { value: new THREE.Vector2(0.8, 0.97) },
        uFill: { value: 0.02 },
        uLampPow: { value: 6 },
        uLampCol: { value: new THREE.Color(1.0, 0.86, 0.68) },
        uRim: { value: 0.3 },
        uFog: { value: new THREE.Color(0.004, 0.005, 0.009) },
        uFogD: { value: 0.035 },
        uOpacity: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec2 aSV;
        uniform float uLenR, uLenH, uSCR, uSCH, uWidth, uFront, uFrontW, uPitch, uPhase, uFlutter, uTime;
        varying vec2 vSV; varying vec3 vW; varying vec3 vN; varying float vM; varying float vDs;
        ${CURVE_GLSL}
        void main(){
          float s = aSV.x; float v = aSV.y;
          float ds = s - uSCR;
          vec3 P0, T0, N0; curveAt(0.0, uLenR, s, P0, T0, N0);
          vec3 P1, T1, N1; curveAt(1.0, uLenH, uSCH + ds, P1, T1, N1);
          float m = 1.0 - smoothstep(uFront - uFrontW, uFront, abs(ds));
          m = m*m*(3.0 - 2.0*m);
          vec3 P = mix(P0, P1, m);
          vec3 T = normalize(mix(T0, T1, m));
          vec3 N = mix(N0, N1, m); N = normalize(N - T*dot(N, T));
          vec3 B = cross(T, N);
          float th = -m * (6.2831853 * ds / uPitch + uPhase);
          vec3 across = cos(th)*B + sin(th)*N;
          vec3 up = -sin(th)*B + cos(th)*N;
          // a slow travelling flutter and a slight cylindrical curl across the sheet
          float fl = uFlutter * (1.0 - m) * 0.05 * sin(s*1.7 - uTime*1.3) * (0.6 + 0.4*sin(s*0.37));
          float curl = (1.0 - m) * 0.05 * v*v;
          vec3 pos = P + across * v * uWidth * 0.5 + up * (curl + fl);
          vec3 nrm = normalize(up - across * (2.0 * 0.05 * v * (1.0 - m)) / (uWidth*0.5));
          vW = (modelMatrix * vec4(pos, 1.0)).xyz;
          vN = normalize(mat3(modelMatrix) * nrm);
          vSV = aSV; vM = m; vDs = ds;
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas; uniform vec2 uGrid;
        uniform float uFront, uDsEnd;
        uniform float uFeed, uRowH, uHiRow, uHi, uLift[6], uWidth, uBurn, uLampPow, uRim, uFogD, uOpacity, uTime;
        uniform mat4 uBaseView; uniform float uFocus, uCoC;
        uniform vec3 uLampPos, uLampCol, uFog, uLampDir; uniform vec2 uLampCone; uniform float uFill;
        varying vec2 vSV; varying vec3 vW; varying vec3 vN; varying float vM; varying float vDs;
        ${NOISE}
        ${GLYPH_GLSL}
        float gBlur;
        float glyphB(float g, vec2 luv, vec2 cont){
          vec2 cell = vec2(mod(g, uGrid.x), floor(g / uGrid.x));
          vec2 uv = (cell + clamp(luv, 0.0, 1.0)) / uGrid;
          vec2 dx = dFdx(cont) / uGrid * gBlur, dy = dFdy(cont) / uGrid * gBlur;
          return textureGrad(uAtlas, vec2(uv.x, 1.0 - uv.y), dx * vec2(1.0, -1.0), dy * vec2(1.0, -1.0)).a;
        }
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          float s = vSV.x; float v = vSV.y;
          float hw = uWidth * 0.5;
          // self-defocus: pre-blur the print by this fragment's circle of confusion so
          // the few lens samples overlap into a smooth blur instead of ghost copies
          float zv = max(0.05, -(uBaseView * vec4(vW, 1.0)).z);
          float coc = uCoC * abs(1.0/zv - 1.0/uFocus);
          gBlur = 1.0 + coc * 0.9;
          float sp = s - uFeed;
          // burn: paper near the centre is consumed by light behind the front
          float bn = fbm3(vec3(sp*2.2, v*1.5, 3.0));
          float burnT = uBurn - abs(vDs) + (bn - 0.5) * 1.2;
          // beyond the helix's end there is nowhere to twist to: burn as the front arrives
          if(vDs > uDsEnd - 0.5) burnT = max(burnT, uFront - abs(vDs) + 0.4 + (bn - 0.5));
          if(burnT > 0.0) discard;
          // tractor-feed holes
          float av = abs(v);
          float hp = 0.1;
          vec2 hq = vec2((av - 0.89) * hw, (fract(sp / hp) - 0.5) * hp);
          if(length(hq) < 0.022) discard;
          vec3 n = normalize(vN);
          bool back = !gl_FrontFacing;
          if(back) n = -n;
          vec3 V = normalize(cameraPosition - vW);
          vec3 L = uLampPos - vW; float dL = length(L); L /= dL;
          float cone = smoothstep(uLampCone.x, uLampCone.y, dot(-L, uLampDir));
          float att = uLampPow / (1.0 + dL*dL*0.05) * (0.12 + 0.88*cone);
          float dif = max(dot(n, L), 0.0);
          float trans = max(dot(-n, L), 0.0) * 0.22;
          // paper: fibres, faint bands every three rows, page perforations
          float row = floor(sp / uRowH);
          float fib = fbm3(vec3(sp*30.0, v*40.0, 1.0));
          vec3 paper = vec3(0.80, 0.76, 0.67) * (0.92 + 0.1*fib);
          float band = step(1.5, mod(floor(row / 3.0), 3.0));
          paper *= mix(1.0, 0.955, band * step(av, 0.78));
          float pageRow = mod(row, 60.0);
          float perfLine = (1.0 - step(0.5, pageRow)) * step(fract(sp / uRowH), 0.06) * step(0.5, fract(v * 60.0));
          float sideLine = step(abs(av - 0.78) * hw, 0.0025) * step(0.5, fract(sp * 70.0));
          paper *= 1.0 - 0.35 * max(perfLine, sideLine);
          // text: GenBank layout, 52 monospace columns
          float ink = 0.0; float hiInk = 0.0;
          if(av < 0.78){
            float x = (v + 0.78) / 1.56 * ${PAPER_COLS.toFixed(1)};
            float col = floor(x);
            float y = sp / uRowH;
            vec2 luv = vec2(fract(x), 1.0 - fract(y));
            luv = (luv - 0.5) * vec2(0.82, 1.4) + 0.5;
            float g = -1.0;
            if(col < 8.0){
              float num = 1.0 + mod(row, 20000.0) * 40.0 + 1204330000.0 * 0.0;
              float k = 7.0 - col;
              float p10 = pow(10.0, k);
              if(num >= p10 || k == 0.0) g = 4.0 + floor(mod(num / p10, 10.0));
            } else if(col > 8.0){
              float c = col - 9.0;
              float blk = floor(c / 11.0); float inb = mod(c, 11.0);
              if(inb < 10.0 && blk < 4.0){
                g = floor(h2(vec2(row, col)) * 4.0);
                if(abs(row - uHiRow) < 0.5 && c < 6.0){
                  int ci = int(c);
                  g = (ci == 0 || ci == 4) ? 1.0 : (ci == 1 || ci == 5) ? 0.0 : 3.0;
                  float lf = uLift[ci];
                  hiInk = glyphB(g, luv, vec2(x, y)) * (1.0 - lf);
                  g = -2.0;
                }
              }
            }
            if(g >= 0.0){
              float dens = 0.9 + 0.1 * h2(vec2(row, 7.0));
              ink = glyphB(g, luv, vec2(x, y)) * dens;
            }
          }
          if(back) ink *= 0.1;
          vec3 inkCol = vec3(0.025, 0.028, 0.04);
          vec3 base = mix(paper, inkCol, ink);
          vec3 col = base * (uFill + (dif + trans) * att * uLampCol);
          // a soft sheen from the lamp
          vec3 hv = normalize(L + V);
          col += uLampCol * pow(max(dot(n, hv), 0.0), 24.0) * 0.06 * att;
          // the Cherenkov rim creeping in from behind
          col += vec3(0.25, 0.48, 1.0) * pow(max(1.0 - abs(dot(n, V)), 0.0), 5.0) * uRim;
          // the sheet's cut edges catch the light: a hairline that draws the loops in the dark
          float edgeL = smoothstep(0.975, 0.998, av);
          col += mix(vec3(0.3, 0.5, 1.0) * 0.5, uLampCol * 1.2, clamp(att*cone*2.0, 0.0, 1.0)) * edgeL * uRim * 2.0;
          // the CATTCA row: glowing letters with a marker band behind them
          if(abs(row - uHiRow) < 0.5 && av < 0.78){
            float x = (v + 0.78) / 1.56 * ${PAPER_COLS.toFixed(1)};
            float band2 = step(8.6, x) * step(x, 15.4);
            col = mix(col, col * vec3(0.55, 0.7, 1.2), band2 * uHi * 0.6);
          }
          col = mix(col, vec3(0.3, 0.6, 1.6) * 3.5 + col * 0.3, hiInk * uHi);
          // burn edge
          float edge = smoothstep(-0.35, 0.0, burnT);
          col += vec3(0.25, 0.55, 1.6) * edge * edge * 3.0;
          col = mix(col, vec3(0.9, 0.7, 0.5), edge * edge * edge * 0.0);
          float d = length(cameraPosition - vW);
          col = mix(col, uFog, 1.0 - exp(-d * uFogD));
          gl_FragColor = vec4(col * uOpacity, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }

  get rowH() {
    return this.mat.uniforms.uRowH.value as number;
  }

  update(p: Partial<PrintoutParams>) {
    const u = this.mat.uniforms;
    if (p.feed !== undefined) u.uFeed.value = p.feed;
    if (p.front !== undefined) u.uFront.value = p.front;
    if (p.frontW !== undefined) u.uFrontW.value = p.frontW;
    if (p.burn !== undefined) u.uBurn.value = p.burn;
    if (p.dsEnd !== undefined) u.uDsEnd.value = p.dsEnd;
    if (p.phase !== undefined) u.uPhase.value = p.phase;
    if (p.hiRow !== undefined) u.uHiRow.value = p.hiRow;
    if (p.hi !== undefined) u.uHi.value = p.hi;
    if (p.lift) u.uLift.value = p.lift;
    if (p.lampPos) u.uLampPos.value.copy(p.lampPos);
    if (p.lampDir) u.uLampDir.value.copy(p.lampDir).normalize();
    if (p.cone) u.uLampCone.value.set(p.cone[0], p.cone[1]);
    if (p.fill !== undefined) u.uFill.value = p.fill;
    if (p.lampPow !== undefined) u.uLampPow.value = p.lampPow;
    if (p.rim !== undefined) u.uRim.value = p.rim;
    if (p.flutter !== undefined) u.uFlutter.value = p.flutter;
    if (p.time !== undefined) u.uTime.value = p.time;
    if (p.opacity !== undefined) u.uOpacity.value = p.opacity;
  }
}
