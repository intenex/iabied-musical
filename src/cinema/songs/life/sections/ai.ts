import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { LIFE } from '../look.ts';
import { seg, smooth, lerp } from '../../../kit/anim.ts';
import { WlFrame, type Framing } from '../../../heroes/wl-frame.ts';
import { eTimes, type ETimes } from './e-time.ts';
import { Hall, hallWarm, initDawn, hallGrade, lampAt } from '../../../heroes/wl-hall.ts';
import { WlLabel, labelGrade } from '../../../heroes/wl-label.ts';
import { SHARED, LABEL_KIT } from '../copy.ts';
import { LABEL_W, WHOLE_CARD } from './d-label-shot.ts';
import { setVoid } from '../palette.ts';

/**
 * AI · ≈71.67–86.94 · THE LAST PANEL: NOBODY'S BUILT IT YET (builder E). Storyboard: docs/storyboard-19.md › AI.
 * Brief: docs/book/19-where-theres-life.md (the restatement: if anyone builds it, everyone dies; the Intro: it doesn't
 * exist yet, humanity could still decide not to build it; Ch. 12: the companies racing). The narrator (`lead`) sings
 * the AI couplet. Cut east from B's war: the last panel on its slate frame before the great east window, still in
 * grey light (the dawn's first step only: a warm line on the horizon). INK MEANS NOT BUILT.
 * Shots (frame-time windows from E's word times, e-time.ts; the hero is heroes/wl-frame.ts):
 *   S1 east     → "race"      the frame from the hall, the window behind it, a slow push: the plan on the linen
 *   S2 race     "race"        the horsemen half stitched, the caption HERE THEY RACE TO BUILD AN AI SMARTER THAN US
 *                             drawing itself in the designer's ink
 *   S3 it       "AI"          a track east along the race to IT, drawn in ink as she sings it: a vast shape, many eyes,
 *                             a smiling mask, labelled IT
 *   S4 thesis   "Build it"    the thesis inked across the top, IF ANYONE BUILDS IT, EVERYONE DIES (16:9 near and a little from
 *                             the west, `THESIS_L`: the IF whole, the race running off east under it; 9:16 `THESIS_P`, nearer and more from the
 *                             west, the IF and both lines whole)
 *   S5 macro    "But"         macro on IT: only ink on the weave, not one stitch ("built")
 *   S6 label    "yet,"        the museum label on its stand (SHARED.panels.last.label), held to read
 *   S7 needle   "decide"      the needle threaded with gold, parked in the linen beside the IF; held through the held
 *                             "decide" to the chorus
 * Words: copy.ts › SHARED.panels.last (+ E_AI). Edit map: ../EDIT.md › E.
 */

// ---------------------------------------------------------------- tweakables
/** how long each ink group takes to draw itself (s) after its word */
export const INK_DUR = { caption: 1.25, it: 1.6, thesis: 1.7 };
/** cuts: lead (s) before the keyed word */
export const CUT = { race: 0.28, it: 0.35, thesis: 0.32, macro: 0.3, label: 0.3, needle: -0.06 };
/** the opening shot: camera distance from the panel (16:9, 9:16), push over the shot (m), sideways offset (× dist) */
export const EAST = { dist: [2.6, 4.1] as [number, number], push: 0.3, side: [0.14, 0.03] as [number, number] };
/** the section opens on the race (sweep 9, critic #14): the 0.67 s establishing shot of the frame before the window
 *  ('east', its read-along high on the glass) cut mid-line between "they" and "race" and the line jumped to the frame's
 *  foot; true brings it back */
export const OPEN_EAST = false;
/** the label shot: how far the card sits above the frame's centre (fraction of the half-height), clear of the lyric */
export const LABEL_LIFT = 0.28;
/** the label shot's exposure (× the metered one): a white card under the window light glows otherwise */
export const LABEL_EXPOSURE = 1;
/** in 9:16 the card is printed narrower with bigger type (d-label-shot `LABEL_W`, as v1's, ch1's, ch2's, the bridge's
 * and the prayer's) and framed whole, its edges and a sliver of the stand's oak each side (`WHOLE_CARD`), filling the
 * width (sweep 7, window 11: the default-width card was framed on its type, its edges bled off both sides and its
 * small print was too small to read on a phone); its heading-to-last-line span sets the height's centre */
