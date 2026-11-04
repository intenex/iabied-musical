import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { NIGHT_GRADE } from '../../../heroes/cn-world.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { chorusTimes, type ChorusTimes } from './ch-time.ts';
import { chorusWorld, hideAll, HOME, type World } from './ch-set.ts';
import { poseShot, CUT_LEAD, herePullEnd, HERE_GRASS, ARROWS_PULL, ARROWS_BAND, NAME_BAND, type Shot, type Span } from './ch-shots.ts';
import { drawChorusHud } from './ch-hud.ts';

/**
 * CHORUS (ch1 79.2–100.9 · ch2 144.9–166.4 · ch3 205.7–230.9): "SMART IS HOW
 * YOU STEER". One module, three variants by ctx.id (per-id state). The film's
 * spine device, the mind-instrument (heroes/cn-compass.ts), in macro, then out
 * among the minds, then back to the birds' hill.
 *
 * Book: Ch. 1, intelligence is predicting and steering; smarter people agree
 * about traffic but still drive to the park or the theatre ("through no defect
 * of their intelligence"). Ch. 5, the girl-bird: the aliens "can predict which
 * nests we'd say are correct, but they're steering to a different destination";
 * "the aliens were never aiming for our destination in the first place".
 *
 * Shots (each cuts CUT_LEAD before its line's first word, NEEDLE, NAME and ARROWS HANDOFF.cut; staging in ch-shots.ts):
 *   STEER  "Smart is how you steer"        macro on the instrument: the SMART lever pushes up on
 *                                           "Smart"; the trail across the sky grows longer,
 *                                           straighter, brighter; SMART = ENGINE
 *   NEEDLE "It's not where you steer to"    over the glass: the lever clicks up notches (on
 *                                           "not", "where", "steer"), the bowl shudders, the WANTS
 *                                           needle holds dead still; WANTS = HEADING · UNCHANGED ✓
 *   NAME   "They could name the nest..."    the pen draws our correct nest in the sky, eleven
 *                                           pebbles of light; it glows warm on "correct": 11 ✓
 *   SWEEP  "And never build it for you"     the pen sweeps the nest away on "never"; it builds
 *                                           its own rings on "build", "it", "for", "you"
 *   ARROWS "They're not aiming... / never aiming here"  two identical instruments, same SMART;
 *                                           one climb that parts on "where": OUR NEST (warm) /
 *                                           its own structure; SAME SMART · DIFFERENT WANTS
 *   HERE   "Oh, they're not aiming... / Never here"  back to the birds' hill, a tiny warm point
 *                                           under a sky of trails
 * ch2 (the drums): a sky full of minds behind the hero; the NEEDLE is the birds' own (warm, on
 *      their star); three minds draw the nest at once and build three structures; the birds'
 *      flock of warm arrows vs a fan of other minds; a sky crowded with trails.
 * ch3 (the grown mind): its blue-light instrument goes to SMART: MAX; it draws OUR world (the
 *      human constellation, builder E) and never builds it, turning to its own blue pattern; its
 *      trail sweeps the whole sky round YOUR NEST without touching; from the birds' own
 *      instrument on the hill (needle still on their eleven, unlabelled), the pull-back under the blue
 *      trail; the verdict chip once: WILL IT CARE BY DEFAULT? · EASY CALL: NO.
 *
 * Words: copy.ts CHORUS (+ COMPASS). Times: ch-time.ts. Set: ch-set.ts. Shots: ch-shots.ts.
 * Drawings: ch-light.ts. HUD: ch-hud.ts. Edit map: ../EDIT.md "Choruses (builder C)".
 */

// ---------------------------------------------------------------- tuning
/** the base grade (start from the world's night look) */
const GRADE = { ...NIGHT_GRADE, bloom: 0.36, vignette: 0.45 };
/** ch3 runs a touch cooler and brighter (the blue mind's light) */
const GRADE3 = { ...GRADE, bloom: 0.42 };
/** the space sky (A's CnSky): star field and Milky Way strength */
const SKY = { stars: 0.85, milky: 0.9 };
/** portrait lyric placement per shot (fraction of the frame height) */
const LYRIC_P = { arrows: 0.925, name: 0.62 };
/**
 * ch3 HERE, 9:16: the lyric at ch3 ARROWS' own place (LYRIC_P.arrows, under the grown mind's base), low on the grass
 * under the birds' instrument, so the hand-off's two-line stack ("It was never aiming here" / "Oh, it's not aiming...",
 * sung straight into each other) holds still across the ARROWS -> HERE cut (222.98). It jumped 0.925 -> 0.88 (~86 px).
 * ch1/ch2 HERE and 16:9 keep 0.88 / 0.9 (ARROWS_LYRIC). ?cnhere3lyr=0.88 = before
 */
