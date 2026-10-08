import * as THREE from 'three';
import { lin3 } from './glsl.ts';
import type { Part, VecStage } from './stage.ts';
import { mouthFrom, type MouthParams, type Viseme } from './visemes.ts';

/**
 * PERSON: a 2.5D vector character rig (KINETIC VECTOR look).
 *
 * A person is five camera-facing SDF quads in one group (far arm, torso,
 * head, near arm, and a thumb for gripping things in front of the hand). The
 * group turns to face the camera every frame; the 3/4 view is drawn, not
 * modelled: `yaw` slides the features round a virtual sphere (the far eye
 * foreshortens, the ear and hair mass swing to the back), the way a motion
 * designer rigs a flat head. Everything is analytic: any mouth, any blink,
 * any brow is one set of uniforms, so a scene engine drives a person with
 * plain numbers, sixty times a second if it likes.
 *
 * ── The API: Person.pose(state, camera) ───────────────────────────────────
 * PersonState (canonical units: radians, metres in the person's own space,
 * x toward the way they face, y up from the seat):
 *   yaw        head turn: 0 front view … 1.2 near profile, toward their facing side
 *   pitch      nod: + looks down (features slide down the head), − up
 *   roll       head tilt (rad), + toward their facing side
 *   bodyYaw    torso 3/4 amount (default 0.75·yaw)
 *   lean       torso lean from the hips (rad), + forward
 *   breath     0..1 inhale (chest rises, shoulders lift)
 *   shrug      0..1
 *   face.mouth viseme weights { A: 1 } or { E: .6, smile: .4 } (see visemes.ts:
 *              rest A E I O U MBP FV L smile grin laugh frown)
 *   face.smile extra corner lift −1..1 (added to the blended mouth)
 *   face.blink 0..1 (1 = shut); face.lid resting upper-lid droop 0..1 (tired)
 *   face.squint lower lids up 0..1 (laughing, smiling eyes)
 *   face.brow  { raise, worry, knit, asym } each about −1..1
 *   face.look  [x, y] eye direction −1..1 (x toward their facing side)
 *   near/far   ArmState for the arm nearer the camera and the far one:
 *              hand: [x, y] wrist target (person space), bend: ±1 elbow side,
 *              handAngle (rad, the hand's axis), grip { open, point, thumb } 0..1,
 *              thumbSide ±1, sleeve (sleeve end, fraction of the forearm)
 * Helpers: person.wrist(which), person.hand(which, along) give world-space
 * grip frames so props can hang from a hand; person.headCenter() for eye-lines.
 * Orders (painter's layers) are set at construction so a set can slot a
 * table top between the torso and the hands.
 */

export interface Design {
  id: 'june' | 'felix';
  skin: string;
  skinShade: string;
  hair: string;
  hairHi: string;
  brow: string;
  iris: string;
  lash: string;
  lip: string;
  blush: string;
  /** under layer (tee) */
  top: string;
  /** outer layer (cardigan / overshirt) */
  outer: string;
  /** bands, collar, pocket (outer, darker) */
  outerDark: string;
  trousers: string;
  /** accent: scrunchie / buttons */
  accent: string;
}

export const JUNE: Design = {
  id: 'june',
  skin: '#E8A986',
  skinShade: '#B86B57',
  hair: '#2A1B26',
  hairHi: '#5A3A4C',
  brow: '#2A1B26',
  iris: '#4A2F2A',
  lash: '#1E1219',
  lip: '#B9545E',
  blush: '#F07F86',
  top: '#B86F68',
  outer: '#A9B89C',
  outerDark: '#8D9C80',
  trousers: '#273150',
  accent: '#3FA7A0',
};

export const FELIX: Design = {
  id: 'felix',
  skin: '#E2A07A',
  skinShade: '#AE6450',
  hair: '#3A2420',
  hairHi: '#6B4434',
  brow: '#33201C',
  iris: '#4A2F2A',
  lash: '#2A1814',
  lip: '#A85A55',
  blush: '#EE8A80',
  top: '#F2E9D8',
  outer: '#C2603F',
  outerDark: '#9E4B32',
  trousers: '#3B4234',
  accent: '#F2E9D8',
};

export interface Grip {
  open: number;
  point: number;
  thumb: number;
}
export interface ArmState {
  hand: [number, number];
  bend: 1 | -1;
  handAngle: number;
  grip: Grip;
  thumbSide?: 1 | -1;
  sleeve?: number;
}
export interface FaceState {
  mouth: Partial<Record<Viseme, number>>;
  smile: number;
  blink: number;
  lid: number;
  squint: number;
  brow: { raise: number; worry: number; knit: number; asym: number };
  look: [number, number];
}
export interface PersonState {
  yaw: number;
  pitch: number;
  roll: number;
  bodyYaw?: number;
  lean: number;
  breath: number;
  shrug: number;
  face: FaceState;
  near: ArmState;
  far: ArmState;
  /** strand / hair follow-through offset (m), from motion */
  sway?: [number, number];
}

export const restFace = (): FaceState => ({
  mouth: {},
  smile: 0,
  blink: 0,
  lid: 0,
  squint: 0,
  brow: { raise: 0, worry: 0, knit: 0, asym: 0 },
  look: [0.6, 0],
});

// ---------------------------------------------------------------- shaders

const HC = 0.155; // head centre above the neck pivot (head units)
const HEAD_SCALE = 1.27;

