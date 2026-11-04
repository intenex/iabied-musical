import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { ART, FORECAST_LENS, ROW_BAND, drawBack, forecastRow, drawBootMark, drawFront, drawMark, drawSigilMask, type BackArt, type CardBack, type CardFront, type GodKey } from './cards-art.ts';
import { CARDS_LIGHT, LIGHT_GLSL } from './cards-light.ts';
import { GRIP, HAND_POSES, Hand, mixPose, mixPoseDigits, nudgePose, type HandKind, type HandOpts, type HandPose, type HandPoseName, type HandState } from './cards-hand.ts';
import { curveV3, easeIO, hold, minJerk, stagger, type Frame } from '../kit/motion.ts';
import { boxOf, frameVel, gripForHeld, gripLocal, handForGrip, holdOffset, type Allow, type Box, type Grip } from '../kit/contact.ts';
import { loadFonts } from '../../motion/fonts.ts';

/**
 * THE CARDS (No. 02 "And Yet"): the objection card, the wax seal, the AND YET
 * stamp and the hands. Owned by builder C; used by A (outro), B (pre-chorus),
 * C (choruses) and E (bridge). Stable API below; it only grows.
 *
 * ── Units and frames ──────────────────────────────────────────────────────
 *   Card units: a card is CARD.w × CARD.h = 0.6 × 1.0 (tarot proportions),
 *   CARD.t thick. Everything here is sized against it (hand ≈ 1.7 long,
 *   stamp die 0.5 wide, seal ⌀ 0.2). Fit it to your world by scaling the
 *   objects' `group` (e.g. card.group.scale.setScalar(0.12) for a 12 cm card
 *   in a metre world). Hands accept any rigid + uniform-scale transform.
 *   Table frame: the table is the XZ plane, +Y up. A card at rest lies face
 *   up in XZ, its art's top toward -Z (readable from a camera at +Z).
 *
 * ── Setup (async, ~1 s for a dozen cards) ────────────────────────────────
 *   await cardsReady()                  fonts loaded (call once before building)
 *
 * ── ObjectionCard ────────────────────────────────────────────────────────
 *   new ObjectionCard(front: CardFront, back: CardBack, opts?)
 *     front = { god, title?, lines[], accent?, foot?, rows? }
 *       god: 'tiger'|'redwood'|'scorpion'|'whale'|'bacteria'|'smallpox'|'ape'|'human'|'ai'
 *       (picks sigil, enamel colour, wax). lines: the taunt, one entry per
 *       line, big. rows: an inventory card instead ("CLAWS|0", "BRAIN|✓"),
 *       revealed row by row with set({ rows }).
 *     back = { art, title?, label, sub?, rows? }   art: BackArt (see cards-art.ts):
 *       'tools'|'houses'|'medicine'|'moon'|'cascade'|'eradicated'|'wiring'|
 *       'stamp'|'growth'|'hand'|'forecasts'|'inventory'|'blank'
 *     opts = { backGlow?: Cherenkov answer colour on the back (ch3 cards) }
 *   card.group                          add to your scene and scale it to your world
 *                                       (card.group.scale.setScalar(0.3)); set() moves it
 *   card.set(p: Partial<CardPose>)      call every sub-frame (pure function of time):
 *       pos (where it rests, in the group's PARENT space, e.g. world metres),
 *       offset (flight/skid offset from pos, CARD units), yaw, flip (0 face up
 *       → 1 back up, over the long edge), lift (card units), tiltX, tiltZ,
 *       bend, scale (relative), glow (back emission), bars + barEdge (the
 *       'forecasts' back: each bar's fill 0..1, default FORECAST_LENS; rows reveals its
 *       three rows one by one), rows (inventory
 *       rows shown, fractional = the next one fading in), dim (0..1 darken),
 *       ink / inkBack: { amount, spread, uv, rot, size, kind } the stamp's
 *       impression on the front / back ('andyet' gold ink, 'light' blue
 *       burn, 'boot' a Moon bootprint).
 *   card.sealAnchor                     where a wax seal sits (lower right, on the face)
 *   card.faceUp()                       true when the front is up (by flip)
 *   Motion helpers (pure, return Partial<CardPose> to merge):
 *     slapMotion(t, tLand, rest, o?)    flies in from o.from (card units), slaps down at tLand, skids
 *     flipMotion(t, tFlip, o?)          hop + flip over (dur 0.34 s), lands back up
 *     hoverMotion(t, amt)               a gentle float above the table
 *     jumpMotion(t, tHit, amt)          jolts when a stamp slams nearby
 *     pileSlot(i, o?)                   a messy pile around o.center: { pos, offset, yaw, lift }
 *
 * ── WaxSeal ──────────────────────────────────────────────────────────────
 *   new WaxSeal(god)                    per-god colour (GODS[god].wax) and sigil relief
 *   seal.group                          parent to card.sealAnchor (or anywhere)
 *   seal.set({ press, glint, scale })   press 0 = a molten drop above, 0.35 = splat,
 *                                       1 = pressed flat with the sigil; glint 0..1
 *   sealMotion(t, tPress)               { press, glint } for a press landing at tPress
 *
 * ── AndYetStamp ──────────────────────────────────────────────────────────
 *   new AndYetStamp({ variant: 'brass' | 'light', die?: 'AND YET' })
 *     brass: heavy turned handle, brass block, raised mirrored AND YET die,
 *            the words also engraved readable on the block's front
 *     light: the same stamp made of Cherenkov light (ch3, the new player)
 *   stamp.group                         origin = the centre of the die face (the contact point)
 *   stamp.gripAnchor                    parent a Hand here (identity) in pose 'grip'
 *   stamp.set({ pos, yaw, tiltX, tiltZ, squash, glow, inked, time, scale, opacity })
 *                                       (set() shows/hides the group by opacity: hide it with
 *                                       opacity 0, not group.visible, or the next set() undoes it)
 *   slamMotion(t, tSlam, o?)            { height, squash, tiltX, flare, kick, shake, inked,
 *                                         spread, after }: the slam: rise (anticipation),
 *                                       drop, squash, hold, lift. flare/kick/shake are the
 *                                       candle-flare and camera cues (0..1 impulses).
 *   inkMotion(t, tSlam)                 { amount, spread } for the impression on the card
 *
 * ── Hands ────────────────────────────────────────────────────────────────
 *   new Hand(kind: 'ape'|'human'|'light'|'god', opts?: { mirror?, tint?, lines? })
 *     ape: umber engraved skin, 4 gold rings (signet on the index), velvet sleeve
 *     human: pale engraved skin, white shirt cuff, jacket sleeve (ch3 skeptics)
 *     light: a hand of glowing Cherenkov threads, arm dissolving (the new player)
 *     god: porcelain in a tint (the other gods, optional)
 *   hand.group   wrist at origin, fingers +Z, back of hand +Y, thumb -X (right hand)
 *   hand.set({ pose, time?, glow?, opacity? })   every sub-frame
 *   HAND_POSES: rest, grip, slap, tap, point, pinch, fist, splay
 *   mixPose(a, b, k)                    blend two poses
 *   GRIP                                where the handle sits in 'grip' (hand local)
 *   hand.tip(i)                         fingertip world position (0 index .. 3 pinky, 4 thumb)
 *
 * ── Light ────────────────────────────────────────────────────────────────
 *   CARDS_LIGHT.set({ keyDir, keyCol, rimDir, rimCol, candles, candleElev,
 *                     candleAmt, candleCol, flare, blue, time })
 *     one rig for every material here. flare = the AND YET candle flare;
 *     blue = the ch3 drain (gold → Cherenkov). CARDS_LIGHT.reset() restores it.
 *   GODS[god]                           { enamel, wax } colours (linear rgb)
 *   blobShadow()                        a soft contact shadow quad (lay it on the table)
 *   markDecal(kind?)                    the AND YET impression as a flat additive quad you can lay
 *                                       on any surface (e.g. the board): kind 'light' (blue) | 'gold';
 *                                       2 × 1 units (scale it); set .material.uniforms.uAmt (0..1)
 */

export { CARDS_LIGHT, GRIP, HAND_POSES, Hand, mixPose, mixPoseDigits, nudgePose, FORECAST_LENS };
export type { BackArt, CardBack, CardFront, GodKey, HandKind, HandOpts, HandPose, HandPoseName, HandState };

export const CARD = { w: 0.6, h: 1.0, t: 0.012 };

/** heraldic colours (linear rgb): the card's enamel and the seal's wax */
export const GODS: Record<GodKey, { enamel: [number, number, number]; wax: [number, number, number] }> = {
  tiger: { enamel: [1.0, 0.42, 0.06], wax: [0.62, 0.16, 0.02] },
  redwood: { enamel: [0.42, 0.62, 0.22], wax: [0.2, 0.26, 0.06] },
  scorpion: { enamel: [0.45, 0.95, 0.18], wax: [0.12, 0.32, 0.04] },
  whale: { enamel: [0.2, 0.42, 1.0], wax: [0.02, 0.07, 0.3] },
  bacteria: { enamel: [0.12, 0.85, 0.72], wax: [0.02, 0.26, 0.22] },
  smallpox: { enamel: [0.85, 0.66, 0.16], wax: [0.36, 0.25, 0.04] },
  ape: { enamel: [1.0, 0.72, 0.28], wax: [0.55, 0.32, 0.06] },
  human: { enamel: [0.86, 0.84, 0.8], wax: [0.28, 0.03, 0.03] },
  ai: { enamel: [0.24, 0.48, 1.0], wax: [0.05, 0.12, 0.45] },
};

let fontsP: Promise<void> | null = null;
/** wait for the fonts the card art uses (call before building cards) */
export function cardsReady() {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(
      ['900 100px "Big Shoulders Display"', '700 100px "Big Shoulders Display"', '500 40px "Martian Mono"'].map((f) => document.fonts.load(f)),
    );
  })();
  return fontsP;
}

