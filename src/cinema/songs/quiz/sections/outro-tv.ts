import type { Cinema } from '../../../cinema.ts';
import { seg, smooth, clamp01 } from '../../../kit/anim.ts';

/**
 * THE SWITCH-OFF (builder E, outro): the broadcast ends the way a 1960s
 * colour set turned off: the picture is suddenly a picture ON A TUBE (barrel
 * curvature, a rounded tube face, scanlines and the phosphor triad: the
 * Cinema's grade.crt / grade.scanlines), then the deflection dies: the image
 * squeezes vertically into a bright phosphor line (the energy concentrating,
 * so it brightens as it narrows), the line shrinks sideways to a dot, and the
 * dot's afterglow fades slowly to black. Pure function of time.
 *
 *   const tv = crtOff(t, t0)          // t0 = when the switch is thrown (the canned laughter)
 *   squeezeCamera(cin, tv)            // in update, AFTER cin.shot: squeezes the projection (restore in hud)
 *   restoreCamera(cin)                // in hud (and at the top of update): put the camera's aspect back
 *   gradeCrt(cin, tv)                 // in update: the tube face, scanlines, the brightening
 *   drawCrt(cin, tv)                  // in hud: black outside the shrinking picture, the line, the dot
 */

export const CRT = {
  /** the tube look fades in over this long before the squeeze (s) */
  tube: 0.4,
  /** the vertical squeeze to a line (s) */
  squeeze: 0.16,
  /** the line holds, then shrinks sideways to a dot (s) */
  lineHold: 0.06,
  shrink: 0.2,
  /** the dot's afterglow decays with this time constant (s), and is gone by `gone` */
  decay: 0.42,
  gone: 2.0,
  /** the phosphor line's and dot's colour (a blue-white P22 phosphor) */
  rgb: [0.86, 0.92, 1.0] as [number, number, number],
  /** how hard the line and the dot bloom (the HDR glow layer's share) */
  bloom: 2.2,
};

export interface CrtState {
  /** 0..1 the tube look (curvature, scanlines) */
  tube: number;
  /** picture height as a fraction of the frame (1 → ~0) */
  sy: number;
  /** picture width as a fraction of the frame (1 → ~0) */
  sx: number;
  /** 0..1 the phosphor line/dot strength (only once the picture has become a line) */
  glow: number;
  /** true once only the line or dot remains (the scene isn't drawn) */
  dark: boolean;
  /** s since the switch (negative before) */
  after: number;
}

export function crtOff(t: number, t0: number): CrtState {
  const a = t - t0;
  const tube = smooth(seg(t, t0 - CRT.tube, t0));
  const qa = seg(a, 0, CRT.squeeze);
  // the squeeze accelerates (the deflection collapsing)
  const sy = a < 0 ? 1 : Math.max(0.0035, 1 - qa * qa * (3 - 2 * qa));
  const s0 = CRT.squeeze + CRT.lineHold;
  const sa = seg(a, s0, s0 + CRT.shrink);
  const sx = a < s0 ? 1 : Math.max(0.0035, Math.pow(1 - sa, 2.2));
  const dotAge = a - (s0 + CRT.shrink);
  let glow = 0;
  if (a >= CRT.squeeze * 0.7) glow = dotAge < 0 ? 1 : Math.exp(-dotAge / CRT.decay) * (1 - smooth(seg(dotAge, CRT.gone - 0.5, CRT.gone)));
  return { tube, sy, sx, glow, dark: a >= CRT.squeeze, after: a };
}

/** squeeze the camera's projection so the whole picture lands in the sx × sy box (restore in hud) */
export function squeezeCamera(cin: Cinema, s: CrtState) {
  if (s.sy >= 0.999 && s.sx >= 0.999) return;
  const base = cin.W / cin.H;
  const fov0 = cin.lens.fov;
  const t0 = Math.tan((fov0 * Math.PI) / 360);
  const sy = Math.max(0.02, s.sy);
  const sx = Math.max(0.02, s.sx);
  const fov = (2 * Math.atan(t0 / sy) * 180) / Math.PI;
  cin.lens.fov = Math.min(178, fov);
  cin.camera.aspect = (base * sy) / sx;
}

/** put the camera's aspect back (the squeeze must never leak into another frame) */
export function restoreCamera(cin: Cinema) {
  cin.camera.aspect = cin.W / cin.H;
}

/** the tube face, scanlines, and the picture brightening as it squeezes (energy into a smaller area) */
export function gradeCrt(cin: Cinema, s: CrtState) {
  const g = cin.grade;
  g.crt = Math.max(g.crt, s.tube);
  g.scanlines = Math.max(g.scanlines, s.tube * 0.85);
  if (s.after > 0 && !s.dark) g.exposure *= 1 + 2.5 * clamp01(1 - s.sy);
  if (s.dark) g.exposure = 0;
  g.bloom = Math.max(g.bloom, 0.5 * s.tube);
}

/** black outside the shrinking picture, then the phosphor line and the dot with their afterglow */
export function drawCrt(cin: Cinema, s: CrtState) {
  if (s.after < 0) return;
  const c = cin.hud;
  const g = cin.glow;
  const W = cin.W;
  const H = cin.H;
  const w = W * s.sx;
  const h = H * s.sy;
  c.save();
  c.fillStyle = '#000';
  // everything outside the picture box is the dead tube
  c.fillRect(0, 0, W, (H - h) / 2);
  c.fillRect(0, (H + h) / 2, W, (H - h) / 2 + 1);
  c.fillRect(0, 0, (W - w) / 2, H);
  c.fillRect((W + w) / 2, 0, (W - w) / 2 + 1, H);
  if (s.dark) c.fillRect(0, 0, W, H);
  c.restore();
  if (s.glow <= 0.002) return;
  const [r, gg, b] = CRT.rgb;
  const col = (a: number) => `rgba(${Math.round(255 * r)},${Math.round(255 * gg)},${Math.round(255 * b)},${a})`;
  // the line (or dot): a hot core and a soft halo, crisp in the HUD and blooming in the glow layer
  const lw = Math.max(4, w);
  const lh = Math.max(4, Math.min(h, 8) + (s.sx < 0.05 ? 3 : 0));
  for (const [ctx, k] of [
    [c, 1],
    [g, CRT.bloom],
  ] as [CanvasRenderingContext2D, number][]) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(lw, 70) * 0.6);
    halo.addColorStop(0, col(0.55 * s.glow * k));
    halo.addColorStop(1, col(0));
    ctx.fillStyle = halo;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(1, Math.max(0.06, Math.min(1, (lh * 6) / Math.max(lw, 70))));
    ctx.translate(-W / 2, -H / 2);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    ctx.fillStyle = col(Math.min(1, 1.2 * s.glow * k));
    ctx.beginPath();
    ctx.ellipse(W / 2, H / 2, lw / 2, lh / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