function headGLSL(d: Design) {
  const J = d.id === 'june';
  return /* glsl */ `
uniform float uYaw, uPitch, uJaw;
uniform vec2 uLook, uSway;
uniform vec4 uLids, uBrow, uM1, uM2;
#define HC ${HC.toFixed(3)}
#define FR 0.124
#define SKIN ${lin3(d.skin)}
#define SKIN_SH ${lin3(d.skinShade)}
#define HAIR ${lin3(d.hair)}
#define HAIR_HI ${lin3(d.hairHi)}
#define BROW ${lin3(d.brow)}
#define IRIS ${lin3(d.iris)}
#define LASH ${lin3(d.lash)}
#define LIP ${lin3(d.lip)}
#define BLUSH ${lin3(d.blush)}
#define ACCENT ${lin3(d.accent)}
#define EYE_W ${lin3('#FBF4EC')}
#define MOUTH_IN ${lin3('#4A1A2A')}
#define TEETH ${lin3('#FFF9F2')}
#define TONGUE ${lin3('#E0626E')}
#define EYE_RX ${J ? '0.0190' : '0.0180'}
#define EYE_RY ${J ? '0.0212' : '0.0198'}
#define IRIS_R ${J ? '0.0124' : '0.0118'}
#define JAW_W ${J ? '0.088' : '0.097'}
#define JAW_H ${J ? '0.080' : '0.089'}
#define EYE_E ${J ? '-0.050' : '-0.034'}
#define EYE_A ${J ? '0.42' : '0.43'}
#define NOSE_E ${J ? '-0.40' : '-0.40'}
#define MOUTH_E ${J ? '-0.685' : '-0.70'}
#define MOUTH_K 1.25

vec2 feat(float a, float e){ float ee = e - uPitch; return vec2(FR * sin(a + uYaw) * cos(ee), FR * sin(ee)); }
float foreA(float a){ return mix(1.0, max(cos(a + uYaw), 0.0), 0.68); }

float sdSkin(vec2 h){
  float s = sin(uYaw);
  float cr = sdCircle(h - vec2(-0.006 * s, 0.014), 0.127);
  vec2 jc = vec2(0.034 * s, -0.060 - uJaw * 0.22);
  float jaw = sdEllipse(h - jc, vec2(JAW_W - 0.012 * abs(s), JAW_H + uJaw * 0.3));
  float d = smin(cr, jaw, 0.05);
${J ? '' : `  // a squarer chin and jaw corner
  d = smin(d, sdBox(h - vec2(0.040 * s, -0.118 - uJaw * 0.3), vec2(0.050 - 0.012 * abs(s), 0.026), 0.024), 0.03);`}
  // the cheek on the facing side rounds out in 3/4
  d = smin(d, sdCircle(h - vec2(0.060 * s, -0.045), ${J ? '0.066' : '0.070'}), 0.03);
  return d;
}
/* the head as a soft ellipsoid: a designed terminator follows the light */
vec3 nrm(vec2 p){
  vec2 h = p - vec2(0.0, HC);
  vec2 q = vec2((h.x - 0.010 * sin(uYaw)) / 0.140, (h.y + 0.010) / 0.168);
  float z = sqrt(max(1.0 - dot(q, q), 0.0));
  return normalize(vec3(q, z + 0.06));
}
float sdFaceWin(vec2 h){
  float s = sin(uYaw);
  vec2 fc = vec2(${J ? '0.060' : '0.070'} * s, ${J ? '-0.044' : '-0.036'} - uPitch * 0.06);
  vec2 fq = ${J ? 'h - fc' : 'rot2(-0.22 * s) * (h - fc)'};
  return sdEllipse(fq, vec2(${J ? '0.106' : '0.100'} - 0.010 * abs(s), ${J ? '0.122' : '0.128'}));
}
${
  J
    ? `
vec2 bunC(){ float s = sin(uYaw); return vec2(-0.040 * s - 0.006, 0.150 + uPitch * 0.025); }
float sdBun(vec2 h){
  vec2 bc = bunC();
  float b = sdCircle(h - bc, 0.054);
  b = smin(b, sdCircle(h - bc - vec2(0.032, 0.018), 0.030), 0.02);
  b = smin(b, sdCircle(h - bc - vec2(-0.033, 0.010), 0.027), 0.02);
  b = smin(b, sdCircle(h - bc - vec2(0.004, 0.036), 0.028), 0.02);
  // a loose loop escaping the knot
  b = min(b, abs(sdCircle(h - bc - vec2(0.045, 0.040), 0.016)) - 0.0028);
  return b;
}
float sdHairCap(vec2 h){
  float s = sin(uYaw);
  float cap = sdCircle(h - vec2(-0.008 * s, 0.017), 0.1335);
  float nape = sdEllipse(h - vec2(-0.074 * s, -0.04), vec2(0.072, 0.088));
  cap = smin(cap, nape, 0.03);
  return smax(cap, -sdFaceWin(h), 0.012);
}
float sdStrands(vec2 h){
  // loose locks that slipped out of the knot: one framing the face, one behind the ear
  vec2 A = feat(0.66, 0.60);
  vec2 C = feat(0.90, -0.30) + vec2(0.006, 0.0) + uSway;
  vec2 B = mix(A, C, 0.5) + vec2(0.022, 0.008);
  float d = sdStroke(h, A, B, C, 0.0068, 0.0015);
  vec2 A3 = feat(0.50, 0.68);
  vec2 C3 = feat(0.72, 0.16) + uSway * 0.6;
  d = min(d, sdStroke(h, A3, mix(A3, C3, 0.5) + vec2(0.012, 0.006), C3, 0.0042, 0.0012));
  vec2 A2 = feat(-1.36, 0.06);
  vec2 C2 = feat(-1.22, -0.66) + uSway * 0.7;
  vec2 B2 = mix(A2, C2, 0.5) + vec2(-0.012, 0.004);
  d = min(d, sdStroke(h, A2, B2, C2, 0.0050, 0.0013));
  return d;
}
float sdHairAll(vec2 h){ return min(min(sdHairCap(h), sdBun(h)), sdStrands(h)); }
`
    : `
float sdHairCap(vec2 h){
  float s = sin(uYaw);
  // the skull cap, a touch fuller than the cranium, short at the back and sides
  float cap = sdCircle(h - vec2(-0.012 * s, 0.022), 0.1345);
  float back = sdEllipse(h - vec2(-0.080 * s, -0.022), vec2(0.066, 0.080));
  cap = smin(cap, back, 0.03);
  cap = smax(cap, -sdFaceWin(h), 0.008);
  // the top: a little volume
  cap = smin(cap, sdEllipse(h - vec2(0.012 * s, 0.120 - uPitch * 0.02), vec2(0.110, 0.046)), 0.03);
  // a soft swept quiff: locks rising from the hairline, sweeping up and toward the facing side
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 r0 = vec2(0.030 * s - 0.070 + fi * 0.036, 0.120 + 0.010 * fi - uPitch * 0.03);
    vec2 r1 = r0 + vec2(0.046 + 0.004 * fi, 0.030 - 0.014 * fi);
    cap = min(cap, sdStroke(h, r0, mix(r0, r1, 0.5) + vec2(-0.006, 0.014), r1, 0.024 - 0.002 * fi, 0.0024));
  }
  // the front flick
  vec2 q0 = vec2(0.030 * s + 0.020, 0.128 - uPitch * 0.03);
  cap = min(cap, sdStroke(h, q0, q0 + vec2(0.030, 0.036), q0 + vec2(0.064, 0.030), 0.026, 0.003));
  // sideburn
  vec2 sb = feat(-1.18, -0.03);
  cap = smin(cap, sdBox(h - sb - vec2(0.004, 0.010), vec2(0.008, 0.024), 0.006), 0.01);
  return cap;
}
float sdHairAll(vec2 h){ return sdHairCap(h); }
`
}

float sil(vec2 p){
  vec2 h = p - vec2(0.0, HC);
  return min(sdSkin(h), sdHairAll(h));
}

void eyeP(inout Paint P, vec2 h, float a, float side){
  vec2 c = feat(a, EYE_E);
  float fore = foreA(a);
  vec2 q = h - c;
  q = rot2(-side * ${J ? '0.08' : '0.03'}) * q;
  q.x /= fore;
  float k = min(fore, 1.0);
  vec2 rr = vec2(EYE_RX, EYE_RY);
  float dE = sdEllipse(q, rr) * k;
  float x = clamp(q.x / rr.x, -1.0, 1.0);
  float arc = sqrt(max(1.0 - x * x, 0.0));
  float cl = uLids.x;
  // the upper lid: an arc that flattens as it comes down (a heavy, tired lid at rest)
  float yl = rr.y * (1.0 - 2.0 * cl) * mix(arc, 1.0 - 0.35 * x * x, cl * 0.8) - cl * 0.0015;
  float ylow = -rr.y + uLids.y * rr.y * 1.85 * arc;
  float happy = smoothstep(0.78, 0.97, uLids.y);
  float vis = fill(dE) * fillF(q.y - yl) * fillF(ylow - q.y) * (1.0 - happy);
  alb(P, EYE_W, vis);
  vec2 io = vec2(uLook.x * 0.0078 + 0.0028 * sin(uYaw), uLook.y * 0.0062 - 0.0028);
  float dI = (length(q - io) - IRIS_R) * k;
  alb(P, IRIS, fill(dI) * vis);
  alb(P, IRIS * 0.3, fill((length(q - io) - IRIS_R * 0.50) * k) * vis);
  // the lid's shadow on the eyeball
  mul(P, vec3(0.72, 0.72, 0.82), fillF(q.y - yl + 0.0035) * 0.0 + (1.0 - fillF(q.y - (yl - 0.0032))) * vis * 0.55);
${J ? `  emi(P, ${lin3('#CFE0FF')}, fill(sdBox(q - io - vec2(0.0046, 0.0036), vec2(0.0036, 0.0026), 0.0012) * k) * vis);` : `  emi(P, vec3(0.97, 0.94, 0.88), fill((length((q - io - vec2(0.0048, 0.0050)) * vec2(1.0, 0.9)) - 0.0034) * k) * vis);`}
  emi(P, vec3(0.8), fill((length(q - io - vec2(-0.0044, -0.0046)) - 0.0015) * k) * vis);
  // lash line along the upper lid
  float lw = ${J ? '0.0023' : '0.0016'} * (0.55 + 0.45 * arc) * (1.0 + happy * 0.9);
  float dl = max(abs(q.y - yl) - lw, abs(q.x) - rr.x * 1.03);
  alb(P, LASH, fillF(dl * k));
  // the lid crease above
  float dc = max(abs(q.y - (rr.y * (1.0 - 1.4 * cl) * arc + 0.0045 + cl * 0.002)) - 0.0007, abs(x) - 0.8);
  mul(P, SKIN_SH / SKIN, fillF(dc * k) * 0.45 * (1.0 - happy));
${
  J
    ? `  // a flick at the outer corner
  vec2 o = vec2(side * rr.x * 0.96, rr.y * (1.0 - 2.0 * cl) * 0.18);
  float df = sdStroke(q, o, o + vec2(side * 0.004, 0.0012), o + vec2(side * 0.0075, 0.0038 - cl * 0.006), 0.0020, 0.0006);
  alb(P, LASH, fill(df * k));
  // tired: a soft crease under the eye
  float du = max(abs(q.y - (-rr.y - 0.0055 + 0.0035 * x * x)) - 0.0009, abs(x) - 0.7);
  mul(P, SKIN_SH / SKIN, fillF(du * k) * 0.35 * uLids.z);`
    : ''
}
}

void browP(inout Paint P, vec2 h, float a, float side){
  vec2 c = feat(a, EYE_E);
  float fore = foreA(a);
  float inner = -side;
  vec2 base = c + vec2(0.0, 0.037 + uBrow.x * 0.012 + uBrow.w * side * 0.006);
  vec2 A = base + vec2(inner * 0.017 * fore + side * uBrow.z * 0.003, uBrow.y * 0.010 - uBrow.z * 0.007);
  vec2 C = base + vec2(-inner * 0.021 * fore, -uBrow.y * 0.004 + uBrow.z * 0.002 - 0.003);
  vec2 B = (A + C) * 0.5 + vec2(0.0, ${J ? '0.0065' : '0.003'} + 0.002 * uBrow.x - uBrow.y * 0.003);
  float d = sdStroke(h, A, B, C, ${J ? '0.0042, 0.0020' : '0.0060, 0.0036'});
  alb(P, BROW, fill(d));
}

void mouthP(inout Paint P, vec2 h){
  float s = sin(uYaw);
  vec2 c = feat(0.0, MOUTH_E) + vec2(0.006 * s, -uJaw * 0.35);
  vec2 q = h - c;
  q.x /= (q.x > 0.0 ? foreA(0.22) : foreA(-0.22)) * MOUTH_K;
  float w = uM1.x, op = uM1.y, rnd = uM1.z, sm = uM1.w;
  float u = q.x / w;
  float uc = clamp(u, -1.0, 1.0);
  float base = max(1.0 - uc * uc, 0.0);
  float shp = mix(base, sqrt(base), rnd);
  float corner = sm * 0.32 * w * uc * uc - sm * 0.09 * w;
  float top = corner + op * 0.28 * shp;
  float bot = corner - op * 0.72 * shp - max(sm, 0.0) * op * 0.22 * shp;
  float mid = 0.5 * (top + bot);
  float hf = 0.5 * (top - bot);
  float lw = 0.0018 * (1.0 + uM2.w * 0.7) * (1.0 - 0.6 * pow(abs(uc), 6.0));
  float f = max(abs(q.y - mid) - max(hf, lw), (abs(u) - 1.0) * w * 0.6);
  float m = fillF(f);
  // a soft shadow under the lower lip gives the mouth volume
  float dsh = max(abs(q.y - (bot - 0.0065 - op * 0.05)) - 0.0013, abs(u) - 0.42);
  mul(P, SKIN_SH / SKIN, fillF(dsh) * 0.35);
  alb(P, MOUTH_IN, m);
  float opn = smoothstep(0.0014, 0.0045, hf);
  float tT = uM2.x * min(0.0072, hf * 1.1);
  alb(P, TEETH, fillF((top - tT) - q.y) * m * opn);
  float tB = uM2.y * min(0.005, hf * 0.7);
  alb(P, TEETH * 0.92, fillF(q.y - (bot + tB)) * m * opn);
  float dT = sdEllipse(q - vec2(0.0, bot + 0.0015), vec2(w * 0.56, max(0.0035, op * 0.34)));
  alb(P, TONGUE, fill(dT) * m * opn * uM2.z);
}

void paint(vec2 p, inout Paint P){
  vec2 h = p - vec2(0.0, HC);
  float s = sin(uYaw);
${
  J
    ? `  float dBun = sdBun(h);
  alb(P, HAIR, fill(dBun));
  // bun texture: a few wound strands
  vec2 bc0 = bunC();
  float dw1 = sdStroke(h, bc0 + vec2(-0.04, 0.0), bc0 + vec2(-0.01, 0.05), bc0 + vec2(0.035, 0.02), 0.0022, 0.0008);
  float dw2 = sdStroke(h, bc0 + vec2(-0.03, -0.025), bc0 + vec2(0.01, 0.02), bc0 + vec2(0.045, -0.01), 0.0022, 0.0008);
  float dw3 = sdStroke(h, bc0 + vec2(0.0, 0.045), bc0 + vec2(0.03, 0.05), bc0 + vec2(0.05, 0.025), 0.0018, 0.0006);
  alb(P, HAIR_HI, fill(min(min(dw1, dw2), dw3)) * 0.6 * fill(dBun + 0.003));
  // scrunchie at the base of the bun (the hair cap covers its lower half)
  vec2 sq = h - bc0 - vec2(0.004, -0.036);
  float ds = sdBox(rot2(-0.12) * sq, vec2(0.034, 0.011), 0.010);
  alb(P, ACCENT, fill(ds));
  mul(P, vec3(0.72), fill(abs(sdBox(rot2(-0.12) * sq, vec2(0.034, 0.011), 0.010) + 0.0035) - 0.0007) * 0.6);
