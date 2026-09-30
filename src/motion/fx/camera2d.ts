import type { Stage } from '../stage.ts';
import { noise } from '../math.ts';

/**
 * A 2.5D camera applied to every layer at once: drift, zoom punches, roll,
 * and shake. `withCam` wraps drawing so everything inside moves together;
 * the plate frame and HUD chrome are drawn outside so they stay locked.
 */
export interface Cam2 {
  x?: number;
  y?: number;
  zoom?: number;
  rot?: number;
  shake?: number;
  /** pivot (defaults to frame center) */
  px?: number;
  py?: number;
}

export function camMatrix(s: Stage, cam: Cam2, t: number) {
  const sh = cam.shake ?? 0;
  const sx = sh ? noise.n2(t * 23.1, 1.7) * sh : 0;
  const sy = sh ? noise.n2(t * 19.7, 9.3) * sh : 0;
  const sr = sh ? noise.n2(t * 17.3, 4.1) * sh * 0.0009 : 0;
  const px = cam.px ?? s.cx;
  const py = cam.py ?? s.cy;
  const z = cam.zoom ?? 1;
  return { px, py, z, r: (cam.rot ?? 0) + sr, tx: (cam.x ?? 0) + sx, ty: (cam.y ?? 0) + sy };
}

export function withCam(s: Stage, cam: Cam2, t: number, draw: () => void, layers: ('ink' | 'glow' | 'hud')[] = ['ink', 'glow', 'hud']) {
  const m = camMatrix(s, cam, t);
  const ctxs = layers.map((l) => s[l].ctx);
  for (const c of ctxs) {
    c.save();
    c.translate(m.px + m.tx, m.py + m.ty);
    c.rotate(m.r);
    c.scale(m.z, m.z);
    c.translate(-m.px, -m.py);
  }
  try {
    draw();
  } finally {
    for (const c of ctxs) c.restore();
  }
}
