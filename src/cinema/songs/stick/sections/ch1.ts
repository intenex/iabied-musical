import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, hit } from '../../../kit/anim.ts';
import { LatticeShip } from '../../../heroes/ps-ship.ts';
import { StickSet, AllowedCards, stickArrival, type StickSpec } from '../../../heroes/ps-stick.ts';
import { SegBuilder, LatticeLines } from '../../../heroes/ps-lattice.ts';
import { CodexFigure, FIGURE_POSES, codexReady, type FigurePose } from '../../../heroes/ps-codex.ts';
import { PsShore, gradeShore } from '../../../heroes/ps-shore.ts';
import { VOICES, layFilmLook, r3On, r4On, r6On, r9On, LENS, lensPlanes } from '../look.ts';
import { PS } from '../palette.ts';
import { ch1Times, type Ch1Times } from './ch1-time.ts';
import { PLACES, SHIP_AT, SHIP_HEADING, SHIP_GLOW, SHIP_LIGHT, turnTo, MOCK_CAM } from './pre-set.ts';
import { voiceWords } from './talk.ts';
import { laughAt } from './laugh.ts';
import { P9_SKY, P9_SKY_V } from './pre.ts';
import { curve, minJerk } from '../../../kit/motion.ts';
import { dip, type Dip } from './kick.ts';

/**
 * CHORUS 1 (builder B) · 66.2–91.4 · "Point a stick (and you fall)".
 * Book: Ch. 6, the Aztec parable ("Maybe they simply point a long stick at us,
 * and we fall over dead") and the gameboard ladder's last rung ("taken aback
 * by developments we didn't know were allowed … 'how was that allowed?' if you
 * lived long enough to express your shock"). The stick is sober and total: a
 * ruled line of light from the dark, and a codex figure's ink simply stops
 * being drawn. No blood, no smoke; the horror is how easy it looks.
 *
 * Shots (each cuts at its first word, minus CUT_LEAD):
 *   S0 MOCK       66.2–67.0  the skeptic still laughing, wagging his driftwood stick ("Point a")
 *   S1 FIRST      "stick" 66.98: HARD CUT WIDE. From the ship in the dark, one ruled line reaches a
 *                 warrior at the circle's edge; "(and you fall)": the camera closes on him as his ink
 *                 un-draws and the blank paper shape tips into the sand
 *   S2 SECOND     "Point a stick (and you're gone)": a second line from another dark angle (inland, high),
 *                 another warrior
 *   S3 THE GAME   "You didn't know it was allowed / the game was on": the skeptic at the waterline, blade
 *                 raised at the ship, ready for the fight he understands; behind him lines rule themselves
 *                 silently out of the inland dark and warriors go blank; on "game" a lattice game board
 *                 rules itself across the sand under everyone's feet
 *   S4 ALLOWED    "How was that allowed?" ×2: the question on codex glyph-cards (heroes/ps-stick.ts
 *                 AllowedCards): the cards stand up word by word on the quick line; on the held line a
 *                 lattice line strikes each word as it is sung
 *   S5 DODGE      "You can't dodge what you don't understand": a warrior leaps on "dodge"; the line meets him
 *                 in the air anyway (light doesn't care how fast you jump); his ink un-draws, he falls blank
 *   S6 SHRINK     "How was that allowed?": crane up; the lit circle shrinks and the fire gutters, blank
 *                 shapes lie on the sand, the skeptic still faces the sea, the ship glows in the dark
 *
 * Words: copy.ts CH1 (+ B_STICK). Times: ch1-time.ts. Places: pre-set.ts. Edit map: ../EDIT.md (B block).
 */

// ---------------------------------------------------------------- tuning
/** each shot cuts this long before its first word */
const CUT_LEAD = 0.1;
/** S1 cuts this long before "stick" (the downbeat) */
const S1_LEAD_R2 = 0.02;
/** round 3 (`&r3beam=0` shows the before): S1 cuts S1_LEAD before "stick" and its line leaves on the cut and crosses
 *  in S1_TRAVEL, so it lands on the word (it left on "stick" and took 0.34 s: it landed ten frames late, where
 *  choruses 2 and 3 land on the word) */
const BEAM_ON = r3On('beam');
const S1_LEAD = BEAM_ON ? 0.1 : S1_LEAD_R2;
const S1_TRAVEL = 0.18;
/** S1/S2: the line leaves on "stick" and takes this long to cross (s) */
const LINE_TRAVEL = 0.34;
/** S1/S2: the struck warrior holds his full ink (the line touching him) until "(and", then un-draws
 *  stroke by stroke, drains and tips, finishing this long before the next shot's cut */
const UNINK_END_LEAD = 0.06;
/** S1b/S2: the blank's topple (the last quarter of unInk) takes TIP_DUR s of that window, so it falls with weight and
 *  lands in shot a beat before the cut (sweep 7: it tipped in 0.27 s into a motion-blurred smear); the shots' shutter
 *  is TIP_SHUTTER of a frame (the film's 0.5 smeared the fall) */
const TIP_DUR = 0.5;
/** S1b: as the blank topples it turns on its feet by FALL_TURN rad (sign = which way across the frame), over the
 *  first FALL_TURN_SPAN of the topple, so it falls across the lens, not straight away from it (round 3,
 *  `&r3fall=0` shows the before) */
const FALL_TURN = 0.95;
const FALL_TURN_SPAN = 0.7;
const FALL_TURN_ON = r3On('fall');
/** S0 keeps P9's framing (the skeptic still laughing), so "Point a" and its dim pre-roll sit where "A stick!" did:
 *  in the sky by his head, not on his hip (P9_SKY / P9_SKY_V in pre.ts); S1's hard cut takes the line to its own place */
