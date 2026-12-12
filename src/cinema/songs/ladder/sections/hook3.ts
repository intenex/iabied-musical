import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { CLIMB, NOBODY_ARRIVE } from '../look.ts';
import { ease, dip, kickAt } from './cam.ts';
import { hit, smooth, seg, easeInOutCubic } from '../../../kit/anim.ts';
import { levelShot } from '../../../heroes/ld-night.ts';
import { eTimes, type ETimes } from './e-time.ts';
import { World } from './e-world.ts';

/**
 * HOOK 3 · ≈153.18–178.27 · THE WORLD LADDER: THE PAYOFF (builder E). Storyboard: docs/storyboard-17.md › HOOK 3.
 * Brief: docs/book/17-ladder-in-the-dark.md (Ch. 12: every rung pays five times more, $10B … $1.25T; nobody knows
 * where the ladder ends; rungs 5–7 are our arithmetic, $156.25T more than the whole world earns in a year).
 * The one world ladder (B's, as D's bridge left it: the world lab's), every company and every nation on it: the
 * companies step up on each "Climb", the nations follow on each "(climb)". The chant at its highest; the grade at its
 * hottest. Shots (frame-time windows from E's word times, e-time.ts):
 *   W1 open     153.18 → 2nd "Climb"  from the set roof's edge, low and level: the world ladder, its flags, the crew on
 *                                     rung 1; rung 2 strikes on "Climb", the companies step, the nations echo;
 *                                     $50,000,000,000 on "fifty". A slow crane up.
 *   W2 column   → 3rd "Climb"          up the PAYOUT column from its outer end, low: $10B, $50B stacked; rung 3 and
 *                                     $250,000,000,000 on "two-fifty".
 *   W3 trillion → 4th "Climb"          front-on PAYOUT 4 over the crew's shoulders: $1,250,000,000,000 on "trillion".
 *   W4 past     → "In"                 the climb passes the book's four rungs: rung 5 on "Climb" ($6.25T, the enamel
 *                                     "our arithmetic" plate's lamp clicks on), 6 on "nobody" ($31.25T), 7 on "ladder"
 *                                     ($156,250,000,000,000); the camera cranes up with them and settles on rung 7:
 *                                     the number and the enamel MORE THAN THE WHOLE WORLD EARNS IN A YEAR (its lamp
 *                                     on "ends"). Held still to be read.
 *   W5 dark     → "Every"              the same frame, the crew alone in their own light; the cloud closes a notch
 *                                     on each "dark".
 *   W6 x5       → "And"                the ×5 arrows light one per word, the camera climbing the whole price list.
 *   W7 top      → "(boom)"             from under the crew, tilt up into the black above rung 7.
 *   W8 black    → "Nobody"             black on one frame; the `??` sputters red in the black.
 *   W9 payoff   → 178.27               the lights come back: the whole world ladder, every PAYOUT readable to the
 *                                     dollar, every TOP RUNG? still `??`; on "top" the highest one.
 * Words: SHARED (rungs, plates; B's ladder and D's enamel draw them). Edit map: ../EDIT.md › E.
 */

// ---------------------------------------------------------------- tweakables
/** the stomp's camera kick on each "Climb" (m) and its decay (s) */
const KICK = 0.045;
const KICK_TAU = 0.16;
/** grade: hook 3 is the hottest of the three hooks */
export const GRADE = { exposure: 1.05, bloom: 0.62, bloomRadius: 0.9, halation: 0.4, saturation: 1.12, contrast: 1.1, vignette: 0.45 };
/** the shutter while the payoff pans from the money to the TOP RUNG? column (16:9; 0.2 strobed once it was slowed) */
const PAN_SHUTTER = 0.4;
/** the calm pass (2026-10-23): one eased move per shot, never a stepped crane or a whip
 *  PAST_RISE   W4/W5's crane (m) as ONE min-jerk move with the arc, from the 4th "Climb" to `PAST_LAND` s after
 *              "ladder" (it was three steps, one per rung)
 *  X5_RISE     W6's crane (m) in one min-jerk move across the six words (it stepped a plate per word, 5.9 m)
 *  TOP_TILT    W7's tilt (m the aim rises at the ladder), eased in pitch
 *  PAYOFF_PAN  W9 16:9: the pan from the money to the TOP RUNG? column runs from `lead` s after "Nobody" to `land` s
 *              after "top" (was 0.9 s); 9:16 CUTS to the TOP RUNG? column on "which" instead of a 12 m whip */
