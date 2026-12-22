import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { Theatre, STAGE, type MaskPose, type StageLook } from '../../../heroes/theatre.ts';
import { clamp01, easeInOutCubic, lerp, noise1, seg, smooth, spring } from '../../../kit/anim.ts';
import { HUD, callout, frameMarks } from '../../../hud.ts';
import { BRIDGE } from '../copy.ts';
import { Cutout } from '../../../kit/cutout.ts';
import { tagK } from './tags.ts';

/**
 * "An actor who plays every drunk in the bar / Still drives home sober, he
 * knows who they are".
 *
 * We push in from the dark auditorium (seat backs sliding past below the
 * lens) toward an actor in a tailcoat in one hard spotlight, haze and dust
 * turning in the beam. On "plays / every / drunk" porcelain masks snap from the
 * rack to his face, each with a click of light, and with each he is somebody
 * else from head to foot: the fool, the king, the drunk. On "Still" he takes the
 * mask off and is himself, sober; on "home" he holds up his car key. On "knows"
 * he tosses the mask back and the camera whips with it to the rack, and racks
 * focus across the faces as they are named, ending on the smiley one.
 *
 * The actor is one of June and Felix's company, filmed natively from this shot's
 * camera (show/numbers/actor.hpp, show `grown-actor`; docs/numbers.md, "Cutouts")
 * and drawn here in the film's engraved lines (ACTOR_INK).
 */

interface MaskDef {
  label: string;
  expr: THREE.Vector4;
}
/** the rack, left to right (names in copy.ts BRIDGE.theatre.masks); expr shapes each face */
const MASKS: MaskDef[] = [
  { label: BRIDGE.theatre.masks[0], expr: new THREE.Vector4(0.9, 1.3, 0.25, 2) },
  { label: BRIDGE.theatre.masks[1], expr: new THREE.Vector4(-0.35, 0.7, -0.3, 1) },
  { label: BRIDGE.theatre.masks[2], expr: new THREE.Vector4(0.55, 0.9, 0.5, 4) },
  { label: BRIDGE.theatre.masks[3], expr: new THREE.Vector4(-0.7, 0.55, -0.7, 0) },
  { label: BRIDGE.theatre.masks[4], expr: new THREE.Vector4(-0.9, 0.9, 0.6, 0) },
  { label: BRIDGE.theatre.masks[5], expr: new THREE.Vector4(0.6, 1, 0, 3) },
];

// ---------------------------------------------------------------- timing & tuning
/** FALLBACK onsets of "plays", "every", "drunk" (the three masks snap on); the rest are class-field fallbacks */
const FB_PLAYS = 166.52;
const FB_EVERY = 166.74;
const FB_DRUNK = 166.98;
/** the grade: haze and one hard spotlight (the click of light on each mask rides on it in update) */
const GRADE = {
  exposure: 1.0,
  bloom: 0.3,
  bloomRadius: 0.75,
  halation: 0.12,
  vignette: 0.55,
  aberration: 0.4,
  grain: 0.075,
  saturation: 0.6,
  contrast: 1.08,
  lift: [-0.004, -0.004, -0.002] as [number, number, number],
};

const HEAD_REST = new THREE.Vector3(0, 1.585, -0.005);
/**
 * A mask's flight to his face and away from it (s), how long before "knows" he tosses the last one and how long that flies,
 * and from where: his hand (m). It leaves `early` before the next one lands and by a lower road (LEAVES, m), so they never cross
 * on his face. A mask is the stage's while it is nearer the rack than him, and his own (in the actor's
 * pictures) after that: HALF of the way. show/numbers/actor.hpp has the same numbers (IN, EARLY, OUT, TOSS, FLIGHT, HALF).
 */
const MASK_FLIGHT = { in: 0.16, early: 0.13, out: 0.24, toss: 0.14, back: 0.32, half: 0.5, hand: new THREE.Vector3(0.62, 1.3, 0.36) };
/**
 * The actor drawn in the film's engraved lines (`ink` below): `lines` per metre of height, their weight in the shade and in the
 * light (`thin`, `bold`: 0..1 of the spacing), how much of his own shading stays under them (`tone`), how far a line bends
 * over what is lit (`bend`, in lines), his exposure (`gain`), the cold rim (`rim`). `?ink=0` shows him as he was filmed.
 */
