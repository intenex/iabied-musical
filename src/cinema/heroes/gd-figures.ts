import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import type { LyricLook } from '../kit/lyrics.ts';
import { clamp01, seg } from '../kit/anim.ts';
import { minJerk, wobble } from '../kit/motion.ts';
import { GD_PAPER_GLSL, cardCore } from './gd-book.ts';
import { buildRole, ROLES, type Role, type RoleArt, type PartName } from './gd-figures-costume.ts';
import type { PartBuild, Pt } from './gd-figures-art.ts';

export type { Role } from './gd-figures-costume.ts';
export { ROLES } from './gd-figures-costume.ts';

/**
 * THE PAPER FIGURES (No. 15 "Lead Into Gold", builder C; docs/storyboard-15.md › The look, movable parts).
 * Jointed paper dolls of about 1617, cut out of the book's own laid paper: each printed as a copperplate engraving
 * (stipple faces and hands, hatched drapery that follows the folds, swelling keylines) and hand-coloured
 * (transparent washes that stray past the line and pool at their edges), cut out with a thin paper margin, and
 * jointed with brass split pins at the neck, shoulders and elbows. Each stands up off the page on a paper fold
 * (a glued foot-tab in front, a sliding strut behind) or lies flat on it. Printed on both sides, registered, so a
 * figure that turns on its fold shows itself facing the other way.
 *
 * ROLES: 'brother' (vermilion doublet, flat cap; variant 1 wears his satchel) · 'sister' (verdigris dress,
 * coif, apron) · 'king' (no one real: an ink robe with ermine, crown and sceptre in gold leaf) · 'washer' (the
 * washing-woman, rolled sleeves, her baby pinned at her breast) · 'townsman' (variants 0–3) · 'townswoman'
 * (0–3; 1 carries a basket) · 'child' (0 boy, 1 girl) · 'elder' (0–4: gowns with fur facings, tall hats or skull
 * caps, beards; odd variants carry a staff) · 'alchemist' (0–3: rival alchemists, shabbier each variant, each
 * with his crucible) · 'boss' (today's AI bosses: anonymous figures in azurite academic gowns and caps, at a
 * lectern; no one real) · 'mother' (an engineer herself: slide rule and her list of questions; verdigris, the
 * sister sings her) · 'engineer' (the breezy engineer: shirt sleeves, waistcoat, a smile and a wave).
 *
 * UNITS AND FRAME (the book's convention, as gd-book and gd-crucible): CENTIMETRES on the page. The figure's
 * group: origin at its FEET on the page surface (the fold's hinge), +x right, +y up the page, +z out of the
 * paper. Lying flat (raised 0) it is printed in the x-y plane, head toward +y; raised (1) it stands up out of
 * the page (head toward +z) facing −y (toward the reader at the page's foot). Mount it on a page:
 * `page.mount(x, y).add(fig.group)`, then `book.adopt(fig.group)` (the book's env and shadows).
 *
 *   import { GdFigure, bandLook } from '../../../heroes/gd-figures.ts';
 *   const sis = new GdFigure({ role: 'sister', facing: -1 });      // in setup()
 *   page.mount(4, -6).add(sis.group);  book.adopt(sis.group);
 *   sis.raise(T.go - 0.8, 0.7);                       rises off the page on its fold
 *   sis.pose(T.go, 'plead', 0.4);                     arms forward, palms up
 *   sis.sing(T.go, T.goEnd);                          the singer's lift (a small inhale, then chin up, chest out)
 *   sis.say(words);                                   lip-sync: the mouth on each word's syllables, the head on its stresses
 *   sis.pose(T.tonight, { armN: 2.4, elbowN: 0.2 }, 0.3, 'spring');   a raw pose, flopping on its pins
 *   update(ctx, sub) → sis.update(sub.t)
 *   lyrics: (ctx) => ({ ...BOOK, ...bandLook(ctx.cin, sis) })   the banderole beside her mouth
 *
 *   new GdFigure(o)   o: { role: Role; variant?: number (default 0); height?: number (cm: a standard man, default
 *                     FIG.height = 7.6; women and children are shorter by their stature); scale?: number (world
 *                     units per cm, default 1); facing?: 1 | -1 (1 = faces +x, the reader's right; −1 mirrors);
 *                     raised?: number (0 flat … 1 standing, the value before any raise/lower; default 1);
 *                     stand?: 'tab' (default: the fold's glued foot-tab) | 'strut' (+ a sliding strut behind) | 'none'; back?: 'print' (default: printed
 *                     both sides) | 'plain'; env?: THREE.Texture (cin.envMap; or call book.adopt); seed?: number;
 *                     through?: number (the card's translucency, default 0 = opaque: lit from behind, its face
 *                     glows with this share of the light coming through the paper; give it to a figure that turns
 *                     on its fold past a side light, or it goes a black silhouette mid-turn); press?: number (lying
 *                     flat, its jointed layers close up to this share of their depth, so a flap can lie over it; they
 *                     open out over the first PRESS_OPEN of a rise; default 1 = as built) }
 *   fig.group               the figure (see the frame above); fig.role, fig.variant
 *   fig.parts               { body, head, armN, foreN, armF, foreF, baby?, satchel?, lectern? } THREE.Group per part,
 *                           each turning about its pin (z in the figure's own plane)
 *   fig.pose(t0, p, dur = 0.4, ease: 'smooth' | 'spring' = 'smooth')   from t0, ease from whatever pose holds then to p
 *                           over dur. p: a FigPose or a pose name (POSES): 'rest', 'plead', 'point', 'boast', 'fist',
 *                           'wave', 'shrug', 'recoil', 'cradle', 'lectern', 'present', 'think', 'hips', 'reach',
 *                           'beckon', 'handsUp', 'stop', 'gesture'. A FigPose's fields are optional (missing ones hold):
 *                             armN, armF   the near / far upper arm at the shoulder pin (rad; 0 hanging, + swings
 *                                          forward and up toward the facing side, π/2 = straight forward)
 *                             elbowN, elbowF  the forearm at the elbow pin, relative to the upper arm (+ bends forward)
 *                             head         the head at the neck pin (rad; + tilts the chin up, − nods down)
 *                             lean         the whole doll about its feet (rad; + leans forward, − back)
 *                             bob          lift off the fold (figure units, ≈ 0.02 is a little hop)
 *                             baby         the washing-woman's baby on its pin (rad)
 *   fig.raise(t0, dur = 0.7) / fig.lower(t0, dur = 0.6)   rise off the page on the fold (a little overshoot and settle,
 *                           as paper does) / fold back down flat
 *   fig.setRaised(v)        the raise before any scheduled raise/lower
 *   fig.sink(t0, dur = 0.5, depth?)  slide straight down through a slit in the page (default: wholly under it, then hidden)
 *   fig.turn(t0, dur = 0.5) swivel half a turn on the fold: the double-sided print now faces the other way (each call
 *                           turns it again)
 *   fig.sing(t0, t1, amp = 1)   the singer's lift between t0 and t1 (a small inhale, then chin up, chest out; TALK)
 *   fig.say(words, amp = 1)     lip-sync on words = [{ t0, t1, text? }] (clock words): the mouth opens on each syllable
 *                               (counted from the text), half-open through a phrase, smoothed; the head lifts on long
 *                               (stressed) words and the body follows (TALK)
 *   fig.update(t)           pure function of t; call every sub-frame
 *   fig.anchor(name, out?) → THREE.Vector3 in the figure's GROUP frame (cm; as of the last update):
 *                           'mouth' | 'head' | 'top' | 'chest' | 'feet' | 'handN' | 'handF' | 'band' (where a
 *                           banderole would start: just in front of and above the mouth)
 *   fig.world(name, out?)  → the same point in world space (for look-at targets: use fixed poses, not live ones)
 *   fig.facingNow(t) → 1 | -1   which way it faces on the page at t (facing × turns)
 *   fig.size → { w, h }     its extent in cm (h = standing height including hat)
 *   bandLook(cin, fig, o?) → { place, x, align, width }  a LyricLook placement for the banderole beside the
 *                           figure's mouth on its facing side (o.side: 'auto' | 'front' | 'back'; o.gap design px;
 *                           o.up: fraction of the frame height above the mouth). Spread it into the section's lyrics().
 *   preloadRoles(roles) / FIG    build textures ahead (setup), and the shared constants
 *
 * Every timed call takes times from the caller (word times, usually); calls may be made in setup() in any order;
 * update(t) is a pure function of t. Textures are built once per role + variant and shared by every copy.
 * Owner: builder C (gd-c). The API only grows; tell the director when it changes.
 */

