import * as THREE from 'three';
import type { FlapBoard } from './flapboard.ts';

/**
 * No. 01's flaps as real objects (sweep 10). The split-flap shader lives in heroes/flapboard.ts, which No. 09 also
 * uses, so it is not edited: realFlaps(board) patches a board's own materials at runtime (as No. 09's wearFlaps does).
 *
 * What it adds, all inside the board's own medium (enamelled flaps in a black lacquer housing):
 *  - one soft key off the board's side: its light falls off across the board (FLAP_LOOK.fall), and its broad
 *    highlight sits a little differently on every flap (each hangs at its own small tilt and is slightly bowed)
 *    and slides over a leaf as it turns;
 *  - thin shadows: the housing's wall on the key's side and the lip above each window fall onto the recessed cards,
 *    the upper stack shades the lower card under the split, and a falling leaf throws its shadow on the cards behind;
 *  - wear: edges rubbed where the leaves strike, hairline scratches, broad tone patches (fine detail fades out
 *    where a flap is too small on screen to resolve it, so wide shots never shimmer);
 *  - hinges: turned-steel pins with a highlight line, and the notch in each card where the pin clips in.
 *
 * Nothing here moves on its own: every term depends on the flap's position, its seed, its angle and the camera.
 * `?flapreal=0` on the studio URL shows the board as it was.
 */
export const FLAP_LOOK = {
  /** master amount (0 = the old flat flaps, 1 = as designed) */
  amount: 1,
  /** direction toward the side key, world space (the board faces +z; the hall's visible spot is on the left) */
  key: [-0.62, 0.48, 0.62] as [number, number, number],
  /** the key's colour (warm tungsten, HDR) */
  keyCol: [1.0, 0.86, 0.68] as [number, number, number],
  /** falloff across the board: the board's centre x and half width (world), then the diffuse gain at the far edge
   * and at the key's edge. Keep `near` at about 1: the flaps under a lyric must not get brighter */
  fall: { cx: 0, half: 10.6, far: 0.66, near: 1.04 },
  /** the broad highlight: strength and tightness (lower = broader), and a small sharp glint on top */
  sheen: 0.05,
  sheenPow: 14,
  glint: 0.1,
  glintPow: 120,
  /** how unevenly the flaps hang (radians, about) and how bowed each one is */
  tilt: 0.07,
  bow: 0.16,
  /** shadows: strength, how deep the cards sit in their window, the upper stack's step over the lower card, the
   * penumbra width (cell units) and the strength of a falling leaf's shadow */
  shadow: 0.5,
  recess: 0.04,
  step: 0.022,
  pen: 0.012,
  leafShadow: 0.6,
  /** wear: the rubbed band's width at a card's edges (cell units), scratches, tone patches */
  edgeW: 0.03,
  rub: 0.8,
  scratch: 0.5,
  tone: 0.1,
  /** the hinge notch at both ends of the split: half width and half height (cell units) */
  notch: [0.022, 0.03] as [number, number],
};

/**
 * THE BOARD'S LIGHT (sweep 10 round 3, critic 3's AAA gap 2: "evenly dim in a black void"). One motivated key
 * from the upper left (the hall's visible flood): everything on a cell (flap, printed ink, bezel) is brightest at
 * the key's corner and falls off across the board to the far lower corner, where a soft cool fill takes over;
 * and the stone behind the boards is lit a little (its washers, the halo behind the boards, its own tone), so the
 * black around the board has a room in it. The read-along sits at the bottom of the frame, where the key has
 * fallen off: the flaps under a lyric never get brighter (keep the gain along the bottom edge under 1).
 * `?boardkey=0` on the studio URL shows the before (the uniforms go to 0: the same shader, the old picture).
 */
export const BOARD_KEY = {
  /** master amount (0 = the even board, 1 = as designed) */
  amount: 1,
  /** the lit face in world space: x centre, half width, y centre, half height (the departure board and the
   * monument above it: y 3.2 to 23.2) */
  span: { cx: 0, hw: 10.6, cy: 13.2, hh: 10 },
  /** where the key sits, as a direction across the face (x, y): up and to the left */
  from: [-0.42, 0.9] as [number, number],
  /** the gain at the key's corner and at the far corner */
  near: 1.25,
  far: 0.52,
  /** the cool fill on the far side (HDR, times the flap's own colour): about a quarter of the hoods' light */
  fill: [0.03, 0.042, 0.07] as [number, number, number],
  /** the hall behind the boards: gains on the wall's washers, the halo behind the boards and the stone's tone.
   * Keep it dim: a wall close to the lens takes far more of it than a wall in a wide (halo 12 turned the stone
   * beside the board tan at 6 s and 122 s). Where a shot dims the wall under its read-along (`wallUp` in
   * poseHall), these gains dim with it */
  hall: { wash: 3, halo: 7, stone: 1 },
};