const ACTOR_INK = { lines: 84, thin: 0.3, bold: 1.12, tone: 0.5, bend: 7, gain: 0.95, rim: 0.55 };
/** how far a mask swings out of the straight line between the rack and his face, coming and leaving (m) */
const COMES = new THREE.Vector3(0, 0.35, 0.3);
const LEAVES = new THREE.Vector3(0, -0.1, 0.22);
/** where the click of light sits on a mask that has just landed (m from the middle of his head) */
const GLINT_AT = new THREE.Vector3(0.06, 0.09, 0.22);
const INK_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('ink') !== '0';
const INK = /* glsl */ `
  uniform vec4 uInk, uInk2; uniform vec4 uRows; // uRows: the world's height at his plane, at the picture's foot and head
  float tone(vec2 uv){ vec4 q = texture2D(tPicture, vec2(uv.x, 1.0 - uv.y)); vec3 l = q.rgb*q.rgb*4.0; return dot(l, vec3(0.30, 0.55, 0.15))/max(q.a, 0.2); }
  vec3 ink(vec3 light, vec4 p, vec2 uv){
    vec3 bone = vec3(0.93, 0.89, 0.82), cher = vec3(0.24, 0.48, 1.0);
    float L = dot(light, vec3(0.30, 0.55, 0.15)) / max(p.a, 0.02);
    float cold = max(0.0, light.b - light.r*1.05) / max(p.a, 0.02);
    // the soft form under the detail bends the lines, as an engraver's follow a cheek or a sleeve
    float soft = 0.0, sum = 0.0;
    for (int i = 0; i < 16; i++) {
      float a = float(i) * 2.39996, r = 0.016 * sqrt((float(i) + 0.5) / 16.0);
      vec2 q = uv + vec2(cos(a) * uRows.z, sin(a)) * r;
      float k = texture2D(tPicture, vec2(q.x, 1.0 - q.y)).a; // nothing beyond his edge counts
      soft += tone(q) * k; sum += k;
    }
    soft /= max(sum, 0.05);
    float lit = clamp(1.0 - exp(-1.9*L), 0.0, 1.0);
    float f = mix(uRows.x, uRows.y, uv.y) * uInk.x + uInk2.x * (1.0 - exp(-1.6*soft));
    float w = mix(uInk.y, uInk.z, lit), x = abs(fract(f) - 0.5), aa = max(uRows.w, 1e-3);
    float Ln = 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
    vec3 body = vec3(0.004, 0.006, 0.012) + bone * L * uInk.w;
    vec3 col = mix(body, bone * (0.03 + 1.1*L), Ln) + cher * cold * uInk2.z;
    return col * p.a;
  }`;
/**
 * the house: a dim work light from the flies that keeps the velvet's engraved folds, the wings' lit edges, the back
 * curtain's wash and the boards' grain legible round the spot (the hero's `fill`). At 1 the set read as a bare black
 * stage (sweep 7); it comes up with the spot's strike on "actor".
 */
const HOUSE_FILL = 1.6;
/**
 * 9:16 rack framing after the whip on "knows": the six masks fill the width, so the lens holds the rack's middle
 * (`lookX` world units right of mask 4's hook) and the drift is a slow push along the lens (`push` world units), no pan.
 * The 16:9 drift pans toward the smiley; in 9:16 that pan carried THE FOOL off the left edge while its name was still up
 * (sweep 7). `fov` keeps every mask inside the frame and the smiley's callout on its own right side (`lead`: the
 * callouts' leader length in px; past the safe edge the callout flips left onto THE VILLAIN's).
 */
const RACK_916 = { fov: 41, push: 0.1, lookX: 0.03, lead: 12 };
/**
 * The rack's callouts (px): how far above a mask the top row's labels sit, 16:9 and 9:16 (past the crowns and horns: at 100
 * a label's note printed over its neighbour's crown), and below it for the bottom row. `smileyLead`, 16:9: the smiley's
 * leader. At 36 its label crossed the safe edge, flipped left and printed over THE VILLAIN's (their notes garbled).
 */
