import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { seg } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { VERSE, gangOnSlip, setShadowMap } from '../look.ts';
import { SHARED, INTRO } from '../copy.ts';
import { FtPage, deskGrade, FT_CAM, HEADER, PAPER_FROM_SIDE, type Ink } from '../../../heroes/ft-page.ts';
import { FtGap } from '../../../heroes/ft-gap.ts';
import { introTimes, v1Times, type IntroTimes } from './a-time.ts';
import { region, apply, push, blend, type View } from './a-cam.ts';
import { slipDraw } from './a-art.ts';
import { satinCounters } from './final-set.ts';

/**
 * INTRO · 0–10.7 · the count-in and the riff (builder A). Storyboard: docs/storyboard-13.md › INTRO.
 * Book: Ch. 10, the opening (the gap: before | after). The film's world is set up: the engineer's pad under
 * the lamp, THE GAP down the middle with BEFORE | AFTER at its top, and the two TRIES counters.
 *
 * Shots (chosen by the FRAME's time):
 *   S0  0 → "One!"          black: the lamp is off (only the room's faint blue)
 *   S1  "One!" → "One,"     the lamp snaps on: the top of the page, both counters and BEFORE | AFTER
 *   S2  "One," → +0.95 s    the left counter close: it clicks TRY 1 → TRY 2 on "four", and a typed slip lands
 *                           under it: THE ONLY SECOND TRY IN THIS SONG (SHARED.tries.countIn)
 *   S3  → HEADER_T0         a cut to the right counter: TRY 1 OF 1, NO RESET
 *   S4  → LINE_T0           the header fills itself in (SHARED.header): a still raking macro on each field while the
 *                           pen lays its value on the printed rule, a hard cut to the next field as its writing starts
 *                           (PROJECT: EVERYTHING → WITNESSED BY: NOBODY, IF IT GOES WRONG; DATE and PAGE are already
 *                           filled in); then a cut to the whole header
 *   S5  → end               from the header read (held still), one slow crane down the red line to the lens standing on
 *                           it between the two counters, their faces lit by the verse's warm key coming up (RIDE, RIDE_KEY)
 * The camera (the polish pass, 2026-10-23): every shot holds or makes one slow eased move; no handheld, no kick
 * punches, no whips (cuts instead).
 * Words: copy.ts SHARED.tries, SHARED.header, INTRO. Word times: a-time.ts. Camera: a-cam.ts. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tweakables (page cm; seconds)
/** the countIn slip under the left counter */
const SLIP = { x: -7.25, y: 6.7, w: 11.4, h: 1.9, rot: -0.02 };
/** 9:16: narrower and nearer the line, inside the header's read (READ): the frame cut the wide slip's words at its left edge */
const SLIP_P = { x: -5.3, y: 6.7, w: 9.7, h: 1.9, rot: -0.02 };
/**
 * 9:16 only (sweep 10 round 10, row 3): in the intro's last shot only, from the header read's cut (HEADER_READ, 7.05)
 * to the intro-to-verse cut, the slip (and its soft shadow) lies `dy` cm lower on the page. From that cut the room
 * lamp throws TRIES's hard shadow down the page (SHADOW_READ), and at SLIP_P's place its edge lay across THE ONLY
 * SECOND TRY IN; lower, the main line is in the light and the shadow ends on the slip's top margin. The note moves on
 * the 7.05 cut (macro to read), and is back at SLIP_P on verse 1's first frame (v1 lays its own slip at SLIP_P; the
 * camera changes at that cut). Before 7.05 and from verse 1 on, 9:16 is main's picture.
 * `?notep=0`: SLIP_P's place throughout (main).
 */
