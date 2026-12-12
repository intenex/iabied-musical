import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, shake, hit } from '../../../kit/anim.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { curve, easeIO, minJerk } from '../../../kit/motion.ts';
import { CnWorld, CnSky, groundY, NIGHT_GRADE } from '../../../heroes/cn-world.ts';
import { Bird, profileShot, type BirdPose } from '../../../heroes/cn-birds.ts';
import { Nest, drawNote } from '../../../heroes/cn-nest.ts';
import { Field, FIELD, FIELD_DIR, fieldToWorld } from './v1-field.ts';
import { rescueVignette, EDGE } from './v1-hud.ts';
import { Glints } from './v1-sky.ts';
import { v1Times, type V1Times } from './v1-time.ts';
import { V1 } from '../copy.ts';
import { CN } from '../palette.ts';

/**
 * VERSE 1 · ~31.8–54.8 · "Surely the wisest minds…" (the boy-bird; builder B).
 * Storyboard: docs/storyboard-06.md (VERSE 1). Book: Ch. 5, the boy-bird and
 * the girl-bird lie on a hill under the stars talking philosophy; he imagines
 * aliens "at the absolute possible heights" with nests "as large as stars,
 * containing septillions of stones"; "right" is used for facts and for good deeds.
 *
 * Shots (chosen by frame time; each cuts just before its line's first word):
 *   A  t0 → "Every"     the two birds (builder A's real sparrows) on their backs in the grass, wings
 *                        touching; he turns his head to her on "you"; on "counting" the camera
 *                        cranes up off them into the sky they're looking at   "Lying on the hill with you, counting up the stars"
 *   B  → "Two"          match cut into that same sky, pushing in: stars resolve into worlds, each with
 *                        its mind-instrument (builder C) floating beside it; on "wiser minds" every
 *                        WANTS needle draws a bearing line to one warm star (the boy's assumption)
 *                                                                          "Every one's a world out there with wiser minds than ours"
 *   C  → "Surely"       five floating nests (builder A) light warm, one per sung number (2, 3, 5, 7,
 *                        11); on "right" the word RIGHT with
 *                        two footnotes (¹ TRUE 2 + 2 = 4 · ² GOOD a figure carrying a child out of a fire)
 *                                                                          "Two and three and five and seven, eleven's right and true"
 *   D  → t1             the boy's dream: macro on stones lit hot from inside, pulling back to reveal
 *                        the warm star sitting in a nest of septillions of stones like an egg, the
 *                        minds' needles and lines all on it                "Surely all the wisest minds up there must build them too"
 * Words: copy.ts V1. Word times: v1-time.ts. The field of worlds: v1-field.ts (worlds v1-worlds.ts,
 * the star's nest v1-bignest.ts). Edit map: ../EDIT.md (Verse 1).
 */

// ---------------------------------------------------------------- tweakables
/** cuts land this long before their line's first word */
const CUT_LEAD = 0.1;
/** A: the two birds (builder A's bullfinches, 'lie': resting low side by side, chest up, gazing at the sky);
 *  hill metres, how far apart, and their yaw (0 = beak toward +z: they face across the frame, three-quarter) */
const A_BIRD_X = 0.085;
const A_BIRD_Z = 0.0;
const A_YAW = 0.6;
/** A1: builder A's profileShot (mid-distance three-quarter, moonlit against the Milky Way, grass parted along
 *  the sightline), from just above their eye line: azimuth drifts from → to over the shot, height above the
 *  birds (m), distance (m), lens, how far it eases in, and how far above their heads it aims */
const A1_AZ: [number, number] = [0.15, 0.3];
const A1_HEIGHT = 0.075;
/** A1 in 9:16 (sweep 10 round 8, critic 7): the narrow frame sat both heads among the nearest blades at 31.9-34.0, so its
 *  camera rides this much higher (m) over the grass. `?cna1p=0` = A1_HEIGHT, before */
const A1_HEIGHT_P = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cna1p') === '0' ? A1_HEIGHT : 0.2;
const A1_DIST = { l: 1.15, p: 1.45 };
const A1_FOV = { l: 26, p: 40 };
const A1_PUSH = 0.1;
const A1_AIM_Y = { l: -0.02, p: 0.02 };
/** A: dew sparkle on the grass (a near-lens blade's dew can streak across the frame) */
const A_DEW = 0.5;
/** A2: from that framing the camera cranes up (this far, metres) and tilts into the sky they're looking at,
 *  starting this long before "counting" */
const A2_LEAD = 0.6;
const A2_RISE = new THREE.Vector3(0, 0.9, -0.35);
/** A2: as the crane settles, one warm star brightens dead ahead (the one the push flies to): from "stars" over this long */
const BEACON_RISE = 1.0;
/** A2: the crane's shutter (short: the sky turns under the lens) */
const A2_SHUTTER = 0.12;
/** A/B: the shared fov at the match cut (landscape, portrait) */
const MATCH_FOV = { l: 40, p: 60 };
/** B: the push (field frame): the camera's distance to the warm star goes from → to (an exponential dolly:
 *  far worlds rush up from points), with a small lateral drift; fov narrows by this much */
