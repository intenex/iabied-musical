import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, easeOutBack, lerp, hit, clamp01 } from '../../../kit/anim.ts';
import { VOICES, VOICES_ON_PAPER, layFilmLook, r4On, r8On, LENS, lensPlanes } from '../look.ts';
import { INTRO } from '../copy.ts';
import { PsShore, SHORE, gradeShore } from '../../../heroes/ps-shore.ts';
import { codexReady, CodexFigure, CodexCard, FIGURE_POSES, reedCard, mapStrip, type FigureKind } from '../../../heroes/ps-codex.ts';
import { LatticeShip } from '../../../heroes/ps-ship.ts';
import { FlintSparks } from './intro-fire.ts';
import { caption } from './intro-hud.ts';
import { introTimes, lineWords, LINES_INTRO, type IntroTimes } from './intro-time.ts';
import { voiceWords } from './talk.ts';
import { minJerk } from '../../../kit/motion.ts';
import { softHit } from './kick.ts';

/**
 * INTRO · 0 → v1's first word − 0.12 (≈23.98) · "Fifteen-nineteen. The coast of
 * Mexico. You're an Aztec warrior. And out on the water, there's a ship.
 * Bigger than any boat you have ever seen." (THE LOOKOUT, spoken; builder A).
 * Storyboard: docs/storyboard-08.md (INTRO). Book: Ch. 6's opening parable
 * (imagine being an Aztec warrior on the coast, watching the first Spanish
 * boats approach).
 *
 * Shots (chosen by frame time):
 *   I1  0 → I1_END         black; conch and waves. A macro on the cold brazier: three flint strikes throw
 *                          sparks into the coals (FLINT, the take's snare hits), the coals glow; on the drum
 *                          (CATCH) the fire catches and THE LIT CIRCLE opens across the sand while the camera
 *                          pulls back and up: the circle's light finds the warriors standing round it, the
 *                          paper sea rocks in moonlight beyond
 *   I2  I1_END → I3        "Fifteen-nineteen.": the codex date card springs up out of the sand and inks
 *                          itself: the 1 Reed year glyph (a reed and ONE dot in a turquoise year frame);
 *                          tag 1519 · the year 1 Reed. The lookout speaks beyond it (her turquoise scroll)
 *   I3  I3 → I4            "The coast of Mexico.": a codex map, a long amate strip on two stakes at the circle's
 *                          edge, inks itself from the lake city (TENOCHTITLAN) along a footprint trail to the sea
 *                          (THE GULF COAST); the camera tracks the footprints and holds on the finished map
 *   I4  I4 → I5            "You're an Aztec warrior.": a push past the flames and the lookout (speaking, her
 *                          scroll unfurling) to the warrior in the middle of the line: YOU · an Aztec warrior, 1519
 *   I5  I5 → "Bigger"      "And out on the water, there's a ship.": over the warriors' heads to the horizon,
 *                          focus racks from YOU to infinity; thin blue-white lines draw themselves in the
 *                          dark: construction first, then a hull (builder B's LatticeShip)
 *   I6  "Bigger" → end     "Bigger than any boat you have ever seen.": the galleon completes, its cold light
 *                          on the paper waves; the lens pushes in; tag A SPANISH SHIP
 * Words: copy.ts INTRO / SHARED.cast. Word times: intro-time.ts. Tags: intro-hud.ts. Sparks: intro-fire.ts.
 * Edit map: ../EDIT.md (A · INTRO + V1).
 */