const S0_SKY_ON = r3On('preroll');
const TIP_SHUTTER = 0.3;
/** unInk over [a, b]: the erase and the drain (0 → 0.75) until TIP_DUR before b, then the topple (0.75 → 1) */
const unInkTip = (t: number, a: number, b: number) => {
  const m = Math.max(a + 0.01, b - TIP_DUR);
  return t < m ? 0.75 * seg(t, a, m) : 0.75 + 0.25 * seg(t, m, b);
};
/** the warriors this chorus strikes (feet, world): S1's w1 at the circle's edge, S2's w2, S3's three, S5's leaper */
const W_AT = {
  w1: new THREE.Vector3(-3.1, 0, -4.3),
  w2: new THREE.Vector3(2.9, 0, -3.9),
  w3: new THREE.Vector3(-0.4, 0, -3.7),
  w4: new THREE.Vector3(1.3, 0, -3.4),
  w5: new THREE.Vector3(4.4, 0, -2.4),
};
/** S2 moves the two nearest warriors out of the shore camera's way */
const W_AT_S2 = { ...W_AT, w4: new THREE.Vector3(0.6, 0, -2.4), w5: new THREE.Vector3(5.8, 0, 1.6) };
/** S1/S2: the lookout stands back on the land side of the fire while the warriors face the sea */
const LOOKOUT_S1 = new THREE.Vector3(-0.9, 0, 1.3);
/** round 4 (`&r4hit=0` shows the before), 9:16: chorus 1's first hit inside the phone frame. S1's wide stands 2.4 m
 *  further back and wider (`S1_CAM.port`; fov 66 keeps the moon whole at the left too), so the struck warrior (w1, with his flash) and the whole ship are
 *  both in: he stood on the left edge, the ship was cut in half by the right one */
const R4_HIT = r4On('hit');
/** S1: the wide camera [pos, target] (landscape / portrait), and where it ends after closing on w1 */
const S1_CAM = {
  land: { pos: new THREE.Vector3(4.6, 3.1, 8.6), tgt: new THREE.Vector3(1.6, 1.3, -6), fov: 38 },
  port: R4_HIT ? { pos: new THREE.Vector3(3.0, 3.8, 12.0), tgt: new THREE.Vector3(1.1, 2.75, -6), fov: 66 } : { pos: new THREE.Vector3(3.4, 3.6, 9.6), tgt: new THREE.Vector3(0.8, 2.6, -6), fov: 56 },
};
/** S1b: "(and you fall)": closer on the struck warrior from the land side, the sea and the line behind him; a slow push */
const S1B_CAM = {
  land: { pos: new THREE.Vector3(-1.2, 1.45, -0.2), push: new THREE.Vector3(-0.3, 0.0, -0.45), tgt: new THREE.Vector3(-3.0, 1.12, -4.3), fov: 38 },
  port: { pos: new THREE.Vector3(-1.15, 1.55, 0.6), push: new THREE.Vector3(-0.3, 0.0, -0.45), tgt: new THREE.Vector3(-3.05, 1.45, -4.3), fov: 52 },
};
/** S2: where the second line comes from (another dark angle: inland, high, left), and the camera along the shore */
const S2_FROM = new THREE.Vector3(-34, 26, 40);
const S2_CAM = {
  land: { pos: new THREE.Vector3(7.4, 1.3, -1.4), tgt: new THREE.Vector3(0.6, 1.5, -4.4), fov: 38 },
  port: { pos: new THREE.Vector3(8.2, 1.45, -1.0), tgt: new THREE.Vector3(2.4, 1.8, -4.2), fov: 52 },
};
/** S2: the camera's slow creep over the shot (m), eased from rest on the cut to rest before the next (round 3,
 *  mv-08g: a linear creep started and ended moving and never rested, 1.5 px/frame all shot) */
const S2_CREEP = new THREE.Vector3(-0.8, 0.1, 0.3);
/** S3: the camera on the shore line (looking -x: the sea is frame right), the warriors behind him, the inland dark */
const S3_CAM = { land: new THREE.Vector3(5.0, 1.25, -4.2), port: new THREE.Vector3(6.2, 1.35, -3.6) };
const S3_PLACES = {
  w3: new THREE.Vector3(-3.4, 0, -0.6),
  w4: new THREE.Vector3(-6.4, 0, 1.4),
  w5: new THREE.Vector3(-1.6, 0, -2.9),
};
/** S3: the lattice game board's brightness as it rules itself across the sand on "game" */
const BOARD_GLOW = 1.5;
/** S4: the cards' row (beside the fire, lit from the left by it) and the camera */
/** S4: how far the 16:9 camera pushes in over the shot (m; sweep 8: at -0.5 the row of cards ran up to both edges of the
 *  frame by the last "allowed", the ? against the edge) */
const CARDS_PUSH_L = -0.16;
/** round 4 (`&r4cards=0` shows the before), 9:16: the same for the phone: the camera pushes in CARDS_PUSH_P m (it was
 *  -0.5: by 79.3 THAT had lost its left border and ALLOWED? its right one) */
const CARDS_PUSH_P = r4On('cards') ? -0.1 : -0.5;
/** round 4, 9:16: and it stands 0.9 m further back along its own view, so the two rows keep a margin at both edges
 *  from the first card to the last (at 2.75, 3.3, 2.3 THAT and ALLOWED? touched the edges before the push began) */
const CARDS_CAM_P = r4On('cards') ? new THREE.Vector3(2.74, 3.8, 3.0) : new THREE.Vector3(2.75, 3.3, 2.3);
/** S4: the cards' paper colour, unlit (sweep 8: lit by the fire they washed out toward the left, HOW near the flames a
 *  pale orange on pale paper; the words must stay black ink) */
