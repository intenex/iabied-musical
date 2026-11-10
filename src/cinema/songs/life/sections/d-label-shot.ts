import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { SHARED } from '../copy.ts';
import { panelFrame, HANGING } from '../../../heroes/wl-hall.ts';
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
 * 16:9 THE CARD UNDER ITS CLOTH (sweep 7, window 11; critic-w2 #1's second half: "frame every label with the cloth it
 * labels in the same frame, the hem soft above it, so it's never a card on bare wall"). In 16:9 a card under the
 * hanging hangs just under the hem, `gap` below it (between the hem at HANGING.bottom 1.30 m and the dado rail at
 * 1.0 m), and its read (`hemPose`) frames the card square-on with the hem and `show` m of the lower border across the
 * frame's top (the cloth stands 7 cm off the wall, so its edge reads in front of the card), the cards' bottom above
 * the read-along's share `tape` of the frame, the cards' span at most `fill` of the width; `show` 0.095 holds the whole
 * lower border, so its animals are never cut at the frame's top (0.06 cut them at the legs). Used by ch1 (Panel 2's
 * card); 9:16 keeps its cards at LABEL.sill under the dado rail (they are printed taller there, LABEL_W) and frames the
 * whole card. ch1's card hangs there for the whole section (no other shot of ch1 reaches it). v1's two cards, ch2's
 * and Panel 7's (window 12) are raised only while their own read is on screen (`hemSillIf`; the read is a cut in and
 * out, so the move is never seen) and hang at LABEL.sill under the dado rail in every other shot: hung under the hem
 * for the whole section they showed at the foot of a neighbour under the read-along (v1's walk S6 at 36.8, which
 * reaches ~1.1 m; ch2's procession wides at 170.0, ~1.12 m; the bridge's sheep shot at 214.0). Every one is raised
 * in 9:16 too (window 12; `hemSillIf`'s `p9`; v1 LABELS.hem9, ch1 and ch2 LABEL_HEM9, P7_HEM.p9; ch1's from its shot
 * on, as the Rise move after it sees the wall): held at the tall frame's top under the dado rail they left its lower
 * part bare wall; under the hem the border tops the frame and the dado rail sits low in it.
 */
/** the object line ("Wool and gilt thread on linen") on the cards after the first (v1's Panel 4 card keeps it): null,
 *  none (sweep 9, critic #10: every card repeated it, more small print to read beside a sung line). The prayer's
 *  sampler and the last panel's cards keep their own (LABEL_KIT.samplerMedium, lastMedium) */
export const LATER_MEDIUM: string | null = null;
export const HEM = { gap: 0.045, show: 0.095, tape: 0.25, fill: 0.62 };
/** where a card's top hangs (world y) in this aspect */
export const hemSill = (portrait: boolean) => (portrait ? LABEL.sill : HANGING.bottom - HEM.gap);
/** where a card's top hangs this frame: under the hem (16:9; 9:16 too with `p9`) only while its own read is on screen
 * (`own`, chosen on the frame time, so a cut hides the move), else under the dado rail */
export const hemSillIf = (portrait: boolean, own: boolean, p9 = false) => (own ? hemSill(portrait && !p9) : LABEL.sill);
/** 16:9: the square-on pose that frames `labs` (cards hung side by side at hemSill) with the hem across the top
 * (`tape`: the read-along's share at the frame's foot, more where its panel grows taller than one line's) */
export function hemPose(labs: WlLabel[], fov: number, aspect: number, o: { fill?: number; show?: number; tape?: number } = {}) {
  return underPose(labs, HANGING.bottom, fov, aspect, o);
}
/** the same framing under any edge at world y `edge` (the hem; the sampler's frame, prayer SAMPLER_CARD9) */
export function underPose(labs: WlLabel[], edge: number, fov: number, aspect: number, o: { fill?: number; show?: number; tape?: number } = {}) {
  const fill = o.fill ?? HEM.fill, show = o.show ?? HEM.show, tape = o.tape ?? HEM.tape;
  const n = labs[0].normal();
  const right = new THREE.Vector3(0, 1, 0).cross(n).normalize();
  const pts = labs.flatMap((l) => [l.face(0, 0.5), l.face(1, 0.5)]);
  const xs = pts.map((p) => p.dot(right));
  const span = Math.max(...xs) - Math.min(...xs);
  const yb = Math.min(...labs.map((l) => l.face(0.5, 0).y));
  const yt = edge + show;
  const H = Math.max((yt - yb) / (1 - tape), span / fill / aspect);
  const mid = (Math.max(...xs) + Math.min(...xs)) / 2;
  const face = labs[0].face(0.5, 0.5);
  const target = face.clone().addScaledVector(right, mid - face.dot(right)).setY(yt - H / 2);
  const d = H / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const pos = target.clone().addScaledVector(n, d);
  return { pos, target, fov, focus: d };
}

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
/** the card under the hem in its own read (hemPose): 16:9 the card's share of the frame's width at most (`fill`; the
 * height of the border, the card and the read-along's share usually sets the frame); 9:16 too (`p9`, window 12: held
 * at the frame's top under the dado rail it left the lower half of the tall frame bare wall, 217.0), the card at most
 * `pfill` of the width, the read-along's share `ptape` under it. Window 13, 9:16: `pdx` (m along the panel) centres the
 * card, and so the frame, on the huddle (its middle is ~1 cm west of P7_LABEL_X), and `pfill` 0.8 widens the frame a
 * little, so the flock is whole with a margin each side (the leftmost sheep was cut by the frame's left edge, 216.8) */