`
    : ''
}
  float dK = sdSkin(h);
  alb(P, SKIN, fill(dK));
  float dH = sdHairCap(h);
  // the hair's shadow on the forehead
  mul(P, SKIN_SH / SKIN, fill(sdHairCap(h + vec2(0.004, 0.011))) * (1.0 - fill(dH)) * fill(dK) * 0.6);
  alb(P, HAIR, fill(dH));
${
  J
    ? `  // a few strands pulled back toward the bun
  vec2 b0 = bunC();
  float fs1 = sdStroke(h, feat(0.25, 0.62), b0 + vec2(0.03, -0.09), b0 + vec2(0.012, -0.045), 0.0018, 0.0008);
  float fs2 = sdStroke(h, feat(-0.55, 0.42), b0 + vec2(-0.06, -0.07), b0 + vec2(-0.012, -0.042), 0.0018, 0.0008);
  alb(P, HAIR_HI, fill(min(fs1, fs2)) * 0.45 * fill(dH + 0.004));
`
    : `  // texture: strand strokes sweeping forward with the points
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 a0 = vec2(0.030 * s - 0.080 + fi * 0.036, 0.112 + 0.010 * fi - uPitch * 0.03);
    float dhi = sdStroke(h, a0, a0 + vec2(0.018, 0.026), a0 + vec2(0.052, 0.034 - 0.014 * fi), 0.0024, 0.0006);
    alb(P, HAIR_HI, fill(dhi) * 0.55 * fill(dH + 0.004));
  }