const CARDS_FLAT: [number, number, number] = [0.86, 0.76, 0.6];
const CARDS = { centre: new THREE.Vector3(2.8, 0, -1.6), size: 0.9, sizeP: 0.6, yaw: -0.12, cam: { land: new THREE.Vector3(2.4, 1.05, 3.4), port: CARDS_CAM_P } };
/** S4: each card starts standing up this long before its word on the quick line (it's upright by the word) */
const CARD_RISE_LEAD = 0.34;
/** S5: the leaper's place, his leap (m), where the line comes from */
const LEAPER_AT = new THREE.Vector3(2.4, 0, -4.0);
const LEAP_HEIGHT = 0.75;
/** S5: the pose blends into the dodge from this long before the take-off to this long after it, with a lean
 *  forward (rad) of anticipation just before he springs */
const LEAP_BLEND: [number, number] = [0.18, 0.12];
const LEAP_ANTIC = 0.12;
/** S5: the camera's dip when the line meets him (m, lead and rise s; smaller than the other impacts: a close shot) */
const S5_DIP: Dip = { amt: 0.006, lead: 0.02, rise: 0.12 };
/** S5: how far he flies (m) before the line meets him */
const LEAP_DIST = 1.2;
/** S5: the camera pans after him on its own eased move (a min-jerk from this long before "dodge" to this long after
 *  "what", covering S5_PAN_FOLLOW of his drift across the ground), so it never jolts into motion with his push-off
 *  (it followed his position exactly: a one-frame 0 -> 14 px start at the take-off) */
const S5_PAN: [number, number] = [0.15, 0.65];
const S5_PAN_FOLLOW = { l: 0.35, p: 0.8 };
/** S5: he leaps AWAY from the line and from the skeptic (sweep 8: he leapt left, into the line, and on screen his knee and
 *  foot landed on the skeptic's head and shield for a second). `aim` shifts the framing (m, world x) so the skeptic stays
 *  in the 16:9 frame at the left, the ship between them; `drift` the camera's slow travel over the shot (m, world x) */
const S5_FRAME = { aim: { l: -0.5, p: 0 }, drift: { l: 0.1, p: 0.2 } };
const S5_FROM = new THREE.Vector3(-46, 12, -60);
/** S5: the line holds on him while his ink drains and has retracted into him (over S5_LINE_FADE s) by S5_LINE_OUT s
 *  before his fall starts (T.understand - 0.2), as S1b's and S2's do before their blanks topple. With a fixed 1.4 s
 *  hold it was still full length when he dropped, aimed at the air where his chest had been (sweep 7, after the
 *  ruled-line clamp) */
const S5_LINE_OUT = 0.05;
const S5_LINE_FADE = 0.35;
/** S6: the gutter by the end, and the crane [from, to] */
const S6 = { land: { from: new THREE.Vector3(4, 3.5, 10), to: new THREE.Vector3(3, 8.5, 10.5), fov: 40 }, port: { from: new THREE.Vector3(3, 5, 12), to: new THREE.Vector3(2.5, 10, 12), fov: 54 } };
/** round 4 (`&r4pull=0` shows the before): the pull-back keeps the ship. The crane rises less and pulls back as it
 *  rises (`from`, `to`), its aim (`aim` [from, to], on the sand) holds the horizon inside the frame's top with the whole
 *  ship under it and the fire above the read-along; in 9:16 the aim sits between the fire and the ship. It rose
 *  straight up looking down: the ship left by the top edge (16:9) or showed one corner (9:16).
 *  `FAR_SEA`: a wash of sea from the last paper row out to the horizon (`z0` to `z1`, `near` to `far` colour, rising
 *  `lift` m so it never fights the sea floor), so the sea meets the sky: from the crane's height the unlit sea floor
 *  past the last row lay as a black bar under the sky. It shows in S6 only */
const R4_PULL = r4On('pull');
const S6_R4 = {
  land: { from: new THREE.Vector3(4, 3.5, 10), to: new THREE.Vector3(3, 6.5, 16), aim: [new THREE.Vector3(-0.5, 0, -7), new THREE.Vector3(-0.5, 0, -11)], fov: 40 },
  // (9:16 starts 3 m further back at fov 58: at 12 m and 54 the lookout stood cut by the left edge for the first two seconds)
  port: { from: new THREE.Vector3(3, 5, 15), to: new THREE.Vector3(2.5, 8.5, 17), aim: [new THREE.Vector3(1.6, 0, -5), new THREE.Vector3(1.8, 0, -9.2)], fov: 58 },
};
/** round 6 (`&r6sand=0` shows the before): the pull-back's sand. Outside the fire's pool the beach was black (over half
 *  of the 9:16 frame), so the shrinking circle shrank into nothing. A cool moon from the sea (`dir`, world: -z is the
 *  sea; low, so it rakes the creases and throws each fallen blank's and each figure's shadow toward the lens) lights
 *  the sand from `k[0]` at the cut to `k[1]` at the end of the crane: the warm pool shrinks, the cold beach stays.
 *  `box`: its shadow frustum's half-size (m), centred on `at`. On in S6 only */
const R6_SAND = r6On('sand');
const S6_MOON = { k: [0.85, 1.35], dir: new THREE.Vector3(-0.42, 0.3, -1), at: new THREE.Vector3(0, 0, 2), box: 14 };
const FAR_SEA = { z0: -118, z1: -1560, near: '#0B1430', far: '#16265A', lift: 3, width: 3200 };
/** S6: which way each fallen blank lies on the sand (world xz, the way its head points from its feet). Across the
 *  crane's view, so from above they read as bodies lying where they fell, at a few angles, clear of each other, the
 *  lookout and the waterline (sweep 7: they tipped away from the camera, so from the crane, high above, a blank lying
 *  face up read as a grey figure standing with its weapon) */