const tex = (cv: HTMLCanvasElement, srgb = false) => {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  return t;
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const easeOut3 = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// shared marks (the stamp's impressions), built once
let MARKS: Record<'andyet' | 'light' | 'boot', THREE.Texture> | null = null;
let markText = 'AND YET';
function marks() {
  if (!MARKS) {
    const ay = tex(drawMark(markText));
    MARKS = { andyet: ay, light: ay, boot: tex(drawBootMark()) };
  }
  return MARKS;
}

/* ================================================================== the card */
export interface InkState {
  /** 0..1 how much ink has landed */
  amount: number;
  /** 0..1 how far it has spread/bled */
  spread?: number;
  /** centre on the face in uv (0..1, origin bottom-left of the art) */
  uv?: [number, number];
  rot?: number;
  /** width of the mark in card widths (default 0.86) */
  size?: number;
  kind?: 'andyet' | 'light' | 'boot';
}

export interface CardPose {
  /** where the card rests, in the group's PARENT space (e.g. world metres on the gods' table) */
  pos: THREE.Vector3Like;
  /** a flight/skid offset from pos in CARD units (parent axes; scaled with the group) */
  offset: THREE.Vector3Like;
  yaw: number;
  /** 0 face up .. 1 back up */
  flip: number;
  /** extra height above the table */
  lift: number;
  tiltX: number;
  tiltZ: number;
  /** curl along the length during a flip or slap (+ arches the middle up) */
  bend: number;
  scale: number;
  /** emission of the back's answer colour (ch3) */
  glow: number;
  /** emission of the front's enamel (a god's card catching fire light) */
  frontGlow: number;
  /** inventory rows shown (fractional = the next fading in) */
  rows: number;
  /** the forecasts back: each bar's fill length, 0..1 of its track (default FORECAST_LENS) */
  bars: [number, number, number];
  /** 0..1 a bright edge at the bars' ends (while they move) */
  barEdge: number;
  /** 0..1 darken (cards in the background) */
  dim: number;
  ink: InkState;
  inkBack: InkState;
}

const defaultPose = (): CardPose => ({
  pos: { x: 0, y: 0, z: 0 },
  offset: { x: 0, y: 0, z: 0 },
  yaw: 0,
  flip: 0,
  lift: 0,
  tiltX: 0,
  tiltZ: 0,
  bend: 0,
  scale: 1,
  glow: 0,
  frontGlow: 0,
  rows: 99,
  bars: [...FORECAST_LENS],
  barEdge: 0,
  dim: 0,
  ink: { amount: 0 },
  inkBack: { amount: 0 },
});

const CARD_VERT = /* glsl */ `
uniform float uBend; uniform float uSide;
varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying vec3 vL;
void main(){
  vUv = uv;
  vec3 p = position;
  // bend along the card's length (local z), arching up in the middle
  float zz = p.z / ${(CARD.h / 2).toFixed(3)};
  p.y += uBend * (1.0 - zz*zz) * 0.12;
  vec3 n = normal;
  n = normalize(n + vec3(0.0, 0.0, uBend * zz * 0.24 * sign(n.y + 1e-4)));
  vL = p;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const CARD_FRAG = /* glsl */ `
uniform sampler2D uArt; uniform sampler2D uMark;
uniform float uSide;        // 1 front (dark obsidian), -1 back (bone paper), 0 edge
uniform vec3 uEnamel; uniform vec3 uAnswer; uniform float uGlow; uniform float uFrontGlow;
uniform float uRows; uniform vec4 uRowBand[8]; uniform float uNRows;
uniform vec4 uBarRect[3]; uniform vec3 uBarLen; uniform float uNBars; uniform float uBarEdge;
uniform float uDim;
uniform vec4 uInk; uniform vec4 uInkX;   // amount, spread, kind, size | uv.x, uv.y, rot, -
uniform float uTime;
varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying vec3 vL;
${NOISE}
${LIGHT_GLSL}
void main(){
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vW);
  if(dot(n, v) < 0.0) n = -n;
  vec3 K = keyCol();
  float dif = clamp(dot(n, uKeyDir), 0.0, 1.0);
  float wrap = clamp(dot(n, uKeyDir)*0.5 + 0.5, 0.0, 1.0);
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float F = 0.04 + 0.96*pow(max(1.0 - ndv, 0.0), 5.0);
  vec3 R = reflect(-v, n);
  vec2 uv = vUv;
  vec3 col;
  if(abs(uSide) < 0.5){
    // the gilded edge
    vec3 gold = vec3(1.0, 0.7, 0.3);
    col = cardsEnv(R) * gold * 1.4 + gold * K * 0.06 * dif;
    gl_FragColor = vec4(col * (1.0 - 0.85*uDim), 1.0);
    return;
  }
  // rounded corners
  vec2 c = abs(uv - 0.5) * vec2(${CARD.w.toFixed(3)}, ${CARD.h.toFixed(3)});
  vec2 cr = c - vec2(${(CARD.w / 2 - 0.035).toFixed(3)}, ${(CARD.h / 2 - 0.035).toFixed(3)});
  if(cr.x > 0.0 && cr.y > 0.0 && length(cr) > 0.035) discard;
  vec3 m = texture2D(uArt, uv).rgb;
  // inventory rows: hide rows not yet revealed (ink and accent only)
  float rowHide = 0.0;
  for(int i = 0; i < 8; i++){
    if(float(i) >= uNRows) break;
    vec4 bnd = uRowBand[i];
    float inBand = step(bnd.x, 1.0 - uv.y) * step(1.0 - uv.y, bnd.y);
    float shown = clamp(uRows - float(i), 0.0, 1.0);
    rowHide = max(rowHide, inBand * (1.0 - shown));
  }
  m.r *= 1.0 - rowHide; m.b *= 1.0 - rowHide;
  // emboss: foil and ink are pressed into the stock
  vec2 px = vec2(1.0/${ART.w.toFixed(1)}, 1.0/${ART.h.toFixed(1)}) * 1.5;
  float hR = texture2D(uArt, uv + vec2(px.x, 0.0)).g - texture2D(uArt, uv - vec2(px.x, 0.0)).g;
  float hU = texture2D(uArt, uv + vec2(0.0, px.y)).g - texture2D(uArt, uv - vec2(0.0, px.y)).g;
  vec3 tX = normalize(cross(n, vec3(0.0, 0.0, 1.0)) + vec3(1e-4, 0.0, 0.0));
  vec3 tY = cross(n, tX);
  vec3 nf = normalize(n - (tX * hR + tY * hU) * 0.6 * uSide);
  float difF = clamp(dot(nf, uKeyDir), 0.0, 1.0);
  vec3 Rf = reflect(-v, nf);
  // foil: polished gold with a little brushed grain
  vec3 gold = vec3(1.0, 0.71, 0.3);
  float grain = 0.85 + 0.15*vnoise(vec3(uv*vec2(600.0, 40.0), 1.0));
  vec3 foil = (cardsEnv(Rf) * 1.5 + K * pow(clamp(dot(nf, normalize(uKeyDir + v)), 0.0, 1.0), 90.0) * 0.6) * gold * grain + gold * K * 0.04 * difF;
  if(uSide > 0.0){
    // FRONT: obsidian lacquer, bone engraving, enamel accent, gold foil
    vec3 base = vec3(0.006, 0.0065, 0.008) * (0.4 + 0.6*wrap) * K * 0.5;
    base += cardsEnv(R) * F * 0.55;
    vec3 bone = vec3(0.93, 0.89, 0.82) * (K * (0.05 + 0.34*dif) + 0.025);
    vec3 enamel = uEnamel * (K * (0.04 + 0.26*dif) + 0.05) + cardsEnv(R) * F * 0.4 + uEnamel * uFrontGlow;
    col = base;
    col = mix(col, enamel, m.b);
    col = mix(col, bone, m.r * (1.0 - 0.5*m.b));
    col = mix(col, foil, m.g);
  } else {
    // BACK: bone paper, black ink, the answer colour, gold foil
    float fib = vnoise(vec3(uv*vec2(90.0, 150.0), 3.0))*0.05 + vnoise(vec3(uv*vec2(500.0, 800.0), 4.0))*0.03;
    vec3 paper = vec3(0.84, 0.78, 0.66) * (0.97 - fib);
    vec3 lit = K * (0.045 + 0.22*dif) + vec3(0.015);
    vec3 inkC = vec3(0.012, 0.01, 0.01);
    col = paper * lit;
    col += cardsEnv(R) * F * 0.25;
    col = mix(col, uAnswer * lit * 0.9 + uAnswer * uGlow * 1.6, m.b);
    col = mix(col, inkC * lit + cardsEnv(R) * F * 0.4, m.r * (1.0 - 0.6*m.b*step(0.01, uGlow)));
    // ch3: the engraving itself glows (the answer is made of light)
    col += uAnswer * m.r * uGlow * 0.5;
    // shader-filled bars (the forecasts back): engraved hatching, the last bar in the answer colour,
    // a bright edge where the bar's end is moving
    for(int i = 0; i < 3; i++){
      if(float(i) >= uNBars) break;
      vec4 rb = uBarRect[i];
      float dn = 1.0 - uv.y;
      if(dn > rb.y && dn < rb.w && uv.x > rb.x){
        float bl = i == 0 ? uBarLen.x : (i == 1 ? uBarLen.y : uBarLen.z);
        float xe = rb.x + (rb.z - rb.x) * bl;
        float inside = (1.0 - smoothstep(xe - 0.002, xe + 0.002, uv.x)) * step(0.0005, bl);
        float hatch = step(0.45, fract((uv.x * ${ART.w.toFixed(1)} + dn * ${ART.h.toFixed(1)}) / 10.0));
        vec3 fillC = i == 2 ? uAnswer * (lit * 1.4 + 0.35 + uGlow * 1.8) : mix(paper * lit, inkC * lit, 0.6 + 0.4 * hatch);
        col = mix(col, fillC, inside);
        col += uAnswer * (0.6 + 2.5 * uGlow) * exp(-abs(uv.x - xe) * 900.0) * uBarEdge * step(0.0005, bl);
      }
    }
    col = mix(col, foil, m.g);
  }
  // the stamp's impression
  if(uInk.x > 0.001){
    vec2 q = (uv - uInkX.xy) * vec2(${CARD.w.toFixed(3)}, ${CARD.h.toFixed(3)});
    float cs = cos(uInkX.z), sn = sin(uInkX.z);
    q = mat2(cs, -sn, sn, cs) * q;
    float wid = uInk.w * ${CARD.w.toFixed(3)};
    vec2 muv = q / vec2(wid, wid * 0.5) + 0.5;
    float kind = uInk.z;
    if(kind > 1.5) muv = q / vec2(wid * 0.55, wid * 0.55) + 0.5;
    float mk = 0.0;
    if(muv.x > -0.1 && muv.x < 1.1 && muv.y > -0.1 && muv.y < 1.1){
      // spread: the ink bleeds outward (a blurrier, wider sample) as it lands
      float bl = 0.004 + 0.012*uInk.y;
      mk = texture2D(uMark, muv).r * 0.5
         + texture2D(uMark, muv + vec2(bl, 0.0)).r * 0.125 + texture2D(uMark, muv - vec2(bl, 0.0)).r * 0.125
         + texture2D(uMark, muv + vec2(0.0, bl*2.0)).r * 0.125 + texture2D(uMark, muv - vec2(0.0, bl*2.0)).r * 0.125;
      mk = smoothstep(0.25 - 0.15*uInk.y, 0.6, mk);
      if(muv.x < 0.0 || muv.x > 1.0 || muv.y < 0.0 || muv.y > 1.0) mk = 0.0;
    }
    // rubber grain and pressure
    float gr = 0.7 + 0.3*smoothstep(0.2, 0.6, vnoise(vec3(q*70.0, 7.0)));
    mk *= gr * uInk.x;
    if(kind < 0.5){
      // AND YET: a deep gold-oxblood ink that catches the light
      vec3 inkCol = vec3(0.62, 0.12, 0.03) * (K * (0.1 + 0.5*difF) + 0.03) + cardsEnv(Rf) * F * 0.6 * vec3(1.0, 0.6, 0.3);
      col = mix(col, inkCol, mk * 0.94);
    } else if(kind < 1.5){
      // the light stamp: a Cherenkov burn
      col = mix(col, col * 0.3, mk * 0.5);
      col += vec3(0.24, 0.48, 1.0) * mk * (1.5 + 3.0 * (1.0 - uInk.y));
    } else {
      // a bootprint pressed into the paper (darker, embossed)
      col = mix(col, col * 0.35, mk);
    }
  }
  col *= 1.0 - 0.85*uDim;
  gl_FragColor = vec4(col, 1.0);
}`;

/** a rounded-rect outline strip (the card's gilded edge), centred, in XZ */
function edgeGeometry(w: number, h: number, t: number, r: number, segs = 10) {
  const pts: THREE.Vector2[] = [];
  const corners: [number, number, number][] = [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, Math.PI / 2],
    [-w / 2 + r, -h / 2 + r, Math.PI],
    [w / 2 - r, -h / 2 + r, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0] of corners) for (let i = 0; i <= segs; i++) {
    const a = a0 + (i / segs) * (Math.PI / 2);
    pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const o = pts[(i - 1 + pts.length) % pts.length];
    const tx = q.x - o.x;
    const ty = q.y - o.y;
    const l = Math.hypot(tx, ty) || 1;
    const nx = ty / l;
    const nz = -tx / l;
    for (const y of [-t / 2, t / 2]) {
      pos.push(p.x, y, -p.y);
      nor.push(nx, 0, -nz);
      uvs.push(i / pts.length, y > 0 ? 1 : 0);
    }
  });
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = ((i + 1) % n) * 2;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

const ROW_TOP = ROW_BAND.top;
const ROW_BOTTOM = ROW_BAND.bottom;

export class ObjectionCard {
  readonly group = new THREE.Group();
  /** pose this inner group (set() does) */
  readonly body = new THREE.Group();
  readonly sealAnchor = new THREE.Object3D();
  readonly front: THREE.Mesh;
  readonly back: THREE.Mesh;
  readonly edge: THREE.Mesh;
  private mats: THREE.ShaderMaterial[] = [];
  private P: CardPose = defaultPose();
  constructor(readonly frontSpec: CardFront, readonly backSpec: CardBack, opts: { backGlow?: boolean; answer?: [number, number, number] } = {}) {
    const frontArt = tex(drawFront(frontSpec));
    const backArt = tex(drawBack(backSpec));
    const M = marks();
    const enamel = GODS[frontSpec.god].enamel;
    const answer = opts.answer ?? (opts.backGlow ? [0.24, 0.48, 1.0] : [0.85, 0.32, 0.06]);
    const nRows = frontSpec.rows?.length ?? 0;
    const bands = Array.from({ length: 8 }, (_, i) => {
      if (i >= nRows) return new THREE.Vector4();
      const rh = (ROW_BOTTOM - ROW_TOP) / nRows;
      return new THREE.Vector4(ROW_TOP + rh * i, ROW_TOP + rh * (i + 1), 0, 0);
    });
    // the forecasts back: three row bands (revealed by rows) and three shader-filled bars
    const fc = backSpec.art === 'forecasts';
    const nb = fc ? Math.min(3, backSpec.rows?.length ?? 0) : 0;
    const backBands = Array.from({ length: 8 }, (_, i) => {
      if (i >= nb) return new THREE.Vector4();
      const R = forecastRow(i);
      return new THREE.Vector4(R.top / ART.h, R.bottom / ART.h, 0, 0);
    });
    const barRects = Array.from({ length: 3 }, (_, i) => {
      const R = forecastRow(i);
      return new THREE.Vector4(R.x0 / ART.w, R.barTop / ART.h, R.x1 / ART.w, R.barBottom / ART.h);
    });
    const mk = (side: number, art: THREE.Texture | null) => {
      const m = new THREE.ShaderMaterial({
        vertexShader: CARD_VERT,
        fragmentShader: CARD_FRAG,
        uniforms: {
          ...CARDS_LIGHT.uniforms,
          uArt: { value: art },
          uMark: { value: M.andyet },
          uSide: { value: side },
          uBend: { value: 0 },
          uEnamel: { value: new THREE.Vector3(...enamel) },
          uAnswer: { value: new THREE.Vector3(...answer) },
          uGlow: { value: 0 },
          uFrontGlow: { value: 0 },
          uRows: { value: 99 },
          uRowBand: { value: side > 0 ? bands : backBands },
          uNRows: { value: side > 0 ? nRows : side < 0 ? nb : 0 },
          uBarRect: { value: barRects },
          uBarLen: { value: new THREE.Vector3(...FORECAST_LENS) },
          uNBars: { value: side < 0 ? nb : 0 },
          uBarEdge: { value: 0 },
          uDim: { value: 0 },
          uInk: { value: new THREE.Vector4() },
          uInkX: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
          uTime: { value: 0 },
        },
        side: side === 0 ? THREE.DoubleSide : THREE.FrontSide,
      });
      this.mats.push(m);
      return m;
    };
    const t = CARD.t;
    const fg = new THREE.PlaneGeometry(CARD.w, CARD.h, 2, 24);
    fg.rotateX(-Math.PI / 2);
    fg.translate(0, t / 2, 0);
    this.front = new THREE.Mesh(fg, mk(1, frontArt));
    // the back faces -Y; after a flip over the long (z) edge it reads upright
    const bg = new THREE.PlaneGeometry(CARD.w, CARD.h, 2, 24);
    bg.rotateX(Math.PI / 2);
    bg.rotateY(Math.PI);
    bg.translate(0, -t / 2, 0);
    this.back = new THREE.Mesh(bg, mk(-1, backArt));
    this.edge = new THREE.Mesh(edgeGeometry(CARD.w, CARD.h, t, 0.035), mk(0, null));
    for (const m of [this.front, this.back, this.edge]) {
      m.frustumCulled = false;
      this.body.add(m);
    }
    this.sealAnchor.position.set(CARD.w * 0.28, t / 2, CARD.h * 0.38);
    this.body.add(this.sealAnchor);
    this.group.add(this.body);
  }

  faceUp() {
    return this.P.flip < 0.5;
  }

  /** pose the card (any subset; unspecified fields keep their last value) */
  set(p: Partial<CardPose>) {
    const P = Object.assign(this.P, p);
    const b = this.body;
    const f = P.flip;
    // flipping over the long edge: the card rolls about z, rising so its edge clears the table
    const roll = Math.PI * f;
    const clear = Math.abs(Math.sin(roll)) * (CARD.w / 2) + CARD.t / 2;
    // pos places the group in its PARENT's space; lift, offset and the flip's clearance are card
    // units inside the group (so a scaled group scales the card's motion, never its position)
    this.group.position.set(P.pos.x, P.pos.y, P.pos.z);
    b.position.set(P.offset.x, P.offset.y + P.lift + clear * P.scale, P.offset.z);
    b.rotation.set(0, 0, 0);
    b.quaternion
      .setFromAxisAngle(new THREE.Vector3(0, 1, 0), P.yaw)
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(P.tiltX, 0, P.tiltZ)))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
    b.scale.setScalar(P.scale);
    for (const m of this.mats) {
      const u = m.uniforms;
      u.uBend.value = P.bend;
      u.uGlow.value = P.glow;
      u.uFrontGlow.value = P.frontGlow;
      u.uRows.value = P.rows;
      u.uBarLen.value.set(P.bars[0], P.bars[1], P.bars[2]);
      u.uBarEdge.value = P.barEdge;
      u.uDim.value = P.dim;
      const side = u.uSide.value as number;
      const ink = side > 0 ? P.ink : P.inkBack;
      const M = marks();
      const kind = ink.kind ?? 'andyet';
      u.uMark.value = M[kind];
      u.uInk.value.set(ink.amount, ink.spread ?? 1, kind === 'andyet' ? 0 : kind === 'light' ? 1 : 2, ink.size ?? 0.86);
      u.uInkX.value.set(ink.uv?.[0] ?? 0.5, ink.uv?.[1] ?? 0.5, ink.rot ?? 0, 0);
    }
  }

  /** world position of a point on the card face (u, v in 0..1 of the art, v up), front side */
  facePoint(u: number, v: number) {
    const p = new THREE.Vector3((u - 0.5) * CARD.w, CARD.t / 2, (0.5 - v) * CARD.h);
    this.group.updateMatrixWorld(true);
    return p.applyMatrix4(this.body.matrixWorld);
  }

  /** world centre of the card */
  center() {
    this.group.updateMatrixWorld(true);
    return new THREE.Vector3().setFromMatrixPosition(this.body.matrixWorld);
  }
}

/* ------------------------------------------------------------------ card motion */
export interface Rest {
  pos: THREE.Vector3Like;
  yaw: number;
}

/**
 * A slap: the card flies in from `from` (default up and toward the camera),
 * slaps flat at tLand (a bend wobble, a short skid on along the flight), and
 * settles. Returns pos/offset/yaw/lift/tilt/bend. NO HAND: for a card a hand
 * delivers, use dealMotion() (the hand holds it, lets go, it lands).
 *
 * Units (r2 note): `from` and `skid` go into `offset`, which is in the card
 * GROUP's local units. They are card units only when the group carries the
 * scale (card.group.scale.setScalar(s), set({ scale: 1 }), as the chorus rig
 * does); when you scale through set({ scale }) instead (v1, the bridge), they
 * are parent units (metres): skid 0.12 is then 12 cm, not 0.12 of a card.
 * Kept as is so existing shots don't move; dealMotion takes its distances in
 * metres and the skid in card units explicitly.
 */
export function slapMotion(t: number, tLand: number, rest: Rest, o: { from?: THREE.Vector3Like; dur?: number; spin?: number; skid?: number } = {}): Partial<CardPose> {
  const dur = o.dur ?? 0.26;
  const from = o.from ?? { x: 0.6, y: 3.2, z: 2.4 };
  const spin = o.spin ?? 0.5;
  const skid = o.skid ?? 0.12;
  const pos = rest.pos;
  if (t < tLand - dur) return { pos, offset: { x: from.x, y: from.y, z: from.z }, yaw: rest.yaw + spin, lift: 0, tiltX: -0.5, tiltZ: 0, bend: 0 };
  if (t < tLand) {
    const u = seg(t, tLand - dur, tLand);
    const e = u * u;
    return {
      pos,
      offset: { x: from.x * (1 - e), y: from.y * (1 - e), z: from.z * (1 - e) },
      yaw: rest.yaw + spin * (1 - e),
      lift: 0,
      tiltX: -0.5 * (1 - e),
      tiltZ: 0.1 * (1 - u),
      bend: -0.25 * u,
    };
  }
  const l = Math.hypot(from.x, from.z);
  const st = slapSettle(t, tLand, l > 1e-6 ? -from.x / l : 0, l > 1e-6 ? -from.z / l : 0, skid);
  return { pos, offset: st.offset, yaw: rest.yaw, lift: 0, tiltX: 0, tiltZ: 0, bend: st.bend };
}

/**
 * after a card slaps down at tLand: a short skid of `skid` along (dx, dz) (in
 * whatever units the caller's offset uses) over 0.12 s, and the bend wobble
 */
export function slapSettle(t: number, tLand: number, dx: number, dz: number, skid: number) {
  const a = Math.max(0, t - tLand);
  const sk = skid * easeOut3(a / 0.12);
  return { offset: { x: dx * sk, y: 0, z: dz * sk }, bend: t < tLand ? 0 : 0.35 * Math.exp(-a / 0.06) * Math.cos(a * 60), skid: sk };
}

/** a flip at tFlip: a hop, a roll over the long edge, a slap down (back up). dir ±1 */
export function flipMotion(t: number, tFlip: number, o: { dur?: number; hop?: number; dir?: number; from?: number } = {}): Partial<CardPose> {
  const dur = o.dur ?? 0.34;
  const hop = o.hop ?? 0.35;
  const from = o.from ?? 0;
  if (t <= tFlip) return { flip: from, bend: 0 };
  const u = seg(t, tFlip, tFlip + dur);
  const e = easeInOut(u);
  const after = t - tFlip - dur;
  return {
    flip: from + (1 - from) * e,
    lift: hop * Math.sin(Math.PI * u) * (1 - u * 0.3),
    bend: u < 1 ? 0.5 * Math.sin(Math.PI * u) : 0.3 * Math.exp(-after / 0.05) * Math.cos(after * 70),
    tiltX: 0.12 * Math.sin(Math.PI * u) * (o.dir ?? 1),
  };
}

/** a gentle float (cards hovering in the air) */
export function hoverMotion(t: number, amt = 1, seed = 0): Partial<CardPose> {
  return {
    lift: amt * (0.25 + 0.04 * Math.sin(t * 1.3 + seed * 2.1)),
    tiltX: amt * 0.05 * Math.sin(t * 0.9 + seed),
    tiltZ: amt * 0.06 * Math.sin(t * 1.1 + seed * 1.7),
  };
}

/** a jolt when a stamp slams nearby (amt scales; falls off with your own distance) */
export function jumpMotion(t: number, tHit: number, amt = 1): Partial<CardPose> {
  if (t < tHit) return { lift: 0, tiltX: 0, tiltZ: 0 };
  const a = t - tHit;
  const up = Math.max(0, Math.sin(Math.min(Math.PI, a * 14))) * Math.exp(-a * 3) * 0.12 * amt;
  return { lift: up, tiltX: 0.08 * amt * Math.sin(a * 30) * Math.exp(-a * 8), tiltZ: 0.06 * amt * Math.cos(a * 26) * Math.exp(-a * 8) };
}

/** a messy pile around `center` (parent space): offset (card units), yaw and lift for card i (stacked upward) */
export function pileSlot(i: number, o: { center?: THREE.Vector3Like; spread?: number; seed?: number } = {}): Rest & { offset: THREE.Vector3Like; lift: number } {
  const c = o.center ?? { x: 0, y: 0, z: 0 };
  const s = o.spread ?? 0.45;
  const k = i + (o.seed ?? 0) * 13.7;
  return {
    pos: { x: c.x, y: c.y, z: c.z },
    offset: { x: (h1(k * 1.3) - 0.5) * s * 2, y: 0, z: (h1(k * 2.7) - 0.5) * s * 1.6 },
    yaw: (h1(k * 3.1) - 0.5) * 0.9,
    lift: i * CARD.t * 1.15,
  };
}

/* ------------------------------------------------------------------ a card a hand deals (r2) */

/**
 * the CardPose that puts the card's body (its centre, mid-thickness) at a
 * world Frame, face up (flip 0). poseScale = the `scale` you pass to set(): 1
 * when the card's group carries its scale (the chorus rig), the card's metres
 * per card unit when you scale through set({ scale }) (pre, v1).
 */
export function cardPoseFromFrame(f: Frame, poseScale = 1): Partial<CardPose> {
  const e = new THREE.Euler().setFromQuaternion(f.quat, 'YXZ');
  return { pos: { x: f.pos.x, y: f.pos.y, z: f.pos.z }, offset: { x: 0, y: -(CARD.t / 2) * poseScale, z: 0 }, lift: 0, flip: 0, yaw: e.y, tiltX: e.x, tiltZ: e.z };
}

/** the card's slab as a box for the contact probe (kit/contact.ts), padded for its current bend */
export function cardBox(card: ObjectionCard, name = 'card'): Box {
  const b = boxOf(card.body, { x: CARD.w, y: CARD.t, z: CARD.h }, name);
  const bend = (card.front.material as THREE.ShaderMaterial).uniforms.uBend.value as number;
  if (Math.abs(bend) > 1e-4) {
    const sy = b.half.y / (CARD.t / 2);
    const arch = 0.12 * bend * sy;
    b.half.y += Math.abs(arch) / 2;
    b.center.addScaledVector(b.axes[1], arch / 2);
  }
  return b;
}

export interface DealOpts {
  /** where the card finally rests (world; the card group's parent space) and its yaw */
  rest: Rest;
  /** the slap: the card touches down at tLand */
  tLand: number;
  /** horizontal direction from the card toward the dealer (where the hand comes from and goes back to) */
  from: THREE.Vector3Like;
  /** metres per card unit and per hand unit */
  cardScale: number;
  handScale: number;
  /** true when card.group carries cardScale (set({ scale: 1 })); false when you pass scale: cardScale to set() */
  groupScaled?: boolean;
  /** a left hand (Hand opts.mirror) */
  mirror?: boolean;
  /** the carry: the hand swings the card in over this long before letting go (s) */
  carry?: number;
  /** the carry starts this far back toward the dealer and this high above the landing (m) */
  dist?: number;
  height?: number;
  /** the card flies free for this long between the fingers opening and the slap (s) */
  flight?: number;
  /**
   * when let go, the card's centre is this high above its landing and this far back toward the
   * dealer (m). It leaves the hand moving forward along its own plane at back/flight m/s (a pitch:
   * it slides off the curled fingers, never down through them), then arcs down onto the table.
   */
  dropH?: number;
  back?: number;
  /** as the fingers open the card slides this far out of the grip (m) over slideDur (s) before the hand lets it fall away */
  slide?: number;
  slideDur?: number;
  /** after the slap the card slides into its rest this far, in CARD units */
  skid?: number;
  /** the card arrives turned this much (radians) and squares up as it comes */
  spin?: number;
  /** the card's far edge dips this much (radians) while carried */
  droop?: number;
  /** the hand lingers this long after the slap, then withdraws over `leave` (s) */
  stay?: number;
  leave?: number;
  /** the wrist's sideways bend while holding (radians; see HandPose.deviate) */
  deviate?: number;
}

export interface DealState {
  /** the hand's world pos/quat (set hand.group.position / quaternion; its scale is handScale) */
  hand: Frame;
  pose: HandPose;
  handVisible: boolean;
  cardVisible: boolean;
  /** true while the card is in the hand */
  held: boolean;
  /** merge into card.set() (with scale) */
  card: Partial<CardPose>;
  cardFrame: Frame;
  /** the grip (hand local) and the card in grip coordinates */
  grip: Grip;
  tRel: number;
  /** what the contact probe should allow (the gripping thumb and index, while they hold) */
  allow: Allow[];
  phase: 'before' | 'carry' | 'flight' | 'down' | 'gone';
}

/** the horizontal part of a velocity (a direction to drift along) */
const vH0 = (v: THREE.Vector3) => v.clone().setY(0);

const DEAL = { carry: 0.5, dist: 0.85, height: 0.45, flight: 0.24, dropH: 0.3, back: 0.36, skid: 0.12, spin: 0.35, droop: 0.2, stay: 0.12, leave: 0.6, deviate: 0.45, slide: 0.09, slideDur: 0.1 };

/**
 * A card dealt by a hand, all of it one motion (kit/motion.ts + kit/contact.ts):
 * the hand swings in on an arc holding the card by its edge (thumb on the face,
 * the edge on the curled index: HAND_POSES.hold), the card parented to the
 * grip; just above the table the fingers open (thumb first) and the card flies
 * on with the grip's exact velocity, slaps flat at tLand (bend wobble), slides
 * `skid` into its rest; the hand checks, sinks a touch, relaxes and withdraws
 * on an arc toward the dealer. Pure function of time.
 *
 *   const d = dealMotion(t, { rest, tLand, from, cardScale: 0.32, handScale: 0.34, groupScaled: true });
 *   card.set({ ...d.card, scale: 1 }); card.group.visible = d.cardVisible;
 *   hand.group.position.copy(d.hand.pos); hand.group.quaternion.copy(d.hand.quat);
 *   hand.group.scale.setScalar(0.34); hand.set({ pose: d.pose }); hand.group.visible = d.handVisible;
 *   contactCheck('ch3/chatbot', t, () => hand.spheres(), () => [cardBox(card), planeBox(tableY)], { allow: d.allow });
 */
export function dealMotion(t: number, o: DealOpts): DealState {
  const carry = o.carry ?? DEAL.carry;
  const dist = o.dist ?? DEAL.dist;
  const height = o.height ?? DEAL.height;
  const flight = o.flight ?? DEAL.flight;
  const dropH = o.dropH ?? DEAL.dropH;
  const back = o.back ?? DEAL.back;
  const skid = o.skid ?? DEAL.skid;
  const spin = o.spin ?? DEAL.spin;
  const droop = o.droop ?? DEAL.droop;
  const stay = o.stay ?? DEAL.stay;
  const leave = o.leave ?? DEAL.leave;
  const deviate = o.deviate ?? DEAL.deviate;
  const slide = o.slide ?? DEAL.slide;
  const slideDur = Math.min(o.slideDur ?? DEAL.slideDur, (o.flight ?? DEAL.flight) * 0.8);
  const up = new THREE.Vector3(0, 1, 0);
  const from = new THREE.Vector3(o.from.x, 0, o.from.z).normalize();
  const fwd = from.clone().negate();
  const poseScale = o.groupScaled ? 1 : o.cardScale;
  const tLand = o.tLand;
  const tRel = tLand - flight;
  const tA = tRel - carry;
  const tGone = tLand + stay + leave;
  // the final rest (body centre), and the touchdown `skid` short of it along the flight
  const restP = new THREE.Vector3(o.rest.pos.x, o.rest.pos.y + (CARD.t / 2) * o.cardScale, o.rest.pos.z);
  const land = restP.clone().addScaledVector(fwd, -skid * o.cardScale);
  const qRest = new THREE.Quaternion().setFromAxisAngle(up, o.rest.yaw);
  // held square by the middle of the edge that faces the dealer (the grip was tuned for an edge, not a corner)
  const toHand = from.clone().applyQuaternion(qRest.clone().invert());
  const edge = Math.abs(toHand.x) > Math.abs(toHand.z) * 1.6 ? new THREE.Vector2(Math.sign(toHand.x), 0) : new THREE.Vector2(0, Math.sign(toHand.z) || 1);
  const off = holdOffset(CARD.w, CARD.h, o.cardScale, edge, 0.05);
  const holdPose: HandPose = { ...HAND_POSES.hold, deviate };
  const grip = gripLocal(holdPose, 'card', o.mirror);
  // the carry: a wind-up, an arc that stays up and then swoops down and forward, levelling out at
  // the release so the card leaves moving along its own plane (a dealer's pitch)
  const pR = land.clone().addScaledVector(from, back).addScaledVector(up, dropH);
  const tipAxis = new THREE.Vector3().crossVectors(up, fwd).normalize();
  const drRel = droop * 0.45;
  // it leaves along its own plane at the speed that carries it `back` forward over the flight
  const speed = back / (flight * Math.cos(drRel));
  const vRel = fwd.clone().multiplyScalar(Math.cos(drRel) * speed).addScaledVector(up, -Math.sin(drRel) * speed);
  // the flight: on at that speed, level while it slides off the fingers (slideDur), then it drops
  // onto the table (a quadratic fall, C1 throughout) and squares up as it goes
  const v0y = vRel.y;
  const tDrop = Math.min(slideDur, flight * 0.6);
  const fallK = (pR.y - land.y + v0y * flight) / Math.pow(flight - tDrop, 2);
  const keys = [
    { t: tA - 0.2, p: land.clone().addScaledVector(from, dist + 0.06).addScaledVector(up, height + 0.05) },
    { t: tA, p: land.clone().addScaledVector(from, dist).addScaledVector(up, height) },
    { t: tA + carry * 0.55, p: land.clone().addScaledVector(from, back + (dist - back) * 0.4).addScaledVector(up, dropH + (height - dropH) * 0.55) },
    { t: tRel, p: pR, d: vRel },
  ];
  const cardQuat = (tt: number) => {
    const yaw = o.rest.yaw + spin * (1 - easeIO(seg(tt, tA - 0.1, tRel), 1.6, 2.2));
    const dr = droop + (droop * 0.45 - droop) * easeIO(seg(tt, tA, tRel), 2, 2);
    return new THREE.Quaternion().setFromAxisAngle(tipAxis, dr).multiply(new THREE.Quaternion().setFromAxisAngle(up, yaw));
  };
  const held = (tt: number): Frame => ({ pos: curveV3(tt, keys), quat: cardQuat(tt) });
  const qR = cardQuat(tRel);
  const flown = (tt: number): Frame => {
    if (tt <= tRel) return held(tt);
    const sT = Math.min(tt, tLand) - tRel;
    const pos = pR.clone().addScaledVector(fwd, (land.clone().sub(pR).dot(fwd) / flight) * sT);
    pos.y = pR.y + v0y * sT - fallK * Math.pow(Math.max(0, sT - tDrop), 2);
    return { pos, quat: qR.clone().slerp(qRest, easeIO(sT / flight, 2, 1.6)) };
  };
  // the card
  let cardFrame: Frame;
  let bend = 0;
  let phase: DealState['phase'];
  if (t <= tRel) {
    cardFrame = held(t);
    phase = t < tA - 0.2 ? 'before' : 'carry';
  } else if (t < tLand) {
    cardFrame = flown(t);
    // a little flex in the air
    bend = -0.12 * Math.sin(Math.PI * seg(t, tRel, tLand));
    phase = 'flight';
  } else {
    const st = slapSettle(t, tLand, fwd.x, fwd.z, skid * o.cardScale);
    cardFrame = { pos: land.clone().add(new THREE.Vector3(st.offset.x, 0, st.offset.z)), quat: qRest.clone() };
    bend = st.bend;
    phase = t < tGone ? 'down' : 'gone';
  }
  // the hand: on the grip while it holds; as the fingers open it rides the flying card for slideDur
  // while the card slides `slide` out of the grip along its own plane (the hand checks its forward swing,
  // so the card leaves off the fingertips, never down through the curled fingers); then it goes on
  // from there on its own: it sinks a touch, relaxes over the card and withdraws on an arc
  const handHeld = (tt: number) => handForGrip(gripForHeld(held(tt), off), grip, o.handScale);
  const tS = tRel + slideDur;
  const handSlide = (tt: number) => {
    const u = seg(tt, tRel, tS);
    const offS: Frame = { pos: off.pos.clone().add(new THREE.Vector3(0, 0, slide * u * u)), quat: off.quat };
    return handForGrip(gripForHeld(flown(tt), offS), grip, o.handScale);
  };
  let hand: Frame;
  if (t <= tRel) hand = handHeld(t);
  else if (t <= tS) hand = handSlide(t);
  else {
    const hS = handSlide(tS);
    const vS = frameVel(handSlide, tS);
    const vFlat = vH0(vS);
    const hk = [
      // it leaves the slide with its velocity, sinks a touch (the follow-through) and is caught
      { t: tS, p: hS.pos, d: vS },
      { t: tS + 0.1, p: hS.pos.clone().addScaledVector(vFlat, 0.025).addScaledVector(up, -0.006) },
      // relaxes over the card, a little up and back
      { t: tLand + stay, p: hS.pos.clone().addScaledVector(up, 0.045).addScaledVector(from, 0.03) },
      // and leaves on an arc toward the dealer: up first, then back
      { t: tLand + stay + leave * 0.4, p: hS.pos.clone().addScaledVector(from, dist * 0.3).addScaledVector(up, height * 0.55) },
      { t: tGone, p: hS.pos.clone().addScaledVector(from, dist * 0.95).addScaledVector(up, height * 0.9) },
    ];
    // the wrist rolls a little toward palm-down as it relaxes, and back as it leaves
    const zW = new THREE.Vector3(0, 0, 1).applyQuaternion(hS.quat);
    const yW = new THREE.Vector3(0, 1, 0).applyQuaternion(hS.quat);
    const upP = up.clone().addScaledVector(zW, -up.dot(zW));
    const phi = upP.lengthSq() > 1e-6 ? Math.atan2(new THREE.Vector3().crossVectors(yW, upP.normalize()).dot(zW), yW.dot(upP)) : 0;
    const relax = easeIO(seg(t, tS, tLand + stay + 0.1), 1.6, 2.4) * (1 - 0.6 * easeIO(seg(t, tLand + stay, tGone), 2, 2));
    hand = { pos: curveV3(t, hk), quat: new THREE.Quaternion().setFromAxisAngle(zW, 0.4 * phi * relax).multiply(hS.quat) };
  }
  // the fingers: the thumb lifts off the face as it lets go, the index eases; the fingers curled under
  // the card open only once it has slid clear of them (one after another); all relax as it leaves
  const k = stagger(t, tRel - 0.012, 0.12, 1, [slideDur, slideDur + 0.025, slideDur + 0.05, slideDur + 0.075, slideDur + 0.03]);
  // while the card slides off them the fingers tuck in a touch (out of its way), then open one by one;
  // the thumb lifts straight off the card's face first (along the grip's normal), then relaxes
  const tuck = hold(t, tRel, tRel + 0.05, tS - 0.01, tS + 0.07);
  const lift = minJerk(seg(t, tRel - 0.03, tRel + 0.05));
  const tip0 = holdPose.thumbTip!;
  const nY = new THREE.Vector3(0, 1, 0).applyQuaternion(gripLocal(holdPose, 'card').quat).multiplyScalar(0.11 * lift);
  const released: HandPose = { ...nudgePose(holdPose, [0.2 * tuck, 0.15 * tuck, 0.05 * tuck, 0, 0]), thumbTip: [tip0[0] + nY.x, tip0[1] + nY.y, tip0[2] + nY.z - 0.03 * lift] };
  let pose = mixPoseDigits(released, { ...HAND_POSES.letgo, deviate: deviate * 0.5 }, k);
  pose = mixPose(pose, HAND_POSES.rest, easeIO(seg(t, tLand + stay, tGone), 2, 2));
  // the thumb pad and the index's side touch the card while it is held and while it slides out
  const allow: Allow[] = t < tS ? [{ box: 'card', parts: lift < 0.5 ? ['thumb.2', 'thumb.1', 'index.'] : ['index.'], depth: 0.012 * o.handScale }] : [];
  return {
    hand,
    pose,
    handVisible: t > tA - 0.2 && t < tGone,
    cardVisible: t > tA - 0.2,
    held: t <= tRel,
    card: { ...cardPoseFromFrame(cardFrame, poseScale), bend },
    cardFrame,
    grip,
    tRel,
    allow,
    phase,
  };
}

/* ================================================================== the wax seal */
const SEAL_R = 0.085;

export class WaxSeal {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(readonly god: GodKey) {
    // polar grid: pressed shape (flat disc with the sigil relief) and the molten-drop shape
    const RINGS = 44;
    const SEGS = 120;
    const mask = drawSigilMask(god, 256);
    const md = mask.getContext('2d')!.getImageData(0, 0, 256, 256).data;
    const sample = (x: number, y: number) => {
      // x, y in -1..1
      const px = Math.min(255, Math.max(0, Math.round((x * 0.5 + 0.5) * 255)));
      const py = Math.min(255, Math.max(0, Math.round((0.5 - y * 0.5) * 255)));
      return md[(py * 256 + px) * 4] / 255;
    };
    const pos: number[] = [];
    const blob: number[] = [];
    const idx: number[] = [];
    const rimN = (a: number) => 1 + 0.045 * Math.sin(a * 5 + 1.3) + 0.03 * Math.sin(a * 9 + 0.4) + 0.015 * Math.sin(a * 17 + 2.2);
    pos.push(0, 0.03, 0);
    blob.push(0, 0.06, 0);
    for (let r = 1; r <= RINGS; r++) {
      const u = r / RINGS;
      for (let s = 0; s < SEGS; s++) {
        const a = (s / SEGS) * Math.PI * 2;
        const rr = u * SEAL_R * rimN(a);
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        // pressed: flat top with a raised rim lip, the sigil (sunk into the top) and a rolled edge
        let y = 0.016;
        const lip = Math.exp(-Math.pow((u - 0.84) / 0.05, 2)) * 0.009;
        // the sigil itself is pressed in by the fragment shader (normal map: crisp at any size)
        const relief = 0 * sample(0, 0);
        y += lip + relief;
        if (u > 0.9) y *= Math.cos(((u - 0.9) / 0.1) * Math.PI * 0.5);
        pos.push(x, y, z);
        // molten drop: a dome, smaller
        const br = u * SEAL_R * 0.55;
        blob.push(Math.cos(a) * br, 0.06 * Math.sqrt(Math.max(0, 1 - u * u)) + 0.002, Math.sin(a) * br);
      }
    }
    for (let s = 0; s < SEGS; s++) idx.push(0, 1 + ((s + 1) % SEGS), 1 + s);
    for (let r = 1; r < RINGS; r++)
      for (let s = 0; s < SEGS; s++) {
        const a = 1 + (r - 1) * SEGS + s;
        const b = 1 + (r - 1) * SEGS + ((s + 1) % SEGS);
        const c = 1 + r * SEGS + s;
        const d = 1 + r * SEGS + ((s + 1) % SEGS);
        idx.push(a, b, c, b, d, c);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const gb = new THREE.BufferGeometry();
    gb.setAttribute('position', new THREE.Float32BufferAttribute(blob, 3));
    gb.setIndex(idx);
    gb.computeVertexNormals();
    g.setAttribute('blobPos', gb.getAttribute('position'));
    g.setAttribute('blobNor', gb.getAttribute('normal'));
    const wax = GODS[god].wax;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...CARDS_LIGHT.uniforms, uPress: { value: 1 }, uWax: { value: new THREE.Vector3(...wax) }, uGlint: { value: 0 }, uDim: { value: 0 }, uSigil: { value: tex(mask) }, uR: { value: SEAL_R * 0.8 } },
      vertexShader: /* glsl */ `
        attribute vec3 blobPos; attribute vec3 blobNor;
        uniform float uPress;
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vTx; varying vec3 vTz;
        void main(){
          vTx = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
          vTz = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
          float k = smoothstep(0.0, 1.0, uPress);
          vec3 p = mix(blobPos, position, k);
          vec3 n = normalize(mix(blobNor, normal, k));
          vO = p;
          vec4 w = modelMatrix * vec4(p, 1.0);
          vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uWax; uniform float uGlint, uDim, uPress, uR;
        uniform sampler2D uSigil;
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vTx; varying vec3 vTz;
        ${NOISE}
        ${LIGHT_GLSL}
        void main(){
          vec3 n = normalize(vN);
          // the sigil pressed into the wax: a height map from the die (white = sunk)
          vec2 suv = vec2(vO.x, -vO.z) / uR * 0.5 + 0.5;
          float press = smoothstep(0.55, 1.0, uPress);
          float inDisc = step(length(vO.xz), uR) * press;
          float e = 1.5/256.0;
          float hc = texture2D(uSigil, suv).r;
          float hx = texture2D(uSigil, suv + vec2(e, 0.0)).r - texture2D(uSigil, suv - vec2(e, 0.0)).r;
          float hy = texture2D(uSigil, suv + vec2(0.0, e)).r - texture2D(uSigil, suv - vec2(0.0, e)).r;
          n = normalize(n + (vTx * -hx + vTz * hy) * 2.2 * inDisc);
          float sunk = hc * inDisc;
          vec3 v = normalize(cameraPosition - vW);
          vec3 K = keyCol();
          float dif = clamp(dot(n, uKeyDir), 0.0, 1.0);
          float wrap = clamp(dot(n, uKeyDir)*0.5 + 0.5, 0.0, 1.0);
          float ndv = clamp(dot(n, v), 0.0, 1.0);
          float F = 0.04 + 0.96*pow(max(1.0 - ndv, 0.0), 5.0);
          // wax: saturated, a little translucent (light wraps), glossy, faintly mottled
          float mot = 0.88 + 0.12*vnoise(vO*160.0);
          vec3 col = uWax * mot * (K * (0.05 + 0.32*dif) + 0.012);
          col += uWax * K * 0.06 * pow(max(1.0 - ndv, 0.0), 2.0) * wrap;
          col += cardsEnv(reflect(-v, n)) * F * 1.1;
          col += K * pow(clamp(dot(n, normalize(uKeyDir + v)), 0.0, 1.0), 80.0) * (0.3 + 1.5*uGlint);
          // the sunk sigil sits in its own shadow
          col *= 1.0 - 0.45*sunk;
          // still molten: it glows a little as it drops
          col += uWax * 2.0 * (1.0 - smoothstep(0.0, 0.5, uPress));
          gl_FragColor = vec4(col * (1.0 - 0.85*uDim), 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
  }
  /** press 0 molten drop .. 1 pressed; glint a highlight flash; scale; dim */
  set(p: { press?: number; glint?: number; scale?: number; dim?: number; visible?: boolean }) {
    const u = this.mat.uniforms;
    if (p.press !== undefined) {
      u.uPress.value = p.press;
      // the drop falls in from above before it lands (press < 0.3)
      this.mesh.position.y = p.press < 0.3 ? (0.3 - p.press) * 1.2 : 0;
    }
    if (p.glint !== undefined) u.uGlint.value = p.glint;
    if (p.dim !== undefined) u.uDim.value = p.dim;
    if (p.scale !== undefined) this.group.scale.setScalar(p.scale);
    if (p.visible !== undefined) this.group.visible = p.visible;
  }
}

/** a seal pressed at tPress: the drop falls (0.18 s), splats, the die presses, a glint */
export function sealMotion(t: number, tPress: number) {
  if (t < tPress - 0.18) return { press: 0, glint: 0, visible: false };
  if (t < tPress) return { press: 0.3 * seg(t, tPress - 0.18, tPress), glint: 0, visible: true };
  const a = t - tPress;
  return { press: 0.3 + 0.7 * easeOut3(a / 0.12), glint: Math.exp(-a / 0.15) * (a > 0.06 ? 1 : 0), visible: true };
}

/* ================================================================== the AND YET stamp */
export interface StampState {
  pos: THREE.Vector3Like;
  yaw: number;
  tiltX: number;
  tiltZ: number;
  /** 0..1 squash on impact */
  squash: number;
  /** light variant brightness (brass: a hot glint) */
  glow: number;
  /** 0..1 ink on the die */
  inked: number;
  time: number;
  /** extra uniform scale on top of the group's */
  scale: number;
  opacity: number;
}

function dieTexture(text: string) {
  // the die's relief: mirrored AND YET (white = raised)
  return tex(drawMark(text, true));
}

function labelTexture(text: string) {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, 1024, 256);
  c.fillStyle = '#fff';
  c.strokeStyle = '#fff';
  c.lineWidth = 8;
  c.strokeRect(18, 18, 988, 220);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 190px "Big Shoulders Display"';
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '18px';
  c.fillText(text.toUpperCase(), 521, 134, 900);
  return tex(cv);
}