const PAST_RISE = 3.0;
const PAST_LAND = 0.8;
const X5_RISE = 3.4;
const TOP_TILT = 2.2;
const PAYOFF_PAN = { lead: 0.1, land: 0.35 };
/** a tilt eased in the lens's pitch: the aim's height above the lens for (y0 → y1 at flat distance) at u */
const pitchY = (y0: number, y1: number, flat: number, u: number) => flat * Math.tan(Math.atan2(y0, flat) + (Math.atan2(y1, flat) - Math.atan2(y0, flat)) * u);
/** apertures (world m) */
const AP = { wide: 0.03, mid: 0.045, rack: 0.07 };
/** W4 16:9, as the crane rises past rungs 5-6 and through "In the dark" (one shot): the line sits high at the right,
 *  centred at `x` (fraction of the frame's width) and `width` wide, clear of the enamel "OUR ARITHMETIC" plate as
 *  it comes down into frame left of centre. Round 3 (review-c 164.5): it was x 0.73, width 0.48, and its left end
 *  lay over the plate's right end for ~0.6 s before "ends" */
const PAST_LYRIC_L = { x: 0.79, width: 0.38 };
/** W2 column and W6 x5, 16:9: the line low at the right, clear of the PAYOUT boards' right ends (the prices). Sweep 7
 *  (mv7-17p): W2 was x 0.76 / width 0.4, and the read-ahead's wider "A TRILLION AND A QUARTER" row pushed the plate's
 *  left end over the last digits of $50B and $10B (159.0); W6 was x 0.66 at 'low' and its plate hid the right ends of
 *  $10B and $250B as the camera climbed (170-171: "$250,000,000,("). `place` (W6 only) a little lower, so its
 *  read-ahead stays under the lowest TOP RUNG? sign */
const COLUMN_LYRIC_L = { x: 0.78, width: 0.34 };
const X5_LYRIC_L = { place: 0.9, x: 0.78, width: 0.34 };
/** ONE CARD SLOT (sweep 10 round 8, critic 8 #2: the card changed place on almost every line). `?h3slot=0` = as it was.
 *  16:9: the opening's card takes the low-right slot the next two shots keep (`OPEN_LYRIC_L`; it was bottom centre),
 *  so the list "fifty billion / two-fifty billion / a trillion and a quarter" reads in one place. The rung-7 crane
 *  keeps its line high at the right (low right is the crew and the TOP RUNG? signs; round 6 tried it).
 *  9:16: every line at the frame's foot (0.9) but the one-second "And the top one" (the crew fills the foot):
 *   - W3 trillion: the card was at the top (0.1). It is at the foot now, and the lens looks level (`TRILLION_P.aim`,
 *     the aim's height; it was 4.6) so the lit $10,000,000,000 row ends over the card.
 *   - W4/W5 past and dark: the crane rises `PAST_P.rise` m (it was PAST_RISE, 3.0), so in the hold the frame has the
 *     two enamel plates, rungs 7, 6 and 5 lit and whole, and the card where rung 4's row would be (the card lay on
 *     the lit $6.25T row with $1.25T cut by the frame's foot).
 *   - W9 payoff: the lights come back on the TOP RUNG? column and hold (`PAYOFF_P.hold`; it opened on the money and
 *     cut to this angle on "which", one second in, in the middle of the line: critic 4 #8, critic 8 #6). */
const SLOT_ON = !(typeof location !== 'undefined' && location.search.includes('h3slot=0'));
const OPEN_LYRIC_L = { x: 0.775, width: 0.36 };
const TRILLION_P = { place: 0.9, aim: 4.0 };
const PAST_P = { rise: 1.7 };
const PAYOFF_P = { hold: true };
/** ONE SWAP IN THE SLOT (sweep 10 round 8, second builder): where two lines share the slot across a cut, the kit's
 *  stacked hand-off drew the next line under the old one for the cut's last 0.3 s, and the taller card covered the
 *  rung-1 TOP RUNG? sign (16:9, 'open' -> 'column', 156.1-156.4) and the lit $10B row (9:16, 'trillion' -> 'past',
 *  162.3-162.6). The outgoing shot's look sets the kit's `clearFirst`, so the newer line swaps in place on the card,
 *  and the incoming shot keeps it for `hold` s after its cut, past the card's settle (as boss.ts S3 -> S4).
 *  `?h3swap=0` = the stack as it was */
