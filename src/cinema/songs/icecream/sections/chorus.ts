import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { callout, frameMarks, mono } from '../../../hud.ts';
import { clamp01, easeInOutCubic, easeOutBack, hit, lerp, seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { verdict } from '../../../kit/verdict.ts';
import { swing, TAG_H, HOLE_FROM_TOP } from '../../../heroes/ic-tag.ts';
import type { DoorState } from '../../../heroes/ic-aisle.ts';
import { AISLE_W } from '../../../heroes/ic-aisle.ts';
import { chorusTimes, type ChorusTimes } from './ch-time.ts';
import { frostCut, frostReveal, spans23, cam23, update23, hud23, lyrics23, panSide, TOWER_PAN, type Span23 } from './ch-v23.ts';
import { chorusWorld, aimArea, aimSpot, doorZ, TINT, BOWL_S, BOWL_GAP, CONE_COLD, heroCase, coldTower, wetTower, CH1_GRADE, CASE_PASTELS, HERO, FROZEN_DOOR, FROST_DOOR, FROST_PLACE, MISS_DOORS, TOWER_S, type World } from './ch-set.ts';
import { IC } from '../palette.ts';
import { CHORUS, SHARED } from '../copy.ts';
import { layFilmLook } from '../look.ts';

/**
 * CHORUS (ch1 31.06–47.54 · ch2 77.94–94.34 · ch3 154.89–169.79): THE FREEZER
 * AISLE, SHOT LIKE AN ICE-CREAM AD. One module, three variants by ctx.id.
 *
 * Book (Ch. 4): evolution "trained" us for energy; nobody, not even a smart
 * alien in orbit, could have predicted that supermarkets would pack freezers
 * with ice cream — frozen ice cream specifically ("a hard call, not an easy
 * one"). You don't get what you train for.
 *
 * ch1 · the pure argument (each shot cuts CUT_LEAD before its line's first word):
 *   OPEN    "Ice cream!"              the doors down both walls swing open on "Ice", cold fog rolls out
 *   BEAUTY  "cream! (Ice cream!)"     macro: a strawberry scoop lands in the cone on "cream", mint on the echo
 *   MISS    "Nobody saw it coming"    the aliens' two guesses (jet fuel, bear fat) bounce off the glass; HARD CALL
 *   STACK   "Ice cream! (Ice cream!)" two more scoops land; the camera cranes up the tower
 *   FROZEN  "And it has to be frozen" the melted bowl (same nutrition, nobody wants it) beside the frozen scoop;
 *                                     frost crystallises over the glass on "frozen"
 *   TAG     "You don't get what you train for (no, no, no) / You"
 *                                     a still close-up: the shelf tag swings into the frame and settles:
 *                                     TRAINED FOR: ENERGY / SO YOU GET: ENERGY?; NO! ×3 on "no, no, no"
 *   CHERRY  "get ice cream"           cut on "get" to the tower with its tag: the tag flips, GOT: ICE CREAM
 *                                     (FROZEN!); the cherry lands on "cream"
 *   FROST   "You don't get what you train for"  the words write themselves in frost on the freezer glass
 *   AISLE   "You get something weird and sweet (ice cream!)"  cut down the endless aisle, a slow pull back;
 *                                     every door lights in a wave and flings open on "(ice cream!)"
 *
 * The polish pass (mv-05, 2026-10-23): every camera holds still or makes one slow eased move inside its
 * shot; no handheld shakes on hits; the tag no longer drags the camera with it; the swings that joined
 * shots (the tag's pull back, the frost door round to the aisle) are cuts on the words.
 * ch2 · evolution's exhibits behind the doors (ch-exhibits.ts) → the NEXT AISLE: AI door.
 * ch3 · the lights slam back on; the AI's scoop glows blue behind fogging glass; HARD CALL / EASY CALL.
 *
 * Words: copy.ts CHORUS. Times: ch-time.ts (by line text, then word text).
 * Set: ch-set.ts (one shared world). Edit map: ../EDIT.md "Choruses (builder A)".
 */

// ---------------------------------------------------------------- tuning
/** every shot cuts this long before its line's first word */
/** MISS: where each guess meets the glass, [z off its door, y]: one high, one low and a door apart, so that from the lens the
 *  two bubbles stay apart in both aspects (they used to overlap on screen and read as one bubble passing through the other) */
const MISS_AT = { jet: [0.15, 1.42], fat: [-0.72, 0.92] };
const CUT_LEAD = 0.06;
/** the corner slate's backing card (all three choruses): its fill, padding and corner radius (design px) */
const SLATE_BACK = { color: 'rgba(8,6,12,0.42)', pad: 8, radius: 4 };
/** OPEN: the doors open in a cascade from "Ice", this long apart, nearest first */
const OPEN_STAGGER = 0.04;
/** the doors start swinging this long before "Ice" (anticipation) and take OPEN_DUR to open */
const OPEN_EARLY = 0.05;
const OPEN_DUR = 0.26;
/** a scoop lands this long after its word begins (it falls FALL s before that) */
const LAND_AFTER = 0.04;
const FALL = 0.36;
/** drips start running this long after a scoop lands and take DRIP_DUR to run their length */
const DRIP_AFTER = 0.25;
const DRIP_DUR = 3.2;
/** rime and glints on the tower's ridges (fresh from the freezer) */
const TOWER_FROST = 0.12;
/** MISS: guess #1 hits the glass on "saw", guess #2 on "coming", this long after the word */
const HIT_AFTER = 0.02;
/** MISS: the HARD CALL chip lands this long after "coming" */
const HARD_AFTER = 0.18;
/** FROZEN: frost grows over the glass from "frozen" for this long, to this amount */
const FROST_GROW = 0.55;
const FROST_TO = 0.3;
/** FROZEN (16:9): R2 behind the bowls, stocked: its cabinet's tint, light and light colour (a cold freezer full of tubs), and
 *  the condensation on its glass (veils the tubs), the lens's aperture (wide: the tubs fall soft behind the bowls) */
const FROZEN_SHELVES = { tint: '#9AA8CC', glow: 0.5, glowColor: '#DCEBFF', fog: 0.36, aperture: 0.006 };
/** FROZEN (9:16): the same stocked case, but only above this height (m): the portrait camera looks down past the
 *  counter's front, where the lower shelves' tubs and LED lips crowded the lyric; below it the case stays bare. Dimmer
 *  and softer than 16:9's (the tubs fill the upper half here: at 16:9's light they made a pale field behind the white
 *  bowls and washed out the slate) */
const FROZEN_SHELVES_P = { above: 0.97, tint: TINT.frozen, glow: 0.4, fog: 0.2, aperture: 0.0075 };
/** FROZEN: the bowls' half-gap in portrait (landscape: ch-set.ts BOWL_GAP) */
const BOWL_GAP_P = 0.078;
/** TAG: it swings in on "You" (release) from TAG_SWING rad off its rest (the still close-up sees it swing in
 *  and settle), flips on "get" over FLIP_DUR */
const TAG_SWING = { amp: 0.45, freq: 0.9, damp: 0.34 };
const FLIP_DUR = 0.34;
/** TAG (38.26–40.92; sweep 10 round 9, the critic's blocker B1): the read-along stood on the tubs' MINT CHIP labels
 *  (the same condensed capitals at the same size: 9:16 read "CHIP YOU GET ICE CREAM MINT"). The shelf under the tag now
 *  stands bare below this height (m under the tag's centre; per aspect), as FROZEN's 9:16 case does, so the rows sit
 *  at their usual place on the empty case; the vanilla shelf above the tag stays stocked. `&tagrows=0` shows the
 *  before; look-dev: `&tagrows=l:0.1,p:0.1`. */
const TAG_BARE = (() => {
  const d = { on: true, l: 0.1, p: 0.1 };
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('tagrows') : null;
  if (q === '0') return { ...d, on: false };
  if (q) for (const kv of q.split(',')) { const [k, v] = kv.split(':'); if (k === 'l' || k === 'p') d[k] = Number(v); }
  return d;
})();
/** CHERRY (the next shot, the same case seen wider): its shelves below the tag stand bare too, so the tubs that the
 *  tag shot cleared do not come back across the cut (sweep 10 round 9; the lyric there leaves the CHOCOLATE labels too).
 *  `&tagcherry=0` shows the before (stocked). */
const TAG_BARE_CHERRY = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tagcherry') === '0');
/** FROZEN: the FROZEN chip comes in with MELTED, on "And" (sweep 10 round 9: it came in on "frozen" and was still fading
 *  in 0.6 s before the cut; the frost still grows on "frozen"). `&frozenchip=0` shows the before. */
const FROZEN_CHIP_WITH_MELTED = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('frozenchip') === '0');
/** TAG: the still close-up creeps in this fraction of its distance over the shot (one slow eased move) */
const TAG_CREEP = 0.08;
/** AISLE: the pull back down the aisle over the whole shot (m back, m up) */
const AISLE_PULL = { back: 1.2, up: 0.15 };
/** TAG: the stamps land this long after each "no" */
const STAMP_AFTER = 0.02;
/** AISLE: doors flash open on "(ice" in a cascade this long apart */
const AISLE_STAGGER = 0.035;
/** the base grade (the bright candy-chrome ad) */
const GRADE = CH1_GRADE;
// (R3, the freezer behind the tower: its paint and light are HERO_LOOK in the wide shots and CONE_COLD in the tower
// close-ups, both in ch-set.ts: `heroCase`)
/** how much cold fog rolls out of R3 behind the tower in the macro shots (the before of CONE_COLD.fog: `&coldcone=0`) */
const HERO_FOG_CLOSE = 0.45;
/** the cold backlight inside R3 (the tower's rim) */
const BACKLIGHT = 14;
/** the aisle's own light in the macro shots (the set dims; the product's lights don't) */
const MACRO_SET_LIGHT = 0.55;
/** product shots: lens and glow kept clean */
const PRODUCT_GRADE = { aberration: 0.2, halation: 0.08, bloom: 0.18, saturation: 1.12, contrast: 1.12 };
/** macro key: the soft box (area light) share and the tight spot share */
const MACRO_KEY = { area: 0.35, spot: 2.2 };
/** the wide shots' pastel cases, door by door */
const PASTELS = CASE_PASTELS;
/** light levels: the soft box key, the gel rims, the fill */
const LIGHT = { key: 14, rim: 3.5, fill: 0.05 };

