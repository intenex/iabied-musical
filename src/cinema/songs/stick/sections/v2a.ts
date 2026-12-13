import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, hit } from '../../../kit/anim.ts';
import { VOICES, layFilmLook, r3On, r4On, r6On, r8On, r9On, r10Opt, LENS, lensPlanes } from '../look.ts';
import { V2A } from '../copy.ts';
import { Forge, FORGE, forgeReady, type SmithPose } from '../../../heroes/ps-forge.ts';
import { readout } from './v2b-hud.ts';
import { PS } from '../palette.ts';
import { v2aTimes, type V2aTimes } from './v2a-time.ts';
import { L_START, G_CARD_P, R4_FRAME, forgePull, pullClock, type PullClock } from './v2-pull.ts';
import { lyricScrim } from './scrim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { easeIO } from '../../../kit/motion.ts';

/**
 * VERSE 2a · 91.4 → ≈112.9 · THE REFRIGERATOR SENT BACK A THOUSAND YEARS (builder C).
 * Storyboard: docs/storyboard-08.md (VERSE 2a). Book: Ch. 6 ("Suppose you sent a design for a
 * refrigerator back in time by a thousand years"): blacksmith-buildable; no explanation of what it
 * does; compressing a gas heats it, tepid water carries the heat away, letting it expand makes it
 * colder; the blacksmith who built it with his own hands would still be surprised (he didn't know
 * the temperature–pressure law). A story inside the story, drawn as a WOODCUT lit by its hearth.
 *
 * Shots (chosen by frame time):
 *   A  start → "blueprints"   the forge at night, a woodcut lit by its hearth; A THOUSAND YEARS AGO on a
 *                              banderole; on "fridge" a lattice-blue rip opens in the dark and a rolled
 *                              blueprint falls out of it, through the light, onto the anvil
 *                              "Send a fridge a thousand years back, …"
 *   B  "blueprints" → "Blacksmith"   top-down on the anvil: the blueprint unrolls and draws itself in
 *                              lattice lines (parts, numbers, an empty title block): NO INSTRUCTIONS INCLUDED
 *                              "… blueprints to the forge"
 *   C  "Blacksmith" → "and"   he hammers: sparks on every blow; on each blow a numbered part appears on
 *                              the bench (cylinder, piston, coil, trough, valve, nozzle)
 *                              "Blacksmith hammers every piece …"
 *   D  "and" → "Squeeze"      he steps back from the finished machine and scratches his head; a woodcut
 *                              question mark curls above him        "… and never knows what for"
 *   E  "Squeeze" → "Built"    the cutaway: the piston squeezes the air (atoms pack and glow; the
 *                              thermometer rises: SQUEEZE → HOT); tepid water runs past the coil and
 *                              carries the heat away (WATER CARRIES THE HEAT AWAY); the valve opens, the
 *                              air rushes out and expands, the thermometer plunges, and FROST blooms out
 *                              across the woodcut paper (RELEASE → COLD)
 *                              "Squeeze the air and cool it, let it out, and it runs cold"
 *   F  "Built" → "and"        close: his hand on the machine, frost creeping over his fingers
 *                              "Built it with his own two hands, …"
 *   G  "and" → end            wide: he stares at his frosted hand in the hearth's circle; just outside
 *                              the light stands the page torn from his rule sheet: THE MISSING RULE
 *                              "… and still can't tell you how, I'm told"
 * Words: copy.ts V2A. Word times: v2a-time.ts. The world: heroes/ps-forge.ts.
 * Edit map: ../EDIT.md (C · V2A + V2B).
 */

// ---------------------------------------------------------------- tweakables
/** A: the hearth flares up over this long from the section's start */
const HEARTH_UP = 0.7;
/** round 6 (`&r6cut=0` shows the before): the hearth already burns at this share on the section's first frame and
 *  swells to full over HEARTH_UP. From 0 the cut out of the chorus landed on a black frame and faded up: a dip to
 *  black between two lit shots */
const HEARTH_FROM = r6On('cut') ? 0.55 : 0;
/** A: the banderole unfurls from the start and leaves this long after "back" */
const TITLE_IN = 0.6;
const TITLE_OUT = 0.6;
/** A: the rip opens from this long before "fridge"; the scroll starts falling this long before "back" */
const RIP_LEAD = 0.15;
const RIP_OPEN = 0.7;
const DROP_LEAD = 0.45;
/** B: the blueprint unrolls from "blueprints" over UNROLL s; its lines draw over DRAW_DUR */
const UNROLL = 0.45;
const DRAW_DUR = 1.6;
/** C: the six hammer blows (one part each): word-keyed, with named lags */
const BLOW1_LAG = 0.22; // after "Blacksmith"
const BLOW5_LAG = 0.42; // after "piece"
const BLOW6_LAG = 0.12; // after "piece" ends
const RAISE = 0.32; // (kept for the shot timing) the hammer is up this long before each blow
/** the blow: the fall from the top takes DOWN s, the face rests on the bar CONTACT s, the lift back up LIFT s */
const DOWN = 0.16;
const CONTACT = 0.035;
const LIFT = 0.36;
/** the hammer's face lands on the hot bar's top: the head's centre this high over the anvil's face (m), the
 *  wrist at contact (rad: the head's axis upright, its face flat on the bar) */