const B_DIST = [230, 122];
const B_DRIFT = new THREE.Vector3(-1.2, 0.8, 0);
const B_FOV_IN = 4;
/** B: bearing lines draw over this long, staggered, from "wiser" */
const B_LINE_LEN = 0.9;
const B_LINE_STAGGER = 0.12;
/** the first FLYBY worlds of the field are the ones B passes; the rest sit round the warm star */
const FLYBY = 4;
/** the flock of smaller minds draws its lines one after another this far apart */
const FLOCK_STAGGER = 0.045;
/** C: the nests (field frame, metres, relative to C_AT): a gentle arc receding into the sky, near-right to
 *  far-left and rising, one nest per sung number. The camera looks down the arc (toward -z). */
const C_AT = new THREE.Vector3(0, 0, 60);
const C_NESTS: { n: number; at: THREE.Vector3 }[] = [
  { n: 2, at: new THREE.Vector3(0.9, -0.12, -0.4) },
  { n: 3, at: new THREE.Vector3(0.45, -0.07, -0.9) },
  { n: 5, at: new THREE.Vector3(0.0, -0.01, -1.36) },
  { n: 7, at: new THREE.Vector3(-0.46, 0.06, -1.76) },
  { n: 11, at: new THREE.Vector3(-0.94, 0.15, -2.1) },
];
/** C: each nest tips toward the camera (0..1 of the way from upright; 0.55 showed them as face-on discs: 0.38 keeps
 *  the woven rim's depth in profile); lights this long after its word (0 = on the onset) */
const C_TIP = 0.38;
/** C: the nests' size (× builder A's default): at 1 neighbours' rims touched or overlapped in frame along the arc
 *  (44.9-47.1); smaller, the sky shows between them (the camera path is unchanged) */
const C_NEST_SCALE = 0.84;
const LIGHT_LAG = 0.0;
/** C: how bright a lit nest glows (builder A's nest glow is tuned for the hill at a distance) */
const C_GLOW = 0.9;
/** C: the camera trucks along the arc, keeping this offset from the nest it's on (behind-right, a touch above):
 *  the lit nests it has passed glow out of focus in the near foreground; it arrives C_TRUCK after each word */
const C_CAM_OFF = { l: new THREE.Vector3(0.12, 0.07, 0.92), p: new THREE.Vector3(0.1, 0.1, 1.25) };
const C_TRUCK = 0.6;
/** C: the truck ends this long after "eleven"; it ramps up and down over this fraction of its time at each end
 *  (a cruise: one calm move along the arc, never stop-start); the camera covers C_TRUCK_K of the arc, the aim all of it */
const C_FLOW_LAG = 0.3;
const C_CRUISE_RAMP = 0.28;
const C_TRUCK_K = 0.6;
/** C: on "right" it cuts wide: from behind the near end of the arc (relative to C_AT), all five nests glowing
 *  and receding toward RIGHT in the sky, pushing in slowly; focus on the word, the nests a little soft */
const C_WIDE = { l: new THREE.Vector3(2.35, 0.72, 1.55), p: new THREE.Vector3(1.6, 0.45, 1.9) };
const C_WIDE_TGT = { l: new THREE.Vector3(-0.3, 0.2, -1.6), p: new THREE.Vector3(0.25, 0.85, -1.45) };
const C_WIDE_PUSH = 0.35;
const C_WIDE_APERTURE = 0.004;
/** C: the camera turns to (and focus racks to) each nest as it lights, over [word - C_RACK_LEAD, word + C_RACK] */
const C_RACK_LEAD = 0.1;
const C_RACK = 0.3;
/** C: where the camera aims beside the current nest (keeps the nest a little right of centre, the tallies on the left) */
const C_AIM = { l: new THREE.Vector3(-0.1, 0.02, 0), p: new THREE.Vector3(0.0, 0.06, 0) };
const C_FOV = { l: 40, p: 60 };
/** C: lens (a wide aperture: the lit nests nearer the camera glow out of focus) and samples for the bokeh */
const C_APERTURE = 0.011;
const C_SAMPLES = 16;
/** C: the designed light out among the stars (look-dev: `?cnv1c=key=2.5;ember=0.08`, any key below). It was the field's
 *  flat fill only (olive discs, lit and unlit alike); now:
 *  - `key`: a starlight key from the Milky Way's side (`kx`, `ky`, `kz`: row frame, toward the light: right, above and
 *    ahead down the arc), casting the stones' and the rim's shadows into each bowl and catching the woven strands on
 *    one side; `keyCol` blends the ember toward the moon's white (1: the moon's white; less warmed the unlit nests too);
 *  - the field's cool key (upper left, in front: `moon` × its 1.8) dimmed to a fill so each nest keeps a shadow side;
 *    `hemi` × the field's 0.4 ambient;
 *  - `ember`: each lit nest's own warm light (at full glow) through its weave and on its stones, reaching `reach` × its
 *    radius (never a neighbour: they sit ~0.6 m apart), so a lit nest reads as a lantern and an unlit one stays cold.
 *  (Tried and dropped: loose stones drifting past the lens for a foreground layer: the 16-sample lens blur made them
 *  speckled smears.) */
