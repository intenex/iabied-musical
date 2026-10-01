import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { HUD, mono } from '../../../hud.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { BRIDGE } from '../copy.ts';

// ---------------------------------------------------------------- tuning
/** the ink dot's radius (world units) in 16:9 and 9:16 */
const DOT_R = { landscape: 0.86, portrait: 0.78 };
/** the window light on the paper */
const PAPER_LIGHT = 2.1;
/** the label fades in this long after the cut */
const LABEL_AFTER = 0.35;
/** the grade: bone paper, no bloom */
const GRADE = {
  exposure: 1.0,
  bloom: 0.0,
  halation: 0.0,
  vignette: 0.22,
  aberration: 0.2,
  grain: 0.045,
  saturation: 1.15,
  contrast: 1.02,
  lift: [0, 0, 0] as [number, number, number],
};

/**
 * "(Stop.)": a hard cut to silence. Bone paper as a physical sheet (fibres,
 * tooth, a soft window light), one huge ink dot with a bled, feathered edge
 * and a faint wet sheen. Perfectly still.
 */
export class StopShot {
  readonly group = new THREE.Group();
  mat: THREE.ShaderMaterial;
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uDotR: { value: 1.25 }, uLight: { value: 1 }, uDot: { value: new THREE.Vector2(0, 0) } },
      vertexShader: /* glsl */ `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uDotR, uLight; uniform vec2 uDot;
        varying vec3 vW; varying vec2 vUv;
        ${NOISE}
        float paperH(vec2 p){
          mat2 R1 = mat2(0.83, -0.56, 0.56, 0.83);
          vec2 q = R1 * p;
          float h = fbm3(vec3(q*7.0, 1.0))*0.55 + vnoise(vec3(R1*q*41.0, 3.0))*0.18;
          // long fibres: stretched noise at a few angles
          h += smoothstep(0.7, 0.95, vnoise(vec3(q.x*5.0, q.y*60.0, 5.0)))*0.12;
          vec2 q2 = mat2(0.5, 0.87, -0.87, 0.5) * p;
          h += smoothstep(0.72, 0.96, vnoise(vec3(q2.x*4.0, q2.y*70.0, 9.0)))*0.1;
          return h;
        }
        void main(){
          vec2 p = vW.xz;
          float e = 0.004;
          float h = paperH(p);
          vec3 n = normalize(vec3(-(paperH(p + vec2(e,0.0)) - h)/e*0.006, 1.0, -(paperH(p + vec2(0.0,e)) - h)/e*0.006));
          vec3 key = normalize(vec3(-0.6, 1.0, -0.45));
          float dif = clamp(dot(n, key), 0.0, 1.0);
          // soft window light falloff across the sheet
          float fall = 0.82 + 0.18*smoothstep(3.5, -2.5, p.x + p.y*0.6);
          vec3 bone = vec3(1.0, 0.9, 0.74);
          vec3 col = bone * (0.7 + 0.32*dif) * fall * (0.97 + 0.05*h) * uLight;
          // ink: a bled, feathered disc
          vec2 d = p - uDot;
          float r = length(d);
          float a = atan(d.y, d.x);
          float bleed = (fbm3(vec3(cos(a)*3.0, sin(a)*3.0, 2.0)) - 0.5)*0.05 + (vnoise(vec3(d*38.0, 7.0)) - 0.5)*0.018;
          float edge = uDotR + bleed;
          float ink = 1.0 - smoothstep(edge - 0.006, edge + 0.01, r);
          // feathering into the fibres just outside the edge
          float feather = (1.0 - smoothstep(edge, edge + 0.07, r)) * smoothstep(0.55, 0.85, vnoise(vec3(d*120.0, 11.0))) * 0.5;
          ink = max(ink, feather);
          vec3 inkC = vec3(0.006, 0.006, 0.007);
          // a faint wet sheen on the ink
          vec3 v = normalize(cameraPosition - vW);
          vec3 hh = normalize(key + v);
          float sheen = pow(clamp(dot(n, hh), 0.0, 1.0), 30.0) * 0.08 + smoothstep(uDotR*0.2, uDotR*0.9, length(d - vec2(-0.3, -0.35)*uDotR)) * 0.0;
          inkC += vec3(sheen) * 0.25;
          col = mix(col, inkC, ink);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), this.mat);
    paper.rotation.x = -Math.PI / 2;
    paper.frustumCulled = false;
    this.group.add(paper);
  }

  update(ctx: SectionCtx, sub: SubFrame, t0: number) {
    const { cin } = ctx;
    void sub;
    // perfectly still: straight down, no jitter
    cin.shot({ x: 0, y: 7, z: 0.0001 }, { x: 0, y: 0, z: 0 }, { fov: cin.portrait ? 42 : 30, aperture: 0, focus: 7 });
    this.mat.uniforms.uDotR.value = cin.portrait ? DOT_R.portrait : DOT_R.landscape;
    this.mat.uniforms.uLight.value = PAPER_LIGHT;
    void t0;
    const G = cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = GRADE.bloom;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.aberration = GRADE.aberration;
    G.grain = GRADE.grain;
    G.saturation = GRADE.saturation;
    G.contrast = GRADE.contrast;
    G.lift = [...GRADE.lift];
    cin.scene.background = new THREE.Color(0xece6d8);
  }

  hud(ctx: SectionCtx, t: number, t0: number) {
    const c = ctx.cin.hud;
    const a = clamp01((t - t0 - LABEL_AFTER) / 0.2);
    if (a <= 0) return;
    c.save();
    c.globalAlpha = a * 0.8;
    mono(c, 10, 500);
    c.fillStyle = 'rgba(5,7,11,0.5)';
    c.fillText(BRIDGE.stop, 56, 70);
    c.restore();
    void HUD;
  }
}