type Shot = 'open' | 'beauty' | 'miss' | 'stack' | 'frozen' | 'tag' | 'cherry' | 'frost' | 'aisle';
interface Span {
  shot: Shot;
  t0: number;
  t1: number;
}
interface State {
  T: ChorusTimes;
  spans: Span[];
  /** ch2 / ch3 shots (ch-v23.ts) */
  spans23: Span23[];
  /** scoop landing times (strawberry, mint, vanilla, chocolate) and the cherry */
  lands: number[];
  cherryAt: number;
}
let world: World | null = null;
const states = new Map<string, State>();

function buildState(ctx: SectionCtx): State {
  const T = chorusTimes(ctx);
  const S: { t0: number; shot: Shot }[] = [
    { t0: T.start, shot: 'open' },
    { t0: T.cream1 - CUT_LEAD - 0.04, shot: 'beauty' },
    { t0: T.nobody - CUT_LEAD, shot: 'miss' },
    { t0: T.L[2] - CUT_LEAD, shot: 'stack' },
    { t0: T.and4 - CUT_LEAD, shot: 'frozen' },
    { t0: T.you5 - CUT_LEAD, shot: 'tag' },
    { t0: T.get6 - CUT_LEAD, shot: 'cherry' },
    { t0: T.you7 - CUT_LEAD, shot: 'frost' },
    { t0: frostCut(T), shot: 'aisle' },
  ];
  const spans = S.map((s, i) => ({ shot: s.shot, t0: s.t0, t1: S[i + 1]?.t0 ?? T.end }));
  const lands = [T.cream1 + LAND_AFTER, T.eIce1 + LAND_AFTER, T.ice3 + LAND_AFTER, T.eIce3 + LAND_AFTER];
  return { T, spans, spans23: spans23(T), lands, cherryAt: T.cream6 + LAND_AFTER };
}
function span23At(S: State, t: number): Span23 {
  let s = S.spans23[0];
  for (const x of S.spans23) if (t >= x.t0) s = x;
  return s;
}
function spanAt(S: State, t: number): Span {
  let s = S.spans[0];
  for (const x of S.spans) if (t >= x.t0) s = x;
  return s;
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
  roll?: number;
}
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix3 = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);
/** the tower's centre line, at a height above its seat (m) */
const towerPt = (W: World, dy: number) => W.towerAt.clone().add(V3(0, dy, 0));
/** the two bowls on the counter (0 melted, 1 frozen); closer together in portrait */
const bowlPos = (W: World, P: boolean, k: 0 | 1) => mix3(W.bowlAt, W.frozenAt, 0.5).add(V3(0, 0, (k === 0 ? -1 : 1) * (P ? BOWL_GAP_P : BOWL_GAP)));
const tagCentre = (W: World) => V3(W.tagPivot.x, W.tagPivot.y - 0.2 * (3.9 + TAG_H / 2 - HOLE_FROM_TOP), W.tagPivot.z);

