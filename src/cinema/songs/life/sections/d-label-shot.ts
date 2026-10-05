import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { SHARED } from '../copy.ts';
import { panelFrame } from '../../../heroes/wl-hall.ts';
import { WlLabel, LABEL } from '../../../heroes/wl-label.ts';
import { smooth, seg } from '../../../kit/anim.ts';

const ss = (a: number, b: number, x: number) => smooth(seg(x, a, b));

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

export class LabelShot {
  private constructor(readonly lab: WlLabel) {}

  static async create(cin: Cinema, group: THREE.Object3D) {
    const lab = await WlLabel.create(cin, { label: SHARED.panels.life.label, id: 'life/bridge/label', width: 0.32, body: 0.0098 });
    const f = panelFrame('p7');
    const p = f.origin.clone().addScaledVector(f.right, P7_LABEL_X);
    p.z = 0;
    p.y = LABEL.sill - lab.h / 2;
    lab.set({ pos: p, yaw: Math.atan2(f.normal.x, f.normal.z) });
    group.add(lab.group);
    return new LabelShot(lab);
  }

  /** the reading pose (fixed, with a slow drift in on t): the label square-on, a margin for the lyric below */
  pose(cin: Cinema, t: number) {
    const P = cin.portrait;
    const fov = P ? 40 : 30;
    const f = this.lab.frameOn({ fov, aspect: cin.aspect, fill: P ? 0.9 : 0.62, offset: [0.02, P ? -0.06 : -0.035] });
    const k = ss(HOLD0, HOLD0 + 4.5, t);
    const n = this.lab.normal();
    const pos = f.pos.clone().addScaledVector(n, -DRIFT * k);
    // aim a little below the card's centre in 16:9 so the read-along has the wall under it
    const target = f.target.clone().add(new THREE.Vector3(0, P ? -0.05 : -0.03, 0));
    return { pos, target, fov, focus: pos.distanceTo(f.target) };
  }

  camera(cin: Cinema, t: number, _ft: number) {
    const p = this.pose(cin, t);
    cin.shot(p.pos, p.target, { fov: p.fov, focus: p.focus, aperture: 0.003 });
  }
}