const HERE3_LYRIC_P: Record<string, number> = { p: LYRIC_P.arrows };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnhere3lyr') : null;
  if (q) HERE3_LYRIC_P.p = Number(q);
}
/**
 * ARROWS (ch1, ch2): the lyric's place per aspect, HERE's own (0.9 / 0.88), so the hand-off's two-line stack doesn't
 * jump at the ARROWS -> HERE cut (it went 0.88 -> 0.9 in 16:9, 0.925 -> 0.88 in 9:16); the landing frame stands the
 * instruments higher (ch-shots ARROWS_LIFT), so "They were never aiming here" sits on the clear sky under their bases.
 * ch3's 16:9 takes it too (its instrument stands in the corner: ch-shots GROWN_ARROWS_R); ch3's 9:16 keeps
 * LYRIC_P.arrows. ?cnarrlyr=l=0.88;p=0.925 = before (with ?cnarrlift=l=0;p=0)
 */
const ARROWS_LYRIC: Record<string, number> = { l: 0.9, p: 0.88 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnarrlyr') : null;
  if (q) for (const kv of q.split(';')) { const [k, v] = kv.split('='); if (k in ARROWS_LYRIC) ARROWS_LYRIC[k] = Number(v); }
}
/**
 * HAND-OFF CUTS (mv7-06o): NEEDLE, NAME and ARROWS cut `cut` before their line's first word (the other shots cut
 * CUT_LEAD), and nothing is on screen at those cuts: the line before goes by the cut (the look's goneBy) and the
 * incoming line waits for the cut (clearFirst: it arrives 0.2 s before its first word, at the cut, and fades in on the
 * new shot). The three shots keep their own lyric places (9:16 STEER 0.86, NEEDLE 0.88, NAME/SWEEP 0.62, ARROWS 0.88 /
 * ch3 0.925; 16:9 0.88, 0.9, 0.92, 0.9), and the incoming line used to be drawn ~0.3 s at the old shot's place and jump
 * at the cut (9:16 0.88 <-> 0.62 at NEEDLE -> NAME and SWEEP -> ARROWS, ~500 px; STEER -> NEEDLE 38 px; 16:9 22 px).
 * The looks set both from `from` after the older line's first word to `upto` after the newer line's (the older line's
 * own vanish falls before then, so it can't come back when they stop). NAME -> SWEEP (one place) and ARROWS -> HERE
 * (ARROWS_LYRIC) keep the kit's stacked hand-off. ?cnhand=0 = before
 */
const HANDOFF: Record<string, number> = { on: 1, cut: 0.2, from: 0.3, upto: 0.3 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnhand') : null;
  if (q !== null) HANDOFF.on = Number(q);
}
/** the hand-off cuts: each shot's line (T.L index); the line before it is the older one */
const HANDOFF_AT: Partial<Record<Shot, number>> = { needle: 1, name: 2, arrows: 4 };
const cutLead = (shot: Shot) => (HANDOFF.on && HANDOFF_AT[shot] !== undefined ? HANDOFF.cut : CUT_LEAD);
/** the look's hand-off keys at t: clearFirst and goneBy (the cut) around a hand-off cut, nothing elsewhere */
function handoffLook(T: ChorusTimes, t: number): { clearFirst?: boolean; goneBy?: number } {
  if (!HANDOFF.on) return {};
  for (const i of Object.values(HANDOFF_AT)) {
    if (i === undefined) continue;
    if (t >= T.L[i - 1] + HANDOFF.from && t < T.L[i] + HANDOFF.upto) return { clearFirst: true, goneBy: T.L[i] - HANDOFF.cut };
  }
  return {};
}
/**
 * STEER, 16:9: the lyric's centre x. At 0.36 "Smart is how you steer" lay across the instrument's pedestal (ch1, ch2
 * brass, ch3 light); at the right it stands in the clear sky under SMART = ENGINE (ch3 SMART: MAX).
 * ?cnsteerlyr=lx=0.36 = before
 */
const STEER_LYRIC: Record<string, number> = { lx: 0.7 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnsteerlyr') : null;
  if (q) for (const kv of q.split(';')) { const [k, v] = kv.split('='); if (k in STEER_LYRIC) STEER_LYRIC[k] = Number(v); }
}
/** sub-frames per shot (macro shots get more) */
const SAMPLES: Record<Shot, number> = { steer: 10, needle: 10, name: 8, sweep: 8, arrows: 8, here: 8 };

export interface State {
  T: ChorusTimes;
  spans: Span[];
}
const states = new Map<string, State>();
let world: World | null = null;

function buildState(ctx: SectionCtx): State {
  const T = chorusTimes(ctx);
  const S: { t0: number; shot: Shot }[] = [
    { t0: T.start, shot: 'steer' },
    { t0: T.L[1] - cutLead('needle'), shot: 'needle' },
    { t0: T.L[2] - cutLead('name'), shot: 'name' },
    { t0: T.L[3] - cutLead('sweep'), shot: 'sweep' },
    { t0: T.L[4] - cutLead('arrows'), shot: 'arrows' },
    { t0: T.L[6] - CUT_LEAD, shot: 'here' },
  ];
  const spans = S.map((s, i) => ({ shot: s.shot, t0: s.t0, t1: S[i + 1]?.t0 ?? T.end }));
  return { T, spans };
}
export function spanAt(S: State, t: number): Span {
  let s = S.spans[0];
  for (const x of S.spans) if (t >= x.t0) s = x;
  return s;
}