export const FIG = {
  /** a standard man's height on the page (cm) */
  height: 7.6,
  /** the card's thickness (cm) */
  thick: 0.026,
  /** gap between stacked parts (cm) */
  gap: 0.012,
  /** engraving lines per figure unit (a standard man is 1 unit tall) */
  freq: 210,
  /** the hand-colour's strength (matched to gd-book's page washes) */
  washK: 1.18,
  /** the foot-tab glued to the page in front of the feet (figure units) */
  tab: 0.06,
  /** the strut: where it meets the figure's back (fraction of its height) and its length (× that height) */
  strutAt: 0.5,
  strutLen: 1.12,
};

/**
 * THE MOUTH on the head's print (figure units; gd-figures-costume head() draws it at the same place for every role):
 * the open mouth (B) is scaled down from the upper lip's line `top`, within ±halfW of x, so a barely open mouth is a
 * slit `slit` × the full opening's height (GLSL floats as strings)
 */
const MOUTH = { x: '0.043', halfW: '0.016', top: '0.8962', slit: '0.14' };

/**
 * HOW A FIGURE TALKS (say/sing; the user, 2026-10-22: the old-timey talkers looked unnatural, make them smooth and
 * sincere). The mouth follows each word's syllables (counted from its text) and stays a little open through a
 * phrase, opening wider on long syllables, smoothed so it never snaps; the head lifts on the stressed (long) words
 * with weight and settles; the body follows the head a little later; no constant bob.
 */
export const TALK = {
  /** the mouth leads the sound by this long (s) */
  lead: 0.04,
  /** the mouth's opening on a short / long syllable (0..1), and the syllable length that opens it fully (s) */
  openMin: 0.42,
  openMax: 0.92,
  openFull: 0.42,
  /** inside a phrase the lips never quite close (0..1); words closer than `joins` s are one phrase */
  phraseOpen: 0.2,
  joins: 0.28,
  /** the low-pass on the mouth (± s, Hann taps): no snapping open or shut */
  smooth: 0.055,
  smoothTaps: 7,
  /** the head's lift on a stressed word: rad at full stress, the time to its peak (s), and the stress length (s) */
  accent: 0.045,
  accentPeak: 0.2,
  stressDur: 0.32,
  /** the head's lift and lean through a sung phrase (rad), its ease in/out (s), and the small dip (an inhale) before */
  lift: 0.05,
  liftLean: 0.012,
  liftIn: 0.6,
  liftOut: 0.8,
  inhale: 0.02,
  /** the body follows the head this long later, by this fraction of the head's accents (lean) */
  bodyLag: 0.09,
  bodyK: 0.3,
};

/** the joints that follow the upper arm a beat later in every pose change (s), with a little overshoot as they land;
 *  zeta: the damping of a 'spring' pose (lower flops more on its pins; 0.58 overshoots about a tenth) */
const FOLLOW = { elbow: 0.055, head: 0.075, baby: 0.11, over: 0.22 };
/**
 * a 'spring' pose (a quick, accented gesture): its span is the pose's dur x `k`, held between `min` and `max` s, and starts
 * `lead` of the span before its key time, so the arm is mid-swing as the word lands; `over`: the leading joints' overshoot
 * as they land (the followers use FOLLOW.over). Faster or slower gestures: `k`, `min`
 */
const GESTURE_EASE = { k: 1.3, min: 0.36, max: 0.72, lead: 0.3, over: 0.1 };
/** FigOpts.press (a figure lying flat under a flap): its stack opens back out over this much of the rise (0..1 raised) */
const PRESS_OPEN = 0.25;

export interface FigPose {
  armN?: number;
  elbowN?: number;
  armF?: number;
  elbowF?: number;
  head?: number;
  lean?: number;
  bob?: number;
  baby?: number;
}
type FullPose = Required<FigPose>;

const REST: FullPose = { armN: 0.06, elbowN: 0.12, armF: -0.05, elbowF: 0.1, head: 0, lean: 0, bob: 0, baby: 0 };

