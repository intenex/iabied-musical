import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { CLIMB } from '../look.ts';
import { eTimes, type ETimes } from './e-time.ts';
import { Coda, codaCam } from './e-coda.ts';
import { STREET } from './e-street.ts';

/**
 * OUTRO · 178.27–207.21 · CLIMB DOWN (builder E). Storyboard: docs/storyboard-17.md › OUTRO. Brief:
 * docs/book/17-ladder-in-the-dark.md (Ch. 12: the easy call and the hard call; "we need to back off"; Ch. 13 fn vi:
 * the book asks only that AI capabilities not be escalated further).
 *
 * Shots (WORK IN PROGRESS: the coda is built; the verdict signs and the climb down follow when A's night lands):
 *   C0 192.45  "Climb down." done; the stomp and the choir return: the street below, the hero block's lamplit windows
 *   C1 ≈194    a slow descent past the six rooms (old man and cat, baby, kitchen dance, homework, nurse, supper)
 *   C2 ≈201.5  arriving level with the NOTICE plate by the front door: the end card, held to the last frame
 * Words: copy.ts › E_OUTRO (+ SHARED.verdict, SHARED.endCard). Edit map: ../EDIT.md › E.
 */

// ---------------------------------------------------------------- tweakables
/** the coda's grade: warm, a little bloom for the lamps */
export const CODA_GRADE = { exposure: 1.0, bloom: 0.32, halation: 0.18, vignette: 0.42 };

interface St {
  coda: Coda;
  T: ETimes;
}
const ST = new WeakMap<SectionCtx, St>();

const section: CinemaSection = {
  async setup(ctx) {
    const coda = await Coda.create(ctx.cin);
    ctx.group.add(coda.group);
    ST.set(ctx, { coda, T: eTimes(ctx) });
    void STREET;
  },
  update(ctx, sub) {
    const s = ST.get(ctx)!;
    const T = s.T;
    const cin = ctx.cin;
    s.coda.update(sub.t, {});
    const cam = codaCam(T, Math.max(sub.t, T.coda), cin.portrait);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: 0.015 });
    cin.scene.background = new THREE.Color('#020203');
    const g = cin.grade;
    g.exposure = CODA_GRADE.exposure;
    g.bloom = CODA_GRADE.bloom;
    g.halation = CODA_GRADE.halation;
    g.vignette = CODA_GRADE.vignette;
  },
  lyrics: (ctx): LyricLook => ({ ...CLIMB, place: 'low' }),
};
export default section;