const STRIKE_Y = 0.132;
const STRIKE_WRIST = -0.58;
/** he leans into each blow this much more (rad) */
const STRIKE_LEAN = 0.1;
/** the tongs hold the hot bar ON the anvil's face (the tongs' hand target over the anvil, m) */
const TONGS_AT = new THREE.Vector3(-0.25, 0.326, 0);
/** debug: ?qahammer=1 logs the hammer's faces against the hot bar every frame of shot C (frames.ts relays it) */
const QA_HAMMER = typeof location !== 'undefined' && location.search.includes('qahammer');
/** D: the question mark curls in this long before "what" */
const Q_LEAD = 0.25;
/** E: the cutaway's timings (relative to the words) */
const CUT_LEAD = 0.25;
/** round 6 (`&r6rig=0` shows the before): the cut into E lands on the settled cutaway: the cylinder's casing and the
 *  trough's lid are already lifted and the thermometer hung on E's first frame, so the first thing that moves is the
 *  piston on "Squeeze". They opened from CUT_LEAD before the word to 0.2 s after it, across the cut: four unsettled
 *  frames (a blurred lid sweeping up, the thermometer growing in, the brightness climbing). 9:16: the thermometer
 *  stands outside the phone frame in E's first framing but for a strip of its edge, so it is hidden until the cut
 *  to the trough */
const R6_RIG = r6On('rig');
const PRESS_DUR = 0.95;
const FROST_R = 1.25;
/** E: the cutaway cuts to its next framing this long before "and" (cool), "let", "and" (runs); each framing
 *  pushes in by E_PUSH of the way to its target while it holds */
const E_CUT_LEAD = 0.1;
const E_PUSH = 0.05;
/** E2 + E3 as one shot (sweep 10 round 3, `&r3coil=0` shows the old cut on "let"): the truck from the trough to the
 *  valve starts this long after the cut on "and" (cool) and lands this long before the cut on "and" (runs) (s) */
const E_ONE_MOVE = r3On('coil');
const E23_MOVE = [0.35, 0.1] as const;
/** the WATER CARRIES THE HEAT AWAY sign holds until this long before the cut on "and" (runs) (round 3: it left
 *  0.3 s after "let", up about a second) */
const WATER_HOLD = 0.35;
/** round 4 (`&r4sign=0` shows the before), 9:16: WATER CARRIES THE HEAT AWAY stays whole through the truck from the
 *  trough to the valve (it read "ARRIES THE HEAT AWAY" as the frame's left edge crossed it). The sign hangs where
 *  both ends of the truck see it (`at`, bench-local m), a little smaller (`scale`; the other tags keep 0.72), and
 *  the truck stops `e3x` m short of E3's 9:16 place */
const WATER_SIGN_P = { at: new THREE.Vector3(0.215, 0.42, -0.05), scale: 0.62, e3x: -0.1 };
const R4_SIGN = r4On('sign');
/** round 4 (`&r4frost=0` shows the before), 9:16: in the frost insert and F the read-along lay on white frost, its
 *  unsung words grey on grey-white ("cold", the punchline, among them). The film's `lyricScrim` darkens the frame's
 *  foot under it (`from` = where it starts, as a fraction of the height; `alpha` at the bottom edge) */
const FROST_SCRIM_P = { from: 0.72, alpha: 0.82 };
const R4_FROST = r4On('frost');
/** E5: the frost insert cuts in this long before "runs" */
const INSERT_LEAD = 0.08;
/** B, round 8 (`&r8fridge=0` shows the before): the blueprint's title block says FRIDGE (heroes/ps-forge.ts), and the
 *  NO INSTRUCTIONS INCLUDED callout rings the block's empty cell with a ring this big (px at 1080p; it was 30, on the
 *  block's middle) */
const TB_RING = 22;
const R8_FRIDGE = r8On('fridge');
/** B: the read-along's place in 16:9, above the blueprint */
const B_LYRIC_SKY = 0.12;
const B_LYRIC_GONE = 0.35;
/** round 9 `built` (16:9, shot F, "Built it with his own two hands"): the block stands left, on the plank wall and his
 *  dark apron, instead of across the frosted box and table on the right (where "two hands" was pale on frost) */