const C_LIGHT: Record<string, number> = { key: 2.5, keyCol: 1, kx: 0.8, ky: 0.5, kz: -1, moon: 0.35, hemi: 0.3, ember: 0.08, reach: 2.6 };
/** C: the shadow box round the arc (row frame: the middle of the five nests) */
const C_MID = new THREE.Vector3(0, 0.02, -1.25);
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnv1c') : null;
  if (q) for (const kv of q.split(';')) if (kv.split('=')[0] in C_LIGHT) C_LIGHT[kv.split('=')[0]] = Number(kv.split('=')[1]);
}
/** C: RIGHT, the double word, in the sky above the far end of the arc (relative to C_AT); the camera racks to it on "right" */
const RIGHT_AT = new THREE.Vector3(-0.75, 0.62, -2.55);
/** portrait: RIGHT sits higher (the footnotes go between it and the nests) */
const RIGHT_AT_P = new THREE.Vector3(-0.15, 1.2, -2.55);
const rightAt = (P: boolean) => (P ? RIGHT_AT_P : RIGHT_AT);
const RIGHT_SIZE = 0.34;
/** C: RIGHT is lit by the nests' ember rising into it (it was a dim grey word on the sky, a slide; critic-l w2 #5): a warm
 *  spot from below and in front of the word (`from`, row frame, from the word's foot; aimed at `aim` above its foot),
 *  `cone` rad wide with a soft `pen`umbra so only the word catches it (never the nests below the lamp), falling off over
 *  `reach` m (decay 2) so the letters' feet glow hotter than their tops; `k` its peak, rising with the word. The word's
 *  own stone `albedo` (× CN.note) and `rough`ness. Look-dev `?cnright=k=…;cone=…` (`k=0;albedo=1;rough=0.4` = before) */
const RIGHT_LIT: Record<string, number> = { k: 8, cone: 0.75, pen: 0.9, reach: 1.4, fromY: -0.55, fromZ: 0.3, aim: 0.12, albedo: 1.0, rough: 0.55 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnright') : null;
  if (q) for (const kv of q.split(';')) if (kv.split('=')[0] in RIGHT_LIT) RIGHT_LIT[kv.split('=')[0]] = Number(kv.split('=')[1]);
}
/** C: where the camera aims when it racks to RIGHT (below the word, so the footnotes fit under it in portrait) */
const RIGHT_AIM = { l: new THREE.Vector3(0, -0.12, 0), p: new THREE.Vector3(0, -0.32, 0) };
/** D: the pull-back from the lip (offsets from the nest, in star radii) and its fov */
const D_FROM = new THREE.Vector3(0.22, 0.42, 2.3);
/** D: the pull-back's ease (in, out powers). The camera pass (2026-10-26): the distance now grows evenly in LOG size
 *  (D_LOG), on an ease that starts from rest; it was linear in metres on a 1.5 / 2.8 ease, so the image shrank fastest
 *  on the cut's first frames (8 px a frame in 16:9, 21 in 9:16 at the cut on "Surely", peaks 22 / 51) */
const D_EASE: [number, number] = [2, 2.4];
/** D: 1 = the pull-back's distance from the nest grows geometrically (an even zoom out), 0 = linearly (the old move) */
const D_LOG = 1;
const D_FROM_TGT = new THREE.Vector3(0.05, 0.22, 1.12);
const D_TO = new THREE.Vector3(0.5, 1.7, 11.5);
/** D: portrait ends further back (the side worlds stay in the narrow frame) */
const D_PORTRAIT_BACK = 1.45;
/** D: the near minds' bearing lines draw from this word */
const D_LINES_AT = 'up';
const D_FOV = { l: [30, 40], p: [46, 58] };
/** grade (starts from builder A's NIGHT_GRADE) */
/** D's first frames (sweep 10 r4 critic #4: the cut to the star in its nest took the frame from 18 to 126 of 255 in one
 *  frame, a flash on a phone at night): the shot opens at `from` of its exposure and reaches the whole over `dur` s,
 *  in even stops (geometric: the star is far brighter than white, so a straight ramp from 0.2 still jumped to 85),
 *  like an iris opening on the star. `?cnv1dopen=0` = before */
const D_OPEN = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnv1dopen') === '0'), dur: 0.43, from: 0.035 };
const GRADE_SPACE = { bloom: 0.36, halation: 0.2, vignette: 0.44, saturation: 0.98, contrast: 1.06 };
/** the A -> B match cut: B's sky and grade start as the hill's last frame (its horizon glow, NIGHT_GRADE) and settle
 *  into deep space over `dur` s, so the cut doesn't blink darker in one frame (sweep 10 r3 critic #1: 48.6 -> 39.6).
 *  `lift` is the sky's exposure on the cut's first frame (per aspect) (the hill's haze low in the frame is brighter than space).
 *  `on: 0` (or `?cnv1match=0`) = the hard switch as before */
const B_MATCH = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnv1match') === '0'), dur: 0.8, lift: { l: 1.12, p: 1.06 } };
/** B's first frames (sweep 10 round 8, critic #5: at the match cut the planets and their instruments stood round the
 *  star all at once, one frame after a sky that held only the star: a pop-in, four frames before "Every"). Each world
 *  now resolves out of a point of light: from the cut it is a star-like glint, and its disc grows to full size over
 *  `dur` s, world i starting `stagger` s after world i - 1 (the small minds come with the last). `?cnv1resolve=0` = before */