/**
 * THE MECHANISM IN THE CLOSE-UPS (sweep 10 round 3, critic 3's AAA gap 1: "flush cream cards with a glowing blue
 * hairline for an axle"). Where a cell is big on screen, the split shows what holds the leaves: a brass axle with
 * a highlight along it (the blue leak now spills round it instead of being the whole line), the upper leaf's cut
 * edge as a hair of thickness, the contact shadow it drops on the card below, and brass pin heads. All of it fades
 * out where a cell is small (FLAP_MECH.small), so the wides keep their picture and nothing shimmers.
 * `?flapmech=0` on the studio URL shows the before.
 */
export const FLAP_MECH = {
  /** master amount (0 = the old split) */
  amount: 1,
  /** the axle: its radius in cell units (the gap's half height is 0.0045), its brass, the strength of its
   * highlight, and how much of the split's leak it hides where it sits (0 = the old glowing hairline) */
  axleR: 0.0036,
  brass: [0.62, 0.43, 0.16] as [number, number, number],
  axleSpec: 0.9,
  axleHide: 0.8,
  /** the upper leaf's cut edge: its height (cell units) and how strongly it is drawn */
  edgeH: 0.004,
  edge: 0.7,
  /** the contact shadow under the upper leaf on the card below (its reach is 3 x edgeH) */
  contact: 0.35,
  /** how brass the pin heads are (0 = the turned steel of FLAP_LOOK) */
  pinBrass: 1,
  /** the mechanism shows where one screen pixel is under `small[0]` of a cell's height, and is gone by `small[1]` */
  small: [0.003, 0.007] as [number, number],
};

/** `?flapmech=0` shows the split as it was */
const FM_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('flapmech') === '0';

/** `?boardkey=0` shows the board without its key (the before of every pair) */
const BK_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('boardkey') === '0';
/** the key's amount this frame (0 with `?boardkey=0`) */
export const boardKeyAmount = () => (BK_OFF ? 0 : BOARD_KEY.amount);

/** every patched material reads these same uniform objects (set them per shot with setFlapLook) */
const U = {
  uFR: { value: FLAP_LOOK.amount },
  uFRKey: { value: new THREE.Vector3(...FLAP_LOOK.key).normalize() },
  uFRCol: { value: new THREE.Vector3(...FLAP_LOOK.keyCol) },
  uFRSpan: { value: new THREE.Vector4(FLAP_LOOK.fall.cx, FLAP_LOOK.fall.half, FLAP_LOOK.fall.far, FLAP_LOOK.fall.near) },
  uFM: { value: FM_OFF ? 0 : FLAP_MECH.amount },
  uBK: { value: 0 },
  uBKSpan: { value: new THREE.Vector4() },
  uBKDir: { value: new THREE.Vector4() },
  uBKFill: { value: new THREE.Vector3() },
};

/** re-read BOARD_KEY into the uniforms (after changing a constant live), optionally scaling the amount for a shot */
export function setBoardKey(amount = boardKeyAmount()) {
  const K = BOARD_KEY;
  const n = Math.abs(K.from[0]) + Math.abs(K.from[1]) || 1;
  U.uBK.value = amount;
  U.uBKSpan.value.set(K.span.cx, K.span.hw, K.span.cy, K.span.hh);
  U.uBKDir.value.set(K.from[0] / n, K.from[1] / n, K.far, K.near);
  U.uBKFill.value.set(...K.fill);
}
setBoardKey();

/** re-read FLAP_LOOK into the uniforms (after changing a constant live), optionally scaling the amount for a shot */
export function setFlapLook(amount = FLAP_LOOK.amount) {
  U.uFR.value = amount;
  U.uFRKey.value.set(...FLAP_LOOK.key).normalize();
  U.uFRCol.value.set(...FLAP_LOOK.keyCol);
  U.uFRSpan.value.set(FLAP_LOOK.fall.cx, FLAP_LOOK.fall.half, FLAP_LOOK.fall.far, FLAP_LOOK.fall.near);
}

// the cell's own measures (heroes/flapboard.ts: GAP, ZC, HZ, the card's inset), in cell units
const GAP2 = 0.0045;
const CARD_IN = 0.009;
const CARD_TOP = 0.494;
const ZC_HZ = -0.01;