const section: CinemaSection = {
  async setup(ctx) {
    world = await chorusWorld(ctx.cin);
    states.set(ctx.id, buildState(ctx));
  },
  samples: (ctx, t) => {
    const S = states.get(ctx.id);
    return S ? SAMPLES[spanAt(S, t).shot] : 8;
  },
  shutter: (ctx, t) => {
    const S = states.get(ctx.id);
    if (!S) return 0.5;
    const sp = spanAt(S, t);
    // ARROWS pulls back and tilts up with the launch: keep the stars points
    if (sp.shot === 'arrows') return t > S.T.aiming5 - 0.04 - ARROWS_PULL[0] - 0.05 && t < S.T.aiming5 - 0.04 + ARROWS_PULL[1] + 0.05 ? 0.2 : 0.35;
    // ch3: the constellation's stars fly in while it is drawn: a short shutter keeps them points
    if (S.T.v === 2 && sp.shot === 'name') return 0.22;
    // the pull-back tilts up: a shorter shutter keeps the stars points, not streaks
    if (sp.shot === 'here' && t < sp.t0 + herePullEnd(S.T.v) + 1) return 0.22;
    return 0.45;
  },
  update(ctx, sub: SubFrame) {
    const W = world;
    const S = states.get(ctx.id);
    if (!W || !S) return;
    if (W.root.parent !== ctx.group) ctx.group.add(W.root);
    const t = sub.t;
    const cin = ctx.cin;
    // the shot is chosen by the FRAME's time: a cut inside a frame's shutter must not blend two shots
    const sp = spanAt(S, sub.frameT);
    hideAll(W);
    const cam = poseShot(ctx, W, S.T, sp, t);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    if (sp.shot === 'here') W.hill.update(cin, { t, sub, wind: 0.8, sky: { sol: 0.35 }, grassAt: { x: HOME.x, z: HOME.z }, grassHeight: HERE_GRASS, clear: [{ x: HOME.x, z: HOME.z, r: 0.75, press: 0.8 }] });
    else W.sky.update(cin, t, { space: 1, defocus: 0, stars: SKY.stars, milky: sp.shot === 'arrows' && S.T.v < 2 && ARROWS_BAND.on ? ARROWS_BAND.milky : (sp.shot === 'name' || sp.shot === 'sweep') && S.T.v < 2 && NAME_BAND.on ? NAME_BAND.milky : SKY.milky }, sub);
    cin.scene.background = new THREE.Color(0x020306);
    Object.assign(cin.grade, S.T.v === 2 ? GRADE3 : GRADE);
  },
  hud(ctx, t) {
    const S = states.get(ctx.id);
    if (!S || !world) return;
    drawChorusHud(ctx, world, S, spanAt(S, t), t);
  },
  lyrics(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return undefined;
    const sp = spanAt(S, t);
    const P = ctx.cin.portrait;
    const pulse = clamp01(ctx.clock.audio.kickP(t) * (S.T.v === 0 ? 0.5 : 0.8));
    const theme = S.T.v === 2 && sp.shot !== 'here' ? 'blue' : 'night';
    // the hand-off cuts: nothing on screen at NEEDLE's, NAME's and ARROWS' cuts (HANDOFF)
    const h = handoffLook(S.T, t);
    switch (sp.shot) {
      case 'steer':
        return { ...h, place: P ? 0.86 : 0.88, x: P ? 0.5 : STEER_LYRIC.lx, theme, pulse };
      case 'needle':
        return { ...h, place: P ? 0.88 : 0.9, theme, pulse };
      case 'arrows':
        // under the two instruments' bases at HERE's place (ARROWS_LYRIC); ch3's 9:16 its own (under the grown
        // mind's base, which stands where 0.88 would cross it)
        if (S.T.v < 2 || !P) return { ...h, place: P ? ARROWS_LYRIC.p : ARROWS_LYRIC.l, theme, pulse };
        return { ...h, place: LYRIC_P.arrows, theme, pulse };
      case 'name':
      case 'sweep':
        // portrait: in the clear sky between the drawing (top) and the instrument (bottom); landscape: under the instrument
        return { ...h, place: P ? LYRIC_P.name : 0.92, theme, pulse };
      case 'here':
        // ch3's 9:16 at ch3 ARROWS' place (HERE3_LYRIC_P), so the stack doesn't jump at the cut
        return { ...h, place: P ? (S.T.v === 2 ? HERE3_LYRIC_P.p : 0.88) : 0.9, theme, pulse };
      default:
        return { ...h, place: P ? 0.86 : 0.88, theme, pulse };
    }
  },
};
export default section;
