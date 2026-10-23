import type { CinemaSection } from '../../../song.ts';
import { DAY } from '../look.ts';
import { A_INTRO } from '../copy.ts';
import { WD } from '../palette.ts';
import { View, viewState, viewCam } from '../../../heroes/wd-view.ts';
import { printGrade, frame, hdr, baren, barenAt, slip, sheetRect, frameMargin } from '../../../heroes/wd-print.ts';
import { introTimes, type IntroTimes } from './intro-time.ts';
import { introState } from './intro-print.ts';

/**
 * INTRO · 0–32.3 s · felt piano; HER (spoken) "One way it could go. Only the ending is a prediction." (builder A).
 * Storyboard: docs/storyboard-12.md › INTRO. Brief: docs/book/12-the-world-doesnt-end-when-you-die.md.
 *
 * One continuous shot: THE PRINT BEING PRINTED (timeline in intro-print.ts, shared with v1, which finishes it).
 *   0 → 1.3      a blank washi sheet is laid on the printer's bench and slides into registration (the kento)
 *   1.5 → 9.4    the keyblock prints: the wire draws across the sheet, then the poles, then two swallows, then
 *                the rest of the key block; the margin and the cartouche (VIEWS OF THE SAME WIRE · No. 1)
 *   "One way it could go. Only the ending is a prediction."   the camera moves in over the sheet; the line sits
 *                on the blank print like a dedication (the read-along, HER's spoken voice)
 *   "prediction"  the red seal is stamped
 *   then         each colour block prints as a baren pass: the pad rubs along its zigzag, the pigment arrives
 *                under it, wet, and soaks into the fibre: ground and hills; the factory, the road folk and the
 *                poles; the sky's bokashi and the clouds; the sun; the swallows
 *   ≈27.6 →      the slip: AFTER NO. 11, "YOU" HAVE DIED OF THE CANCER. This is the world after.
 *   → 30.2       the sheet fills the frame: View 1, finished (v1 takes the screen 0.12 s before its first word)
 * Words: copy.ts A_INTRO (and SHARED via the frame). Word times: intro-time.ts. Edit map: ../EDIT.md (A · INTRO + V1).
 */

// ---------------------------------------------------------------- tweakables
/** the baren's radius (design px) */
export const BAREN_R = 96;
/** the baren's motion blur: copies across the shutter, and the shutter (fraction of a frame, as the Cinema's 0.5) */
const BAREN_BLUR = 16;
const BAREN_SHUTTER = 0.5;
/** the AFTER NO. 11 slip: box as fractions of the image area (l = 16:9, p = 9:16) */
export const SLIP_BOX = { l: { x: 0.06, y: 0.07, w: 0.36, h: 0.15 }, p: { x: 0.07, y: 0.07, w: 0.62, h: 0.11 } };
/** where the read-along sits while the sheet is blank (a dedication, centred low) */
const LYRIC_PLACE = 0.8;

let view: View;
let T: IntroTimes;
/** LOOK-DEV ONLY: `?wdview=N` (render with frames.ts --q "&wdview=3") shows print N, finished, at the locked view */
const LOOKDEV = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('wdview') ?? 0) : 0;

const section: CinemaSection = {
  setup(ctx) {
    view = new View();
    ctx.group.add(view.group);
    T = introTimes(ctx);
  },
  update(ctx, sub) {
    if (LOOKDEV) {
      view.update(viewState(LOOKDEV), sub.t);
      view.passes({ key: 1, sky: 1, sun: 1, hills: 1, sea: 1, field: 1, road: 1, factory: 1, clouds: 1, birds: 1, poles: 1, androids: 1 });
      viewCam(ctx.cin);
      printGrade(ctx.cin);
      return;
    }
    const s = introState(T, sub.t);
    view.update(viewState(1, { birds: 2, land: 0, singing: 0, androids: 0.6, sun: 0.3 }), sub.t);
    view.passes(s.passes, s.wet);
    viewCam(ctx.cin, { fit: s.sheet });
    printGrade(ctx.cin);
    ctx.cin.scene.background = hdr(WD.washi);
  },
  hud(ctx, t) {
    if (LOOKDEV) return frame(ctx.cin, { view: Math.round(LOOKDEV), night: LOOKDEV >= 7 });
    hudIntro(ctx.cin, T, t);
  },
  lyrics: () => ({ ...DAY, place: LYRIC_PLACE }),
};
export default section;

