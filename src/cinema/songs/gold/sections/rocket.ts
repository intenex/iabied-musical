import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { bookGrade } from '../../../heroes/gd-book.ts';
import { bandLook } from '../../../heroes/gd-figures.ts';
import { BOOK } from '../look.ts';
import { getBridge, gradeBridge, type Bridge } from './d-bridge.ts';
import { aim, key, camAt, type CamKey } from './d-cam.ts';
import { alchKeys } from './alch.ts';
import { RK } from './rocket-art.ts';
import { RS, stampContact } from './rocket-spread.ts';

/**
 * ROCKET · 147.5–173.6 · ROCKET FOUR (builder D). Storyboard: docs/storyboard-15.md › ROCKET. Brief:
 * docs/book/15-lead-into-gold.md (Ch. 11's rocket-four dialogue; notes 9–12: real rocket failure rates, and how the
 * "10 to 20 percent" was made). The same book, the bridge's last spread (rocket-spread.ts): the mother (an engineer
 * herself) on the left page with the table of real rocket numbers; ROCKET FOUR standing on the right page, the
 * breezy engineer at its foot.
 *
 * Shots (cuts by the FRAME's time, moves on sub.t; the camera continues alch's move across the cut):
 *   R1 CHILDREN "My children are on that rocket!"  the spread opens, low; the porthole opens on "children": her two
 *               children at the glass. "Tell me why it won't explode!"  on the mother, pointing
 *   R2 RELAX    "Relax! It won't! We didn't design it to!"  the engineer waves, hands on hips
 *   R3 NUMBERS  "Rockets blow up all the time when no one wants them to!"  down the table, row by row (30 in 100, 6 to
 *               8, about 1 for rockets that carry people); "Show me how you know!" the mother's flat palm
 *   R4 STAMP    "Can't know until we launch it!" the shrug, the pull-tab twitches on "launch"; "But the experts say…"
 *               the reader writes that one of them thinks it's more than half; on "twenty" the stamp prints
 *               10–20 IN 100 under "about 1 in 100"
 *   R5 TEN      "Ten or twenty percent?!"  the two rows, close: 1 burst in 100 above 10 to 20
 *   R6 CRAZY    "Only crazy people say it's more!"  a fool's cap drops onto the note about the expert
 *   R7 TALK     "That's how they talk about the AI."  the engineer folds down; behind him an AI maker stands up
 *   R8 ALL      "And the rocket is all of us."  the whole rocket, low; its hull door swings open on everyone aboard
 * Words: copy.ts › D_ROCKET, SHARED.rocket, SHARED.town. Word times: d-time.ts. Edit map: ../EDIT.md (D · ALCH + ROCKET).
 */

// ---------------------------------------------------------------- tweakables (cm across the short side; deg; s)
const APERTURE = 0.14;
/** R1: the spread, low; the push to the porthole (size) after "children" */
const R1_ELEV = 16;
/** R1 the two-shot (mother and rocket): how far round to her side the camera swings (deg), and the framing */
const TWO_AZ = -28;
const TWO_SIZE = 30;
const PORT_SIZE = 8.5;
/** the push to the porthole lands this long after "rocket" (in "My children are on that rocket!") and takes this long */
const PORT_LAND = 0.4;
const PORT_MOVE = 0.75;
/** figures: framing size and elevation, how high the target rides above the page */
const FIG_SIZE = 14;
const FIG_ELEV = 22;
const FIG_LIFT = 4.2;
/** the table: elevation and size; the stamp row's close-up */
const TABLE_ELEV = 58;
const TABLE_SIZE = 13.5;
const STAMP_SIZE = 11;
/** 9:16: the table's framing (its full width across the frame) */
const TABLE_P = 19.5;
/** the expert's note shots lean this far left (cm) so the fool's cap in the margin is in frame */
const NOTE_SHIFT = 1.6;
/** R8 the whole rocket */
const ALL_SIZE = 25;
const ALL_ELEV = 17;
/** R8 the push in through the open door to everyone aboard (cm across) */
const CROWD_SIZE = 11.5;

