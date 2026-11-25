import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, clamp01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { MusicBox, icStudio, applyIcEnv, jingleNotes } from '../../../heroes/ic-musicbox.ts';
import { ShelfTag, tagReady } from '../../../heroes/ic-tag.ts';
import { BoxSet, type SetLook } from './intro-set.ts';
import { IntroTitle } from './intro-title.ts';
import { BokehLights, SparkleBurst } from './intro-sparkle.ts';
import { GhostBallerina } from './intro-ghost.ts';
import { introTimes, type IntroTimes } from './intro-time.ts';
import { INTRO } from '../copy.ts';
import { layFilmLook } from '../look.ts';

/**
 * INTRO · 0–10.41 · "The wind-up" (builder B). Storyboard: docs/storyboard-05.md (INTRO).
 * Hero: heroes/ic-musicbox.ts (the music box, its TRAIN key, the cone figurine);
 * builder A's ShelfTag (heroes/ic-tag.ts) hangs from the key.
 *
 * Shots (chosen by frame time, so no frame mixes two shots):
 *   A  0 → 3rd stutter + A_HOLD   black velvet; the spot finds the brass key engraved TRAIN, a shelf
 *                                  tag dangling under it (TRAINED FOR: A BALLERINA / GOT: ___); the key
 *                                  turns in three ratchet clicks, one per stutter of "You- you- you"
 *                                  (the 3rd lands it level, TRAIN reading again)        "You- you- you"
 *   B  → "for" ends (3.76)         the camera arcs round the front corner to the whole box on mint satin;
 *                                  the key ticks on "get", "what", "you"; on "train" the lid unlatches
 *                                  and lifts                                             "don't get what you train for"
 *   C  → just before "You" (6.80)  (the jingle) macro through the glass on the comb plucking the pinned
 *                                  cylinder on the take's own notes, the governor spinning; crane up over
 *                                  the case to the empty spindle, the mirror behind it
 *   D  → "cream" ends (8.51)       low on the stage: the iris shudders on "You", opens on "get"; on "ice"
 *                                  the cone figurine springs up where the ballerina should be and spins;
 *                                  a sparkle burst on "cream"                            "You get ice cream!"
 *   E  → 10.41                     (the jingle) the wide hero: key, tag (GOT: ICE CREAM! writes in), the
 *                                  spinning cone, the ICE CREAM title landing letter by letter above the
 *                                  lid; then the push over the cone into the mirror, which fills with
 *                                  stars (the cut into space, v1)
 * Words: copy.ts INTRO. Word times: intro-time.ts. Edit map: ../EDIT.md (Intro).
 *
 * The polish pass (mv-05, 2026-10-23): each shot holds or makes one slow eased move; the joins that were fast
 * moves are cuts: B cuts to the whole box on "don't" (it was a fast arc round the corner), C cuts from the comb
 * to the stage (it was a crane in half a second), E cuts to the mirror as it fills with stars (it was a 0.6 s
 * snap push from the wide into the mirror); no handheld kicks on the clicks, "ice" or "cream".
 */

