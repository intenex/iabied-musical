import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { callout, mono } from '../../../hud.ts';
import { clamp01, easeInOutCubic, easeOutBack, hit, lerp, seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { verdict } from '../../../kit/verdict.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { AISLE_W, DOOR_H, DOOR_W, type DoorState } from '../../../heroes/ic-aisle.ts';
import { swing, TAG_H, HOLE_FROM_TOP } from '../../../heroes/ic-tag.ts';
import type { ChorusTimes } from './ch-time.ts';
import { aimSpot, doorZ, lightProduct, lightTower, lightsOff, heroCase, wetTower, CONE_COLD, HERO, AI_CASE, AI_DOOR, AI_TAG_STRING, FROST_PLACE, PLINTH_Y, plinthX, TOWER_S, TINT, type World } from './ch-set.ts';
import { MUSEUM_PLINTH } from './ch-vitrine.ts';
import { EXHIBIT_DOORS, EXHIBIT_ORDER, EXHIBIT_TINT, EX_TAG, NEXT_DOOR, NEXT_STICKER, Sticker, exhibitTagPivot, type ExhibitKey } from './ch-exhibits.ts';
import { IC } from '../palette.ts';
import { CHORUS } from '../copy.ts';

/**
 * CH2 and CH3 (builder A), the second and third versions of the freezer-aisle
 * chorus. chorus.ts owns ch1 and dispatches here for ch2/ch3. Same world (ch-set.ts).
 *
 * ch2 · 77.94–94.34 · EVOLUTION'S EXHIBITS (each shot cuts CUT_LEAD before its line's first word):
 *   OPEN     "Ice cream!"                the doors burst open again (the tower stands finished, no cherry yet)
 *   SUGAR    "cream! (Ice cream!)"       truck past the fake-sugar case: packets, tag FAKE SUGAR (0 CAL)
 *   CHILI    "Nobody saw it coming"      the chili case: tag PAIN, ON PURPOSE; the chili flares on "coming"
 *   PEACOCK  "Ice cream! (Ice cream!)"   one eyespot feather in a vase: tag PREDATOR BAIT
 *   ROWFROST "And it has to be frozen"   the row of four cases; frost crystallises over all of them on "frozen"
 *   RAIL     "You don't get what you train for (no, no, no)"  16:9: the row of tags in one still framing;
 *                                        NO! lands on the sugar, chili and peacock tags, one per "no".
 *                                        9:16: one insert per "no" (RAIL_INS): sugar from "You", chili cut on
 *                                        the 2nd "no", peacock on the 3rd, each tag whole and close
 *   TOWER    "You get ice cream"         back to our tower: the cherry lands on "cream"
 *   FROST    "You don't get what you train for"  the words freeze onto the glass of R10
 *   NEXT     "You get something weird and sweet (ice cream!)"  cut square onto the NEXT AISLE: AI door
 *                                        (Mink's face, a blue glow inside); one slow push in; it ends on the
 *                                        framing builder D's v3 opens on
 * ch3 · 154.89–169.79 · THE AI'S ICE CREAM:
 *   SLAM     "Ice cream! (Ice cream!)"   the bridge's night aisle; on "Ice" the lights slam back on, brighter
 *   TOWER3   "Nobody saw it coming"      the tower again (finished, cherry on top)
 *   AI       "The AI's ice cream? (Nobody knows!)"  cut to R2: behind the glass, a scoop glowing Cherenkov
 *                                        blue; tag TRAINED FOR: DELIGHT / GOT: ????; HARD CALL on "Nobody"
 *   FOG      "And you won't see it coming"  the glass fogs over from "won't" to "coming"; the glow stays
 *   EASY     "You don't get what you train for (no, no, no)"  two-shot: our tower | the fogged blue door;
 *                                        EASY CALL lands on "train"; the glow pulses on each "no"
 *   TOWER    "You get ice cream"         our tower, the AI's blue spilling onto its side
 *   WIPE     "You don't get what you train for"  the words wiped clear through the fog: blue light through the letters
 *   END      "You get…"                  hold on the fogged blue door; the letters fog back over; into the outro
 *
 * The polish pass (mv-05, 2026-10-23): every camera holds still or makes one slow eased move inside its shot;
 * no handheld shakes on hits; the tag-to-tag pans (RAIL), the truck round to the NEXT door and the whip onto
 * the AI's door are a still framing and cuts on the words.
 */

// ---------------------------------------------------------------- tuning
const CUT_LEAD = 0.06;
/**
 * The frost slogan ("YOU DON'T GET / WHAT YOU / TRAIN FOR", all three choruses) writes word by word:
 * each word starts `lead` s before it's sung and is whole within `max` s; the last word ("FOR") starts
 * `lastLead` s early so it is whole before the cut. Chorus 1 and 2 cut away from the door on line 8's
 * `cutOn` word ("You get…": 'get' holds the finished slogan about 0.3 s; 'you' was the old cut).
 */
export const FROST_WRITE = { lead: 0.04, max: 0.1, lastLead: 0.1, cutOn: 'get' as 'you' | 'get' };
/** ch2 FROST is written on this door (between the pill and the NEXT AISLE door) */
const FROST2_DOOR = 10;
/** ch2 ROWFROST: frost grows over the cases from "frozen" for this long, to this amount */
const ROWFROST_GROW = 0.6;
const ROWFROST_TO = 0.22;
/** ch2 RAIL: the NO! stamps land this long after each "no" (16:9; 9:16's inserts: STAMP_AFTER_P, a frame before the
 *  word, so each NO! lands just after its insert's cut and reads in the last insert's six frames) */
const STAMP_AFTER = 0.02;
const STAMP_AFTER_P = -0.03;
/** ch2 RAIL, 16:9: the still framing's lens and how far back across the aisle it stands (x; the cases' glass is at
 *  1.35): far enough back that the door handles don't cross the outer tags (less parallax), wide enough for all three
 *  (9:16: RAIL_INS) */
const RAIL_FOV = 35;
const RAIL_X = -0.6;
/** ch2 RAIL in 9:16 (sweep 7, the director's call): no wide (from across the aisle a portrait frame held the three tags
 *  too small to read, and bigger tags ran into the door frames), but one insert per sung "no", each a close on one case
 *  with its tag whole above the exhibit, in the order the NO!s land (`keys`: sugar, chili, peacock). The first opens the
 *  line (the cut on "You") and creeps in to the insert framing; the next two cut on the 2nd and 3rd "no" (CUT_LEAD
 *  before each word) and hold it. Sugar and chili frame their tags at the same place on screen, the peacock's a little
 *  lower (its eye above the tag stays in frame, and the tag lands nearer where the tower's hangs in the next shot).
 *  The camera stands in the aisle
 *  (x, y) a little toward the camera end of the tag (dz), aims `drop` below the tag's centre and `tz` along the aisle,
 *  lens `fov`, aperture `ap`; `creep`: how far further back (m) the first insert starts; `exposure`: per insert (keeps
 *  the cuts from flashing: the teal case is darker). 16:9 keeps the still wide (RAIL_FOV, RAIL_X). */
const RAIL_INS = { keys: ['sugar', 'chili', 'peacock'] as ExhibitKey[], x: 0.3, y: 1.26, dz: 0.24, drop: [0.2, 0.2, 0.06], tz: [-0.04, -0.04, -0.02], fov: 36, ap: 0.003, creep: 0.12, exposure: [0.85, 0.8, 1.5] };
/** ch2 SUGAR / CHILI: how far from the exhibit toward its tag the camera aims (0 = the exhibit; landscape, portrait) */
const CASE_AIM = { l: 0.17, p: 0.3 };
/** ch2 SUGAR / CHILI: the lens (landscape, portrait) */
const CASE_FOV = { l: 27, p: 44 };
/** ch2 PEACOCK: the aim's height (landscape, portrait; the feather stands on a 0.1 m base) */
const PEACOCK_AIM_Y = { l: 1.25, p: 1.21 };
/** ch2 SUGAR / CHILI / PEACOCK: the museum spot on the exhibit (W.keySpot, from the case's own spot fixture), its cone, and the soft box under it */
const CASE_KEY = { spot: 2.4, angle: 0.34, softbox: 0.4, color: '#FFE6C8' };
/** ch2 CHILI: the chili's heat flares from "coming" over this long */
const HEAT_RISE = 0.5;
/** the cherry lands this long after "cream" (ch2) */
const LAND_AFTER = 0.04;
/** ch3 SLAM: the night look holds until this long before "Ice" */
const SLAM_EARLY = 0.03;
/** ch3 FOG: the AI door's glass fogs from "won't" to the end of "coming" */
const FOG_FROM = 0.06;
/** the AI door's fog before it (low: the vitrine reads clearly through the glass in the AI shot) */
const FOG_START = 0.05;
/** ch3: the HARD CALL chip lands this long after "(Nobody", EASY CALL this long after "train" */
const HARD_AFTER = 0.06;
/** THE CONCLUSION IN 16:9 (ch3's AI, FOG and two-door shots, 158-164.4; sweep 10 round 8). The two calls were two rows
 *  of small flap type in the top right corner and the doors' name chips were 15 px. `calls`: the rows' scale (it was
 *  1.2), the first row's height in the frame (px of 1080) and the step to the second (× the scale). At this size the
 *  HARD row stands over the AI's door and the EASY row reaches from it across the post onto the humans' door: it is
 *  true of both. `names`: the name chips' scale (it was 1.35; 9:16 has 1.65 on a frame 1080 wide) and
 *  `nameDx`, how far right of its ring each chip starts (px; it was 120): at this size HUMANS' line must end before the
 *  post between the doors, and AN AI's chip must stay on the right of its scoop (it never flips to the left, where the
 *  plinth and the read-along are). `&calls16=0` shows the old sizes. 9:16 is not touched. */
const CALLS_L = { calls: 1.6, y: 150, row: 84, names: 1.5, nameDx: 70 };
const CALLS_L_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('calls16') !== '0';
const EASY_AFTER = 0.04;
/** ch3 END: the wiped letters fog back over across this long, this far (1 = gone; less: the last frames still
 *  show the scoop through the faded letters) */
const REFOG = 1.6;
const END_FROST_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('endfrost') !== '0';
const REFOG_TO = END_FROST_ON ? 0.3 : 0.6;
/** ch3 WIPE / END: once the last word is wiped the frost between the letters thickens until the cone, the plinth
 *  and the case's edges behind the glass are gone (they showed hard-edged through the fog as the line left), and
 *  the AI's scoop stays as a soft blue glow in the frost. Starts this long after line 7's "for", takes `dur` s,
 *  ends at `to` (0..1; ICE.dense in ic-aisle.ts is what 1 looks like); the glow's radius (m) and strength.
 *  `&endfrost=0` = the old ending (no thickening, the letters misting back to 0.6) */
export const END_FROST = { after: 0.25, dur: 1.35, to: END_FROST_ON ? 1 : 0, halo: { r: 0.085, amt: 0.55, lift: 0.03 } };
/** ch3 WIPE (sweep 10 round 8): from the wipe shot's cut the frost between the letters is already this thick (0..1 of
 *  ICE.dense in ic-aisle.ts), so the plinth behind the glass is a soft darker shape under TRAIN FOR, not a flat grey
 *  rectangle with hard edges (165.6-168.9). END_FROST takes it on to 1 after the last word, and the scoop's glow in
 *  the frost still comes only then. `&wipedense=0` = no thickening before the last word */
const WIPE_DENSE = { to: 0.6 };
const WIPE_DENSE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('wipedense') !== '0';
/** ch3 WIPE / END: THE PLINTH A SOFT SHAPE (sweep 10 round 8; `&plinthsoft=0` shows it off). Through WIPE_DENSE's frost
 *  the walnut plinth under TRAIN FOR still showed its straight edges. The pane now thickens over a soft oval round the
 *  plinth's front face (`dense`, as ICE.dense; its edges go) and the oval's middle is a little darker (`dark`), so the
 *  plinth reads as a soft dark shape in the frost. Where: the plinth's front face from `y0` (the floor: 9:16 sees it low) to its top (m), `grow` x its
 *  size as the lens sees it on the pane. Look-dev: `&plinthsoft=dense:0.95,dark:0.3,grow:1.2`. */
const PLINTH_SOFT_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('plinthsoft');
const PLINTH_SOFT = { on: PLINTH_SOFT_Q !== '0', dense: 1, dark: 0.3, grow: 1.6, y0: 0, wideP: 2.4, y0P: -0.8, opaqueP: 1 };
if (PLINTH_SOFT_Q && PLINTH_SOFT_Q !== '0' && PLINTH_SOFT_Q !== '1')
  for (const kv of PLINTH_SOFT_Q.split(',')) {
    const [k, v] = kv.split(':');
    if (k === 'dense' || k === 'dark' || k === 'grow' || k === 'y0' || k === 'wideP' || k === 'y0P' || k === 'opaqueP') PLINTH_SOFT[k] = Number(v);
  }
/** END_FROST's own progress (0..1), without WIPE_DENSE's floor */
const endFrostK = (T: { for7: number }, t: number) => END_FROST.to * smooth(seg(t, T.for7 + END_FROST.after, T.for7 + END_FROST.after + END_FROST.dur));
/** ch3 EASY: the AN AI ring is centred on the AI's scoop, not on its door's pane (`&airing=0` = the pane) */
const EASY_RING_ON_SCOOP = typeof location === 'undefined' || new URLSearchParams(location.search).get('airing') !== '0';
/** ch3 WIPE / END: two beads of melt run down from the wiped letters' last line (where: `ICE_DRIP` in ic-aisle.ts):
 *  they start this long after line 7's "train" and take this long to run their length, slowing as they go */
const DRIP_RUN = { after: 0.25, dur: 3.6 };
/** ch3 AI / FOG: how far below the scoop-and-tag midpoint the camera aims (m; landscape, portrait): the scoop rides
 *  high enough that the lyric sits on the plinth's front under its plaque, not across the cone */
const AI_AIM_DROP = { l: 0.064, p: 0 };
/** ch3: landscape hangs the AI tag this much lower (m; its string's top is far above the frame in every shot that
 *  sees it), so the HARD CALL row never lands on the card as the camera drifts in */
const AI_TAG_DROP_L = 0.03;
/** ch3: the soft Cherenkov glow on the AI case's back wall, per shot (WIPE / END: low, so the wiped letters show the
 *  case itself, not a blue card) */
const AI_GLOW = { ai: 0.12, fog: 0.3, wipe: 0.28 };
/** ch3 FOG / EASY: the AI's tag stays a tag you can read. Its own frost stops at `frost` (0..1; 0.85 covered the
 *  whole card: a blank pale slab from 160.2), creeping in from its edges while the glass fogs; and it is out of
 *  the two-door shot (`inEasy`), where it hung behind the fogged glass as a grey slab beside the cone (the callout
 *  there says what it said). 9:16: `zP` is the tag's pivot (m from its door's centre), `driftP` where the camera's
 *  drift in ends (x, m) and `aimP` how far from the scoop toward the tag it aims (0..1): 0.19, 0.64 and 0.52
 *  pushed the card's end out of the frame by 161.
 *  `&aitag=0` = the old look */
const AI_TAG_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('aitag') !== '0';
const AI_TAG_LOOK = AI_TAG_ON ? { frost: 0.16, inEasy: false, zP: 0.185, driftP: 0.58, aimP: 0.62 } : { frost: 0.85, inEasy: true, zP: 0.19, driftP: 0.64, aimP: 0.52 };
/** portrait: the AI tag's pivot, this far from its door's centre (landscape: ch-set.ts aiTagPivot) */
const AI_TAG_Z_P = AI_TAG_LOOK.zP;
/** ch3 AI / FOG, 16:9: the read-along's row (fraction of the frame's height), below the plinth's plaque ('low' covered its "????") */
const AI_LYRIC_PLACE_L = 0.935;
/** ch3 AI / FOG, 16:9 (sweep 10 round 9): the rows stand right of the plinth, on the plain blue wall under the
 *  DELIGHT / ???? tag (centred on the lyric frame's x, at `place`), clear of the plinth's brass plate (they used to
 *  lie on its lower half). `&plate=0` = the old place (under the plaque, centred); look-dev `&plate=x:0.7,place:0.9,scale:1` */
const AI_LYRIC_RIGHT_L = (() => {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('plate') : null;
  const d = { on: q !== '0', x: 0.68, place: 'low' as 'low' | number, scale: 0.92 };
  if (q && q !== '0') for (const kv of q.split(',')) {
    const [k, v] = kv.split(':');
    if (k === 'x') d.x = Number(v);
    if (k === 'place') d.place = Number(v);
    if (k === 'scale') d.scale = Number(v);
  }
  return d;
})();
/** the AI scoop's cone keeps a faint warm self-light (golden waffle, not chrome, under the blue) */
const AI_CONE_WARM = 1;
/** a warm fill on the AI's cone (AI, fading out across FOG as the glass mists): power, cone (rad) */
const AI_CONE_FILL = { power: 0.5, angle: 0.2 };
/** where that fill hangs, relative to the cone (m): INSIDE the case, just behind the glass, a little above, toward the
 *  far end (the tag hangs at the camera end: there it burned a hot spot on the card). From the aisle its beam crossed
 *  the glass and glinted there as a soft warm disc (the "stain" over the plinth); past the cone it lands on the plinth */
const AI_CONE_FILL_FROM = new THREE.Vector3(-0.17, 0.1, -0.12);
/** ch3: the hero door's opening (1.75 rad × this: 0.9 ≈ 90°) */
const HERO_OPEN3 = 0.9;
/**
 * 16:9 tower close-ups (sweep 7): how far (m) the aim slides to the camera's right, level, so the tower stands beside
 * the centred read-along and the line sits on the tubs behind, never across the scoops or the cone. The camera stays
 * where it was (a pan, not a truck); 9:16 never reads it (there the line sits under the cone's tip, on the pedestal).
 * `stack` is ch1's crane (chorus.ts): negative, so the tower stands RIGHT of the line and the next stocked freezer
 * (R4) fills the left (panned the other way the right third was R2's dark glass); `cherry` ch1's GOT and ch2's TOWER
 * (the same framing: the tower left, the tag right); `tower3` ch3's crane (left). ch3's TOWER (towerAi) already stands
 * left of the line. More: the tower further aside (keep ~0.03 of the frame's width between the cone or the lowest
 * scoop and the line's nearest word, and the tower in frame).
 */
export const TOWER_PAN = { stack: -0.16, cherry: 0.085, tower3: 0.1 };
/** ch3's crane up the tower (156.46-157.98): the aim's height on the tower at its end, per aspect (it starts at 0.05).
 *  9:16 ends lower (0.10), so the cone's tip stays above the read-along (at 0.14 the line touched the tip, 157.2-157.9) */
const TOWER3_TOP = { l: 0.14, p: 0.1 };
/** slide `tgt` along the camera's level right by `s` m (the camera at `pos`): the subject moves left in the frame */
export function panSide(pos: THREE.Vector3, tgt: THREE.Vector3, s: number) {
  const dx = tgt.x - pos.x;
  const dz = tgt.z - pos.z;
  const L = Math.hypot(dx, dz) || 1;
  tgt.x += (-dz / L) * s;
  tgt.z += (dx / L) * s;
  return tgt;
}
/** grades */
const GRADE2 = { exposure: 0.8, bloom: 0.22, halation: 0.12, vignette: 0.34, grain: 0.045, saturation: 1.28, contrast: 1.26 };
const GRADE3 = { exposure: 0.86, bloom: 0.26, halation: 0.14, vignette: 0.32, grain: 0.045, saturation: 1.24, contrast: 1.22 };

export type Shot23 = 'open' | 'sugar' | 'chili' | 'peacock' | 'rowfrost' | 'rail' | 'tower2' | 'frost2' | 'next' | 'slam' | 'tower3' | 'ai' | 'fog' | 'easy' | 'towerAi' | 'wipe' | 'end';
export interface Span23 {
  shot: Shot23;
  t0: number;
  t1: number;
  /** ch2 RAIL: which 9:16 insert (0..2, RAIL_INS.keys) */
  ins?: number;
  /** ch2 RAIL: the whole run (16:9's one still framing creeps across it) */
  run?: [number, number];
}

export function spans23(T: ChorusTimes): Span23[] {
  const S: { t0: number; shot: Shot23; ins?: number }[] =
    T.v === 1
      ? [
          { t0: T.start, shot: 'open' },
          { t0: T.cream1 - CUT_LEAD - 0.04, shot: 'sugar' },
          { t0: T.nobody - CUT_LEAD, shot: 'chili' },
          { t0: T.L[2] - CUT_LEAD, shot: 'peacock' },
          { t0: T.and4 - CUT_LEAD, shot: 'rowfrost' },
          // the RAIL: 9:16 cuts to the next insert on the 2nd and 3rd "no" (16:9 holds one framing across all three)
          { t0: T.you5 - CUT_LEAD, shot: 'rail', ins: 0 },
          { t0: T.no[1] - CUT_LEAD, shot: 'rail', ins: 1 },
          { t0: T.no[2] - CUT_LEAD, shot: 'rail', ins: 2 },
          { t0: T.you6 - CUT_LEAD, shot: 'tower2' },
          { t0: T.you7 - CUT_LEAD, shot: 'frost2' },
          { t0: frostCut(T), shot: 'next' },
        ]
      : [
          { t0: T.start, shot: 'slam' },
          { t0: T.nobody - CUT_LEAD, shot: 'tower3' },
          { t0: T.the3 - CUT_LEAD, shot: 'ai' },
          { t0: T.and4 - CUT_LEAD, shot: 'fog' },
          { t0: T.you5 - CUT_LEAD, shot: 'easy' },
          { t0: T.you6 - CUT_LEAD, shot: 'towerAi' },
          { t0: T.you7 - CUT_LEAD, shot: 'wipe' },
          { t0: T.you8 - CUT_LEAD, shot: 'end' },
        ];
  const out: Span23[] = S.map((s, i) => ({ shot: s.shot, t0: s.t0, t1: S[i + 1]?.t0 ?? T.end, ins: s.ins }));
  const rail = out.filter((s) => s.shot === 'rail');
  if (rail.length) for (const s of rail) s.run = [rail[0].t0, rail[rail.length - 1].t1];
  return out;
}

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix3 = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);
const towerPt = (W: World, dy: number) => W.towerAt.clone().add(V3(0, dy, 0));
const exTagCentre = (i: number, P = false) => exhibitTagPivot(i, P).add(V3(0, -EX_TAG.scale * (EX_TAG.string + TAG_H / 2 - HOLE_FROM_TOP), 0));
/** the AI tag's pivot: in portrait it hangs nearer the scoop (the narrow frame must hold both) */
const aiTagPivot = (W: World, P: boolean) => (P ? W.aiTagPivot.clone().setZ(doorZ(AI_DOOR) + AI_TAG_Z_P) : W.aiTagPivot.clone().add(V3(0, -AI_TAG_DROP_L, 0)));
const aiTagCentre = (W: World, P = false) => aiTagPivot(W, P).add(V3(0, -0.2 * (AI_TAG_STRING + TAG_H / 2 - HOLE_FROM_TOP), 0));
/** the AI door's glass centre */
const aiGlass = () => V3(AISLE_W / 2 + 0.02, 1.13, doorZ(AI_DOOR));

interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
  roll?: number;
}

/** a case shot: in the aisle, three-quarters onto door i, framing the exhibit and its tag; trucks along -z */
function caseCam(P: boolean, W: World, k: ExhibitKey, e: number): Cam {
  const i = EXHIBIT_DOORS[k];
  const z = doorZ(i);
  const ex = W.ex.at[k];
  const tag = exTagCentre(i, P);
  const mid = mix3(ex, tag, P ? CASE_AIM.p : CASE_AIM.l);
  // nearly square onto the case, a slow drift along the aisle
  const pos = mix3(P ? V3(0.3, 1.22, mid.z + 0.32) : V3(0.36, 1.22, mid.z + 0.34), P ? V3(0.36, 1.21, mid.z + 0.18) : V3(0.42, 1.21, mid.z + 0.2), e);
  const c: Cam = { pos, tgt: mid, fov: P ? CASE_FOV.p : CASE_FOV.l, ap: 0.004 };
  c.focus = pos.distanceTo(mid);
  return c;
}

/** ch2 RAIL, 9:16: insert k, a close on its case, its tag whole (RAIL_INS); the first creeps in to its framing (e: 0..1
 *  across its span, at rest at the cut) */
function railInsert(k: number, e: number): Cam {
  const C = exTagCentre(EXHIBIT_DOORS[RAIL_INS.keys[k]], true);
  const tgt = V3(C.x, C.y - RAIL_INS.drop[k], C.z + RAIL_INS.tz[k]);
  const pos = V3(RAIL_INS.x, RAIL_INS.y, C.z + RAIL_INS.dz);
  if (k === 0) pos.addScaledVector(tgt.clone().sub(pos).normalize(), -RAIL_INS.creep * (1 - e));
  const c: Cam = { pos, tgt, fov: RAIL_INS.fov, ap: RAIL_INS.ap };
  c.focus = pos.distanceTo(C);
  return c;
}