const RACK_LABELS = { up: 185, upP: 150, down: 100, smileyLead: 4 };
/**
 * The rack's tags at the film's tag size (tags.ts; sweep 10 round 4). At that size six two-line callouts no longer fit
 * side by side, so:
 * - `noteAll`: whether every mask repeats the "a role, not a self" note (16:9) or only the first of each row (9:16)
 * - the smiley's callout takes a row of its own under the bottom row, `smileyRow` label heights down, and opens to the
 *   left from a leader `smileyLead` px right of the mask's centre (it never fits to the right of the last mask, so the
 *   kit flips it; the leader then drops clear of THE VILLAIN's tag)
 * `?tags=0` = the old size and the old layout.
 */
const RACK_TAGS = { noteAll: { wide: true, portrait: false }, smileyRow: 2.7, smileyLead: 12 };

/** dust motes that only show inside the spotlight cone (and defocus like Dust) */
class ConeDust {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  constructor(lens: Record<string, THREE.IUniform>, n = 4000) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    const h = (i: number, k: number) => {
      const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (h(i, 1) - 0.5) * 2.6;
      pos[i * 3 + 1] = h(i, 2) * 6.2;
      pos[i * 3 + 2] = (h(i, 3) - 0.5) * 2.6 + 0.8;
      seed[i] = h(i, 4);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...lens,
        uTime: { value: 0 },
        uSpotPos: { value: new THREE.Vector3() },
        uSpotDir: { value: new THREE.Vector3(0, -1, 0) },
        uSpotCos: { value: 0.99 },
        uAmt: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uTime, uFocus, uCoC, uPxH, uSpotCos, uAmt;
        uniform vec3 uSpotPos, uSpotDir; uniform mat4 uBaseView, uBaseProj; varying float vA; varying float vSoft;
        void main(){
          vec3 p = position;
          // slow drift: rising in the warm air, curling
          p.y = mod(p.y + uTime*(0.04 + 0.08*seed), 6.2);
          p.x += sin(uTime*0.35 + seed*40.0)*0.12 + sin(uTime*0.9 + seed*13.0)*0.03;
          p.z += cos(uTime*0.3 + seed*31.0)*0.12;
          vec3 l = normalize(p - uSpotPos);
          float cone = smoothstep(uSpotCos, uSpotCos + 0.006, dot(l, uSpotDir));
          float dist = length(p - uSpotPos);
          vec4 mv = uBaseView * modelMatrix * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.2, -mv.z);
          float core = (0.6 + 1.6*seed) * uPxH * 0.005 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 90.0);
          // glints: motes catch the light as they tumble
          float tw = 0.4 + 0.6*pow(0.5 + 0.5*sin(uTime*(3.0 + 6.0*seed) + seed*90.0), 4.0);
          vA = cone * tw * uAmt * 16.0 / (dist*dist) * clamp((core*core)/(size*size), 0.03, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          if(z < 0.4) vA = 0.0;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = sqrt(dot(c,c))*2.0; if(r>1.0) discard;
          float fall = mix(1.0 - r*r, 0.85 + 0.15*smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.92, 1.0, r));
          gl_FragColor = vec4(vec3(1.0, 0.96, 0.9)*vA*fall, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }
}