const NOTE_P = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('notep') === '0'), dy: -0.6 };
/** the slip's main line stays on one line (wrapped, SONG sat alone on the second) */
const SLIP_LINES = 1;
/** the slip's turn as it falls (rad): its right end swings down the page, never in behind the TRIES counter */
const SLIP_SPIN = -0.35;
/** the slip lands this long after "four" */
const SLIP_AFTER_FOUR = 0.12;
/** S2 lasts this long after "One," */
const S2_LEN = 1.85;
/** S2's framing: the width of the page it holds (cm), per aspect. 9:16 holds the whole slip (11.4 cm) with a margin
 *  through the push (sweep 2026-10-30 #37: at 11 the count-in note ran edge to edge, THE's T and SONG's G clipped);
 *  16:9 is held by the height, so its width is unchanged */
const S2_W = { l: 11, p: 14 };
/** the header writes between these times; the line ride starts at LINE_T0 */
const HEADER_T0 = 4.05;
const HEADER_T1 = 7.0;
/** the whole header held so it reads (PROJECT: EVERYTHING · WITNESSED BY: NOBODY, IF IT GOES WRONG) from here */
const HEADER_READ = 7.05;
const LINE_T0 = 8.0;
/**
 * the gang's second count-in (after the scat, 6.92-10.52; on screen since round 9): its slip sits HIGH, on the dark desk
 * above the pad, in both aspects. Low, it covered BEFORE | AFTER in the header macro (6.9-7.05), the counters' faces in
 * the header read (7.05-8.0), and in 9:16 the TRIES counter that fills the macro's lower page. The look switches
 * `COUNT2_LOOK_LEAD` s before the line's first word ("One", by text), between the two count-ins, when no line is up.
 * `?count2high=0`: the old low place.
 */
const COUNT2_HIGH = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('count2high') === '0'), place: 'high' as const };
const COUNT2_LOOK_LEAD = 1.5;
/**
 * The shadow map comes on at the cut into the header read (HEADER_READ, S4's last framing), not at S5's start
 * (round 9, the landing fix): the read and S5's crane are one held picture with no cut at LINE_T0, so the room lamp's
 * hard shadows (the knob, the red button, the counters' bodies) are there from the read's first frame and nothing
 * snaps on at 8.0. The key (RIDE_KEY) and the lamp's dim then ease in from 8.15 as before.
 * `?shadowread=0`: on in S5 only (the round's first fix; the shadows pop on at 8.0).
 */
const SHADOW_READ = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('shadowread') === '0') };
/**
 * 9:16 only (round 9, second run; the director's fix): the second count-in's slip lies LOW on the page like the first
 * count-in's, not high in the black over the desk. In the header macro (to 7.05) the TRIES counter fills the lower left
 * of the frame down to its foot, so the slip sits right of it, on the blank lower right (`x`, two rows by `width`), a little smaller
 * (`scale`); through the read and S5's crane the lower page is blank. One place from its first frame to its last.
 * `?count2p=0`: the round 9 first run's high place.
 */
const COUNT2_P = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('count2p') === '0'), place: 'low' as const, x: 0.73, scale: 0.95, width: 0.44 };
/**
 * S5: one slow eased crane down THE GAP (sweep 7, lens B: it was a low creep up the line between the counters' dark,
 * cropped bodies, the count-in slip sliding past the frame's edge). It starts from the header read's framing (no cut:
 * the read holds still, then the crane takes over) and travels down the line, lowering, until the lens stands on the
 * line between the two counters, both whole, their faces lit: TRIES (2) | TRY 1 OF 1, BEFORE | AFTER over the line
 * between them. The end framing: [cx, cy, w, h] page cm, tilt (rad off straight down), target height z, the share kept
 * low; `p*` = 9:16. `ease` = the move's share of S5 (the rest holds still before v1's cut).
 */
