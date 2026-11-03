import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { SHARED } from '../copy.ts';
import { panelFrame } from '../../../heroes/wl-hall.ts';
import { WlLabel, LABEL } from '../../../heroes/wl-label.ts';
import { smooth, seg } from '../../../kit/anim.ts';

const ss = (a: number, b: number, x: number) => smooth(seg(x, a, b));

/** a label's card width per aspect (m): 9:16 prints it narrower (more lines, bigger type in the tall frame) */
export const LABEL_W = { w16: 0.32, w9: 0.2, body: 0.0098 };
/** 9:16: the read group's top sits at this fraction of the frame's height */
const TOP_FRAC = 0.06;
/** 9:16: frame the whole card's width (its edges and a sliver of wall each side, `WHOLE_CARD` of the card's width), not
 * just its type (window 10: framed on the type at 0.94 of the width, the card bled off both sides of the frame) */
export const WHOLE_CARD = 0.03;

/**
 * 9:16 reading: step the lens through a label's blocks, one group at a time, each filling the width.
 * steps = [[k0, k1, tStart], …] (blocks k0..k1 from tStart). Since the polish pass (2026-10-23) the lens CUTS from
 * one group to the next (chosen on the frame time `ft`: a clean cut, never a 0.35 s whip down the card); pass
 * `ease` > 0 to move instead. Returns a { pos, target } pose, the group raised in the frame so the lyric has the bottom.
 */
export function readBlocks(lab: WlLabel, cin: Cinema, fov: number, steps: [number, number, number][], t: number, ease = 0, ft = t) {
  const pose = (k0: number, k1: number) => {
    const bs = Array.from({ length: k1 - k0 + 1 }, (_, i) => lab.blockAt(k0 + i));
    const box = { u0: Math.min(-WHOLE_CARD, ...bs.map((b) => b.u0 - 0.03)), u1: Math.max(1 + WHOLE_CARD, ...bs.map((b) => b.u1 + 0.03)), v0: Math.min(...bs.map((b) => b.v0)), v1: Math.max(...bs.map((b) => b.v1)) };
    const f = lab.frameOn({ fov, aspect: cin.aspect, fill: 0.94, box });
    // set the group's top at TOP_FRAC of the frame (move the eye down): the read-along keeps the bottom, clear of the card
    const H = 2 * f.pos.distanceTo(f.target) * Math.tan(THREE.MathUtils.degToRad(fov) / 2);
    const groupTop = lab.face(0.5, box.v1);
    const lift = new THREE.Vector3(0, groupTop.y - f.target.y - (0.5 - TOP_FRAC) * H, 0);
    return { pos: f.pos.clone().add(lift), target: f.target.clone().add(lift) };
  };
  let i = 0;
  while (i + 1 < steps.length && (ease > 0 ? t : ft) >= steps[i + 1][2]) i++;
  const cur = pose(steps[i][0], steps[i][1]);
  if (i === 0 || ease <= 0) return cur;
  const prev = pose(steps[i - 1][0], steps[i - 1][1]);
  const k = smooth(seg(t, steps[i][2], steps[i][2] + ease));
  return { pos: prev.pos.lerp(cur.pos, k), target: prev.target.lerp(cur.target, k) };
}

/**
 * PANEL 7's MUSEUM LABEL and the shot that reads it (builder D): the bridge ends on it ("Not huddled, frightened,
 * in the dark": down from the huddled sheep in the lower border to the label under them) and the prayer opens
 * holding it for a second more, so the same camera runs in both sections and the section change is invisible.
 * The label says who C. S. Lewis was, what he wrote in 1948, and that he wasn't calling the danger unreal
 * (SHARED.panels.life.label).
 */

/** where along Panel 7 (panel-x, m) the sheep huddle in the lower border and the label hangs under them: just east of where the morning sun's patch ends on the wall (sunAt: lit to ≈4.75, shade from ≈4.8 at 214 s), so they huddle in the dark with the people in the sun beside them (wl-border BORDER_PANEL.p7 matches) */
export const P7_LABEL_X = 5.0;
/** the hold: from when the camera has come down to the label, how slowly it drifts in (m over the hold) */
const DRIFT = 0.03;
/** the shot's fixed time base: the hold drifts from HOLD0 (s, the bridge's "frightened") */
export const HOLD0 = 214.8;
/** 9:16: read a label's block groups in turn, cutting between them (READ9_SECOND here, prayer.ts's for the sampler's
 * label), or hold the whole card in one framing. Round 3: off. The whole card fits the width above the read-along,
 * and the cut between groups (the same card at the same size) read as the card leaping ~400 px up in one frame,
 * its last lines left over bare wall (216.8, 234.8) */
export const READ9_SPLIT = false;
/** 9:16, READ9_SPLIT only: when the lens moves on from Lewis's paragraph to the gloss and the AI line (s; the label
 * holds to ≈218.0) */
const READ9_SECOND = 216.75;

export class LabelShot {
  private constructor(readonly lab: WlLabel) {}

  static async create(cin: Cinema, group: THREE.Object3D) {
    const lab = await WlLabel.create(cin, { label: SHARED.panels.life.label, id: 'life/bridge/label', width: cin.portrait ? LABEL_W.w9 : LABEL_W.w16, body: LABEL_W.body });
    const f = panelFrame('p7');
    const p = f.origin.clone().addScaledVector(f.right, P7_LABEL_X);
    p.z = 0;
    p.y = LABEL.sill - lab.h / 2;
    lab.set({ pos: p, yaw: Math.atan2(f.normal.x, f.normal.z) });
    group.add(lab.group);
    return new LabelShot(lab);
  }

  /** the reading pose (fixed, with a slow drift in on t): the label square-on, a margin for the lyric below */
  pose(cin: Cinema, t: number, ft = t) {
    const P = cin.portrait;
    const fov = P ? 40 : 30;
    if (P) {
      // 9:16: the whole card filling the width (READ9_SPLIT: the heading and Lewis's paragraph, then the gloss and
      // the AI line)
      const n = this.lab.blockCount;
      const steps: [number, number, number][] = READ9_SPLIT ? [[0, Math.min(2, n - 1), 0], [Math.min(3, n - 1), n - 1, READ9_SECOND]] : [[0, n - 1, 0]];
      const r = readBlocks(this.lab, cin, fov, steps, t, 0, ft);
      return { pos: r.pos, target: r.target, fov, focus: r.pos.distanceTo(r.target) };
    }
    const f = this.lab.frameOn({ fov, aspect: cin.aspect, fill: 0.62, offset: [0.02, -0.035] });
    const k = ss(HOLD0, HOLD0 + 4.5, t);
    const n = this.lab.normal();
    const pos = f.pos.clone().addScaledVector(n, -DRIFT * k);
    // aim a little below the card's centre so the read-along has the wall under it
    const target = f.target.clone().add(new THREE.Vector3(0, -0.03, 0));
    return { pos, target, fov, focus: pos.distanceTo(f.target) };
  }

  camera(cin: Cinema, t: number, ft: number) {
    const p = this.pose(cin, t, ft);
    cin.shot(p.pos, p.target, { fov: p.fov, focus: p.focus, aperture: 0.003 });
  }
}
