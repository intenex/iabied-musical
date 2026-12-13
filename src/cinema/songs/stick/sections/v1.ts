import { lyricScrim } from './scrim.ts';
import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, easeOutBack, lerp, clamp01 } from '../../../kit/anim.ts';
import { accent } from '../../../heroes/ps-talk.ts';
import { minJerk } from '../../../kit/motion.ts';
import { VOICES, layFilmLook, r3On, r6On, r8On, LENS, lensPlanes } from '../look.ts';
import { callout } from '../../../hud.ts';
import { V1 } from '../copy.ts';
import { PS } from '../palette.ts';
import { PsShore, SHORE, gradeShore } from '../../../heroes/ps-shore.ts';
import { codexReady, CodexFigure, CodexCard, FIGURE_POSES, canoeCard, templeCard, glyphCard, type FigureKind } from '../../../heroes/ps-codex.ts';
import { LatticeShip } from '../../../heroes/ps-ship.ts';
import { SegBuilder, LatticeLines, dimensionLine } from '../../../heroes/ps-lattice.ts';
import { readout } from './intro-hud.ts';
import { tallyBoard, tallyTimes, TALLY } from './v1-tally.ts';
import { v1Times, lineWords, LINES_V1, type V1Times } from './intro-time.ts';
import { voiceWords } from './talk.ts';

/**
 * VERSE 1 · 23.98 → pre's first word − 0.12 (≈44.08) · the ship measured, the
 * skeptic counts (builder A). Storyboard: docs/storyboard-08.md (VERSE 1). Book:
 * Ch. 6's opening: the boat is bigger than any canoe; the comrades boast how
 * easily they'll beat all the warriors a boat that size could hold; the skeptic
 * readies his obsidian-bladed sword. Brief pitfalls: "temple wall" and "fleet"
 * are the lyric's exaggerations, so the scale is honest: the hull is LONGER than
 * a temple platform, never taller than a pyramid; five of our canoes fit inside it.
 *
 * Shots (chosen by frame time):
 *   S1  start → S2          "It's bigger than a war canoe": a long lens from the beach on the lattice ship
 *                           broadside; a codex war canoe (14 m, with paddlers) springs up out of the water in
 *                           front of the hull, stern to stern; a lattice MEASURING RULE rules itself along the
 *                           waterline: WAR CANOE 14 m · THE SHIP 24 m hull. The canoe is a sliver
 *   S2  S2 → S3             "bigger than a temple wall": the canoe sinks back, a temple platform (20 m) rises
 *                           in its place: the hull is longer; the masts rise above it (TEMPLE PLATFORM 20 m)
 *   S3  "Bigger" → "how'd"  "Bigger than a fleet of ours": high above the ship, looking down: five of our
 *                           canoes drop one by one into the hull's outline (FIVE OF OUR CANOES · fit inside it)
 *   S4  "how'd" → "Count"   "how'd they build it at all?": down to the water beside the bow; the ship's
 *                           construction lines flare (rays to the vanishing point, the keel line, the frames):
 *                           a drawing system the codex never had
 *   S5  "Count" → "Sharpen" THE SKEPTIC "Count the warriors it could carry, sister, we have more upon the sand":
 *                           by the fire, his obsidian scroll unfurling; on an amate tally board five flags pop up
 *                           (THEIR WARRIORS = 100), then on "we have more" two feathers and ten flags
 *                           (OUR WARRIORS = 1,000), the warriors on
 *                           the sand behind; the key (dot 1 · flag 20 · feather 400); the verdict
 *                           THEIR WARRIORS: 100 · OURS: 1,000 → WE WIN (illustrative numbers)
 *   S6  "Sharpen" → "we"    "Sharpen your obsidian": a macro along his macuahuitl; the obsidian blades catch the
 *                           firelight one by one (MACUAHUITL · OBSIDIAN)
 *   S7  "we" → end          "we will meet them where they land": low at the waterline: he plants his shield in
 *                           the wet sand (on "land"), inside the circle; the ship glows on the sea beyond
 * Words: copy.ts V1. Word times: intro-time.ts (v1Times). Tally board: v1-tally.ts. Tags: intro-hud.ts.
 * Edit map: ../EDIT.md (A · INTRO + V1).
 */