/** named poses (rad). Facing +x: + swings an arm forward/up toward where the figure looks */
export const POSES: Record<string, FigPose> = {
  rest: REST,
  /** both arms forward, palms up: pleading, offering */
  plead: { armN: 0.95, elbowN: 0.55, armF: 0.75, elbowF: 0.6, head: 0.08, lean: 0.05 },
  /** the near arm points straight ahead */
  point: { armN: 1.45, elbowN: 0.06, armF: -0.05, elbowF: 0.25, head: 0.04, lean: 0.03 },
  /** a fist raised high: the boast */
  boast: { armN: 2.65, elbowN: 0.35, armF: 0.1, elbowF: 1.4, head: 0.2, lean: -0.04 },
  /** a fist shaken at chest height */
  fist: { armN: 0.6, elbowN: 1.6, armF: 0.05, elbowF: 0.3, head: 0.05, lean: 0.04 },
  /** a breezy wave (the near hand up beside the head) */
  wave: { armN: 1.9, elbowN: 1.1, armF: -0.1, elbowF: 0.2, head: 0.1, lean: -0.03 },
  /** a shrug: forearms out, palms up, head cocked */
  shrug: { armN: 0.35, elbowN: 1.45, armF: 0.25, elbowF: 1.4, head: -0.12, lean: -0.02 },
  /** recoil: draw back, hands up */
  recoil: { armN: 0.9, elbowN: 1.3, armF: 0.6, elbowF: 1.5, head: -0.1, lean: -0.14 },
  /** cradling (the washing-woman's baby) */
  cradle: { armN: 0.3, elbowN: 1.75, armF: 0.2, elbowF: 1.8, head: -0.18, lean: 0.02 },
  /** hands on a lectern */
  lectern: { armN: 0.55, elbowN: 0.95, armF: 0.45, elbowF: 0.95, head: 0.02, lean: 0.04 },
  /** one arm out, palm up: presenting */
  present: { armN: 1.05, elbowN: 0.35, armF: 0.0, elbowF: 0.2, head: 0.06, lean: 0.0 },
  /** hand to chin */
  think: { armN: 0.5, elbowN: 2.35, armF: 0.2, elbowF: 1.4, head: -0.08, lean: 0.03 },
  /** hands on hips */
  hips: { armN: -0.5, elbowN: 1.9, armF: 0.45, elbowF: -1.6, head: 0.05, lean: -0.02 },
  /** reaching up and forward */
  reach: { armN: 2.1, elbowN: 0.15, armF: 0.6, elbowF: 0.3, head: 0.25, lean: 0.08 },
  /** beckoning: forearm up, hand toward the face */
  beckon: { armN: 0.7, elbowN: 1.9, armF: -0.05, elbowF: 0.2, head: 0.04, lean: 0.02 },
  /** both hands up, palms out */
  handsUp: { armN: 2.3, elbowN: 0.5, armF: 2.1, elbowF: 0.6, head: 0.1, lean: -0.06 },
  /** a flat palm held out: stop */
  stop: { armN: 1.5, elbowN: 0.55, armF: 0.05, elbowF: 0.4, head: 0.0, lean: 0.06 },
  /** a singer's open gesture */
  gesture: { armN: 1.15, elbowN: 0.7, armF: 0.35, elbowF: 0.55, head: 0.12, lean: 0.0 },
};

// ---------------------------------------------------------------- the material (the book's paper, my engraving)

const INK_RGB = '0.028, 0.022, 0.018';
const GOLD_RGB = '1.0, 0.74, 0.32';

const FIG_VERT_PARS = /* glsl */ `
  varying vec2 vFigUv;
  varying vec2 vFigP;
`;
const FIG_VERT_MAIN = /* glsl */ `
  vFigUv = uv;
  vFigP = position.xy;
`;
const FIG_FRAG_PARS = /* glsl */ `
  ${GD_PAPER_GLSL}
  uniform sampler2D tFigFields;
  uniform sampler2D tFigPhase;
  uniform sampler2D tFigStrokes;
  uniform sampler2D tFigWash;
  uniform float uFigCm;
  uniform vec2 uFigOff;
  uniform float uFigFreq;
  uniform float uFigMouth;
  uniform float uFigBack;
  uniform float uFigThrough;
  uniform float uFigWashK;
  uniform vec4 uFigBox;
  varying vec2 vFigUv;
  varying vec2 vFigP;
  // the mouth: closed lips (G) give way to the open mouth (B), which grows down from the upper lip's line as the
  // jaw drops (a slit first, then the whole opening): one continuous shape, never two drawings crossfading
  float figMouth(vec2 p, vec4 s){
    float m = uFigMouth;
    float k = mix(${MOUTH.slit}, 1.0, m);
    float inMouth = step(abs(p.x - ${MOUTH.x}), ${MOUTH.halfW}) * step(p.y, ${MOUTH.top});
    vec2 q = vec2(p.x, mix(p.y, ${MOUTH.top} - (${MOUTH.top} - p.y) / k, inMouth));
    vec2 quv = vec2((q.x - uFigBox.x) / uFigBox.z, (uFigBox.y + uFigBox.w - q.y) / uFigBox.w);
    float b = texture2D(tFigStrokes, quv).b;
    float closed = s.g * (1.0 - smoothstep(0.06, 0.3, m));
    return max(closed, b * smoothstep(0.0, 0.1, m));
  }
  float figCov(float f, float w){
    float aa = fwidth(f) * 0.95;
    float x = abs(fract(f) - 0.5);
    float c = 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, x);
    return mix(c, w, smoothstep(0.24, 0.6, aa));
  }
  // the burin's work at p (figure units): hatching along the phase field, its width the tone; a crossing family
  // in the darks; stipple where the engraver dotted (faces, hands)
  float figEngrave(vec2 p, float tone, vec2 ph, float stip){
    if (tone < 0.008 && stip < 0.004) return 0.0;
    float wob = 0.07 * sin(p.x * 31.0 + p.y * 13.0) + 0.05 * (vnoise(vec3(p * 70.0, 2.0)) - 0.5);
    float f1 = ph.x * uFigFreq + wob;
    float L = figCov(f1, clamp((tone - 0.07) * 1.18, 0.0, 0.9));
    float w2 = clamp((tone - 0.48) * 1.55, 0.0, 0.8);
    if (w2 > 0.0) L = max(L, figCov(ph.y * uFigFreq * 0.92 + wob * 0.6 + 0.3, w2));
    float w3 = clamp((tone - 0.78) * 2.0, 0.0, 0.7);
    if (w3 > 0.0) L = max(L, figCov((ph.x + ph.y) * 0.7071 * uFigFreq + 0.15, w3));
    if (stip > 0.004) {
      vec2 g = p * uFigFreq * 1.15;
      vec2 i = floor(g);
      vec2 f = fract(g);
      vec2 o = vec2(hash12(i), hash12(i + 7.31)) * 0.5 + 0.25;
      float r = sqrt(clamp(tone, 0.0, 1.0)) * 0.48;
      float d = length(f - o);
      float aa = fwidth(g.x) * 0.9;
      float S = 1.0 - smoothstep(r - aa, r + aa, d);
      S = mix(S, tone * 0.85, smoothstep(0.24, 0.6, aa));
      L = mix(L, S, stip);
    }
    return L;
  }
  vec3 figPerturb(vec3 N, vec3 pos, vec2 p, vec2 g){
    vec3 dp1 = dFdx(pos), dp2 = dFdy(pos);
    vec2 du1 = dFdx(p), du2 = dFdy(p);
    vec3 dp2perp = cross(dp2, N), dp1perp = cross(N, dp1);
    float det = dot(dp1, dp2perp);
    if (abs(det) < 1e-12) return N;
    vec3 gu = (dp2perp * du1.x + dp1perp * du2.x) / det;
    vec3 gv = (dp2perp * du1.y + dp1perp * du2.y) / det;
    return normalize(N - (g.x * gu + g.y * gv));
  }
`;
const FIG_FRAG_MAP = /* glsl */ `
  vec2 figP = vFigP * uFigCm + uFigOff;
  float figAA = length(fwidth(figP));
  vec3 figCol = gdPaperAlbedo(figP, figAA);
  vec4 figF = texture2D(tFigFields, vFigUv);
  vec2 figPh = texture2D(tFigPhase, vFigUv).rg;
  vec4 figS = texture2D(tFigStrokes, vFigUv);
  float figInk = max(figEngrave(vFigP, figF.r, figPh, figF.g), max(figS.r, figMouth(vFigP, figS)));
  // the ink takes the paper's tooth
  float figTooth = vnoise(vec3(figP * 140.0, 7.0));
  figInk = clamp(figInk * (0.86 + 0.24 * figTooth), 0.0, 1.0);
  float figGold = 0.0;
  if (uFigBack > 0.5) {
    // the plain back: paper, the print faintly showing through
    figCol *= 1.0 - 0.07 * figInk;
    figInk = 0.0;
  } else {
    // hand-colour: transparent pigment, granulating, a little denser at its pooled edges (baked in the map)
    vec4 w = texture2D(tFigWash, vFigUv + (vec2(vnoise(vec3(figP * 1.4, 21.0)), vnoise(vec3(figP * 1.4, 37.0))) - 0.5) * 0.004);
    float gran = vnoise(vec3(figP * 40.0, 3.0)) * 0.6 + vnoise(vec3(figP * 8.0, 5.0)) * 0.4;
    vec3 pig = mix(vec3(1.0), w.rgb, clamp(uFigWashK * (0.86 + 0.46 * gran), 0.0, 1.35));
    figCol *= pig;
    figGold = w.a;
    figCol = mix(figCol, vec3(${GOLD_RGB}), figGold);
  }
  figCol = mix(figCol, vec3(${INK_RGB}), figInk * (1.0 - 0.45 * figGold));
  diffuseColor.rgb = figCol;
`;
const FIG_FRAG_ROUGH = /* glsl */ `
  #include <metalnessmap_fragment>
  metalnessFactor = mix(metalnessFactor, 1.0, figGold);
  roughnessFactor = mix(roughnessFactor, 0.46, figGold);
  roughnessFactor = mix(roughnessFactor, 0.62, figInk * 0.8);
`;
const FIG_FRAG_NORMAL = /* glsl */ `
  #include <normal_fragment_maps>
  {
    float e = 0.004;
    float h0 = gdHeight(figP, figAA);
    vec2 g = vec2(gdHeight(figP + vec2(e, 0.0), figAA) - h0, gdHeight(figP + vec2(0.0, e), figAA) - h0) / e;
    normal = figPerturb(normal, -vViewPosition, figP, g);
  }
`;