function camFor(ctx: SectionCtx, S: State, sp: Span, t: number): Cam {
  const P = ctx.cin.portrait;
  const W = world!;
  const T = S.T;
  const u = clamp01((t - sp.t0) / Math.max(0.1, sp.t1 - sp.t0));
  const e = easeInOutCubic(u);
  /** one slow move across the whole shot: at rest at both cuts */
  const m = minJerk(u);
  switch (sp.shot) {
    case 'open': {
      // down the aisle from its mouth, a slow push
      const pos = mix3(P ? V3(0.05, 1.32, 1.6) : V3(0.1, 1.28, 1.25), P ? V3(0.05, 1.3, 0.9) : V3(0.1, 1.26, 0.6), e);
      const c: Cam = { pos, tgt: V3(0.25, 1.12, -9), fov: P ? 62 : 44, ap: 0.012 };
      c.focus = 4.5;
      return c;
    }
    case 'beauty': {
      // macro, low, a slow push and a drift round the cone (slow motion feel)
      const tgt = towerPt(W, P ? 0.05 : 0.04);
      const d = lerp(P ? 0.62 : 0.5, P ? 0.52 : 0.4, e);
      // from the camera end of the aisle, nearly along it: behind the tower the freezers recede into bokeh
      const ang = lerp(0.62, 0.42, e);
      const pos = tgt.clone().add(V3(-Math.cos(ang) * d, -0.035 + 0.02 * e, Math.sin(ang) * d));
      const c: Cam = { pos, tgt, fov: P ? 46 : 30, ap: 0.009 };
      c.focus = pos.distanceTo(towerPt(W, 0.02));
      return c;
    }
    case 'miss': {
      // three-quarters onto the closed doors; the guesses float in and bounce off the glass
      const z0 = doorZ(MISS_DOORS[0]);
      const pos = mix3(P ? V3(-0.25, 1.32, z0 + 2.3) : V3(-0.15, 1.28, z0 + 1.75), P ? V3(-0.2, 1.3, z0 + 2.05) : V3(-0.05, 1.26, z0 + 1.5), e);
      const tgt = V3(AISLE_W / 2 - 0.25, 1.18, z0 - 0.35);
      const c: Cam = { pos, tgt, fov: P ? 58 : 40, ap: 0.008 };
      c.focus = pos.distanceTo(V3(AISLE_W / 2 - 0.3, 1.2, z0 - 0.3));
      return c;
    }
    case 'stack': {
      // crane up the growing tower: one move, at rest at both cuts
      const k = m;
      const tgt = towerPt(W, lerp(0.05, 0.12, k));
      const d = P ? 0.66 : 0.52;
      const ang = lerp(0.3, 0.12, k);
      const pos = tgt.clone().add(V3(-Math.cos(ang) * d, lerp(-0.07, 0.04, k), Math.sin(ang) * d));
      if (!P) panSide(pos, tgt, TOWER_PAN.stack);
      const c: Cam = { pos, tgt, fov: P ? 50 : 32, ap: 0.008 };
      c.focus = pos.distanceTo(towerPt(W, 0.12));
      return c;
    }
    case 'frozen': {
      // the counter, square on: the melted bowl left, the frozen one right, the freezer behind; a slow push
      const zf = doorZ(FROZEN_DOOR);
      const mid = mix3(bowlPos(W, P, 0), bowlPos(W, P, 1), 0.5).add(V3(0, 0.03, 0));
      // close enough that the melted pool's skin and the frozen scoop's rime read on a phone
      const pos = mix3(P ? V3(mid.x - 0.7, mid.y + 0.3, zf) : V3(mid.x - 0.5, mid.y + 0.16, zf), P ? V3(mid.x - 0.64, mid.y + 0.27, zf) : V3(mid.x - 0.45, mid.y + 0.145, zf), e);
      const c: Cam = { pos, tgt: mid.clone().add(V3(0, P ? 0.075 : 0.015, 0)), fov: P ? 50 : 30, ap: P ? FROZEN_SHELVES_P.aperture : FROZEN_SHELVES.aperture };
      c.focus = pos.distanceTo(mid);
      return c;
    }
    case 'tag': {
      // a still close-up on where the tag comes to rest: it swings into the frame and settles there (the
      // camera never follows it); one slow creep in across the shot
      const tc = tagCentre(W);
      const off = P ? V3(-0.5, 0.0, 0.02) : V3(-0.42, 0.0, 0.03);
      const pos = tc.clone().add(off.multiplyScalar(1 - TAG_CREEP * m));
      const tgt = tc.clone().add(V3(0.05, 0, 0));
      const c: Cam = { pos, tgt, fov: P ? 52 : 34, ap: 0.003 };
      c.focus = pos.distanceTo(tc);
      return c;
    }
    case 'cherry': {
      // the tower and its tag: the tag flips on "get", the cherry lands on "cream"; a slow drift
      const tc = tagCentre(W);
      const far = P ? V3(W.towerAt.x - 0.95, 1.24, W.towerAt.z + 0.12) : V3(W.towerAt.x - 0.74, 1.26, W.towerAt.z + 0.32);
      const pos = far.clone().add(V3(0.05 * m, 0, -0.02 * m));
      const tgt = towerPt(W, P ? 0.14 : 0.11).add(V3(0, 0, P ? 0.13 : 0.1));
      if (!P) panSide(pos, tgt, TOWER_PAN.cherry);
      const c: Cam = { pos, tgt, fov: P ? 52 : 34, ap: 0.004 };
      c.focus = pos.distanceTo(mix3(tc, towerPt(W, 0.14), 0.7));
      return c;
    }
    case 'frost': {
      // square onto the R5 glass as the words freeze onto it
      const zf = doorZ(FROST_DOOR);
      const pos = mix3(P ? V3(0.0, 1.14, zf + 0.04) : V3(0.15, 1.12, zf + 0.12), P ? V3(0.12, 1.14, zf + 0.03) : V3(0.27, 1.12, zf + 0.1), e);
      const tgt = V3(AISLE_W / 2 + 0.02, 1.12, zf);
      // the block was moved clear of the shelf lights (FROST_PLACE): the camera goes with it
      const up = W.frost.shift * (P ? FROST_PLACE.follow.P : FROST_PLACE.follow.L) - (P ? FROST_PLACE.drop.P : FROST_PLACE.drop.L);
      pos.y += up;
      tgt.y += up;
      const c: Cam = { pos, tgt, fov: P ? 62 : 36, ap: 0.006 };
      c.focus = pos.distanceTo(tgt);
      return c;
    }
    case 'aisle':
    default: {
      // cut down the endless aisle on "You"; one slow pull back over the line
      const pos = (P ? V3(0.0, 1.5, 0.4) : V3(0.0, 1.45, 0.2)).add(V3(0, AISLE_PULL.up * m, AISLE_PULL.back * m));
      const tgt = V3(0, 1.15, -18);
      const c: Cam = { pos, tgt, fov: P ? 64 : 46, ap: 0.01 };
      c.focus = 7;
      return c;
    }
  }
}