const f = (v: number) => v.toFixed(4);
const L = FLAP_LOOK;
const M = FLAP_MECH;
const BRASS = `vec3(${M.brass.map(f).join(', ')})`;
/** 1 where a cell is big enough on screen for the mechanism to resolve (px = fwidth of the cell's y) */
const MECH_VIS = (px: string) => `(1.0 - smoothstep(${f(M.small[0])}, ${f(M.small[1])}, ${px})) * uFM`;

const DECL = /* glsl */ `
  uniform float uFR; uniform vec3 uFRKey, uFRCol; uniform vec4 uFRSpan;
  uniform float uBK; uniform vec4 uBKSpan, uBKDir; uniform vec3 uBKFill; uniform float uFM;
  // the board's key: 1 at the key's corner of the lit face, 0 at the far corner
  float bkS(vec3 p){
    vec2 n = vec2((p.x - uBKSpan.x) / uBKSpan.y, (abs(p.y) - uBKSpan.z) / uBKSpan.w);
    return smoothstep(-1.0, 1.0, clamp(dot(n, uBKDir.xy), -1.0, 1.0));
  }
  // its gain on reflected light (never on what glows by itself: lit ink, the split's leak, a click's flash)
  float bkG(vec3 p){ return mix(1.0, mix(uBKDir.z, uBKDir.w, bkS(p)), uBK); }`;

/** before the albedo: wear, and the key's falloff and per-flap normal (used by everything after it) */
const WEAR = /* glsl */ `
    float frPx = fwidth(vL.y);
    float frFine = 1.0 - smoothstep(0.004, 0.011, frPx);
    float frMid = 1.0 - smoothstep(0.012, 0.035, frPx);
    float frS = seed * 7.13 + slot * 0.37;
    float frN1 = vnoise(vec3(g * vec2(38.0, 44.0), frS));
    float frN2 = vnoise(vec3(g * vec2(6.0, 8.0), frS + 3.0));
    float frHw = uHalfW - ${f(CARD_IN)};
    float frRimD = min(frHw - abs(g.x), min(${f(CARD_TOP)} - abs(g.y), abs(g.y) - ${f(GAP2)}));
    float frRub = (1.0 - smoothstep(0.0, ${f(L.edgeW)}, frRimD + (frN1 - 0.5) * ${f(L.edgeW)})) * frMid;
    float frScr = smoothstep(0.93, 1.0, vnoise(vec3(g.x * 2.2 + frS, g.y * 320.0, 1.0))) * smoothstep(0.35, 0.8, frN2) * frFine;
    bool frPale = st > 0.5 && st < 1.5;
    vec3 frFlap = flapA * (0.94 + 0.12 * h11(seed) + 0.05 * grain) * (1.0 + ${f(L.tone)} * uFR * (frN2 - 0.5) * 2.0 * frMid);
    vec3 frScuff = frPale ? frFlap * 0.74 + vec3(0.010, 0.007, 0.003) : frFlap + vec3(0.030, 0.028, 0.024);
    frFlap = mix(frFlap, frScuff, clamp((frRub * ${f(L.rub)} + frScr * ${f(L.scratch)}) * uFR * (1.0 - edge), 0.0, 1.0));
    vec3 alb = mix(frFlap, inkA, ink);
    // the side key: falloff across the board, and this flap's own hang and bow
    vec3 frL = normalize(uFRKey);
    float frU = clamp((P.x - uFRSpan.x) / uFRSpan.y, -1.0, 1.0) * (frL.x < 0.0 ? -1.0 : 1.0);
    float frFall = mix(uFRSpan.z, uFRSpan.w, smoothstep(-1.0, 1.0, frU));
    float frHf = g.y > 0.0 ? 1.0 : 2.0;
    vec2 frTilt = (vec2(h11(seed * 3.1 + frHf), h11(seed * 5.7 + frHf * 2.3)) - 0.5) * ${f(L.tilt)};
    vec2 frBow = vec2(g.x, (abs(g.y) - 0.25) * sign(g.y)) * ${f(L.bow)};
    vec3 frNn = normalize(N + vec3(frTilt + frBow, 0.0) * (1.0 - edge));
    float frLit = clamp(1.0 + 1.6 * (dot(frNn, frL) - dot(N, frL)), 0.8, 1.2);
    float frGain = mix(1.0, frFall * frLit, uFR);
`;

/** after the lamps' speculars: the key's broad highlight and glint */
const SHEEN = /* glsl */ `
    {
      vec3 frH = normalize(frL + V);
      float frNH = max(dot(frNn, frH), 0.0);
      float frS1 = pow(frNH, ${f(L.sheenPow)}) * ${f(L.sheen)} + pow(frNH, ${f(L.glintPow)}) * ${f(L.glint)} * frMid;
      col += uFRCol * frFall * frS1 * mix(gl, 1.0, 0.3) * (0.3 + 0.7 * F) * step(0.0, dot(frNn, frL)) * uFR * (1.0 - edge);
    }
`;

