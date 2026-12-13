import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, clamp01, path } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { icStudio } from '../../../heroes/ic-musicbox.ts';
import { Saucer, PredictionBubble, ScopeIris, drawScopeHUD } from '../../../heroes/ic-saucer.ts';
import { drawStamp, tagReady } from '../../../heroes/ic-tag.ts';
import { chorusWorld, poseOpening, type World as ChWorld } from './ch-set.ts';
import { DayEarth } from './v1-earth.ts';
import { Campfire, CAMP_CAM } from './v1-camp.ts';
import { TasteScan } from './v1-scan.ts';
import { Town, TOWN } from './v1-dive.ts';
import { chip, leader, EDGE, CREAM, INK } from './v1-hud.ts';
import { v1Times, type V1Times } from './v1-time.ts';
import { BokehLights } from './intro-sparkle.ts';
import { V1, SHARED } from '../copy.ts';
import { IC } from '../palette.ts';
import { layFilmLook } from '../look.ts';

/**
 * VERSE 1 · 10.41–31.06 · "The aliens' guess" (builder B). Storyboard: docs/storyboard-05.md (VERSE 1).
 * Heroes: heroes/ic-saucer.ts (the saucer, the two toy aliens, the scope iris, the prediction
 * bubbles), v1-earth.ts (Earth a million years ago), v1-camp.ts (the campfire), v1-scan.ts (the
 * taste scan), v1-dive.ts (the town and the store), builder A's heroes/ic-aisle.ts (the landing).
 *
 * Shots (chosen by frame time; each cuts just before its line's word):
 *   A  10.41 → "Aliens"+A_LEN    out of the mirror's stars, the camera tilts down to Earth a million
 *                                 years ago (no city lights; dusk line under the saucer) as the chrome
 *                                 saucer glides in; EARTH · 1,000,000 YEARS AGO        "Aliens up in"
 *   B  → "watching"              inside the bubble canopy: the two toy aliens at the brass scope; the
 *                                 little one leans into the eyepiece                    "orbit,"
 *   C  → "Trained"               the scope's iris view: hunter-gatherers round a fire at dusk on the
 *                                 savanna (firelight silhouettes); one eats berries on "eat"   "watching cavemen eat"
 *   D  → "Smarter"               the little alien's thought bubble (TRAINED BY EVOLUTION · TO CRAVE:
 *                                 ENERGY); on "Someday" a jerrycan appears in it; on "jet fuel" it pours
 *                                 neat into a rocks glass (PREDICTION #1)   "Trained to crave energy! Someday they'll drink jet fuel, neat!"
 *   E  → "it's"                  the smarter alien (THE SMARTER ALIEN), brain aglow; on "No," it pokes the
 *                                 bubble and it pops; WRONG stamps on the second "no"   "Smarter alien said, 'No, no,"
 *   F  → "They'll"               its taste scan: a hologram tongue, three kinds of tastebud wired to a
 *                                 REWARD lamp; SUGAR, SALT, FAT light one per word     "it's sugar, salt, and fat"
 *   G  → "(Close!)"              its own bubble: raw bear fat; honey pours on "honey", salt flakes fall on
 *                                 "salt flakes" and settle "on top of that" (PREDICTION #2)   "They'll eat bear fat drenched in honey, salt flakes on top of that!"
 *   H  → "Walk"                  CLOSE! (mint) then BUT NO! (red) stamp over it      "(Close!) (But no!)"
 *   I  → 31.06                   the dive: down to Earth while a million years fly by (the counter rolls
 *                                 to TODAY, the night side lights up), through the clouds onto a
 *                                 supermarket (its sign), through the skylight, down to the freezer
 *                                 aisle's mouth: ch1's first frame                     "Walk into the supermarket, look what's in the cold:"
 * Words: copy.ts V1. Word times: v1-time.ts. Edit map: ../EDIT.md (Verse 1).
 *
 * The polish pass (mv-05, 2026-10-23): each shot holds or makes one slow eased move. A no longer tilts down
 * from the empty stars or pans with the saucer: it opens on the planet and the saucer flies into the still
 * frame. D cuts into the jet-fuel bubble on "Someday" and G into the bear-fat bubble on "They'll" (they were
 * fast pushes); no kicks on the pop and the stamps. The dive (I) is three calm shots instead of a crash zoom,
 * a whiteout and a swoop: the planet turning while the counter rolls a million years down to TODAY; a cut on
 * "supermarket" to the store from the sky, sinking toward its skylight; a cut on "look" to the aisle's mouth,
 * one slow push that comes to rest on ch1's first frame.
 */

// ---------------------------------------------------------------- tweakables
/** shot A lasts this long after "Aliens" starts */
const A_LEN = 0.72;
/** cuts land this long before their word */
const CUT_LEAD = 0.08;
/** the space set sits this high above the town (the town owns the origin: builder A's aisle) */
const SPACE_Y = 1000;
/** the campfire set (scope view) */
const CAMP_AT = new THREE.Vector3(3000, 0, 0);
/** Earth: radius, the saucer's altitude above the surface (world units) */
const EARTH_R = 200;
const ALT = 40;
/** the sun, from the left (space-set world direction) */
const SUN_DIR = new THREE.Vector3(-1, 0.22, -0.12).normalize();
/** where the saucer glides in from (outside the frame's right edge), and how long it takes (s from v1's start) on a
 *  minJerk ease; the glide starts GLIDE_LEAD before v1's first frame (the saucer is still out of frame at the cut), so
 *  it can fly slower. (It was 7.5, 0.9, -3.5 over 1.45 s on easeInOutCubic, whose middle is 3× the average speed:
 *  76 px/frame) */