export function cam23(ctx: SectionCtx, W: World, T: ChorusTimes, sp: Span23, t: number): Cam {
  const P = ctx.cin.portrait;
  const u = clamp01((t - sp.t0) / Math.max(0.1, sp.t1 - sp.t0));
  const e = easeInOutCubic(u);
  switch (sp.shot) {
    case 'open':
    case 'slam': {
      const pos = mix3(P ? V3(0.05, 1.32, 1.6) : V3(0.1, 1.28, 1.25), P ? V3(0.05, 1.3, 0.9) : V3(0.1, 1.26, 0.6), e);
      return { pos, tgt: V3(0.25, 1.12, -9), fov: P ? 62 : 44, ap: 0.012, focus: 4.5 };
    }
    case 'sugar':
      return caseCam(P, W, 'sugar', e);
    case 'chili':
      return caseCam(P, W, 'chili', e);
    case 'peacock': {
      // the feather is tall: frame it from lower, looking up a touch
      const i = EXHIBIT_DOORS.peacock;
      const z = doorZ(i);
      const tgt = V3(W.ex.at.peacock.x, P ? PEACOCK_AIM_Y.p : PEACOCK_AIM_Y.l, z + 0.08);
      const dy = (P ? PEACOCK_AIM_Y.p - 1.1 : PEACOCK_AIM_Y.l - 1.14);
      const pos = mix3(P ? V3(0.2, 1.0 + dy, z + 0.4) : V3(0.3, 1.05 + dy, z + 0.42), P ? V3(0.26, 1.04 + dy, z + 0.26) : V3(0.36, 1.08 + dy, z + 0.28), e);
      const c: Cam = { pos, tgt, fov: P ? 52 : 36, ap: 0.004 };
      c.focus = pos.distanceTo(W.ex.at.peacock);
      return c;
    }
    case 'rowfrost': {
      // the row of four cases from up the aisle, a slow push
      const z0 = doorZ(EXHIBIT_DOORS.sugar);
      const zc = (z0 + doorZ(EXHIBIT_DOORS.pill)) / 2;
      const pos = mix3(P ? V3(-0.75, 1.32, z0 + 1.15) : V3(-0.7, 1.28, z0 + 0.9), P ? V3(-0.7, 1.3, z0 + 0.95) : V3(-0.65, 1.27, z0 + 0.7), e);
      const tgt = V3(AISLE_W / 2, 1.08, zc - 0.25);
      const c: Cam = { pos, tgt, fov: P ? 58 : 40, ap: 0.006 };
      c.focus = pos.distanceTo(V3(AISLE_W / 2, 1.1, zc));
      return c;
    }
    case 'rail': {
      // 9:16: one insert per "no" (RAIL_INS)
      if (P) return railInsert(sp.ins ?? 0, minJerk(u));
      // 16:9: the row of tags (sugar, chili, peacock) side by side in one still framing; NO! lands on each, one
      // per "no"; a slow creep along the rail across the line (the whole run: its spans are 9:16's inserts)
      const run = sp.run ?? [sp.t0, sp.t1];
      const ur = clamp01((t - run[0]) / Math.max(0.1, run[1] - run[0]));
      const zc = exTagCentre(EXHIBIT_DOORS.chili).z;
      const ty = exTagCentre(EXHIBIT_DOORS.chili).y;
      const pos = mix3(V3(RAIL_X, ty + 0.02, zc + 0.08), V3(RAIL_X, ty + 0.02, zc - 0.04), minJerk(ur));
      const tgt = V3(AISLE_W / 2 + 0.15, ty - 0.03, pos.z - 0.04);
      const c: Cam = { pos, tgt, fov: RAIL_FOV, ap: 0.002 };
      c.focus = pos.distanceTo(V3(AISLE_W / 2 + 0.15, ty, zc));
      return c;
    }
    case 'tower2': {
      // the tower and its flipped tag, as in ch1's last beat; the cherry lands on "cream"
      const far = P ? V3(W.towerAt.x - 0.95, 1.24, W.towerAt.z + 0.12) : V3(W.towerAt.x - 0.74, 1.26, W.towerAt.z + 0.32);
      const pos = far.clone().add(V3(0.06 * e, 0, -0.02 * e));
      const tgt = towerPt(W, P ? 0.14 : 0.11).add(V3(0, 0, P ? 0.13 : 0.1));
      if (!P) panSide(pos, tgt, TOWER_PAN.cherry);
      const c: Cam = { pos, tgt, fov: P ? 52 : 34, ap: 0.006 };
      c.focus = pos.distanceTo(towerPt(W, 0.14));
      return c;
    }
    case 'towerAi': {
      // the tower, its far side toward the AI's door: blue light spills onto it
      const tgt = towerPt(W, 0.1);
      const d = P ? 0.7 : 0.58;
      // from the far side: the AI's blue door glows behind our tower
      // from the aisle, the AI's door to the right of our tower: its blue glow out of focus behind
      const ang = lerp(0.5, 0.38, e);
      const pos = tgt.clone().add(V3(-Math.cos(ang) * d, 0.02, Math.sin(ang) * d));
      tgt.z += P ? 0.06 : 0.14;
      const c: Cam = { pos, tgt, fov: P ? 50 : 34, ap: 0.007 };
      c.focus = pos.distanceTo(towerPt(W, 0.12));
      return c;
    }
    case 'tower3': {
      // crane up the finished tower: one move, at rest at both cuts
      const k = minJerk(u);
      const tgt = towerPt(W, lerp(0.05, P ? TOWER3_TOP.p : TOWER3_TOP.l, k)).add(V3(0, 0, P ? 0 : 0.08));
      const d = P ? 0.68 : 0.6;
      const ang = lerp(0.62, 0.42, k);
      const pos = tgt.clone().add(V3(-Math.cos(ang) * d, lerp(-0.06, 0.04, k), Math.sin(ang) * d));
      if (!P) panSide(pos, tgt, TOWER_PAN.tower3);
      const c: Cam = { pos, tgt, fov: P ? 50 : 32, ap: 0.008 };
      c.focus = pos.distanceTo(towerPt(W, 0.12));
      return c;
    }
    case 'frost2': {
      const zf = doorZ(FROST2_DOOR);
      const pos = mix3(P ? V3(0.0, 1.14, zf + 0.04) : V3(0.15, 1.12, zf + 0.12), P ? V3(0.12, 1.14, zf + 0.03) : V3(0.27, 1.12, zf + 0.1), e);
      const tgt = V3(AISLE_W / 2 + 0.02, 1.12, zf);
      // the block was moved clear of the shelf lights (FROST_PLACE): the camera goes with it
      const up = W.frost.shift * (P ? FROST_PLACE.follow.P : FROST_PLACE.follow.L) - (P ? FROST_PLACE.drop.P : FROST_PLACE.drop.L);
      pos.y += up;
      tgt.y += up;
      return { pos, tgt, fov: P ? 62 : 36, ap: 0.006, focus: pos.distanceTo(tgt) };
    }
    case 'next': {
      // cut square onto the NEXT AISLE door on "You"; one slow push in across the line, ending on the framing
      // builder D's v3 opens on
      const zn = doorZ(NEXT_DOOR);
      const push = minJerk(u);
      // the sticker's centre on the closed door (the leaf's local x = DOOR_W/2 is the door's middle)
      const st = V3(AISLE_W / 2 + 0.02, 0.2 + NEXT_STICKER.y, zn);
      const b = P ? V3(-0.25, st.y, zn) : V3(-0.15, st.y, zn);
      // the end: the sticker fills about 40% of the frame's width (builder D's v3 opens on that framing)
      const endX = st.x - NEXT_STICKER.w / 0.4 / (2 * Math.tan(THREE.MathUtils.degToRad(P ? 31 : 19)) * (P ? 9 / 16 : 16 / 9));
      const pos = b.clone();
      pos.x = lerp(pos.x, endX, push);
      const c: Cam = { pos, tgt: st, fov: P ? 62 : 38, ap: 0.005 };
      c.focus = pos.distanceTo(st);
      return c;
    }
    case 'ai':
    case 'fog': {
      // cut onto the AI's door on "The": the blue scoop behind glass, its tag beside it; one slow drift in across
      // both lines (AI and FOG are one camera move, so the glass fogs in the same unbroken shot)
      const g = aiGlass();
      const mid = mix3(W.aiAt.clone().add(V3(0, 0.03, 0)), aiTagCentre(W, P), P ? AI_TAG_LOOK.aimP : 0.52).add(V3(0, -(P ? AI_AIM_DROP.p : AI_AIM_DROP.l), 0));
      // (portrait stands further back so the scoop and its tag both fit the narrow frame)
      const from = P ? V3(0.55, 1.15, g.z + 0.12) : V3(0.82, 1.14, g.z + 0.16);
      const to = P ? V3(AI_TAG_LOOK.driftP, 1.15, g.z + 0.11) : V3(0.94, 1.14, g.z + 0.08);
      const k = minJerk(clamp01((t - (T.the3 - CUT_LEAD)) / Math.max(0.1, T.you5 - T.the3)));
      const pos = mix3(from, to, k);
      const c: Cam = { pos, tgt: mid, fov: P ? 42 : 29, ap: 0.004 };
      c.focus = pos.distanceTo(W.aiAt);
      return c;
    }
    case 'easy': {
      // pull back: our tower's open door (left) and the fogged blue door (right)
      const zm = (doorZ(HERO) + doorZ(AI_DOOR)) / 2;
      const pos = mix3(P ? V3(-0.85, 1.3, zm) : V3(0.1, 1.2, zm), P ? V3(-1.0, 1.31, zm) : V3(-0.05, 1.21, zm), e);
      const tgt = V3(AISLE_W / 2 + 0.2, P ? 1.26 : 1.12, zm);
      const c: Cam = { pos, tgt, fov: P ? 58 : 40, ap: 0.005 };
      c.focus = pos.distanceTo(tgt);
      return c;
    }
    case 'wipe':
    case 'end':
    default: {
      // square onto the fogged blue door; END pushes in slowly and holds into the outro
      const g = aiGlass();
      const pushE = sp.shot === 'end' ? smooth(seg(t, sp.t0, sp.t1)) : 0;
      const base = P ? V3(0.12, 1.14, g.z) : V3(0.27, 1.12, g.z);
      const pos = base.clone().add(V3(0.22 * pushE + 0.04 * (sp.shot === 'wipe' ? e : 1), 0, 0));
      const c: Cam = { pos, tgt: g.clone(), fov: P ? 62 : 36, ap: 0.006 };
      c.focus = pos.distanceTo(g);
      return c;
    }
  }
}