// ---------------------------------------------------------------- tweakables
/** the ship in v1 (closer than in the intro): waterline centre, heading (0 = bow toward +x) */
const SHIP_AT = new THREE.Vector3(-14, 0, -150);
const SHIP_HEADING = 0.1;
/** comparison pieces stand this far in front of the hull (ship-local +z, m), riding the wave tops (y, m: the paper
 *  rows out there are ~2 m tall) */
const COMPARE_Z = 6;
const COMPARE_Y = 2.7;
/** the comparison cards stand between us and the ship's light: a little self-light so the paint reads */
const COMPARE_LIFT = 0.8;
/** the measuring rule: height above the water, tick spacing (m), tick height */
const RULE_Y = 3.1;
const RULE_STEP = 1;
const RULE_TICK = 0.45;
/** S1/S2: the long lens from the beach (landscape l / portrait p): camera, aim (ship-local), lens */
const S1_CAM = { l: { pos: new THREE.Vector3(6, 4.6, -4.5), fov: 10.5 }, p: { pos: new THREE.Vector3(6, 4.6, -4.5), fov: 21 } };
const S1_AIM = new THREE.Vector3(1.5, 5.2, 0);
/** S2: the lens widens a little to take in the temple's height */
const S2_FOV = { l: 13, p: 24 };
/** S1/S2: the ship's lines dim so the painted pieces in front of it read */
const COMPARE_GLOW = 0.55;
/** S1: the canoe springs up CANOE_LEAD before "canoe"; the rule draws over [canoe, canoe + RULE_DRAW] */
const CANOE_LEAD = 0.35;
const RULE_DRAW = 0.8;
/** S2: the canoe sinks on "bigger" (2nd) and the temple rises TEMPLE_LEAD before "temple" */
const TEMPLE_LEAD = 0.3;
/** S2: the temple's scale (templeCard is 18 m wide at 1; 20 m here) */
const TEMPLE_SCALE = 20 / 18;
/** S2: the temple folds flat over TEMPLE_FOLD s, ending at the cut into S3 (round 3: it vanished in one frame; `&r3temple=0` shows the before) */
const TEMPLE_FOLD = 0.3;
const TEMPLE_FOLD_ON = r3On('temple');
/** S3: five of our everyday canoes (4.6 m each, two paddlers, life-size) end to end along the rule, stern to bow:
 *  together they just fall short of the hull */
const FLEET_STEP = 4.6;
/** S3 in 9:16: the tall frame pushes in on the row (lens, aim height above the water) */
const S3_P = { fov: 14, aimY: 4.2 };
/** S3 9:16: the zoom onto the row of canoes eases (min-jerk) from "Bigger" over the whole shot to the cut on
 *  "how'd" (it was an in-out cubic over 1.1 s to "fleet": the ship doubled in size in 0.4 s, 57 px a frame) */
const S3_P_ZOOM = { from: 'bigger3', to: 'howd' } as const;
/** S3: the canoes drop in on these words of the line (the 4th/5th a beat after "ours") */
const FLEET_WORDS = ['fleet', 'of', 'ours'] as const;
const FLEET_EXTRA = [0.16, 0.32];
/** S4: down to the water near the bow (ship-local camera start → end, aim), the construction flare */
const S4_CAM = { l: { a: new THREE.Vector3(26, 3.5, 30), b: new THREE.Vector3(20, 1.4, 21), fov: 42 }, p: { a: new THREE.Vector3(30, 4, 36), b: new THREE.Vector3(23, 1.6, 25), fov: 58 } };
const S4_AIM = new THREE.Vector3(-2, 8, 0);
const S4_GLOW = 1.6;
/** the ship's far construction (its sea grid and long perspective rays, ps-ship `farConstruction`) shows only in S4,
 *  rising with the flare from "how'd" - FAR_LEAD to "build"; in S1-S3 and S5-S7 the finished ship stands clean
 *  (sweep 7: the rays crossed the sky behind it like wires in S3 and S7) */