/**
 * the card's translucency (uFigThrough): a light behind the card (on the other side of the face we see) comes through
 * the paper, warm with the light's own colour and tinted by the print. three's RE_Direct is wrapped, so every light
 * counts, shadowed as usual (the card's own far face is what the shadow map holds, so it doesn't shadow itself)
 */
/** a translucent card turned edge-on to a light keeps this much of it (× its uFigThrough; 0 = none): paper scatters
 *  light round its own edges, so a turning card doesn't go dark for the frames its face grazes the light (the elders'
 *  turn, No. 15 78.3-78.9: each went dark for 2-3 frames) */
const FIG_EDGE = 0.9;
const FIG_FRAG_THROUGH = /* glsl */ `
  #include <lights_physical_pars_fragment>
  void RE_Direct_Fig(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
    RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    float nl = dot(geometryNormal, directLight.direction);
    float thru = uFigThrough * saturate(-nl);
    float edge = uFigThrough * ${FIG_EDGE.toFixed(3)} * (1.0 - abs(nl));
    reflectedLight.directDiffuse += (thru + edge) * directLight.color * BRDF_Lambert(material.diffuseContribution);
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Fig
`;

function figMaterial(pb: PartBuild, cm: number, seed: number, back: boolean, through = 0) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  const U = {
    // the book's paper uniforms (gd-book GD_PAPER_GLSL): a small piece, no fore-edge, a little age
    uGdSize: { value: new THREE.Vector2(40, 40) },
    uGdSeed: { value: 3 + (seed % 7) },
    uGdFore: { value: 0 },
    uGdAge: { value: 0.25 },
    uGdDeckle: { value: 0 },
    uGdPlates: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
    uGdPlateN: { value: 0 },
    tFigFields: { value: pb.fields },
    tFigPhase: { value: pb.phase },
    tFigStrokes: { value: pb.strokes },
    tFigWash: { value: pb.wash },
    uFigCm: { value: cm },
    uFigOff: { value: new THREE.Vector2((seed * 3.7) % 11, (seed * 5.3) % 13) },
    uFigFreq: { value: FIG.freq },
    uFigMouth: { value: 0 },
    uFigBack: { value: back ? 1 : 0 },
    uFigThrough: { value: through },
    uFigWashK: { value: FIG.washK },
    uFigBox: { value: new THREE.Vector4(pb.x0, pb.y0, pb.w, pb.h) },
  };
  m.userData.fig = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = FIG_VERT_PARS + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n' + FIG_VERT_MAIN);
    sh.fragmentShader = FIG_FRAG_PARS + sh.fragmentShader
      .replace('#include <map_fragment>', FIG_FRAG_MAP)
      .replace('#include <metalnessmap_fragment>', FIG_FRAG_ROUGH)
      .replace('#include <normal_fragment_maps>', FIG_FRAG_NORMAL)
      .replace('#include <lights_physical_pars_fragment>', FIG_FRAG_THROUGH);
  };
  m.customProgramCacheKey = () => 'gd-figure';
  return m;
}

/** the cut edge of the card: the paper's pale core (gd-book's CARD.core, shared with every cut piece of the book;
 *  ?card=0 shows the old tan edge) */
const edgeMat = () => new THREE.MeshStandardMaterial({ color: cardCore(0xcfc2a2), roughness: 0.95, metalness: 0 });
/** brass split pins */
let BRASS: THREE.MeshStandardMaterial | null = null;
const brass = () => (BRASS ??= new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: 1, roughness: 0.32 }));

// ---------------------------------------------------------------- geometry: a cut-out card from its cut line