let aiPlate: Sticker | null = null;
let aiBack: THREE.Mesh | null = null;
/** the AI door's plate: navy vinyl, white type, a Cherenkov edge */
function aiPlateArt(c: CanvasRenderingContext2D, w: number, h: number) {
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#10182E';
  c.beginPath();
  c.roundRect(6, 6, w - 12, h - 12, 26);
  c.fill();
  c.strokeStyle = IC.cherenkov;
  c.lineWidth = 10;
  c.beginPath();
  c.roundRect(20, 20, w - 40, h - 40, 18);
  c.stroke();
  c.fillStyle = '#FFFFFF';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  let s = 200;
  c.font = `900 ${s}px "Big Shoulders Display"`;
  const line = `${CHORUS.aiDoor.big} ${CHORUS.aiDoor.sub}`;
  while (c.measureText(line).width > w * 0.84 && s > 30) c.font = `900 ${(s -= 6)}px "Big Shoulders Display"`;
  c.fillText(line, w / 2, h / 2 + s * 0.04);
}

/** the frost-writing reveal for a line's words (0..1 across the whole text) */
/** how much of the frost slogan is written at t (FROST_WRITE); shared by chorus 1's FROST shot */
export function frostReveal(ws: { g0: number; g1: number }[], T: ChorusTimes, t: number) {
  let rev = 0;
  for (let k = 0; k < ws.length; k++) {
    const [a0, b] = T.words7[k] ?? [T.you7, T.l7end];
    const a = a0 - (k === ws.length - 1 ? FROST_WRITE.lastLead : FROST_WRITE.lead);
    const f = clamp01((t - a) / Math.max(0.04, Math.min(FROST_WRITE.max, (b - a0) * 0.8)));
    if (t >= a) rev = lerp(ws[k].g0, ws[k].g1, f) + 0.0005;
  }
  return rev;
}
/** line 8's cut (choruses 1 and 2): off the frost door on FROST_WRITE.cutOn */
export const frostCut = (T: ChorusTimes) => (FROST_WRITE.cutOn === 'get' && T.get8 > T.you8 ? T.get8 : T.you8) - CUT_LEAD;
function reveal(W: World, T: ChorusTimes, t: number) {
  return frostReveal(W.frost.words, T, t);
}

