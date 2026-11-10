import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';

/**
 * THE DEEP (sweep 10): the medium the chorus's growth hangs in. Before, the growth sat on flat black with every
 * depth equally sharp; this gives the dark a body, the way deep-sea and microscope footage has one:
 *
 *  - shafts: slanted beams of light through the water, a ray-marched backdrop (drawn only where nothing else is)
 *  - snow:   drifting flakes at every depth, lit by the same beams and by the growth's own glow; they blur
 *            through the film's lens (near ones are large soft discs, the far ones fine points)
 *  - halo:   the growth's light scattered in the water round it, so black is never empty behind the hero
 *
 * All three fade out over the top band of the frame (BAND), where the read-along lyric sits: its backdrop stays as
 * dark as it was. Everything is a pure function of time and the camera (no random, no state): a frame renders the
 * same in any order.
 *
 * Use: `const deep = new Deep(ctx.cin.lensUniforms)`, add `deep.group`; every sub-frame call
 * `deep.update(t, sub.k)` and then `deep.look({...})` from the shot (amounts; anything left out is the default).
 * Edit map: ../EDIT.md "Look: the deep".
 */

// ---------------------------------------------------------------- tuning
/** where the light comes from (pointing at the light): above, behind the subject, a little left. The camera mostly looks toward -z, so the beams are back light */
const LIGHT_DIR = new THREE.Vector3(-0.42, 1.0, -0.62).normalize();
/** beam colour (linear; a beam through the whole depth adds about 3x this) */
const SHAFT_COL = new THREE.Color(0.0028, 0.0058, 0.0125);
/** the most a view ray can gather from the beams (in beam-lengths): a camera looking down the inside of a beam gets a deep blue, never a pale slab */
const SHAFT_CAP = 3.6;
/** beams per world unit across the light (0.2 = a beam about every 5 units), and the noise window that leaves a beam (lower LO = more of the water is lit) */
const SHAFT_FREQ = 0.13;
const SHAFT_LO = 0.5;
const SHAFT_HI = 0.74;
/** the beams are curtains: this much finer across (world x, roughly) than in depth (1 = round beams). The camera mostly looks along them, so they read as separate shafts */
const SHAFT_STRETCH = 0.5;
/** how fast the beam pattern shifts (noise slices per second); slow, it must never flicker */
const SHAFT_DRIFT = 0.035;
/** march: steps per sub-frame (the start is jittered per sub-frame, so 16 sub-frames see 16x this), and how far */
const SHAFT_STEPS = 10;
const SHAFT_FAR = 40;
/** the water's extinction per unit: beams and flakes fade with distance */
const EXTINCTION = 0.07;
/** forward scatter (Henyey-Greenstein g): looking toward the light the beams and flakes are brighter */
const PHASE_G = 0.25;
/** the faint light everywhere in the water */
const AMBIENT_COL = new THREE.Color(0.0011, 0.0021, 0.0042);
/** the growth's glow in the water (colour x amount / distance^2) */
const HALO_COL = new THREE.Color(0.0075, 0.018, 0.044);
/** the lyric band: everything here fades from full at BAND[0] to nothing at BAND[1] (fractions of frame height from the bottom); the fade is eased in display terms (BAND_EASE), so no edge shows */
const BAND: [number, number] = [0.4, 0.82];
const BAND_EASE = 1.2;
/** snow: how many flakes, in a box this size that wraps round the camera */
const SNOW_COUNT = 15000;
const SNOW_BOX = new THREE.Vector3(38, 26, 38);
/** flake colour (cold white), sink speed (units/s), sideways current (units/s), sway (units) */
const SNOW_COL = new THREE.Color(0.55, 0.72, 1.0);
const SNOW_SINK = 0.07;
const SNOW_CURRENT = new THREE.Vector2(0.035, -0.02);
const SNOW_SWAY = 0.1;
/** flake size (pixels at distance 1, 1080p) and the share of big flakes (the exponent of the size tail: higher = fewer big ones) */
const SNOW_SIZE = 2.1;
const SNOW_TAIL = 5.0;
/** the lens blur is the film's own (uCoC); this makes the flakes' blur discs larger than the true lens would (1 = true) */
const BOKEH_BOOST = 1.5;
/** a blurred flake keeps at least this share of its brightness (true energy conservation would make big discs invisible) */
const DISC_FLOOR = 0.06;
/** flakes nearer than this fade out (they would fill the frame) */
const SNOW_NEAR = 0.9;