const FAR_LEAD = 0.1;
/** S5: the skeptic by the fire, the tally board beside him, the lookout he answers ("sister") */
const SKEPTIC_AT = new THREE.Vector3(0.9, 0, -0.9);
const LOOKOUT_AT = new THREE.Vector3(-1.5, 0, -1.0);
const BOARD_AT = new THREE.Vector3(2.35, 0, -0.85);
const BOARD_YAW = -0.42;
/** S5: the camera on him + the board, then wider to take in the warriors on the sand ("we have more") */
const S5_CAM = {
  l: { a: new THREE.Vector3(1.6, 1.3, 2.35), aimA: new THREE.Vector3(1.85, 1.1, -0.9), b: new THREE.Vector3(1.35, 1.45, 3.1), aimB: new THREE.Vector3(1.7, 1.05, -1.5), fov: 40 },
  p: { a: new THREE.Vector3(1.25, 2.05, 4.6), aimA: new THREE.Vector3(1.95, 1.0, -0.9), b: new THREE.Vector3(1.05, 2.15, 5.1), aimB: new THREE.Vector3(1.85, 0.95, -1.2), fov: 50 },
};
/** S5: his near hand (arm swing, rad: 0 hangs, + toward the board) rises to point at the board as the first
 *  flag pops (`reachLead` s before "warriors", over `reach` s), climbs to `pointEnd` along the five flags and
 *  ticks each off with a small dip as it pops (`tap` rad, eased over `tapRise` s: TALLY's pop times, v1-tally.ts); after
 *  "sister" it relaxes to `relaxed` over `relax` s. (It was a 1.4 Hz sine tick switched on and off in one frame.) */
const S5_ARM = { rest: 0.4, point: 1.12, pointEnd: 1.3, reachLead: 0.3, reach: 0.55, tap: 0.045, tapRise: 0.12, relaxed: 0.95, relax: 0.8 };
/** S5: on "sister" his chin lifts toward her (rad), easing in `lead` s before the word and peaking `rise` s
 *  later, then settling (accent(), heroes/ps-talk.ts; it was a hit() that jumped 0.15 rad in one frame) */
const S5_SISTER_LIFT = { amt: 0.13, lead: 0.12, rise: 0.3 };
/** S5, 9:16: the warrior in the beach line's slot `slot` stood just behind the skeptic's mouth from the tall lens, so the
 *  speech scroll lay on his chin; in this shot he stands this far over (m), clear of it, his head above the board */
const S5_P_CLEAR = { slot: 4, off: new THREE.Vector3(0.5, 0, -0.2) };
/** S7: on "land" his head comes up as the shield lands (rad; eased the same way) */
const S7_LAND_LIFT = { amt: 0.15, lead: 0.06, rise: 0.22 };
/** S7: the camera's dip as the shield lands (m; accent(): no one-frame kick, no shake) */
const S7_LAND_DIP = { amt: 0.02, lead: 0.03, rise: 0.1 };
/** S5: the verdict stamps this long after "sand" ends */
const VERDICT_LAG = 0.1;
/** S6: the read-along's ground in the macro, over shields, a stake and lit paper: the frame's foot darkens in hud()
 *  (`from` where the shade starts, `alpha` at the foot; sweep 8: its unsung row sat grey on the shields, 2.4:1) */
const S6_SCRIM = { from: 0.66, alpha: 0.8 };
/** Round 8, second run (`&r8obsidian=0` shows the before): S6's tag on the blade, V1.obsidian (OBSIDIAN / volcanic
 *  glass: his sharpest blade). `u` the point along the blade (0 grip .. 1 tip), `l`/`p` the label's offset
 *  from it (px at the frame's size, 16:9 / 9:16), `k` its scale, `in` s after "obsidian" it fades in over `fade`,
 *  `out` s before S6 ends it is gone */
const OBSIDIAN_TAG = r8On('obsidian')
  ? { S6: { u: 0.62, l: [100, -340], p: [-60, -500] }, S7: { u: 0.5, l: [250, -350], p: [40, -850] }, k: { l: 2.8, p: 2.0 }, in: -0.1, fade: 0.3, out: 0.35 }
  : null;