export function doors23(W: World, T: ChorusTimes, sp: Span23, t: number): DoorState[] {
  const D: DoorState[] = [];
  const opened = (t0: number) => (t < t0 ? 0 : clamp01(easeOutBack(seg(t, t0, t0 + 0.26), 1.2)));
  // the hero door: open from "Ice" (ch2) / already open (ch3, the lights slam on)
  // ch3: the hero door stands open at 90°, edge-on from the EASY two-shot (a divider between ours and the AI's)
  const heroOpen = T.v === 2 ? HERO_OPEN3 : opened(T.ice1 - 0.05);
  const wide = sp.shot === 'open' || sp.shot === 'slam' || sp.shot === 'rowfrost';
  const towerShot = sp.shot === 'tower2' || sp.shot === 'tower3' || sp.shot === 'towerAi';
  // (the tower close-ups: CONE_COLD's dark teal case behind the tower, less fog over its shelves; ch-set.ts)
  D.push({ side: 'R', i: HERO, open: Math.min(1.02, heroOpen), openT: T.ice1, ...heroCase(towerShot), fogOut: heroOpen * (wide ? 1 : towerShot && CONE_COLD.on ? CONE_COLD.fog : 0.45) });
  if (sp.shot === 'open' || sp.shot === 'slam') {
    for (let k = 0; k < 5; k++)
      for (const side of ['R', 'L'] as const) {
        const i = 1 + k;
        if (side === 'R' && (i === HERO || i === AI_DOOR)) continue;
        const to = T.ice1 - 0.05 + (k * 2 + (side === 'L' ? 1 : 0)) * 0.04;
        const o = opened(to);
        if (o > 0) D.push({ side, i, open: Math.min(o, 1.04) * 0.9, openT: to });
      }
  }
  if (T.v === 1) {
    // the exhibit cases: tinted, bare, lit; frost from "frozen" on
    const fr = sp.shot === 'rowfrost' || sp.shot === 'rail' || sp.shot === 'tower2' || sp.shot === 'frost2' || sp.shot === 'next' ? ROWFROST_TO * smooth(seg(t, T.frozen - 0.05, T.frozen - 0.05 + ROWFROST_GROW)) : 0;
    for (const k of EXHIBIT_ORDER) D.push({ side: 'R', i: EXHIBIT_DOORS[k], shelves: false, tint: EXHIBIT_TINT[k], glow: 0.55, fog: 0.02, frost: 0.04 + fr });
    // (from the sticker's angle R10 is at the frame's edge: its words would be cut off beside the sticker, "YOU DON'" and "TRAI", so they stop at the cut)
    if (sp.shot === 'frost2') D.push({ side: 'R', i: FROST2_DOOR, fog: 0.22, frost: 0.18, glow: 0.55, write: { map: W.frost.map, reveal: reveal(W, T, t) } });
    if (sp.shot === 'next') D.push({ side: 'R', i: FROST2_DOOR, fog: 0.22, frost: 0.18, glow: 0.55 });
    // the NEXT AISLE: AI door: frosted, a faint blue glow inside (the AI's light)
    const flash = hit(t, T.eIce8, 0.3);
    D.push({ side: 'R', i: NEXT_DOOR, shelves: false, tint: TINT.ai, glow: 0.6 + 0.6 * flash, glowColor: IC.cherenkov, fog: 0.62, frost: 0.2 });
    if (sp.shot === 'next') {
      // the other doors light in a wave on "something", flash on "(ice cream!)"
      for (let k = 0; k < 18; k++)
        for (const side of ['L'] as const) {
          const i = 4 + k;
          const wave = smooth(seg(t, T.something + k * 0.07, T.something + k * 0.07 + 0.25));
          D.push({ side, i, glow: 1 + 0.5 * wave + 0.8 * hit(t, T.eIce8 + k * 0.03, 0.3) });
        }
    }
  } else {
    // ch3: the AI's case (navy, bare); its glass fogs over from "won't"
    const fogK = sp.shot === 'ai' ? 0 : smooth(seg(t, T.wont - FOG_FROM, T.coming4 + 0.35));
    const refog = sp.shot === 'end' ? REFOG_TO * smooth(seg(t, sp.t0 + 0.3, sp.t0 + 0.3 + REFOG)) : 0;
    const pulse = T.no.reduce((a, x) => a + hit(t, x, 0.18), 0);
    const ds: DoorState = { side: 'R', i: AI_DOOR, shelves: false, tint: AI_CASE.tint, glow: 0.45 + 0.35 * pulse, glowColor: IC.cherenkov, fog: lerp(FOG_START, 1.0, fogK), frost: 0.12 + 0.2 * fogK };
    // WIPE: the words wiped clear through the fog; END: they mist back over, evenly
    if (sp.shot === 'wipe' || sp.shot === 'end') {
      ds.write = { map: W.wipe.map, reveal: reveal(W, T, t), wipe: true, strength: 1 - refog, drip: 1 - (1 - seg(t, T.train7 + DRIP_RUN.after, T.train7 + DRIP_RUN.after + DRIP_RUN.dur)) ** 2 };
      ds.dense = Math.max(WIPE_DENSE_ON ? WIPE_DENSE.to : 0, endFrostK(T, t));
    }
    D.push(ds);
  }
  return D;
}