const H3_SWAP = { on: !(typeof location !== 'undefined' && location.search.includes('h3swap=0')), hold: 0.7 };
/** the cloud's base above the top lit rung (ladder-local m), and the notch it closes on each "dark" */
const CLOUD = { above: 3.4, notch: 0.9, black: 2.2 };

let T: ETimes;
let W: World;

type Cam = { p: [number, number, number]; tg: [number, number, number]; fov: number; ap: number; focus?: number };

/** W1..W9 by frame time */
function shotId(ft: number) {
  if (ft < T.climb2) return 'open';
  if (ft < T.climb3) return 'column';
  if (ft < T.climb4) return 'trillion';
  if (ft < T.in1) return 'past';
  if (ft < T.every) return 'dark';
  if (ft < T.and) return 'x5';
  if (ft < T.boom) return 'top';
  if (ft < T.nobody2) return 'black';
  return 'payoff';
}

/**
 * WORLD LADDER GEOMETRY (B's, ladder-local m): rails x −3.75 … 3.75; PAYOUT i from x −4.45 outward (rungs 1–4 to
 * −8.6…−9.3; rungs 5–7 to the corner at −7.44, the leading digits on a side panel facing −x back to z ≈ −2.6); TOP
 * RUNG? x 4.45 … 6.35; rung i at y = i (+0.04 for the plates). The set roof's edge is z ≈ 25.8, its eye height y ≈ −5.
 */
const G = { corner: -7.5, setRoofZ: 25.4, eyeY: -5.0, topX: 5.4 };