/** S6: the macro along the blade (the skeptic holds it up before the fire): blade glint sweep window */
const S6_POSE = { backArmTo: [22, 128] as [number, number], grip: 2.3 };
/**
 * the camera sits off the blade (world offset), looking at it; it slides along the blade with the glint, from `from` to
 * `to` of its length (0 the hilt, 1 the tip). 9:16 sits further back and barely slides, so the skeptic's face and hands
 * stay at the frame's left and the whole blade is in it (mv-sweep-3: sliding 0.3 -> 0.7 at 1.9 m, he left the frame
 * by 40.8 and the blade floated with no one holding it)
 */
const S6_CAM = { l: { off: new THREE.Vector3(0.35, -0.12, 1.35), fov: 32, from: 0.3, to: 0.7 }, p: { off: new THREE.Vector3(0.25, -0.1, 2.65), fov: 46, from: 0.35, to: 0.43 } };
const GLINT = 1.6;
/** S7: low at the waterline: the skeptic plants his shield (it lands on "land"), the ship beyond */
const S7_SKEPTIC = new THREE.Vector3(3.55, 0, -4.35);
const S7_SHIELD = new THREE.Vector3(3.9, 0, -4.85);
const S7_CAM = { l: { pos: new THREE.Vector3(6.1, 0.62, -1.05), aim: new THREE.Vector3(-7.5, 2.6, -40) }, p: { pos: new THREE.Vector3(5.6, 0.7, -0.4), aim: new THREE.Vector3(1.5, 1.6, -12) } };
const S7_FOV = { l: 30, p: 50 };
/** the warriors on the sand (S5/S7 backgrounds) */
const LINE_KINDS: FigureKind[] = ['w1', 'w2', 'w3', 'you', 'w4', 'w5', 'w2'];
const LINE_FACE: (1 | -1)[] = [1, 1, 1, 1, -1, -1, -1];

// ---------------------------------------------------------------- state
interface State {
  W: PsShore;
  ship: LatticeShip;
  rule: LatticeLines;
  ruleLen: number;
  sternX: number;
  canoe: CodexCard;
  temple: CodexCard;
  fleet: CodexCard[];
  skeptic: CodexFigure;
  lookout: CodexFigure;
  line: CodexFigure[];
  board: ReturnType<typeof tallyBoard>;
  T: V1Times;
}
const ST = new WeakMap<SectionCtx, State>();

type Shot = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'S7';
function shotAt(T: V1Times, t: number): Shot {
  if (t < T.bigger2 - 0.1) return 'S1';
  if (t < T.bigger3 - 0.12) return 'S2';
  if (t < T.howd - 0.08) return 'S3';
  if (t < T.count - 0.15) return 'S4';
  if (t < T.sharpen - 0.12) return 'S5';
  if (t < T.we2 - 0.1) return 'S6';
  return 'S7';
}

/** a point in the ship's frame (bow +x, waterline y 0) -> world, WITHOUT the swell (the ship group, not its hull) */
function shipToWorld(S: State, p: THREE.Vector3Like) {
  S.ship.group.updateMatrixWorld(true);
  return new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(S.ship.group.matrixWorld);
}

/** round 6 (`&r6shins=0` shows the before), 16:9: S5's read-along ("Count the warriors it could carry, / sister, we
 *  have more upon the sand") stands on the open sand under the tally board, right of the front warrior's feet and left
 *  of the board's stake (centred, it ran across his shins). `x`: the block's centre as a share of the frame's width;
 *  `scale`: a little smaller, so it still fits between his foot and the stake at the end of the push (38.0) */