/** a warm low fill on the AI's cone, from the aisle side (it reads as waffle, the blue stays on top) */
function coneFill(W: World, k = 1) {
  // a narrow warm spot inside the case, on the cone (the waffle reads warm; the blue stays on the scoop's top)
  const cone = W.aiAt.clone().add(V3(0, -0.06, 0));
  W.keySpot.color.set('#FFB866');
  aimSpot(W.keySpot, cone.clone().add(AI_CONE_FILL_FROM), cone, AI_CONE_FILL.power * k, AI_CONE_FILL.angle);
}

/** a ch2 case lit for its close-up (SUGAR, CHILI, PEACOCK and 9:16's RAIL inserts) */
function caseLight(W: World, k: ExhibitKey, P: boolean) {
  lightProduct(W, mix3(W.ex.at[k], exTagCentre(EXHIBIT_DOORS[k], P), 0.4), 0.8, undefined, true);
  // the case's museum spot keys the exhibit (the same fixture that lights its cove); the soft box only fills
  W.key.intensity *= CASE_KEY.softbox;
  W.keySpot.color.set(CASE_KEY.color);
  aimSpot(W.keySpot, W.ex.vitrines[k].spotPos, W.ex.at[k], CASE_KEY.spot, CASE_KEY.angle);
}

/** pose everything for ch2 / ch3 at sub-frame t (frameT picks the shot) */
export function update23(ctx: SectionCtx, W: World, T: ChorusTimes, sp: Span23, t: number) {
  const night = T.v === 2 ? (t < T.ice1 - SLAM_EARLY ? 1 : 0) : 0;
  const close = sp.shot !== 'open' && sp.shot !== 'slam' && sp.shot !== 'rowfrost' && sp.shot !== 'easy' && sp.shot !== 'next';
  const doors = doors23(W, T, sp, t);
  // END_FROST: the AI's scoop as a soft glow in the thickened frost, where the lens sees it through the pane
  const fd = doors.find((d) => d.dense !== undefined && d.dense > 0);
  if (fd) {
    const eye = cam23(ctx, W, T, sp, t).pos;
    const s = W.aiAt.clone().add(V3(0, END_FROST.halo.lift, 0));
    const k = (AISLE_W / 2 + 0.02 - eye.x) / (s.x - eye.x);
    fd.halo = { y: lerp(eye.y, s.y, k), z: lerp(eye.z, s.z, k), r: END_FROST.halo.r, amt: END_FROST.halo.amt * endFrostK(T, t), color: IC.cherenkov };
    if (PLINTH_SOFT.on) {
      // the plinth's front face, as the lens sees it on the pane (the pane is nearer the lens: k of the way there)
      // (9:16 sees the column's sides down to the frame's foot: there the oval is wider, `wideP` x, and reaches below
      // the floor, `y0P`, and stops all light from behind, `opaqueP`, so neither straight side shows)
      const P = ctx.cin.portrait;
      const top = PLINTH_Y, half = MUSEUM_PLINTH.half, y0 = P ? PLINTH_SOFT.y0P : PLINTH_SOFT.y0;
      const f = V3(plinthX - half, (top + y0) / 2, W.aiAt.z);
      const kp = (AISLE_W / 2 + 0.02 - eye.x) / (f.x - eye.x);
      const g = PLINTH_SOFT.grow * kp;
      fd.shade = { y: lerp(eye.y, f.y, kp), z: lerp(eye.z, f.z, kp), ry: ((top - y0) / 2) * g, rz: half * g * (P ? PLINTH_SOFT.wideP / PLINTH_SOFT.grow : 1), dense: PLINTH_SOFT.dense, dark: PLINTH_SOFT.dark, opaque: P ? PLINTH_SOFT.opaqueP : 0 };
    }
  }
  // (the tower close-ups: the aisle's own light is CONE_COLD's, as in ch1)
  const towerClose = (sp.shot === 'tower2' || sp.shot === 'tower3' || sp.shot === 'towerAi') && CONE_COLD.on;
  W.aisle.update({ t, mode: night, light: towerClose ? CONE_COLD.setLight : T.v === 2 ? 1 + 0.35 * hit(t, T.ice1, 0.6) : 1, nightTube: 2, flicker: 0.8, reflect: !close, doors });
  const rim = V3(1, 0.35, 0.15);
  // our tower: finished; in ch2 the cherry lands on "cream"
  const cherryAt = T.v === 1 ? T.cream6 + LAND_AFTER : -10;
  W.tower.pose(t, { lands: [-10, -10, -10, -10], cherryAt, drop: 5.5, fall: 0.36, dripAfter: 0, dripDur: 8, rimDir: rim, ...wetTower(towerClose) });
  W.tag.pose({ pos: W.tagPivot, scale: 0.2, yaw: -Math.PI / 2, swing: 0.02 * Math.sin(t * 1.3), flip: 1 });
  W.noStamps.forEach((s) => s.pose(t, 1e9));
  // ch1-only pieces off
  W.bowl.group.visible = false;
  W.frozenBowl.group.visible = false;
  W.table.visible = false;
  W.jet.group.visible = false;
  W.fat.group.visible = false;
  // ch2's exhibits
  const heat = smooth(seg(t, T.coming, T.coming + HEAT_RISE));
  const frostTags = T.v === 1 ? 0 : 0;
  W.ex.pose(t, { visible: T.v === 1, heat: sp.shot === 'chili' ? heat : 0.15, noT: T.no.map((x) => x + (ctx.cin.portrait ? STAMP_AFTER_P : STAMP_AFTER)), frostTags, portrait: ctx.cin.portrait });
  if (T.v === 1 && W.ex.next.mesh.parent !== W.aisle.leaf('R', NEXT_DOOR)) {
    const leaf = W.aisle.leaf('R', NEXT_DOOR);
    W.ex.next.mesh.position.set(DOOR_W / 2, NEXT_STICKER.y, 0.025);
    leaf.add(W.ex.next.mesh);
  }
  W.ex.next.mesh.visible = T.v === 1;
  // ch3: the plate on the AI's door (THE AI'S ICE CREAM)
  if (T.v === 2) {
    aiPlate ??= new Sticker(aiPlateArt, 0.5, 0.2, W.ex.next.mat.envMap!);
    if (aiPlate.mesh.parent !== W.aisle.leaf('R', AI_DOOR)) {
      aiPlate.mesh.position.set(DOOR_W / 2, DOOR_H - 0.2, 0.025);
      W.aisle.leaf('R', AI_DOOR).add(aiPlate.mesh);
    }
  }
  if (aiPlate) aiPlate.mesh.visible = T.v === 2;
  if (T.v === 2) {
    aiBack ??= (() => {
      // a soft radial glow (no hard edge shows through the fog)
      const cv = document.createElement('canvas');
      cv.width = 128;
      cv.height = 256;
      const c = cv.getContext('2d')!;
      const gr = c.createRadialGradient(64, 120, 4, 64, 120, 118);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.45, 'rgba(255,255,255,0.55)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.fillRect(0, 0, 128, 256);
      const tex = new THREE.CanvasTexture(cv);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.7), new THREE.MeshBasicMaterial({ color: new THREE.Color(IC.cherenkov), map: tex, transparent: true, opacity: 0, depthWrite: false }));
      m.position.set(AISLE_W / 2 + 0.68, 1.15, doorZ(AI_DOOR));
      m.rotation.y = -Math.PI / 2;
      W.root.add(m);
      return m;
    })();
    const k = sp.shot === 'wipe' || sp.shot === 'end' ? AI_GLOW.wipe : sp.shot === 'fog' || sp.shot === 'easy' ? AI_GLOW.fog : AI_GLOW.ai;
    (aiBack.material as THREE.MeshBasicMaterial).color.set(IC.cherenkov).multiplyScalar(1.4);
    (aiBack.material as THREE.MeshBasicMaterial).opacity = k;
  }
  if (aiBack) aiBack.visible = T.v === 2;
  // ch3's AI scoop
  const ai = T.v === 2;
  W.aiCone.group.visible = ai;
  W.aiScoop.group.visible = ai;
  W.aiPlinth.group.visible = ai;
  W.aiCase.group.visible = ai;
  W.aiTag.group.visible = ai;
  if (ai) {
    W.aiCase.group.updateMatrixWorld();
    W.aiCase.update(W.aiCase.group.matrixWorld);
    W.aiCone.setWarm(AI_CONE_WARM);
    const pulse = T.no.reduce((a, x) => a + hit(t, x, 0.18), 0);
    W.aiScoop.set({ pos: W.aiAt.clone().add(V3(0, -0.05 * TOWER_S, 0)), scale: TOWER_S, rotY: 0.8, glow: 1 + 0.4 * pulse, drip: 0.7, rimDir: rim, time: t });
    const fogK = sp.shot === 'ai' ? 0 : smooth(seg(t, T.wont - FOG_FROM, T.coming4 + 0.35));
    // (hidden once the words are wiped: a fogged card would cut through the letters)
    W.aiTag.pose({ pos: aiTagPivot(W, ctx.cin.portrait), scale: 0.2, yaw: -Math.PI / 2, swing: 0.02 * Math.sin(t * 1.1), fog: AI_TAG_LOOK.frost * fogK, visible: sp.shot !== 'wipe' && sp.shot !== 'end' && (AI_TAG_LOOK.inEasy || sp.shot !== 'easy') });
  }
  // light
  lightsOff(W);
  switch (sp.shot) {
    case 'sugar':
    case 'chili':
    case 'peacock':
      caseLight(W, sp.shot as ExhibitKey, ctx.cin.portrait);
      break;
    case 'rail':
      // 9:16's inserts: each case lit as in its close-up
      if (ctx.cin.portrait) caseLight(W, RAIL_INS.keys[sp.ins ?? 0], true);
      // 16:9: the light on the middle tag (the framing holds still; its rims stay inside the cases on screen)
      else lightProduct(W, exTagCentre(EXHIBIT_DOORS.chili, ctx.cin.portrait), 0.45, undefined, true);
      break;
    case 'tower2':
    case 'tower3':
      lightTower(W, towerPt(W, 0.1), 0.8);
      break;
    case 'towerAi':
      lightTower(W, towerPt(W, 0.1), 0.7, [IC.pink, IC.cherenkov]);
      W.aiLight.intensity = 0.6;
      break;
    case 'ai':
      lightProduct(W, mix3(W.aiAt, aiTagCentre(W), 0.4), 0.45, [IC.cherenkov, IC.cherenkov], true);
      W.rimA.intensity *= 0.25;
      W.rimB.intensity *= 0.25;
      W.aiLight.intensity = 0.25;
      coneFill(W);
      break;
    case 'fog':
      // the key dims as the glass fogs: what's left is the blue from inside
      lightProduct(W, mix3(W.aiAt, aiTagCentre(W), 0.4), lerp(0.45, 0.12, smooth(seg(t, T.wont, T.coming4 + 0.3))), [IC.lilac, IC.cherenkov], true);
      W.aiLight.intensity = 0.25;
      // the cone's fill carries on from the AI shot (one camera move) and fades as the glass mists
      coneFill(W, 1 - smooth(seg(t, T.wont, T.coming4 + 0.3)));
      break;
    case 'easy':
      W.aiLight.intensity = 0.5;
      break;
    default:
      break;
  }
  // grade
  const G = ctx.cin.grade;
  const g = T.v === 1 ? GRADE2 : GRADE3;
  G.exposure = g.exposure;
  G.bloom = g.bloom;
  G.halation = g.halation;
  G.vignette = g.vignette;
  G.grain = g.grain;
  G.saturation = g.saturation;
  G.contrast = g.contrast;
  if (sp.shot === 'open') G.flash = 0.12 * hit(t, T.ice1, 0.2);
  if (sp.shot === 'slam') {
    // the lights slam back on: a white flash, then an over-bright beat that settles
    G.flash = 0.5 * hit(t, T.ice1, 0.16);
    G.flashColor = [1, 0.98, 1];
    G.exposure = g.exposure * (night ? 0.7 : 1 + 0.25 * hit(t, T.ice1, 0.5));
    G.aberration = night ? 1.6 : 0.6;
  }
  if (sp.shot !== 'slam') {
    // clean lens on the product shots (strong aberration turns door edges into rainbow streaks)
    G.aberration = 0.25;
    G.halation = 0.1;
  }
  if (sp.shot === 'tower2' || sp.shot === 'tower3' || sp.shot === 'towerAi') {
    G.aberration = 0.2;
    G.halation = 0.08;
    G.bloom = CONE_COLD.on ? CONE_COLD.bloom : 0.18;
    G.saturation = 1.12;
    G.contrast = 1.12;
    if (CONE_COLD.on) G.exposure = g.exposure * CONE_COLD.exposure;
  }
  if (sp.shot === 'rail' && ctx.cin.portrait) G.exposure = g.exposure * RAIL_INS.exposure[sp.ins ?? 0];
  if (sp.shot === 'next') {
    G.flash = 0.2 * hit(t, T.eIce8, 0.22);
    G.flashColor = [0.85, 0.9, 1];
  }
}