// ---------------------------------------------------------------- tweakables
/** the spot finds the box: fade-in (s) */
const SPOT_IN: [number, number] = [0.05, 0.9];
/** each stutter click turns the key a third of a turn (three clicks = one full turn: TRAIN level again) */
const CLICK_TURN = 1 / 3;
/** the small ticks on "get", "what", "you" (turns each) */
const TICK_TURN = 1 / 16;
/** shot A holds this long after the third click */
const A_HOLD = 0.06;
/** the lid unlatches on "train" (+ LID_LAG), lifts over LID_DUR */
const LID_LAG = 0.0;
const LID_DUR = 1.45;
/** the cylinder starts this long after "train" and ramps to CYL_SPEED (turns/s) over CYL_RAMP */
const CYL_START = 0.45;
const CYL_SPEED = 0.11;
const CYL_RAMP = 0.35;
/** the iris shudders on "You", opens IRIS_LEAD before "ice"; the cone pops POP_LAG after "ice" */
const IRIS_LEAD = 0.22;
const POP_LAG = -0.02;
const POP_SPRING = { f: 2.6, d: 0.55 };
/** the pop is fast: a short shutter for POP_SHUTTER_T after "ice" (fraction of a frame) */
const POP_SHUTTER = 0.2;
const POP_SHUTTER_T = 0.4;
/** the ballerina outline: glows up as the lid opens (lid fraction), gone in a flash on the pop */
const GHOST_IN: [number, number] = [0.45, 0.95];
const GHOST_H = 0.72;
/** spin after the pop (turns/s) */
const SPIN_RATE = 0.85;
/** the tag's GOT row writes in from shot E's start + FILL_LAG over FILL_DUR */
const FILL_LAG = 0.08;
const FILL_DUR = 0.5;
/** the title's letters land from shot E's start + TITLE_LAG; the sub line SUB_LAG later */
const TITLE_LAG = 0.0;
const SUB_LAG = 0.3;
/** the mirror fills with stars over the last STARS seconds */
const STARS = 0.4;
/** the title: cap height (world units), landscape / portrait, and where it floats (above the open lid, in front of the mirror) */
const TITLE_CAP = { l: 0.32, p: 0.32 };
const TITLE_POS = new THREE.Vector3(0.05, 2.46, -0.55);
/** the tag: size (world units wide), facing (yaw), its string (tag widths); it hangs from the key bow's front hole */
const TAG_SIZE = 0.3;
const TAG_YAW = Math.PI / 4;
const TAG_STRING = 0.9;
/** shot A (the key macro, 0-1.6): the tag as the gag's set-up, read in the second the key holds still. It is `size`
 *  times larger on a `string` this short (tag widths), 16:9 / 9:16; it lies flat to the key (`yaw`) and `out` m
 *  in front of the bow, so no lobe covers its print when the key has turned; and the 16:9 lens stands `cam.back`
 *  times further off and aims `cam.drop` m lower, so the whole card hangs in the frame under the bow, above the
 *  read-along's row. (While the bow's hole is at the bottom, 1.1 to 1.33, the 16:9 card hangs out of the frame;
 *  a shorter string keeps it in but lays it over the key's TRAIN for the first second.)
 *  Before: at its real size on its real string the card hung in the read-along's row, under the first sung line,
 *  half out of the 16:9 frame, and was about 95 px wide in 9:16. From shot B on it is its real size and string.
 *  `&taga=0` = the old shot A; `&taga=size,string,yaw (degrees),out` tries values */
const TAG_A = { size: { l: 1.33, p: 1.5 }, string: { l: 0.45, p: 0.5 }, yaw: Math.PI / 2, out: 0.045, cam: { back: 1.25, drop: 0.05 } };
const TAG_A_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('taga');
/** where the string threads the bow (key-local: the front lobe's hole, its top edge) */
const TAG_HOLE = new THREE.Vector3(0.161, 0.05, 0.25);
/** shot C: the fraction of the shot spent on the comb before the cut to the stage */
const C_SPLIT = 0.5;
/** shot E: the cut to the mirror's close-up lands this long before v1 (the stars fill it, the cut into space) */
const MIRROR_SHOT = 0.7;
/** shot E's mirror close-up: how far from the glass the camera starts and ends (world units), its lens */
const MIRROR_CAM = { from: 1.0, to: 0.82, fov: 34, fovP: 50 };
/** the background fairy lights' minimum bokeh in the wide shots (px at 1080) */
const BOKEH_MIN = 26;
/** grade */
const GRADE = { exposure: 1.0, bloom: 0.32, bloomRadius: 0.75, halation: 0.2, vignette: 0.42, grain: 0.04, contrast: 1.06, saturation: 1.08 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E';
interface World {
  box: MusicBox;
  set: BoxSet;
  tag: ShelfTag;
  title: IntroTitle;
  bokeh: BokehLights;
  burst: SparkleBurst;
  titleBurst: SparkleBurst;
  ghost: GhostBallerina;
  ghostBurst: SparkleBurst;
}
let W: World;
let T: IntroTimes;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function shotStart(s: Shot) {
  return { A: 0, B: T.clicks[2] + A_HOLD, C: T.forEnd, D: T.you3 - 0.08, E: T.creamEnd }[s];
}
function shotAt(t: number): Shot {
  if (t < shotStart('B')) return 'A';
  if (t < shotStart('C')) return 'B';
  if (t < shotStart('D')) return 'C';
  if (t < shotStart('E')) return 'D';
  return 'E';
}

// ---------------------------------------------------------------- motion
/** a ratchet snap: 0 → 1 fast, a small overshoot, settle */
const snap = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-x / 0.026) * Math.cos(x * 46));
const springUp = (x: number, f: number, d: number) => {
  if (x <= 0) return 0;
  const w = 2 * Math.PI * f;
  return 1 - Math.exp(-d * w * x) * Math.cos(w * Math.sqrt(1 - d * d) * x);
};
function keyTurns(t: number) {
  let k = 0;
  for (const c of T.clicks) k += CLICK_TURN * snap(t - c) - 0.012 * Math.exp(-Math.pow((t - c + 0.05) / 0.03, 2));
  for (const w of [T.get, T.what, T.you2]) k += TICK_TURN * snap(t - w);
  return k;
}
function tagSwing(t: number) {
  let s = 0;
  for (const c of [...T.clicks, T.get, T.what, T.you2]) if (t > c) s += 0.09 * Math.exp(-(t - c) / 0.7) * Math.sin((t - c) * 8.5);
  return s;
}
function lidAt(t: number) {
  const t0 = T.train + LID_LAG;
  const pop = 0.025 * snap(t - t0);
  const lift = easeInOutCubic(seg(t, t0 + 0.12, t0 + 0.12 + LID_DUR));
  return Math.min(1, pop + lift * 0.975);
}
const cylStart = () => T.train + CYL_START;
function cylAngle(t: number) {
  const x = t - cylStart();
  if (x <= 0) return 0;
  return CYL_SPEED * (x - CYL_RAMP * (1 - Math.exp(-x / CYL_RAMP)));
}
function coneAt(t: number) {
  return springUp(t - (T.ice + POP_LAG), POP_SPRING.f, POP_SPRING.d);
}
function irisAt(t: number) {
  const shudder = 0.12 * Math.sin(Math.PI * clamp01((t - T.you3) / 0.18));
  const open = smooth(seg(t, T.ice - IRIS_LEAD, T.ice - 0.04));
  return Math.max(shudder, open);
}
function spinAt(t: number) {
  const x = t - (T.ice + 0.12);
  if (x <= 0) return 0;
  return SPIN_RATE * (x - 0.3 * (1 - Math.exp(-x / 0.3)));
}