const B_RESOLVE = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnv1resolve') === '0'), dur: 0.3, stagger: 0.012 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D';
interface World {
  hill: CnWorld;
  him: Bird;
  her: Bird;
  sky: CnSky;
  field: Field;
  row: THREE.Group;
  nests: Nest[];
  right: Text3D;
  sup: Text3D;
  beacon: Glints;
  /** C's light: the starlight key, each nest's own ember light */
  cKey: THREE.DirectionalLight;
  embers: THREE.PointLight[];
  /** RIGHT_LIT: the nests' ember rising into RIGHT */
  rightLamp: THREE.SpotLight;
}
let W: World;
/** the pair's resting head points (setup): the A camera frames these, and each bird looks at the other's */
let rest: { him: THREE.Vector3; her: THREE.Vector3; himHead: THREE.Vector3; herHead: THREE.Vector3 };
let T: V1Times;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function starts(): Record<Shot, number> {
  return { A: T.t0, B: T.every - CUT_LEAD, C: T.two - CUT_LEAD, D: T.surely - CUT_LEAD };
}
const ORDER: Shot[] = ['A', 'B', 'C', 'D'];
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
/** when each nest's number is sung */
const nestTimes = () => [T.two, T.three, T.five, T.seven, T.eleven];
/** 0 → 1 at a constant pace with smooth (C1) ramps of `a` (fraction of the time) at each end */
function cruise(u: number, a: number) {
  const x = Math.min(1, Math.max(0, u));
  const v = 1 / (1 - a);
  if (x < a) return (v * x * x) / (2 * a);
  if (x > 1 - a) return 1 - (v * (1 - x) * (1 - x)) / (2 * a);
  return v * (x - a / 2);
}
const birdPos = (side: -1 | 1) => V3(side * A_BIRD_X, groundY(side * A_BIRD_X, A_BIRD_Z), A_BIRD_Z);

/** C: which nest the camera is on (0..4, continuous) and how far it has racked up to RIGHT (0..1) */
function cState(t: number) {
  // ONE continuous truck along the arc, flowing through each nest around its word (motion.ts curve: interior
  // keys flow through, the ends ease). It used to stop and start at every nest (0.36-0.9 s apart: a stepped
  // move at up to 89 px/frame, with a kick per nest)
  const nt = nestTimes();
  // a near-constant pace from the cut to just after "eleven" (soft start and stop): the numbers come 0.36-0.9 s
  // apart, so a move keyed to each word can't be calm
  const u = seg(t, shotStart('C'), nt[nt.length - 1] + C_FLOW_LAG);
  const idx = (nt.length - 1) * cruise(u, C_CRUISE_RAMP);
  // the rack to RIGHT happens in the wide (after the cut), never in the close shot's last frames
  const r = smooth(seg(t, T.right - CUT_LEAD, T.right + 0.35));
  return { idx, r };
}
/** C: a point along the arc at a continuous nest index */
function arcAt(idx: number) {
  const i = Math.min(C_NESTS.length - 2, Math.floor(idx));
  return C_NESTS[i].at.clone().lerp(C_NESTS[i + 1].at, idx - i);
}
/** C: where the camera aims and focuses (field frame, relative to the field, not C_AT) */
function cAim(t: number, P: boolean) {
  const { idx, r } = cState(t);
  const nestPt = arcAt(idx).add(V3(0, 0.03, 0));
  const aimN = nestPt.clone().add(P ? C_AIM.p : C_AIM.l);
  const rightPt = rightAt(P).clone().add(V3(0, RIGHT_SIZE * 0.45, 0));
  const aimR = rightPt.clone().add(P ? RIGHT_AIM.p : RIGHT_AIM.l);
  return { aim: C_AT.clone().add(aimN.lerp(aimR, r)), focusPt: C_AT.clone().add(nestPt.lerp(rightPt, r)) };
}

/** A: builder A's profile framing of the two birds at time t (the azimuth drifts over the shot; a slow push) */
function aProfile(ctx: SectionCtx, t: number) {
  const P = ctx.cin.portrait;
  const u = smooth(seg(t, T.t0, T.counting));
  const pc = profileShot(ctx.cin, [rest.him, rest.her], { az: lerp(A1_AZ[0], A1_AZ[1], u), height: P ? A1_HEIGHT_P : A1_HEIGHT, dist: (P ? A1_DIST.p : A1_DIST.l) * (1 - A1_PUSH * u), fov: P ? A1_FOV.p : A1_FOV.l });
  // aim at the pair (a touch above): from just above their eye line, looking a little down onto the meadow
  // framed on where their heads REST (not their moving heads: a camera keyed to a turning head pops)
  const heads = rest.himHead.clone().lerp(rest.herHead, 0.5);
  pc.target.copy(heads).add(V3(0, P ? A1_AIM_Y.p : A1_AIM_Y.l, 0));
  pc.focus = pc.pos.distanceTo(heads);
  return pc;
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus?: number;
  ap: number;
  roll?: number;
}
/** C's cut to the wide on "right" (inside shot C) is picked on the FRAME's time (`frameT`), like the shot cuts: a
 *  pick on the sub-frame's time put both framings in the cut frame (47.167: the two close nests ghosting over the
 *  receding arc for one frame, both aspects) */