const RIDE = { cy: 9.6, w: 27.5, h: 5.5, tilt: 1.1, z: 1.6, low: 0.0, fovL: 30, pcx: -2.0, pcy: 8.6, pw: 20.5, ph: 7, ptilt: 1.0, pyaw: -0.45, fovP: 46, aperture: 0.06, ease: 0.92 };
/**
 * S5's light: the verse's warm key (v1's ROW_KEY) comes up from the front left as the crane lowers, so the counters'
 * faces read and they throw real shadows up the page, and the room lamp dims under it (`lampDim`); it fades in over
 * [t0, t1] (song s). Sheet cm, as v1's keys.
 */
const RIDE_KEY = { pos: [-12, -30, 20], aim: [0, 9.0, 1.5], color: 0xffdcb4, intensity: 9200, angle: 0.42, penumbra: 1.0, lampDim: 0.5, t0: 8.15, t1: 9.35 };
/**
 * S5's lit desk band (9:16 only; the director's call, sweep 7): the end frame's top fifth is the desk above the binding,
 * and the dark walnut (albedo ~0.03) read as a black void there. As the key comes up the wood is lifted `boost` x and
 * browned (`tint`: r, g, b factors, so it isn't red), so the key's own pool reads on it, falling off across the grain
 * into the dark room, with the counters' caps' shadows on it. v1's opening carries it across the cut (`deskBand`).
 */
const DESK_BAND = { boost: 3.2, tint: [0.88, 1.06, 1.25] };
/** where the pen lies once the header is written: below every S5 framing (at 11.6, −6.5 it lay across the crane's
 *  end frame, a big cropped barrel in the foreground) */
const PEN_AFTER = { x: 9.5, y: -17.6, rot: 3.05 };
/** the order the header's fields are written in (writeHeader's order) */
const FIELDS = ['project', 'date', 'witnessed', 'page'] as const;
/**
 * S4: the header macro: a still frame round each field's whole value (its width + padX each side, at least wMin
 * page cm; h high), raking along the rule from the side the field is on (yaw, so the lens stays behind the
 * counters); it cuts to the next field `lead` s before that field's writing starts and creeps in by `creep` of the
 * distance while it holds. The pen moves fast inside a still frame, so S4 renders with a short shutter and more
 * samples (MACRO_SHUTTER, MACRO_SAMPLES), or the nib turns into a fan of ghost copies.
 */
const MACRO = { padX: 1.4, wMinL: 10.5, wMinP: 8.5, h: 2.6, tilt: 0.8, tiltP: 0.62, yaw: 0.45, yawP: 0.12, fovL: 26, fovP: 38, lead: 0.14, creep: 0.05, aperture: 0.02, dyL: 1.0, dyP: 3.0, hP: 7.2 };
// (dyL / dyP raise the framed region above the field and hP is its height in 9:16: the field sits low in the frame with the
//  binding and the dark desk above it, so the TRIES counter below the header stays out of the shot)
/** per-field overrides: WITNESSED BY is long and runs across the middle, so it is seen nearly head-on and from higher
 *  (from the side, the TRIES counter stands between the lens and the header) */
const MACRO_FIELD: Partial<Record<(typeof FIELDS)[number], { yaw?: number; tilt?: number }>> = { witnessed: { yaw: 0.15, tilt: 0.66 } };
/** the fields the pen writes on screen (the jokes); DATE and PAGE are already filled in */
const WRITE = ['project', 'witnessed'] as const;
const MACRO_SHUTTER = 0.08;
const MACRO_SAMPLES = 24;
/** the read framing (portrait crops to the values: EVERYTHING · NOBODY, IF IT GOES WRONG · DAY ONE) */
// (sweep 8: 16:9's cy up: the count-in slip's words ran off the frame's foot)
const READ = { cx: 0, cy: 16.2, w: 28.5, h: 6.4, tilt: 0.6, pcx: -0.6, pcy: 10.5, pw: 19.5, ptilt: 0.42 };

interface St {
  T: IntroTimes;
  page: FtPage;
  gap: FtGap;
  header: Ink[];
  key: THREE.SpotLight;
  /** the count-in slip's group and its soft shadow (NOTE_P) */
  slip: THREE.Object3D[];
  end: number;
}
const ST = new WeakMap<SectionCtx, St>();