interface St {
  B: Bridge;
  keys: CamKey[];
}
const ST = new WeakMap<SectionCtx, St>();

function buildKeys(B: Bridge, P: boolean): CamKey[] {
  const { book, T } = B;
  const k: CamKey[] = alchKeys(B, P).filter((x) => x.t > T.those2 - 1);
  const rocketH = RK.rocket;
  const porthole = { x: rocketH.x + RK.hull.x + RK.port.x, lift: RK.hull.y + rocketH.h / 2 + RK.port.y };
  const tb = RK.table.y1 - 0.35 - 1.55;
  const rowY = (i: number) => tb - i * RK.rowH - 1.0;
  // R1 low from the mother's side: her (left page) and the rocket (right page) in one frame as the spread opens,
  // then in to the porthole
  k.push(key(T.my + 0.35, 0.75, aim(book, 1, P ? rocketH.x - 4 : -9.5, rocketH.y + 1.5, P ? 22 : TWO_SIZE, P, { elev: R1_ELEV, az: TWO_AZ, lift: 7.5, ap: APERTURE * 0.7 })));
  k.push(key(T.rocket + PORT_LAND, PORT_MOVE, aim(book, 1, porthole.x, rocketH.y, P ? PORT_SIZE * 0.85 : PORT_SIZE, P, { elev: 12, lift: porthole.lift, ap: APERTURE * 0.6 }), 0.01));
  // "Tell me why it won't explode!": a cut to the mother, pointing
  k.push(key(T.tell, 0, aim(book, -1, RS.mother.x + 1.2, RS.mother.y, P ? 12 : FIG_SIZE, P, { elev: FIG_ELEV, lift: FIG_LIFT, az: 12, ap: APERTURE }), 0.02));
  // R2 the engineer at the rocket's foot
  k.push(key(T.relax + 0.2, 0.6, aim(book, 1, RS.engineer.x - 1.5, RS.engineer.y + 0.5, P ? 12 : FIG_SIZE + 1, P, { elev: FIG_ELEV, lift: FIG_LIFT + 0.5, az: -10, ap: APERTURE }), 0.012));
  // R3 the table, row by row
  // (9:16: the table's full width is the frame's width, so one framing holds every row)
  if (P) k.push(key(T.rockets + 0.3, 0.65, aim(book, -1, 0, rowY(1), TABLE_P, P, { elev: TABLE_ELEV + 6, ap: APERTURE * 0.6 }), 0.01));
  else {
    k.push(key(T.rockets + 0.3, 0.65, aim(book, -1, 0, rowY(0), TABLE_SIZE, P, { elev: TABLE_ELEV, ap: APERTURE * 0.8 })));
    k.push(key(T.time + 0.35, 0.6, aim(book, -1, 0, rowY(1), TABLE_SIZE, P, { elev: TABLE_ELEV, ap: APERTURE * 0.8 })));
    k.push(key(T.wants + 0.3, 0.6, aim(book, -1, 0, rowY(2), TABLE_SIZE, P, { elev: TABLE_ELEV, ap: APERTURE * 0.8 })));
  }
  // "Show me how you know!": back to see her with the table
  k.push(key(T.show + 0.35, 0.6, aim(book, -1, -1.5, 1.5, P ? 18 : 23, P, { elev: 38, lift: 2, ap: APERTURE * 0.7 })));
  // R4 the shrug and the pull-tab; then the reader's note; then the stamp's row
  k.push(key(T.cant + 0.35, 0.6, aim(book, 1, 2.8, -10, P ? 13 : 17, P, { elev: 28, lift: 3, az: -6, ap: APERTURE })));
  const noteX = RS.expertsNote.x + RS.expertsNote.w / 2 - NOTE_SHIFT * (P ? 1.6 : 1);
  k.push(key(T.experts + 0.25, 0.55, aim(book, -1, noteX, RS.expertsNote.y - 1.3, P ? 12.5 : 12, P, { elev: 55, ap: APERTURE * 0.8 })));
  k.push(key(stampContact(B.rocket.times!) - 0.15, 0.6, aim(book, -1, 0, rowY(3) + 0.3, P ? TABLE_P : STAMP_SIZE + 2, P, { elev: 60, ap: APERTURE * 0.8 })));
  // R5 the two rows close
  k.push(key(T.ten2 + 0.15, 0.45, aim(book, -1, 0, (rowY(2) + rowY(3)) / 2, P ? TABLE_P - 0.5 : STAMP_SIZE, P, { elev: 62, ap: APERTURE * 0.8 }), 0.03));
  // R6 the note, as the fool's cap drops in the margin beside it
  k.push(key(T.crazy - 0.15, 0.4, aim(book, -1, noteX, RS.expertsNote.y - 1.2, P ? 12.5 : 12.5, P, { elev: 52, ap: APERTURE * 0.8 }), 0.01));
  // R7 the engineer folds down: behind him the AI maker
  k.push(key(T.thats + 0.3, 0.6, aim(book, 1, RS.boss.x - 1.2, RS.boss.y, P ? 12.5 : 14, P, { elev: 20, lift: FIG_LIFT + 0.4, az: -8, ap: APERTURE }), 0.01));
  // R8 the whole rocket, low; the door opens on everyone
  k.push(key(T.and + 0.35, 0.9, aim(book, 1, rocketH.x - 0.5, rocketH.y, P ? 26 : ALL_SIZE, P, { elev: ALL_ELEV, lift: 11, ap: APERTURE * 0.6 })));
  // then in through the open door to the people aboard, from "all" to the section's end
  const door = { x: rocketH.x + RK.hull.x, lift: RK.hull.y + rocketH.h / 2 };
  k.push(key(T.usEnd + 0.4, T.usEnd + 0.4 - (T.all - 0.2), aim(book, 1, door.x, rocketH.y, P ? CROWD_SIZE * 0.9 : CROWD_SIZE, P, { elev: 12, az: -6, lift: door.lift, ap: APERTURE * 0.6 }), 0.012));
  return k;
}