const C_WIDE_CUT = () => T.right - CUT_LEAD;
function camFor(ctx: SectionCtx, s: Shot, t: number, frameT = t): Cam {
  const P = ctx.cin.portrait;
  const a = shotStart(s);
  const b = shotEnd(s);
  const u = seg(t, a, b);
  const mf = P ? MATCH_FOV.p : MATCH_FOV.l;
  switch (s) {
    case 'A': {
      // A1: the profile two-shot (builder A's profileShot), a slow drift round them; A2: crane up into their sky
      const c0 = T.counting - A2_LEAD;
      const pc = aProfile(ctx, t);
      // one slow crane (min-jerk) into their sky; it eases out of the two-shot a little before "counting"
      const k = minJerk(seg(t, c0, b));
      const pos = pc.pos.clone().addScaledVector(A2_RISE, k);
      const d0 = pc.target.clone().sub(pc.pos).normalize();
      const dir = d0.lerp(FIELD_DIR, k).normalize();
      return { pos, tgt: pos.clone().addScaledVector(dir, 2), fov: lerp(pc.fov, mf, k), focus: lerp(pc.focus, 40, k), ap: lerp(pc.aperture, 0.0, k) };
    }
    case 'B': {
      const k = minJerk(u);
      const d = B_DIST[0] * Math.pow(B_DIST[1] / B_DIST[0], k);
      const local = FIELD.nest.clone().add(V3(0, 0, d)).addScaledVector(B_DRIFT, k);
      return { pos: fieldToWorld(local), tgt: fieldToWorld(FIELD.nest), fov: mf - B_FOV_IN * k, focus: 30, ap: 0 };
    }
    case 'C': {
      // truck along the arc behind each nest as it lights; aim and focus rack to it; on "right" ease back
      // and rack up to the word in the sky
      const nt = nestTimes();
      if (frameT >= C_WIDE_CUT()) {
        // the wide: the arc of glowing nests receding to RIGHT
        const kw = easeInOutCubic(seg(t, C_WIDE_CUT(), b));
        const w0 = (P ? C_WIDE.p : C_WIDE.l).clone();
        const wt = (P ? C_WIDE_TGT.p : C_WIDE_TGT.l).clone();
        const wpos = C_AT.clone().add(w0.lerp(wt, C_WIDE_PUSH * kw * 0.25));
        const wtg = C_AT.clone().add(wt);
        const rp = fieldToWorld(C_AT.clone().add(rightAt(P)));
        const wwp = fieldToWorld(wpos);
        return { pos: wwp, tgt: fieldToWorld(wtg), fov: P ? C_FOV.p : C_FOV.l, focus: wwp.distanceTo(rp), ap: C_WIDE_APERTURE };
      }
      void nt;
      // the camera trucks part of the way (C_TRUCK_K); the aim and focus go all the way to the newest nest
      const ci = cState(t).idx * C_TRUCK_K;
      const off = (P ? C_CAM_OFF.p : C_CAM_OFF.l).clone();
      const pos = C_AT.clone().add(arcAt(ci)).add(off);
      // a slow drift while it holds on a nest
      pos.add(V3(-0.04 * u, 0.02 * u, 0));
      const { aim, focusPt } = cAim(t, P);
      const wp = fieldToWorld(pos);
      return { pos: wp, tgt: fieldToWorld(aim), fov: P ? C_FOV.p : C_FOV.l, focus: wp.distanceTo(fieldToWorld(focusPt)), ap: C_APERTURE };
    }
    default: {
      // D: from near the lip, ONE pull back to the whole star in its nest: it eases out of rest (it used to
      // start at full speed on the cut, a few cm from the stones: the first half second was a smear) and
      // lands softly
      const k = easeIO(u, D_EASE[0], D_EASE[1]);
      const S = FIELD.nestScale;
      const end = P ? D_TO.clone().multiplyScalar(D_PORTRAIT_BACK) : D_TO;
      const lin = D_FROM.clone().lerp(end, k);
      const geo = lin.clone().setLength(D_FROM.length() * Math.pow(end.length() / D_FROM.length(), k));
      const pos = fieldToWorld(FIELD.nest.clone().add(lin.lerp(geo, D_LOG).multiplyScalar(S)));
      const tgt = fieldToWorld(FIELD.nest.clone().add(D_FROM_TGT.clone().lerp(V3(0, 0.15, 0), smooth(k)).multiplyScalar(S)));
      const fv = P ? D_FOV.p : D_FOV.l;
      return { pos, tgt, fov: lerp(fv[0], fv[1], k), focus: pos.distanceTo(tgt), ap: lerp(0.015, 0.0, k) };
    }
  }
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  shutter: (_ctx, t) => (T && shotAt(t) === 'A' && t > T.counting - A2_LEAD ? A2_SHUTTER : 0.5),
  samples: (_ctx, t) => (T && shotAt(t) === 'C' ? C_SAMPLES : 8),

  async setup(ctx) {
    T = v1Times(ctx);
    const cin = ctx.cin;
    // ---- A: builder A's hill and the two birds
    const hill = new CnWorld(cin, { stones: 24, fireflies: 90 });
    await hill.ready;
    ctx.group.add(hill.group);
    const him = new Bird('him', { env: cin.envMap });
    const her = new Bird('her', { env: cin.envMap });
    await Promise.all([him.ready, her.ready]);
    ctx.group.add(him.group, her.group);
    // ---- out there: builder A's sky in space mode, the field of worlds
    const sky = new CnSky(cin);
    ctx.group.add(sky.mesh);
    const field = await Field.build(cin);
    ctx.group.add(field.group);
    // ---- C: the nest row (inside the field's frame, metres)
    const row = new THREE.Group();
    row.position.copy(C_AT);
    field.group.add(row);
    const nests = C_NESTS.map((c, i) => {
      // no point light: in a row receding in depth one nest's light would warm its unlit neighbours
      const n = new Nest({ n: c.n, env: cin.envMap, seed: 11 + i * 5, light: false });
      n.group.position.copy(c.at);
      n.group.rotation.set(C_TIP, 0.4 * Math.sin(i * 2.3), 0);
      row.add(n.group);
      return n;
    });
    const right = text3d(V1.right.word, { font: 'serifBold', size: RIGHT_SIZE, color: CN.note, anchorX: 'center', anchorY: 'bottom', letterSpacing: 0.06, lit: true });
    (right.material as THREE.MeshStandardMaterial).envMap = cin.envMap;
    (right.material as THREE.MeshStandardMaterial).envMapIntensity = 0.15;
    right.position.copy(RIGHT_AT);
    row.add(right);
    const sup = text3d(V1.right.marks, { font: 'serifBold', size: RIGHT_SIZE * 0.85, color: CN.ember, intensity: 2.0, anchorX: 'left', anchorY: 'bottom', letterSpacing: 0.02 });
    row.add(sup);
    const beacon = new Glints(cin.lensUniforms, 1);
    ctx.group.add(beacon.points);
    // C's light (C_LIGHT): the starlight key, with its shadows, and each nest's own ember light
    cin.renderer.shadowMap.enabled = true;
    const cKey = new THREE.DirectionalLight(new THREE.Color(CN.ember), 0);
    cKey.castShadow = true;
    cKey.shadow.mapSize.set(2048, 2048);
    const sc = cKey.shadow.camera;
    sc.left = sc.bottom = -1.8;
    sc.right = sc.top = 1.8;
    sc.near = 0.5;
    sc.far = 12;
    cKey.shadow.bias = -0.0003;
    cKey.shadow.normalBias = 0.002;
    cKey.target.position.copy(C_MID);
    cKey.visible = false;
    row.add(cKey, cKey.target);
    const embers = nests.map((n) => {
      const l = new THREE.PointLight(new THREE.Color(CN.ember), 0, 0.2, 2);
      l.position.set(0, n.s * 0.6, 0);
      l.visible = false;
      n.group.add(l);
      return l;
    });
    const rightLamp = new THREE.SpotLight(new THREE.Color(CN.ember), 0, RIGHT_LIT.reach, RIGHT_LIT.cone, RIGHT_LIT.pen, 2);
    rightLamp.visible = false;
    row.add(rightLamp, rightLamp.target);
    {
      const m = right.material as THREE.MeshStandardMaterial;
      m.roughness = RIGHT_LIT.rough;
      m.color = new THREE.Color(RIGHT_LIT.albedo, RIGHT_LIT.albedo, RIGHT_LIT.albedo);
    }
    W = { hill, him, her, sky, field, row, nests, right, sup, beacon, cKey, embers, rightLamp };
    // the pair's resting heads (lying, gazing up), for the camera's framing and their looks at each other
    W.him.pose({ t: T.t0, pos: birdPos(-1), yaw: A_YAW, action: 'lie' });
    W.her.pose({ t: T.t0, pos: birdPos(1), yaw: A_YAW, action: 'lie' });
    rest = {
      him: W.him.headWorld().lerp(W.him.chestWorld(), 0.4),
      her: W.her.headWorld().lerp(W.her.chestWorld(), 0.4),
      himHead: W.him.headWorld(),
      herHead: W.her.headWorld(),
    };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color(0x000000);
    const onHill = s === 'A';
    if (onHill) {
      // the birds first: shot A frames on their heads
      const turn = smooth(seg(t, T.you - 0.25, T.you + 0.2)) * (1 - smooth(seg(t, T.counting - 0.1, T.counting + 0.4)));
      const herTurn = smooth(seg(t, T.you + 0.15, T.you + 0.55)) * (1 - smooth(seg(t, T.counting + 0.1, T.counting + 0.6)));
      // each head turn is a blend from the sky gaze to the other's head (it used to snap at the turn's
      // start, and the camera, framed on their heads, popped with it)
      const himLie: BirdPose = { t, pos: birdPos(-1), yaw: A_YAW, action: 'lie' };
      const herLie: BirdPose = { t, pos: birdPos(1), yaw: A_YAW, action: 'lie' };
      W.him.poseBlend(himLie, { ...himLie, look: rest.herHead }, turn);
      W.her.poseBlend(herLie, { ...herLie, look: rest.himHead }, herTurn);
    }
    // ---- camera (the skies ride on it)
    const cam = camFor(ctx, s, t, sub.frameT);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus ?? cam.pos.distanceTo(cam.tgt), aperture: cam.ap, roll: cam.roll });
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cncam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      cin.shot(V3(v[0], v[1], v[2]), V3(v[3], v[4], v[5]), { fov: v[6] ?? 30, aperture: v[7] ?? 0 });
    }
    W.hill.group.visible = W.him.group.visible = W.her.group.visible = onHill;
    // the beacon: the dream star, dead ahead at the end of the crane (B pushes into it)
    W.beacon.points.visible = onHill;
    if (onHill) {
      const b = smooth(seg(t, T.stars, T.stars + BEACON_RISE));
      W.beacon.setPoint(0, cin.camera.position.clone().addScaledVector(FIELD_DIR, 250), new THREE.Color(CN.emberHot), 7 * b * (1 + 0.15 * Math.sin(t * 7)), 1.8);
      W.beacon.commit();
    }
    W.sky.mesh.visible = !onHill;
    W.field.group.visible = !onHill;
    const G = cin.grade;
    Object.assign(G, NIGHT_GRADE);
    if (onHill) {
      // ---- A: the hill, the two birds on their backs
      const ph = birdPos(-1);
      const pr = birdPos(1);
      // the birds' own clearings, plus the parting along the profile shot's sightline
      const sight = aProfile(ctx, t).clear;
      W.hill.update(cin, { t, sub, grassAt: { x: 0, z: 0 }, clear: [{ x: ph.x, z: ph.z, r: 0.15, press: 1 }, { x: pr.x, z: pr.z, r: 0.15, press: 1 }, ...sight], shadowAt: { x: 0, z: 0 }, shadowSize: 1.2, wind: 0.7, dew: A_DEW });
    } else {
      // ---- out there
      // B's first moments carry the hill's sky and grade across the match cut (B_MATCH)
      const mk = s === 'B' && B_MATCH.on ? smooth(seg(t, shotStart('B'), shotStart('B') + B_MATCH.dur)) : 1;
      W.sky.update(cin, t, { space: mk, moons: 0, glow: 1 - mk, defocus: s === 'C' ? 0.6 : lerp(0.25, 0.15, mk), exposure: s === 'C' ? 0.55 : lerp(cin.portrait ? B_MATCH.lift.p : B_MATCH.lift.l, 1.0, mk) }, sub);
      const nb = s === 'B';
      const dl = T[D_LINES_AT as 'up'];
      const lineAt = (i: number) => (s === 'B' ? smooth(seg(t, T.wiser + i * B_LINE_STAGGER, T.wiser + i * B_LINE_STAGGER + B_LINE_LEN)) : s === 'D' && i >= FLYBY ? smooth(seg(t, dl + (i - FLYBY) * B_LINE_STAGGER, dl + (i - FLYBY) * B_LINE_STAGGER + B_LINE_LEN)) : 0);
      const flockLine = (i: number) =>
        s === 'B' ? smooth(seg(t, T.minds + i * FLOCK_STAGGER, T.minds + i * FLOCK_STAGGER + B_LINE_LEN)) : s === 'D' ? smooth(seg(t, dl + 0.3 + i * FLOCK_STAGGER, dl + 0.3 + i * FLOCK_STAGGER + B_LINE_LEN)) : 0;
      W.field.pose(t, cin, { warm: 1, toward: () => 1, line: lineAt, stones: nb ? 0 : s === 'D' ? 1 : 0, star: s === 'C' ? 0 : 1, dials: s === 'C' ? 0 : 1, flock: s === 'C' ? 0 : 1, flockToward: () => 1, flockLine, resolve: nb && B_RESOLVE.on ? (i: number) => smooth(seg(t, shotStart('B') + i * B_RESOLVE.stagger, shotStart('B') + i * B_RESOLVE.stagger + B_RESOLVE.dur)) : undefined });
      for (const w of W.field.worlds) w.group.visible = s !== 'C';
      W.row.visible = s === 'C';
      // C's designed light (C_LIGHT); the field's own rig as it was in B and D
      const inC = s === 'C';
      W.field.key.intensity = 1.8 * (inC ? C_LIGHT.moon : 1);
      W.field.hemi.intensity = 0.4 * (inC ? C_LIGHT.hemi : 1);
      W.cKey.visible = inC;
      W.cKey.intensity = C_LIGHT.key;
      W.cKey.position.copy(C_MID).addScaledVector(V3(C_LIGHT.kx, C_LIGHT.ky, C_LIGHT.kz).normalize(), 6);
      W.cKey.color.set(CN.ember).lerp(new THREE.Color(CN.moon), C_LIGHT.keyCol);
      W.embers.forEach((l) => (l.visible = inC));
      for (const [k, v] of Object.entries(GRADE_SPACE)) (G as unknown as Record<string, number>)[k] = lerp((NIGHT_GRADE as unknown as Record<string, number>)[k] ?? v, v, mk);
      if (s === 'D') G.bloom = 0.42;
      if (s === 'D' && D_OPEN.on) G.exposure = (G.exposure ?? 1) * Math.pow(D_OPEN.from, 1 - smooth(seg(t, shotStart('D'), shotStart('D') + D_OPEN.dur)));
    }
    if (s === 'C') {
      const nt = nestTimes();
      W.nests.forEach((n, i) => {
        const g = smooth(seg(t, nt[i] + LIGHT_LAG - 0.04, nt[i] + LIGHT_LAG + 0.2));
        n.group.position.copy(C_NESTS[i].at).add(V3(0, 0.006 * Math.sin(t * 0.9 + i), 0));
        n.group.scale.setScalar(C_NEST_SCALE);
        // tip the bowl toward the camera (which sits at C_CAM_OFF from whichever nest it's on)
        const toCam = (cin.portrait ? C_CAM_OFF.p : C_CAM_OFF.l).clone().normalize();
        const up = V3(0, 1, 0).lerp(toCam, C_TIP).normalize();
        n.group.quaternion.setFromUnitVectors(V3(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), 0.6 * Math.sin(i * 2.3)));
        n.update({ t, count: C_NESTS[i].n, glow: g * C_GLOW, flash: 0.6 * hit(t, nt[i] + LIGHT_LAG, 0.2) });
        // its own ember light, inside the bowl only (C_LIGHT.reach × its radius)
        W.embers[i].intensity = C_LIGHT.ember * n.glowNow;
        W.embers[i].distance = C_LIGHT.reach * n.radius * C_NEST_SCALE;
      });
      const ra = smooth(seg(t, T.right - 0.06, T.right + 0.3));
      W.right.visible = W.sup.visible = ra > 0.001;
      W.right.fillOpacity = ra;
      W.right.position.copy(rightAt(cin.portrait)).add(V3(0, 0.05 * (1 - ra), 0));
      const bb = W.right.textRenderInfo?.blockBounds;
      const wR = bb ? (bb[2] - bb[0]) / 2 : RIGHT_SIZE * 1.6;
      W.sup.fillOpacity = smooth(seg(t, T.right + 0.15, T.right + 0.45));
      // RIGHT faces the camera
      W.right.quaternion.copy(cin.camera.quaternion).premultiply(W.field.group.quaternion.clone().invert());
      W.sup.quaternion.copy(W.right.quaternion);
      W.sup.position.copy(W.right.position).add(V3(wR + 0.012, 0, 0).applyQuaternion(W.right.quaternion));
      // the nests' ember rising into the word (RIGHT_LIT): a warm spot from below and in front of its foot
      const foot = rightAt(cin.portrait);
      W.rightLamp.visible = RIGHT_LIT.k > 0 && ra > 0.001;
      W.rightLamp.intensity = RIGHT_LIT.k * ra;
      W.rightLamp.position.copy(foot).add(V3(0, RIGHT_LIT.fromY, RIGHT_LIT.fromZ));
      W.rightLamp.target.position.copy(foot).add(V3(0, RIGHT_SIZE * RIGHT_LIT.aim * 3, 0));
    } else if (W.rightLamp) {
      W.rightLamp.visible = false;
    }
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    const k = P ? 1.3 : 1.05;
    if (s === 'C') {
      // the two senses of RIGHT, flanking the word: ¹ TRUE on the left, ² GOOD on the right (portrait: under it)
      const fa1 = smooth(seg(t, T.right + 0.1, T.right + 0.4));
      const fa2 = smooth(seg(t, T.right + 0.45, T.right + 0.8));
      const rp = cin.project(W.row.localToWorld(rightAt(P).clone().add(V3(0, RIGHT_SIZE * 0.5, 0))));
      const kk = k * 1.15;
      if (P) {
        // portrait: the two senses stack above the word, the nests below it
        const y1 = rp.y - 120 * kk - 190 * kk;
        drawNote(c, EDGE, y1, V1.right.foot1.head, { a: fa1, k: kk, color: CN.ember });
        drawNote(c, EDGE, y1 + 50 * kk, V1.right.foot1.text, { a: fa1, k: kk * 1.25, write: fa1 });
        const gx = cin.W / 2 + 30;
        drawNote(c, gx, y1, V1.right.foot2.head, { a: fa2, k: kk, color: CN.ember });
        rescueVignette(c, gx, y1 + 150 * kk, 1.15 * kk, fa2, t);
        drawNote(c, gx, y1 + 185 * kk, V1.right.foot2.text, { a: fa2 * 0.9, k: kk * 0.62, write: fa2 });
      } else {
        const y1 = rp.y - 40 * kk;
        const lx = EDGE + 20;
        drawNote(c, lx, y1, V1.right.foot1.head, { a: fa1, k: kk, color: CN.ember });
        drawNote(c, lx, y1 + 52 * kk, V1.right.foot1.text, { a: fa1, k: kk * 1.35, write: fa1 });
        const gx = cin.W - EDGE - 300 * kk;
        drawNote(c, gx, y1, V1.right.foot2.head, { a: fa2, k: kk, color: CN.ember });
        rescueVignette(c, gx, y1 + 150 * kk, 1.25 * kk, fa2, t);
        drawNote(c, gx, y1 + 186 * kk, V1.right.foot2.text, { a: fa2 * 0.9, k: kk * 0.62, write: fa2 });
      }
    }
    if (s === 'D') {
      const a = smooth(seg(t, T.wisest, T.wisest + 0.4));
      const x = EDGE;
      const y = P ? 230 : 150;
      drawNote(c, x, y, V1.dream.note, { a, k, write: smooth(seg(t, T.wisest, T.wisest + 0.8)) });
    }
  },

  lyrics(ctx): LyricLook {
    const P = ctx.cin.portrait;
    return { theme: 'night', place: P ? 0.86 : 'low', scale: P ? 0.95 : 1, width: P ? 0.9 : 0.9 };
  },
};
export default section;
