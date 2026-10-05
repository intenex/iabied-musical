import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { CLIMB } from '../look.ts';
import { hit, shake, smooth, seg, easeInOutCubic } from '../../../kit/anim.ts';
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
/** apertures (world m) */
const AP = { wide: 0.03, mid: 0.045, rack: 0.07 };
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

/** the PAYOUT plate's centre x and width (ladder-local) */
function payoutX(i: number) {
  const pf = W.ladder.plateFrame(i, 'payout');
  const local = W.ladder.group.worldToLocal(pf.center.clone());
  return { x: local.x, w: pf.w, y: local.y };
}

/** the camera for a shot at time t, in ladder-local metres (z toward the set roof) */
function camera(id: string, t: number, P: boolean): Cam {
  switch (id) {
    case 'open': {
      // from the set roof's edge (about 25 m away and 6 m below the foot platform), a slow crane up
      const e = easeInOutCubic(seg(t, T.hookStart, T.climb2));
      return P
        ? { p: [-1.2, -4.6 + 1.6 * e, 24.5 - 1.5 * e], tg: [-1.2, 4.2 + 0.8 * e, 0], fov: 50, ap: AP.wide }
        : { p: [-1.6, -4.6 + 1.6 * e, 24.5 - 1.5 * e], tg: [-1.6, 3.6 + 0.8 * e, 0], fov: 32, ap: AP.wide };
    }
    case 'column': {
      const e = smooth(seg(t, T.climb2, T.climb3));
      const q = payoutX(2);
      const xEnd = q.x - q.w / 2;
      return P
        ? { p: [xEnd - 1.6 + 0.6 * e, 1.0 + 0.3 * e, 6.2 - 0.6 * e], tg: [q.x + 0.4, 3.0, 0], fov: 50, ap: AP.mid }
        : { p: [xEnd - 2.6 + 0.8 * e, 1.1 + 0.3 * e, 5.4 - 0.5 * e], tg: [q.x + 0.6, 2.8, 0], fov: 38, ap: AP.mid };
    }
    case 'trillion': {
      const e = easeInOutCubic(seg(t, T.trillion + 0.6, T.climb4 - 0.05));
      const q = payoutX(4);
      return P
        ? { p: [q.x + 0.5, 4.0, 7.0 + 2.6 * e], tg: [q.x + 0.5 + 0.6 * e, 4.05 + 0.4 * e, 0], fov: 50, ap: AP.mid }
        : { p: [q.x + 1.4, 3.95, 5.2 + 3.0 * e], tg: [q.x + 1.2 + 0.8 * e, 4.05, 0], fov: 38, ap: AP.mid };
    }
    case 'past':
    case 'dark': {
      // crane up rung by rung (5 on "Climb", 6 on "nobody", 7 on "ladder"), then hold on rung 7: the number and the
      // enamel plate, the crew at the right edge; a slow push through "In the dark"
      const up = smooth(seg(t, T.climb4 - 0.1, T.climb4 + 0.6)) + smooth(seg(t, T.nobody1 - 0.1, T.nobody1 + 0.6)) + smooth(seg(t, T.ladder - 0.15, T.ladder + 0.7));
      const y = 4.9 + up;
      const q = payoutX(7);
      const ex = q.x - q.w / 2 - 0.35 - 1.15; // the enamel plate's centre
      const push = smooth(seg(t, T.ends, T.every));
      const cx = (ex + 1.4) / 2;
      return P
        ? { p: [q.x - 0.3, y - 0.15, 9.6 - 0.9 * push], tg: [q.x - 0.3, y + 0.05, 0], fov: 52, ap: AP.mid }
        : { p: [cx, y - 0.2, 9.4 - 1.1 * push], tg: [cx, y + 0.05, 0], fov: 38, ap: AP.mid };
    }
    case 'x5': {
      // the chaser's head climbs a plate per word; the camera climbs with it up the whole price list
      let head = 0;
      for (const w of T.chase) head += smooth(seg(t, w - 0.08, w + 0.32));
      const y = 1.3 + head * 0.98;
      return P
        ? { p: [-4.2, y - 0.4, 7.2], tg: [-3.2, y + 0.5, 0], fov: 54, ap: AP.mid }
        : { p: [-4.0, y - 0.5, 6.4], tg: [-2.6, y + 0.3, 0], fov: 42, ap: AP.mid };
    }
    case 'top': {
      const e = easeInOutCubic(seg(t, T.and, T.boom));
      return P
        ? { p: [0.6, 6.6, 4.8], tg: [0.1, 8.4 + 7 * e, -0.5 * e], fov: 56, ap: AP.wide }
        : { p: [0.8, 6.7, 4.4], tg: [0.1, 8.0 + 6.5 * e, -0.5 * e], fov: 46, ap: AP.wide };
    }
    case 'black': {
      // the TOP RUNG? column from its outer side, looking up it: the `??`s the only light
      const tf = W.ladder.plateFrame(7, 'top');
      const lc = W.ladder.group.worldToLocal(tf.center.clone());
      const e = smooth(seg(t, T.boom, T.nobody2));
      return P
        ? { p: [lc.x + 1.8, 5.2, 4.6 - 0.5 * e], tg: [lc.x - 0.2, 6.6, 0], fov: 48, ap: AP.mid }
        : { p: [lc.x + 2.6, 5.1, 4.0 - 0.5 * e], tg: [lc.x - 0.3, 6.4, 0], fov: 40, ap: AP.mid };
    }
    case 'payoff': {
      // the whole world ladder from the set roof's side: every PAYOUT to the dollar, every TOP RUNG? `??`
      const e = smooth(seg(t, T.nobody2, T.one2End + 0.4));
      const q = payoutX(7);
      const cx = P ? q.x * 0.55 : (q.x - q.w / 2 + 4.5) / 2;
      return P
        ? { p: [cx, 3.6 + 0.4 * e, 15.5 - 0.8 * e], tg: [cx, 4.4 + 0.4 * e, 0], fov: 50, ap: AP.wide }
        : { p: [cx, 3.4 + 0.4 * e, 12.5 - 0.8 * e], tg: [cx, 4.2 + 0.4 * e, 0], fov: 38, ap: AP.wide };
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
  },
  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const id = shotId(ft);
    let k = 0;
    for (const s of T.climbs) k += hit(t, s, KICK_TAU);
    const sh = shake(t, KICK * Math.min(1, k), 9);
    const c = camera(id, t, cin.portrait);
    const pos = W.local(...c.p).add(sh);
    const tg = W.local(...c.tg);
    levelShot(cin, pos, tg, { fov: c.fov, focus: c.focus ?? pos.distanceTo(tg), aperture: c.ap });

    const lad = W.ladderState(T, ft);
    W.update(cin, t, ft, { lad, master: lad.boom, T, cloud: W.local(0, cloudLocal(id, ft), 0).y, windows: 0.12 });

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
  lyrics: (ctx, t): LyricLook => {
    const id = T ? shotId(t) : 'open';
    // high in the black above the ladder; low under the plates in the rung-7 hold (the plates fill the top); centred
    // in the black
    if (id === 'black') return { ...CLIMB, place: 'mid' };
    if (id === 'past' || id === 'dark') return { ...CLIMB, place: 'low' };
    return { ...CLIMB, place: 'high' };
  },
};
export default section;