/** per-shot amounts (deep.look): 0 switches a part off */
export interface DeepLook {
  /** beams */
  shafts: number;
  /** flakes */
  snow: number;
  /** flakes between the camera and the focus plane (0 = none in front of the subject) */
  front: number;
  /** the glow round the hero: amount, centre, core radius */
  halo: number;
  haloC: THREE.Vector3;
  haloR: number;
  /** ambient light in the water */
  amb: number;
}
export const DEEP_DEFAULT: DeepLook = { shafts: 1, snow: 1, front: 1, halo: 0, haloC: new THREE.Vector3(), haloR: 2.5, amb: 1 };

// ---------------------------------------------------------------- shared glsl: the light in the water
const LIGHT_GLSL = /* glsl */ `
  uniform float uTime; uniform vec3 uL, uLA, uLB;
  ${NOISE}
  // 1 inside a beam, 0 between: slow noise in the plane across the light, so a beam is a straight slanted column
  float shaftMask(vec3 p){
    vec2 q = vec2(dot(p, uLA), dot(p, uLB) * ${SHAFT_STRETCH.toFixed(3)}) * ${SHAFT_FREQ.toFixed(4)};
    float a = vnoise(vec3(q, uTime * ${SHAFT_DRIFT.toFixed(4)}));
    float b = vnoise(vec3(q * 2.7 + 11.3, uTime * ${(SHAFT_DRIFT * 1.6).toFixed(4)} + 3.1));
    return smoothstep(${SHAFT_LO.toFixed(3)}, ${SHAFT_HI.toFixed(3)}, a * 0.68 + b * 0.32);
  }
  // forward scatter, 1 looking across the light
  float phase(float c){
    float g = ${PHASE_G.toFixed(3)};
    return pow((1.0 + g*g) / (1.0 + g*g - 2.0*g*c), 1.5);
  }
  // beams are a little stronger higher up
  float heightTerm(float y){ return clamp(exp((y - 3.0) * 0.05), 0.6, 1.5); }
`;

export class Deep {
  readonly group = new THREE.Group();
  readonly shafts: THREE.Mesh;
  readonly snow: THREE.Points;
  readonly su: Record<string, THREE.IUniform>;
  readonly pu: Record<string, THREE.IUniform>;

