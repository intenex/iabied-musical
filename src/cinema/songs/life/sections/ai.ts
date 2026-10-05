import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { LIFE } from '../look.ts';
import { seg, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { WlFrame, type Framing } from '../../../heroes/wl-frame.ts';
import { eTimes, type ETimes } from './e-time.ts';
import { Hall, initDawn, hallGrade } from '../../../heroes/wl-hall.ts';
import { WlLabel } from '../../../heroes/wl-label.ts';
import { SHARED, LABEL_KIT } from '../copy.ts';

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
 *   S4 thesis   "Build it"    pull back square-on: the thesis inked across the top, IF ANYONE BUILDS IT, EVERYONE DIES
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
export const CUT = { race: 0.28, it: 0.35, thesis: 0.32, macro: 0.3, label: 0.02, needle: -0.06 };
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
  if (ft < T.race - CUT.race) return 'east';
  if (ft < T.ai - CUT.it) return 'race';
  if (ft < T.build - CUT.thesis) return 'it';
  if (ft < T.but - CUT.macro) return 'thesis';
  if (ft < T.yetEnd + CUT.label) return 'macro';
  if (ft < T.decide + CUT.needle) return 'label';
  return 'needle';
}
function shotStart(T: ETimes, s: Shot) {
  return { east: T.aiStart, race: T.race - CUT.race, it: T.ai - CUT.it, thesis: T.build - CUT.thesis, macro: T.but - CUT.macro, label: T.yetEnd + CUT.label, needle: T.decide + CUT.needle }[s];
}

const mixF = (a: Framing, b: Framing, u: number): Framing => ({
  pos: a.pos.clone().lerp(b.pos, u),
  target: a.target.clone().lerp(b.target, u),
  fov: lerp(a.fov, b.fov, u),
  focus: lerp(a.focus, b.focus, u),
});

const section: CinemaSection = {
  async setup(ctx) {
    const T = eTimes(ctx);
    initDawn(ctx.clock);
    const hall = new Hall();
    ctx.group.add(hall.group);
    const frame = await WlFrame.create(ctx.cin);
    ctx.group.add(frame.group);
    const label = await WlLabel.create(ctx.cin, { label: SHARED.panels.last.label, id: 'life/ai/label', medium: LABEL_KIT.lastMedium });
    label.set(frame.labelPlace());
    ctx.group.add(label.group);
    ST.set(ctx, { T, frame, hall, label });
  },
  update(ctx, sub: SubFrame) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T, frame, hall } = st;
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
    switch (shot) {
      case 'east': {
        const a = frame.framing('hall', P);
        const b = frame.framing('square', P);
        f = mixF(a, b, 0.18 + 0.12 * easeInOutCubic(seg(u, 0, 1.2)));
        ap = 0.02;
        break;
      }
      case 'race': {
        const a = frame.framing('race', P);
        f = { ...a, pos: a.pos.clone().add(new THREE.Vector3(0, 0, -0.04 * smooth(seg(u, 0, 1.4)))) };
        ap = 0.008;
        break;
      }
      case 'it': {
        const a = frame.framing('race', P);
        const b = frame.framing('it', P);
        b.pos.addScaledVector(frame.normal(), P ? 0.45 : 0.32);
        b.fov += 0;
        f = mixF(a, b, easeInOutCubic(seg(u, 0, 0.9)));
        ap = 0.006;
        break;
      }
      case 'thesis': {
        const a = frame.framing('it', P);
        a.pos.addScaledVector(frame.normal(), P ? 0.45 : 0.32);
        const b = frame.framing('square', P);
        f = mixF(a, b, easeInOutCubic(seg(u, 0, 1.1)));
        ap = 0.01;
        break;
      }
      case 'macro': {
        const a = frame.framing('it', P);
        f = { ...a, pos: a.pos.clone().addScaledVector(frame.normal(), -0.1 * smooth(seg(u, 0, 2.6))) };
        f.focus = f.pos.distanceTo(f.target);
        ap = 0.004;
        break;
      }
      case 'label': {
        const a = frame.framing('label', P);
        f = a;
        ap = 0.006;
        break;
      }
      case 'needle': {
        const a = frame.framing('needle', P);
        f = { ...a, pos: a.pos.clone().addScaledVector(frame.normal(), -0.015 * smooth(seg(u, 0, 3))) };
        f.focus = f.pos.distanceTo(f.target);
        ap = 0.0016;
        break;
      }
    }
    cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: ap });
    hallGrade(cin, t);
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    if (!st) return { ...LIFE };
    const shot = shotAt(st.T, t);
    return { ...LIFE, place: shot === 'thesis' || shot === 'east' ? 'low' : 'low' };
  },
};
export default section;