/** the camera for a shot at time t, in ladder-local metres (z toward the set roof) */
function camera(id: string, t: number, P: boolean, ft: number): Cam {
  switch (id) {
    case 'open': {
      // from the set roof's edge, low and level: the whole lit world ladder, a slow crane up
      const e = easeInOutCubic(seg(t, T.hookStart, T.climb2));
      return P
        ? { p: [-3.1, G.eyeY + 1.2 * e, G.setRoofZ - 1.2 * e], tg: [-3.1, 3.6 + 1.0 * e, 0], fov: 44, ap: AP.wide }
        : { p: [-1.4, G.eyeY + 1.2 * e, G.setRoofZ - 1.2 * e], tg: [-1.4, 3.4 + 1.0 * e, 0], fov: 32, ap: AP.wide };
    }
    case 'column': {
      // low at the PAYOUT column's outer end, looking up it: $10B, $50B, then $250B strikes on "two-fifty"
      const e = smooth(seg(t, T.climb2, T.climb3));
      return P
        ? { p: [-9.4 + 0.5 * e, 0.4 + 0.4 * e, 9.6 - 0.5 * e], tg: [-6.4, 2.7, 0], fov: 52, ap: AP.mid }
        : { p: [-12.4 + 0.6 * e, 0.7 + 0.4 * e, 4.6 - 0.4 * e], tg: [-6.0, 2.7, 0], fov: 40, ap: AP.mid };
    }
    case 'trillion': {
      // PAYOUT 4 at the left of frame, the crew's ladder at the right (the line sits high over its dark rungs):
      // $1,250,000,000,000 on "trillion", then a slow push
      const e = smooth(seg(t, T.climb3, T.climb4));
      const cx = -6.9;
      return P
        ? { p: [cx + 0.1 + 0.3 * e, 4.0, 14.6 - 1.0 * e], tg: [cx + 0.3 + 0.3 * e, SLOT_ON ? TRILLION_P.aim : 4.6, 0], fov: 50, ap: AP.mid }
        : { p: [cx + 1.2 + 0.4 * e, 4.05, 9.6 - 1.0 * e], tg: [cx + 1.6 + 0.4 * e, 4.25, 0], fov: 38, ap: AP.mid };
    }
    case 'past':
    case 'dark': {
      // past the book's four rungs: crane up with rungs 5, 6, 7 while arcing round the plates' corner (the wrapped
      // digits come into view), settling three-quarter-on to rung 7: the whole number across the corner, the enamel
      // plate over it; held (a slow push) through "In the dark"
      const arc = ease(t, T.climb4, T.ladder + PAST_LAND);
      const y = 4.75 + (P && SLOT_ON ? PAST_P.rise : PAST_RISE) * arc;
      const push = smooth(seg(t, T.ends, T.every));
      const ang = THREE.MathUtils.lerp(0.25, 0.8, arc); // radians round the corner from dead front
      const R = (P ? 9.6 : 8.2) - 0.6 * push;
      const cx = G.corner + 0.6, cz = -0.6;
      return P
        ? { p: [cx - Math.sin(ang) * R, y + 0.25, cz + Math.cos(ang) * R], tg: [cx + 0.3, y + 0.55, cz], fov: 50, ap: AP.mid }
        : { p: [cx - Math.sin(ang) * R, y + 0.5, cz + Math.cos(ang) * R], tg: [cx + 1.1, y + 0.95, cz], fov: 40, ap: AP.mid };
    }
    case 'x5': {
      // the chaser's head climbs a plate per word; the camera climbs the whole price list with it, front-left
      const y = 1.4 + X5_RISE * ease(t, T.chase[0] - 0.1, T.chase[T.chase.length - 1] + 0.4);
      return P
        ? { p: [-10.4, y - 0.3, 11.6], tg: [-5.6, y + 0.6, 0], fov: 52, ap: AP.mid }
        : { p: [-12.4, y - 0.4, 8.8], tg: [-3.6, y + 0.4, 0], fov: 40, ap: AP.mid };
    }
    case 'top': {
      // under the crew on rung 7, tilting up the dark rungs into the black
      const e = ease(t, T.and, T.boom);
      return P
        ? { p: [0.4, 6.4, 5.4], tg: [0.1, 6.4 + pitchY(3.1, 3.1 + TOP_TILT, 5.4, e), -0.5 * e], fov: 56, ap: AP.wide }
        : { p: [0.6, 6.5, 5.2], tg: [0.1, 6.5 + pitchY(2.7, 2.7 + TOP_TILT, 5.2, e), -0.5 * e], fov: 48, ap: AP.wide };
    }
    case 'black': {
      // the TOP RUNG? column from its outer side, looking up it: seven `??` sputtering red in the black
      const e = smooth(seg(t, T.boom, T.nobody2));
      return P
        ? { p: [G.topX + 2.4, 2.8, 3.8 - 0.4 * e], tg: [G.topX - 0.3, 5.2, 0], fov: 50, ap: AP.mid }
        : { p: [G.topX + 3.0, 3.0, 3.0 - 0.4 * e], tg: [G.topX - 0.4, 5.0, 0], fov: 42, ap: AP.mid };
    }
    case 'payoff': {
      // the whole world ladder, front-left so the wrapped numbers read: every PAYOUT to the dollar, every TOP RUNG? `??`
      const e = smooth(seg(t, T.nobody2, T.one2End + 0.4));
      // 9:16 can't hold both columns: it starts on the money and pans to the TOP RUNG? column by "top"
      const pan = P ? (ft >= T.which || (SLOT_ON && PAYOFF_P.hold) ? 1 : 0) : ease(t, T.nobody2 + PAYOFF_PAN.lead, T.top2 + PAYOFF_PAN.land);
      return P
        ? { p: [-13.6 + 0.6 * e + 12.0 * pan, 4.4 + 0.3 * e + 1.0 * pan, 14.4 - 0.6 * e - 2.0 * pan], tg: [-4.4 + 9.6 * pan, 5.0 + 0.3 * e + 1.4 * pan, 0], fov: 54, ap: AP.wide }
        : { p: [-15.2 + 0.8 * e + 6.0 * pan, 4.6 + 0.3 * e, 14.6 - 0.8 * e], tg: [-2.2 + 5.2 * pan, 5.0 + 0.3 * e, 0], fov: 38, ap: AP.wide };
    }
  }
  return { p: [0, 2, 10], tg: [0, 3, 0], fov: 40, ap: AP.wide };
}