`
}
  // ear (the back one)
  if (s > 0.1) {
    vec2 ec = feat(-1.50, -0.10);
    vec2 eq = h - ec;
    float ew = 0.0170 * (0.55 + 0.45 * s);
    float de = sdEllipse(eq, vec2(ew, 0.027));
    de = smin(de, sdCircle(eq - vec2(0.004, -0.020), 0.010), 0.01);
    alb(P, SKIN, fill(de));
    float din = sdStroke(eq, vec2(0.003, 0.014), vec2(-0.008 * (0.55 + 0.45 * s), 0.0), vec2(0.004, -0.013), 0.0024, 0.0016);
    alb(P, SKIN_SH, fill(din) * 0.7);
  }
  // blush
  vec2 cb = feat(-0.64, -0.38), cf = feat(0.64, -0.38);
  alb(P, BLUSH, fillW(sdEllipse(h - cb, vec2(0.019 * foreA(-0.64), 0.011)), 0.009) * ${J ? '0.30' : '0.16'});
  alb(P, BLUSH, fillW(sdEllipse(h - cf, vec2(0.019 * foreA(0.64), 0.011)), 0.009) * ${J ? '0.30' : '0.16'} * smoothstep(0.0, 0.3, cos(0.64 + uYaw)));
  // nose: a soft teardrop rising from the tip toward the bridge, a shadow under it, a lit tip
  vec2 nt = feat(0.0, NOSE_E) + vec2(0.016 * s, 0.0);
  vec2 nb = nt + vec2(-0.006 * s, ${J ? '0.020' : '0.026'});
  mul(P, SKIN_SH / SKIN, fillW(sdEllipse(h - nt - vec2(-0.004 * s, -0.009), vec2(0.010, 0.0035)), 0.003) * 0.45);
  float dn = sdTaper(h, nt, nb, ${J ? '0.0088' : '0.0108'}, 0.0022);
  alb(P, mix(SKIN, SKIN_SH, 0.42), fill(dn));
  alb(P, mix(SKIN, vec3(1.0), 0.3), fill(length(h - nt - vec2(0.0025 + 0.002 * s, 0.0035)) - ${J ? '0.0026' : '0.0032'}) * 0.75);
  eyeP(P, h, -EYE_A, -1.0);
  eyeP(P, h, EYE_A, 1.0);
  browP(P, h, -EYE_A, -1.0);
  browP(P, h, EYE_A, 1.0);
  mouthP(P, h);
${
  J
    ? `  float dst = sdStrands(h);
  alb(P, HAIR, fill(dst));`
    : ''
}
}
`;
}