/*  (`width`: the rows' measure as a share of the frame; the kit's 0.72 let the one-row Japanese run off the left edge) */
const F_LYRIC_L = { place: 0.86, x: 0.25, width: 0.44 };
/** round 10 `stump` (16:9, C and D, "Blacksmith hammers every piece / and never knows what for", from the cut on
 *  "Blacksmith" to the cut on "Squeeze"): the block right of the anvil's striped stump, under the table, so it no
 *  longer runs across the stump (one place in both shots, so the line doesn't jump at the cut on "and"). OFF by default (`&r10stump=1` turns it on): pop at the cut to E, ja off the edge; see out/review/mv10/critic10/08-review.md */
const C_LYRIC_L = { place: 0.9, x: 0.69 };
const R10_STUMP = r10Opt('stump');
const R9_BUILT = r9On('built');
/** E: SQUEEZE → HOT in 16:9, on the wall over the trough, whole in the frame (bench-local; sweep 8: at its 9:16 place, up
 *  over the pump, the top of the frame cut the words in half) */
const SQUEEZE_TAG_L = new THREE.Vector3(0.1, 0.46, -0.05);
/** E5: the RELEASE → COLD tag's place and size in the insert (bench-local) */
const INSERT_TAG = { l: { at: new THREE.Vector3(0.5, 0.2, -0.15), scale: 0.4, yaw: 0.25 }, p: { at: new THREE.Vector3(0.36, 0.31, -0.12), scale: 0.36, yaw: 0.3 } };
/** F → G: the frost on his fingers; the card's cold light comes up from "and" (G) */
const CARD_LIGHT = 1;
/** cameras (landscape / portrait): position, target, fov */
const CAM = {
  A0: { l: { pos: new THREE.Vector3(0.6, 1.55, 4.6), tgt: new THREE.Vector3(0.25, 1.35, -0.6), fov: 42 }, p: { pos: new THREE.Vector3(-0.35, 1.6, 4.9), tgt: new THREE.Vector3(-0.35, 1.5, -0.6), fov: 60 } },
  A1: { l: { pos: new THREE.Vector3(0.2, 1.4, 3.3), tgt: new THREE.Vector3(-0.05, 1.1, -0.2), fov: 40 }, p: { pos: new THREE.Vector3(-0.3, 1.45, 3.7), tgt: new THREE.Vector3(-0.3, 1.25, -0.2), fov: 58 } },
  B: { l: { pos: new THREE.Vector3(-0.22, 1.72, 0.62), tgt: new THREE.Vector3(-0.22, 0.8, 0.06), fov: 36 }, p: { pos: new THREE.Vector3(-0.2, 2.5, 0.42), tgt: new THREE.Vector3(-0.2, 0.8, 0.04), fov: 50 } },
  C: { l: { pos: new THREE.Vector3(0.25, 1.25, 3.2), tgt: new THREE.Vector3(0.15, 0.95, -0.2), fov: 40 }, p: { pos: new THREE.Vector3(-0.2, 1.3, 3.6), tgt: new THREE.Vector3(-0.35, 1.0, -0.1), fov: 60 } },
  D: { l: { pos: new THREE.Vector3(0.05, 1.3, 3.4), tgt: new THREE.Vector3(0.1, 1.1, -0.2), fov: 40 }, p: { pos: new THREE.Vector3(-0.2, 1.35, 4.1), tgt: new THREE.Vector3(-0.3, 1.15, -0.1), fov: 60 } },
  E1: { l: { pos: new THREE.Vector3(0.95, 1.12, 0.75), tgt: new THREE.Vector3(0.82, 0.95, -0.4), fov: 36 }, p: { pos: new THREE.Vector3(0.82, 1.15, 0.95), tgt: new THREE.Vector3(0.75, 0.97, -0.4), fov: 52 } },
  E2: { l: { pos: new THREE.Vector3(1.22, 1.2, 0.72), tgt: new THREE.Vector3(1.2, 0.86, -0.5), fov: 36 }, p: { pos: new THREE.Vector3(1.06, 1.28, 1.05), tgt: new THREE.Vector3(1.06, 0.92, -0.55), fov: 54 } },
  E3: { l: { pos: new THREE.Vector3(1.5, 1.08, 0.75), tgt: new THREE.Vector3(1.42, 0.86, -0.52), fov: 38 }, p: { pos: new THREE.Vector3(1.44, 1.12, 0.95), tgt: new THREE.Vector3(1.42, 0.9, -0.52), fov: 54 } },
  E4: { l: { pos: new THREE.Vector3(0.75, 1.5, 2.15), tgt: new THREE.Vector3(1.1, 0.92, -0.5), fov: 40 }, p: { pos: new THREE.Vector3(0.85, 1.55, 2.6), tgt: new THREE.Vector3(1.05, 0.95, -0.5), fov: 58 } },
  /** E5, on "runs cold": the insert on the frost spreading over the valve, the nozzle and the trough's iron */
  E5: { l: { pos: new THREE.Vector3(1.68, 1.0, -0.12), tgt: new THREE.Vector3(1.37, 0.87, -0.58), fov: 36 }, p: { pos: new THREE.Vector3(1.62, 1.08, 0.02), tgt: new THREE.Vector3(1.36, 0.92, -0.58), fov: 50 } },
  F: { l: { pos: new THREE.Vector3(0.62, 1.36, 1.95), tgt: new THREE.Vector3(0.45, 1.27, -0.5), fov: 34 }, p: { pos: new THREE.Vector3(0.45, 1.4, 2.3), tgt: new THREE.Vector3(0.4, 1.3, -0.5), fov: 50 } },
  /** G = v2b L's start (./v2-pull.ts L_START): it holds, then pulls back from "how" on through the match cut into v2b */
  G: L_START,
};
const APERTURE = { wide: 0.035, close: 0.02 };
/** the woodcut night grade */
const GRADE = { exposure: 1.0, bloom: 0.2, halation: 0.12, vignette: 0.48, contrast: 1.16, saturation: 0.95 };