type ShotId = 'S0' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5';
function shotAt(T: IntroTimes, ft: number): { s: ShotId; a: number; b: number } {
  const cuts: [ShotId, number][] = [
    ['S0', 0],
    ['S1', T.one - 0.02],
    ['S2', T.one2 - 0.04],
    ['S3', T.one2 + S2_LEN],
    ['S4', HEADER_T0 - MACRO.lead],
    ['S5', LINE_T0],
  ];
  let i = 0;
  while (i + 1 < cuts.length && ft >= cuts[i + 1][1]) i++;
  return { s: cuts[i][0], a: Math.min(cuts[i][1], ft), b: cuts[i + 1]?.[1] ?? 10.7 };
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = introTimes(ctx);
    const V = v1Times(ctx);
    // the room lamp dims under S5's key (RIDE_KEY)
    const page = await FtPage.create(ctx.cin, { lampOn: T.one, dim: (t) => 1 - (1 - RIDE_KEY.lampDim) * keyUp(t) });
    const gap = await FtGap.create(ctx.cin);
    gap.placeOn(page);
    // the header macro and its read framing look along the page toward the lamp: plain steel catches its reflection and
    // the left counter's top blows out to white, so the intro's pair wears the end card's satin steel
    satinCounters(gap, ctx.cin);
    gap.left.click(T.four, 2);
    const header = page.writeHeader(HEADER_T0, HEADER_T1, WRITE).filter((_, i) => (WRITE as readonly string[]).includes(FIELDS[i]));
    // the pen writes each value, then lies down (it is found lying on the page in S5)
    for (const ink of header) page.penFollow(ink, { lead: 0.12, tail: 0.1 });
    const slip = countInSlip(page, T.four + SLIP_AFTER_FOUR, undefined, ctx.cin.portrait);
    page.penRest(11.6, -6.5, 2.3, -1e9, HEADER_T0 - 0.2);
    page.penRest(PEN_AFTER.x, PEN_AFTER.y, PEN_AFTER.rot, HEADER_T1 + 0.15);
    ctx.group.add(page.group);
    // S5's key: the counters and the slip throw real shadows up the page (the shadow map is on from the header read, SHADOW_READ)
    const key = new THREE.SpotLight(RIDE_KEY.color, 0, 0, RIDE_KEY.angle, RIDE_KEY.penumbra, 2);
    key.position.set(RIDE_KEY.pos[0], RIDE_KEY.pos[1], RIDE_KEY.pos[2]);
    key.target.position.set(RIDE_KEY.aim[0], RIDE_KEY.aim[1], RIDE_KEY.aim[2]);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 5;
    key.shadow.camera.far = 90;
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    page.sheet.add(key, key.target);
    page.group.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.receiveShadow = true) : 0));
    for (const o of [gap.left.group, gap.right.group, slip.group]) o.traverse((m) => ((m as THREE.Mesh).isMesh ? (m.castShadow = true) : 0));
    // the intro ends where v1's section starts (its first line comes later, so no pull-in)
    // the slip's soft shadow is the sheet's child just before the slip's group (FtPage.paper adds it first); NOTE_P moves both
    const kids = page.sheet.children, slipSh = kids[kids.indexOf(slip.group) - 1];
    ST.set(ctx, { T, page, gap, header, key, slip: [slip.group, slipSh], end: Math.min(V.l1, ctx.clock.range('v1')[0]) });
  },
  update(ctx, sub: SubFrame) {
    const s = ST.get(ctx)!;
    const { cin } = ctx;
    const { page, T } = s;
    const t = sub.t;
    cin.camera.near = FT_CAM.near;
    cin.camera.far = FT_CAM.far;
    cin.scene.background = new THREE.Color(0x020203);
    page.update(t);
    s.gap.update(t);
    const sh = shotAt(T, sub.frameT);
    if (cin.portrait && NOTE_P.on && sub.frameT >= HEADER_READ) for (const o of s.slip) o.position.y += NOTE_P.dy;
    setShadowMap(cin, sh.s === 'S5' || (SHADOW_READ.on && sh.s === 'S4' && sub.frameT >= HEADER_READ));
    s.key.intensity = RIDE_KEY.intensity * page.lamp(t) * keyUp(t);
    deskBand(page, cin.portrait ? keyUp(t) : 0);
    let v: View;
    let ap = 0.1;
    if (sh.s === 'S0' || sh.s === 'S1') {
      const a = region(page, cin, 0, 11.8, 26, 9, { tilt: 0.85, fovL: 30, fovP: 50, z: 1.5, low: 0.25 });
      // one slow push across S0 and S1 (the same framing: the lamp snapping on is the event)
      v = { ...a, pos: a.pos.clone().lerp(a.target, 0.1 * minJerk(seg(t, 0, T.one2 - 0.04))) };
    } else if (sh.s === 'S2') {
      const a = region(page, cin, -7.25, 8.3, cin.portrait ? S2_W.p : S2_W.l, 9, { tilt: 0.85, fovL: 30, fovP: 50, z: 1.2, low: 0.3 });
      v = { ...a, pos: a.pos.clone().lerp(a.target, 0.12 * minJerk(seg(t, sh.a, sh.b))) };
      ap = 0.06;
    } else if (sh.s === 'S3') {
      // a cut to the right counter (TRY 1 OF 1, NO RESET), held with a slow push
      const b = region(page, cin, 7.25, 9.6, 9.5, 6.0, { tilt: 1.0, yaw: -0.12, fovL: 30, fovP: 50, z: 1.4, low: 0.22 });
      v = push(b, t, sh.a, sh.b, 0.06);
      ap = 0.06;
    } else if (sh.s === 'S4' && sub.frameT < HEADER_READ) {
      // a still raking macro on the field being written (chosen by the FRAME's time), creeping in a little
      let k = 0;
      while (k + 1 < s.header.length && sub.frameT >= s.header[k + 1].t0 - MACRO.lead) k++;
      const ink = s.header[k], f = HEADER[WRITE[k]];
      const P = cin.portrait;
      const w = Math.max(P ? MACRO.wMinP : MACRO.wMinL, ink.width + 2 * MACRO.padX);
      const cx = f.rule.x0 + 0.15 + ink.width / 2;
      // the camera comes from the side the field is on (left fields from the left)
      const side = (f.rule.x0 + f.rule.x1) / 2 > 2 ? 1 : -1;
      const o = MACRO_FIELD[WRITE[k]] ?? {};
      const tilt = P ? Math.min(MACRO.tiltP, o.tilt ?? MACRO.tiltP) : o.tilt ?? MACRO.tilt;
      const yaw = P ? Math.min(MACRO.yawP, o.yaw ?? MACRO.yawP) : o.yaw ?? MACRO.yaw;
      const r = region(page, cin, cx, f.y + 0.35 + (P ? MACRO.dyP : MACRO.dyL), w, P ? MACRO.hP : MACRO.h, { tilt, yaw: side * yaw, fovL: MACRO.fovL, fovP: MACRO.fovP, low: 0.04 });
      const t0 = ink.t0 - MACRO.lead;
      const t1 = k + 1 < s.header.length ? s.header[k + 1].t0 - MACRO.lead : HEADER_READ;
      v = push(r, t, t0, t1, MACRO.creep);
      ap = MACRO.aperture;
    } else if (sh.s === 'S4') {
      // a cut to the whole header, held still to read (PROJECT: EVERYTHING · WITNESSED BY: NOBODY, IF IT GOES WRONG),
      // the counters below it; S5's crane starts from this framing
      v = readView(page, cin);
      ap = 0.08;
    } else {
      // one slow eased crane down THE GAP from the header read to the line between the two lit counters, at rest before
      // v1's cut
      const P = cin.portrait;
      const e = region(page, cin, P ? RIDE.pcx : 0, P ? RIDE.pcy : RIDE.cy, P ? RIDE.pw : RIDE.w, P ? RIDE.ph : RIDE.h, { tilt: P ? RIDE.ptilt : RIDE.tilt, yaw: P ? RIDE.pyaw : 0, fovL: RIDE.fovL, fovP: RIDE.fovP, low: RIDE.low, z: RIDE.z });
      v = blend(readView(page, cin), e, t, LINE_T0, LINE_T0 + (s.end - LINE_T0) * RIDE.ease);
      ap = 0.08 + (RIDE.aperture - 0.08) * minJerk(seg(t, LINE_T0, s.end));
    }
    apply(cin, v, { aperture: ap });
    deskGrade(cin.grade, 1);
  },
  // (the count-in printed on the slip: red type on a dark scrim smudged the page, sweep 8)
  lyrics: (ctx, t) => {
    const second = t >= introTimes(ctx).count2 - COUNT2_LOOK_LEAD;
    if (second && ctx.cin.portrait && COUNT2_P.on) return { ...gangOnSlip(VERSE), place: COUNT2_P.place, x: COUNT2_P.x, scale: COUNT2_P.scale, width: COUNT2_P.width };
    return {
      ...gangOnSlip(VERSE),
      place: COUNT2_HIGH.on && second ? COUNT2_HIGH.place : 'low',
      scale: ctx.cin.portrait ? 1.3 : 1.15,
    };
  },
  // the header macro: a fast nib in a still frame needs a short shutter and more samples (no ghost copies)
  samples: (ctx, t) => (macroAt(ctx, t) ? MACRO_SAMPLES : 8),
  shutter: (ctx, t) => (macroAt(ctx, t) ? MACRO_SHUTTER : 0.5),
};
export default section;