function torsoGLSL(d: Design) {
  const J = d.id === 'june';
  return /* glsl */ `
uniform float uBodyYaw, uLean, uBreath, uShrug;
uniform vec2 uNeck;
#define SKIN ${lin3(d.skin)}
#define SKIN_SH ${lin3(d.skinShade)}
#define TOP ${lin3(d.top)}
#define OUTER ${lin3(d.outer)}
#define OUTER_D ${lin3(d.outerDark)}
#define TROUSERS ${lin3(d.trousers)}
#define ACCENT ${lin3(d.accent)}

vec2 bodyQ(vec2 p){
  vec2 q = p;
  q.x -= uLean * max(q.y, 0.0);
  q.y = q.y / (1.0 + uBreath * 0.012);
  return q;
}
float sdBody(vec2 q){
  float sy = uShrug * 0.02 + uBreath * 0.006;
  // trunk: wider at the hem (the cardigan hangs), narrowing to the chest
  float trunk = sdTrap(q - vec2(0.0, 0.165), ${J ? '0.165, 0.118, 0.18' : '0.135, 0.128, 0.18'}) - ${J ? '0.055' : '0.045'};
  // shoulders: a broad soft slope up to the neck
  float sh = sdTrap(q - vec2(-0.002, 0.39 + sy), ${J ? '0.150, 0.060' : '0.160, 0.066'}, 0.045) - 0.03;
  return smin(trunk, sh, 0.06);
}
float sdThigh(vec2 p){ return sdTaper(p, vec2(0.0, 0.05), vec2(0.40, 0.075), 0.075, 0.060); }
float sdShin(vec2 p){ return sdTaper(p, vec2(0.40, 0.07), vec2(0.43, -0.39), 0.056, 0.040); }
float sdShoe(vec2 p){ return sdBox(p - vec2(0.47, -0.425), vec2(0.07, 0.026), 0.022); }
float sdNeck(vec2 p){ return sdTaper(p, vec2(0.012 + uLean * 0.4, 0.40), uNeck + vec2(0.0, 0.03), ${J ? '0.054, 0.049' : '0.062, 0.057'}); }
float sil(vec2 p){
  vec2 q = bodyQ(p);
  return min(min(min(sdBody(q), sdThigh(p)), sdNeck(p)), min(sdShin(p), sdShoe(p)));
}
/* the body as a soft cylinder (and the neck as a thin one) */
vec3 nrm(vec2 p){
  vec2 q = bodyQ(p);
  float x = q.x / 0.215;
  if (sdNeck(p) < 0.0 && q.y > 0.38) x = (p.x - uNeck.x) / 0.06;
  x = clamp(x, -1.0, 1.0);
  return normalize(vec3(x, 0.22, sqrt(max(1.0 - x * x, 0.0)) + 0.08));
}
void paint(vec2 p, inout Paint P){
  float s = sin(uBodyYaw);
  vec2 q = bodyQ(p);
  alb(P, TROUSERS * 0.8, fill(sdShin(p)));
  alb(P, ${lin3(J ? '#E9E4DA' : '#2B2B33')}, fill(sdShoe(p)));
  float dT = sdThigh(p);
  alb(P, TROUSERS, fill(dT));
  // neck, with the jaw's shadow over its top
  float dN = sdNeck(p);
  alb(P, SKIN, fill(dN));
  mul(P, SKIN_SH / SKIN, fill(dN) * (0.62 + 0.38 * smoothstep(uNeck.y - 0.09, uNeck.y - 0.02, p.y)));
  float dB = sdBody(q);
  float inB = fill(dB);
  // the opening at the front (3/4: it sits toward the facing side)
  float xo = 0.035 + 0.075 * s;
  float wo = ${J ? '0.030 + 0.05 * clamp(0.44 - q.y, 0.0, 0.5)' : '0.040 + 0.012 * clamp(0.44 - q.y, 0.0, 0.5)'};
  float dOpen = abs(q.x - xo) - wo;
  // the neckline of the tee
  float dNeckline = sdEllipse(q - vec2(0.010 + 0.03 * s, 0.437), vec2(0.050, 0.030));
${
  J
    ? `
  alb(P, OUTER, inB);
  // knit: fine vertical ribs, and a ribbed hem
  float rib = abs(fract(q.x * 105.0) - 0.5);
  mul(P, OUTER_D / OUTER, inB * (1.0 - smoothstep(0.12, 0.3, rib)) * 0.28);
  float hem = fill(q.y - 0.040);
  float rib2 = abs(fract(q.x * 140.0) - 0.5);
  mul(P, OUTER_D / OUTER, inB * hem * (0.55 + 0.45 * (1.0 - smoothstep(0.1, 0.3, rib2))));
  // the top in the opening, with a soft scoop neckline (not a flat cut)
  float scoop = sdEllipse(q - vec2(xo - 0.004, 0.475), vec2(wo + 0.03, 0.06));
  float tee = inB * fill(dOpen) * (1.0 - fill(scoop));
  alb(P, TOP, tee);
  // the skin of the neckline above it
  alb(P, ${lin3(d.skin)}, inB * fill(dOpen) * fill(scoop) * fill(q.y - 0.47) * 0.0);
  // collar band around the neck and down both edges
  float band = inB * (1.0 - fill(dOpen)) * fill(dOpen - 0.016) * fill(q.y - 0.47);
  alb(P, OUTER_D, band);
  float dCol = sdStroke(q, vec2(-0.075, 0.455), vec2(0.0, 0.50), vec2(xo + wo + 0.004, 0.40), 0.017, 0.012);
  alb(P, OUTER_D, fill(dCol) * inB);
  mul(P, vec3(0.82), fill(abs(dCol) - 0.0012) * inB * 0.5);
  // patch pocket on the front panel
  vec2 pq = q - vec2(xo + 0.075 - 0.08 * (1.0 - s), 0.12);
  float dp = sdBox(pq, vec2(0.038, 0.034), 0.008);
  mul(P, OUTER_D / OUTER, fill(abs(dp) - 0.0016) * inB * fill(q.x - (xo + wo + 0.02)) * 0.9);
`
    : `
  alb(P, OUTER, inB);
  // tee in the opening
  alb(P, TOP, inB * fill(dOpen));
  // crew neckline rib
  mul(P, vec3(0.85), inB * fill(dOpen) * fill(abs(dNeckline) - 0.004));
  // placket edges
  mul(P, OUTER_D / OUTER, inB * fill(abs(dOpen) - 0.0022) * (1.0 - fill(dOpen)) * 0.9);
  // collar points either side of the neck
  vec2 c0 = vec2(xo - wo - 0.01, 0.44), c1 = vec2(xo + wo + 0.008, 0.44);
  float dc = min(sdTri(q, vec2(-0.07, 0.47), c0 + vec2(0.0, 0.03), c0 + vec2(0.012, -0.06)),
                 sdTri(q, c1 + vec2(-0.004, 0.035), vec2(xo + wo + 0.05, 0.47), c1 + vec2(-0.012, -0.055)));
  alb(P, OUTER, fill(dc - 0.003));
  mul(P, OUTER_D / OUTER, fill(abs(dc - 0.003) - 0.0015) * 0.8);
  // chest pocket with a flap on the near panel
  vec2 pq = q - vec2(xo - wo - 0.07, 0.31);
  float dp = sdBox(pq, vec2(0.036, 0.040), 0.006);
  mul(P, OUTER_D / OUTER, fill(abs(dp) - 0.0016) * inB * 0.9);
  float dfl = sdBox(pq - vec2(0.0, 0.032), vec2(0.038, 0.011), 0.005);
  alb(P, OUTER_D, fill(dfl) * inB * 0.6);
  // buttons on the far edge of the open placket
  for (int i = 0; i < 4; i++) {
    vec2 bc = vec2(xo + wo + 0.010, 0.36 - float(i) * 0.085);
    alb(P, ACCENT * 0.9, fill(sdCircle(q - bc, 0.0055)) * inB);
  }
`
}
}
`;
}

