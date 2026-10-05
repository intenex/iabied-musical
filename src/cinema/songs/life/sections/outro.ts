import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { LIFE } from '../look.ts';
import { seg, smooth, easeInOutCubic } from '../../../kit/anim.ts';
import { WlFrame, type Framing } from '../../../heroes/wl-frame.ts';
import { Hall, hallWarm, initDawn, hallGrade, dawn } from '../../../heroes/wl-hall.ts';
import { SHARED } from '../copy.ts';
import { eTimes, type ETimes } from './e-time.ts';
import { EndCard } from './e-card.ts';
import { labelGrade } from '../../../heroes/wl-label.ts';

/**
 * OUTRO · 280.75–291.57 · THE SUN OVER THE SILL (builder E). Storyboard: docs/storyboard-19.md › OUTRO. Brief:
 * docs/book/19-where-theres-life.md (Closing Words: the last word is a task, not a comfort). The narrator whispers
 * "And win." over one soft piano chord that rings to the end. Never dark: full morning, the sun climbing (A's dawn,
 * step 7 on "And").
 * Shots (frame-time windows from E's word times, e-time.ts; the hero is heroes/wl-frame.ts):
 *   O1 sill     280.75 → "win." +   on the whispered "And win.": low before the frame, on the line from its top edge
 *                                  (over the gold IF) to the sun: the disc, glowing through the linen, rises over the
 *                                  frame's top into the window (the sun clears the sill: A's dawn, last step)
 *   O2 needle   → the card          the needle resting in the linen beside the finished gold IF, its gold tail
 *   O3 card     ≈286.4 → 291.57    the end card propped on the shelf under the IF (SHARED.endCard), the IF, the
 *                                  needle and the sun behind it; held to the last frame (≥ 4.5 s)
 * Words: copy.ts › SHARED.endCard (order E_OUTRO.card). Edit map: ../EDIT.md › E.
 */

// ---------------------------------------------------------------- tweakables
/** O1 → O2: after the whisper's "win." ends (s) */
export const SILL_AT = 0.35;
/** O1: the camera is fixed on the line to where the sun stands this long after "And" (s): before it the disc is still
 *  behind the frame (glowing through the cloth), after it clear over the top edge */
export const SILL_ALIGN = 0.9;
/** O2 → O3: the card's shot starts this long before the end (s); it must hold ≥ 4.5 s */
export const CARD_HOLD = 5.2;
/** O2: the camera's distance back along the sun line from just over the frame's top above the IF (m), and how far
 *  below the top edge it aims (so the top edge sits a little above the frame's centre) */
export const SILL = { dist: [4.4, 5.6] as [number, number], over: 0.05, lift: 0.0, fov: [17, 28] as [number, number] };
/** exposure per shot (× the metered one): the sill is exposed for the window, so the sun and the warm sky read and the
 *  frame stands against them with its linen glowing */
export const EXPOSURE = { sill: 0.2, needle: 0.9, card: 0.8 };
/** how much bloom the sun throws in the sill shot (hallGrade's bloom option) */
export const SILL_BLOOM = 4;
/** O3: the camera's distance from the card (m), its height above the card's centre, and the fov */
export const CARD_CAM = { dist: [0.95, 1.1] as [number, number], up: [0.02, 0.1] as [number, number], fov: [34, 38] as [number, number] };

interface St {
  T: ETimes;
  frame: WlFrame;
  hall: Hall;
  card: EndCard;
}
const ST = new WeakMap<SectionCtx, St>();