/** a callout whose label stays 64+ px inside the frame; the sub-line sits on its own plate */
function safeCallout(cin: SectionCtx['cin'], x: number, y: number, r: number, lx: number, ly: number, label: string, sub: string, a: number, color: string, k: number, noFlip = false) {
  const c = cin.hud;
  mono(c, Math.round(13 * k), 500);
  const tw = c.measureText(label).width;
  mono(c, Math.round(11 * k), 500);
  const w = Math.max(tw + 16 * k, c.measureText(sub).width + 16 * k);
  const M = 72;
  let X = lx;
  // (noFlip: a label that must keep its side is only pulled in from the frame's edge)
  if (!noFlip && X >= x && X + 28 + w > cin.W - M) X = x - (lx - x);
  if (!noFlip && X < x && X - 28 - w < M) X = x + (x - lx);
  if (X >= x) X = Math.min(X, cin.W - M - 28 - w);
  else X = Math.max(X, M + 28 + w);
  const Y = Math.max(M + 24, Math.min(cin.H - M - 36 * k, ly));
  callout(c, x, y, r, X, Y, label, '', a, color, k);
  if (!sub || a <= 0.01) return;
  const pd = 8 * k;
  const bx = X > x ? X + 28 : X - 28 - tw - pd * 2;
  mono(c, Math.round(11 * k), 500);
  const sw = c.measureText(sub).width;
  c.save();
  c.globalAlpha = a;
  c.fillStyle = 'rgba(22,14,26,0.62)';
  c.beginPath();
  c.roundRect(bx, Y + 10 * k, sw + pd * 2, 18 * k, 3 * k);
  c.fill();
  c.fillStyle = '#F6EEF2';
  c.fillText(sub, bx + pd, Y + 23.5 * k);
  c.restore();
}