const BRASS_FRAG = /* glsl */ `
uniform vec3 uTint; uniform float uRough; uniform float uGlow; uniform float uDim;
uniform sampler2D uMap; uniform float uUseMap; uniform float uInked; uniform float uLines;
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv;
${NOISE}
${LIGHT_GLSL}
vec3 envRough(vec3 R, float r){
  // a cheap glossy blur: the reflection averaged over a few nearby directions
  vec3 t1 = normalize(cross(R, vec3(0.0, 1.0, 0.0)) + vec3(1e-4));
  vec3 t2 = cross(R, t1);
  vec3 c = cardsEnv(R) * 0.4;
  c += cardsEnv(normalize(R + (t1*0.7 + t2*0.7)*r)) * 0.15;
  c += cardsEnv(normalize(R + (-t1*0.7 + t2*0.7)*r)) * 0.15;
  c += cardsEnv(normalize(R + (t1*0.7 - t2*0.7)*r)) * 0.15;
  c += cardsEnv(normalize(R + (-t1*0.7 - t2*0.7)*r)) * 0.15;
  return c;
}
void main(){
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vW);
  if(!gl_FrontFacing) n = -n;
  vec3 K = keyCol();
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float dif = clamp(dot(n, uKeyDir), 0.0, 1.0);
  // brushed brass: a faint anisotropic streak in the normal, a glossy blur
  vec3 nb = normalize(n + (vec3(vnoise(vO*vec3(4.0, 260.0, 4.0)), 0.0, vnoise(vO*vec3(4.0, 260.0, 4.0) + 5.0)) - 0.5) * 0.04);
  vec3 R = reflect(-v, nb);
  vec3 Fc = uTint + (1.0 - uTint) * pow(max(1.0 - ndv, 0.0), 5.0);
  vec3 col = envRough(R, 0.06 + uRough) * Fc * 1.25;
  // a tight key highlight and a little diffuse body colour (old brass, not chrome)
  col += K * uTint * pow(clamp(dot(nb, normalize(uKeyDir + v)), 0.0, 1.0), 140.0) * 0.9;
  col += uTint * uTint * K * 0.02 * dif;
  if(uUseMap > 0.5){
    // engraved letters: cut into the brass (dark, matte in the cut), the face around them polished
    float m = texture2D(uMap, vUv).r;
    col = mix(col, uTint * K * 0.004 + cardsEnv(R) * 0.03, m);
  }
  col += uTint * uGlow * 1.2;
  gl_FragColor = vec4(col * (1.0 - 0.85*uDim), 1.0);
}`;

