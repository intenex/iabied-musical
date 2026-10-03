import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { seg } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { VOICES } from '../look.ts';
import { SHARED, INTRO } from '../copy.ts';
import { FtPage, deskGrade, FT_CAM, HEADER, type Ink } from '../../../heroes/ft-page.ts';
import { FtGap } from '../../../heroes/ft-gap.ts';
import { introTimes, v1Times, type IntroTimes } from './a-time.ts';
import { region, blend, handheld, apply, punch, push, type View } from './a-cam.ts';
import { slipDraw } from './a-art.ts';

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
 *   S3  → HEADER_T0         a whip pan right to the right counter: TRY 1 OF 1, NO RESET
 *   S4  → LINE_T0           the header fills itself in (SHARED.header, FT_PAGE): a macro on the pen laying each
 *                           value on its printed rule, whipping field to field (PROJECT → DATE → WITNESSED BY → PAGE)
 *   S5  → end               the camera finds the red line and rides down it, low, on the riff
 * Words: copy.ts SHARED.tries, SHARED.header, INTRO. Word times: a-time.ts. Camera: a-cam.ts. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tweakables (page cm; seconds)
/** the countIn slip under the left counter */
const SLIP = { x: -7.25, y: 6.7, w: 9.6, h: 1.9, rot: -0.02 };
/** the slip lands this long after "four" */
const SLIP_AFTER_FOUR = 0.12;
/** S2 lasts this long after "One," */
const S2_LEN = 1.85;
/** the header writes between these times; the line ride starts at LINE_T0 */
const HEADER_T0 = 4.05;
const HEADER_T1 = 7.0;
/** the whole header held so it reads (PROJECT: EVERYTHING · WITNESSED BY: NOBODY, IF IT GOES WRONG) from here */
const HEADER_READ = 7.05;
const LINE_T0 = 8.0;
/** S5: the ride down THE GAP (page y from → to), height of the lens above the line's travel */
const RIDE = { y0: 12.0, y1: -15.5, tilt: 1.05 };
/**
 * S4: the header macro: the frame (page cm wide × high) round the nib, raking along the rule from the side the
 * field is on (yaw, so the lens stays behind the counters), the whip between fields (s); then the read framing.
 */
const MACRO = { w: 5.6, wP: 3.3, h: 2.2, tilt: 0.95, yaw: 1.0, fovL: 26, fovP: 38, whip: 0.13 };
/** the read framing (portrait crops to the values: EVERYTHING · NOBODY, IF IT GOES WRONG · DAY ONE) */
const READ = { cx: 0, cy: 15.0, w: 28.5, h: 6.4, tilt: 0.6, pcx: -0.6, pcy: 10.5, pw: 19.5, ptilt: 0.42 };
/** the order the header's fields are written in (writeHeader's order) */
const FIELDS = ['project', 'date', 'witnessed', 'page'] as const;
/** the crash zoom on each kick in S5 (share of the distance) */
const KICK_PUNCH = 0.05;