function cardGeometry(pb: PartBuild, thick: number) {
  const cut = pb.cut;
  const n = cut.length;
  const contour = cut.map(([x, y]) => new THREE.Vector2(x, y));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const idx: number[] = [];
  const U = (x: number, y: number) => [(x - pb.x0) / pb.w, (pb.y0 + pb.h - y) / pb.h];
  const z1 = thick / 2, z0 = -thick / 2;
  // front
  for (const [x, y] of cut) {
    pos.push(x, y, z1);
    nor.push(0, 0, 1);
    uv.push(...U(x, y));
  }
  for (const [a, b, c] of tris) idx.push(a, b, c);
  const nFront = idx.length;
  // back (same uv: the print, registered, reads facing the other way from behind)
  for (const [x, y] of cut) {
    pos.push(x, y, z0);
    nor.push(0, 0, -1);
    uv.push(...U(x, y));
  }
  for (const [a, b, c] of tris) idx.push(n + a, n + c, n + b);
  const nBack = idx.length - nFront;
  // the cut edge
  const base = 2 * n;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = cut[i], [bx, by] = cut[(i + 1) % n];
    let tx = bx - ax, ty = by - ay;
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const nx = ty, ny = -tx;
    const k = base + i * 4;
    pos.push(ax, ay, z1, bx, by, z1, bx, by, z0, ax, ay, z0);
    for (let j = 0; j < 4; j++) {
      nor.push(nx, ny, 0);
      uv.push(...U(j === 0 || j === 3 ? ax : bx, j === 0 || j === 3 ? ay : by));
    }
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.addGroup(0, nFront, 0);
  g.addGroup(nFront, nBack, 1);
  g.addGroup(nFront + nBack, idx.length - nFront - nBack, 2);
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------- the role cache

interface RoleKit {
  art: RoleArt;
  geo: Partial<Record<PartName, THREE.BufferGeometry>>;
  front: Partial<Record<PartName, THREE.MeshStandardMaterial>>;
  back: Partial<Record<PartName, THREE.MeshStandardMaterial>>;
  plain: Partial<Record<PartName, THREE.MeshStandardMaterial>>;
  edge: THREE.MeshStandardMaterial;
  /** the paper's scale and seed its materials were built with (a figure's own materials match them) */
  cm: number;
  seed: number;
}
const CACHE = new Map<string, RoleKit>();

function kitFor(role: Role, variant: number): RoleKit {
  const key = `${role}:${variant}`;
  let k = CACHE.get(key);
  if (k) return k;
  const art = buildRole(role, variant);
  const cm = FIG.height * art.stature;
  const seed = ROLES.indexOf(role) * 31 + variant * 7;
  k = { art, geo: {}, front: {}, back: {}, plain: {}, edge: edgeMat(), cm, seed };
  for (const [name, pb] of Object.entries(art.parts) as [PartName, PartBuild][]) {
    k.geo[name] = cardGeometry(pb, FIG.thick / cm);
    k.front[name] = figMaterial(pb, cm, seed, false);
    k.back[name] = figMaterial(pb, cm, seed, false);
    k.plain[name] = figMaterial(pb, cm, seed, true);
  }
  CACHE.set(key, k);
  return k;
}

/** build roles' textures ahead of time (in setup), e.g. preloadRoles([['elder', 0], ['elder', 1]]) */
export function preloadRoles(list: (Role | [Role, number])[]) {
  for (const r of list) {
    const [role, v] = Array.isArray(r) ? r : [r, 0];
    kitFor(role, v);
  }
}

// ---------------------------------------------------------------- the figure

export interface FigOpts {
  role: Role;
  variant?: number;
  height?: number;
  scale?: number;
  facing?: 1 | -1;
  raised?: number;
  stand?: boolean | 'tab' | 'strut' | 'none';
  back?: 'print' | 'plain';
  env?: THREE.Texture;
  seed?: number;
  through?: number;
  press?: number;
}

type PoseKey = { t0: number; dur: number; p: FigPose; ease: 'smooth' | 'spring' };
type Anchor = 'mouth' | 'head' | 'top' | 'chest' | 'feet' | 'handN' | 'handF' | 'band';

const POSE_KEYS: (keyof FullPose)[] = ['armN', 'elbowN', 'armF', 'elbowF', 'head', 'lean', 'bob', 'baby'];

/** each role's own resting pose ('rest' means this for that role): the washer cradles her baby, the King holds his sceptre … */
export const ROLE_REST: Partial<Record<Role, FigPose>> = {
  washer: { armN: 0.3, elbowN: 1.8, armF: 0.25, elbowF: 1.7, head: -0.14 },
  king: { armN: 0.25, elbowN: 1.15, armF: 0.0, elbowF: 0.3, head: 0.06 },
  alchemist: { armN: 0.45, elbowN: 1.05, armF: 0.0, elbowF: 0.25 },
  boss: { armN: 0.75, elbowN: 0.8, armF: 0.45, elbowF: 0.95, head: 0.06 },
  mother: { armN: 0.45, elbowN: 1.35, armF: 0.35, elbowF: 0.9 },
  elder: { armN: 0.2, elbowN: 0.55, armF: 0.0, elbowF: 0.35, head: -0.04 },
};

export class GdFigure {
  readonly group = new THREE.Group();
  readonly role: Role;
  readonly variant: number;
  readonly parts: Partial<Record<PartName, THREE.Group>> = {};
  readonly size: { w: number; h: number };
  private kit: RoleKit;
  /** figure units → cm */
  private cm: number;
  private stand = new THREE.Group();
  private yawG = new THREE.Group();
  private mirror = new THREE.Group();
  private leanG = new THREE.Group();
  private tab: THREE.Mesh | null = null;
  private strut: THREE.Mesh | null = null;
  private poses: PoseKey[] = [];
  private raises: { t0: number; dur: number; to: number }[] = [];
  private raised0: number;
  /** the layer stack's depth while lying flat (FigOpts.press; 1 = as built) and the stack's own z offset (cm) */
  private press = 1;
  private stackZ = 0;
  private stackK = 1;
  private turns: { t0: number; dur: number }[] = [];
  private sinks: { t0: number; dur: number; depth: number }[] = [];
  private sings: { t0: number; t1: number; amp: number }[] = [];
  /** the mouth's syllables (lip-sync, built by say()): each opens to `a` around its nucleus */
  private syl: { t0: number; t1: number; a: number }[] = [];
  /** the phrases said (the lips stay a little open through each) */
  private phrases: { t0: number; t1: number; amp: number }[] = [];
  /** the stressed words (the head lifts on each) */
  private stress: { t: number; a: number }[] = [];
  private headMat: THREE.MeshStandardMaterial | null = null;
  private facing: 1 | -1;
  private J: RoleArt['joints'];
  private pivots: Record<string, Pt> = {};
  /** this role's resting pose */
  readonly rest: FullPose;

  constructor(o: FigOpts) {
    this.role = o.role;
    this.variant = o.variant ?? 0;
    this.kit = kitFor(o.role, this.variant);
    this.rest = { ...REST, ...(ROLE_REST[o.role] ?? {}) };
    const art = this.kit.art;
    this.J = art.joints;
    this.facing = o.facing ?? 1;
    this.raised0 = o.raised ?? 1;
    const cmPerUnit = (o.height ?? FIG.height) * art.stature;
    this.cm = cmPerUnit;
    const scale = o.scale ?? 1;
    this.group.scale.setScalar(scale);
    this.group.add(this.stand);
    this.stand.add(this.yawG);
    this.yawG.add(this.mirror);
    this.mirror.add(this.leanG);
    this.leanG.scale.setScalar(cmPerUnit);
    this.mirror.scale.x = this.facing;
    const T = FIG.thick / cmPerUnit, G = FIG.gap / cmPerUnit;
    const dz = T + G;
    // the back-most layer (the far forearm, 2.6 layers behind the body) rests on the paper, not under it
    this.leanG.position.z = (2.6 * dz + T / 2) * cmPerUnit + 0.004;
    this.press = clamp01(o.press ?? 1);
    this.stackZ = (2.6 * dz + T / 2) * cmPerUnit;
    this.stackK = cmPerUnit;
    const back = o.back ?? 'print';
    const through = o.through ?? 0;
    const J = this.J;
    // part → [pivot, parent, z]
    const layout: Partial<Record<PartName, [Pt, PartName | null, number]>> = {
      body: [[0, 0], null, 0],
      armF: [J.shF, 'body', -2 * dz],
      foreF: [J.elF, 'armF', -dz * 0.6],
      head: [J.neck, 'body', -dz],
      satchel: [[0.02, 0.6], 'body', dz],
      baby: [[0.035, 0.7], 'body', dz],
      armN: [J.shN, 'body', 2 * dz],
      foreN: [J.elN, 'armN', -dz * 0.6],
      lectern: [[0.12, 0.0], null, 4 * dz],
    };
    for (const name of ['body', 'armF', 'foreF', 'head', 'satchel', 'baby', 'armN', 'foreN', 'lectern'] as PartName[]) {
      const geo = this.kit.geo[name];
      const L = layout[name];
      if (!geo || !L) continue;
      const [pv, parentName, z] = L;
      const g = new THREE.Group();
      const parent = parentName ? this.parts[parentName] : null;
      const ppv = parentName ? (layout[parentName]![0]) : ([0, 0] as Pt);
      // a part's group sits at its pivot (relative to its parent's pivot), its card offset back by the pivot
      g.position.set(pv[0] - ppv[0], pv[1] - ppv[1], z);
      if (name === 'lectern') g.position.set(pv[0], pv[1], z);
      (parent ?? this.leanG).add(g);
      // a translucent figure (o.through) has its own materials; the kit's are opaque and shared by every copy
      const own = () => figMaterial(art.parts[name]!, this.kit.cm, this.kit.seed, false, through);
      const front = name === 'head' ? figMaterial(art.parts.head!, cmPerUnit, (o.seed ?? 0) + 5, false, through) : through > 0 ? own() : this.kit.front[name]!;
      if (name === 'head') this.headMat = front;
      const mats = [front, back === 'plain' ? this.kit.plain[name]! : through > 0 ? own() : this.kit.back[name]!, this.kit.edge];
      const mesh = new THREE.Mesh(geo, mats);
      mesh.position.set(-pv[0], -pv[1], 0);
      if (name === 'lectern') mesh.position.set(-pv[0], -pv[1], 0);
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
      this.parts[name] = g;
      this.pivots[name] = pv;
      // a brass split pin at each joint (on the moving part, over its pivot)
      if (name === 'head' || name === 'armN' || name === 'foreN' || name === 'armF' || name === 'foreF' || name === 'baby') {
        const pin = new THREE.Mesh(PIN_GEO, brass());
        const pr = 0.0075;
        pin.scale.set(pr, pr, pr * 0.55);
        pin.position.set(0, 0, T / 2);
        pin.castShadow = true;
        // the head's pin hides behind the collar; the arms' pins show
        if (name !== 'head') g.add(pin);
      }
    }
    // the fold: a foot-tab glued in front of the feet, a strut behind
    if (o.stand !== false && o.stand !== 'none') {
      const paperFlat = new THREE.MeshStandardMaterial({ color: 0xe6dcc0, roughness: 0.92 });
      const tabW = 0.16 * cmPerUnit, tabD = FIG.tab * cmPerUnit;
      this.tab = new THREE.Mesh(new THREE.BoxGeometry(tabW, tabD, FIG.thick), paperFlat);
      this.tab.position.set(0, -tabD / 2, FIG.thick / 2 + 0.002);
      this.tab.receiveShadow = this.tab.castShadow = true;
      this.group.add(this.tab);
      if (o.stand === 'strut') {
        this.strut = new THREE.Mesh(new THREE.BoxGeometry(0.032 * cmPerUnit, 1, FIG.thick), paperFlat);
        this.strut.castShadow = this.strut.receiveShadow = true;
        this.group.add(this.strut);
      }
    }
    if (o.env) {
      this.group.traverse((n) => {
        const me = n as THREE.Mesh;
        if (!me.isMesh) return;
        for (const m of Array.isArray(me.material) ? me.material : [me.material]) {
          const sm = m as THREE.MeshStandardMaterial;
          if (sm.isMeshStandardMaterial) {
            sm.envMap = o.env!;
            sm.envMapIntensity = 0.03;
          }
        }
      });
    }
    const bb = art.parts.body!;
    const hb = art.parts.head!;
    this.size = { w: bb.w * cmPerUnit, h: (hb.y0 + hb.h) * cmPerUnit };
  }

  // ---------------------------------------------------------------- schedule
  pose(t0: number, p: FigPose | string, dur = 0.4, ease: 'smooth' | 'spring' = 'smooth') {
    const pp = p === 'rest' ? this.rest : typeof p === 'string' ? POSES[p] : p;
    if (!pp) throw new Error(`gd-figures: no pose '${p}'`);
    this.poses.push({ t0, dur, p: pp, ease });
    this.poses.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  raise(t0: number, dur = 0.7) {
    this.raises.push({ t0, dur, to: 1 });
    this.raises.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  lower(t0: number, dur = 0.6) {
    this.raises.push({ t0, dur, to: 0 });
    this.raises.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  setRaised(v: number) {
    this.raised0 = v;
    return this;
  }
  turn(t0: number, dur = 0.5) {
    this.turns.push({ t0, dur });
    this.turns.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  /** slide straight down through a slit in the page (a pull-tab mechanism), `depth` cm (default: wholly under) */
  sink(t0: number, dur = 0.5, depth = this.size.h + 0.3) {
    this.sinks.push({ t0, dur, depth });
    return this;
  }
  private sunkAt(t: number) {
    let z = 0;
    for (const k of this.sinks) z += k.depth * minJerk(seg(t, k.t0, k.t0 + k.dur));
    return z;
  }
  sing(t0: number, t1: number, amp = 1) {
    this.sings.push({ t0, t1, amp });
    this.sings.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  /**
   * the mouth (and the head's stresses) on each word: words = [{ t0, t1, text? }] (clock word times). Each word's
   * syllables are counted from its text (or its length), and the mouth opens on each, wider on the long ones.
   */
  say(words: { t0: number; t1: number; text?: string }[], amp = 1) {
    const ws = [...words].filter((w) => w.t1 > w.t0).sort((a, b) => a.t0 - b.t0);
    let ph: { t0: number; t1: number; amp: number } | null = null;
    for (const w of ws) {
      const dur = w.t1 - w.t0;
      const n = Math.max(1, Math.min(6, w.text ? syllables(w.text) : Math.round(dur / 0.22)));
      // the syllables share the word evenly
      for (let i = 0; i < n; i++) {
        const a0 = w.t0 + (dur * i) / n, a1 = w.t0 + (dur * (i + 1)) / n;
        const len = a1 - a0;
        const open = TALK.openMin + (TALK.openMax - TALK.openMin) * clamp01((len - 0.08) / (TALK.openFull - 0.08));
        this.syl.push({ t0: a0 - TALK.lead, t1: a1 - TALK.lead, a: open * amp });
      }
      if (dur >= TALK.stressDur) this.stress.push({ t: w.t0 - TALK.lead, a: amp * clamp01(0.55 + (dur - TALK.stressDur) * 1.2) });
      if (ph && w.t0 - ph.t1 < TALK.joins) ph.t1 = w.t1;
      else {
        ph = { t0: w.t0, t1: w.t1, amp };
        this.phrases.push(ph);
      }
    }
    this.syl.sort((a, b) => a.t0 - b.t0);
    this.stress.sort((a, b) => a.t - b.t);
    this.phrases.sort((a, b) => a.t0 - b.t0);
    return this;
  }

  // ---------------------------------------------------------------- state at t
  /**
   * the pose at t (eased between keys; 'spring' keys overshoot and settle on their pins). The upper arms, the lean
   * and the bob lead; the forearms, the head and the baby follow a beat later and land with a little overshoot, so a
   * gesture travels through the doll instead of every part moving at once (FOLLOW)
   */
  poseAt(t: number): FullPose {
    const cur: FullPose = { ...this.rest };
    for (const k of this.poses) {
      if (t <= k.t0) break;
      const dur = Math.max(0.15, k.dur);
      for (const key of POSE_KEYS) {
        const to = k.p[key];
        if (to === undefined) continue;
        const lag = key === 'elbowN' || key === 'elbowF' ? FOLLOW.elbow : key === 'head' ? FOLLOW.head : key === 'baby' ? FOLLOW.baby : 0;
        let u: number;
        if (k.ease === 'spring') {
          // (sweep 8) a quick gesture, not a snap: a bell-shaped speed over GESTURE_EASE's span, its middle on t0 + a
          // little, a hair of overshoot as it lands. A damped spring here crossed the whole arc in about 3 frames, a
          // one-frame jerk with a kink where it started (the engineer's wave, 152.0; every point and fist in the film)
          const D = Math.min(GESTURE_EASE.max, Math.max(GESTURE_EASE.min, dur * GESTURE_EASE.k));
          const s0 = k.t0 + lag - D * GESTURE_EASE.lead;
          const v = seg(t, s0, s0 + D);
          const b = Math.sin(Math.PI * v);
          u = minJerk(v) + (lag > 0 ? FOLLOW.over : GESTURE_EASE.over) * b * b * v * v;
        } else {
          const v = seg(t, k.t0 + lag, k.t0 + lag + dur * (lag > 0 ? 1.15 : 1));
          const b = Math.sin(Math.PI * v);
          // (sweep 8) sin^2: the overshoot's term has no speed at the end, so the joint comes to rest with no kink
          u = minJerk(v) + (lag > 0 ? FOLLOW.over * b * b * v * v : 0);
        }
        // ease from the value that held at k.t0 (cur, which already blends earlier keys at t: close enough when keys
        // don't overlap; overlapping keys blend smoothly)
        cur[key] = cur[key] + (to - cur[key]) * u;
      }
    }
    return cur;
  }
  raisedAt(t: number) {
    let v = this.raised0;
    for (const r of this.raises) {
      if (t <= r.t0) break;
      const u = seg(t, r.t0, r.t0 + r.dur);
      const e = minJerk(u);
      const from = v;
      v = from + (r.to - from) * e;
      // paper overshoots a little as the fold snaps open, and settles
      if (r.to === 1) v += 0.05 * wobble(t, r.t0 + r.dur * 0.82, 3.2, 0.16);
    }
    return v;
  }
  /** yaw in half-turns at t (0, 1, 2 …, fractional while turning) */
  private turnsAt(t: number) {
    let n = 0;
    for (const k of this.turns) n += minJerk(seg(t, k.t0, k.t0 + k.dur));
    return n;
  }
  facingNow(t: number): 1 | -1 {
    const n = Math.round(this.turnsAt(t));
    return (n % 2 === 0 ? this.facing : -this.facing) as 1 | -1;
  }
  /** how far into a sung phrase at t (0..1: eased in before it, out after it) */
  private singAt(t: number) {
    let s = 0;
    for (const k of this.sings) {
      if (t < k.t0 - TALK.liftIn || t > k.t1 + TALK.liftOut) continue;
      s = Math.max(s, k.amp * minJerk(seg(t, k.t0 - TALK.liftIn * 0.6, k.t0 + TALK.liftIn * 0.4)) * (1 - minJerk(seg(t, k.t1, k.t1 + TALK.liftOut))));
    }
    return s;
  }
  /** the inhale before each sung phrase: the chin dips a hair, then the lift carries it up (0..1) */
  private inhaleAt(t: number) {
    let v = 0;
    for (const k of this.sings) {
      const u = (t - (k.t0 - 0.5)) / 0.55;
      if (u > 0 && u < 1) v = Math.max(v, k.amp * Math.sin(Math.PI * u) ** 2);
    }
    return v;
  }
  /** the head's accents at t: each stressed word lifts the chin with weight and lets it settle (soft-capped) */
  private accentAt(t: number) {
    let a = 0;
    const T = TALK.accentPeak;
    for (const k of this.stress) {
      const x = (t - k.t) / T;
      if (x <= 0) break;
      if (x > 8) continue;
      a += k.a * x * x * Math.exp(2 * (1 - x));
    }
    return Math.tanh(a);
  }
  /** the mouth's raw opening at t: the syllables' bumps over the phrase's half-open lips */
  private mouthRaw(t: number) {
    let m = 0;
    for (const p of this.phrases) if (t > p.t0 - TALK.lead && t < p.t1 - TALK.lead) m = Math.max(m, TALK.phraseOpen * p.amp);
    for (const s of this.syl) {
      if (s.t0 > t + 0.2) break;
      if (t < s.t0 - 0.03 || t > s.t1 + 0.08) continue;
      // open quickly at the onset, hold through the nucleus, close into the next syllable (which overlaps it, so
      // the lips dip between syllables instead of shutting)
      const u = (t - (s.t0 - 0.03)) / (s.t1 + 0.08 - (s.t0 - 0.03));
      const sm = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
      m = Math.max(m, s.a * sm(u / 0.25) * (1 - sm((u - 0.6) / 0.4)));
    }
    return m;
  }
  /** the mouth at t: the raw opening low-passed (Hann taps over ±TALK.smooth) */
  private mouthAt(t: number) {
    if (!this.syl.length) return 0;
    const n = TALK.smoothTaps, r = TALK.smooth;
    let acc = 0, wsum = 0;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      const w = 0.5 + 0.5 * Math.cos(Math.PI * x);
      acc += w * this.mouthRaw(t + x * r);
      wsum += w;
    }
    return clamp01(acc / wsum);
  }

  update(t: number) {
    const P = this.poseAt(t);
    const sing = this.singAt(t);
    // the singer's lift (chin up, chest out) after a small inhale, the head's accents on the stressed words, and the
    // body following the head a little later (TALK)
    const acc = this.accentAt(t), accBody = this.accentAt(t - TALK.bodyLag);
    const headTalk = TALK.lift * sing - TALK.inhale * this.inhaleAt(t) + TALK.accent * acc;
    const leanTalk = TALK.liftLean * sing - TALK.accent * TALK.bodyK * accBody;
    this.parts.armN!.rotation.z = P.armN;
    this.parts.foreN!.rotation.z = P.elbowN;
    this.parts.armF!.rotation.z = P.armF;
    this.parts.foreF!.rotation.z = P.elbowF;
    this.parts.head!.rotation.z = P.head + headTalk;
    if (this.parts.baby) this.parts.baby.rotation.z = P.baby;
    // lean about the feet (negative z-rotation leans toward +x, the facing side)
    this.leanG.rotation.z = -P.lean + leanTalk;
    this.leanG.position.y = P.bob * this.cm;
    const r = this.raisedAt(t);
    const th = clamp01(r) * Math.PI / 2 + (r - clamp01(r)) * Math.PI / 2;
    this.stand.rotation.x = th;
    // pressed flat (press < 1): lying on the page the jointed layers close up (a flap lies over them), and open out
    // again over the first PRESS_OPEN of the rise
    if (this.press < 1) {
      const k = this.press + (1 - this.press) * minJerk(clamp01(r / PRESS_OPEN));
      this.leanG.scale.z = this.stackK * k;
      this.leanG.position.z = this.stackZ * k + 0.004;
    }
    this.yawG.rotation.y = this.turnsAt(t) * Math.PI;
    // slid down through its slit in the page (sink): wholly under the paper, it isn't drawn
    const sunk = this.sunkAt(t);
    this.stand.position.z = -sunk;
    this.stand.visible = sunk < this.size.h + 0.05;
    if (this.headMat) (this.headMat.userData.fig.uFigMouth as { value: number }).value = this.mouthAt(t);
    // the strut: from the figure's back at strutAt of its height to the page behind, its foot sliding in a slit
    if (this.strut) {
      const hs = FIG.strutAt * this.cm;
      const L = FIG.strutLen * hs;
      const ay = hs * Math.cos(th), az = hs * Math.sin(th);
      const by = ay + Math.sqrt(Math.max(0, L * L - az * az));
      const midY = (ay + by) / 2, midZ = az / 2 - FIG.thick;
      this.strut.position.set(0, midY, Math.max(FIG.thick / 2, midZ));
      this.strut.scale.y = Math.hypot(by - ay, az);
      this.strut.rotation.x = Math.atan2(-az, by - ay);
      this.strut.visible = r > 0.02;
    }
  }

  // ---------------------------------------------------------------- anchors
  private local(name: Anchor): { part: PartName; p: Pt } {
    const J = this.J;
    switch (name) {
      case 'mouth': return { part: 'head', p: J.mouth };
      case 'band': return { part: 'head', p: [J.mouth[0] + 0.06, J.mouth[1] + 0.04] };
      case 'head': return { part: 'head', p: [0.0, 0.93] };
      case 'top': return { part: 'head', p: [0.0, (this.kit.art.parts.head!.y0 + this.kit.art.parts.head!.h)] };
      case 'chest': return { part: 'body', p: [0.0, 0.72] };
      case 'feet': return { part: 'body', p: [0.0, 0.0] };
      case 'handN': return { part: 'foreN', p: J.handN };
      case 'handF': return { part: 'foreF', p: J.handF };
    }
  }
  /** a named point in world space (as of the last update) */
  world(name: Anchor, out = new THREE.Vector3()) {
    const { part, p } = this.local(name);
    const g = this.parts[part]!;
    const pv = this.pivots[part];
    g.updateWorldMatrix(true, false);
    return out.set(p[0] - pv[0], p[1] - pv[1], 0).applyMatrix4(g.matrixWorld);
  }
  /** a named point in the figure group's frame (cm × scale; as of the last update) */
  anchor(name: Anchor, out = new THREE.Vector3()) {
    this.world(name, out);
    this.group.updateWorldMatrix(true, false);
    return this.group.worldToLocal(out);
  }
}

/** a word's syllables, roughly (vowel groups; a silent final e; at least one) */
export function syllables(word: string) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 1;
  const groups = w.match(/[aeiouy]+/g)?.length ?? 1;
  const silentE = w.length > 3 && /[^aeiouy]e$/.test(w) && !/[^aeiouy]le$/.test(w) ? 1 : 0;
  return Math.max(1, groups - silentE);
}

const PIN_GEO = (() => {
  const g = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  g.rotateX(Math.PI / 2);
  return g;
})();

/**
 * A LyricLook placement for a banderole beside the figure's mouth, on the side it faces on screen (or o.side).
 * Keeps the scroll inside the frame (its swallowtails need ~100 design px at each end).
 */
export function bandLook(cin: Cinema, fig: GdFigure, o: { side?: 'auto' | 'front' | 'back'; gap?: number; up?: number; maxWidth?: number } = {}): Pick<LyricLook, 'place' | 'x' | 'align' | 'width'> {
  const m = cin.project(fig.world('mouth'));
  const f = cin.project(fig.world('band'));
  const W = cin.W, H = cin.H;
  let right = f.x >= m.x;
  if (o.side === 'back') right = !right;
  const gap = o.gap ?? 90;
  const up = o.up ?? 0.02;
  const margin = 110;
  const maxW = o.maxWidth ?? 0.62;
  // keep the whole scroll (and its swallowtails) inside the frame, even when the singer is half out of it
  const place = Math.min(0.9, Math.max(0.12, m.y / H - up));
  if (right) {
    const x0 = Math.max(margin, Math.min(m.x + gap, W * 0.6));
    const width = Math.max(0.28, Math.min(maxW, (W - margin - x0) / W));
    return { place, x: x0 / W, align: 'left', width };
  }
  const x1 = Math.min(W - margin, Math.max(m.x - gap, W * 0.4));
  const width = Math.max(0.28, Math.min(maxW, (x1 - margin) / W));
  return { place, x: x1 / W, align: 'right', width };
}