type Shot = 'sill' | 'needle' | 'card';
function shotAt(T: ETimes, ft: number): Shot {
  if (ft < T.win9End + SILL_AT) return 'sill';
  if (ft < T.end - CARD_HOLD) return 'needle';
  return 'card';
}
function shotStart(T: ETimes, s: Shot) {
  return { sill: T.outroStart, needle: T.win9End + SILL_AT, card: T.end - CARD_HOLD }[s];
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = eTimes(ctx);
    initDawn(ctx.clock);
    const hall = new Hall();
    ctx.group.add(hall.group);
    const frame = await WlFrame.create(ctx.cin);
    ctx.group.add(frame.group);
    const card = await EndCard.create(SHARED.endCard);
    card.place(frame);
    ctx.group.add(card.group);
    ST.set(ctx, { T, frame, hall, card });
    await hallWarm(ctx);
  },
  update(ctx, sub: SubFrame) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T, frame, hall, card } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const u = t - shotStart(T, shot);
    hall.update(t, cin);
    // the panel as the final left it: everything stitched but IT (only ever ink), the needle back in the linen
    frame.update(sub.frameT, {
      stitch: { race: 0.5, if: 1, thesis: 1, sun: 1, rest: 1 },
      needle: { mode: 'parked' },
      bloom: 1,
      glint: 0.4,
    });
    const nrm = frame.normal();
    let f: Framing;
    let ap = 0.003;
    let meter: { p: THREE.Vector3; n: THREE.Vector3; k?: number } | undefined;
    switch (shot) {
      case 'needle': {
        const a = frame.framing('needle', P);
        f = { ...a, pos: a.pos.clone().addScaledVector(nrm, 0.03 - 0.02 * smooth(seg(u, 0, 3))) };
        f.focus = f.pos.distanceTo(frame.anchor('needle'));
        ap = 0.0016;
        meter = { p: frame.anchor('needle'), n: nrm };
        break;
      }
      case 'sill': {
        // on the line from just over the frame's top edge (above the IF) to the sun as it stands at the shot's middle:
        // the disc rises from behind the frame into the window, over the gold IF
        const B = frame.plan.anchors.ifBox;
        const over = frame.cloth(B.x + B.w * 0.5, 0.5 + 0.05 + SILL.over);
        const dMid = dawn(T.and9 + SILL_ALIGN).sunDir;
        const dist = (P ? SILL.dist[1] : SILL.dist[0]) - 0.08 * smooth(seg(u, 0, 3));
        const pos = over.clone().addScaledVector(dMid, -dist);
        const target = over.clone().addScaledVector(dMid, 1.0).add(new THREE.Vector3(0, P ? -0.3 : -0.2, 0));
        f = { pos, target, fov: P ? SILL.fov[1] : SILL.fov[0], focus: pos.distanceTo(frame.anchor('if')) };
        ap = 0.002;
        meter = { p: frame.anchor('if'), n: nrm };
        break;
      }
      case 'card': {
        // the end card on the shelf, the gold IF and the needle above it, the sun in the window behind
        const cp = card.face(0.5, 0.5);
        const cn = card.normal();
        const k = easeInOutCubic(seg(u, 0, 1.4));
        const d = (P ? CARD_CAM.dist[1] : CARD_CAM.dist[0]) + 0.08 * (1 - k);
        const pos = cp.clone().addScaledVector(cn, d).add(new THREE.Vector3(0, P ? CARD_CAM.up[1] : CARD_CAM.up[0], 0));
        const target = cp.clone().lerp(frame.anchor('if'), P ? 0.46 : 0.42);
        f = { pos, target, fov: P ? CARD_CAM.fov[1] : CARD_CAM.fov[0], focus: pos.distanceTo(cp) };
        ap = 0.0018;
        meter = { p: cp, n: cn, k: 1 } as typeof meter;
        break;
      }
    }
    cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: ap });
    // detail levels for the eye (the frame's work sits outside the hall; the hall's own works too)
    frame.work.autoDetail(cin.camera.position);
    hall.lod(cin.camera.position);
    hallGrade(cin, t, { ...(meter ? { meter } : {}), exposure: EXPOSURE[shot], bloom: shot === 'sill' ? SILL_BLOOM : 1 });
    cin.grade.contrast = Math.max(cin.grade.contrast, 1.08);
    // the card is read: no bloom veil over its ink
    if (shot === 'card') labelGrade(cin);
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    if (!st) return { ...LIFE };
    const shot = shotAt(st.T, t);
    return { ...LIFE, place: shot === 'sill' ? 'high' : 'low' };
  },
};
export default section;