const PROP_VERT = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv;
void main(){
  vUv = uv; vO = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const DIE_FRAG = /* glsl */ `
uniform sampler2D uDie; uniform vec3 uTint; uniform float uInked; uniform float uGlow; uniform float uDim;
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv;
${NOISE}
${LIGHT_GLSL}
void main(){
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vW);
  vec3 K = keyCol();
  float m = texture2D(uDie, vUv).r;
  float px = 1.0/1024.0;
  float hx = texture2D(uDie, vUv + vec2(px*2.0, 0.0)).r - texture2D(uDie, vUv - vec2(px*2.0, 0.0)).r;
  float hy = texture2D(uDie, vUv + vec2(0.0, px*4.0)).r - texture2D(uDie, vUv - vec2(0.0, px*4.0)).r;
  vec3 nb = normalize(n + vec3(hx, 0.0, -hy) * 1.2);
  float ndv = clamp(dot(nb, v), 0.0, 1.0);
  vec3 Fc = uTint + (1.0 - uTint) * pow(max(1.0 - ndv, 0.0), 5.0);
  vec3 col = cardsEnv(reflect(-v, nb)) * Fc * (0.5 + 1.2*m);
  // the raised letters carry the ink
  vec3 ink = vec3(0.5, 0.08, 0.02) * (K * 0.12 + 0.02);
  col = mix(col, ink, m * uInked);
  col *= 0.35 + 0.65*m;
  col += uTint * uGlow * 2.0 * m;
  gl_FragColor = vec4(col * (1.0 - 0.85*uDim), 1.0);
}`;

const LIGHT_FRAG = /* glsl */ `
uniform float uGlow; uniform float uOpacity; uniform float uTime; uniform sampler2D uMap; uniform float uUseMap;
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv;
${NOISE}
void main(){
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vW);
  float ndv = abs(dot(n, v));
  vec3 cher = vec3(0.24, 0.48, 1.0);
  // a stamp drawn in light: thin bright silhouette edges, faint threads running up
  // the form, a slow scan; almost nothing on the faces turned to us (so overlaps don't blow out)
  float edge = pow(max(1.0 - ndv, 0.0), 4.0);
  float f1 = vO.y * 90.0 - uTime * 1.2;
  float th = 1.0 - smoothstep(0.0, 0.1 + fwidth(f1), abs(fract(f1) - 0.5) - 0.42);
  float a = atan(vO.z, vO.x);
  float f2 = a * 12.0;
  float th2 = 1.0 - smoothstep(0.0, 0.1 + fwidth(f2), abs(fract(f2) - 0.5) - 0.44);
  float scan = exp(-pow(fract(vO.y * 1.4 - uTime * 0.35) - 0.5, 2.0) * 300.0);
  vec3 col = cher * (0.006 + 0.42*edge + 0.07*th + 0.04*th2 + 0.12*scan*edge) * uGlow;
  col += vec3(0.6, 0.8, 1.0) * edge * edge * 0.25 * uGlow;
  // printed faces (the die, the label) show only from their front: seen through the glass from
  // behind they would read mirrored
  if(uUseMap > 0.5 && gl_FrontFacing){ float m = texture2D(uMap, vUv).r; col += vec3(0.55, 0.78, 1.0) * m * 0.85 * uGlow; }
  gl_FragColor = vec4(col * uOpacity, 1.0);
}`;

export class AndYetStamp {
  readonly group = new THREE.Group();
  /** the moving body (squash applies here); group origin = die face centre */
  readonly body = new THREE.Group();
  /** parent a Hand (pose 'grip') here with an identity transform */
  readonly gripAnchor = new THREE.Object3D();
  readonly variant: 'brass' | 'light';
  private mats: THREE.ShaderMaterial[] = [];
  private S: StampState = { pos: { x: 0, y: 0, z: 0 }, yaw: 0, tiltX: 0, tiltZ: 0, squash: 0, glow: 0, inked: 0, time: 0, scale: 1, opacity: 1 };
  /** die size in card units */
  static readonly DIE = { w: 0.52, d: 0.26 };
  /** how far the gripping forearm angles up from horizontal (radians) */
  static GRIP_TILT = 0.45;
  constructor(o: { variant?: 'brass' | 'light'; die?: string } = {}) {
    const variant = (this.variant = o.variant ?? 'brass');
    const die = o.die ?? 'AND YET';
    if (die !== markText && !MARKS) markText = die;
    const brass = (tint: [number, number, number], rough: number, lines = 0) => {
      const m =
        variant === 'brass'
          ? new THREE.ShaderMaterial({
              vertexShader: PROP_VERT,
              fragmentShader: BRASS_FRAG,
              uniforms: { ...CARDS_LIGHT.uniforms, uTint: { value: new THREE.Vector3(...tint) }, uRough: { value: rough }, uGlow: { value: 0 }, uDim: { value: 0 }, uMap: { value: null }, uUseMap: { value: 0 }, uInked: { value: 0 }, uLines: { value: lines } },
            })
          : new THREE.ShaderMaterial({
              vertexShader: PROP_VERT,
              fragmentShader: LIGHT_FRAG,
              uniforms: { uGlow: { value: 1 }, uOpacity: { value: 1 }, uTime: { value: 0 }, uMap: { value: null }, uUseMap: { value: 0 } },
              transparent: true,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
              side: THREE.DoubleSide,
            });
      this.mats.push(m);
      return m;
    };
    const B = AndYetStamp.DIE;
    const brassCol: [number, number, number] = [0.95, 0.68, 0.32];
    const darkBrass: [number, number, number] = [0.6, 0.4, 0.18];
    // die plate: a thin brass plate whose bottom face carries the relief
    const dieMat =
      variant === 'brass'
        ? new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: DIE_FRAG, uniforms: { ...CARDS_LIGHT.uniforms, uDie: { value: dieTexture(die) }, uTint: { value: new THREE.Vector3(...brassCol) }, uInked: { value: 0 }, uGlow: { value: 0 }, uDim: { value: 0 } } })
        : new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: LIGHT_FRAG, uniforms: { uGlow: { value: 1 }, uOpacity: { value: 1 }, uTime: { value: 0 }, uMap: { value: dieTexture(die) }, uUseMap: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.mats.push(dieMat);
    const dieFace = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.d), dieMat);
    dieFace.rotation.x = Math.PI / 2; // faces down (-Y)
    dieFace.position.y = 0.002;
    this.body.add(dieFace);
    const plate = new THREE.Mesh(new RoundedBoxGeometry(B.w + 0.02, 0.035, B.d + 0.02, 3, 0.008), brass(darkBrass, 0.08));
    plate.position.y = 0.022;
    this.body.add(plate);
    // the block: heavy, chamfered
    const block = new THREE.Mesh(new RoundedBoxGeometry(B.w + 0.06, 0.16, B.d + 0.06, 5, 0.03), brass(brassCol, 0.05, 0));
    block.position.y = 0.04 + 0.08;
    this.body.add(block);
    // the words, readable, engraved on the block's front (+Z) face
    const lab = labelTexture(die);
    const labMat = brass(brassCol, 0.05);
    labMat.uniforms.uMap.value = lab;
    labMat.uniforms.uUseMap.value = 1;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(B.w * 0.92, 0.115), labMat);
    label.position.set(0, 0.12, (B.d + 0.06) / 2 + 0.0015);
    this.body.add(label);
    const labelB = label.clone();
    labelB.rotation.y = Math.PI;
    labelB.position.z = -label.position.z;
    this.body.add(labelB);
    // neck, collar and the turned handle (lathe, bottom -> top for outward normals)
    const prof: [number, number][] = [
      [0.13, 0.2], [0.135, 0.215], [0.09, 0.25], [0.075, 0.3], [0.07, 0.36], [0.085, 0.4], [0.11, 0.43], [0.115, 0.46],
      [0.1, 0.49], [0.088, 0.53], [0.1, 0.6], [0.125, 0.68], [0.135, 0.74], [0.128, 0.79], [0.1, 0.83], [0.05, 0.855], [0.0001, 0.86],
    ];
    const curve = new THREE.CatmullRomCurve3(prof.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
    const pts = curve.getPoints(120).map((p) => new THREE.Vector2(Math.max(0.0001, p.x), p.y));
    const handle = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), brass(brassCol, 0.04));
    this.body.add(handle);
    // the grip sits around the handle's waist; the hand's GRIP axis (local X) runs up the handle
    this.gripAnchor.position.set(0, 0.62, 0);
    // hand-local X (the grip axis, thumb at -X) runs DOWN the handle so the thumb sits on top;
    // the back of the hand faces +Z (the camera side); the forearm leaves toward +X, angled up
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0));
    this.gripAnchor.quaternion.setFromRotationMatrix(m);
    this.gripAnchor.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), AndYetStamp.GRIP_TILT));
    // offset so GRIP.center lands on the handle axis
    const off = GRIP.center.clone().applyQuaternion(this.gripAnchor.quaternion);
    this.gripAnchor.position.sub(off);
    this.body.add(this.gripAnchor);
    if (variant === 'light') {
      // one readable label is enough in light (two would stack through the glass)
      labelB.visible = false;
    }
    for (const c of this.body.children) c.frustumCulled = false;
    this.group.add(this.body);
  }

  set(p: Partial<StampState>) {
    const S = Object.assign(this.S, p);
    this.group.position.set(S.pos.x, S.pos.y, S.pos.z);
    this.group.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), S.yaw).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(S.tiltX, 0, S.tiltZ)));
    const sq = S.squash;
    this.body.scale.set(S.scale * (1 + 0.06 * sq), S.scale * (1 - 0.12 * sq), S.scale * (1 + 0.06 * sq));
    for (const m of this.mats) {
      const u = m.uniforms;
      if (u.uGlow) u.uGlow.value = this.variant === 'light' ? 0.5 + S.glow : S.glow;
      if (u.uInked) u.uInked.value = S.inked;
      if (u.uTime) u.uTime.value = S.time;
      if (u.uOpacity) u.uOpacity.value = S.opacity;
    }
    this.group.visible = S.opacity > 0.002;
  }
}