function armGLSL(d: Design) {
  const J = d.id === 'june';
  return /* glsl */ `
uniform vec2 uS, uE, uW;
uniform float uHA, uSleeve, uThumbOnly;
uniform vec4 uHand;
#define SKIN ${lin3(d.skin)}
#define SKIN_SH ${lin3(d.skinShade)}
#define OUTER ${lin3(d.outer)}
#define OUTER_D ${lin3(d.outerDark)}
#define R_UP0 ${J ? '0.046' : '0.041'}
#define R_UP1 ${J ? '0.041' : '0.035'}
#define R_FO0 ${J ? '0.038' : '0.037'}
#define R_FO1 ${J ? '0.031' : '0.031'}

#define HAND_K ${J ? '1.0' : '1.14'}
vec2 handQ(vec2 p){ vec2 q = rot2(-uHA) * (p - uW); q.y *= uHand.w; return q / HAND_K; }
float sdThumb(vec2 q){
  float ta = mix(0.45, 1.35, uHand.z);
  return sdTaper(q, vec2(0.012, 0.006), vec2(0.014, 0.010) + 0.032 * vec2(cos(ta), sin(ta)), 0.0115, 0.0072) * HAND_K;
}
float sdHand(vec2 p){
  vec2 q = handQ(p);
  float open = uHand.x, pt = uHand.y;
  float palm = sdBox(q - vec2(0.026, -0.002), vec2(0.025, 0.019), 0.013);
  float fl = mix(0.012, 0.029, open);
  float fing = sdBox(q - vec2(0.040 + fl, -0.003), vec2(fl, 0.017 - 0.003 * (1.0 - open)), 0.0115);
  float idx = sdTaper(q, vec2(0.046, 0.009), vec2(0.046 + 0.064 * pt, 0.012), 0.0085, 0.0068);
  float d = smin(palm, fing, 0.012);
  d = smin(d, idx, 0.005);
  return smin(d * HAND_K, sdThumb(q), 0.006);
}
float sdSleeve(vec2 p){
  vec2 fd = normalize(uW - uE);
  float L = length(uW - uE);
  float up = sdTaper(p, uS, uE, R_UP0, R_UP1);
  vec2 endP = uE + fd * L * uSleeve;
  float fo = sdTaper(p, uE, endP, R_FO0 + 0.004, R_FO1 + ${J ? '0.010' : '0.004'});
  return smin(up, fo, 0.025);
}
float sdForearm(vec2 p){ return sdTaper(p, uE, uW, R_FO0 - 0.002, R_FO1 - 0.004); }
/* arms as tubes: the normal points away from the nearest bone */
vec3 nrm(vec2 p){
  vec2 pa = p - uS, ba = uE - uS; float h1 = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); vec2 c1 = uS + ba * h1;
  vec2 pb = p - uE, bb = uW - uE; float h2 = clamp(dot(pb, bb) / dot(bb, bb), 0.0, 1.0); vec2 c2 = uE + bb * h2;
  vec2 c = dot2(p - c1) < dot2(p - c2) ? c1 : c2;
  float r = dot2(p - c1) < dot2(p - c2) ? mix(R_UP0, R_UP1, h1) : mix(R_FO0, R_FO1, h2);
  vec2 d = (p - c) / (r + 0.006);
  if (length(d) > 1.0) d = normalize(d);
  return normalize(vec3(d, sqrt(max(1.0 - dot(d, d), 0.0)) + 0.1));
}
float sil(vec2 p){
  if (uThumbOnly > 0.5) return sdThumb(handQ(p));
  return min(min(sdSleeve(p), sdForearm(p)), sdHand(p));
}
void paint(vec2 p, inout Paint P){
  vec2 q = handQ(p);
  if (uThumbOnly > 0.5) {
    float dt = sdThumb(q);
    alb(P, SKIN, fill(dt));
    mul(P, SKIN_SH / SKIN, fill(abs(dt + 0.001) - 0.0005) * 0.3);
    return;
  }
  float dh = min(sdHand(p), sdForearm(p));
  alb(P, SKIN, fill(dh));
  // finger separations on an open hand
  float sep = 0.0;
  for (int i = 0; i < 3; i++) {
    float yy = -0.016 + float(i) * 0.011;
    sep = max(sep, fill(max(abs(q.y - yy * 0.85) - 0.0006, abs(q.x - (0.064 + 0.015 * uHand.x)) - 0.014 * uHand.x)));
  }
  mul(P, SKIN_SH / SKIN, sep * 0.7 * uHand.x * (1.0 - uHand.y));
  // thumb edge
  mul(P, SKIN_SH / SKIN, fill(abs(sdThumb(q) + 0.0012) - 0.0005) * 0.3 * step(0.02, q.x - 0.0));
  float dS = sdSleeve(p);
  alb(P, OUTER, fill(dS));
  // cuff at the sleeve end
  vec2 fd = normalize(uW - uE);
  float L = length(uW - uE);
  float along = dot(p - uE, fd) - L * uSleeve;
  float cuff = fill(dS) * fill(-along - ${J ? '0.032' : '0.026'}) ;
  cuff = fill(dS) * (1.0 - fill(-along - ${J ? '0.034' : '0.028'}));
  alb(P, OUTER_D, cuff);
${
  J
    ? `  float rib = abs(fract(dot(p - uE, vec2(-fd.y, fd.x)) * 150.0) - 0.5);
  mul(P, vec3(0.86), cuff * (1.0 - smoothstep(0.1, 0.3, rib)));
  float rib1 = abs(fract(dot(p - uE, fd) * 105.0) - 0.5);
  mul(P, OUTER_D / OUTER, fill(dS) * (1.0 - cuff) * (1.0 - smoothstep(0.12, 0.3, rib1)) * 0.35);`
    : `  mul(P, vec3(0.8), fill(abs(along + 0.014) - 0.0012) * fill(dS) * 0.7);`
}
  // crease at the elbow
  float de = sdStroke(p, uE + vec2(-0.012, 0.02), uE + vec2(0.004, 0.006), uE + vec2(0.016, 0.018), 0.0016, 0.0008);
  mul(P, OUTER_D / OUTER, fill(de) * fill(dS) * 0.8);
}
`;
}