const S6_FALL: Record<'w1' | 'w2' | 'w3' | 'w4' | 'w5', [number, number]> = { w1: [-1, 0.1], w2: [1, 0.15], w3: [-0.95, 0.32], w4: [0.7, 0.7], w5: [0.8, 0.6] };
/** S1/S2: the camera's one soft dip as each line strikes (m, lead and rise s; kick.ts dip(): it was a handheld
 *  shake() that wobbled the wide for half a second); S4: one dip as the last card lands on "allowed?" (not one per card) */
const IMPACT_DIP: Dip = { amt: 0.015, lead: 0.02, rise: 0.12 };
const S4_DIP: Dip = { amt: 0.008, lead: 0.02, rise: 0.12 };
/** exposure per shot */
const EXPOSURE: Record<Shot, number> = { S0: 1.05, S1: 1.05, S1b: 1.05, S2: 1.05, S3: 1.05, S4: 1.0, S5: 1.05, S6: 1.1 };
/** read-along placement per shot: [landscape, portrait] (fraction of frame height) */
/** round 4 (`&r4moon=0` shows the before), 9:16: "(and you fall)" sits under the moon in open sky (S1B_SKY_P); at 0.14
 *  it was printed across the moon, its pad dimming the disc. S2's line keeps the same place, so the hand-over on the
 *  cut stays in place (with S2 left at 0.14 the next "Point a stick" blurred in a few frames late) */
const S1B_SKY_P = r4On('moon') ? 0.215 : 0.14;
const LYRIC: Record<Shot, [number, number]> = { S0: [0.84, 0.8], S1: [0.84, 0.82], S1b: [0.17, S1B_SKY_P], S2: [0.17, S1B_SKY_P], S3: [0.86, 0.84], S4: [0.9, 0.9], S5: [0.84, 0.82], S6: [0.88, 0.88] };
/** round 9, 16:9 read-along places that graze a figure (`&r9<name>=0` shows LYRIC's place):
 *  `row` S3 "You didn't know the game was on": lower and further left, on the open sand under the struck warrior's
 *  feet and clear of the right warrior's shin (it lay across both);
 *  `dont` S5 "You can't dodge what you don't understand": a little higher, clear of the fallen card at the frame's foot */
const S3_ROW_L = { place: 0.92, x: 0.42 };
const S5_DONT_L = { place: 0.8 };
const R9_ROW = r9On('row');
const R9_DONT = r9On('dont');
/** the backing answers' size (the kit's echo is 0.66 of a lead line; this brings it up to phone size) */
const BACKING_SCALE = 1.8;
/** samples per sub-frame */
const SAMPLES = 9;

type Shot = 'S0' | 'S1' | 'S1b' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6';
interface Span {
  shot: Shot;
  t0: number;
  t1: number;
}

interface State {
  T: Ch1Times;
  spans: Span[];
  W: PsShore;
  ship: LatticeShip;
  sticks: StickSet;
  cards: AllowedCards;
  board: LatticeLines;
  skeptic: CodexFigure;
  lookout: CodexFigure;
  warriors: Record<string, CodexFigure>;
  specs: StickSpec[];
  farSea: THREE.Mesh;
  moonBack: THREE.DirectionalLight;
}
let S: State;
/** the laugh started in pre on "stick" of "A stick!" (laugh.ts); the take's time if the aligner loses it */
const LAUGH_FB = 65.6;
let LAUGH_T0 = LAUGH_FB;

function spans(T: Ch1Times): Span[] {
  const cut = (x: number) => x - CUT_LEAD;
  const list: [Shot, number][] = [
    ['S0', T.t0],
    ['S1', T.stick1 - S1_LEAD],
    ['S1b', cut(T.and1)],
    ['S2', cut(T.point2)],
    ['S3', cut(T.you1)],
    ['S4', cut(T.how1)],
    ['S5', cut(T.you3)],
    ['S6', cut(T.how3)],
  ];
  return list.map(([shot, t0], i) => ({ shot, t0, t1: i + 1 < list.length ? list[i + 1][1] : T.t1 }));
}
const shotAt = (t: number) => S.spans.find((s) => t >= s.t0 && t < s.t1) ?? S.spans[S.spans.length - 1];

/** the lattice game board that rules itself over the sand on "the game was on" */
function buildBoard() {
  const b = new SegBuilder();
  const N = 14;
  const cell = 1.4;
  const half = (N * cell) / 2;
  for (let i = 0; i <= N; i++) {
    const x = -half + i * cell;
    b.line(new THREE.Vector3(x, 0.03, -half), new THREE.Vector3(x, 0.03, half), { kind: 0, key: Math.abs(i - N / 2) });
    b.line(new THREE.Vector3(-half, 0.03, x), new THREE.Vector3(half, 0.03, x), { kind: 0, key: Math.abs(i - N / 2) + 0.5 });
  }
  b.window(0, 0, 1);
  return b;
}