/** after the split's hairline: thin shadows, and the hinge notch */
const SHADOW = /* glsl */ `
    {
      float frSh = 0.0;
      #ifdef CARDS
      vec2 frSl = frL.xy / max(frL.z, 0.25);
      float frPen = ${f(L.pen)} + frPx;
      // the window's wall on the key's side, and the lip above
      float frDx = frHw + 0.011 - g.x * (frSl.x < 0.0 ? -1.0 : 1.0);
      frSh = max(frSh, 1.0 - smoothstep(-frPen, frPen, frDx - ${f(L.recess)} * abs(frSl.x)));
      frSh = max(frSh, 1.0 - smoothstep(-frPen, frPen, (0.502 - g.y) - ${f(L.recess)} * max(frSl.y, 0.0)));
      // the upper stack stands a step proud of the lower card
      if(!top) frSh = max(frSh, (1.0 - smoothstep(-frPen * 0.7, frPen * 0.7, (-g.y - ${f(GAP2)}) - ${f(L.step)} * max(frSl.y, 0.0))) * 0.8);
      // a falling leaf's shadow on the cards behind it
      float frA = vAnim.x;
      if(frA > 0.03 && frA < 3.11){
        float ca = cos(frA), sa = sin(frA);
        float den = frL.z * ca - frL.y * sa;
        if(abs(den) > 0.02){
          float sT = (g.y * sa - (${f(ZC_HZ)}) * ca) / den;
          float rr = (g.y + sT * frL.y) * ca + (${f(ZC_HZ)} + sT * frL.z) * sa;
          float xh = g.x + sT * frL.x;
          float pw = frPen + 0.12 * max(sT, 0.0);
          float frIn = step(0.0, sT) * smoothstep(${f(GAP2)} - pw, ${f(GAP2)} + pw, rr) * (1.0 - smoothstep(${f(CARD_TOP)} - pw, ${f(CARD_TOP)} + pw, rr)) * (1.0 - smoothstep(frHw - pw, frHw + pw, abs(xh)));
          frSh = max(frSh, frIn * ${f(L.leafShadow)});
        }
      }
      #endif
      col *= 1.0 - ${f(L.shadow)} * frSh * uFR * (1.0 - edge);
      // the hinge notch: where the pin clips into the card, at both ends of the split
      vec2 frNq = vec2(frHw - abs(g.x), abs(g.y) - ${f(GAP2)}) / vec2(${f(L.notch[0])}, ${f(L.notch[1])});
      float frNm = max(frNq.x, frNq.y);
      float frNaa = frPx / ${f(L.notch[0])} * 1.2 + 0.06;
      float frNotch = (1.0 - smoothstep(1.0 - frNaa, 1.0 + frNaa, frNm)) * frMid * uFR * (1.0 - edge);
      float frLip = (1.0 - smoothstep(0.0, 0.35, abs(frNm - 1.0))) * frNotch;
      col = mix(col, vec3(0.0016) + vec3(0.3, 0.29, 0.27) * dif * 0.5 * frLip, frNotch * 0.92);
      #ifdef CARDS
      // the mechanism (FLAP_MECH): the upper leaf's cut edge, and the contact shadow it drops on the card below
      float fmE = abs(g.y) - ${f(GAP2)};
      float fmV = ${MECH_VIS('frPx')};
      if(top){
        float fmB = 1.0 - smoothstep(${f(M.edgeH)} - frPx, ${f(M.edgeH)} + frPx, fmE);
        col = mix(col, (alb * 0.5 + vec3(0.105, 0.1, 0.094)) * dif * frGain, fmB * fmV * ${f(M.edge)});
      } else {
        col *= 1.0 - ${f(M.contact)} * (1.0 - smoothstep(0.0, ${f(M.edgeH * 3)}, fmE)) * fmV;
      }
      #endif
    }
`;