/**
 * The slam at tSlam (the die touches at tSlam):
 *   before: hovers at `hover`, rises to `rise` (anticipation) over `wind` s,
 *   drops in `drop` s (accelerating), squashes for 0.14 s, holds `hold` s, lifts away.
 * height = die height above the surface. flare/kick/shake are impulses for
 * the candles and the camera. Pass `slow` for the ch3 descent (a slow press).
 */
export function slamMotion(
  t: number,
  tSlam: number,
  o: { hover?: number; rise?: number; wind?: number; drop?: number; hold?: number; lift?: number; slow?: number } = {},
) {
  const hover = o.hover ?? 0.55;
  const rise = o.rise ?? 0.9;
  const wind = o.wind ?? 0.35;
  const drop = o.slow ?? o.drop ?? 0.075;
  const hold = o.hold ?? 0.28;
  const liftTo = o.lift ?? 1.4;
  let height: number;
  let tiltX = 0;
  if (t < tSlam - drop - wind) height = hover;
  else if (t < tSlam - drop) {
    const u = easeOut3(seg(t, tSlam - drop - wind, tSlam - drop));
    height = hover + (rise - hover) * u;
    tiltX = -0.12 * u;
  } else if (t < tSlam) {
    const u = seg(t, tSlam - drop, tSlam);
    height = rise * (1 - (o.slow ? easeInOut(u) : u * u));
    tiltX = -0.12 * (1 - u);
  } else if (t < tSlam + hold) {
    height = 0;
  } else {
    const u = seg(t, tSlam + hold, tSlam + hold + 0.45);
    height = liftTo * Math.pow(u, 1.6);
  }
  const a = t - tSlam;
  const squash = a >= 0 && a < 0.14 ? Math.sin(Math.PI * (a / 0.14)) * (o.slow ? 0.3 : 1) : 0;
  const impulse = a >= 0 ? Math.exp(-a / 0.11) : 0;
  return {
    height,
    tiltX,
    squash,
    /** candle flare: spikes on impact, decays over ~0.5 s */
    flare: a >= 0 ? Math.exp(-a / 0.28) : 0,
    /** camera kick: a sharp downward jolt */
    kick: impulse,
    /** camera shake amplitude */
    shake: a >= 0 ? Math.exp(-a / 0.2) : 0,
    inked: t < tSlam ? 0.9 : Math.max(0.15, 0.9 - a * 2),
    after: a,
  };
}