const SAUCER_FROM = new THREE.Vector3(7.1, 0.85, -3.3);
const GLIDE = 1.45;
const GLIDE_LEAD = 0.3;
/** the naive alien's look through the scope (its pose at the eyepiece is solved in ic-saucer.ts `PEER`): it starts to lean in
 *  PEER_IN[0] after shot B's cut and has its eye at the eyepiece PEER_IN[1] before "watching"; it lifts off from D's cut over
 *  PEER_OUT seconds. Near hand and head go with it */
const PEER_IN = [0.1, 0.22] as const;
const PEER_OUT = 0.55;
/** the thought bubbles: centres (space local) and radii */
const JET_AT = new THREE.Vector3(-0.62, 1.72, 0.62);
const FAT_AT = new THREE.Vector3(0.72, 1.74, 0.55);
const BUBBLE_R = 0.44;
/** the softbox on the product inside the active bubble (point light power) */
const PRODUCT_KEY = 0.45;
/** the bubble grows over this long from its first word */
const GROW = 0.55;
/** the jerrycan tips this long before "jet" (the stream lands on "jet") */
const POUR_LEAD = 0.36;
/** the hologram (space local) and its scale */
const SCAN_AT = new THREE.Vector3(1.25, 1.2, 0.9);
const SCAN_S = 0.6;
/** 9:16: the taste scan's lens distance (m) and its aim's x offset: SUGAR pops to 1.35x on "sugar" at the frame's right,
 *  and at 1.7 m, -0.1 it ran past the edge ("SUGA", 20.8; mv-sweep-3) */
const SCAN_P = { d: 1.8, x: -0.06 };
/** shot B: the orbit round the canopy (radians, start → end). It ends side-on to the eyepiece, so the clear air between the
 *  little alien's eye and the eyecup is what we see as we cut into the scope (it used to end looking along the tube) */
const B_ORBIT: [number, number] = [0.3, -0.1];
/** shot E: how far toward the bubble the push goes (0..1 of the way to its close-up) */
const E_PUSH = 0.6;
/** the bubble pops this long before the second "no" lands (the WRONG stamp lands on it) */
const POP_LEAD = 0.06;
/** the stamps: when each lands (relative to its word) */
const WRONG_LAG = 0.0;
/** shot H's stamps, offset from the bear-fat dish on screen (design px, [x, y]): CLOSE! and then BUT NO! over it.
 *  16:9 sits CLOSE! lower and clear of the PREDICTION #2 plate (at [-120, -90] its top was cut by the frame's top edge
 *  and its left edge butted the plate, 26.1-27.3); BUT NO! lands beside it, each whole (it used to cover CLOSE!'s corner) */
const STAMP_AT = { close: { l: [-90, -50], p: [-30, -180] }, butNo: { l: [195, 150], p: [30, 44] } } as const;
/** the dive: the counter rolls over [walk, walk + COUNT]; the cut to the store from the sky lands CUT_LEAD
 *  before "supermarket" */
const COUNT = 0.95;
/** inside the store from this long before "look" */
const IN_LEAD = 0.18;
/** the dive's planet shot: a slow push (fov from → to, landscape / portrait) */
const DIVE_EARTH_FOV = { l: [34, 24], p: [56, 42] };
/** the dive's store shot: the camera sinks from FROM to TO (offsets from the skylight: across, height, back) */
const DIVE_TOWN = { from: new THREE.Vector3(10, 41, 67), to: new THREE.Vector3(8.8, 36, 58), fromP: new THREE.Vector3(7, 60, 78), toP: new THREE.Vector3(6, 54, 70), look: new THREE.Vector3(0, -4, 5), lookP: new THREE.Vector3(0, -5, -2) };
/** the cloud deck's opacity in the store shot (it sits around the camera's height: a few soft wisps, never a veil) */
const TOWN_CLOUDS = 0.0;
/** the store shot's lens: a shallow focus on the store, which makes the town a model on a table (tilt-shift) */
const DIVE_TOWN_AP = 0.6;
/** THE TOWN AS A MINIATURE (sweep 10 round 8; `&mini=0` shows the before). The store shot is a model on a table: a
 *  real tilt-shift: the focus on the roof's front edge, over the awning (`fy` m up, `fz` m in z: the sign and the shop
 *  front stay sharp), the aperture `ap` (m; `apP` in 9:16, whose camera stands higher; there the focus sits on the roof's
 *  sign, `fzP` -6, between SUPERMARKET (z -9.5) and the shop front (z 6), so the sign is crisp and the awning still reads:
 *  at apP 2.6 the sign went soft, at fzP -1 it was a touch soft at full size; the third builder's pair is
 *  `out/review/mv10/05/r8/mini3_0028.700_9x16_left-before.jpg`) wide enough that the near bays
 *  and the far houses go soft as a macro lens sees a model. At ap 2 the sign itself goes soft. Look-dev:
 *  `&mini=ap:1.2,apP:2,fy:5,fz:2`. */
const MINI_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('mini');
const MINI = { on: MINI_Q !== '0', ap: 1.5, apP: 1.9, fy: 5, fz: 2, fzP: -6 };
if (MINI_Q && MINI_Q !== '0' && MINI_Q !== '1')
  for (const kv of MINI_Q.split(',')) {
    const [k, v] = kv.split(':');
    if (k === 'ap' || k === 'apP' || k === 'fy' || k === 'fz' || k === 'fzP') MINI[k] = Number(v);
  }