/** in the split, over the back plate's leak: the brass axle the leaves hang from */
const AXLE = /* glsl */ `
      {
        float fmPx = fwidth(vL.y);
        float fmV = ${MECH_VIS('fmPx')} * (1.0 - hot);
        float fmA = vL.y / ${f(M.axleR)};
        float fmAa = fmPx / ${f(M.axleR)};
        float fmCov = (1.0 - smoothstep(1.0 - fmAa, 1.0 + fmAa, abs(fmA))) * fmV;
        vec3 fmN = normalize(vec3(0.0, clamp(fmA, -1.0, 1.0), sqrt(max(1.0 - fmA * fmA, 0.0)) + 0.08));
        vec3 fmUp = normalize(vec3(0.0, 0.75, 0.66));
        float fmSp = pow(max(dot(fmN, normalize(fmUp + V)), 0.0), 36.0) + pow(max(dot(fmN, normalize(normalize(uFRKey) + V)), 0.0), 60.0);
        vec3 fmBrass = ${BRASS} * (dif * 0.9 + uHood * 0.6 * max(dot(fmN, fmUp), 0.0)) + vec3(1.0, 0.86, 0.6) * fmSp * (uHood * 2.2 + dif * 0.5) * ${f(M.axleSpec)};
        col = mix(col, fmBrass + col * ${f(1 - M.axleHide)}, fmCov);
      }
`;

/** the hinge pin: turned steel, a bright line along it from the hood above and one from the key */
const PIN = /* glsl */ `
      {
        vec3 frLp = normalize(uFRKey);
        float frPh = pow(max(dot(N, normalize(vec3(0.0, 0.75, 0.66))), 0.0), 22.0);
        float frPk = pow(max(dot(N, normalize(frLp + V)), 0.0), 48.0);
        float fmPb = ${MECH_VIS('fwidth(vL.y)')} * ${f(M.pinBrass)};
        vec3 frPin = mix(vec3(0.30, 0.29, 0.27), ${BRASS}, fmPb) * (dif * 0.9 + uHood * 0.3) + mix(vec3(0.86, 0.82, 0.74), vec3(1.0, 0.84, 0.56), fmPb) * uHood * frPh * 1.4 + uFRCol * frPk * 1.2 + spec * 1.6;
        col = mix(col, frPin, uFR);
      }
`;

interface Patch {
  name: string;
  hook: string;
  /** the new text: the hook stays in place unless `replace` is set */
  add: string;
  replace?: boolean;
  before?: boolean;
}

const PATCHES: Patch[] = [
  { name: 'uniforms', hook: 'uniform float uDim, uHalfW;', add: DECL },
  { name: 'wear', hook: 'vec3 alb = mix(flapA * (0.94 + 0.12 * h11(seed) + 0.05 * grain), inkA, ink);', add: WEAR, replace: true },
  { name: 'gain', hook: 'col = alb * dif;', add: 'col = alb * dif * frGain;', replace: true },
  { name: 'sheen', hook: 'col += (spec * 1.3 + sheen * 0.8) * gl * (0.25 + 0.75 * F);', add: SHEEN },
  { name: 'shadow', hook: 'col *= 1.0 - 0.55 * split * (1.0 - edge);', add: SHADOW },
  { name: 'pin', hook: 'col = vec3(0.03) * dif + spec * 0.8 + vec3(0.86, 0.82, 0.74) * uHood * 0.05;', add: PIN },
  { name: 'axle', hook: 'col += mix(uCher, vec3(1.0), 0.6) * hot * exp(-pow(vL.x / 0.035, 2.0)) * exp(-pow(vL.y / 0.0045, 2.0)) * 40.0;', add: AXLE },
  // the board's key (BOARD_KEY): the cool fill on the flaps, then the key's falloff on everything in the cell
  { name: 'bkflap', hook: 'col = alb * dif * frGain;', add: 'col = alb * (dif * frGain * bkG(vW) + uBKFill * (1.0 - bkS(vW)) * uBK);', replace: true },
  { name: 'bkink', hook: 'col += emit * ink + inkA * ink * uInkLum;', add: 'col += emit * ink + inkA * ink * uInkLum * bkG(vW);', replace: true },
  { name: 'bkbezel', hook: 'col *= uDim;', add: '\n    #ifdef HOUSING\n    if(vPart < 0.5 || vPart >= 1.5) col *= bkG(vW);\n    #endif\n    col *= uDim;', replace: true },
];

/** `?flapreal=0` shows the board as it was (the before of every pair) */
const OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('flapreal') === '0';

/** make a board's flaps real. Call it after board.mirror(), so the floor's reflection gets the same flaps */
export function realFlaps(board: FlapBoard) {
  if (OFF) return;
  for (const m of board.mats) {
    if (m.uniforms.uFR) continue;
    let fs = m.fragmentShader;
    for (const p of PATCHES) {
      if (!fs.includes(p.hook)) {
        console.error(`ec-flapreal: patch ${p.name} not found`);
        continue;
      }
      fs = fs.replace(p.hook, p.replace ? p.add : p.hook + p.add);
    }
    m.fragmentShader = fs;
    Object.assign(m.uniforms, U);
    m.needsUpdate = true;
  }
}
