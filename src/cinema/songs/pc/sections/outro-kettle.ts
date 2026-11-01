import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';

/**
 * THE ENGRAVED TEAKETTLE (builder E, outro): a stove-top whistling kettle modelled in 3D and drawn as a steel
 * engraving, so it reads as a catalogue cut printed on the page (outro-page.ts). Every surface is shaded only with
 * ink lines on the page's own paper: contour lines that wrap the body (thicker where it turns from the lamp),
 * a second family crossing them in the shadows, highlights left as bare paper, a crisp keyline round the
 * silhouette. The paper colour under the lines is the page's (same function, from the page's local x, y), so the
 * kettle and the page are one print.
 *
 *   const k = new Kettle(pageUniforms);  page.group.add(k.group)   (kettle units: body radius 1, height ≈ 1.5)
 *   k.update(t, { rattle, flap })        rattle: lid jiggle (−1..1 ish), flap: the whistle's flap 0..1 open
 *   k.spoutTip() → local point (kettle units) where the steam comes out
 */

/** the shared paper function (GLSL): the page and the kettle must agree exactly */
export const PAPER_GLSL = /* glsl */ `
  uniform vec2 uLamp;      // page-local position of the lamp's hot spot
  uniform float uLampR;    // its radius
  uniform float uLampK;    // how much it brightens (0 = flat)
  uniform float uLevel;    // overall paper level (the light)
  uniform vec2 uPageSize;
  uniform vec2 uPageC;     // the page's centre (page-group units)
  ${NOISE}
  vec3 paperAt(vec2 p){
    vec3 base = vec3(0.905, 0.862, 0.765);
    // fibre and tooth
    float f = fbm3(vec3(p * 46.0, 1.3)) * 0.6 + vnoise(vec3(p * 260.0, 7.0)) * 0.4;
    base *= 0.955 + 0.075 * f;
    // foxing and age toward the edges
    vec2 q = (p - uPageC) / uPageSize;
    float edge = smoothstep(0.32, 0.5, max(abs(q.x), abs(q.y)));
    base *= 1.0 - 0.1 * edge * (0.6 + 0.4 * vnoise(vec3(p * 9.0, 3.0)));
    // the warm kitchen lamp
    float d = length(p - uLamp) / uLampR;
    float lamp = mix(0.62, 1.0 + uLampK, exp(-d * d));
    return base * lamp * vec3(1.0, 0.95, 0.86) * uLevel;
  }
  vec3 inkAt(vec2 p){
    float d = length(p - uLamp) / uLampR;
    float lamp = mix(0.62, 1.0 + uLampK, exp(-d * d));
    return vec3(0.008, 0.0065, 0.0055) * lamp * uLevel;
  }
`;