const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin); // the film's shared look (sweep 10): ../look.ts FILM_LOOK
    await codexReady();
    const cin = ctx.cin;
    const T = ch1Times(ctx);
    LAUGH_T0 = ctx.clock.linesIn('pre').find((l) => /^A stick/.test(l.text))?.words[1]?.t0 ?? LAUGH_FB;
    const W = new PsShore(cin);
    const ship = new LatticeShip(cin);
    const sticks = new StickSet(cin, 12);
    const cards = new AllowedCards(cin, { lit: false, flat: CARDS_FLAT });
    await cards.ready;
    const board = new LatticeLines(cin, buildBoard(), { width: 1.2, intensity: 1.5 });
    board.mesh.position.set(-1, 0, -1);
    const skeptic = new CodexFigure(cin, 'skeptic').listen(voiceWords(ctx.clock, 'skeptic'));
    const lookout = new CodexFigure(cin, 'lookout').listen(voiceWords(ctx.clock, 'lookout'));
    const warriors: Record<string, CodexFigure> = {};
    for (const k of ['w1', 'w2', 'w3', 'w4', 'w5'] as const) warriors[k] = new CodexFigure(cin, k);
    skeptic.speak(T.t0 - 0.9, T.t0 + 0.3, { kind: 'laugh' });
    ctx.group.add(W.group, ship.group, sticks.group, cards.group, board.mesh, skeptic.root, lookout.root);
    for (const w of Object.values(warriors)) ctx.group.add(w.root);
    // round 4: the sea's wash from the last paper row to the horizon (S6 only; FAR_SEA)
    const fsG = new THREE.PlaneGeometry(FAR_SEA.width, FAR_SEA.z0 - FAR_SEA.z1, 1, 12).rotateX(-Math.PI / 2);
    {
      const pos = fsG.getAttribute('position');
      const col = new Float32Array(pos.count * 3);
      const cN = new THREE.Color(FAR_SEA.near);
      const cF = new THREE.Color(FAR_SEA.far);
      const half = (FAR_SEA.z0 - FAR_SEA.z1) / 2;
      for (let i = 0; i < pos.count; i++) {
        const v = (half - pos.getZ(i)) / (2 * half); // 0 at the near edge, 1 at the horizon
        pos.setY(i, FAR_SEA.lift * v);
        const c = cN.clone().lerp(cF, Math.sqrt(v));
        col.set([c.r, c.g, c.b], i * 3);
      }
      fsG.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    const farSea = new THREE.Mesh(fsG, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    farSea.position.set(0, -0.05, (FAR_SEA.z0 + FAR_SEA.z1) / 2);
    farSea.visible = false;
    ctx.group.add(farSea);
    // round 6: the moon from the sea on the pull-back's sand (S6 only; S6_MOON)
    const moonBack = new THREE.DirectionalLight(new THREE.Color(PS.moon), 0);
    moonBack.position.copy(S6_MOON.dir).normalize().multiplyScalar(40).add(S6_MOON.at);
    moonBack.target.position.copy(S6_MOON.at);
    moonBack.castShadow = true;
    moonBack.shadow.mapSize.set(2048, 2048);
    {
      const sc = moonBack.shadow.camera;
      sc.left = sc.bottom = -S6_MOON.box;
      sc.right = sc.top = S6_MOON.box;
      sc.near = 5;
      sc.far = 90;
    }
    moonBack.shadow.bias = -0.0008;
    moonBack.shadow.radius = 3;
    moonBack.visible = false;
    ctx.group.add(moonBack, moonBack.target);
    S = { T, spans: spans(T), W, ship, sticks, cards, board, skeptic, lookout, warriors, specs: [], farSea, moonBack };
  },

  update(ctx, sub) {
    lensPlanes(ctx.cin, LENS.shoreFar); // round 9 `far`: this section's planes, whatever drew before (look.ts LENS)
    const { cin } = ctx;
    const t = sub.t;
    const T = S.T;
    // the shot (and everything that switches with it) from the output frame's time, so a cut frame never
    // double-exposes two shots; all motion runs on the sub-frame time t (07-cinema.md "Rules of the house")
    const sp = shotAt(sub.frameT);
    const P = cin.portrait;
    gradeShore(cin, { exposure: EXPOSURE[sp.shot] });

    S.ship.update(t, { draw: 1, pos: SHIP_AT, heading: SHIP_HEADING, light: SHIP_LIGHT, construction: 0.18, glow: SHIP_GLOW * (sp.shot === 'S0' ? 0.5 : 1) });

    const specs: StickSpec[] = [];
    const Wr = S.warriors;
    for (const w of Object.values(Wr)) w.pose({ t, show: 0 });
    S.skeptic.pose({ t, show: 0 });
    S.lookout.pose({ t, show: 0 });
    S.cards.update(t, { hits: [Infinity, Infinity, Infinity, Infinity], layout: { centre: CARDS.centre }, show: Infinity });
    S.board.set({ draw: 0 });

    // pose a figure as a cut-out turned to the camera, looking toward `look`
    const fig = (f: CodexFigure, pos: THREE.Vector3, cam: THREE.Vector3, look: THREE.Vector3, extra: Partial<FigurePose> = {}) =>
      f.pose({ ...FIGURE_POSES.idle, t, pos, ...turnTo(pos, cam, look), lift2: 0.04, ...extra });
    const sea = (p: THREE.Vector3) => p.clone().add(new THREE.Vector3(0, 0, -20));

    // the strikes of S1 / S2 (their blanks stay down for the rest of the chorus)
    const strike1: StickSpec = BEAM_ON
      ? { from: S.ship.anchor('gunport', 2), to: W_AT.w1.clone().add(new THREE.Vector3(0, 1.2, 0)), t0: T.stick1 - S1_LEAD, dur: S1_TRAVEL, hold: 1.2 + LINE_TRAVEL - S1_TRAVEL + S1_LEAD, fade: 0.4, ticks: 2.4 }
      : { from: S.ship.anchor('gunport', 2), to: W_AT.w1.clone().add(new THREE.Vector3(0, 1.2, 0)), t0: T.stick1, dur: LINE_TRAVEL, hold: 1.2, fade: 0.4, ticks: 2.4 };
    const strike2: StickSpec = { from: S2_FROM, to: W_AT.w2.clone().add(new THREE.Vector3(0, 1.2, 0)), t0: T.stick2, dur: LINE_TRAVEL, hold: 1.2, fade: 0.4, ticks: 1.6 };
    const un1 = unInkTip(t, T.and1, T.point2 - CUT_LEAD - UNINK_END_LEAD);
    const un2 = unInkTip(t, T.and2, T.you1 - CUT_LEAD - UNINK_END_LEAD);
    let fire = 1;
    let gutter = 0;
    let cam = new THREE.Vector3();

    if (sp.shot === 'S0') {
      // the skeptic laughing, wagging the driftwood stick at her (same set-up as pre's last shot)
      const C = P ? MOCK_CAM.port : MOCK_CAM.land;
      cam = C.pos.clone();
      cin.shot(cam, C.tgt, { fov: C.fov, aperture: 0.016 });
      // the same laugh as pre's last shot, carried across the cut (laugh.ts, from the "stick" of "A stick!")
      const L = laughAt(t, LAUGH_T0);
      fig(S.skeptic, PLACES.skeptic, cam, PLACES.lookout, { hold: 'stick', arm: [1.25 + L.arm, 0.15], backArm: [-0.1, 0.4], head: -0.18 + L.head, lean: -0.04 + L.lean });
      fig(S.lookout, PLACES.lookout, cam, PLACES.skeptic, { head: 0.1 });
    } else if (sp.shot === 'S1' || sp.shot === 'S1b') {
      // S1 HARD CUT WIDE: the circle, the warriors at its edge, the ship in the dark; one ruled line.
      // S1b "(and you fall)": closer on him as his ink stops being drawn
      const arrive = stickArrival(strike1);
      if (sp.shot === 'S1') {
        const C = P ? S1_CAM.port : S1_CAM.land;
        const drift = easeInOutCubic(seg(t, sp.t0, sp.t1 + 0.5));
        cam = C.pos.clone().add(new THREE.Vector3(-0.4, -0.2, -0.6).multiplyScalar(drift)).add(dip(t, arrive, IMPACT_DIP));
        cin.shot(cam, C.tgt, { fov: C.fov, aperture: 0.012, focus: cam.distanceTo(W_AT.w1) });
      } else {
        const C = P ? S1B_CAM.port : S1B_CAM.land;
        cam = C.pos.clone().add(C.push.clone().multiplyScalar(easeInOutCubic(seg(t, sp.t0, sp.t1))));
        cin.shot(cam, C.tgt, { fov: C.fov, aperture: 0.012, focus: cam.distanceTo(W_AT.w1) });
      }
      // S1b: the blank turns a little on its feet as it goes over, so the fall reads across the frame (round 3: it
      // faced the lens square and fell straight away from it, so it only shortened, a telescope, not a fall)
      const turn1 = sp.shot === 'S1b' && FALL_TURN_ON ? FALL_TURN * smooth(seg(un1, 0.75, 0.75 + 0.25 * FALL_TURN_SPAN)) : 0;
      for (const k of ['w1', 'w2', 'w3', 'w4', 'w5'] as const)
        fig(Wr[k], W_AT[k], cam, sea(W_AT[k]), {
          unInk: k === 'w1' ? un1 : 0,
          ...(k === 'w5' ? FIGURE_POSES.scan : {}),
          ...(k === 'w1' && turn1 ? { yaw: turnTo(W_AT.w1, cam, sea(W_AT.w1)).yaw + turn1 } : {}),
        });
      fig(S.skeptic, PLACES.skeptic, cam, sea(PLACES.skeptic), { ...FIGURE_POSES.ready });
      fig(S.lookout, LOOKOUT_S1, cam, sea(LOOKOUT_S1), { ...FIGURE_POSES.point });
      specs.push(strike1);
    } else if (sp.shot === 'S2') {
      // along the shore; the second line drops in from the inland dark, high on the left
      const C = P ? S2_CAM.port : S2_CAM.land;
      cam = C.pos.clone().addScaledVector(S2_CREEP, minJerk(seg(t, sp.t0, sp.t1)));
      cam.add(dip(t, stickArrival(strike2), IMPACT_DIP));
      cin.shot(cam, C.tgt, { fov: C.fov, aperture: 0.014, focus: cam.distanceTo(W_AT_S2.w2) });
      for (const k of ['w1', 'w2', 'w3', 'w4', 'w5'] as const) fig(Wr[k], W_AT_S2[k], cam, sea(W_AT_S2[k]), { unInk: k === 'w1' ? 1 : k === 'w2' ? un2 : 0 });
      fig(S.skeptic, PLACES.skeptic, cam, sea(PLACES.skeptic), { ...FIGURE_POSES.ready });
      fig(S.lookout, LOOKOUT_S1, cam, sea(LOOKOUT_S1), { ...FIGURE_POSES.point });
      specs.push(strike2);
    } else if (sp.shot === 'S3') {
      // the skeptic at the waterline, blade up at the ship (the sea frame right); behind him, up the beach,
      // lines rule themselves out of the inland dark and warriors go blank; he never turns
      const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
      cam = (P ? S3_CAM.port : S3_CAM.land).clone().add(new THREE.Vector3(-0.5, 0.15, 0).multiplyScalar(u));
      const look = PLACES.water.clone().add(new THREE.Vector3(0, 1.3, P ? 0.9 : 1.6));
      const rack = smooth(seg(t, T.allowed1 - 0.1, T.allowed1 + 0.5)) * (1 - smooth(seg(t, T.you2, T.you2 + 0.4)));
      cin.shot(cam, look, { fov: P ? 46 : 34, aperture: 0.022, focus: lerp(cam.distanceTo(PLACES.water), cam.distanceTo(S3_PLACES.w3), rack) });
      const glintAt = 0.5 + 0.45 * Math.sin(t * 1.3);
      fig(S.skeptic, PLACES.water, cam, sea(PLACES.water), { ...FIGURE_POSES.ready, glint: 0.8, glintAt });
      const silent: [keyof typeof S3_PLACES, number, THREE.Vector3][] = [
        ['w3', T.know1 + 0.05, new THREE.Vector3(-30, 16, 70)],
        ['w4', T.allowed1 + 0.35, new THREE.Vector3(20, 22, 80)],
        ['w5', T.know2 - 0.15, new THREE.Vector3(-50, 12, 40)],
      ];
      for (const [k, tt, off] of silent) {
        const pos = S3_PLACES[k];
        const target = pos.clone().add(new THREE.Vector3(0, 1.2, 0));
        specs.push({ from: target.clone().add(off), to: target, t0: tt - 0.3, dur: 0.3, hold: 0.8, fade: 0.3, ticks: 1.8, glow: 0.9 });
        fig(Wr[k], pos, cam, sea(pos), { unInk: smooth(seg(t, tt + 0.1, tt + 1.1)) });
      }
      S.board.set({ draw: smooth(seg(t, T.game - 0.05, T.onEnd + 0.15)), glow: BOARD_GLOW });
    } else if (sp.shot === 'S4') {
      // HOW WAS THAT ALLOWED? on the cards beside the fire
      const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
      cam = (P ? CARDS.cam.port : CARDS.cam.land).clone().add(new THREE.Vector3(0, -0.1, P ? CARDS_PUSH_P : CARDS_PUSH_L).multiplyScalar(u));
      cam.add(dip(t, T.allowedQ2, S4_DIP));
      const look = CARDS.centre.clone().add(new THREE.Vector3(0, P ? 0.15 : 0.55, P ? -0.55 : 0));
      cin.shot(cam, look, { fov: P ? 50 : 38, aperture: 0.025 });
      fig(S.skeptic, PLACES.water, cam, sea(PLACES.water), { ...FIGURE_POSES.ready });
      // (w2's blank is left out of this one shot: it lies where the leaper now comes down, the two would make one heap)
      fig(Wr.w1, W_AT.w1, cam, sea(W_AT.w1), { unInk: 1 });
      S.cards.update(t, {
        hits: [T.how2, T.was2, T.that2, T.allowedQ2],
        shows: [T.how1, T.was1, T.that1, T.allowedQ1].map((x) => x - CARD_RISE_LEAD),
        layout: { centre: CARDS.centre, size: P ? CARDS.sizeP : CARDS.size, stack: P, yaw: CARDS.yaw },
        surface: 'sand',
        travel: 0.24,
        from: [0, 1, 2, 3].map((i) => CARDS.centre.clone().add(new THREE.Vector3(-9 + i * 5, 16, 5))),
      });
    } else if (sp.shot === 'S5') {
      // the leap: on "dodge" he springs; the line meets him in the air anyway
      const up = seg(t, T.dodge - 0.05, T.what + 0.05);
      // ballistic: fastest at the take-off, slowing to the top of the jump as the line meets him
      const arcY = (1 - (1 - up) * (1 - up)) * LEAP_HEIGHT;
      const strikeAt = T.what;
      const after = seg(t, strikeAt, T.understand + 0.2);
      const un = smooth(seg(t, strikeAt + 0.25, T.understand + 0.25));
      const fall = smooth(seg(t, T.understand - 0.2, T.understand + 0.5));
      const lift = arcY * (1 - fall) + 0.02 * Math.sin(after * 40) * (1 - after);
      // across the ground: the push off builds speed, he flies on at a steady pace, and after the line meets him
      // he drifts on and comes to rest (one smooth curve, no stop in mid-air)
      const hx = curve(t, [
        { t: T.dodge - 0.05, v: 0, d: 0 },
        { t: T.dodge + 0.07, v: 0.12 },
        { t: T.what + 0.05, v: LEAP_DIST },
        { t: T.understand + 0.2, v: LEAP_DIST + 0.2, d: 0 },
      ]);
      const base = LEAPER_AT.clone().add(new THREE.Vector3(hx, 0, 0));
      const panX = (P ? S5_FRAME.aim.p : S5_FRAME.aim.l) + (LEAP_DIST + 0.2) * (P ? S5_PAN_FOLLOW.p : S5_PAN_FOLLOW.l) * minJerk(seg(t, T.dodge - S5_PAN[0], T.what + S5_PAN[1]));
      cam = (P ? new THREE.Vector3(2.2, 1.4, 1.8) : new THREE.Vector3(1.6, 1.3, 0.8)).add(new THREE.Vector3(P ? S5_FRAME.drift.p : S5_FRAME.drift.l, 0.05, 0).multiplyScalar(minJerk(seg(t, sp.t0, sp.t1))));
      cam.add(dip(t, strikeAt, S5_DIP));
      // the camera tilts up with the leap smoothly (never with the impact's shudder)
      const look = LEAPER_AT.clone().add(new THREE.Vector3(panX, 1.1 + LEAP_HEIGHT * 0.5 * smooth(seg(t, T.dodge - 0.2, T.what + 0.25)) * (1 - fall), 0));
      cin.shot(cam, look, { fov: P ? 50 : 38, aperture: 0.015 });
      // the pose blends into the dodge through the take-off (an anticipating lean, then arms flung), never a snap
      const I = FIGURE_POSES.idle;
      const D = FIGURE_POSES.dodge;
      const kP = smooth(seg(t, T.dodge - 0.05 - LEAP_BLEND[0], T.dodge - 0.05 + LEAP_BLEND[1]));
      const antic = Math.sin(Math.PI * seg(t, T.dodge - 0.05 - LEAP_BLEND[0], T.dodge - 0.05)) * LEAP_ANTIC;
      const mix2 = (a: [number, number], b: [number, number]): [number, number] => [lerp(a[0], b[0], kP), lerp(a[1], b[1], kP)];
      fig(Wr.w5, base, cam, base.clone().add(new THREE.Vector3(-5, 0, 0)), {
        arm: mix2(I.arm as [number, number], D.arm as [number, number]),
        backArm: mix2(I.backArm as [number, number], D.backArm as [number, number]),
        lean: lerp(I.lean ?? 0, D.lean ?? 0, kP) + antic,
        head: lerp(I.head ?? 0, D.head ?? 0, kP),
        stride: I.stride,
        lift,
        leap: smooth(up) * (1 - fall),
        unInk: un,
      });
      const target = base.clone().add(new THREE.Vector3(0, 1.2 + lift, 0));
      const s5Hold = Math.max(0.3, T.understand - 0.2 - S5_LINE_OUT - S5_LINE_FADE - strikeAt);
      specs.push({ from: target.clone().add(S5_FROM), to: target, t0: strikeAt - 0.22, dur: 0.22, hold: s5Hold, fade: S5_LINE_FADE, ticks: 1.5 });
      fig(S.skeptic, PLACES.water, cam, sea(PLACES.water), { ...FIGURE_POSES.ready });
      for (const k of ['w1', 'w2'] as const) fig(Wr[k], W_AT[k], cam, sea(W_AT[k]), { unInk: 1 });
    } else {
      // S6: crane up; the circle shrinks and the fire gutters
      const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
      if (R4_PULL) {
        const C = P ? S6_R4.port : S6_R4.land;
        cam = C.from.clone().lerp(C.to, u);
        cin.shot(cam, C.aim[0].clone().lerp(C.aim[1], u), { fov: C.fov, aperture: 0.008 });
      } else {
        const C = P ? S6.port : S6.land;
        cam = C.from.clone().lerp(C.to, u);
        cin.shot(cam, new THREE.Vector3(-0.5, 0, lerp(-3, -8, u)), { fov: C.fov, aperture: 0.008 });
      }
      gutter = smooth(seg(t, T.how3, T.allowedQ3End + 1.2));
      fire = lerp(1, 0.55, smooth(seg(t, T.allowedQ3End, T.t1)));
      fig(S.skeptic, PLACES.water, cam, sea(PLACES.water), { ...FIGURE_POSES.ready });
      fig(S.lookout, PLACES.lookout, cam, PLACES.water, { head: 0.15 });
      // the fallen lie across the view (S6_FALL): the figure tips backward, so its front faces against the fall
      for (const k of ['w1', 'w2', 'w3', 'w4', 'w5'] as const) fig(Wr[k], W_AT[k], cam, sea(W_AT[k]), { unInk: 1, yaw: Math.atan2(-S6_FALL[k][0], -S6_FALL[k][1]), tipDir: 1 });
    }
    S.farSea.visible = R4_PULL && sp.shot === 'S6';
    S.moonBack.visible = R6_SAND && sp.shot === 'S6';
    S.moonBack.intensity = lerp(S6_MOON.k[0], S6_MOON.k[1], easeInOutCubic(seg(t, sp.t0, sp.t1)));
    S.W.update(cin, { t, fire, gutter, ship: S.ship.lightInfo() });
    S.specs = specs;
    S.sticks.update(t, specs);
  },

  shutter: (ctx, t) => {
    if (!S) return 0.5;
    const s = shotAt(t).shot;
    return s === 'S1b' || s === 'S2' ? TIP_SHUTTER : 0.5;
  },

  hud(ctx, t) {
    S.ship.drawGlow(ctx.cin, 0.35);
    S.sticks.drawGlow(ctx.cin, t, S.specs);
    S.cards.drawGlow(ctx.cin, t);
  },

  lyrics(ctx, t) {
    const sp = shotAt(t);
    const [l, p] = LYRIC[sp.shot];
    const quiet = sp.shot === 'S4' && t > S.T.how1 - 0.1 && t < S.T.allowedQ2End + 0.3;
    // the choir's answers "(and you fall)" / "(and you're gone)" are the payoff: big enough for a phone
    const voices = { ...VOICES.voices, backing: { font: 'serif' as const, theme: 'night' as const, scale: BACKING_SCALE } };
    const sky = sp.shot === 'S0' && S0_SKY_ON;
    let place = sky ? (ctx.cin.portrait ? P9_SKY_V : P9_SKY.place) : ctx.cin.portrait ? p : l;
    let x = sky && !ctx.cin.portrait ? P9_SKY.x : undefined;
    if (!ctx.cin.portrait && sp.shot === 'S3' && R9_ROW) {
      place = S3_ROW_L.place;
      x = S3_ROW_L.x;
    }
    if (!ctx.cin.portrait && sp.shot === 'S5' && R9_DONT) place = S5_DONT_L.place;
    return { ...VOICES, voices, place, ...(x === undefined ? {} : { x }), mode: quiet ? 'quiet' : 'full', pulse: ctx.clock.audio.kickP(t, 0.12), repeatInPlace: true };
  },
  samples: SAMPLES,
};
export default section;
void easeOutExpo;