interface St {
  T: IntroTimes;
  page: FtPage;
  gap: FtGap;
  header: Ink[];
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
    ['S4', HEADER_T0 - 0.15],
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
    const page = await FtPage.create(ctx.cin, { lampOn: T.one });
    const gap = await FtGap.create(ctx.cin);
    gap.placeOn(page);
    gap.left.click(T.four, 2);
    const header = page.writeHeader(HEADER_T0, HEADER_T1);
    // the pen writes each value, then lies down (it is found lying on the page in S5)
    for (const ink of header) page.penFollow(ink, { lead: 0.12, tail: 0.1 });
    page.paper(slipDraw(SHARED.tries.countIn, 'try/intro/slip', { red: true, sub: INTRO.countInNote }), { ...SLIP, t: T.four + SLIP_AFTER_FOUR, tape: 'none', curl: 0.03, drop: 0.25 });
    page.penRest(11.6, -6.5, 2.3, -1e9, HEADER_T0 - 0.2);
    page.penRest(11.6, -6.5, 2.3, HEADER_T1 + 0.15);
    ctx.group.add(page.group);
    ST.set(ctx, { T, page, gap, header, end: V.l1 });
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
    const kick = ctx.clock.audio.kickP(t) ?? 0;
    let v: View;
    let ap = 0.1;
    if (sh.s === 'S0' || sh.s === 'S1') {
      const a = region(page, cin, 0, 11.8, 26, 9, { tilt: 0.85, fovL: 30, fovP: 50, z: 1.5, low: 0.25 });
      v = { ...a, pos: a.pos.clone().lerp(a.target, 0.1 * seg(t, 0, sh.b)) };
    } else if (sh.s === 'S2') {
      const a = region(page, cin, -7.25, 8.3, 11, 9, { tilt: 0.85, fovL: 30, fovP: 50, z: 1.2, low: 0.3 });
      v = { ...a, pos: a.pos.clone().lerp(a.target, 0.12 * seg(t, sh.a, sh.b)) };
      ap = 0.06;
    } else if (sh.s === 'S3') {
      // the whip: a fast pan from left counter to right counter, then a hold
      const a = region(page, cin, -7.25, 8.3, 11, 9, { tilt: 0.85, fovL: 30, fovP: 50, z: 1.2, low: 0.3 });
      const b = region(page, cin, 7.25, 9.6, 9.5, 6.0, { tilt: 1.0, yaw: -0.12, fovL: 30, fovP: 50, z: 1.4, low: 0.22 });
      v = blend(a, b, t, sh.a, sh.a + 0.22);
      ap = 0.06;
    } else if (sh.s === 'S4') {
      // a macro on the nib laying each value on its rule; a whip to the next field as it starts
      const field = (k: number) => {
        const ink = s.header[k], f = HEADER[FIELDS[k]];
        const x0 = f.rule.x0 + 0.15;
        const u = minJerk(seg(t, ink.t0 - 0.1, ink.t1));
        const mw = cin.portrait ? MACRO.wP : MACRO.w;
        const x = x0 + Math.min(ink.width, mw * 0.5) * 0.35 + Math.max(0, ink.width - mw * 0.5) * u;
        // the camera comes from the side the field is on (left fields from the left)
        const side = (f.rule.x0 + f.rule.x1) / 2 > 2 ? 1 : -1;
        return region(page, cin, x, f.y + 0.3, cin.portrait ? MACRO.wP : MACRO.w, MACRO.h, { tilt: MACRO.tilt, yaw: side * MACRO.yaw, fovL: MACRO.fovL, fovP: MACRO.fovP, low: 0.04 });
      };
      let k = 0;
      while (k + 1 < s.header.length && t >= s.header[k + 1].t0 - MACRO.whip) k++;
      v = k === 0 ? field(0) : blend(field(k - 1), field(k), t, s.header[k].t0 - MACRO.whip, s.header[k].t0);
      ap = 0.22;
      if (t > HEADER_READ - 0.05) {
        // pull back: the whole header reads, the counters below it
        const P = cin.portrait;
        const r = region(page, cin, P ? READ.pcx : READ.cx, P ? READ.pcy : READ.cy, P ? READ.pw : READ.w, READ.h, { tilt: P ? READ.ptilt : READ.tilt, fovL: 30, fovP: 46, low: 0.06, z: 0.8 });
        v = blend(v, push(r, t, HEADER_READ + 0.3, LINE_T0, 0.06), t, HEADER_READ - 0.05, HEADER_READ + 0.3);
        ap = 0.22 - 0.14 * seg(t, HEADER_READ - 0.05, HEADER_READ + 0.3);
      }
    } else {
      // the ride down THE GAP
      const u = minJerk(seg(t, sh.a, s.end));
      const y = RIDE.y0 + (RIDE.y1 - RIDE.y0) * u;
      const a = region(page, cin, 0, y, 9, 9, { tilt: RIDE.tilt - 0.25 * u, fovL: 34, fovP: 54, low: 0.08 + 0.2 * u });
      v = a;
      ap = 0.16;
    }
    if (sh.s === 'S5') v = punch(v, kick, KICK_PUNCH);
    v = handheld(v, t, sh.s === 'S4' ? 0.012 : 0.05 + (sh.s === 'S5' ? 0.08 : 0), sh.s === 'S4' ? 0 : kick, 1);
    apply(cin, v, { aperture: ap });
    deskGrade(cin.grade, 1);
  },
  lyrics: (ctx) => ({ ...VOICES, place: 'low', scale: ctx.cin.portrait ? 1.3 : 1.15 }),
};
export default section;