/** the whole header held to read (S4's last framing, S5's start) */
function readView(page: FtPage, cin: SectionCtx['cin']): View {
  const P = cin.portrait;
  return region(page, cin, P ? READ.pcx : READ.cx, P ? READ.pcy : READ.cy, P ? READ.pw : READ.w, READ.h, { tilt: P ? READ.ptilt : READ.tilt, fovL: 30, fovP: 46, low: 0.06, z: 0.8 });
}

/** the count-in slip (THE ONLY SECOND TRY IN THIS SONG) landing under TRIES at t (gone from `until`); v1 lays it down
 *  already landed (t far in the past), so it is still there on the cut from the intro's crane */
export function countInSlip(page: FtPage, t: number, until?: number, portrait = false) {
  return page.paper(slipDraw(SHARED.tries.countIn, 'try/intro/slip', { red: true, sub: INTRO.countInNote, lines: SLIP_LINES }), { ...(portrait ? SLIP_P : SLIP), t, until, tape: 'none', curl: 0.03, drop: 0.25, from: PAPER_FROM_SIDE, spin: SLIP_SPIN });
}

/** the lit desk band at share u (0 = the plain walnut, 1 = DESK_BAND); v1's opening carries it across the cut */
export function deskBand(page: FtPage, u: number) {
  const k = 1 + (DESK_BAND.boost - 1) * u, c = DESK_BAND.tint;
  page.desk.material.color.setRGB(k * (1 + (c[0] - 1) * u), k * (1 + (c[1] - 1) * u), k * (1 + (c[2] - 1) * u));
}

/** S5's key coming up, 0..1 (eased) */
function keyUp(t: number) {
  return minJerk(seg(t, RIDE_KEY.t0, RIDE_KEY.t1));
}

function macroAt(ctx: SectionCtx, t: number) {
  const s = ST.get(ctx);
  return !!s && shotAt(s.T, t).s === 'S4' && t < HEADER_READ;
}