// ---------------------------------------------------------------- cameras
function fovP(ctx: SectionCtx, l: number, p: number) {
  return ctx.cin.portrait ? p : l;
}
function camera(ctx: SectionCtx, s: Shot, t: number, ft: number) {
  const cin = ctx.cin;
  const P = cin.portrait;
  const B = W.box;
  const top = B.D.top;
  const keyFace = V3(B.D.w / 2 + 0.19, B.D.keyY, B.D.keyZ);
  if (s === 'A') {
    // the key macro: one slow creep while it clicks round (no kick: the key's own snap carries the click)
    const u = minJerk(seg(t, 0, shotStart('B')));
    const pos = P ? V3(lerp(2.95, 2.72, u), 0.58, lerp(0.86, 0.72, u)) : V3(lerp(2.62, 2.4, u), lerp(0.62, 0.6, u), lerp(0.78, 0.66, u));
    const tgt = V3(1.1, P ? 0.46 : 0.5, 0.06);
    if (!P && TAG_A_Q !== '0') {
      // TAG_A.cam: further off and aimed lower, so the key and its tag are both whole above the read-along
      pos.sub(tgt).multiplyScalar(TAG_A.cam.back).add(tgt);
      tgt.y -= TAG_A.cam.drop;
    }
    cin.shot(pos, tgt, { fov: fovP(ctx, 27, 50), focus: pos.distanceTo(keyFace) - 0.02, aperture: 0.011 });
    return;
  }
  if (s === 'B') {
    // cut on "don't" to the whole box on its satin, the key at its side; a slow drift in while the lid lifts on "train"
    const a = shotStart('B');
    const u = minJerk(seg(t, a, shotStart('C')));
    const p2 = P ? V3(2.75, 2.55, 4.9) : V3(2.85, 2.0, 3.85);
    const pos = p2.clone().add(V3(-0.18, 0.04, -0.22).multiplyScalar(u));
    const tgt = V3(0.05, P ? 0.95 : 0.9, 0.05);
    const focusPt = keyFace.clone().lerp(V3(0.3, 0.8, 0.5), smooth(seg(t, a + 0.2, T.train)));
    cin.shot(pos, tgt, { fov: fovP(ctx, 30, 52), focus: pos.distanceTo(focusPt), aperture: 0.024 });
    return;
  }
  if (s === 'C') {
    const a = shotStart('C');
    const b = shotStart('D');
    const mid = lerp(a, b, C_SPLIT);
    if (ft < mid) {
      // inside the case, a shallow look along the comb: the teeth catch the strip light, the maker's plate in front; a slow dolly
      const dolly = minJerk(seg(t, a, mid));
      const combPos = P ? V3(lerp(0.0, -0.07, dolly), top + 0.62, lerp(1.5, 1.42, dolly)) : V3(lerp(0.18, 0.06, dolly), top + 0.52, lerp(1.08, 1.0, dolly));
      const combTgt = P ? V3(-0.05, top + 0.12, 0.42) : V3(lerp(0.0, -0.08, dolly), top + 0.1, 0.42);
      cin.shot(combPos, combTgt, { fov: fovP(ctx, 32, 58), focus: combPos.distanceTo(V3(combTgt.x, top + 0.115, 0.52)), aperture: 0.004 });
      return;
    }
    // cut to above the case: the empty spindle and the mirror behind it; a slow creep
    const k = minJerk(seg(t, mid, b));
    const highPos = P ? V3(0.2, top + 0.85, 1.5) : V3(0.3, top + 0.64, 1.25);
    const highTgt = V3(0, top + 0.16, B.D.stageZ - 0.05);
    const pos = highPos.clone().lerp(highTgt, 0.06 * k);
    cin.shot(pos, highTgt, { fov: fovP(ctx, 32, 58), focus: pos.distanceTo(V3(0, top + 0.05, B.D.stageZ)), aperture: 0.012 });
    return;
  }
  if (s === 'D') {
    // over the movement case, a little above the stage: the cone springs up in front of the mirror; the aim
    // rises with it (one eased move), no kicks
    const a = shotStart('D');
    const u = minJerk(seg(t, a, shotStart('E')));
    const pos = P ? V3(lerp(0.44, 0.36, u), top + lerp(0.86, 0.8, u), lerp(1.62, 1.44, u)) : V3(lerp(0.46, 0.36, u), top + lerp(0.78, 0.72, u), lerp(1.36, 1.2, u));
    const rise = minJerk(seg(t, T.ice - 0.05, T.ice + 0.6));
    const tgt = V3(0, top + lerp(0.26, 0.38, rise), B.D.stageZ);
    cin.shot(pos, tgt, { fov: fovP(ctx, 36, 56), focus: pos.distanceTo(V3(0, top + 0.3, B.D.stageZ)), aperture: 0.011 });
    return;
  }
  // E: the wide hero (a slow drift), then a cut to the mirror as it fills with stars (the cut into space)
  const a = shotStart('E');
  const t1 = T.t1;
  const m0 = t1 - MIRROR_SHOT;
  const mirror = B.anchor('mirror');
  if (ft < m0) {
    const wide = P ? V3(2.1, 2.2, 6.1) : V3(2.55, 2.0, 4.7);
    const wpos = wide.clone().add(V3(-0.12, 0.04, -0.18).multiplyScalar(minJerk(seg(t, a, m0))));
    const wtgt = V3(0.15, P ? 1.62 : 1.42, -0.2);
    cin.shot(wpos, wtgt, { fov: fovP(ctx, 38, 56), focus: wpos.distanceTo(V3(0.4, 1.2, 0.2)), aperture: 0.02 });
    return;
  }
  // square on to the mirror (its normal: toward the camera end, +z), a slow push in as the stars come up
  const k = minJerk(seg(t, m0, t1));
  const d = lerp(MIRROR_CAM.from, MIRROR_CAM.to, k);
  const pos = mirror.clone().add(V3(0.02, 0.03, d));
  cin.shot(pos, mirror, { fov: fovP(ctx, MIRROR_CAM.fov, MIRROR_CAM.fovP), focus: d, aperture: 0.008 });
}