const LABEL_BOX = (lab: WlLabel) => {
  const bs = Array.from({ length: lab.blockCount }, (_, i) => lab.blockAt(i));
  return { u0: -WHOLE_CARD, v0: Math.min(...bs.map((b) => b.v0)), u1: 1 + WHOLE_CARD, v1: Math.max(...bs.map((b) => b.v1)) };
};
/** S7, 16:9: the needle shot framed wider than the hero's 'needle' macro (which the outro keeps): the aim this far from
 * the needle toward the IF (0..1), the distance (m), lift and the viewer's-right offset (m). Round 3, mv-19e: at
 * 0.26 m the IF was a few huge cropped strokes and a layman couldn't tell it was the warning, drawn but not stitched;
 * now the inked IF is whole, its sun around it, the gold-threaded needle parked beside it */
export const NEEDLE_L = { k: 0.6, dist: 0.46, lift: 0.02, side: 0.0 };
/** S7, 9:16: the same idea in the tall frame: the aim toward the IF (0..1) and the frame's width (m). The hero's
 * IF-alone framing (0.24 m, aimed left of the IF's middle) cut the F and left the needle out of frame */
export const NEEDLE_P = { k: 0.6, w: 0.31 };
/** S4 thesis, 16:9 (sweep 7 lens B: the square-on wide of the whole frame was much blank linen with the thesis small
 * and pale): nearer, on the line itself. The aim on the cloth (`x`, `y`, m from the working area's bottom-left), the
 * frame's width at the cloth (m), the fov, a yaw from the west (deg: the panel recedes to the east, toward IT) and the
 * slow push over the shot (m) */
export const THESIS_L = { x: 0.46, y: 0.27, w: 1.15, fov: 30, yaw: 10, push: 0.06 };
/** S4 thesis, 9:16 (sweep 7: it was the whole panel square-on, a thin band across the tall frame's middle with the
 * window above and the bench below): the same idea as 16:9 in the tall frame, nearer and more from the west so the
 * cloth recedes east: the IF whole and large at the near (left) side, ANYONE BUILDS IT, / EVERYONE DIES receding
 * from it. Same fields as THESIS_L (`w` = the frame's width at the aim) */
export const THESIS_P = { x: 0.44, y: 0.29, w: 0.78, fov: 34, yaw: 32, push: 0.04 };
/** the racers' stitching in time-lapse through the section (fraction stitched: start → end) */
export const RACE_STITCH = [0.38, 0.5] as const;

interface St {
  T: ETimes;
  frame: WlFrame;
  hall: Hall;
  label: WlLabel;
}
const ST = new WeakMap<SectionCtx, St>();

type Shot = 'east' | 'race' | 'it' | 'thesis' | 'macro' | 'label' | 'needle';
function shotAt(T: ETimes, ft: number): Shot {
  if (OPEN_EAST && ft < T.race - CUT.race) return 'east';
  if (ft < T.ai - CUT.it) return 'race';
  if (ft < T.build - CUT.thesis) return 'it';
  if (ft < T.but - CUT.macro) return 'thesis';
  if (ft < T.built + CUT.label) return 'macro';
  if (ft < T.decide + CUT.needle) return 'label';
  return 'needle';
}
function shotStart(T: ETimes, s: Shot) {
  return { east: T.aiStart, race: OPEN_EAST ? T.race - CUT.race : T.aiStart, it: T.ai - CUT.it, thesis: T.build - CUT.thesis, macro: T.but - CUT.macro, label: T.built + CUT.label, needle: T.decide + CUT.needle }[s];
}