// ---------------------------------------------------------------- tweakables
/** I1: the flint strikes (s; the take's snare hits before the drum; no words to key to) */
const FLINT = [3.58, 4.22, 4.87];
/** I1: the fire catches on the drum (the take's kick at 6.26) and the circle opens over CIRCLE_OPEN s */
const CATCH = 6.26;
const CIRCLE_OPEN = 2.4;
/** I1: the camera starts its pull back this long before the catch (creeping at first; it lands on the cut to
 *  "Fifteen"). Round 3: 0.4 -> 0.8, the 9:16 pull-back peaked at 79 px/frame (16:9 50); 0.8 -> 1.5 with PULL_SHAPE
 *  (mv-08g): 64 -> 46.5 9:16, 41 -> 34 16:9, no kink at the cut; 1.5 -> 2.0 (sweep 2026-10-31: still quick in 9:16):
 *  it starts just after the second flint strike (4.22), the brazier still large on the third (4.87); 2.0 -> 4.0 (sweep
 *  7: 9:16 still 39.6 px/frame with a kink as it left the macro, 16:9 28.6): it creeps from 2.26, so the first strike
 *  (3.58) is still in the macro, the third (4.87) at the bowl's rim with the line of warriors coming into view, and
 *  the fire catches (6.26) as the circle opens on them: 9:16 24.9, 16:9 18.0, no kinks */
const PULL_LEAD = 4.0;
/** I1: the pull-back's distance grows geometrically on smooth(w) of its time x, w = x (1 + PULL_SHAPE (1 - x)): the
 *  growth comes a little earlier, so the move has slowed by the time the near warriors fill the wide (with plain
 *  smooth(x) the zoom-out peaked in its last half second, 64 px/frame 9:16, and was still moving at the cut) */
const PULL_SHAPE = 0.3;
const pullW = (x: number) => x * (1 + PULL_SHAPE * (1 - x));
/** I1: the macro on the cold brazier, then the wide it pulls back to (landscape l / portrait p) */
const I1_MACRO = { l: { pos: new THREE.Vector3(0.56, 0.8, 0.8), tgt: new THREE.Vector3(0, 0.63, 0), fov: 32 }, p: { pos: new THREE.Vector3(0.5, 0.84, 0.95), tgt: new THREE.Vector3(0, 0.66, 0), fov: 48 } };
const I1_WIDE = { l: { pos: new THREE.Vector3(1.9, 1.6, 6.4), tgt: new THREE.Vector3(-0.4, 1.0, -3.0), fov: 38 }, p: { pos: new THREE.Vector3(1.4, 1.75, 7.6), tgt: new THREE.Vector3(-0.3, 1.2, -3.0), fov: 58 } };
/** I1: the macro's lens aperture (the wide's is 0.012): shallow, so the line of warriors behind the cold brazier,
 *  cut at the neck by the frame's top, reads as soft background and comes into focus as the camera pulls back
 *  (sweep 7: at 0.004 they stood sharp, headless torsos behind the bowl) */
const I1_AP = 0.014;
/** I1: moonlight before the fire (the paper sea just visible) and the faint sky fill on the figures before it */
const MOON_DARK = 0.8;
const FILL_DARK = 0.12;
/** round 4 (`&r4open=0` shows the before): the film opens on a moonlit beach, not a near-black frame. Before the fire
 *  the moon is the key (`moon` × the shore's moon: the sand's creases, the sea, the bowl's glaze), the night sky's
 *  fill reaches the bowl's paint and the waiting warriors (`fill`), and the frame is no longer held a stop down
 *  (`exposure`, was 0.8). All three ease to the fire's own levels as the circle opens (CIRCLE_OPEN), like an eye
 *  adapting to the flame */
const OPEN_NIGHT = { moon: 4.2, fill: 1.3, exposure: 1.0 };
const R4_OPEN = r4On('open');
/** I2: the date card stands here (on the sea side of the fire, so the fire lights its face); it springs up
 *  REED_LEAD before "Fifteen" and inks itself over REED_INK s */
const REED_AT = new THREE.Vector3(0.62, 0, -1.2);
const REED_YAW = 0.06;
const REED_LEAD = 0.25;
const REED_INK = 0.9;
/** I2: how strong the kit's pale pad under the dark read-along is on the lit sand (0 none .. 1 the kit's own; the kit's
 * `LyricLook.scrim`). At 1 "Fifteen-nineteen." sat in a white oval on the sand (7.70-9.47, both aspects; sweep 10
 * round 7); the dark ink reads on the sand itself, and at 0.3 the pad is only a faint lift under the unsung word */