// ---------------------------------------------------------------- lights per shot
function look(s: Shot, t: number): SetLook {
  const spot = smooth(seg(t, SPOT_IN[0], SPOT_IN[1]));
  const keyAim = V3(1.1, 0.55, 0.05);
  if (s === 'A') return { key: 0.15 * spot, side: spot, rim: 0.7 * spot, top: 0.1, sidePos: V3(3.3, 2.3, 2.5), sideAim: keyAim, velvet: 0.4 };
  if (s === 'B') {
    const u = smooth(seg(t, shotStart('B'), T.train + 0.4));
    return { key: lerp(0.15, 1, u), side: lerp(1, 0.55, u), rim: lerp(0.7, 1, u), sidePos: V3(3.3, 2.3, 2.5).lerp(W.set.sideBase, u), sideAim: keyAim.clone().lerp(V3(0.9, 0.6, 0), u) };
  }
  if (s === 'C') return { key: 1, side: 0.35, rim: 1, keyAim: V3(0, 1.0, 0.1) };
  const fig = V3(0, 1.35, -0.16);
  if (s === 'D') return { key: 1, side: 0.55, rim: 1.25, keyAim: fig, sidePos: V3(1.6, 2.5, 2.6), sideAim: fig };
  return { key: 1, side: 0.6, rim: 1.1, sideAim: V3(0.4, 0.9, 0) };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  shutter: (_ctx, t) => (!T ? 0.5 : t > T.ice - 0.05 && t < T.ice + POP_SHUTTER_T ? POP_SHUTTER : 0.5),

  async setup(ctx) {
    layFilmLook(ctx.cin);
    T = introTimes(ctx);
    const cin = ctx.cin;
    const env = icStudio(cin.renderer, 'candy');
    const set = new BoxSet(cin.renderer);
    ctx.group.add(set.group);
    applyIcEnv(set.group, env, 1);
    const box = new MusicBox(cin.renderer, { keyWord: INTRO.key, plateText: INTRO.plate, env });
    await box.ready;
    box.setEnv(env, 1);
    ctx.group.add(box.group);
    const notes = jingleNotes(ctx.clock, cylStart() + 0.15, T.t1 + 0.5);
    box.setTune(notes, cylAngle);
    await tagReady();
    const tag = new ShelfTag({ front: { header: INTRO.tag.header, rows: INTRO.tag.rows, foot: INTRO.tag.foot, code: INTRO.tag.code }, paper: 'pink', hang: 'string', stringLen: TAG_STRING, fillRow: 1, env });
    ctx.group.add(tag.group);
    const title = await IntroTitle.build(INTRO.title, INTRO.sub, env);
    ctx.group.add(title.group);
    const bokeh = new BokehLights(cin.lensUniforms, { n: 140, center: V3(0, 2.6, -9), size: V3(20, 7, 4) });
    bokeh.mainCamera = cin.camera;
    ctx.group.add(bokeh.points);
    const burst = new SparkleBurst(cin.lensUniforms, 150);
    burst.mainCamera = cin.camera;
    ctx.group.add(burst.points);
    const titleBurst = new SparkleBurst(cin.lensUniforms, 90);
    titleBurst.mainCamera = cin.camera;
    ctx.group.add(titleBurst.points);
    const ghost = new GhostBallerina();
    ctx.group.add(ghost.mesh);
    const ghostBurst = new SparkleBurst(cin.lensUniforms, 70, ['#FFD68A', '#FFF3E2', '#FFE27A']);
    ghostBurst.mainCamera = cin.camera;
    ctx.group.add(ghostBurst.points);
    W = { box, set, tag, title, bokeh, burst, titleBurst, ghost, ghostBurst };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color(0x020103);
    const B = W.box;
    W.set.update(t, sub, look(s, t));
    B.update(t, {
      key: keyTurns(t),
      lid: lidAt(t),
      cylinder: cylAngle(t),
      cone: coneAt(t),
      iris: irisAt(t),
      spin: spinAt(t),
      stars: smooth(seg(t, T.t1 - STARS, T.t1 - 0.05)),
      glint: s === 'A' ? 0.15 * smooth(seg(t, SPOT_IN[0], SPOT_IN[1])) : 0,
    });
    B.figurine.update({ spin: spinAt(t), wobble: clamp01((coneAt(t) - 1) * 4), t, rimDir: V3(0.6, 0.45, -0.6) });
    // the tag on the key's collar, swinging on each click; GOT writes in at shot E
    B.group.updateMatrixWorld(true);
    const pivot = B.keyPivot.localToWorld(TAG_HOLE.clone());
    const tagA = s === 'A' && TAG_A_Q !== '0';
    const tagQ = TAG_A_Q && TAG_A_Q !== '0' ? TAG_A_Q.split(',').map(Number) : null;
    const tagK = tagA ? (tagQ?.[0] ?? (cin.portrait ? TAG_A.size.p : TAG_A.size.l)) : 1;
    const tagString = tagA ? (tagQ?.[1] ?? (cin.portrait ? TAG_A.string.p : TAG_A.string.l)) : undefined;
    const tagYaw = tagA ? (tagQ?.[2] !== undefined ? (tagQ[2] * Math.PI) / 180 : TAG_A.yaw) : TAG_YAW;
    if (tagA) pivot.x += tagQ?.[3] ?? TAG_A.out;
    W.tag.pose({ pos: pivot, scale: TAG_SIZE * tagK, string: tagString, yaw: tagYaw, swing: tagSwing(t), fill: smooth(seg(t, shotStart('E') + FILL_LAG, shotStart('E') + FILL_LAG + FILL_DUR)), time: t });
    // the title over the lid, facing the wide camera
    const P = cin.portrait;
    const cap = P ? TITLE_CAP.p : TITLE_CAP.l;
    W.title.group.scale.setScalar(cap);
    W.title.group.position.copy(TITLE_POS).add(P ? V3(-0.02, 0.12, 0) : V3(0, 0, 0));
    W.title.group.rotation.set(-0.08, P ? 0.3 : 0.42, 0);
    const tt0 = shotStart('E') + TITLE_LAG;
    W.title.update(t, tt0, { sub0: tt0 + SUB_LAG });
    W.title.group.visible = s === 'E' && sub.frameT < T.t1 - MIRROR_SHOT;
    // the ballerina that isn't there: an outline on the spindle until the cone takes its place
    const lid = lidAt(t);
    const popT = T.ice + POP_LAG;
    const gone = 1 - smooth(seg(t, popT + 0.02, popT + 0.14));
    W.ghost.update(cin.camera, {
      pos: B.anchor('spindle'),
      height: GHOST_H,
      show: smooth(seg(lid, GHOST_IN[0], GHOST_IN[1])) * gone * (s === 'A' ? 0 : 1),
      flash: smooth(seg(t, popT - 0.08, popT)) * gone,
    });
    W.ghostBurst.update(t, popT + 0.04, B.anchor('spindle').add(V3(0, GHOST_H * 0.55, 0)), 0.5, s === 'D' ? 0.7 : 0, 0.8);
    // sparkle: the "cream" burst from the top scoop; the title's own glitter
    W.burst.update(t, T.cream, B.anchor('scoopTop'), 0.55, s === 'D' || s === 'E' ? 1 : 0, 1);
    W.titleBurst.update(t, tt0 + 0.15, W.title.group.localToWorld(V3(0, 0.5, 0.2)), 1.6, s === 'E' ? 0.8 : 0, 1.2);
    W.bokeh.update(t, s === 'A' ? 0.3 * smooth(seg(t, SPOT_IN[0], SPOT_IN[1])) : s === 'C' ? 0.6 : 1, s === 'B' || s === 'E' ? BOKEH_MIN : 0);
    camera(ctx, s, t, sub.frameT);
    // look-dev only: ?iccam=x,y,z,tx,ty,tz,fov,aperture overrides the camera
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('iccam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      cin.shot(V3(v[0], v[1], v[2]), V3(v[3], v[4], v[5]), { fov: v[6] ?? 30, aperture: v[7] ?? 0 });
    }
    const G = cin.grade;
    Object.assign(G, GRADE);
    G.exposure = s === 'A' ? lerp(0.0, 1, smooth(seg(t, 0, SPOT_IN[1] * 0.6))) : 1;
    if (s === 'D' && t > T.cream) G.bloom = GRADE.bloom + 0.12 * Math.exp(-(t - T.cream) / 0.4);
    // into the mirror: the frame brightens a touch as the stars come up
    if (s === 'E') G.bloom = GRADE.bloom + 0.1 * seg(t, T.t1 - STARS, T.t1);
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = T ? shotAt(t) : 'A';
    // verse/intro voice: Fraunces italic; low on the dark satin or plinth in every shot
    if (s === 'A') return { theme: 'night', place: P ? 0.86 : 0.86, scale: P ? 0.95 : 1 };
    return { theme: 'night', place: P ? 0.86 : 'low', scale: P ? 0.95 : 1 };
  },
};
export default section;