/** the impression on the card after a slam at tSlam */
export function inkMotion(t: number, tSlam: number): { amount: number; spread: number } {
  if (t < tSlam) return { amount: 0, spread: 0 };
  const a = t - tSlam;
  return { amount: Math.min(1, 0.7 + a * 6), spread: easeOut3(a / 0.25) };
}

/* ================================================================== a contact shadow */
/** a soft dark ellipse to lay on the table under a card, stamp or hand (scale it; opacity via .material.opacity) */
export function blobShadow(): THREE.Mesh {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.85)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: 0x000000, opacity: 1 }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}

/* ================================================================== the impression as a decal */
/** the AND YET mark as a flat, additive quad (lies in XZ, reads from +Z); uAmt 0..1 fades it, uSpread 0..1 bleeds it */
export function markDecal(kind: 'light' | 'gold' = 'light'): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const M = marks();
  const col = kind === 'light' ? new THREE.Vector3(0.24, 0.48, 1.0) : new THREE.Vector3(1.0, 0.55, 0.18);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMark: { value: M.andyet }, uAmt: { value: 0 }, uSpread: { value: 1 }, uCol: { value: col }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMark; uniform float uAmt, uSpread, uTime; uniform vec3 uCol;
      varying vec2 vUv;
      void main(){
        float b = 0.004 + 0.01*uSpread;
        float m = texture2D(uMark, vUv).r * 0.6 + (texture2D(uMark, vUv + vec2(b, 0.0)).r + texture2D(uMark, vUv - vec2(b, 0.0)).r + texture2D(uMark, vUv + vec2(0.0, b*2.0)).r + texture2D(uMark, vUv - vec2(0.0, b*2.0)).r) * 0.1;
        float halo = texture2D(uMark, vUv, 4.0).r;
        vec3 c = uCol * (m * 2.2 + halo * 0.5) * uAmt;
        gl_FragColor = vec4(c, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const g = new THREE.PlaneGeometry(2, 1);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 2;
  m.frustumCulled = false;
  return m;
}