const I2_SCRIM = 0.3;
const I2_CAM = { l: { pos: new THREE.Vector3(1.6, 0.74, 1.1), to: new THREE.Vector3(1.45, 0.72, 0.86), fov: 30 }, p: { pos: new THREE.Vector3(1.55, 0.78, 1.45), to: new THREE.Vector3(1.42, 0.76, 1.2), fov: 46 } };
/** I3: the codex map, a long strip of amate on two stakes at the circle's edge, facing the fire; read left
 *  (the lake city) to right (the coast) */
const BANNER_AT = new THREE.Vector3(2.45, 0, -1.3);
const BANNER_YAW = -0.35;
/** the strip's bottom edge above the sand (m) and the stakes' height */
const BANNER_Y = 0.6;
const STAKE_H = 1.22;
/** I3: the camera tracks the footprints along the strip (local x from → to, m; distance in front; height) on one
 *  eased move from "The" to `I3_TRACK_TAIL` s after "Mexico" ends, then holds on the finished map until the cut
 *  on "You're" (it used to rise off the map to the sea in 1.3 s: the board dropped out of frame in 0.4 s, 47 px a
 *  frame 16:9, 62 9:16; mv-08e) */
const I3_TRACK = { l: { x0: -0.6, x1: 0.55, dist: 1.85, y: 0.98, fov: 34 }, p: { x0: -0.55, x1: 0.5, dist: 2.6, y: 1.05, fov: 50 } };
const I3_TRACK_TAIL = 0.9;
/** the skeptic stands back on the land side in the intro (clear of the map) */
const SKEPTIC_AT = new THREE.Vector3(-2.7, 0, -0.4);
/** I3: the map inks over [the − MAP_LEAD, Mexico end + MAP_TAIL] */
const MAP_LEAD = 0.1;
const MAP_TAIL = 0.15;
/** I4: toward YOU along the path a → b, in two shots cut on "warrior" (`I4_CUT` s before it): the wide of the fire
 *  and the line-up pushes in slowly over the first `I4_WIDE` of the path; the close on YOU creeps over its last
 *  part, from `I4_CLOSE`, until the cut before "And" (min-jerk each). It used to truck past the flame in one move
 *  (58 px a frame 9:16, a white flare filling the left of the frame at 13.8; mv-08e) */
const I4_CUT = 0.1;
const I4_WIDE = 0.1;
const I4_CLOSE = 0.8;
/** I4, the close on YOU after the cut on "warrior" (round 8; `&r8aztec=0` shows the before): the read-along's place in
 *  the open night sky beside his head, off his legs and shield (it kept the wide's place at the foot and lay across his
 *  shins in 9:16 and his shield's feathers in 16:9, 13.6-15.6). l: landscape, high in the sky right of his spear, over
 *  the gap between his head and the right warrior's (`x`: the block's centre, fraction of the width); p: portrait,
 *  over his head, right of the moon and above the spear's tip. Keep `place` more than 0.03 away from I5's (0.15 / 0.2), so the next line still arrives with its own shot */