/** a four-point star glint (camera-facing, additive) */
function glint() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uAmt: { value: 0 }, uRot: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uAmt, uRot; varying vec2 vUv;
      void main(){
        vec2 p = (vUv - 0.5) * 2.0;
        float c = cos(uRot), s = sin(uRot);
        p = mat2(c, -s, s, c) * p;
        float r = length(p);
        float star = exp(-abs(p.x)*60.0) * exp(-abs(p.y)*3.5) + exp(-abs(p.y)*60.0) * exp(-abs(p.x)*3.5);
        float core = exp(-r*r*40.0);
        float g = (star*0.9 + core*2.0 + exp(-r*6.0)*0.15) * (1.0 - smoothstep(0.8, 1.0, r));
        gl_FragColor = vec4(vec3(1.0, 0.97, 0.92) * g * uAmt, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  m.frustumCulled = false;
  m.renderOrder = 20;
  return m;
}

/** the auditorium: rows of seat backs in the foreground, dark, rimmed by the stage spill */
function seats() {
  const geo = new RoundedBoxGeometry(0.46, 0.5, 0.07, 3, 0.03);
  const rows = 7;
  const perRow = 20;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSpill: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN;
      void main(){
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uSpill; varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        vec3 toStage = normalize(vec3(0.0, 0.6, 0.0) - vW);
        float rim = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 2.0) * clamp(dot(n, toStage)*0.7 + 0.3, 0.0, 1.0);
        float top = smoothstep(0.6, 0.95, n.y);
        vec3 bone = vec3(0.93, 0.89, 0.82);
        vec3 col = vec3(0.003, 0.003, 0.004) + bone * (rim*0.16 + top*0.07) * uSpill;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const im = new THREE.InstancedMesh(geo, mat, rows * perRow);
  const m = new THREE.Matrix4();
  let k = 0;
  for (let r = 0; r < rows; r++) {
    const z = STAGE.apronZ + 2.3 + r * 0.95;
    const top = 0.55 + r * 0.1;
    for (let i = 0; i < perRow; i++) {
      // a centre aisle for the camera: seats only for |x| > 0.7
      const side = i < perRow / 2 ? -1 : 1;
      const j = i < perRow / 2 ? i : i - perRow / 2;
      const x = side * (0.75 + 0.28 + j * 0.56 + (r % 2) * 0.14);
      m.makeRotationX(-0.12);
      m.setPosition(x, top - 0.25, z);
      im.setMatrixAt(k++, m);
    }
  }
  im.frustumCulled = false;
  return im;
}

/** `?stage=0` on the studio URL (or `--q '&stage=0'` on a render) shows the stage as it was (the hero's earlier shader, exactly) */
const STAGE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('stage') !== '0';
/**
 * The stage in the film's own material (sweep 10 round 4; the hero's `StageLook`). The actor was a plain grey lay figure
 * (his level lines too fine to see), the drapes flat streaks. Now:
 * - the figure wears the child's and the creature's skin: `figLines` level lines per unit of height, `figThin` / `figBold`
 *   their weight in the shade and in the spot, `figRim` the cold rim on the head and shoulders
 * - the velvet is lit cloth: `velvetBody` the soft light on each fold's lit flank, `velvetSheen` the pile's sheen where a
 *   fold turns from the lens, `velvetWash` the wash behind the actor (x the old)
 * - `hazeGain` the beam's haze (x the old), `boards` the varnish highlight and the pool's bounce, `glaze` the masks' glaze
 */
const STAGE_LOOK: StageLook = { figLines: 46, figThin: 0.1, figBold: 0.5, figRim: 0.8, velvetSheen: 0.1, velvetBody: 0.06, velvetWash: 1.4, hazeGain: 1.1, boards: 0.12, glaze: 0.22 };

export class TheatreShot {
  readonly group = new THREE.Group();
  th = new Theatre(STAGE_ON ? STAGE_LOOK : null);
  dust!: ConeDust;
  glints: THREE.Mesh[] = [];
  rows!: THREE.InstancedMesh;
  who = new Cutout('grown-actor', 30, INK_ON ? INK : '', INK_ON ? { uInk: { value: new THREE.Vector4() }, uInk2: { value: new THREE.Vector4() }, uRows: { value: new THREE.Vector4(0, 1, 1, 0.1) } } : {});
  rackA = new THREE.Vector3(2.55, 2.05, -0.5);
  rackB = new THREE.Vector3(4.05, 2.05, -0.5);
  spotPos = new THREE.Vector3(0.3, 6.6, 2.3);
  spotTarget = new THREE.Vector3(0, 0.3, 0);
  /** fallbacks (shot start, line/word onsets, cut); all set from the clock by bridge.ts / setup */
  t0 = 165.95;
  tActor = 166.14;
  wear: { i: number; on: number; off: number }[] = [];
  tStill = 167.72;
  tKnows = 168.78;
  tWho = [169.02, 169.14, 169.38];
  tEnd = 169.7;

  setup(ctx: SectionCtx) {
    this.group.add(this.th.mesh);
    this.dust = new ConeDust(ctx.cin.lensUniforms);
    this.group.add(this.dust.points);
    this.rows = seats();
    this.group.add(this.rows);
    this.group.add(this.who.mesh);
    for (let i = 0; i < 3; i++) {
      const g = glint();
      this.glints.push(g);
      this.group.add(g);
    }
    const lines = ctx.clock.linesIn('bridge');
    const L7 = lines[6];
    const L8 = lines[7];
    const w = (l: typeof L7, k: number, d: number) => l?.words[k]?.t0 ?? d;
    this.tActor = w(L7, 1, this.tActor);
    const tPlays = w(L7, 3, FB_PLAYS);
    const tEvery = w(L7, 4, FB_EVERY);
    const tDrunk = w(L7, 5, FB_DRUNK);
    this.tStill = L8?.t0 ?? this.tStill;
    this.tKnows = w(L8, 5, this.tKnows);
    this.tWho = [w(L8, 6, this.tWho[0]), w(L8, 7, this.tWho[1]), w(L8, 8, this.tWho[2])];
    this.wear = [
      { i: 0, on: tPlays, off: tEvery },
      { i: 1, on: tEvery, off: tDrunk },
      { i: 2, on: tDrunk, off: this.tStill },
    ];
  }

  hook(i: number) {
    return this.rackA.clone().lerp(this.rackB, (i + 0.5) / MASKS.length);
  }

  /** a mask landing: head recoil (alpha-function impulse) */
  recoil(t: number) {
    let r = 0;
    for (const s of this.wear) {
      const x = t - s.on;
      if (x > 0) r += (x / 0.07) * Math.exp(1 - x / 0.07);
    }
    return r;
  }

  drunk(t: number) {
    const d = this.wear[2];
    return smooth(seg(t, d.on - 0.05, d.on + 0.25)) * (1 - spring(t, this.tStill + 0.18, 1.5, 0.45));
  }

  /** how the shadow leans (the figure of the hero casts it, the actor is a picture) */
  bodyQuat(t: number) {
    const k = this.drunk(t);
    return new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, k * 0.09 * Math.sin((t - this.wear[2].on) * 6.4 + 1)));
  }

  /** when he tosses the last mask back to the rack */
  get tToss() {
    return this.tKnows - MASK_FLIGHT.toss;
  }

  maskPose(i: number, t: number): MaskPose {
    const M = MASK_FLIGHT;
    const def = MASKS[i];
    const hook = this.hook(i);
    // home on its hook, it swings for a moment
    const home = i === 2 ? this.tToss + M.back : i < 2 ? this.wear[i].off - M.early + M.out : -1e3;
    const settle = t > home ? 0.34 * Math.exp(-(t - home) * 3.2) * Math.sin((t - home) * 11) : 0;
    const sw = 0.08 * Math.sin(t * (1.3 + i * 0.17) + i * 2.0) + 0.04 * Math.sin(t * 2.3 + i) + settle;
    const hang = new THREE.Vector3(Math.sin(sw) * 0.36, -Math.cos(sw) * 0.36, 0).add(hook);
    const hangQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, -0.25 + 0.1 * Math.sin(t * 0.7 + i), sw));
    let from = HEAD_REST.clone().add(new THREE.Vector3(0, 0.012, 0.112));
    let w = 0;
    let arc = 0;
    let road = COMES;
    if (i === 2 && t > this.wear[2].on) {
      const u = seg(t, this.tToss, this.tToss + M.back);
      from = M.hand;
      w = 1 - easeInOutCubic(u);
      arc = Math.sin(Math.PI * u);
    } else if (i < 3) {
      const s = this.wear[i];
      const fOn = seg(t, s.on - M.in, s.on);
      const fOff = i < 2 ? seg(t, s.off - M.early, s.off - M.early + M.out) : 0;
      if (fOff > 0) road = LEAVES;
      w = easeInOutCubic(fOn) * (1 - easeInOutCubic(fOff));
      arc = Math.sin(Math.PI * (fOff > 0 ? fOff : fOn));
    }
    const pos = hang.clone().lerp(from, w);
    pos.addScaledVector(road, arc);
    const quat = hangQ.clone().slerp(new THREE.Quaternion(), w);
    if (arc > 0) quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), arc * 0.9));
    // nearer him than the rack it is in the actor's pictures
    return { pos, quat, expr: def.expr, scale: w >= M.half ? 0 : 1, glow: 0 };
  }

  /** seconds the actor is in the picture: until the whip has left him */
  staged(t: number) {
    return t < this.tKnows + 0.22;
  }

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const portrait = cin.portrait;
    const head = HEAD_REST;
    const strike = seg(t, this.tActor - 0.04, this.tActor + 0.05);
    const flick = t < this.tActor + 0.25 ? 0.75 + 0.25 * Math.sin(t * 90) : 1;
    const spot = strike * flick * 1.25 + 0.05 * (1 - strike);
    const racked = easeInOutCubic(seg(t, this.tKnows - 0.06, this.tKnows + 0.2));
    const masks = MASKS.map((_, i) => this.maskPose(i, t));
    const spotCos = Math.cos(0.13);
    this.th.update({
      head,
      headQuat: new THREE.Quaternion(),
      bodyQuat: this.bodyQuat(t),
      masks,
      rackA: this.rackA,
      rackB: this.rackB,
      spotPos: this.spotPos,
      spotTarget: this.spotTarget,
      spotCos,
      spot,
      s2Pos: new THREE.Vector3(3.4, 5.0, 3.2),
      s2Target: new THREE.Vector3(3.3, 1.5, -0.9),
      s2Cos: Math.cos(0.3),
      s2: 0.16 + 0.6 * racked,
      haze: 1.25,
      fill: lerp(1, HOUSE_FILL, strike),
      t,
      standIn: 1,
    });
    const du = this.dust.mat.uniforms;
    du.uTime.value = t;
    du.uSpotPos.value.copy(this.spotPos);
    du.uSpotDir.value.copy(this.spotTarget).sub(this.spotPos).normalize();
    du.uSpotCos.value = spotCos;
    du.uAmt.value = spot;
    (this.rows.material as THREE.ShaderMaterial).uniforms.uSpill.value = 0.4 + spot;
    // ---- camera: a slow push from the auditorium, then a whip to the rack on "knows"
    const push = smooth(seg(t, this.t0, this.tKnows));
    const p0 = new THREE.Vector3(0.0, 1.18, portrait ? 10.6 : 9.8);
    const p1 = new THREE.Vector3(portrait ? 0.1 : 0.35, 1.45, portrait ? 6.8 : 6.0);
    const posA = p0.clone().lerp(p1, push);
    posA.x += 0.15 * Math.sin(push * Math.PI);
    const lookA = new THREE.Vector3(0.0, lerp(1.05, 1.3, push), 0).lerp(head, 0.15 * push);
    const rackMid = this.hook(3).clone().add(new THREE.Vector3(0, -0.3, 0));
    const smiley = this.hook(5).clone().add(new THREE.Vector3(0, -0.36, 0));
    const drift = smooth(seg(t, this.tWho[0], this.tEnd + 0.1));
    const lookB = portrait ? rackMid.clone().add(new THREE.Vector3(RACK_916.lookX, 0, 0)) : rackMid.clone().lerp(smiley, 0.45 * drift);
    if (!portrait) lookB.x -= 0.62; // the rack sits right of centre: the lyric lives in the dark on the left
    const posB = portrait
      ? new THREE.Vector3(2.6, 1.62, 4.6).addScaledVector(lookB.clone().sub(new THREE.Vector3(2.6, 1.62, 4.6)).normalize(), RACK_916.push * drift)
      : new THREE.Vector3(2.3, 1.62, 3.3).add(new THREE.Vector3(0.35 * drift, 0, -0.35 * drift));
    const pos = posA.clone().lerp(posB, racked);
    const look = lookA.clone().lerp(lookB, racked);
    // tiny camera kick on each landing
    pos.y += 0.004 * this.recoil(t);
    pos.add(new THREE.Vector3(noise1(t * 0.7, 1), noise1(t * 0.6, 2), 0).multiplyScalar(0.008));
    const fovA = lerp(portrait ? 36 : 21, portrait ? 32 : 20.5, push);
    const fovB = portrait ? RACK_916.fov : 23;
    // focus: the actor during the push; after the whip it racks across the faces as they are named
    let focus = pos.distanceTo(head);
    if (racked > 0) {
      const k = smooth(seg(t, this.tWho[0] - 0.05, this.tWho[2] + 0.25));
      const fp = this.hook(1).lerp(this.hook(5), k).add(new THREE.Vector3(0, -0.36, 0));
      focus = lerp(focus, pos.distanceTo(fp), racked);
    }
    cin.shot(pos, look, { fov: lerp(fovA, fovB, racked), focus, aperture: lerp(0.035, 0.06, racked) });
    // ---- the actor
    this.who.place(cin, { on: this.staged(t), gain: ACTOR_INK.gain });
    if (INK_ON) {
      const u = this.who.inks;
      const I = ACTOR_INK;
      (u.uInk.value as THREE.Vector4).set(I.lines, I.thin, I.bold, I.tone);
      (u.uInk2.value as THREE.Vector4).set(I.bend, 0, I.rim, 0);
      // the world's height where the lens's foot and head rays cross his plane, so the lines lie level on him as the lens moves
      const row = (y: number) => {
        const d = new THREE.Vector3(0, y, 0.5).unproject(cin.camera).sub(cin.camera.position);
        return cin.camera.position.y - (d.y * cin.camera.position.z) / d.z;
      };
      const [lo, hi] = [row(-1), row(1)];
      (u.uRows.value as THREE.Vector4).set(lo, hi, cin.H / cin.W, ((hi - lo) * I.lines * 1.1) / cin.pxH);
    }
    // ---- glints on the landings
    this.wear.forEach((s, k) => {
      const g = this.glints[k];
      const a = t >= s.on ? Math.exp(-(t - s.on) / 0.09) : 0;
      g.visible = a > 0.01;
      if (!g.visible) return;
      const mp = head.clone().add(GLINT_AT);
      g.position.copy(mp);
      g.quaternion.copy(cin.camera.quaternion);
      g.scale.setScalar(0.25 + 0.35 * (1 - a));
      const m = g.material as THREE.ShaderMaterial;
      m.uniforms.uAmt.value = a * 3.5;
      m.uniforms.uRot.value = 0.3 + (t - s.on) * 1.5;
    });
    const G = cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = GRADE.bloom;
    G.bloomRadius = GRADE.bloomRadius;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.aberration = GRADE.aberration + 1.2 * Math.exp(-Math.max(0, t - this.tKnows) / 0.12) * (t > this.tKnows ? 1 : 0);
    G.grain = GRADE.grain;
    G.saturation = GRADE.saturation;
    G.contrast = GRADE.contrast;
    G.lift = [...GRADE.lift];
    G.flash = 0.05 * this.wear.reduce((s, w) => s + (t >= w.on ? Math.exp(-(t - w.on) / 0.05) : 0), 0);
    cin.scene.background = new THREE.Color(0x000000);
  }

  hud(ctx: SectionCtx, t: number) {
    const { cin } = ctx;
    const c = cin.hud;
    const a = clamp01((t - this.tActor) / 0.3);
    frameMarks(c, cin.W, cin.H, 0.5 * a);
    c.save();
    const racked = t > this.tKnows + 0.12;
    // he knows who they are: every face named as the focus passes it
    if (racked) {
      MASKS.forEach((m, i) => {
        const p = this.maskPose(i, t).pos;
        const sp = cin.project(p);
        if (!sp.visible) return;
        const k = clamp01((t - this.tWho[Math.min(2, Math.floor(i / 2))] + 0.08) / 0.12);
        const up = i % 2 === 0;
        const tk = tagK(cin.portrait);
        const big = tk > 1;
        const lead = big && i === 5 ? RACK_TAGS.smileyLead : cin.portrait ? RACK_916.lead : i === 5 ? RACK_LABELS.smileyLead : 36;
        const ly = sp.y + (up ? -(cin.portrait ? RACK_LABELS.upP : RACK_LABELS.up) : RACK_LABELS.down) + (big && i === 5 ? RACK_TAGS.smileyRow * 19 * tk : 0);
        const noted = !big || i < 2 || (cin.portrait ? RACK_TAGS.noteAll.portrait : RACK_TAGS.noteAll.wide);
        callout(c, sp.x, sp.y, 26, sp.x + lead, ly, m.label, i === 5 ? BRIDGE.theatre.friendlyNote : noted ? BRIDGE.theatre.maskNote : '', k, i === 5 ? HUD.blue : HUD.bone, tk);
      });
    }
    c.restore();
  }
}