// ---------------------------------------------------------------- state
interface State {
  forge: Forge;
  T: V2aTimes;
  hits: number[];
  /** the G → v2b L pull-back's clock */
  pull: PullClock;
}
const ST = new WeakMap<SectionCtx, State>();

type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
function shotAt(T: V2aTimes, t: number): Shot {
  if (t < T.blueprints - 0.15) return 'A';
  if (t < T.blacksmith - 0.1) return 'B';
  if (t < T.and1 - 0.1) return 'C';
  if (t < T.squeeze - 0.08) return 'D';
  if (t < T.built - 0.1) return 'E';
  if (t < T.and4 - 0.1) return 'F';
  return 'G';
}
function hitsOf(T: V2aTimes) {
  return [T.blacksmith + BLOW1_LAG, T.hammers, T.every, T.piece, T.piece + BLOW5_LAG, T.pieceEnd + BLOW6_LAG];
}

/** the hammer arm through the blows: 0 = raised, 1 = on the hot bar. Each blow: the hammer falls from the top,
 *  accelerating (DOWN s), stops dead on the bar for CONTACT s, rebounds and eases back up (LIFT s, a smith's
 *  rhythm: the rebound starts the lift), and holds at the top until the next blow's fall */
function swing(t: number, hits: number[]) {
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    const prev = i > 0 ? hits[i - 1] : -Infinity;
    const next = i + 1 < hits.length ? hits[i + 1] : Infinity;
    const top = h - Math.min(DOWN, (h - prev) * 0.4);
    if (t >= top && t < h) return Math.pow(seg(t, top, h), 2);
    const nextTop = next - Math.min(DOWN, (next - h) * 0.4);
    const up = Math.min(nextTop, h + CONTACT + LIFT);
    if (t >= h && t < up) return t < h + CONTACT ? 1 : 1 - easeIO(seg(t, h + CONTACT, up), 1.2, 2.4);
  }
  return 0;
}