/**
 * One verdict row: "CLAIM:" then its chip, side by side (landscape: right-aligned
 * at the 72 px margin; portrait: the row centred). The claim types on as the chip lands.
 */
function callRow(cin: SectionCtx['cin'], y: number, claimText: string, kind: 'hard' | 'easy', label: string, t: number, t0: number, k: number) {
  const c = cin.hud;
  const P = cin.portrait;
  const n = label.length;
  const chipW = n * 24 * k + (n - 1) * 3 * k;
  const pad = 7 * k;
  mono(c, Math.round(12.5 * k * 1.25), 600);
  const txt = `${claimText}:`;
  const tw = c.measureText(txt).width;
  const gap = 22 * k;
  const total = tw + 16 * k + gap + pad + chipW + pad;
  const right = P ? cin.W / 2 + total / 2 : cin.W - 72;
  const chipRight = right - pad;
  verdict(cin, chipRight, y, kind, t, t0, { align: 'right', scale: k, label });
  const a = seg(t, t0 - 0.05, t0 + 0.1);
  if (a <= 0.01) return;
  const x1 = chipRight - chipW - pad - gap;
  c.save();
  c.globalAlpha = a;
  mono(c, Math.round(12.5 * k * 1.25), 600);
  c.textAlign = 'right';
  c.textBaseline = 'middle';
  c.fillStyle = 'rgba(22,14,26,0.66)';
  c.beginPath();
  c.roundRect(x1 - tw - 8 * k, y - 15 * k, tw + 16 * k, 30 * k, 4 * k);
  c.fill();
  c.fillStyle = kind === 'easy' ? '#FFFFFF' : '#DDE3EE';
  c.fillText(txt, x1, y + 1);
  c.restore();
}

export function hud23(ctx: SectionCtx, W: World, T: ChorusTimes, sp: Span23, t: number) {
  const cin = ctx.cin;
  const P = cin.portrait;
  const k = P ? 1.65 : 1.35;
  if (T.v === 1 && sp.shot === 'rail') {
    const a = seg(t, T.you5 + 0.1, T.you5 + 0.3);
    const c = cin.hud;
    c.save();
    c.globalAlpha = a;
    mono(c, Math.round(14 * k), 700);
    const x = P ? cin.W / 2 : cin.W - 72;
    c.textAlign = P ? 'center' : 'right';
    c.textBaseline = 'top';
    const tw = c.measureText(CHORUS.exhibitsChip.tag).width;
    c.fillStyle = IC.pinkDeep;
    const bx = P ? x - tw / 2 - 10 : x - tw - 20;
    c.fillRect(bx, (P ? 150 : 100) - 4, tw + 20, 26 * k * 0.9);
    c.fillStyle = '#FFFFFF';
    c.fillText(CHORUS.exhibitsChip.tag, P ? x : x - 10, P ? 150 : 100);
    mono(c, Math.round(11 * k), 500);
    c.fillStyle = 'rgba(22,14,26,0.62)';
    const sw = c.measureText(CHORUS.exhibitsChip.sub).width;
    c.fillRect(P ? x - sw / 2 - 8 : x - sw - 16, (P ? 150 : 100) + 30 * k * 0.9, sw + 16, 20 * k * 0.9);
    c.fillStyle = '#F6EEF2';
    c.fillText(CHORUS.exhibitsChip.sub, P ? x : x - 8, (P ? 150 : 100) + 32 * k * 0.9);
    c.restore();
  }
  if (T.v === 1 && sp.shot === 'next') {
    // say the mapping out loud, then clear the frame before the cut (v3 opens on the bare sticker)
    const a = seg(t, T.something, T.something + 0.25) * (1 - seg(t, T.eIce8 - 0.2, T.eIce8 + 0.1));
    if (a > 0.01) {
      const c = cin.hud;
      c.save();
      c.globalAlpha = a;
      mono(c, Math.round(15 * k), 700);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const txt = CHORUS.next.sub;
      const w = c.measureText(txt).width + 30 * k;
      const y = P ? 300 : 150;
      c.fillStyle = IC.cherenkov;
      c.beginPath();
      c.roundRect(cin.W / 2 - w / 2, y - 16 * k, w, 32 * k, 6 * k);
      c.fill();
      c.fillStyle = '#FFFFFF';
      c.fillText(txt, cin.W / 2, y + 1);
      c.restore();
    }
  }
  if (T.v === 2 && (sp.shot === 'ai' || sp.shot === 'fog' || sp.shot === 'easy')) {
    // each claim sits on the SAME ROW as its own chip (claim → chip), so neither line can read as the other's reason
    const s2 = P ? 1.25 : CALLS_L_ON ? CALLS_L.calls : 1.2;
    const y1 = P ? 210 : CALLS_L_ON ? CALLS_L.y : 150;
    const tHard = T.nobody3 + HARD_AFTER;
    callRow(cin, y1, CHORUS.hard3.claim, 'hard', CHORUS.hard3.label, t, tHard, s2);
    if (sp.shot === 'easy') callRow(cin, y1 + (P ? 92 : CALLS_L_ON ? CALLS_L.row : 84) * s2, CHORUS.easy3.claim, 'easy', CHORUS.easy3.label, t, T.train5 + EASY_AFTER, s2);
  }
  if (T.v === 2 && sp.shot === 'easy') {
    // name the two doors: ours and the AI's
    const tw = cin.project(towerPt(W, 0.1));
    // the AI's ring goes round its scoop as the lens sees it through the glass (the pane's own centre put the 16:9
    // ring beside the scoop, across its edge; EASY_RING_ON_SCOOP false = the old anchor)
    const ag = cin.project(EASY_RING_ON_SCOOP ? W.aiAt.clone().add(V3(0, END_FROST.halo.lift, 0)) : aiGlass());
    const a = seg(t, T.you5 + 0.15, T.you5 + 0.35);
    // portrait: ours labelled above-left, the AI's below-right (they never stack)
    const big = !P && CALLS_L_ON;
    const kn = big ? CALLS_L.names : k;
    if (tw.visible) safeCallout(cin, tw.x, tw.y, P ? 60 : 50, tw.x + (P ? 40 : big ? CALLS_L.nameDx : -120), tw.y + (P ? -330 : 210), CHORUS.easyNames.ours, CHORUS.easyNames.oursSub, a, IC.pinkDeep, kn, big);
    if (ag.visible) safeCallout(cin, ag.x, ag.y, P ? 60 : 50, ag.x + (P ? -40 : big ? CALLS_L.nameDx : 120), ag.y + (P ? 330 : 210), CHORUS.easyNames.ai, CHORUS.easyNames.aiSub, a, IC.cherenkov, kn, big);
  }
}

export function lyrics23(ctx: SectionCtx, T: ChorusTimes, sp: Span23, t: number): LyricLook {
  const P = ctx.cin.portrait;
  const pulse = clamp01(ctx.clock.audio.kickP(t) * 0.8);
  if (sp.shot === 'frost2' || sp.shot === 'wipe') return { mode: 'quiet', place: 0.9, theme: 'night', pulse };
  // 16:9 AI / FOG: the line sits under the plinth's brass plaque (its "????" is the shot's punchline), on the walnut
  if (T.v === 2 && (sp.shot === 'ai' || sp.shot === 'fog')) {
    if (!P && AI_LYRIC_RIGHT_L.on) return { place: AI_LYRIC_RIGHT_L.place, x: AI_LYRIC_RIGHT_L.x, scale: AI_LYRIC_RIGHT_L.scale, theme: 'blue', pulse };
    return { place: P ? 0.86 : AI_LYRIC_PLACE_L, theme: 'blue', pulse };
  }
  if (T.v === 2 && sp.shot === 'end') return { place: P ? 0.86 : 'low', theme: 'blue', pulse };
  return { place: P ? 0.86 : 'low', theme: 'night', pulse };
}

void swing;