// ---------------------------------------------------------------- doors per shot
function doorsFor(S: State, sp: Span, t: number, P = false): DoorState[] {
  const T = S.T;
  const D: DoorState[] = [];
  // the doors that swing open on "Ice", nearest first, both walls
  const cascade = (t0: number, n: number, stagger: number, skip: Set<string>, extra: Partial<DoorState> = {}) => {
    for (let k = 0; k < n; k++) {
      for (const side of ['R', 'L'] as const) {
        const i = 1 + k;
        if (skip.has(side + i)) continue;
        const to = t0 + (k * 2 + (side === 'L' ? 1 : 0)) * stagger;
        const o = t < to ? 0 : clamp01(easeOutBack(seg(t, to, to + OPEN_DUR), 1.2));
        if (o <= 0) continue;
        D.push({ side, i, open: Math.min(o, 1.04) * 0.9, openT: to, ...extra });
      }
    }
  };
  // the hero door stands open from "Ice" on; its cabinet is bare (the plinth and tower live there)
  const heroOpen = t < T.ice1 - OPEN_EARLY ? 0 : clamp01(easeOutBack(seg(t, T.ice1 - OPEN_EARLY, T.ice1 - OPEN_EARLY + OPEN_DUR), 1.2));
  // a stocked freezer standing open behind the tower: its shelves, LEDs and cold fog are the tower's backdrop
  // (the tower close-ups: the freezer behind the tower is CONE_COLD's dark teal case, with less fog over its shelves)
  const towerClose = sp.shot === 'beauty' || sp.shot === 'stack' || sp.shot === 'tag' || sp.shot === 'cherry';
  const fogK = sp.shot === 'open' || sp.shot === 'aisle' ? 1 : towerClose && CONE_COLD.on ? CONE_COLD.fog : sp.shot === 'beauty' || sp.shot === 'stack' ? HERO_FOG_CLOSE : 0.5;
  // (TAG: the shelf under the tag stands bare, so the read-along sits on the empty case, not on the tubs' labels: TAG_BARE)
  const bare = (sp.shot === 'tag' || (sp.shot === 'cherry' && TAG_BARE_CHERRY)) && TAG_BARE.on && world ? { shelvesAbove: tagCentre(world).y - (P ? TAG_BARE.p : TAG_BARE.l) } : {};
  D.push({ side: 'R', i: HERO, open: Math.min(1.02, heroOpen), openT: T.ice1, ...heroCase(towerClose), fogOut: heroOpen * fogK, ...bare });
  // the frozen-scoop cabinet: bare, frost grows on "frozen"
  const frost = sp.shot === 'frozen' || sp.shot === 'tag' || sp.shot === 'cherry' || sp.shot === 'frost' || sp.shot === 'aisle' ? FROST_TO * smooth(seg(t, T.frozen - 0.05, T.frozen - 0.05 + FROST_GROW)) : 0;
  // (FROZEN: a stocked freezer behind the bowls, its tubs soft behind misted glass: FROZEN_SHELVES; 9:16 looks down
  // past the counter's front, where the lower shelves would crowd the lyric, so it's stocked above the counter only)
  if (sp.shot === 'frozen') D.push({ side: 'R', i: FROZEN_DOOR, tint: P ? FROZEN_SHELVES_P.tint : FROZEN_SHELVES.tint, glow: P ? FROZEN_SHELVES_P.glow : FROZEN_SHELVES.glow, glowColor: FROZEN_SHELVES.glowColor, frost: 0.04 + frost, fog: P ? FROZEN_SHELVES_P.fog : FROZEN_SHELVES.fog, shelvesAbove: P ? FROZEN_SHELVES_P.above : undefined });
  else D.push({ side: 'R', i: FROZEN_DOOR, shelves: false, tint: TINT.frozen, glow: 0.3, frost: 0.04 + frost, fog: 0.02 });
  if (sp.shot === 'open') cascade(T.ice1 - OPEN_EARLY + OPEN_STAGGER, 5, OPEN_STAGGER, new Set(['R' + HERO, 'R' + FROZEN_DOOR]));
  // the wide shots: every door's case a different pastel (the candy aisle)
  if (sp.shot === 'open' || sp.shot === 'aisle' || sp.shot === 'miss') {
    const have = new Set(D.map((d) => d.side + d.i));
    for (let i = 0; i < 26; i++)
      for (const side of ['R', 'L'] as const) {
        const tint = PASTELS[(i + (side === 'L' ? 2 : 0)) % PASTELS.length];
        const ex = D.find((d) => d.side === side && d.i === i);
        if (ex) ex.tint ??= tint;
        else if (!have.has(side + i)) D.push({ side, i, tint });
      }
  }
  if (sp.shot === 'miss') {
    // the glass shivers when a guess hits it
    for (const [k, i] of MISS_DOORS.entries()) {
      const th = k === 0 ? T.saw + HIT_AFTER : T.coming + HIT_AFTER;
      D.push({ side: 'R', i, open: 0.012 * hit(t, th, 0.08) * Math.sin((t - th) * 60), fog: 0.05 + 0.25 * hit(t, th, 0.5) });
    }
  }
  if (sp.shot === 'frost' || sp.shot === 'aisle') {
    // the frost writing: each word freezes on as it's sung
    const W = world!;
    const rev = frostReveal(W.frost.words, T, t);
    D.push({ side: 'R', i: FROST_DOOR, fog: 0.22, frost: 0.18, glow: 0.55, write: { map: W.frost.map, reveal: rev } });
  }
  if (sp.shot === 'aisle') {
    // every door lights in a wave down the aisle, then flings open on "(ice cream!)"
    const skip = new Set(['R' + HERO, 'R' + FROZEN_DOOR, 'R' + FROST_DOOR]);
    for (let k = 0; k < 24; k++)
      for (const side of ['R', 'L'] as const) {
        const i = 1 + k;
        if (skip.has(side + i)) continue;
        const wave = smooth(seg(t, T.something + k * 0.07, T.something + k * 0.07 + 0.25));
        const to = T.eIce8 + (k * 2 + (side === 'L' ? 1 : 0)) * AISLE_STAGGER;
        const o = t < to ? 0 : clamp01(easeOutBack(seg(t, to, to + 0.4), 1.25));
        D.push({ side, i, glow: 1 + 0.6 * wave + 0.8 * hit(t, to, 0.3), open: Math.min(o, 1.04) * 0.85, openT: to, fogOut: k < 5 ? o : 0 });
      }
  }
  return D;
}