// ---------------------------------------------------------------- the rig

const UPPER = 0.25;
const FORE = 0.235;

function ik(S: THREE.Vector2, W: THREE.Vector2, bend: number, out: THREE.Vector2, Wout: THREE.Vector2) {
  const d = W.clone().sub(S);
  let L = d.length();
  const maxL = (UPPER + FORE) * 0.995;
  if (L > maxL) {
    d.multiplyScalar(maxL / L);
    L = maxL;
  }
  Wout.copy(S).add(d);
  const minL = Math.abs(UPPER - FORE) + 0.02;
  L = Math.max(L, minL);
  const cosA = (UPPER * UPPER + L * L - FORE * FORE) / (2 * UPPER * L);
  const a = Math.atan2(d.y, d.x) + bend * Math.acos(THREE.MathUtils.clamp(cosA, -1, 1));
  out.set(S.x + UPPER * Math.cos(a), S.y + UPPER * Math.sin(a));
}

export interface PersonOrders {
  far: number;
  torso: number;
  head: number;
  near: number;
  thumb: number;
}

export class Person {
  readonly root = new THREE.Group();
  readonly rig = new THREE.Group();
  readonly headPivot = new THREE.Group();
  readonly head: Part;
  readonly torso: Part;
  readonly armNear: Part;
  readonly armFar: Part;
  readonly thumb: Part;
  facing: 1 | -1 = 1;
  /** last posed wrist positions (rig space) */
  readonly wristNear = new THREE.Vector2();
  readonly wristFar = new THREE.Vector2();

  constructor(stage: VecStage, readonly design: Design, orders: PersonOrders) {
    this.root.add(this.rig);
    this.rig.add(this.headPivot);
    const shade: [number, number, number, number] = [0.12, 0.5, 0.0035, 0.3];
    this.torso = stage.part({ name: `${design.id}-torso`, bounds: [-0.34, -0.5, 0.6, 0.6], order: orders.torso, glsl: torsoGLSL(design), shade, defines: { NORMAL: 1 }, uniforms: {
      uBodyYaw: { value: 0.6 }, uLean: { value: 0 }, uBreath: { value: 0 }, uShrug: { value: 0 }, uNeck: { value: new THREE.Vector2(0.012, 0.535) },
    } }, this.rig);
    this.head = stage.part({ name: `${design.id}-head`, bounds: [-0.2, -0.06, 0.2, 0.38], order: orders.head, glsl: headGLSL(design), shade: [0.16, 0.72, 0.003, 0.35], defines: { NORMAL: 1 }, uniforms: {
      uYaw: { value: 0.7 }, uPitch: { value: 0 }, uJaw: { value: 0 }, uLook: { value: new THREE.Vector2(0.6, 0) }, uSway: { value: new THREE.Vector2() },
      uLids: { value: new THREE.Vector4() }, uBrow: { value: new THREE.Vector4() }, uM1: { value: new THREE.Vector4(0.021, 0, 0.25, 0.08) }, uM2: { value: new THREE.Vector4() },
    } }, this.headPivot);
    const armU = () => ({
      uS: { value: new THREE.Vector2() }, uE: { value: new THREE.Vector2() }, uW: { value: new THREE.Vector2() },
      uHA: { value: 0 }, uSleeve: { value: 1 }, uThumbOnly: { value: 0 }, uHand: { value: new THREE.Vector4(0.5, 0, 0.3, 1) },
    });
    const ab: [number, number, number, number] = [-0.65, -0.3, 0.75, 1.0];
    this.armFar = stage.part({ name: `${design.id}-armFar`, bounds: ab, order: orders.far, glsl: armGLSL(design), shade, defines: { NORMAL: 1 }, uniforms: armU() }, this.rig);
    this.armNear = stage.part({ name: `${design.id}-armNear`, bounds: ab, order: orders.near, glsl: armGLSL(design), shade, defines: { NORMAL: 1 }, uniforms: armU() }, this.rig);
    this.thumb = stage.part({ name: `${design.id}-thumb`, bounds: ab, order: orders.thumb, glsl: armGLSL(design), shade, defines: { NORMAL: 1 }, uniforms: { ...armU(), uThumbOnly: { value: 1 } } }, this.rig);
    this.thumb.visible = false;
    this.armFar.position.z = -0.06;
    this.head.position.z = 0.012;
    this.armNear.position.z = 0.07;
    this.thumb.position.z = 0.09;
    // soft drop shadows separate overlapping same-coloured shapes (an arm across the body, the head over the collar)
    (this.armNear.u.uDrop.value as THREE.Vector4).set(-0.010, -0.014, 0.012, 0.32);
    (this.armFar.u.uDrop.value as THREE.Vector4).set(-0.008, -0.012, 0.012, 0.25);
    (this.head.u.uDrop.value as THREE.Vector4).set(-0.008, -0.016, 0.016, 0.30);
    (this.thumb.u.uDrop.value as THREE.Vector4).set(-0.003, -0.004, 0.004, 0.25);
    this.head.u.uTerm.value = design.id === 'june' ? 0.32 : 0.2;
    (this.head.u.uShade.value as THREE.Vector4).y = design.id === 'june' ? 0.86 : 0.6;
    this.torso.u.uTerm.value = 0.22;
    for (const a of [this.armNear, this.armFar, this.thumb]) a.u.uTerm.value = 0.18;
  }