/** the intro's HUD: the sheet on the bench, the margin and cartouche, the seal, the baren, the slip (v1 reuses it) */
export function hudIntro(cin: Parameters<typeof frame>[0], T: IntroTimes, t: number) {
  const s = introState(T, t);
  const sheet = { scale: s.sheet, shift: s.shift, kento: 1 };
  // the paper margin is always there; the printed parts (border, marks, cartouche) come with the key block
  frame(cin, { view: 1, sheet, parts: { margin: true, border: false, cartouche: false, seal: false, edition: false, publisher: false } });
  if (s.margin > 0) frame(cin, { view: 1, sheet: { ...sheet, kento: 0 }, alpha: s.margin, parts: { margin: false, border: true, cartouche: false, seal: false, edition: true, publisher: true } });
  frame(cin, { view: 1, sheet: { ...sheet, kento: 0 }, cartoucheReveal: s.cartouche, sealReveal: s.seal, parts: { margin: false, border: false, cartouche: s.cartouche > 0, seal: s.seal > 0, edition: false, publisher: false } });
  // the slip, printed into the sky
  if (s.slip > 0) {
    const r = sheetRect(cin, sheet);
    const m = frameMargin(cin) * s.sheet;
    const B = cin.portrait ? SLIP_BOX.p : SLIP_BOX.l;
    const iw = r.w - 2 * m;
    const ih = r.h - 2 * m;
    slip(cin.hud, { x: r.x + m + B.x * iw, y: r.y + m + B.y * ih, w: B.w * iw, h: B.h * ih }, A_INTRO.after, { id: 'world/intro/after', reveal: s.slip, sub: A_INTRO.afterSub, size: cin.portrait ? 34 : 30, voice: 'caption' });
  }
  // the baren rubbing the pass. It crosses the sheet fast (a row every half second), so it is drawn with motion
  // blur: BAREN_BLUR copies across the shutter, averaged in an offscreen buffer (each copy drawn whole, then added
  // in at 1/N, so the smear's both ends fade evenly). r1 drew one sharp disc per frame, which strobed across the
  // sheet in 160 px jumps.
  if (s.baren) {
    const r = sheetRect(cin, sheet);
    const pads: { x: number; y: number; rot: number; alpha: number; lift: number }[] = [];
    for (let k = 0; k < BAREN_BLUR; k++) {
      const tk = t + ((k + 0.5) / BAREN_BLUR - 0.5) * (BAREN_SHUTTER / 30);
      const sk = introState(T, tk);
      if (!sk.baren) continue;
      const p = barenAt(cin, sk.baren.u);
      // the sheet is smaller than the frame during the passes: the pad's path is scaled onto it
      pads.push({ x: r.x + (p.x / cin.W) * r.w, y: r.y + (p.y / cin.H) * r.h, rot: tk * 1.7 + sk.baren.pass, alpha: sk.baren.alpha, lift: sk.baren.lift });
    }
    blurredBaren(cin.hud, pads, BAREN_R * s.sheet, BAREN_BLUR);
  }
}

/** scratch canvases for the baren's motion blur (one copy, and the running average) */
let padOne: HTMLCanvasElement | null = null;
let padSum: HTMLCanvasElement | null = null;
/** draw the baren at each of `pads` (design units) as one motion-blurred stroke: the average of the copies */
function blurredBaren(c: CanvasRenderingContext2D, pads: { x: number; y: number; rot: number; alpha: number; lift: number }[], R: number, n: number) {
  if (!pads.length) return;
  const m = c.getTransform();
  const pad = R * 1.7;
  const x0 = Math.min(...pads.map((p) => p.x)) - pad;
  const y0 = Math.min(...pads.map((p) => p.y)) - pad;
  const x1 = Math.max(...pads.map((p) => p.x)) + pad;
  const y1 = Math.max(...pads.map((p) => p.y)) + pad;
  const W = Math.ceil((x1 - x0) * m.a);
  const H = Math.ceil((y1 - y0) * m.d);
  padOne ??= document.createElement('canvas');
  padSum ??= document.createElement('canvas');
  for (const cv of [padOne, padSum]) {
    if (cv.width < W) cv.width = W;
    if (cv.height < H) cv.height = H;
  }
  const one = padOne.getContext('2d')!;
  const sum = padSum.getContext('2d')!;
  sum.setTransform(1, 0, 0, 1, 0, 0);
  sum.clearRect(0, 0, W, H);
  sum.globalCompositeOperation = 'lighter';
  for (const p of pads) {
    one.setTransform(1, 0, 0, 1, 0, 0);
    one.clearRect(0, 0, W, H);
    one.setTransform(m.a, 0, 0, m.d, -x0 * m.a, -y0 * m.d);
    baren(one, p.x, p.y, R, { rot: p.rot, alpha: p.alpha, lift: p.lift });
    sum.globalAlpha = 1 / n;
    sum.drawImage(padOne, 0, 0, W, H, 0, 0, W, H);
  }
  sum.globalAlpha = 1;
  sum.globalCompositeOperation = 'source-over';
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(padSum, 0, 0, W, H, x0 * m.a + m.e, y0 * m.d + m.f, W, H);
  c.restore();
}