// ---------------------------------------------------------------- HUD
/**
 * A callout whose label always stays 64+ px inside the frame (both aspects):
 * the label's row is clamped, and it flips to the other side of its leader
 * when it would run off the edge.
 */
function safeCallout(cin: SectionCtx['cin'], x: number, y: number, r: number, lx: number, ly: number, label: string, sub: string, a: number, color: string, k: number) {
  const c = cin.hud;
  mono(c, Math.round(13 * k), 500);
  const w1 = c.measureText(label).width + 16 * k;
  mono(c, Math.round(11 * k), 400);
  const w = Math.max(w1, c.measureText(sub).width) + 28;
  const M = 72;
  // the label box sits 28 px beyond the leader's end, on the side away from the target
  let X = lx;
  if (X >= x && X + 28 + w > cin.W - M) X = x - (lx - x);
  if (X < x && X - 28 - w < M) X = x + (x - lx);
  if (X >= x) X = Math.min(X, cin.W - M - 28 - w);
  else X = Math.max(X, M + 28 + w);
  const Y = Math.max(M + 24, Math.min(cin.H - M - 36 * k, ly));
  callout(c, x, y, r, X, Y, label, '', a, color, k);
  if (!sub || a <= 0.01) return;
  // the sub-line on its own soft plate, under the label box (same geometry as hud.ts callout)
  mono(c, Math.round(13 * k), 500);
  const tw = c.measureText(label).width;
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

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin);
    world = await chorusWorld(ctx.cin);
    states.set(ctx.id, buildState(ctx));
  },
  samples: (ctx, t) => {
    const S = states.get(ctx.id);
    if (!S) return 8;
    if (S.T.v > 0) {
      const s2 = span23At(S, t).shot;
      return s2 === 'open' || s2 === 'slam' || s2 === 'rowfrost' || s2 === 'easy' ? 10 : 12;
    }
    const sp = spanAt(S, t);
    return sp.shot === 'beauty' || sp.shot === 'stack' || sp.shot === 'tag' || sp.shot === 'cherry' ? 12 : 10;
  },
  shutter: (ctx, t) => {
    const S = states.get(ctx.id);
    if (!S) return 0.5;
    if (S.T.v > 0) {
      const s2 = span23At(S, t);
      if (s2.shot === 'rail') return 0.25;
      return 0.4;
    }
    const sp = spanAt(S, t);
    if (sp.shot === 'tag') return 0.25;
    return 0.45;
  },
  update(ctx, sub: SubFrame) {
    const W = world;
    const S = states.get(ctx.id);
    if (!W || !S) return;
    const t = sub.t;
    const T = S.T;
    if (W.root.parent !== ctx.group) ctx.group.add(W.root);
    // (v1's dive hides the shared world while its camera is outside the store, 28.2-29.2: a page that came here
    // straight from one of those frames drew every chorus black under its HUD. A frame owes nothing to the one before)
    W.root.visible = true;
    ctx.cin.scene.background = new THREE.Color(0x0b0a0e);
    if (T.v > 0) {
      // ch2 / ch3 (ch-v23.ts); the shot is chosen by the FRAME's time
      const s2 = span23At(S, sub.frameT);
      update23(ctx, W, T, s2, t);
      const c2 = cam23(ctx, W, T, s2, t);
      ctx.cin.shot(c2.pos, c2.tgt, { fov: c2.fov, focus: c2.focus, aperture: c2.ap, roll: c2.roll ?? 0 });
      return;
    }
    W.ex.pose(t, { visible: false });
    W.ex.next.mesh.visible = false;
    // the shot is chosen by the FRAME's time: a cut inside a frame's shutter must not blend two shots
    const sp = spanAt(S, sub.frameT);

    // ---- the aisle
    const close = sp.shot === 'beauty' || sp.shot === 'stack' || sp.shot === 'tag' || sp.shot === 'cherry' || sp.shot === 'frost';
    const macro = sp.shot === 'beauty' || sp.shot === 'stack' || sp.shot === 'tag' || sp.shot === 'cherry' || sp.shot === 'frozen';
    const towerClose = sp.shot === 'beauty' || sp.shot === 'stack' || sp.shot === 'tag' || sp.shot === 'cherry';
    W.aisle.update({ t, mode: 0, light: towerClose && CONE_COLD.on ? CONE_COLD.setLight : macro ? MACRO_SET_LIGHT : 1, reflect: !close, doors: doorsFor(S, sp, t, ctx.cin.portrait) });

    // ---- the tower
    const rim = V3(1, 0.35, 0.15);
    W.tower.pose(t, { lands: S.lands, cherryAt: S.cherryAt, drop: 5.5, fall: FALL, dripAfter: DRIP_AFTER, dripDur: DRIP_DUR, rimDir: rim, frost: TOWER_FROST, ...wetTower(towerClose) });
    // ---- the counter: melted (left) and frozen (right)
    const bowlOn = T.v === 0 && sp.shot === 'frozen';
    W.bowl.set({ pos: bowlPos(W, ctx.cin.portrait, 0), scale: BOWL_S, level: 0.75, lump: 0.3, rotY: 0.5, t, visible: bowlOn });
    W.frozenBowl.set({ pos: bowlPos(W, ctx.cin.portrait, 1), scale: BOWL_S, frozen: 1, lump: 1, rotY: 2.0, t, frost: 0.2 + 0.5 * smooth(seg(t, T.frozen - 0.05, T.frozen + FROST_GROW)), visible: bowlOn });
    W.table.visible = bowlOn;

    // ---- the tag beside the tower (front until it flips on "get")
    const flip = smooth(seg(t, T.get6, T.get6 + FLIP_DUR));
    const tagOn = T.v === 0 ? t >= T.you5 - 0.4 : true;
    W.tag.pose({
      pos: W.tagPivot,
      scale: 0.2,
      yaw: -Math.PI / 2,
      swing: T.v === 0 ? swing(t, T.you5, TAG_SWING) : 0.02 * Math.sin(t * 1.3),
      flip: T.v === 0 ? flip : 1,
      glow: 0.2 * hit(t, T.get6 + FLIP_DUR, 0.3),
      visible: tagOn,
    });
    W.noStamps.forEach((s, k) => s.pose(t, T.v === 0 ? T.no[k] + STAMP_AFTER : -1, { alpha: T.v === 0 ? 1 - flip : 0 }));

    // ---- the aliens' guesses (MISS): float in, hit the glass, bounce back out
    const missOn = T.v === 0 && sp.shot === 'miss';
    W.jet.group.visible = missOn;
    W.fat.group.visible = missOn;
    if (missOn) {
      const R = 0.26;
      const glassX = AISLE_W / 2 - R - 0.03;
      const flight = (b: typeof W.jet, z: number, y: number, tHit: number, seed: number) => {
        const a = tHit - 0.75;
        const kIn = smooth(seg(t, a, tHit));
        const out = t > tHit ? 1 - Math.exp(-(t - tHit) / 0.35) : 0;
        const x = lerp(-0.4, glassX, kIn) - 0.55 * out;
        const sq = t > tHit ? 1 - 0.18 * Math.exp(-(t - tHit) / 0.06) * Math.cos((t - tHit) * 50) : 1;
        b.group.position.set(x, y + 0.03 * Math.sin(t * 2.1 + seed) + 0.06 * out, z + 0.1 * out);
        b.group.scale.set(R * sq, R / Math.sqrt(sq), R / Math.sqrt(sq));
        b.group.rotation.set(0.1 * Math.sin(t + seed), -0.9 + 0.3 * out, 0);
        b.update(t, b.kind === 'jetfuel' ? { grow: 1, pour: 1, wobble: 0.3 + hit(t, tHit, 0.2) } : { grow: 1, honey: 1, salt: 1, wobble: 0.3 + hit(t, tHit, 0.2) });
      };
      flight(W.jet, doorZ(MISS_DOORS[0]) + MISS_AT.jet[0], MISS_AT.jet[1], T.saw + HIT_AFTER, 1);
      flight(W.fat, doorZ(MISS_DOORS[1]) + MISS_AT.fat[0], MISS_AT.fat[1], T.coming + HIT_AFTER, 2);
      // the trailing bubbles stream back the way each guess came, from the thinker: the upper one's up and away from the lower
      // one (down-left, they ran across the lower bubble)
      for (const b of [W.jet, W.fat]) {
        const at = b.group.position.clone();
        b.setTrail(at.clone().add(b === W.jet ? V3(-0.5, 0.26, 0.25) : V3(-0.5, -0.32, 0.25)), at);
      }
      W.jetRim.mat.uniforms.uT.value = t;
      W.fatRim.mat.uniforms.uT.value = t + 1.7;
    }
    W.jet.trail.visible = missOn;
    W.fat.trail.visible = missOn;

    // ---- ch3's AI scoop (hidden in ch1, ch2)
    const ai = T.v === 2;
    W.aiCone.group.visible = ai;
    W.aiScoop.group.visible = ai;
    W.aiPlinth.group.visible = ai;
    W.aiCase.group.visible = ai;
    W.aiTag.group.visible = ai;
    if (ai) {
      W.aiScoop.set({ pos: W.aiAt.clone().add(V3(0, -0.05 * TOWER_S, 0)), scale: TOWER_S, rotY: 0.8, glow: 1, drip: 0.6, rimDir: rim, time: t });
      W.aiTag.pose({ pos: W.aiTagPivot, scale: 0.2, yaw: -Math.PI / 2, swing: 0.02 * Math.sin(t * 1.1) });
    }

    // ---- light rig: a soft box key from the upper left, pink and mint gel rims from inside the cabinet
    W.key.intensity = 0;
    W.rimA.intensity = 0;
    W.rimB.intensity = 0;
    W.fill.intensity = 0;
    const hero = (tgt: THREE.Vector3, k = 1, rk = 1) => {
      aimArea(W.key, tgt.clone().add(V3(-0.55, 0.42, -0.4)), tgt);
      W.key.intensity = LIGHT.key * k;
      // (the gels' colours are set here every frame: ch2 and ch3 change them on the same rig)
      W.rimA.color.set(IC.pink);
      W.rimB.color.set(IC.mint);
      aimSpot(W.rimA, tgt.clone().add(V3(0.4, 0.3, 0.32)), tgt, LIGHT.rim * rk, 0.45);
      aimSpot(W.rimB, tgt.clone().add(V3(0.4, 0.25, -0.34)), tgt, LIGHT.rim * rk, 0.45);
      W.fill.color.set('#FFE9F2');
      W.fill.position.copy(tgt.clone().add(V3(-0.6, -0.15, 0.25)));
      W.fill.intensity = LIGHT.fill;
    };
    W.back.intensity = 0;
    W.keySpot.intensity = 0;
    const macroKey = (tgt: THREE.Vector3) => {
      W.key.intensity *= MACRO_KEY.area;
      W.keySpot.color.set('#FFF6EE');
      aimSpot(W.keySpot, W.key.position, tgt, MACRO_KEY.spot, 0.16);
    };
    switch (sp.shot) {
      case 'beauty':
      case 'stack':
        hero(towerPt(W, 0.1), sp.shot === 'stack' ? 0.6 : 0.85);
        macroKey(towerPt(W, 0.1));
        W.back.color.set(IC.freezer);
        W.back.intensity = BACKLIGHT;
        coldTower(W);
        break;
      case 'tag':
      case 'cherry':
        hero(mix3(tagCentre(W), towerPt(W, 0.12), 0.5));
        macroKey(mix3(tagCentre(W), towerPt(W, 0.12), 0.5));
        W.back.color.set(IC.freezer);
        W.back.intensity = BACKLIGHT * 0.7;
        coldTower(W, 0.7);
        break;
      case 'frozen':
        // white ceramic: half the key
        hero(mix3(W.bowlAt, W.frozenAt, 0.5).add(V3(0, 0.03, 0)), 0.4, 0.06);
        break;
      case 'miss':
        hero(V3(AISLE_W / 2 - 0.3, 1.2, doorZ(MISS_DOORS[0]) - 0.4));
        break;
      default:
        break;
    }

    // ---- camera
    const cam = camFor(ctx, S, sp, t);
    ctx.cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap, roll: cam.roll ?? 0 });

    // ---- grade
    const G = ctx.cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = GRADE.bloom;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.grain = GRADE.grain;
    G.saturation = GRADE.saturation;
    G.contrast = GRADE.contrast;
    G.aberration = 0.35;
    if (sp.shot === 'aisle') {
      G.flash = 0.25 * hit(t, T.eIce8, 0.22);
      G.flashColor = [1, 0.96, 0.98];
    }
    if (sp.shot === 'open') G.flash = 0.12 * hit(t, T.ice1, 0.2);
    if (sp.shot === 'beauty' || sp.shot === 'stack' || sp.shot === 'frozen' || sp.shot === 'tag' || sp.shot === 'cherry') {
      G.aberration = PRODUCT_GRADE.aberration;
      G.halation = PRODUCT_GRADE.halation;
      G.bloom = PRODUCT_GRADE.bloom;
      G.saturation = PRODUCT_GRADE.saturation;
      G.contrast = PRODUCT_GRADE.contrast;
    }
    if (towerClose && CONE_COLD.on) {
      G.bloom = CONE_COLD.bloom;
      G.exposure = GRADE.exposure * CONE_COLD.exposure;
    }
  },
  hud(ctx, t) {
    const S = states.get(ctx.id);
    if (!S || !world) return;
    const W = world;
    const T = S.T;
    const sp = spanAt(S, t);
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    frameMarks(c, cin.W, cin.H, 0.4);
    mono(c, 11, 500);
    c.save();
    // SLATE_BACK: a thin dark card under the corner slate (on the freezer's white haze it was a faint smudge)
    {
      const wd = Math.max(c.measureText(SHARED.slate).width, c.measureText(CHORUS.chapter[T.v]).width);
      const p = SLATE_BACK.pad;
      c.fillStyle = SLATE_BACK.color;
      c.beginPath();
      c.roundRect(64 - p, 66 - 11 - p * 0.6, wd + 2 * p, 18 + 11 + p * 1.2, SLATE_BACK.radius);
      c.fill();
    }
    c.shadowColor = 'rgba(10,6,12,0.6)';
    c.shadowBlur = 6;
    c.fillStyle = 'rgba(246,238,242,0.62)';
    c.fillText(SHARED.slate, 64, 66);
    c.fillText(CHORUS.chapter[T.v], 64, 84);
    c.restore();
    const k = P ? 1.65 : 1.35;
    if (T.v > 0) {
      hud23(ctx, W, T, span23At(S, t), t);
      return;
    }
    if (sp.shot === 'miss' && T.v === 0) {
      const a1 = seg(t, T.nobody + 0.1, T.nobody + 0.3);
      const j = cin.project(W.jet.group.position);
      const f = cin.project(W.fat.group.position);
      if (j.visible) safeCallout(cin, j.x, j.y, P ? 70 : 60, j.x - (P ? 40 : 120), j.y - (P ? 230 : 170), CHORUS.miss.jet, CHORUS.miss.jetSub, a1, IC.pinkDeep, k);
      const a2 = seg(t, T.saw + 0.1, T.saw + 0.3);
      if (f.visible) safeCallout(cin, f.x, f.y, P ? 70 : 60, f.x - (P ? 40 : 140), f.y + (P ? 230 : 160), CHORUS.miss.fat, CHORUS.miss.fatSub, a2, IC.mintDeep, k);
      verdict(cin, P ? cin.W / 2 : cin.W - 120, P ? 210 : 150, 'hard', t, T.coming + HARD_AFTER, { align: P ? 'center' : 'right', scale: P ? 1.6 : 1.3 }); // (its typed sub line never finished before the cut and was white on the pale freezer)
    }
    if (sp.shot === 'frozen' && T.v === 0) {
      const b = cin.project(bowlPos(W, P, 0).add(V3(0, 0.03, 0)));
      const z = cin.project(bowlPos(W, P, 1).add(V3(0, 0.05, 0)));
      const a1 = seg(t, T.and4 + 0.05, T.and4 + 0.25);
      const a2 = FROZEN_CHIP_WITH_MELTED ? a1 : seg(t, T.frozen + 0.05, T.frozen + 0.25);
      if (b.visible) safeCallout(cin, b.x, b.y, P ? 80 : 90, P ? b.x + 30 : b.x - 90, b.y - (P ? 470 : 250), CHORUS.melted.label, CHORUS.melted.sub, a1, IC.pinkDeep, k);
      if (z.visible) safeCallout(cin, z.x, z.y, P ? 80 : 90, P ? z.x - 30 : z.x - 160, z.y - (P ? 280 : 250), CHORUS.frozen.label, CHORUS.frozen.sub, a2, IC.mintDeep, k);
    }
  },
  lyrics(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return undefined;
    if (S.T.v > 0) return lyrics23(ctx, S.T, span23At(S, t), t);
    const sp = spanAt(S, t);
    const P = ctx.cin.portrait;
    const pulse = clamp01(ctx.clock.audio.kickP(t) * 0.8);
    switch (sp.shot) {
      case 'frost':
        return { mode: 'quiet', place: P ? 0.9 : 0.9, theme: 'night', pulse };
      default:
        return { place: P ? 0.86 : 'low', theme: 'night', pulse };
    }
  },
};
export default section;