const I4_CLOSE_LYRIC = { l: { place: 0.1, x: 0.71 }, p: { place: 0.13, x: 0.56 } };
const R8_AZTEC = r8On('aztec');
const I4_CAM = {
  l: { a: new THREE.Vector3(1.55, 1.05, 3.3), b: new THREE.Vector3(0.62, 1.42, -1.3), fov: 34 },
  p: { a: new THREE.Vector3(1.45, 1.1, 3.7), b: new THREE.Vector3(0.5, 1.42, -1.05), fov: 50 },
};
const I4_TGT = { a: new THREE.Vector3(0.25, 0.85, -1.0), b: new THREE.Vector3(0.05, 1.42, -3.1) };
/** I5/I6: over the warriors' heads to the horizon (start → push), the lens narrows as the ship completes */
const I5_CAM = {
  l: { a: new THREE.Vector3(0.35, 2.35, -0.45), b: new THREE.Vector3(0.28, 2.25, -1.55), fov: [30, 24, 14] as const },
  p: { a: new THREE.Vector3(0.35, 2.5, -0.3), b: new THREE.Vector3(0.28, 2.4, -1.3), fov: [46, 36, 22] as const },
};
const I5_TGT = new THREE.Vector3(-14, 2.6, -360);
/** the ship on the horizon (world, m), its heading (0 = bow toward +x; + turns the bow toward the shore) */
const SHIP_AT = new THREE.Vector3(-16, 0, -360);
const SHIP_HEADING = 0.22;
/** the lines draw this wide (px at 1080) while the ship draws itself far out, so the first construction lines read */
const SHIP_DRAW_WIDTH = 2.6;
/** the ship draws itself over [water − SHIP_LEAD, seen end + SHIP_TAIL] */
const SHIP_LEAD = 0.05;
const SHIP_TAIL = 0.6;
/** I5/I6: the far construction (the ship's sea grid and long perspective rays, ps-ship `farConstruction`) draws
 *  first, then fades out while the hull completes (over `draw` FAR_FADE[0] → [1], about 19.0-21.4 s), so the finished
 *  galleon stands clean on "seen" (sweep 7: the rays stood across the sky like wires); the hull's own construction
 *  eases down to SHIP_CONS.after over `draw` SHIP_CONS.ease (it switched 1 → 0.45 in one frame at draw = 1) */
const FAR_FADE = [0.6, 0.95] as const;
const SHIP_CONS = { after: 0.45, ease: [0.85, 1] as const };
/** focus racks from YOU to the horizon over [and, water] */
const RACK = 0.9;
/** the line of warriors (left to right) and which way each faces: they look toward YOU in the middle */
const LINE_KINDS: FigureKind[] = ['w1', 'w2', 'w3', 'you', 'w4', 'w5', 'w2'];
const LINE_FACE: (1 | -1)[] = [1, 1, 1, 1, -1, -1, -1];
/** each warrior's small lean and stance, so they don't stand like a row of pegs */
const LINE_LEAN = [0.03, -0.02, 0.05, 0.0, 0.04, -0.03, 0.02];
const LINE_YAW = [0.08, -0.05, 0.1, 0.0, -0.08, 0.06, -0.1];
/** the lookout (the narrator) stands by the fire, turned to the warriors; the camera passes her in I4 */
const LOOKOUT_AT = new THREE.Vector3(-1.35, 0, -1.25);
/** grade */
const GRADE = { exposure: 1.05 };

// ---------------------------------------------------------------- state
interface State {
  W: PsShore;
  line: CodexFigure[];
  lookout: CodexFigure;
  skeptic: CodexFigure;
  reed: CodexCard;
  map: CodexCard;
  banner: THREE.Group;
  ship: LatticeShip;
  flint: FlintSparks;
  T: IntroTimes;
}
const ST = new WeakMap<SectionCtx, State>();

type Shot = 'I1' | 'I2' | 'I3' | 'I4' | 'I5' | 'I6';
function shotAt(T: IntroTimes, t: number): Shot {
  if (t < T.fifteen - 0.35) return 'I1';
  if (t < T.the - 0.25) return 'I2';
  if (t < T.youre - 0.3) return 'I3';
  if (t < T.and - 0.2) return 'I4';
  if (t < T.bigger) return 'I5';
  return 'I6';
}

/** the fire's state over the intro: cold, embers after each strike, then it catches */
function fireAt(t: number) {
  let f = 0;
  FLINT.forEach((s, i) => (f = Math.max(f, t >= s ? 0.05 + i * 0.05 : 0)));
  f = Math.max(f, lerp(0.16, 1, smooth(seg(t, CATCH, CATCH + 0.9))) * (t >= CATCH ? 1 : 0));
  return f;
}