const ENGRAVE_VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vW; varying vec3 vN;
  void main(){
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

/** where the engraving's crossing lines start (tone 0..1 of darkness): the first diagonal family, then the second */
const XHATCH = 0.83;
const XHATCH2 = 0.92;

const ENGRAVE_FRAG = /* glsl */ `
  #define XHATCH ${XHATCH.toFixed(3)}
  #define XHATCH2 ${XHATCH2.toFixed(3)}
  uniform mat4 uPageInv;
  uniform vec2 uFreq;      // line families: along uv.y (primary) and uv.x (crossing)
  uniform vec3 uKey;
  uniform float uSpec;     // 1 = polished (sharp highlight), 0 = matte
  uniform float uDarken;   // extra tone (a darker material, e.g. the wooden grip)
  varying vec2 vUv; varying vec3 vW; varying vec3 vN;
  ${PAPER_GLSL}
  float lineCov(float f, float w){
    float aa = fwidth(f) * 1.1;
    float x = abs(fract(f) - 0.5);
    float c = 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, x);
    // too fine to resolve: fall back to the average tone (no moire)
    return mix(c, w, smoothstep(0.25, 0.6, aa));
  }
  void main(){
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vW);
    float dif = max(dot(n, uKey), 0.0);
    float rim = pow(1.0 - max(dot(n, v), 0.0), 2.0);
    float spec = pow(max(dot(reflect(-uKey, n), v), 0.0), mix(8.0, 48.0, uSpec));
    float tone = 0.22 + 0.9 * dif - 0.2 * rim;
    float D = clamp(1.0 - tone + uDarken - spec * (0.7 + 0.7 * uSpec), 0.0, 1.0);
    vec2 p = (uPageInv * vec4(vW, 1.0)).xy;
    // the primary contour lines swell with the tone (the burin cuts deeper in shadow); a second family crosses them
    // on the diagonal only in the deep shadows, thinner (a grid of meridians read as a wire mesh in the mid-tones);
    // the opposite diagonal joins it only in the darkest core
    float c1 = lineCov(vUv.y * uFreq.x, clamp(0.05 + D * 0.95, 0.0, 0.92));
    float c2 = lineCov((vUv.y * uFreq.x * 0.55 + vUv.x * uFreq.y) * 0.85 + 0.25, clamp((D - XHATCH) * 1.6, 0.0, 0.5));
    float c3 = lineCov((vUv.y * uFreq.x * 0.55 - vUv.x * uFreq.y) * 0.85, clamp((D - XHATCH2) * 2.0, 0.0, 0.45));
    float ink = max(c1, max(c2, c3));
    vec3 col = mix(paperAt(p), inkAt(p), ink);
    gl_FragColor = vec4(col, 1.0);
  }`;

const HULL_VERT = /* glsl */ `
  uniform float uOutline;
  varying vec3 vW;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vec3 n = normalize(mat3(modelMatrix) * normal);
    float d = length(cameraPosition - w.xyz);
    w.xyz += n * uOutline * d;
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const HULL_FRAG = /* glsl */ `
  uniform mat4 uPageInv;
  varying vec3 vW;
  ${PAPER_GLSL}
  void main(){ gl_FragColor = vec4(inkAt((uPageInv * vec4(vW, 1.0)).xy), 1.0); }`;

export interface PageUniforms {
  uPageInv: { value: THREE.Matrix4 };
  uLamp: { value: THREE.Vector2 };
  uLampR: { value: number };
  uLampK: { value: number };
  uLevel: { value: number };
  uPageSize: { value: THREE.Vector2 };
  uPageC: { value: THREE.Vector2 };
}

function engraveMat(U: PageUniforms, freq: [number, number], o: { spec?: number; darken?: number } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: ENGRAVE_VERT,
    fragmentShader: ENGRAVE_FRAG,
    uniforms: {
      ...U,
      uFreq: { value: new THREE.Vector2(...freq) },
      uKey: { value: new THREE.Vector3(-0.55, 0.62, 0.56).normalize() },
      uSpec: { value: o.spec ?? 1 },
      uDarken: { value: o.darken ?? 0 },
    },
  });
}
function hullMat(U: PageUniforms, w: number) {
  return new THREE.ShaderMaterial({ vertexShader: HULL_VERT, fragmentShader: HULL_FRAG, side: THREE.BackSide, uniforms: { ...U, uOutline: { value: w } } });
}

/** the body's profile (r, y), kettle units: a wide flat base, a full belly, a shoulder, a neck */
const BODY: [number, number][] = [
  [0.0, 0.0], [0.86, 0.0], [0.95, 0.015], [0.99, 0.06], [1.01, 0.14], [1.03, 0.26], [1.02, 0.38], [0.97, 0.5], [0.88, 0.6], [0.76, 0.68], [0.62, 0.74], [0.5, 0.775], [0.44, 0.79], [0.43, 0.81],
];
/** how far the whistle's flap lifts open with the jet (rad) */
const FLAP_OPEN = 0.9;
/** the body's height stretch (a taller, more upright kettle than the profile's numbers) */
const BODY_TALL = 1.16;
const LID: [number, number][] = [
  [0.0, 0.0], [0.47, 0.0], [0.47, 0.02], [0.42, 0.045], [0.32, 0.085], [0.18, 0.11], [0.09, 0.12], [0.075, 0.135], [0.11, 0.165], [0.12, 0.2], [0.1, 0.235], [0.05, 0.25], [0.0, 0.252],
];

export class Kettle {
  readonly group = new THREE.Group();
  readonly lid = new THREE.Group();
  readonly flap = new THREE.Group();
  private tip = new THREE.Vector3();
  private outline: number;

  constructor(U: PageUniforms, outline = 0.0016) {
    this.outline = outline;
    const add = (geo: THREE.BufferGeometry, mat: THREE.ShaderMaterial, parent: THREE.Object3D, hull = true) => {
      const m = new THREE.Mesh(geo, mat);
      parent.add(m);
      if (hull) parent.add(new THREE.Mesh(geo, hullMat(U, this.outline)));
      return m;
    };
    // the body: latitude lines wrap it (uv.y runs up the profile), meridians cross in the shadows
    const body = new THREE.LatheGeometry(BODY.map(([r, y]) => new THREE.Vector2(r, y * BODY_TALL)), 96);
    add(body, engraveMat(U, [62, 96]), this.group);
    // the lid (rattles), seated on the neck
    this.lid.position.y = 0.8 * BODY_TALL;
    this.group.add(this.lid);
    const lid = new THREE.LatheGeometry(LID.map(([r, y]) => new THREE.Vector2(r, y)), 72);
    add(lid, engraveMat(U, [26, 72]), this.lid);
    // the spout: out of the belly, sweeping up and out (lines along its length, rings crossing)
    const sp = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.78, 0.3, 0),
      new THREE.Vector3(1.12, 0.42, 0),
      new THREE.Vector3(1.38, 0.7, 0),
      new THREE.Vector3(1.55, 1.04, 0),
      new THREE.Vector3(1.66, 1.22, 0),
    ]);
    const spGeo = new THREE.TubeGeometry(sp, 64, 1, 24, false);
    // taper the tube from 0.16 to 0.075
    {
      const pos = spGeo.getAttribute('position') as THREE.BufferAttribute;
      const uv = spGeo.getAttribute('uv') as THREE.BufferAttribute;
      const tmp = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        const u = uv.getX(i);
        const c = sp.getPointAt(u);
        tmp.fromBufferAttribute(pos, i).sub(c);
        const r = 0.16 + (0.075 - 0.16) * u;
        tmp.multiplyScalar(r).add(c);
        pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
      }
      spGeo.computeVertexNormals();
    }
    add(spGeo, engraveMat(U, [18, 40]), this.group);
    // the whistle cap on the spout's end, with its hinged flap
    const end = sp.getPointAt(1), dir = sp.getTangentAt(1);
    const cap = new THREE.Group();
    cap.position.copy(end);
    cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    this.group.add(cap);
    add(new THREE.CylinderGeometry(0.1, 0.095, 0.16, 32, 1), engraveMat(U, [10, 30]), cap);
    this.flap.position.set(-0.1, 0.08, 0);
    cap.add(this.flap);
    const flapGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.025, 32);
    flapGeo.translate(0.1, 0.012, 0);
    add(flapGeo, engraveMat(U, [6, 24]), this.flap);
    const lever = new THREE.BoxGeometry(0.03, 0.03, 0.22);
    lever.translate(-0.02, 0.03, 0.12);
    add(lever, engraveMat(U, [8, 8], { darken: 0.1 }), this.flap);
    this.tip.copy(end).addScaledVector(dir, 0.1);
    // the handle: a bent steel bail from behind the lid to the front, with a turned wooden grip
    const hc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.6, 0.8, 0),
      new THREE.Vector3(-0.64, 1.24, 0),
      new THREE.Vector3(-0.36, 1.6, 0),
      new THREE.Vector3(0.18, 1.66, 0),
      new THREE.Vector3(0.54, 1.4, 0),
      new THREE.Vector3(0.62, 0.98, 0),
    ]);
    add(new THREE.TubeGeometry(hc, 80, 0.045, 16, false), engraveMat(U, [10, 70]), this.group);
    const grip = new THREE.Group();
    const gp = hc.getPointAt(0.52), gd = hc.getTangentAt(0.52);
    grip.position.copy(gp);
    grip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), gd);
    this.group.add(grip);
    const gripGeo = new THREE.LatheGeometry(
      [[0, -0.34], [0.07, -0.34], [0.1, -0.28], [0.105, -0.1], [0.11, 0.0], [0.105, 0.1], [0.1, 0.28], [0.07, 0.34], [0, 0.34]].map(([r, y]) => new THREE.Vector2(r, y)),
      40,
    );
    add(gripGeo, engraveMat(U, [30, 40], { spec: 0.2, darken: 0.28 }), grip);
    // the two rivets where the bail meets the body
    for (const p of [hc.getPointAt(0), hc.getPointAt(1)]) {
      const r = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 12), engraveMat(U, [8, 16]));
      r.position.copy(p);
      this.group.add(r);
    }
  }

  spoutTip() {
    return this.tip.clone();
  }

  update(t: number, o: { rattle: number; flap: number }) {
    this.lid.position.y = 0.8 * BODY_TALL + Math.max(0, o.rattle) * 0.03;
    this.lid.rotation.z = o.rattle * 0.05;
    this.lid.rotation.x = o.rattle * 0.03 * Math.sin(t * 37);
    // the flap lifts off the cap about its hinge (mv7-14: it turned the other way, down through the cap and spout)
    this.flap.rotation.z = o.flap * FLAP_OPEN;
  }
}