const section: CinemaSection = {
  async setup(ctx) {
    const B = await getBridge(ctx);
    B.attach(ctx);
    ST.set(ctx, { B, keys: buildKeys(B, ctx.cin.portrait) });
  },
  prepare(ctx, t) {
    ST.get(ctx)?.B.prepare(t);
  },
  update(ctx, sub) {
    const st = ST.get(ctx)!;
    const { B } = st;
    B.attach(ctx);
    B.update(sub.t);
    const p = camAt(st.keys, sub.t);
    ctx.cin.shot(p.pos, p.target, { fov: p.fov, aperture: p.ap });
    ctx.cin.scene.background = new THREE.Color(0x070504);
    bookGrade(ctx.cin.grade);
    gradeBridge(ctx.cin.grade);
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    const low: LyricLook = { ...BOOK, place: P ? 0.85 : 0.87 };
    if (!st) return low;
    const { T, rocket } = st.B;
    // the singers' banderoles beside them when they're in the shot; low when the table fills it
    const onTable = t >= T.rockets && t < T.show + 0.2;
    if (onTable) return low;
    if (t < T.relax - 0.4 || (t >= T.rockets - 0.4 && t < T.cant - 0.4) || (t >= T.ten2 - 0.4 && t < T.only - 0.4)) {
      if (t >= T.ten2 - 0.4) return low;
      // the two-shot: keep the scroll low under her, off the rocket's porthole
      if (t < T.rocket + PORT_LAND - PORT_MOVE) return P ? low : { ...BOOK, place: 0.86, x: 0.36, align: 'center', width: 0.5 };
      return { ...BOOK, ...bandLook(ctx.cin, rocket.mother, { up: 0.04 }) };
    }
    if (t < T.thats - 0.4) {
      if (t >= T.experts - 0.3) return low;
      return { ...BOOK, ...bandLook(ctx.cin, rocket.engineer, { up: 0.04 }) };
    }
    return { ...BOOK, place: P ? 0.86 : 'low' };
  },
};
export default section;