const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin); // the film's shared look (sweep 10): ../look.ts FILM_LOOK
    await codexReady();
    const cin = ctx.cin;
    const W = new PsShore(cin);
    ctx.group.add(W.group);
    const line = LINE_KINDS.map((k) => new CodexFigure(cin, k));
    const lookout = new CodexFigure(cin, 'lookout').listen(voiceWords(ctx.clock, 'lookout'));
    const skeptic = new CodexFigure(cin, 'skeptic').listen(voiceWords(ctx.clock, 'skeptic'));
    for (const f of [...line, lookout, skeptic]) ctx.group.add(f.root);
    // the lookout narrates every line (her scroll unfurls when she's in frame)
    for (const text of LINES_INTRO) {
      const words = lineWords(ctx, 'intro', text);
      if (words.length) lookout.speak(words[0], (ctx.clock.linesIn('intro').find((l) => l.words[0]?.t0 === words[0])?.t1 ?? words[0] + 1), { words });
    }
    const reed = reedCard(cin);
    const map = mapStrip(cin);
    // the map hangs on two stakes
    const banner = new THREE.Group();
    banner.add(map.root);
    const stakeM = new THREE.MeshStandardMaterial({ color: new THREE.Color('#6B4A2A'), roughness: 0.9, envMap: cin.envMap, envMapIntensity: 0.02 });
    for (const x of [-1.13, 1.13]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.028, STAKE_H, 0.028), stakeM);
      st.position.set(x, STAKE_H / 2, -0.01);
      st.castShadow = true;
      banner.add(st);
    }
    banner.position.copy(BANNER_AT);
    banner.rotation.y = BANNER_YAW;
    ctx.group.add(reed.root, banner);
    const ship = new LatticeShip(cin);
    ctx.group.add(ship.group);
    const flint = new FlintSparks(cin, FLINT);
    ctx.group.add(flint.points);
    ST.set(ctx, { W, line, lookout, skeptic, reed, map, banner, ship, flint, T: introTimes(ctx) });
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

    // ---- the fire and the lit circle
    const fire = fireAt(t);
    const open = smooth(seg(t, CATCH, CATCH + CIRCLE_OPEN));
    S.flint.update(t);
    S.flint.points.visible = shot === 'I1';

    // ---- the people on the sand
    S.line.forEach((f, i) => {
      f.pose({ ...FIGURE_POSES.idle, t, pos: SHORE.slots.line[i], face: LINE_FACE[i], lean: LINE_LEAN[i], yaw: LINE_YAW[i], head: i === 3 ? -0.04 : 0 });
    });
    S.lookout.pose({ ...FIGURE_POSES.idle, t, pos: LOOKOUT_AT, face: 1, arm: [0.85, 0.35], head: -0.05, lean: 0.03, lift2: 0.04 });
    S.skeptic.pose({ ...FIGURE_POSES.idle, t, pos: SKEPTIC_AT, face: 1, backArm: [0.1, 0.2], lean: 0.02 });

    // ---- the date card (I2) and the map (I3)
    const up = easeOutBack(seg(t, T.fifteen - REED_LEAD, T.fifteen + 0.3), 1.4);
    S.reed.set({ pos: REED_AT, yaw: REED_YAW, tilt: lerp(-Math.PI / 2, 0, clamp01(up)) + (up > 1 ? (up - 1) * -0.4 : 0), draw: smooth(seg(t, T.fifteen, T.fifteen + REED_INK)), show: shot === 'I2' ? 1 : 0 });
    S.map.set({ pos: { x: 0, y: BANNER_Y, z: 0 }, draw: seg(t, T.the - MAP_LEAD, T.mexicoEnd + MAP_TAIL) });
    S.banner.visible = shot === 'I3';

    // ---- the ship draws itself on the horizon
    const draw = Math.pow(seg(t, T.water - SHIP_LEAD, T.seenEnd + SHIP_TAIL), 0.7);
    // the lines burn a little brighter while they draw (thin and far: they must read from the beach)
    S.ship.update(t, { draw, glow: 1 + 0.6 * (1 - draw), width: lerp(SHIP_DRAW_WIDTH, 1.6, smooth(seg(draw, 0.6, 1))), detail: 2.5, construction: lerp(1, SHIP_CONS.after, smooth(seg(draw, SHIP_CONS.ease[0], SHIP_CONS.ease[1]))), farConstruction: 1 - smooth(seg(draw, FAR_FADE[0], FAR_FADE[1])), pos: SHIP_AT, heading: SHIP_HEADING, light: 1 });
    S.ship.group.visible = draw > 0;

    // ---- camera
    let focus = 3;
    if (shot === 'I1') {
      const a = I1_MACRO[k];
      const b = I1_WIDE[k];
      const u = minJerk(seg(t, CATCH - PULL_LEAD, T.fifteen - 0.35));
      // the pull-back's distance grows geometrically (an even rate of reveal, no lurch off the macro)
      const tgt = a.tgt.clone().lerp(b.tgt, u);
      const va = a.pos.clone().sub(a.tgt);
      const vb = b.pos.clone().sub(b.tgt);
      const dist = va.length() * Math.pow(vb.length() / va.length(), smooth(pullW(seg(t, CATCH - PULL_LEAD, T.fifteen - 0.35))));
      const pos = tgt.clone().addScaledVector(va.clone().normalize().lerp(vb.clone().normalize(), u).normalize(), dist);
      pos.y += softHit(t, CATCH, 0.18) * 0.012;
      focus = lerp(pos.distanceTo(a.tgt), 4.2, u);
      cin.shot(pos, tgt, { fov: lerp(a.fov, b.fov, u), aperture: lerp(I1_AP, 0.012, u), focus });
    } else if (shot === 'I2') {
      const c = I2_CAM[k];
      const u = easeInOutCubic(seg(t, T.fifteen - 0.35, T.the - 0.25));
      const pos = c.pos.clone().lerp(c.to, u);
      const tgt = REED_AT.clone().add(new THREE.Vector3(0, 0.33, 0));
      focus = pos.distanceTo(tgt);
      cin.shot(pos, tgt, { fov: c.fov, aperture: 0.006, focus });
    } else if (shot === 'I3') {
      const c = I3_TRACK[k];
      const dir = new THREE.Vector3(Math.cos(BANNER_YAW), 0, -Math.sin(BANNER_YAW));
      const nrm = new THREE.Vector3(Math.sin(BANNER_YAW), 0, Math.cos(BANNER_YAW));
      const u = minJerk(seg(t, T.the - 0.25, T.mexicoEnd + I3_TRACK_TAIL));
      const x = lerp(c.x0, c.x1, u);
      const along = BANNER_AT.clone().addScaledVector(dir, x);
      const pos = along.clone().addScaledVector(nrm, c.dist).setY(c.y);
      const look = BANNER_AT.clone().addScaledVector(dir, x + 0.12).setY(BANNER_Y + 0.27);
      focus = c.dist;
      cin.shot(pos, look, { fov: c.fov, aperture: 0.004, focus });
    } else if (shot === 'I4') {
      const c = I4_CAM[k];
      const cutT = T.warrior - I4_CUT;
      const u = sub.frameT < cutT ? I4_WIDE * minJerk(seg(t, T.youre - 0.3, cutT)) : lerp(I4_CLOSE, 1, minJerk(seg(t, cutT, T.and - 0.2)));
      const pos = c.a.clone().lerp(c.b, u);
      const tgt = I4_TGT.a.clone().lerp(I4_TGT.b, u);
      focus = pos.distanceTo(I4_TGT.b);
      cin.shot(pos, tgt, { fov: c.fov, aperture: 0.007, focus });
    } else {
      const c = I5_CAM[k];
      const u = easeInOutCubic(seg(t, T.and - 0.2, T.end));
      const pos = c.a.clone().lerp(c.b, u);
      const fov = shot === 'I5' ? lerp(c.fov[0], c.fov[1], smooth(seg(t, T.and - 0.2, T.bigger))) : lerp(c.fov[1], c.fov[2], easeInOutCubic(seg(t, T.bigger, T.end)));
      const you = SHORE.slots.you.clone().add(new THREE.Vector3(0, 1.55, 0));
      const rack = smooth(seg(t, T.and, T.and + RACK));
      focus = lerp(pos.distanceTo(you), 360, rack * rack);
      cin.shot(pos, I5_TGT, { fov, aperture: shot === 'I5' ? 0.006 : 0.004, focus });
    }

    // ---- the world (after the camera: the sky follows it)
    S.W.update(cin, {
      t,
      fire,
      radius: lerp(0.9, SHORE.radius, open),
      moon: lerp(R4_OPEN ? OPEN_NIGHT.moon : MOON_DARK, 1, open),
      fill: lerp(R4_OPEN ? OPEN_NIGHT.fill : FILL_DARK, 1, open),
      sparks: smooth(seg(t, CATCH, CATCH + 1)),
      smoke: smooth(seg(t, CATCH + 0.5, CATCH + 3)),
      ship: draw > 0 ? S.ship.lightInfo() : null,
    });
    gradeShore(cin, GRADE);
    // before the fire there is only the moon: a darker, cooler frame; the catch flares the bloom
    cin.grade.exposure *= lerp(R4_OPEN ? OPEN_NIGHT.exposure : 0.8, 1, smooth(seg(t, CATCH - 0.1, CATCH + 1.2)));
    cin.grade.bloom += hit(t, CATCH, 0.4) * 0.35;
    if (shot === 'I5' || shot === 'I6') cin.grade.bloom += 0.06;
    // I4 passes close to the flame: hold the bloom down so the paper beside it stays paper
    if (shot === 'I4') cin.grade.bloom -= 0.12;
  },

  hud(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const T = S.T;
    const cin = ctx.cin;
    const shot = shotAt(T, t);
    const P = cin.portrait;
    if (shot === 'I6') {
      const a = smooth(seg(t, T.boat, T.boat + 0.4));
      caption(cin, S.ship.anchor('mainTop'), { title: INTRO.ship.label, sub: INTRO.ship.sub, a, dx: P ? -20 : 90, dy: P ? -150 : -40, k: 0.8, style: 'lattice' });
    }
    // the ship's halo (its lines' glow into the HDR overlay)
    if (shot === 'I5' || shot === 'I6') S.ship.drawGlow(cin, 1);
  },

  shutter: (ctx, t) => {
    const S = ST.get(ctx);
    if (!S) return 0.5;
    const s = shotAt(S.T, t);
    return s === 'I3' ? 0.35 : 0.5;
  },

  samples: (ctx, t) => {
    const S = ST.get(ctx);
    if (!S) return 8;
    const s = shotAt(S.T, t);
    return s === 'I1' || s === 'I2' ? 12 : 10;
  },

  lyrics(ctx, t): LyricLook {
    const S = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!S) return { ...VOICES };
    const s = shotAt(S.T, t);
    // I5/I6: the horizon and the ship hold the middle, the warriors' heads the bottom: the words ride high
    if (s === 'I5' || s === 'I6') return { ...VOICES, place: P ? 0.2 : 0.15 };
    if (s === 'I3') return { ...VOICES, place: P ? 0.2 : 0.14 };
    // I4 after its cut on "warrior": in the sky beside YOU, off his legs (round 8)
    if (s === 'I4' && R8_AZTEC && t >= S.T.warrior - I4_CUT) return { ...VOICES, ...(P ? I4_CLOSE_LYRIC.p : I4_CLOSE_LYRIC.l) };
    // I2: on lit sand: dark ink, as on the card (sweep 8: pale italic on pale sand, under 3:1)
    if (s === 'I2') return { ...VOICES_ON_PAPER, place: P ? 0.82 : 0.86, scrim: I2_SCRIM };
    return { ...VOICES, place: P ? 0.82 : 0.86 };
  },
};
export default section;