const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin); // the film's shared look (sweep 10): ../look.ts FILM_LOOK
    await forgeReady();
    const T = v2aTimes(ctx);
    const hits = hitsOf(T);
    const forge = new Forge(ctx.cin, { hits });
    ctx.group.add(forge.group);
    ST.set(ctx, { forge, T, hits, pull: pullClock(ctx) });
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    lensPlanes(ctx.cin, LENS.far); // round 9 `far`: this section's planes, whatever drew before (look.ts LENS)
    const S = ST.get(ctx)!;
    const { T, forge, hits } = S;
    const cin = ctx.cin;
    const P = cin.portrait;
    const k = P ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    cin.scene.background = new THREE.Color(0x020203);

    // ---- the smith
    const sm: Partial<SmithPose> = { pos: FORGE.smith.clone(), lean: 0.08, head: 0.05, armF: [0, 0, 0], armB: [0, 0, 0], tongs: 1, hammer: 1 };
    forge.smith.pose(sm);
    // the back hand holds the tongs on the anvil; the front arm swings the hammer
    const tongsAt = FORGE.anvil.clone().add(TONGS_AT);
    sm.armB = [...forge.smith.reachB(tongsAt, -0.25, -1), -0.25] as [number, number, number];
    const raised = FORGE.anvil.clone().add(new THREE.Vector3(-0.15, 0.62, 0));
    const onAnvil = FORGE.anvil.clone().add(new THREE.Vector3(0.02, STRIKE_Y, 0));
    if (shot === 'A' || shot === 'B') {
      // waiting by the anvil, hammer at rest; in B he leans in over the blueprint
      const lean = shot === 'B' ? smooth(seg(t, T.blueprints, T.forge)) : 0;
      sm.lean = 0.08 + 0.22 * lean;
      sm.head = 0.05 + 0.35 * lean;
      forge.smith.pose(sm);
      // hands low by his sides (out of the blueprint's way), the hammer hanging
      const rest = FORGE.smith.clone().add(new THREE.Vector3(0.24, 0.86, 0.0));
      sm.armF = [...forge.smith.reachF(rest, -1.45, -1), -1.45] as [number, number, number];
      sm.tongs = 0;
      sm.armB = [...forge.smith.reachB(FORGE.smith.clone().add(new THREE.Vector3(0.06, 0.84, 0)), 0.0, 1), 0] as [number, number, number];
    } else if (shot === 'C') {
      const s = swing(t, hits);
      sm.lean = 0.14 + STRIKE_LEAN * s;
      sm.head = 0.25;
      forge.smith.pose(sm);
      const tgt = raised.clone().lerp(onAnvil, s);
      const wrist = lerp(0.35, STRIKE_WRIST, s);
      sm.armF = [...forge.smith.strike(tgt, wrist), wrist] as [number, number, number];
      if (QA_HAMMER) {
        forge.smith.pose(sm);
        const a = forge.smith.world('hammer', 26.5, 144.75);
        const b = forge.smith.world('hammer', 47, 144.75);
        const c = forge.smith.world('hammer', 36.8, 144.8);
        const bar = new THREE.Vector3();
        (forge.smith as unknown as { bar: THREE.Mesh }).bar.getWorldPosition(bar);
        if (sub.k === 0) console.warn(`QAHAMMER ${t.toFixed(3)} s=${s.toFixed(3)} faceA=${a.x.toFixed(3)},${a.y.toFixed(3)} faceB=${b.x.toFixed(3)},${b.y.toFixed(3)} centre=${c.x.toFixed(3)},${c.y.toFixed(3)} tgt=${tgt.x.toFixed(3)},${tgt.y.toFixed(3)} barTop=${bar.x.toFixed(3)},${(bar.y + 0.011).toFixed(3)} anvil=${FORGE.anvil.y.toFixed(3)}`);
      }
    } else if (shot === 'D') {
      // steps back, looks at the machine; the back hand scratches his head
      // (he leans back where he stands: his legs are one fixed piece, so stepping back slid his feet along the floor)
      const u = smooth(seg(t, T.and1 - 0.1, T.never + 0.2));
      sm.pos = FORGE.smith.clone();
      sm.lean = lerp(0.12, -0.05, u);
      sm.head = lerp(0.2, -0.18, u) + 0.06 * Math.sin(t * 3.1) * u;
      sm.tongs = 0;
      forge.smith.pose(sm);
      const rest = sm.pos.clone().add(new THREE.Vector3(0.36, 0.8, 0.0));
      sm.armF = [...forge.smith.reachF(rest, -1.3, -1), -1.3] as [number, number, number];
      const scratch = smooth(seg(t, T.never, T.knows));
      const headBack = forge.smith.world('head', 7, 178);
      const handRest = sm.pos.clone().add(new THREE.Vector3(0.1, 0.75, 0));
      const tgt = handRest.lerp(headBack, scratch).add(new THREE.Vector3(0, 0.02 * Math.sin(t * 22) * scratch, 0));
      sm.armB = [...forge.smith.reachB(tgt, 1.2 * scratch, 1), 1.2 * scratch] as [number, number, number];
    } else if (shot === 'E') {
      sm.tongs = 0;
      forge.smith.pose(sm);
    } else if (shot === 'F' || shot === 'G') {
      // F: he stands at the machine, a hand on the pump's handle; G: he holds it up and stares at it
      sm.tongs = 0;
      sm.pos = shot === 'F' ? new THREE.Vector3(0.12, 0, -0.4) : FORGE.smith.clone().add(new THREE.Vector3(0.1, 0, 0));
      sm.lean = shot === 'F' ? 0.1 : 0.02;
      sm.head = shot === 'F' ? 0.3 : 0.32;
      forge.smith.pose(sm);
      const handle = forge.anchor('cylinder').add(new THREE.Vector3(-0.02, 0.24, 0.0));
      const look = forge.smith.world('head', 30, 160).add(new THREE.Vector3(0.12, -0.12, 0));
      const tgt = shot === 'F' ? handle : look;
      sm.armF = [...forge.smith.reachF(tgt, shot === 'F' ? -0.5 : 0.9, -1), shot === 'F' ? -0.5 : 0.9] as [number, number, number];
      sm.armB = [...forge.smith.reachB(sm.pos.clone().add(new THREE.Vector3(0.08, 0.78, 0)), 0, 1), 0] as [number, number, number];
      sm.hammer = 0;
      sm.openHand = shot === 'G' ? 1 : 0;
    }

    // ---- parts appear on the blows
    const parts = hits.map((h) => smooth(seg(t, h + 0.02, h + 0.3)));
    // ---- the cutaway and the cycle
    const press = smooth(seg(t, T.squeeze, T.squeeze + PRESS_DUR));
    const coolU = smooth(seg(t, T.cool - 0.1, T.let - 0.05));
    const open = smooth(seg(t, T.let - 0.05, T.out + 0.25));
    const jet = seg(t, T.let + 0.1, T.coldEnd + 0.6);
    const tempHot = press;
    const temp = t < T.let ? tempHot * (1 - coolU) : -smooth(seg(t, T.let, T.cold));
    const frostR = t < T.and3 ? 0 : lerp(0, 0.14, smooth(seg(t, T.and3, T.runs))) + lerp(0, 0.4, smooth(seg(t, T.runs, T.coldEnd))) + lerp(0, FROST_R, smooth(seg(t, T.coldEnd - 0.2, T.coldEnd + 1.6)));
    const showTags = shot === 'E';
    // E's cut to the frost insert on "runs" (its camera and the tag's insert placement) switches on the output
    // frame's time, like the shots, so the cut frame never averages the two set-ups
    const insert = sub.frameT >= T.runs - INSERT_LEAD;
    forge.set(cin, {
      t,
      sub,
      hearth: lerp(HEARTH_FROM, 1, smooth(seg(t, T.t0, T.t0 + HEARTH_UP))) * (0.92 + 0.08 * hit(t, T.fridge, 0.4)),
      title: smooth(seg(t, T.t0 + 0.05, T.t0 + 0.05 + TITLE_IN)) * (1 - smooth(seg(t, T.back + TITLE_OUT, T.back + TITLE_OUT + 0.4))),
      rip: seg(t, T.fridge - RIP_LEAD, T.fridge - RIP_LEAD + RIP_OPEN) * (1 - smooth(seg(t, T.forge, T.forge + 0.6))),
      drop: seg(t, T.back - DROP_LEAD, T.blueprints - 0.05),
      unroll: smooth(seg(t, T.blueprints - 0.02, T.blueprints + UNROLL)),
      draw: shot === 'A' || shot === 'B' ? seg(t, T.blueprints + 0.25, T.blueprints + 0.25 + DRAW_DUR) : 1,
      bpGlow: 1,
      pinned: shot === 'A' || shot === 'B' ? 0 : 1,
      smith: sm,
      parts: shot === 'A' || shot === 'B' ? [0, 0, 0, 0, 0, 0] : parts,
      question: shot === 'D' ? smooth(seg(t, T.what - Q_LEAD, T.what + 0.3)) : 0,
      cut: shot === 'E' || shot === 'F' ? (R6_RIG ? 1 : smooth(seg(t, T.squeeze - CUT_LEAD, T.squeeze + 0.2))) * (shot === 'F' ? 0 : 1) : 0,
      press: shot === 'E' ? press : shot === 'F' || shot === 'G' ? 1 : 0,
      hot: shot === 'E' ? tempHot : 0,
      cool: coolU,
      open: shot === 'E' ? open : 0,
      jet: shot === 'E' ? jet : 0,
      temp: shot === 'E' || shot === 'F' ? temp : 0,
      thermo: shot === 'E' ? (R6_RIG ? (P && sub.frameT < T.and2 - E_CUT_LEAD ? 0 : 1) : smooth(seg(t, T.squeeze - 0.1, T.squeeze + 0.25))) : 0,
      frost: t >= T.and3 ? frostR : 0,
      frostAmt: t >= T.and3 ? 1 : 0,
      // one tag at a time, beside what it names
      tags: showTags
        ? {
            squeeze: smooth(seg(t, T.squeeze + 0.25, T.squeeze + 0.5)) * (1 - smooth(seg(t, T.cool - 0.1, T.cool + 0.1))),
            water: smooth(seg(t, T.cool, T.cool + 0.25)) * (1 - (E_ONE_MOVE ? smooth(seg(t, T.and3 - WATER_HOLD - 0.2, T.and3 - WATER_HOLD)) : smooth(seg(t, T.let + 0.1, T.let + 0.3)))),
            cold: smooth(seg(t, T.cold - 0.12, T.cold + 0.12)),
            scale: insert ? INSERT_TAG[k].scale : P ? 0.72 : 1,
            squeezeAt: P ? undefined : SQUEEZE_TAG_L,
            waterAt: P && R4_SIGN ? WATER_SIGN_P.at : undefined,
            waterScale: P && R4_SIGN && !insert ? WATER_SIGN_P.scale : undefined,
            coldAt: insert ? INSERT_TAG[k].at : undefined,
            coldYaw: insert ? INSERT_TAG[k].yaw : undefined,
          }
        : {},
      handFrost: shot === 'F' || shot === 'G' ? 1 : 0,
      // (round 4, 16:9: not in A, whose wide had the unlit card half outside the frame's left edge, now that the room is lit)
      card: R4_FRAME && !P && shot === 'A' ? 0 : 1,
      cardAt: P && R4_FRAME && shot === 'G' ? G_CARD_P : undefined,
      cardLight: shot === 'G' ? CARD_LIGHT * smooth(seg(t, T.and4, T.cant)) : 0,
      barGlow: shot === 'C' ? 1 : 0,
      bench: 1,
    });

    // ---- camera
    let c = CAM.A0[k];
    let pos = new THREE.Vector3();
    let tgt = new THREE.Vector3();
    let fov = c.fov;
    let ap = APERTURE.wide;
    let focus: number | undefined;
    const blend = (a: (typeof CAM)['A0']['l'], b: (typeof CAM)['A0']['l'], u: number) => {
      pos = a.pos.clone().lerp(b.pos, u);
      tgt = a.tgt.clone().lerp(b.tgt, u);
      fov = lerp(a.fov, b.fov, u);
    };
    if (shot === 'A') {
      blend(CAM.A0[k], CAM.A1[k], easeInOutCubic(seg(t, T.t0, T.blueprints)));
      // the camera's eye follows the falling scroll down
      const fall = smooth(seg(t, T.back - DROP_LEAD, T.blueprints));
      tgt.y += lerp(0.35, -0.1, fall) * smooth(seg(t, T.fridge, T.back));
      focus = pos.distanceTo(FORGE.anvil) * lerp(1.0, 1.0, fall);
    } else if (shot === 'B') {
      c = CAM.B[k];
      pos = c.pos.clone();
      tgt = c.tgt.clone();
      fov = c.fov;
      pos.lerp(tgt, 0.12 * easeInOutCubic(seg(t, T.blueprints, T.blacksmith)));
      ap = APERTURE.close;
      focus = pos.distanceTo(FORGE.anvil);
    } else if (shot === 'C') {
      c = CAM.C[k];
      pos = c.pos.clone();
      tgt = c.tgt.clone();
      fov = c.fov;
      pos.lerp(tgt, 0.1 * easeInOutCubic(seg(t, T.blacksmith, T.and1)));
      // a kick on every blow
      let kick = 0;
      for (const h of hits) kick += hit(t, h, 0.08);
      pos.y -= 0.006 * kick;
      focus = pos.distanceTo(FORGE.anvil);
    } else if (shot === 'D') {
      c = CAM.D[k];
      pos = c.pos.clone();
      tgt = c.tgt.clone();
      fov = c.fov;
      pos.lerp(tgt, 0.06 * easeInOutCubic(seg(t, T.and1, T.squeeze)));
      focus = pos.distanceTo(FORGE.smith.clone().add(new THREE.Vector3(0.3, 1, 0)));
    } else if (shot === 'E') {
      // squeeze (the cylinder) → cool (the trough) → let it out (the valve) → "and it runs": the wide (the air
      // rushing out, the frost starting at the nozzle). A cut on each phrase (picked on the frame's time), each
      // framing still but for a slow push (E_PUSH): no quick pans between them
      const ft = sub.frameT;
      const cuts = [T.and2 - E_CUT_LEAD, T.let - E_CUT_LEAD, T.and3 - E_CUT_LEAD];
      const i = cuts.filter((x) => ft >= x).length;
      const e = [CAM.E1, CAM.E2, CAM.E3, CAM.E4][i][k];
      const from = i === 0 ? T.squeeze - 0.3 : cuts[i - 1];
      const to = i < 3 ? cuts[i] : T.runs - INSERT_LEAD;
      if (E_ONE_MOVE && (i === 1 || i === 2)) {
        // "cool it, let it out": one held shot that trucks from the trough (E2) to the valve (E3) on one min-jerk,
        // no cut on "let" (round 3: two near-identical framings cut there, and the sign hopped across the cut)
        const u = minJerk(seg(t, cuts[0] + E23_MOVE[0], cuts[2] - E23_MOVE[1]));
        blend(CAM.E2[k], CAM.E3[k], u);
        if (P && R4_SIGN) {
          pos.x += WATER_SIGN_P.e3x * u;
          tgt.x += WATER_SIGN_P.e3x * u;
        }
      } else {
        blend(e, e, 0);
        pos.lerp(tgt, E_PUSH * minJerk(seg(t, from, to)));
      }
      ap = APERTURE.close;
      focus = pos.distanceTo(tgt);
      if (insert) {
        // "runs cold": cut to the insert, the ferns spreading over the iron, a slow push
        const e5 = CAM.E5[k];
        pos = e5.pos.clone().lerp(e5.tgt, 0.12 * easeInOutCubic(seg(t, T.runs, T.built)));
        tgt = e5.tgt.clone();
        fov = e5.fov;
        focus = pos.distanceTo(tgt);
        ap = 0.008;
      }
    } else if (shot === 'F') {
      c = CAM.F[k];
      pos = c.pos.clone();
      tgt = c.tgt.clone();
      fov = c.fov;
      pos.lerp(tgt, 0.08 * easeInOutCubic(seg(t, T.built, T.and4)));
      ap = APERTURE.close;
      focus = pos.distanceTo(forge.anchor('handF'));
    } else {
      // G holds on the smith and the card, then the pull-back to the whole forge (v2b L) starts after "how" and runs on
      // through the cut, one move on one clock (./v2-pull.ts). It used to push in 6% and cut back to the un-pushed
      // framing, so the picture jumped back and the move reversed across the cut
      const g = forgePull(k, S.pull, t);
      pos = g.pos;
      tgt = g.tgt;
      fov = g.fov;
      // focus on the card (the line's image); a small aperture keeps him readable behind
      focus = pos.distanceTo(forge.anchor('card'));
      ap = 0.012;
    }
    cin.shot(pos, tgt, { fov, aperture: ap, focus });
    Object.assign(cin.grade, GRADE);
    cin.grade.gain = [1.02, 1.0, 0.97];
    cin.grade.lift = [0.0, 0.0, 0.004];
  },

  hud(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const { T, forge } = S;
    const cin = ctx.cin;
    const shot = shotAt(T, t);
    const P = cin.portrait;
    forge.glow(cin, 0.9);
    // round 4, 9:16: the frame's foot darkens under the read-along while the frost fills it (the insert and F; on and
    // off on cuts only)
    if (P && R4_FROST && ((shot === 'E' && t >= T.runs - INSERT_LEAD) || shot === 'F')) lyricScrim(cin.hud, cin.W, cin.H, FROST_SCRIM_P.from, FROST_SCRIM_P.alpha);
    if (shot === 'B') {
      // the ring on the empty cell of the blueprint's title block (the label stays where it was)
      const a = smooth(seg(t, T.forge - 0.2, T.forge + 0.1));
      const p = cin.project(forge.anchor('titleBlock'));
      const ringAt = R8_FRIDGE ? cin.project(forge.anchor('titleCell')) : p;
      readout(cin, P ? cin.W / 2 : p.x + 60, P ? cin.H * 0.2 : p.y - 200, V2A.noInstructions, '', a, { color: '#9EC2FF', align: P ? 'center' : 'left', from: ringAt, ring: R8_FRIDGE ? TB_RING : 30 });
    }
    if (shot === 'G') {
      const a = smooth(seg(t, T.tell - 0.15, T.tell + 0.2));
      const p = cin.project(forge.anchor('card').add(new THREE.Vector3(0.0, 0.4, 0.05)));
      readout(cin, P ? cin.W / 2 : p.x + 40, P ? cin.H * 0.22 : p.y - 150, V2A.missingCallout, '', a, { color: PS.frost, align: P ? 'center' : 'left', from: p, ring: 12 });
    }
  },

  shutter: (ctx, t) => {
    const S = ST.get(ctx);
    if (!S) return 0.5;
    // the hammer blows land crisp
    for (const h of S.hits) if (Math.abs(t - h) < 0.08) return 0.3;
    return 0.5;
  },

  samples: 10,

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    // B: the line goes above the blueprint in 16:9 (low, it lay across its ruled lines, the next line under it across more)
    const S = ST.get(ctx);
    // (and its line has gone before the next arrives, so the two don't stack up off the frame's top)
    const goneBy = S ? S.T.blacksmith - B_LYRIC_GONE : undefined;
    if (!P && S && shotAt(S.T, t) === 'B') return { ...VOICES, place: B_LYRIC_SKY, goneBy };
    if (!P && S && R10_STUMP && (shotAt(S.T, t) === 'C' || shotAt(S.T, t) === 'D')) return { ...VOICES, ...C_LYRIC_L, goneBy };
    if (!P && S && R9_BUILT && shotAt(S.T, t) === 'F') return { ...VOICES, ...F_LYRIC_L, goneBy };
    return { ...VOICES, place: P ? 0.86 : 0.89, goneBy };
  },
};
export default section;