  constructor(lens: Record<string, THREE.IUniform>) {
    const L = LIGHT_DIR.clone();
    const LA = new THREE.Vector3().crossVectors(L, new THREE.Vector3(0, 0, 1)).normalize();
    const LB = new THREE.Vector3().crossVectors(L, LA).normalize();
    const light = { uTime: { value: 0 }, uL: { value: L }, uLA: { value: LA }, uLB: { value: LB } };

    // ---- the backdrop: beams + halo + ambient, at the far plane, only where nothing else has drawn
    const smat = new THREE.ShaderMaterial({
      uniforms: {
        ...light,
        uInvProj: { value: new THREE.Matrix4() },
        uCamW: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
        uJit: { value: 0.5 },
        uShaft: { value: 1 },
        uHalo: { value: 0 },
        uHaloR: { value: 2.5 },
        uHaloC: { value: new THREE.Vector3() },
        uAmb: { value: 1 },
        uShaftCol: { value: SHAFT_COL.clone() },
        uHaloCol: { value: HALO_COL.clone() },
        uAmbCol: { value: AMBIENT_COL.clone() },
        uBand: { value: new THREE.Vector2(BAND[0], BAND[1]) },
      },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.999999, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform mat4 uInvProj, uCamW; uniform vec3 uCamPos, uShaftCol, uHaloCol, uHaloC, uAmbCol;
        uniform float uJit, uShaft, uHalo, uHaloR, uAmb; uniform vec2 uBand;
        varying vec2 vUv;
        ${LIGHT_GLSL}
        void main(){
          float band = pow(1.0 - smoothstep(uBand.x, uBand.y, vUv.y), ${BAND_EASE.toFixed(2)});
          if(band <= 0.0){ gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
          // the view ray, built in view space at the near plane (unprojecting the far plane loses its precision)
          vec4 vp = uInvProj * vec4(vUv*2.0 - 1.0, -1.0, 1.0);
          vec3 rd = normalize(mat3(uCamW) * (vp.xyz / vp.w));
          float c = dot(rd, uL);
          vec3 col = vec3(0.0);
          if(uShaft > 0.0){
            const float FAR = ${SHAFT_FAR.toFixed(1)};
            const float DT = FAR / ${SHAFT_STEPS.toFixed(1)};
            float acc = 0.0;
            for(int i = 0; i < ${SHAFT_STEPS}; i++){
              float t = (float(i) + uJit) * DT;
              vec3 p = uCamPos + rd * t;
              acc += shaftMask(p) * exp(-t * ${EXTINCTION.toFixed(4)}) * heightTerm(p.y);
            }
            float gathered = acc * DT * phase(c) * uShaft;
            col += uShaftCol * ${SHAFT_CAP.toFixed(2)} * (1.0 - exp(-gathered / ${SHAFT_CAP.toFixed(2)}));
          }
          if(uHalo > 0.0){
            // a glowing core's light scattered along the view ray (closed form for 1/(d^2 + r^2))
            vec3 oc = uHaloC - uCamPos; float tc = dot(oc, rd);
            float h = sqrt(max(dot(oc, oc) - tc*tc, 0.0) + uHaloR*uHaloR);
            col += uHaloCol * uHalo * (atan((${SHAFT_FAR.toFixed(1)} - tc) / h) + atan(tc / h)) / h;
          }
          col += uAmbCol * uAmb * (0.45 + 0.55*smoothstep(-0.6, 0.7, c));
          gl_FragColor = vec4(col * band, 1.0);
        }`,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.shafts = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), smat);
    this.shafts.frustumCulled = false;
    this.shafts.renderOrder = -9;
    this.shafts.onBeforeRender = (_r, _s, camera) => {
      camera.updateMatrixWorld();
      smat.uniforms.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      smat.uniforms.uInvProj.value.copy(camera.projectionMatrix).invert();
      smat.uniforms.uCamW.value.copy(camera.matrixWorld);
    };
    this.su = smat.uniforms;

    // ---- the snow
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(SNOW_COUNT * 3);
    const seed = new Float32Array(SNOW_COUNT * 2);
    const h = (i: number, k: number) => {
      const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    for (let i = 0; i < SNOW_COUNT; i++) {
      pos[i * 3] = h(i, 1);
      pos[i * 3 + 1] = h(i, 2);
      pos[i * 3 + 2] = h(i, 3);
      seed[i * 2] = h(i, 4);
      seed[i * 2 + 1] = h(i, 5);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 2));
    const pmat = new THREE.ShaderMaterial({
      uniforms: {
        ...lens,
        ...light,
        uBox: { value: SNOW_BOX.clone() },
        uAmt: { value: 1 },
        uFront: { value: 1 },
        uShaft: { value: 1 },
        uHalo: { value: 0 },
        uHaloR: { value: 2.5 },
        uHaloC: { value: new THREE.Vector3() },
        uAmb: { value: 1 },
        uColor: { value: SNOW_COL.clone() },
        uBand: { value: new THREE.Vector2(BAND[0], BAND[1]) },
      },
      vertexShader: /* glsl */ `
        attribute vec2 seed;
        uniform float uFocus, uCoC, uPxH, uAmt, uFront, uShaft, uHalo, uHaloR, uAmb;
        uniform mat4 uBaseView, uBaseProj; uniform vec3 uBox, uHaloC; uniform vec2 uBand;
        varying float vA; varying float vSoft; varying vec2 vEdge;
        ${LIGHT_GLSL}
        void main(){
          vec3 cam = -(transpose(mat3(uBaseView)) * uBaseView[3].xyz);
          vec3 p = position * uBox;
          p.y -= uTime * ${SNOW_SINK.toFixed(4)} * (0.5 + seed.x);
          p.x += uTime * ${SNOW_CURRENT.x.toFixed(4)} + sin(uTime*0.23 + seed.x*40.0) * ${SNOW_SWAY.toFixed(3)};
          p.z += uTime * ${SNOW_CURRENT.y.toFixed(4)} + cos(uTime*0.19 + seed.y*31.0) * ${SNOW_SWAY.toFixed(3)};
          // the box wraps round the camera, so the water is as full wherever the camera goes
          vec3 d = mod(p - cam + 0.5*uBox, uBox) - 0.5*uBox;
          vec3 w = cam + d;
          vec3 e3 = abs(d) / (0.5*uBox);
          float edge = 1.0 - smoothstep(0.78, 1.0, max(e3.x, max(e3.y, e3.z)));
          vec4 mv = uBaseView * vec4(w, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          float big = 0.45 + 3.2 * pow(seed.y, ${SNOW_TAIL.toFixed(1)});
          float core = ${SNOW_SIZE.toFixed(2)} * big * (uPxH / 1080.0) / z;
          float coc = uCoC * ${BOKEH_BOOST.toFixed(2)} * abs(1.0/z - 1.0/uFocus);
          float size = clamp(max(core, coc), 1.3, uPxH * 0.16);
          gl_PointSize = size;
          // a flake spread over a bigger disc gets dimmer (with a floor, so the big discs still read)
          float energy = clamp((core*core) / (size*size), ${DISC_FLOOR.toFixed(3)} * min(1.0, core), 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          // its light: the beams it sits in (seen against the light they are brightest), the hero's glow, the ambient
          vec3 rd = normalize(w - cam);
          vec3 hd = w - uHaloC;
          float lit = uAmb * 0.09
            + uShaft * shaftMask(w) * heightTerm(w.y) * phase(dot(rd, uL)) * 0.55
            + uHalo * 0.9 / (dot(hd, hd) + uHaloR*uHaloR);
          float a = (0.35 + 0.65*fract(seed.x*7.31)) * energy * lit * exp(-z * ${EXTINCTION.toFixed(4)}) * edge;
          a *= smoothstep(${(SNOW_NEAR * 0.55).toFixed(3)}, ${SNOW_NEAR.toFixed(3)}, z);
          a *= mix(uFront, 1.0, smoothstep(uFocus * 0.82, uFocus * 1.02, z));
          vec2 ndc = gl_Position.xy / gl_Position.w;
          a *= pow(1.0 - smoothstep(uBand.x, uBand.y, ndc.y*0.5 + 0.5), ${BAND_EASE.toFixed(2)});
          vA = a * uAmt;
          // toward the frame's edge the lens barrel clips a blur disc into a lemon
          vEdge = ndc * vec2(uBaseProj[1][1] / uBaseProj[0][0], 1.0) * 0.32 * vSoft;
          if(vA < 0.0004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vA; varying float vSoft; varying vec2 vEdge;
        void main(){
          vec2 c = (gl_PointCoord - 0.5) * vec2(2.0, -2.0);
          float r = length(c); if(r > 1.0) discard;
          float r2 = length(c + vEdge);
          // in focus: a soft point; out of focus: a flat disc with a slightly brighter rim, clipped at the frame's edge
          float disc = (0.82 + 0.18*smoothstep(0.62, 0.95, r)) * (1.0 - smoothstep(0.9, 1.0, r)) * (1.0 - smoothstep(0.9, 1.0, r2));
          float fall = mix(exp(-r*r*3.2) - 0.04, disc, vSoft);
          gl_FragColor = vec4(uColor * vA * max(fall, 0.0), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.snow = new THREE.Points(g, pmat);
    this.snow.frustumCulled = false;
    this.pu = pmat.uniforms;
    this.group.add(this.shafts, this.snow);
  }

  /** every sub-frame: the time, and the sub-frame's index (it offsets the march, so the sub-frames interleave) */
  update(t: number, k: number) {
    this.su.uTime.value = t;
    this.su.uJit.value = (0.5 + k * 0.6180339887) % 1;
  }

  /** the shot's amounts (call every sub-frame after update; anything left out is DEEP_DEFAULT) */
  look(o: Partial<DeepLook> = {}) {
    const q = { ...DEEP_DEFAULT, ...o };
    const s = this.su;
    const p = this.pu;
    s.uShaft.value = p.uShaft.value = q.shafts;
    s.uHalo.value = p.uHalo.value = q.halo;
    s.uHaloR.value = p.uHaloR.value = q.haloR;
    s.uHaloC.value.copy(q.haloC);
    p.uHaloC.value.copy(q.haloC);
    s.uAmb.value = p.uAmb.value = q.amb;
    p.uAmt.value = q.snow;
    p.uFront.value = q.front;
    this.snow.visible = q.snow > 0;
    this.shafts.visible = q.shafts > 0 || q.halo > 0 || q.amb > 0;
  }
}