  /** shoulder positions in rig space for a body yaw and lean */
  shoulders(bodyYaw: number, lean: number, shrug: number, breath: number) {
    const s = Math.sin(bodyYaw);
    const y = 0.40 + shrug * 0.03 + breath * 0.008;
    return {
      near: new THREE.Vector2(-0.118 + 0.02 * s + lean * y, y),
      far: new THREE.Vector2(0.125 - 0.085 * s + lean * y, y + 0.006),
    };
  }

  /** pose the whole person; `cam` is the stage camera (the group turns to face it) */
  pose(st: PersonState, cam: THREE.Camera) {
    // face the camera (yaw only), keep the drawn 3/4
    const wp = this.root.getWorldPosition(new THREE.Vector3());
    const cp = cam.getWorldPosition(new THREE.Vector3());
    this.root.rotation.set(0, Math.atan2(cp.x - wp.x, cp.z - wp.z), 0);
    this.rig.scale.x = this.facing;
    const bodyYaw = st.bodyYaw ?? st.yaw * 0.75;
    const tu = this.torso.u;
    tu.uBodyYaw.value = bodyYaw;
    tu.uLean.value = st.lean;
    tu.uBreath.value = st.breath;
    tu.uShrug.value = st.shrug;
    // the neck top: carried by the lean, the breath and a nod (the head dips a touch)
    const neck = new THREE.Vector2(0.014 + Math.sin(bodyYaw) * 0.012 + st.lean * 0.48, 0.476 + st.breath * 0.007 + st.shrug * 0.018 - Math.max(0, st.pitch) * 0.012);
    (tu.uNeck.value as THREE.Vector2).copy(neck);
    this.headPivot.position.set(neck.x, neck.y, 0);
    this.headPivot.rotation.set(0, 0, -st.roll);
    this.headPivot.scale.setScalar(HEAD_SCALE);
    const f = st.face;
    const hu = this.head.u;
    hu.uYaw.value = st.yaw;
    hu.uPitch.value = st.pitch;
    const m: MouthParams = mouthFrom(f.mouth);
    m[3] = THREE.MathUtils.clamp(m[3] + f.smile, -1, 1);
    hu.uJaw.value = m[1] * 0.45;
    (hu.uM1.value as THREE.Vector4).set(m[0], m[1] * 1.15, m[2], m[3]);
    (hu.uM2.value as THREE.Vector4).set(m[4], m[5], m[6], m[7]);
    const droop = f.lid * 0.5;
    const closure = THREE.MathUtils.clamp(droop + f.blink * (1 - droop), 0, 1);
    (hu.uLids.value as THREE.Vector4).set(closure, THREE.MathUtils.clamp(f.squint + Math.max(0, m[3]) * 0.25, 0, 1), f.lid, 0);
    (hu.uBrow.value as THREE.Vector4).set(f.brow.raise, f.brow.worry, f.brow.knit, f.brow.asym);
    (hu.uLook.value as THREE.Vector2).set(f.look[0], f.look[1]);
    (hu.uSway.value as THREE.Vector2).set(st.sway?.[0] ?? 0, st.sway?.[1] ?? 0);
    // arms
    const sh = this.shoulders(bodyYaw, st.lean, st.shrug, st.breath);
    const armPose = (part: Part, S: THREE.Vector2, a: ArmState, wristOut: THREE.Vector2) => {
      const E = new THREE.Vector2();
      const W = new THREE.Vector2();
      ik(S, new THREE.Vector2(a.hand[0], a.hand[1]), a.bend, E, W);
      wristOut.copy(W);
      const u = part.u;
      (u.uS.value as THREE.Vector2).copy(S);
      (u.uE.value as THREE.Vector2).copy(E);
      (u.uW.value as THREE.Vector2).copy(W);
      u.uHA.value = a.handAngle;
      u.uSleeve.value = a.sleeve ?? (this.design.id === 'june' ? 1.06 : 0.55);
      (u.uHand.value as THREE.Vector4).set(a.grip.open, a.grip.point, a.grip.thumb, a.thumbSide ?? 1);
      return u;
    };
    armPose(this.armFar, sh.far, st.far, this.wristFar);
    const nu = armPose(this.armNear, sh.near, st.near, this.wristNear);
    const tuu = this.thumb.u;
    for (const k of ['uS', 'uE', 'uW']) (tuu[k].value as THREE.Vector2).copy(nu[k].value as THREE.Vector2);
    tuu.uHA.value = nu.uHA.value;
    tuu.uSleeve.value = nu.uSleeve.value;
    (tuu.uHand.value as THREE.Vector4).copy(nu.uHand.value as THREE.Vector4);
  }

  /** a point on the near/far hand (along its axis, `side` across it), rig space */
  handPoint(which: 'near' | 'far', along: number, side = 0): THREE.Vector2 {
    const u = (which === 'near' ? this.armNear : this.armFar).u;
    const W = u.uW.value as THREE.Vector2;
    const a = u.uHA.value as number;
    const fl = (u.uHand.value as THREE.Vector4).w;
    return new THREE.Vector2(W.x + Math.cos(a) * along - Math.sin(a) * side * fl, W.y + Math.sin(a) * along + Math.cos(a) * side * fl);
  }

  /** world position of the head centre */
  headCenter(out = new THREE.Vector3()) {
    return this.head.localToWorld(out.set(0, HC, 0));
  }
}