/** the cloud's base (ladder-local y) at frame time ft */
function cloudLocal(id: string, ft: number) {
  if (id === 'dark') {
    let n = 0;
    for (const d of [T.dark1, T.dark2]) if (ft >= d) n++;
    return 7 + CLOUD.above - CLOUD.notch * n;
  }
  if (id === 'top' || id === 'black') return 7 + CLOUD.black;
  const lit = W.ladder.topLit({ rungs: W.ladderState(T, ft).rungs }, ft);
  return Math.max(2, lit) + CLOUD.above;
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = eTimes(ctx);
    W = await World.create(ctx);
    if (location.search.includes('edebug')) {
      const L = W.ladder;
      const loc = (v: THREE.Vector3) => L.group.worldToLocal(v.clone()).toArray().map((x) => +x.toFixed(2));
      for (const i of [1, 4, 5, 6, 7]) {
        const sp = (L as any).payoutSpan(i);
        console.warn('E-DEBUG span', i, JSON.stringify({ inner: loc(sp.inner), corner: loc(sp.corner), outer: loc(sp.outer), center: loc(sp.center), wrapped: sp.wrapped, h: sp.h }));
      }
      const tf = L.plateFrame(7, 'top');
      console.warn('E-DEBUG top7', JSON.stringify(loc(tf.center)), tf.w, 'rails', JSON.stringify((L as any).rails), 'origin', JSON.stringify(L.local(0, 0, 0).toArray()));
    }
  },
  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const id = shotId(ft);
    let k = 0;
    for (const s of T.climbs) k += kickAt(t, s, KICK_TAU);
    const sh = dip(k, KICK);
    const c = camera(id, t, cin.portrait, ft);
    const pos = W.local(...c.p).add(sh);
    const tg = W.local(...c.tg);
    levelShot(cin, pos, tg, { fov: c.fov, focus: c.focus ?? pos.distanceTo(tg), aperture: c.ap });

    const lad = W.ladderState(T, ft);
    W.update(cin, t, ft, { lad, master: lad.boom, back: { tBoom: T.boom, tBack: T.nobody2 }, T, cloud: W.local(0, cloudLocal(id, ft), 0).y, windows: 0.12 });

    const g = cin.grade;
    g.exposure = GRADE.exposure;
    g.bloom = GRADE.bloom;
    g.bloomRadius = GRADE.bloomRadius;
    g.halation = GRADE.halation;
    g.saturation = GRADE.saturation;
    g.contrast = GRADE.contrast;
    g.vignette = GRADE.vignette;
    void THREE;
  },
  shutter: (ctx, t) => {
    if (!T) return 0.5;
    // the payoff's pan to the TOP RUNG? column (9:16) is quick: a short shutter keeps the `??`s legible
    if (!ctx.cin.portrait && shotId(t) === 'payoff' && t > T.nobody2 + PAYOFF_PAN.lead && t < T.top2 + PAYOFF_PAN.land) return PAN_SHUTTER;
    return 0.5;
  },
  lyrics: (ctx, t): LyricLook => {
    const look = h3Look(ctx, t);
    if (!H3_SWAP.on || !T) return look;
    const P = ctx.cin.portrait;
    const [cut, before, after] = P ? [T.climb4, 'trillion', 'past'] : [T.climb2, 'open', 'column'];
    const id = shotId(t);
    return id === before || (id === after && t < cut + H3_SWAP.hold) ? { ...look, clearFirst: true } : look;
  },
};
function h3Look(ctx: Parameters<NonNullable<typeof section.lyrics>>[0], t: number): LyricLook {
  {
    const id = T ? shotId(t) : 'open';
    const P = ctx.cin.portrait;
    // never over a plate's numbers or the ring's lettering: low under the ladder's foot in the opening; high over the
    // dark rungs at the right in the trillion shot; high in the black sky at the left in the rung-7 hold; low-right
    // over the rungs in the price-list climb and the payoff; centred in the black
    // (until "Nobody knows…" arrives: it comes in where the payoff keeps it)
    if (id === 'black' && !(T && t >= T.nobody2 - NOBODY_ARRIVE)) return { ...CLIMB, place: 'mid' };
    if (id === 'open') return P ? { ...CLIMB, place: 0.88 } : SLOT_ON ? { ...CLIMB, place: 'low', ...OPEN_LYRIC_L } : { ...CLIMB, place: 'low' };
    if (id === 'trillion') return P ? { ...CLIMB, place: SLOT_ON ? TRILLION_P.place : 0.1 } : { ...CLIMB, place: 'low', x: 0.77, width: 0.38 };
    if (id === 'column') return P ? { ...CLIMB, place: 0.9 } : { ...CLIMB, place: 'low', ...COLUMN_LYRIC_L };
    // (while the camera cranes up past rungs 5–6, the enamel plates sit high-left and the prices low-left: the line
    // goes high-right, over the tower, and stays there through "In the dark", the same shot: it slid to the middle
    // on "ends" while the line was still sung, mv-sweep-5)
    if (id === 'past' || id === 'dark') return P ? { ...CLIMB, place: 0.9 } : { ...CLIMB, place: 'high', ...PAST_LYRIC_L };
    if (id === 'x5' && !P) return { ...CLIMB, ...X5_LYRIC_L };
    if (id === 'payoff' || id === 'x5' || id === 'black') return P ? { ...CLIMB, place: 0.9 } : { ...CLIMB, place: 'low', x: 0.66 };
    return { ...CLIMB, place: 'high' };
  }
}
export default section;
