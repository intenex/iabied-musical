import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { viewCamPose, ANCHOR, type Pose } from '../../../heroes/wd-view.ts';

/**
 * THE HAND-OFF FROM V1 TO V2 (mv-12, the polish pass): v1's last held view runs straight into v2's push into the
 * factory window with no cut between them, so both sections pose the print and the camera from here.
 *
 *  - V1_END: the print as v1 leaves it (v2's shot A continues it; r1 snapped the farmland, the sun, the road folk
 *    and the grade back to View 1's defaults at 61.31, a jump in the middle of a held shot).
 *  - windowPush(): a telephoto push into the window from behind the wire. The lens zooms and the camera barely
 *    moves, so nothing near the lens streaks past (r1 flew under the swallows and through the road folk,
 *    accelerating into the cut at up to 700 px a frame). One min-jerk move that starts in v1's instrumental tail
 *    (PUSH.lead after "die" ends) and lands PUSH.land before "AI"; it holds on the lit window until the cut.
 */

/** the print at v1's end (v1 eases into these; v2's shot A holds them): sun, farmland left, smoke, road folk */
export const V1_END = { sun: 0.52, field: 0.7, smoke: 0.85, androids: 0.85 };

/** the push: starts `lead` s after v1's last "die" ends, lands `land` s before "AI"; ends with `frame` world units of
 * the wall in frame height (16:9, 9:16), the camera raised `rise` (16:9, 9:16) so the window clears the figures on
 * the road and, in 9:16 (whose locked view stands a little right), the swallows on the wire in front of the lens; the aim
 * lands `shift` world units right of the window (9:16: so the works' door comes into the frame instead of being cut
 * by its right edge). Sweep 7: `frame` 5.2/7.0 → 5.6/7.6, so the whole hall holds at the print's detail round the lit
 * window (its bars, racks and spill: wd-view HALL_WINDOW) */
export const PUSH = { lead: -0.4, leadPort: -1.5, land: 0.2, frame: { land: 5.6, port: 7.6 }, rise: { land: 0.5, port: -0.4 }, shift: { land: 0, port: 0.45 } };

/** the push's shutter in 9:16 (a share of the frame; v1's tail ran at the default 0.5 and v2's shot A at 0.3): there the
 *  lens closes past the swallows and the wire in front of it, and at 0.3 to 0.5 they crossed the top of the frame as big
 *  soft smears, which a flat print cannot have (sweep 10); short, they go by as the print's own sharp shapes */
export const PUSH_SHUTTER_PORT = 0.1;

/** v1's held view before the push: the locked view with this much push toward the birds */
export const HELD_PUSH = 0.05;

/** the push's start for this aspect, after v1's last "die" ends (sweep 8: 9:16's zoom is the bigger and its frame 1920 tall, 29 px a frame at the frame's edge; it starts sooner, under the end of the line, where the first of a min-jerk move can't be seen) */
export const pushLead = (cin: Cinema) => (cin.portrait ? PUSH.leadPort : PUSH.lead);

/** THE PUSH PRINTED (sweep 10, round 11): how far wd-view's PUSH_PRINT is on (the hills wiped and keyed, one more cloud
 *  bar over the far flank), from the push's progress: none in the locked view, eased in from `from` to `to` of the way in
 *  (by ink alone: the hills' wipe, key and foot fade and the bar's opacity ease in, nothing grows); 16:9 only (in 9:16 the wall fills the frame and nothing of
 *  it shows). `?wdpushprint=0` (wd-view) = before. */
export const PUSH_PRINT_K = { from: 0.08, to: 0.45 };
export const pushPrintAt = (cin: Cinema, k: number) => (cin.portrait ? 0 : smooth(seg(k, PUSH_PRINT_K.from, PUSH_PRINT_K.to)));
/** the cloud bar's ink (round 11, second run): in with pushPrintAt, out over `PUSH_BAR_OUT` (seconds before "AI": from, to)
 *  so the print's glow before the cut to the mind (v2 A_GLOW, from 0.5 s before "AI") finds no white bar to bloom */
export const PUSH_BAR_OUT = [0.75, 0.35] as const;
export const pushBarAt = (cin: Cinema, k: number, t: number, ai: number) => pushPrintAt(cin, k) * (1 - smooth(seg(t, ai - PUSH_BAR_OUT[0], ai - PUSH_BAR_OUT[1])));

/** the push's progress (0..1, min-jerk) at t, between t0 (v1: "die" end + lead) and t1 ("AI" − land) */
export const pushK = (t: number, t0: number, t1: number) => minJerk(seg(t, t0, t1));

/** the camera's pose at push progress k (0 = v1's held view) */
export function windowPushPose(cin: Cinema, k: number): Pose & { focus: number } {
  const p0 = viewCamPose(cin, { push: HELD_PUSH });
  const win = ANCHOR.window.clone().add(new THREE.Vector3(cin.portrait ? PUSH.shift.port : PUSH.shift.land, 0, 0));
  const pos = p0.pos.clone().add(new THREE.Vector3(0, (cin.portrait ? PUSH.rise.port : PUSH.rise.land) * k, 0));
  const d = pos.distanceTo(win);
  // the lens: from the locked view's fov to the one that frames PUSH.frame of the wall, eased in log space
  const ta = Math.tan((p0.fov * Math.PI) / 360);
  const tb = (cin.portrait ? PUSH.frame.port : PUSH.frame.land) / 2 / d;
  const tk = ta * Math.pow(tb / ta, k);
  const fov = (2 * Math.atan(tk) * 180) / Math.PI;
  // the aim: the window's offset from the frame's centre (in frame heights) shrinks as the lens closes, so the
  // window grows where it stands and settles to the middle (no pan on top of the zoom)
  const toWin = win.clone().sub(pos).normalize();
  const toAim = p0.target.clone().sub(p0.pos).normalize();
  const ang0 = toWin.angleTo(toAim);
  if (ang0 < 1e-6) return { pos, target: win.clone(), fov, focus: d };
  const off0 = Math.tan(ang0) / ta;
  const ang = Math.atan(off0 * (1 - k) * tk);
  const axis = new THREE.Vector3().crossVectors(toWin, toAim).normalize();
  const dir = toWin.clone().applyAxisAngle(axis, ang);
  return { pos, target: pos.clone().addScaledVector(dir, d), fov, focus: d };
}