export const P7_HEM = { fill: 0.62, p9: true, pfill: 0.8, ptape: 0.3, pdx: -0.01 };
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
  private constructor(readonly lab: WlLabel, private readonly base: THREE.Vector3, private readonly right: THREE.Vector3) {}

  static async create(cin: Cinema, group: THREE.Object3D) {
    const lab = await WlLabel.create(cin, { label: SHARED.panels.life.label, id: 'life/bridge/label', medium: LATER_MEDIUM, width: cin.portrait ? LABEL_W.w9 : LABEL_W.w16, body: LABEL_W.body });
    const f = panelFrame('p7');
    const p = f.origin.clone().addScaledVector(f.right, P7_LABEL_X);
    p.z = 0;
    // under the dado rail; 16:9 raises it under the hem while its own read is on screen (hang, d-label-shot HEM)
    p.y = LABEL.sill - lab.h / 2;
    lab.set({ pos: p, yaw: Math.atan2(f.normal.x, f.normal.z) });
    group.add(lab.group);
    return new LabelShot(lab, p.clone(), f.right.clone());
  }

  /** hang the card for this frame: 16:9 under the hem, under the sheep, while `own` (the bridge's LABEL, the prayer's
   * P0: a cut in and out), else under the dado rail (it showed at the foot of the sheep shot, 214.0, under the
   * read-along) */
  hang(cin: Cinema, own: boolean) {
    const y = hemSillIf(cin.portrait, own, P7_HEM.p9) - this.lab.h / 2;
    // 9:16: along the panel by P7_HEM.pdx in its own read only (centred on the huddle)
    const p = this.base.clone().addScaledVector(this.right, cin.portrait && own && P7_HEM.p9 ? P7_HEM.pdx : 0).setY(y);
    if (!this.lab.group.position.equals(p)) {
      this.lab.group.position.copy(p);
      this.lab.group.updateMatrixWorld(true);
    }
  }

  /** the reading pose (fixed, with a slow drift in on t): the label square-on, a margin for the lyric below */
  pose(cin: Cinema, t: number, ft = t) {
    const P = cin.portrait;
    const fov = P ? 40 : 30;
    if (P && P7_HEM.p9) {
      // 9:16: the card under the hem (hang), the sheep's border across the frame's top, the read-along under the card
      const h = hemPose([this.lab], fov, cin.aspect, { fill: P7_HEM.pfill, tape: P7_HEM.ptape });
      return { pos: h.pos, target: h.target, fov, focus: h.focus };
    }
    if (P) {
      // 9:16: the whole card filling the width (READ9_SPLIT: the heading and Lewis's paragraph, then the gloss and
      // the AI line)
      const n = this.lab.blockCount;
      const steps: [number, number, number][] = READ9_SPLIT ? [[0, Math.min(2, n - 1), 0], [Math.min(3, n - 1), n - 1, READ9_SECOND]] : [[0, n - 1, 0]];
      const r = readBlocks(this.lab, cin, fov, steps, t, 0, ft);
      return { pos: r.pos, target: r.target, fov, focus: r.pos.distanceTo(r.target) };
    }
    // 16:9: the card under the hem (hang), square-on, the lower border's huddled sheep across the frame's top and the
    // read-along under the card (hemPose), drifting in DRIFT m over the hold
    const h = hemPose([this.lab], fov, cin.aspect, { fill: P7_HEM.fill });
    const k = ss(HOLD0, HOLD0 + 4.5, t);
    const pos = h.pos.clone().addScaledVector(this.lab.normal(), -DRIFT * k);
    return { pos, target: h.target, fov, focus: h.focus - DRIFT * k };
  }

  camera(cin: Cinema, t: number, ft: number) {
    const p = this.pose(cin, t, ft);
    cin.shot(p.pos, p.target, { fov: p.fov, focus: p.focus, aperture: 0.003 });
  }
}