const R6_SHINS = r6On('shins');
const S5_LYRIC = { x: 0.635, scale: 0.92 };
const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin); // the film's shared look (sweep 10): ../look.ts FILM_LOOK
    await codexReady();
    const cin = ctx.cin;
    const W = new PsShore(cin);
    ctx.group.add(W.group);
    const ship = new LatticeShip(cin);
    ctx.group.add(ship.group);
    // measure the hull in its own frame: stern rail to stem
    ship.update(0, { pos: new THREE.Vector3(), heading: 0, bob: 0 });
    const sternX = ship.anchor('stern').x;
    const stemX = ship.anchor('stem').x;
    const ruleLen = stemX - sternX;
    const b = new SegBuilder();
    dimensionLine(b, new THREE.Vector3(sternX, RULE_Y, COMPARE_Z + 0.5), new THREE.Vector3(stemX, RULE_Y, COMPARE_Z + 0.5), new THREE.Vector3(0, 1, 0), { step: RULE_STEP, tick: RULE_TICK, major: 5, kind: 0 });
    b.window(0, 0, 1);
    const rule = new LatticeLines(cin, b, { width: 1.5, intensity: 2.2, defocus: 0.3, blend: 'max' });
    ship.group.add(rule.mesh);
    // the comparison pieces live in the ship's frame (they ride its heading, not its swell)
    const canoe = canoeCard(cin);
    const temple = templeCard(cin);
    ship.group.add(canoe.root, temple.root);
    const fleet = Array.from({ length: 5 }, () => canoeCard(cin, { paddlers: 2, length: FLEET_STEP - 0.15 }));
    for (const f of fleet) ship.group.add(f.root);
    // the beach
    const skeptic = new CodexFigure(cin, 'skeptic').listen(voiceWords(ctx.clock, 'skeptic'));
    const lookout = new CodexFigure(cin, 'lookout').listen(voiceWords(ctx.clock, 'lookout'));
    const line = LINE_KINDS.map((k) => new CodexFigure(cin, k));
    for (const f of [skeptic, lookout, ...line]) ctx.group.add(f.root);
    for (const text of [LINES_V1[2], LINES_V1[3]]) {
      const words = lineWords(ctx, 'v1', text);
      const L = ctx.clock.linesIn('v1').find((l) => l.words[0]?.t0 === words[0]);
      if (words.length && L) skeptic.speak(words[0], L.t1, { words });
    }
    const board = tallyBoard(cin);
    board.group.position.copy(BOARD_AT);
    board.group.rotation.y = BOARD_YAW;
    ctx.group.add(board.group);
    ST.set(ctx, { W, ship, rule, ruleLen, sternX, canoe, temple, fleet, skeptic, lookout, line, board, T: v1Times(ctx) });
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    lensPlanes(ctx.cin, LENS.shoreFar); // round 9 `far`: this section's planes, whatever drew before (look.ts LENS)
    const S = ST.get(ctx)!;
    const T = S.T;
    const cin = ctx.cin;
    const P = cin.portrait;
    const k = P ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const atSea = shot === 'S1' || shot === 'S2' || shot === 'S3' || shot === 'S4';

    // ---- the ship
    const cons = shot === 'S4' ? lerp(0.2, 1, smooth(seg(t, T.howd - 0.1, T.build))) : shot === 'S1' || shot === 'S2' || shot === 'S3' ? 0.2 : 0.45;
    const glow = shot === 'S4' ? lerp(COMPARE_GLOW, S4_GLOW, smooth(seg(t, T.howd - 0.1, T.build + 0.3))) : shot === 'S1' || shot === 'S2' ? lerp(1, COMPARE_GLOW, smooth(seg(t, T.war - 0.3, T.canoe))) : shot === 'S3' ? COMPARE_GLOW : 1;
    const far = shot === 'S4' ? smooth(seg(t, T.howd - FAR_LEAD, T.build)) : 0;
    S.ship.update(t, { draw: 1, glow, construction: cons, farConstruction: far, pos: SHIP_AT, heading: SHIP_HEADING, light: 1, bob: shot === 'S3' ? 0.4 : 1 });

    // ---- S1: the canoe springs up in front of the hull, stern to stern; the rule draws
    const cUp = easeOutBack(seg(t, T.canoe - CANOE_LEAD, T.canoe + 0.15), 1.2);
    const cDown = smooth(seg(t, T.bigger2 - 0.05, T.bigger2 + 0.4));
    const canoeTilt = lerp(-Math.PI / 2, 0, clamp01(cUp)) + (cUp > 1 ? (1 - cUp) * 0.5 : 0) - cDown * (Math.PI / 2);
    S.canoe.set({ pos: { x: S.sternX + 7, y: COMPARE_Y, z: COMPARE_Z }, tilt: canoeTilt, draw: smooth(seg(t, T.war, T.canoe + 0.3)), lift2: COMPARE_LIFT, show: shot === 'S1' || shot === 'S2' ? (cDown < 0.99 ? 1 : 0) : 0 });
    const tUp = easeOutBack(seg(t, T.temple - TEMPLE_LEAD, T.temple + 0.25), 1.15);
    const s3At = T.bigger3 - 0.12;
    const tDown = TEMPLE_FOLD_ON ? smooth(seg(t, s3At - TEMPLE_FOLD, s3At)) : 0;
    S.temple.set({ pos: { x: S.sternX + 10, y: COMPARE_Y - 0.6, z: COMPARE_Z }, tilt: lerp(-Math.PI / 2, 0, clamp01(tUp)) + (tUp > 1 ? (1 - tUp) * 0.4 : 0) - tDown * (Math.PI / 2), scale: TEMPLE_SCALE, draw: smooth(seg(t, T.temple - 0.1, T.wall + 0.2)), lift2: COMPARE_LIFT, show: shot === 'S2' && tUp > 0 ? 1 : 0 });
    S.rule.set({ draw: smooth(seg(t, T.canoe, T.canoe + RULE_DRAW)), glow: 1 });
    S.rule.mesh.visible = shot === 'S1' || shot === 'S2' || shot === 'S3';

    // ---- S3: five of our canoes spring up end to end along the rule
    const fleetT = [...FLEET_WORDS.map((w) => T[w]), T.ours + FLEET_EXTRA[0], T.ours + FLEET_EXTRA[1]];
    S.fleet.forEach((f, i) => {
      const u = easeOutBack(seg(t, fleetT[i] - 0.25, fleetT[i] + 0.1), 1.3);
      f.set({ pos: { x: S.sternX + FLEET_STEP * (i + 0.5), y: COMPARE_Y, z: COMPARE_Z + 0.2 }, tilt: lerp(-Math.PI / 2, 0, clamp01(u)) + (u > 1 ? (1 - u) * 0.5 : 0), draw: smooth(seg(t, fleetT[i] - 0.1, fleetT[i] + 0.35)), lift2: COMPARE_LIFT, show: shot === 'S3' && u > 0 ? 1 : 0 });
    });

    // ---- the beach: the skeptic, the lookout, the warriors, the board
    const onBeach = !atSea;
    const linePos = (i: number) => (P && shot === 'S5' && i === S5_P_CLEAR.slot ? SHORE.slots.line[i].clone().add(S5_P_CLEAR.off) : SHORE.slots.line[i]);
    S.line.forEach((f, i) => f.pose({ ...FIGURE_POSES.idle, t, pos: linePos(i), face: LINE_FACE[i], lean: 0.02 * Math.sin(i * 2.1), show: onBeach ? 1 : 0 }));
    S.lookout.pose({ ...FIGURE_POSES.idle, t, pos: LOOKOUT_AT, face: 1, head: 0.04, arm: [0.2, 0.6], show: onBeach ? 1 : 0 });
    if (shot === 'S5') {
      // counting: the near hand points at the board and ticks off each flag with a small dip as it pops; on "sister" his
      // chin lifts to her (S5_ARM, S5_SISTER_LIFT)
      const A = S5_ARM;
      const reach = easeInOutCubic(seg(t, T.warriors - A.reachLead, T.warriors - A.reachLead + A.reach));
      const along = smooth(seg(t, T.warriors, T.carryEnd));
      const flags = tallyTimes(T).r1;
      const taps = flags.reduce((a, f) => a + accent(t - (f - TALLY.lead - A.tapRise * 0.5), A.tapRise), 0);
      const relax = smooth(seg(t, T.sister, T.sister + A.relax));
      const point = lerp(A.point, A.pointEnd, along) - A.tap * Math.min(1.2, taps);
      const arm0 = lerp(lerp(A.rest, point, reach), A.relaxed, relax);
      const lift = accent(t - (T.sister - S5_SISTER_LIFT.lead), S5_SISTER_LIFT.rise) * S5_SISTER_LIFT.amt;
      S.skeptic.pose({ ...FIGURE_POSES.idle, t, pos: SKEPTIC_AT, face: 1, arm: [arm0, 0.4], head: -0.06 - lift, backArm: [0.15, 0.3] });
    } else if (shot === 'S6') {
      const glintAt = seg(t, T.sharpen - 0.05, T.obsidianEnd + 0.15);
      // the shield set down behind him, out of the blade's way
      S.skeptic.pose({ ...FIGURE_POSES.idle, t, pos: SKEPTIC_AT, face: 1, backArmTo: S6_POSE.backArmTo, grip: S6_POSE.grip, arm: [0.2, 0.4], head: -0.1, glint: GLINT, glintAt, shieldPlant: 1, shieldAt: SKEPTIC_AT.clone().add(new THREE.Vector3(-0.7, 0, -0.4)) });
    } else if (shot === 'S7') {
      const plant = smooth(seg(t, T.meet - 0.1, T.land));
      S.skeptic.pose({ ...FIGURE_POSES.plant, t, pos: S7_SKEPTIC, face: 1, lean: lerp(0.05, 0.22, plant) - smooth(seg(t, T.land + 0.1, T.landEnd + 0.3)) * 0.2, shieldPlant: plant, shieldAt: S7_SHIELD, backArm: [0.4 + plant * 0.4, 0.5], head: lerp(0, 0.1, plant) - accent(t - (T.land - S7_LAND_LIFT.lead), S7_LAND_LIFT.rise) * S7_LAND_LIFT.amt });
    } else S.skeptic.pose({ ...FIGURE_POSES.idle, t, pos: SKEPTIC_AT, face: 1, show: 0 });
    S.board.set(t, T, onBeach && (shot === 'S5' || shot === 'S6' || shot === 'S7'));
    // while he counts, his firelit shadow would fall across the board (a face-like blot): keep the board clean
    // (only the paper parts: the speech scroll and the contact shadow must never cast)
    const cast = shot !== 'S5';
    for (const m of Object.values(S.skeptic.piece.meshes)) m.castShadow = cast;

    // ---- camera
    if (shot === 'S1' || shot === 'S2') {
      const aim = shipToWorld(S, S1_AIM);
      const c = S1_CAM[k];
      const pos = c.pos.clone();
      const fov = shot === 'S1' ? c.fov : lerp(c.fov, S2_FOV[k], easeInOutCubic(seg(t, T.bigger2 - 0.1, T.temple + 0.4)));
      // a slow drift along the hull
      aim.x += lerp(-1.5, 1.5, seg(t, T.its - 0.2, T.howd));
      cin.shot(pos, aim, { fov, aperture: 0.05, focus: pos.distanceTo(aim) });
    } else if (shot === 'S3') {
      // the same long lens, still drifting along the hull, a touch closer
      const aim = shipToWorld(S, S1_AIM);
      const c = S1_CAM[k];
      const pos = c.pos.clone();
      aim.x += lerp(-1.5, 1.5, seg(t, T.its - 0.2, T.howd));
      if (P) {
        // the tall frame: in on the row of canoes, the hull's ends just in frame
        const row = shipToWorld(S, new THREE.Vector3(S.sternX + FLEET_STEP * 2.6, S3_P.aimY, COMPARE_Z));
        const u = minJerk(seg(t, T[S3_P_ZOOM.from] - 0.12, T[S3_P_ZOOM.to] - 0.08));
        cin.shot(pos, aim.lerp(row, u), { fov: lerp(S2_FOV.p, S3_P.fov, u), aperture: 0.05, focus: pos.distanceTo(row) });
      } else cin.shot(pos, aim, { fov: lerp(S2_FOV[k], c.fov, easeInOutCubic(seg(t, T.bigger3 - 0.12, T.fleet))), aperture: 0.05, focus: pos.distanceTo(aim) });
    } else if (shot === 'S4') {
      const c = S4_CAM[k];
      const u = easeInOutCubic(seg(t, T.howd - 0.08, T.count - 0.15));
      const pos = shipToWorld(S, c.a.clone().lerp(c.b, u));
      const aim = shipToWorld(S, S4_AIM);
      cin.shot(pos, aim, { fov: c.fov, aperture: 0.04, focus: pos.distanceTo(aim) });
    } else if (shot === 'S5') {
      const c = S5_CAM[k];
      const u = easeInOutCubic(seg(t, T.we - 0.35, T.sand));
      const pos = c.a.clone().lerp(c.b, u);
      const aim = c.aimA.clone().lerp(c.aimB, u);
      // focus on the skeptic and the board, then racks to the warriors on "more upon the sand"
      const rack = smooth(seg(t, T.more, T.sand));
      const focus = lerp(pos.distanceTo(SKEPTIC_AT.clone().setY(1.3)), pos.distanceTo(SHORE.slots.you.clone().setY(1.3)), rack * 0.7);
      cin.shot(pos, aim, { fov: c.fov, aperture: 0.007, focus });
    } else if (shot === 'S6') {
      const c = S6_CAM[k];
      const u = easeInOutCubic(seg(t, T.sharpen - 0.12, T.we2));
      const mid = S.skeptic.bladeWorld(lerp(c.from, c.to, u));
      const pos = mid.clone().add(c.off);
      cin.shot(pos, mid, { fov: c.fov, aperture: 0.0035, focus: pos.distanceTo(mid) });
    } else {
      const c = S7_CAM[k];
      // the shield lands: one small dip that eases in and settles (S7_LAND_DIP)
      const kick = accent(t - (T.land - S7_LAND_DIP.lead), S7_LAND_DIP.rise);
      const pos = c.pos.clone().add(new THREE.Vector3(0, -kick * S7_LAND_DIP.amt, 0));
      const focus = pos.distanceTo(S7_SHIELD.clone().setY(0.4));
      cin.shot(pos, c.aim, { fov: S7_FOV[k], aperture: 0.006, focus });
    }

    // ---- the world
    S.W.update(cin, { t, ship: S.ship.lightInfo(), sparks: atSea ? 0 : 1, smoke: atSea ? 0.3 : 1 });
    gradeShore(cin);
    if (atSea) {
      cin.grade.bloom += 0.08;
      cin.grade.vignette = 0.55;
    }
    if (shot === 'S6') cin.grade.bloom += 0.1;
  },

  hud(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const T = S.T;
    const cin = ctx.cin;
    const shot = shotAt(T, t);
    if (shot === 'S1' || shot === 'S2' || shot === 'S3') {
      S.ship.drawGlow(cin, 1);
      S.rule.drawGlow(cin, 0.6);
    } else if (shot === 'S4') {
      S.ship.drawGlow(cin, 1.3);
    } else if (shot === 'S5' || shot === 'S6' || shot === 'S7') {
      if (shot === 'S6') lyricScrim(cin.hud, cin.W, cin.H, S6_SCRIM.from, S6_SCRIM.alpha);
      if ((shot === 'S6' || shot === 'S7') && OBSIDIAN_TAG) {
        // S6's macro from "obsidian", then S7's wide (the whole sword) until just before the cut out of v1
        const o = OBSIDIAN_TAG;
        const P = cin.portrait;
        const end = T.end;
        const a = smooth(seg(t, T.obsidian + o.in, T.obsidian + o.in + o.fade)) * (1 - smooth(seg(t, end - o.out - o.fade, end - o.out)));
        const at = o[shot];
        const q = cin.project(S.skeptic.bladeWorld(at.u));
        const [lx, ly] = P ? at.p : at.l;
        if (q.visible) callout(cin.hud, q.x, q.y, 22, q.x + lx, q.y + ly, V1.obsidian.label, V1.obsidian.sub, a, PS.lattice, P ? o.k.p : o.k.l);
      }
      S.board.hud(cin, t, T, shot);
    }
    if (shot === 'S7') S.ship.drawGlow(cin, 0.8);
  },

  shutter: (ctx, t) => {
    const S = ST.get(ctx);
    if (!S) return 0.5;
    const s = shotAt(S.T, t);
    return s === 'S3' || s === 'S4' ? 0.35 : 0.5;
  },

  samples: (ctx, t) => {
    const S = ST.get(ctx);
    if (!S) return 8;
    const s = shotAt(S.T, t);
    return s === 'S6' ? 14 : 10;
  },

  lyrics(ctx, t): LyricLook {
    const S = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!S) return { ...VOICES };
    const s = shotAt(S.T, t);
    if (s === 'S5') return { ...VOICES, place: P ? 0.86 : 0.88, width: P ? 0.9 : 0.8, ...(P || !R6_SHINS ? {} : S5_LYRIC) };
    if (s === 'S6') return { ...VOICES, place: P ? 0.86 : 0.86 };
    return { ...VOICES, place: P ? 0.84 : 0.86 };
  },
};
export default section;
void PS;
void glyphCard;
void TALLY;
void readout;