/** the working lamp over the frame in this section: its place (out from the cloth, up), its share of the light, colour, and the exposure with it on */
const FRAME_LAMP = { out: 1.6, up: 1.0, k: 1.8, col: new THREE.Color(1.0, 0.76, 0.48), exposure: 0.72 };
const section: CinemaSection = {
  async setup(ctx) {
    const T = eTimes(ctx);
    initDawn(ctx.clock);
    const hall = new Hall();
    ctx.group.add(hall.group);
    const frame = await WlFrame.create(ctx.cin);
    ctx.group.add(frame.group);
    const label = await WlLabel.create(ctx.cin, { label: SHARED.panels.last.label, id: 'life/ai/label', medium: LABEL_KIT.lastMedium, ...(ctx.cin.portrait ? { width: LABEL_W.w9, body: LABEL_W.body } : {}) });
    label.set(frame.labelPlace());
    ctx.group.add(label.group);
    ST.set(ctx, { T, frame, hall, label });
    await hallWarm(ctx);
  },
  update(ctx, sub: SubFrame) {
    setVoid(ctx.cin); // frame order: the void by name (palette VOID)
    const st = ST.get(ctx);
    if (!st) return;
    const { T, frame, hall, label } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const s0 = shotStart(T, shot);
    const u = t - s0;
    hall.update(t, cin);

    // the panel: the race's ink and half its stitches are there; the caption, IT and the thesis draw on their words
    frame.update(sub.frameT, {
      ink: {
        race: 1,
        caption: seg(t, T.race, T.race + INK_DUR.caption),
        it: seg(t, T.ai, T.ai + INK_DUR.it),
        thesis: seg(t, T.build, T.build + INK_DUR.thesis),
      },
      stitch: { race: lerp(RACE_STITCH[0], RACE_STITCH[1], seg(t, T.aiStart, T.decide)) },
      needle: { mode: 'parked' },
    });

    let f: Framing;
    let ap = 0.006;
    const nrm = frame.normal();
    const up = new THREE.Vector3(0, 1, 0);
    // the viewer's right, facing the panel
    const right = new THREE.Vector3().crossVectors(up, nrm).normalize();
    let meter: { p: THREE.Vector3; n: THREE.Vector3; k?: number } | undefined = { p: frame.anchor('panel'), n: nrm };
    switch (shot) {
      case 'east': {
        // the frame before the great east window, from a little way down the hall: a slow push
        const tg = frame.anchor('panel').add(new THREE.Vector3(0, P ? 0.28 : 0.2, 0));
        const d0 = P ? EAST.dist[1] : EAST.dist[0];
        const d = d0 - EAST.push * smooth(seg(u, 0, 1.6));
        const pos = tg.clone().addScaledVector(nrm, d).addScaledVector(right, -(P ? EAST.side[1] : EAST.side[0]) * d).add(new THREE.Vector3(0, -0.1, 0));
        f = { pos, target: tg, fov: P ? 44 : 34, focus: pos.distanceTo(frame.anchor('panel')) };
        ap = 0.012;
        break;
      }
      case 'race': {
        const a = frame.framing('race', P);
        if (P) {
          // 9:16: the caption being inked over the two middle horsemen
          a.target = frame.cloth(0.6, 0.2);
          a.pos = a.target.clone().addScaledVector(nrm, 1.6);
          a.fov = 36;
        }
        f = { ...a, pos: a.pos.clone().addScaledVector(right, 0.05 * smooth(seg(u, 0, 1.4))) };
        ap = 0.006;
        break;
      }
      case 'it': {
        // cut to IT as she sings "AI": it draws itself; a slow drift
        const a = frame.framing('it', P);
        a.target.addScaledVector(right, P ? 0.0 : -0.07);
        a.pos.addScaledVector(nrm, P ? 0.5 : 0.36).addScaledVector(right, P ? 0.0 : -0.07);
        f = { ...a, pos: a.pos.clone().addScaledVector(right, -0.03 * smooth(seg(u, 0, 2.2))) };
        f.focus = f.pos.distanceTo(f.target);
        ap = 0.006;
        break;
      }
      case 'thesis': {
        // the thesis across the top as it's inked; in 9:16 the IF and the thesis's start
        const a = frame.framing('square', P);
        const TL = P ? THESIS_P : THESIS_L;
        const yaw = THREE.MathUtils.degToRad(TL.yaw);
        const hHalf = Math.atan(Math.tan(THREE.MathUtils.degToRad(TL.fov / 2)) * (P ? 9 / 16 : 16 / 9));
        const d = TL.w / 2 / Math.tan(hHalf);
        a.target = frame.cloth(TL.x, TL.y);
        const dir = nrm.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(right, -Math.sin(yaw));
        a.pos = a.target.clone().addScaledVector(dir, d);
        a.fov = TL.fov;
        const push = TL.push;
        const back = a.pos.clone().sub(a.target).normalize();
        f = { ...a, pos: a.pos.clone().addScaledVector(back, -push * smooth(seg(u, 0, 3.2))) };
        f.focus = f.pos.distanceTo(f.target);
        ap = 0.006;
        break;
      }
      case 'macro': {
        // IT up close: only ink on the weave, not one stitch; the mask above, its name on the scroll below
        const tg = frame.anchor('it').lerp(frame.anchor('itLabel'), P ? 0.45 : 0.62);
        const d = (P ? 0.7 : 0.46) - 0.07 * smooth(seg(u, 0, 2.6));
        const pos = tg.clone().addScaledVector(nrm, d).addScaledVector(up, 0.012);
        f = { pos, target: tg, fov: 30, focus: pos.distanceTo(tg) };
        ap = 0.003;
        break;
      }
      case 'label': {
        const v = P ? label.frameOn({ fov: 30, aspect: cin.aspect, fill: 0.92, box: LABEL_BOX(label) }) : label.frameOn({ fov: 26, aspect: cin.aspect, fill: 0.62 });
        // the card sits in the upper part of the frame, clear of the lyric tape
        const drop = new THREE.Vector3().subVectors(v.target, v.pos).normalize();
        const camUp = new THREE.Vector3().crossVectors(new THREE.Vector3().crossVectors(drop, up).normalize(), drop).normalize();
        const dist = v.pos.distanceTo(v.target);
        const shift = Math.tan(THREE.MathUtils.degToRad(v.fov / 2)) * dist * LABEL_LIFT;
        const target = v.target.clone().addScaledVector(camUp, -shift);
        const pos = v.pos.clone().addScaledVector(camUp, -shift).addScaledVector(drop, 0.012 * smooth(seg(u, 0, 2.4)));
        f = { pos, target, fov: v.fov, focus: v.focus };
        ap = 0.003;
        meter = { p: label.face(), n: label.normal(), k: 1 } as typeof meter;
        break;
      }
      case 'needle': {
        let a = frame.framing('needle', P);
        if (!P) {
          const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), nrm).normalize();
          const tg = frame.anchor('needle').lerp(frame.anchor('if'), NEEDLE_L.k);
          const pos = tg.clone().addScaledVector(nrm, NEEDLE_L.dist).add(new THREE.Vector3(0, NEEDLE_L.lift, 0)).addScaledVector(right, NEEDLE_L.side);
          a = { pos, target: tg, fov: a.fov, focus: pos.distanceTo(tg) };
        } else {
          const tg = frame.anchor('needle').lerp(frame.anchor('if'), NEEDLE_P.k);
          const hHalf = Math.atan(Math.tan(THREE.MathUtils.degToRad(a.fov / 2)) * (9 / 16));
          const pos = tg.clone().addScaledVector(nrm, NEEDLE_P.w / 2 / Math.tan(hHalf));
          a = { pos, target: tg, fov: a.fov, focus: pos.distanceTo(tg) };
        }
        f = { ...a, pos: a.pos.clone().addScaledVector(nrm, -0.012 * smooth(seg(u, 0, 3))) };
        f.focus = f.pos.distanceTo(frame.anchor('needle'));
        ap = 0.0016;
        meter = { p: frame.anchor('needle'), n: nrm };
        break;
      }
    }
    cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: ap });
    // detail levels for the eye (the frame's work sits outside the hall; the hall's own works too)
    frame.work.autoDetail(cin.camera.position);
    hall.lod(cin.camera.position);
    // the frame has its own working lamp over it before the sun comes (the cold window light turned the linen mauve)
    if (shot !== 'label') {
      const c = frame.anchor('panel');
      lampAt(c.clone().addScaledVector(nrm, FRAME_LAMP.out).add(new THREE.Vector3(0, FRAME_LAMP.up, 0)), c, nrm, t, FRAME_LAMP.k, 0.4, true, FRAME_LAMP.col);
    }
    hallGrade(cin, t, { ...(meter ? { meter } : {}), exposure: shot === 'label' ? LABEL_EXPOSURE : FRAME_LAMP.exposure });
    if (shot === 'label') labelGrade(cin);
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    if (!st) return { ...LIFE };
    const shot = shotAt(st.T, t);
    return { ...LIFE, place: shot === 'east' ? 'high' : 'low' };
  },
};
export default section;