/** the store shot's grade: clear daylight (the verse's bloom and halation are for space and milked the town) */
const TOWN_GRADE = { exposure: 0.96, bloom: 0.1, halation: 0.04, contrast: 1.14, saturation: 1.22, vignette: 0.3 };
/** the dive's inside shot: the push starts this far behind ch1's first camera (m) and comes to rest on it */
const DIVE_IN_BACK = 0.9;
/** ch1's first camera (builder A, chorus.ts 'open' at its start): the dive lands exactly here */
const CH1_CAM = { l: { pos: new THREE.Vector3(0.1, 1.28, 1.25), fov: 44 }, p: { pos: new THREE.Vector3(0.05, 1.32, 1.6), fov: 62 }, tgt: new THREE.Vector3(0.25, 1.12, -9), ap: 0.012, focus: 4.5 };
/** how far the Earth turns under the dive (radians; a hint of time passing, the city lights do the rest) */
const DIVE_SPIN = 0.35;
/** the dive's wide on the planet: where the camera sits (direction from the Earth's centre) and the sunlit point it zooms into */
const ZOOM_FROM = new THREE.Vector3(0.12, 0.42, 1);
const ZOOM_INTO = new THREE.Vector3(-0.3, 0.5, 0.8);
/** shutter in the dive (fraction of a frame) */
const DIVE_SHUTTER = 0.25;
/** grade */
const GRADE = { exposure: 1.0, bloom: 0.34, bloomRadius: 0.75, halation: 0.2, vignette: 0.42, grain: 0.045, contrast: 1.06, saturation: 1.1 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I';
interface World {
  space: THREE.Group;
  earth: DayEarth;
  saucer: Saucer;
  jet: PredictionBubble;
  fat: PredictionBubble;
  scan: TasteScan;
  iris: ScopeIris;
  camp: Campfire;
  campGroup: THREE.Group;
  town: Town;
  ch: ChWorld;
  sun: THREE.DirectionalLight;
  bounce: THREE.HemisphereLight;
  canopyKey: THREE.PointLight;
  productKey: THREE.PointLight;
  stars: BokehLights;
  earthQ0: THREE.Quaternion;
}
let W: World;
let T: V1Times;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const SP = (x: number, y: number, z: number) => new THREE.Vector3(x, y + SPACE_Y, z);
const sp = (v: THREE.Vector3) => v.clone().add(V3(0, SPACE_Y, 0));

function starts() {
  return {
    A: T.t0,
    B: T.aliens + A_LEN,
    C: T.watching - CUT_LEAD,
    D: T.trained - CUT_LEAD,
    E: T.smarter - CUT_LEAD,
    F: T.its - CUT_LEAD,
    G: T.theyll - CUT_LEAD,
    H: T.close - CUT_LEAD,
    I: T.walk - CUT_LEAD,
  };
}
const ORDER: Shot[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
function shotAt(t: number): Shot {
  const s = starts();
  let r: Shot = 'A';
  for (const k of ORDER) if (t >= s[k]) r = k;
  return r;
}
const shotStart = (s: Shot) => starts()[s];
const shotEnd = (s: Shot) => {
  const i = ORDER.indexOf(s);
  return i < ORDER.length - 1 ? starts()[ORDER[i + 1]] : T.t1;
};

// ---------------------------------------------------------------- motion
/** the saucer's glide in, 0..1 */
function glide(t: number) {
  return minJerk(seg(t, T.t0 - GLIDE_LEAD, T.t0 + GLIDE));
}
function saucerPos(t: number) {
  const u = glide(t);
  return SAUCER_FROM.clone().lerp(V3(0, 0, 0), u).add(V3(0, 0.03 * Math.sin(t * 1.4), 0));
}
const grow = (t: number, t0: number) => seg(t, t0, t0 + GROW);
function jetPour(t: number) {
  return seg(t, T.jet - POUR_LEAD, T.neatEnd + 0.05);
}
function honeyAt(t: number) {
  return seg(t, T.honey - 0.12, T.flakes + 0.55);
}
function saltAt(t: number) {
  return seg(t, T.salt2 - 0.05, T.that + 0.35);
}
/** the dive: the space part's progress, the town part's, the inside part's */
function divePhase(t: number) {
  void t;
  const white = T.supermarket - CUT_LEAD;
  const inside = T.look - IN_LEAD;
  return { white, inside };
}

// ---------------------------------------------------------------- cameras
function fovP(ctx: SectionCtx, l: number, p: number) {
  return ctx.cin.portrait ? p : l;
}
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus?: number;
  ap: number;
}
/** the camera at sub-frame time t in shot s; the dive's phase cuts (into the town at the whiteout, inside at the
 *  skylight) switch on the output frame's time ft, with the sets (see update), so no frame mixes two phases */
function camFor(ctx: SectionCtx, s: Shot, t: number, ft: number): Cam {
  const P = ctx.cin.portrait;
  const a = shotStart(s);
  const b = shotEnd(s);
  const u = easeInOutCubic(seg(t, a, b));
  switch (s) {
    case 'A': {
      // the stars and the planet (the mirror's stars cut to space's), the saucer flying into the still frame to
      // where it comes to rest; one slow drift in (the camera never pans with the saucer)
      const pos = P ? SP(2.4, 3.9, 8.2) : SP(2.9, 3.2, 6.8);
      pos.add(V3(-0.5, -0.4, -0.7).multiplyScalar(minJerk(seg(t, a, b))));
      const rest = SP(0, P ? -0.2 : -0.45, 0);
      return { pos, tgt: rest, fov: fovP(ctx, 36, 58), focus: pos.distanceTo(sp(saucerPos(t))), ap: 0.02 };
    }
    case 'B': {
      // a slow orbit round the canopy as the little one leans in; focus racks from it to the smarter one
      const c = SP(0.02, 0.8, 0.08);
      const ang = lerp(B_ORBIT[0], B_ORBIT[1], u);
      const r = P ? 2.3 : 1.95;
      const pos = c.clone().add(V3(Math.sin(ang) * r, P ? 0.28 : 0.22, Math.cos(ang) * r));
      // focus racks from the smarter one to the little one's eye at the eyepiece, the thing we cut away from
      const eye = W.saucer.anchor('scopeEye');
      const smart = W.saucer.anchor('smartHead');
      const rack = smooth(seg(t, a + 0.1, b - 0.35));
      const fpt = smart.clone().lerp(eye, rack);
      return { pos, tgt: c, fov: fovP(ctx, 30, 50), focus: pos.distanceTo(fpt), ap: 0.014 };
    }
    case 'C': {
      // the scope's view: low, across the fire at the sunset; a slow creep in, focus racking in as the iris opens
      const pos = CAMP_CAM.pos.clone().add(CAMP_AT).add(V3(0, 0, -0.45 * u));
      const tgt = CAMP_CAM.tgt.clone().add(CAMP_AT);
      const rack = smooth(seg(t, a + 0.05, a + 0.4));
      const f = pos.distanceTo(CAMP_AT.clone().add(V3(0, 0.8, -1.2)));
      return { pos, tgt, fov: fovP(ctx, CAMP_CAM.fov - 3 * u, 56 - 4 * u), focus: lerp(f * 0.4, f, rack), ap: 0.005 };
    }
    case 'D': {
      // on the little alien and its bubble, then a cut into the bubble on "Someday" for the pour (a slow creep)
      const push = ft < T.someday - CUT_LEAD ? 0 : 0.88 + 0.12 * minJerk(seg(t, T.someday - CUT_LEAD, b));
      const p0 = P ? SP(0.3, 1.5, 3.6) : SP(0.55, 1.4, 3.0);
      const p1 = sp(JET_AT).add(P ? V3(0.32, 0.02, 1.25) : V3(0.36, 0.04, 1.02));
      const pos = p0.lerp(p1, push);
      const t0 = SP(-0.42, 1.28, 0.38);
      const tgt = t0.lerp(sp(JET_AT).add(V3(0, -0.05, 0)), push);
      return { pos, tgt, fov: fovP(ctx, lerp(34, 30, push), lerp(54, 48, push)), focus: pos.distanceTo(push > 0.5 ? sp(JET_AT) : SP(-0.36, 0.95, 0.12)), ap: 0.014 };
    }
    case 'E': {
      // on the smarter alien and the bubble; on "No, no" the camera pushes toward the bubble, kicks on the pop, eases back
      const wide = P ? SP(0.15, 1.45, 4.0) : SP(0.25, 1.4, 3.3);
      const wideT = SP(-0.12, P ? 1.25 : 1.2, 0.35);
      const near = sp(JET_AT).add(P ? V3(0.35, -0.1, 1.75) : V3(0.45, -0.12, 1.35));
      const push = minJerk(seg(t, a, T.no2 - POP_LEAD));
      const back = smooth(seg(t, T.no2 + 0.1, b));
      const k = E_PUSH * push * (1 - 0.3 * back);
      const pos = wide.clone().lerp(near, k);
      const tgt = wideT.clone().lerp(sp(JET_AT).add(V3(0.05, -0.12, 0)), k * 0.9);
      const fpt = SP(0.3, 0.9, 0.2).lerp(sp(JET_AT), k);
      return { pos, tgt, fov: fovP(ctx, 36, 56), focus: pos.distanceTo(fpt), ap: 0.012 };
    }
    case 'F': {
      // close on the hologram, a slow arc
      const c = sp(SCAN_AT).add(V3(0, 0.12, 0));
      const ang = lerp(0.12, 0.3, u);
      // (9:16: SCAN_P a touch further back and right, so SUGAR's pop on "sugar" stays inside the right edge)
      const d = P ? SCAN_P.d : 1.3;
      const pos = c.clone().add(V3(Math.sin(ang) * d, 0.22, Math.cos(ang) * d));
      return { pos, tgt: c.clone().add(V3(P ? SCAN_P.x : -0.1, P ? -0.02 : -0.16, 0)), fov: fovP(ctx, 38, 56), focus: pos.distanceTo(c), ap: 0.008 };
    }
    case 'G': {
      // the smarter alien and its bubble growing; a cut on "bear" into the bubble, close: a product shot of the
      // slab (a slow creep)
      const cutB = T.bear - CUT_LEAD;
      const push = ft < cutB ? 0.1 * minJerk(seg(t, a, cutB)) : 0.88 + 0.12 * minJerk(seg(t, cutB, T.honey - 0.1));
      const prod = sp(FAT_AT).add(V3(0.01, -0.12, 0));
      const p0 = P ? SP(1.15, 1.45, 2.9) : SP(1.35, 1.38, 2.3);
      const p1 = prod.clone().add(P ? V3(0.08, 0.12, 0.95) : V3(0.12, 0.14, 0.72));
      const pos = p0.lerp(p1, push);
      const tgt = SP(0.55, 1.2, 0.2).lerp(prod, push);
      // a slow drift round the slab once we're there
      pos.add(V3(-0.1, 0, 0).multiplyScalar(smooth(seg(t, T.honey - 0.1, b))));
      return { pos, tgt, fov: fovP(ctx, lerp(34, 30, push), lerp(54, 48, push)), focus: pos.distanceTo(prod), ap: 0.008 };
    }
    case 'H': {
      // hold on the slab, easing back so the stamps and the smarter alien below fit
      const prod = sp(FAT_AT).add(V3(0.01, -0.12, 0));
      const m = minJerk(seg(t, a, b));
      const pos = prod.clone().add(P ? V3(0.0, lerp(0.12, 0.05, m), lerp(0.95, 1.35, m)) : V3(lerp(0.02, 0.15, m), lerp(0.14, 0.05, m), lerp(0.72, 1.2, m)));
      const tgt = prod.clone().add(V3(0, lerp(0.0, -0.1, m), 0));
      return { pos, tgt, fov: fovP(ctx, lerp(30, 32, m), lerp(48, 50, m)), focus: pos.distanceTo(prod), ap: 0.008 };
    }
    default: {
      // I: the dive
      const { white, inside } = divePhase(ft);
      if (ft < white) {
        // the whole planet turning while a million years go by (the terminator creeps, the night side lights up
        // with cities, the counter rolls to TODAY); one slow push in
        const k = minJerk(seg(t, a, white));
        const C = SP(0, -EARTH_R - ALT, 0);
        const pos = C.clone().add(ZOOM_FROM.clone().normalize().multiplyScalar(EARTH_R * 3.9));
        const tgt = C.clone().add(ZOOM_INTO.clone().normalize().multiplyScalar(EARTH_R)).lerp(C, 0.25);
        const f = P ? DIVE_EARTH_FOV.p : DIVE_EARTH_FOV.l;
        return { pos, tgt, fov: lerp(f[0], f[1], k), focus: pos.distanceTo(tgt), ap: 0.0 };
      }
      if (ft < inside) {
        // the store from the sky, its sign painted on the roof; the camera sinks slowly toward the skylight
        const k = minJerk(seg(t, white, inside));
        const sk = TOWN.skylight;
        const P2 = ctx.cin.portrait;
        const pos = V3(sk.x, 0, sk.z).add((P2 ? DIVE_TOWN.fromP : DIVE_TOWN.from).clone().lerp(P2 ? DIVE_TOWN.toP : DIVE_TOWN.to, k));
        const tgt = V3(sk.x, TOWN.roofY, sk.z).add(P2 ? DIVE_TOWN.lookP : DIVE_TOWN.look);
        return MINI.on
          ? { pos, tgt, fov: fovP(ctx, 42, 54), focus: pos.distanceTo(V3(0, MINI.fy, P2 ? MINI.fzP : MINI.fz)), ap: P2 ? MINI.apP : MINI.ap }
          : { pos, tgt, fov: fovP(ctx, 42, 54), focus: pos.distanceTo(V3(0, TOWN.roofY, -4)), ap: DIVE_TOWN_AP };
      }
      // inside: the aisle's mouth; one slow push that comes to rest on ch1's first frame (ch1 starts at rest there)
      const k = minJerk(seg(t, inside, T.t1));
      const end = P ? CH1_CAM.p : CH1_CAM.l;
      const pos = end.pos.clone().add(V3(0, 0, DIVE_IN_BACK * (1 - k)));
      return { pos, tgt: CH1_CAM.tgt.clone(), fov: end.fov, focus: CH1_CAM.focus, ap: CH1_CAM.ap };
    }
  }
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  shutter: (_ctx, t) => (!T ? 0.5 : shotAt(t) === 'I' ? DIVE_SHUTTER : 0.5),

  async setup(ctx) {
    layFilmLook(ctx.cin);
    T = v1Times(ctx);
    const cin = ctx.cin;
    const spaceEnv = icStudio(cin.renderer, 'space');
    const candy = icStudio(cin.renderer, 'candy');
    // ---- space set (raised above the town)
    const space = new THREE.Group();
    space.position.y = SPACE_Y;
    ctx.group.add(space);
    const earth = new DayEarth(cin.lensUniforms);
    space.add(earth.mesh);
    const saucer = new Saucer();
    saucer.setEnv(spaceEnv, 1);
    saucer.setCanopyEnv(icStudio(cin.renderer, 'canopy'), 1);
    saucer.naive.setEnv(candy, 0.9);
    saucer.smart.setEnv(candy, 0.9);
    space.add(saucer.group);
    const jet = new PredictionBubble('jetfuel', { canLabel: V1.canLabel });
    jet.setEnv(candy, 1);
    space.add(jet.group, jet.trail);
    const fat = new PredictionBubble('bearfat');
    fat.setEnv(candy, 1);
    space.add(fat.group, fat.trail);
    const scan = new TasteScan(V1.scan.zones, V1.scan.reward);
    await scan.ready;
    scan.group.scale.setScalar(SCAN_S);
    space.add(scan.group);
    const sun = new THREE.DirectionalLight(0xfff2e6, 3.4);
    sun.position.copy(SUN_DIR).multiplyScalar(30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -3;
    sun.shadow.camera.right = 3;
    sun.shadow.camera.top = 3;
    sun.shadow.camera.bottom = -3;
    sun.shadow.bias = -0.0005;
    space.add(sun, sun.target);
    const bounce = new THREE.HemisphereLight(0x101830, 0x5a8cff, 0.9);
    space.add(bounce);
    const canopyKey = new THREE.PointLight(0xfff0f6, 1.6, 4, 1.6);
    canopyKey.position.set(0.2, 1.05, 0.5);
    space.add(canopyKey);
    // the softbox for whatever product is in the active thought bubble (front-left, warm white)
    const productKey = new THREE.PointLight(0xfff4ea, 0, 3, 1.6);
    space.add(productKey);
    const stars = new BokehLights(cin.lensUniforms, { n: 60, center: V3(0, 8, -30), size: V3(60, 30, 10), colors: ['#ffffff', IC.cream, '#cfe0ff'] });
    stars.mainCamera = cin.camera;
    space.add(stars.points);
    // the Earth: its campfire straight under the saucer, the sun on the horizon there (dusk)
    const earthQ0 = new THREE.Quaternion().setFromUnitVectors(earth.fireDir.clone(), V3(0, 1, 0));
    // ---- the scope's world
    const campGroup = new THREE.Group();
    campGroup.position.copy(CAMP_AT);
    ctx.group.add(campGroup);
    const camp = new Campfire();
    await camp.ready;
    camp.setEnv(candy, 0.04);
    campGroup.add(camp.group);
    const iris = new ScopeIris();
    iris.setEnv(candy);
    ctx.group.add(iris.group);
    // ---- the town and builder A's aisle (at the origin)
    await tagReady();
    const town = await Town.build(V1.dive.sign);
    town.setEnv(candy, 0.5);
    ctx.group.add(town.group);
    // builder A's chorus world (one shared instance; chorus.ts re-parents it back when ch1 takes the screen)
    const ch = await chorusWorld(cin);
    W = { space, earth, saucer, jet, fat, scan, iris, camp, campGroup, town, ch, sun, bounce, canopyKey, productKey, stars, earthQ0 };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    const P = cin.portrait;
    const { white, inside } = divePhase(sub.frameT);
    const inSpace = s !== 'C' && !(s === 'I' && sub.frameT >= white);
    const inCamp = s === 'C';
    const inTown = s === 'I' && sub.frameT >= white;
    W.space.visible = inSpace;
    W.campGroup.visible = inCamp;
    W.town.group.visible = inTown;
    if (inTown && W.ch.root.parent !== ctx.group) ctx.group.add(W.ch.root);
    // (the aisle runs on past the store's back wall: from the air only its own doors' light should show, so it waits inside)
    W.ch.root.visible = !(inTown && sub.frameT < inside);
    cin.scene.background = new THREE.Color(inTown ? 0x9ab8de : 0x010206);
    // ---- space
    if (inSpace) {
      const spin = s === 'I' ? Math.pow(seg(t, shotStart('I'), white), 1.4) * DIVE_SPIN : 0;
      const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), 0.0).multiply(W.earthQ0);
      // a million years of days: the planet spins under the dive
      // the planet turns so the ground below swings from dusk into full day (time passing), clouds bright under the dive
      if (spin > 0) q.premultiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), -spin));
      const sunP = SUN_DIR.clone().applyQuaternion(q.clone().invert());
      W.earth.update({ center: V3(0, SPACE_Y - EARTH_R - ALT, 0), radius: EARTH_R, q, sun: sunP, t, fire: s === 'I' ? 1 - seg(t, shotStart('I'), white) : 1, city: s === 'I' ? smooth(seg(t, shotStart('I') + 0.15, white - 0.1)) : 0, cloud: 1, vis: 1, stars: 1, atmo: 1 });
      const sp0 = saucerPos(t);
      W.saucer.group.position.copy(sp0);
      W.saucer.group.rotation.set(0, -0.35 + 0.35 * glide(t), (1 - glide(t)) * 0.18);
      W.saucer.update(t, { lamps: 1, beam: 0, wobble: 0.5 });
      // the aliens
      const lean = minJerk(seg(t, shotStart('B') + PEER_IN[0], T.watching - PEER_IN[1])) * (1 - minJerk(seg(t, T.trained - CUT_LEAD, T.trained - CUT_LEAD + PEER_OUT)));
      // with its eye at the eyepiece it holds still: no bob, no wagging head
      const free = 1 - lean;
      const peer = W.saucer.peer;
      const blink = (t0: number) => Math.exp(-Math.pow((t - t0) / 0.05, 2));
      W.saucer.naive.pose({
        lean: peer.lean * lean,
        headYaw: peer.yaw * lean,
        headPitch: peer.pitch * lean - 0.25 * smooth(seg(t, T.trained, T.trained + 0.3)) * (1 - smooth(seg(t, T.smarter, T.smarter + 0.4))),
        headTilt: 0.15 * Math.sin(t * 2.1) * (s === 'D' ? 1 : 0.3) * free,
        armL: [0.3 * lean, 0.1],
        armR: [0.25 * lean + 1.6 * smooth(seg(t, T.jet - 0.2, T.jet + 0.15)) * (1 - smooth(seg(t, T.no1, T.no1 + 0.3))), 0.15],
        bob: Math.sin(t * 5.2) * 0.5 * free,
        blink: blink(16.9) + blink(20.2) + blink(24.4),
        t,
      });
      const poke = smooth(seg(t, T.no1 - 0.18, T.no1)) * 0.5 + smooth(seg(t, T.no2 - 0.2, T.no2 - POP_LEAD)) * 0.5 - smooth(seg(t, T.no2 + 0.25, T.no2 + 0.6));
      W.saucer.smart.pose({
        lean: -0.1 * poke,
        headPitch: -0.35 * poke - 0.1 * smooth(seg(t, T.smarter, T.smarter + 0.3)),
        headYaw: 0.5 * smooth(seg(t, T.trained, T.trained + 0.5)) * (1 - smooth(seg(t, T.smarter, T.smarter + 0.3))),
        headTilt: 0.12 * Math.sin(t * 1.7),
        armR: [2.4 * poke + 0.6 * smooth(seg(t, T.its - 0.2, T.its + 0.2)) * (1 - smooth(seg(t, T.theyll, T.theyll + 0.3))), 0.2 + 0.3 * poke],
        armL: [0.2, 0.05],
        bob: Math.sin(t * 4.3 + 1) * 0.4,
        blink: blink(12.5) + blink(17.6) + blink(22.3) + blink(26.5),
        brain: smooth(seg(t, T.smarter - 0.05, T.smarter + 0.25)) * (1 - 0.6 * smooth(seg(t, T.but, T.but + 0.3))),
        t,
      });
      // thought bubbles
      W.jet.group.position.copy(JET_AT);
      W.jet.group.scale.setScalar(BUBBLE_R);
      W.jet.setTrail(W.saucer.naive.headPoint().sub(W.space.position).add(V3(0, 0.14, 0)), JET_AT);
      const jg = grow(t, T.trained);
      W.jet.update(t, { grow: jg, contents: seg(t, T.someday - 0.05, T.someday + 0.4), pour: jetPour(t), pop: seg(t, T.no2 - POP_LEAD, T.no2 - POP_LEAD + 0.55), spin: -0.35 + 0.15 * Math.sin(t * 0.7) });
      W.jet.group.visible = W.jet.trail.visible = t >= T.trained - 0.05 && t < T.no2 + 0.6;
      W.fat.group.position.copy(FAT_AT);
      W.fat.group.scale.setScalar(BUBBLE_R);
      W.fat.setTrail(W.saucer.smart.headPoint().sub(W.space.position).add(V3(0, 0.2, 0)), FAT_AT);
      W.fat.update(t, { grow: grow(t, T.theyll), contents: seg(t, T.bear - 0.1, T.bear + 0.35), honey: honeyAt(t), salt: saltAt(t), spin: 0.3 + 0.12 * Math.sin(t * 0.6) });
      W.fat.group.visible = W.fat.trail.visible = t >= T.theyll - 0.05 && s !== 'I';
      // the taste scan
      W.scan.group.position.copy(SCAN_AT);
      W.scan.group.rotation.set(1.0, -0.2, 0);
      W.scan.update(t, { on: smooth(seg(t, T.its - 0.15, T.its + 0.15)) * (1 - smooth(seg(t, T.theyll + 0.1, T.theyll + 0.4))), lit: [T.sugar, T.salt, T.fat] });
      W.stars.update(t, s === 'A' || s === 'I' ? 1 : 0.6, 6);
      W.canopyKey.intensity = s === 'A' ? 0.4 : 1.6;
      const prod = s === 'D' ? JET_AT : s === 'G' || s === 'H' ? FAT_AT : null;
      W.productKey.intensity = prod ? PRODUCT_KEY : 0;
      if (prod) W.productKey.position.copy(prod).add(V3(-0.35, 0.4, 0.7).multiplyScalar(BUBBLE_R));
    }
    // ---- the campfire
    if (inCamp) {
      const eat = smooth(seg(t, T.eat - 0.22, T.eat + 0.05)) * (1 - smooth(seg(t, T.eatEnd + 0.15, T.eatEnd + 0.5)));
      W.camp.update(t, { eat, fire: 1 });
    }
    // ---- the town and the aisle
    if (inTown) {
      const out = sub.frameT < inside;
      W.town.update(t, { clouds: out ? TOWN_CLOUDS : 0, sun: out ? 1 : 0.15, outside: out });
      // ch1's set exactly as it looks before "Ice" (builder A's poseOpening also sets ch1's grade)
      poseOpening(W.ch, cin, t);
    }
    // ---- camera
    const cam = camFor(ctx, s, t, sub.frameT);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus ?? cam.pos.distanceTo(cam.tgt), aperture: cam.ap });
    // look-dev only: ?iccam=x,y,z,tx,ty,tz,fov,aperture overrides the camera
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('iccam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      cin.shot(V3(v[0], v[1], v[2]), V3(v[3], v[4], v[5]), { fov: v[6] ?? 30, aperture: v[7] ?? 0 });
    }
    // the scan's labels face this sub-frame's camera, posed just above (before it, they faced the frame drawn before:
    // a frame's look depended on draw order; round 10 purity)
    if (inSpace) W.scan.face(cin.camera.position);
    // the scope's iris sits on the lens in shot C
    const irisOpen = s === 'C' ? smooth(seg(t, shotStart('C'), shotStart('C') + 0.22)) : 0;
    W.iris.place(cin.camera, { open: irisOpen, radius: P ? 0.46 : 0.45, fov: cam.fov });
    // ---- grade
    const G = cin.grade;
    // inside the store the grade eases into ch1's (poseOpening set it); elsewhere v1's own
    const chG = { ...G };
    Object.assign(G, GRADE);
    if (inTown && sub.frameT >= inside) {
      const k = smooth(seg(sub.frameT, inside, inside + 0.5));
      for (const key of ['exposure', 'bloom', 'halation', 'vignette', 'grain', 'saturation', 'contrast'] as const) G[key] = lerp(G[key], chG[key], k);
    }
    if (s === 'C') {
      // crisp silhouettes: little bloom or halation to wash the black shapes grey
      G.saturation = 1.15;
      G.vignette = 0.5;
      G.bloom = 0.14;
      G.halation = 0.05;
      G.contrast = 1.14;
    }
    if (s === 'I' && sub.frameT >= T.supermarket - CUT_LEAD && sub.frameT < T.look - IN_LEAD) Object.assign(G, TOWN_GRADE);
    if (s === 'D' && t > T.neat) G.bloom = GRADE.bloom + 0.08 * Math.exp(-(t - T.neat) / 0.3);
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    const k = P ? 1.35 : 1.15;
    const top = P ? 150 : 110;
    const proj = (v: THREE.Vector3) => cin.project(v);
    if (s === 'A') {
      const a = smooth(seg(t, T.t0 + 0.45, T.t0 + 0.75));
      chip(c, EDGE, top, V1.earth, [], a, { k, bg: 'rgba(255,243,226,0.94)' });
    }
    if (s === 'C') {
      const r = (Math.min(cin.W, cin.H) * (P ? 0.46 : 0.45)) / 1;
      const a = smooth(seg(t, shotStart('C') + 0.15, shotStart('C') + 0.4));
      // the reticle only: no readouts (the lyric says who they're watching)
      drawScopeHUD(c, cin.cx, cin.cy, r * (P ? 1 : 1), t, { label: '', a });
    }
    if (s === 'D') {
      const bub = proj(sp(JET_AT));
      const a1 = smooth(seg(t, T.trained + 0.25, T.trained + 0.5)) * (1 - smooth(seg(t, T.jet - 0.4, T.jet - 0.15)));
      if (a1 > 0.01) {
        const x = P ? cin.W - EDGE : Math.min(cin.W - EDGE, bub.x + 260);
        // (9:16's wide: in the dark to the bubble's right, clear of the aliens' heads; on the cut in, under the glass's shelf)
        const box = chip(c, x, P ? cin.H * (t < T.someday - CUT_LEAD ? 0.4 : 0.62) : top + 40, V1.trained, [], a1, { k, align: 'right' });
        leader(c, bub.x + (P ? 60 : 120), bub.y + 30, box, a1, CREAM, k);
      }
      const a2 = smooth(seg(t, T.jet + 0.05, T.jet + 0.3));
      if (a2 > 0.01) chip(c, P ? EDGE : EDGE, P ? cin.H * 0.62 : top, V1.jet.title, [V1.jet.sub], a2, { k: k * 1.05, kicker: V1.jet.kicker });
    }
    if (s === 'E') {
      // WRONG over the popped bubble
      const bub = proj(sp(JET_AT));
      drawStamp(c, bub.x, bub.y, V1.wrong, t, T.no2 + WRONG_LAG, { ink: IC.red, size: P ? 130 : 140, rot: -0.14 });
    }
    if (s === 'F') {
      const a = smooth(seg(t, shotStart('F') + 0.1, shotStart('F') + 0.35));
      chip(c, P ? EDGE : EDGE, top, V1.scan.title, [V1.scan.sub], a, { k, bg: 'rgba(207,247,232,0.95)' });
    }
    if (s === 'G' || s === 'H') {
      const a = smooth(seg(t, T.bear + 0.05, T.bear + 0.3));
      chip(c, P ? EDGE : EDGE, P ? cin.H * 0.64 : top, V1.bear.title, [V1.bear.sub], a, { k: k * 1.05, kicker: V1.bear.kicker });
    }
    if (s === 'H') {
      const bub = proj(sp(FAT_AT));
      const cl = P ? STAMP_AT.close.p : STAMP_AT.close.l,
        bn = P ? STAMP_AT.butNo.p : STAMP_AT.butNo.l;
      drawStamp(c, bub.x + cl[0], bub.y + cl[1], V1.close, t, T.close, { ink: IC.mintDeep, size: P ? 120 : 130, rot: -0.12 });
      drawStamp(c, bub.x + bn[0], bub.y + bn[1], V1.butNo, t, T.but, { ink: IC.red, size: P ? 140 : 160, rot: 0.1 });
    }
    if (s === 'I') {
      // the year counter: a million years roll down to TODAY
      const k0 = seg(t, T.walk, T.walk + COUNT);
      const yrs = Math.round(1_000_000 * Math.pow(1 - k0, 3) / 1000) * 1000;
      const txt = k0 >= 1 ? V1.dive.today : V1.dive.ago(yrs);
      const a = smooth(seg(t, T.walk, T.walk + 0.15)) * (1 - smooth(seg(t, T.look - 0.2, T.look + 0.1)));
      chip(c, EDGE, top, txt, [], a, { k: k * 1.1, bg: k0 >= 1 ? CREAM : 'rgba(27,20,32,0.86)', ink: k0 >= 1 ? INK : CREAM });
    }
    void SHARED;
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = T ? shotAt(t) : 'A';
    // verse voice (Fraunces italic), low; the scope shot keeps it under the iris
    if (s === 'C' || s === 'F') return { theme: 'night', place: P ? 0.88 : 0.9, scale: P ? 0.95 : 0.95 };
    // (over the lot's dark asphalt and the cars: white words, not the paper's dark ink)
    if (s === 'I' && T && t > T.supermarket - CUT_LEAD && t < T.look - IN_LEAD) return { theme: 'night', place: P ? 0.86 : 'low' };
    return { theme: 'night', place: P ? 0.86 : 'low', scale: P ? 0.95 : 1 };
  },
};
export default section;
