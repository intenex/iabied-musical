/** HUD drawing helpers (Canvas2D, design units): callouts, readouts, frames. */

export const HUD = {
  bone: '#ECE6D8',
  dim: 'rgba(236,230,216,0.55)',
  faint: 'rgba(236,230,216,0.22)',
  /** a callout's second line on its dark ground (at HUD.dim it read about 3.5:1 on a bright frame) */
  sub: 'rgba(236,230,216,0.88)',
  blue: '#6FA0FF',
  red: '#FF3B2F',
};

export function mono(c: CanvasRenderingContext2D, size: number, weight = 400) {
  c.font = `${weight} ${size}px "Martian Mono"`;
}

/**
 * The ground under a callout's second line, chosen from its ink so the line always reads: light ink on a dark plate (over
 * any frame: 7:1 or better), dark ink on a paper plate. It used to be dark under every ink, so a film's dark ink (No. 01's
 * printed pages, `CALLOUT_SUB`) was dark on dark: the second line looked like an empty black label (critic 01, sweep 9).
 */
const CALLOUT_GROUND = { dark: 'rgba(5,7,11,0.78)', paper: 'rgba(244,240,228,0.92)' };
/** an ink darker than this (relative luminance, 0..1) goes on the paper plate */
const CALLOUT_DARK_INK = 0.2;

/** a CSS colour's relative luminance, read back from the canvas's own parse ('#rrggbb' or 'rgba(r, g, b, a)') */
function inkLuminance(c: CanvasRenderingContext2D, color: string) {
  c.fillStyle = color;
  const v = String(c.fillStyle);
  const n = v.startsWith('#') ? [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)) : (v.match(/[\d.]+/g) ?? ['255', '255', '255']).slice(0, 3).map(Number);
  const [r, g, b] = n.map((x) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** leader line from a tracked point to a label box, with a ring on the target */
/** callout labels keep this fraction of the frame's shorter side clear of every edge (64 px at 1080) */
export const CALLOUT_SAFE = 0.059;

export function callout(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  lx: number,
  ly: number,
  label: string,
  value: string,
  a: number,
  color = HUD.blue,
  /** label scale (1 = 13 px; use ~1.6 for text that must read on a phone) */
  k = 1,
  /** the sub-line's colour (default: bone on a dark plate; dark ink, e.g. '#1E2430', gets a paper plate: CALLOUT_GROUND) */
  valueColor: string = HUD.sub,
) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = color;
  c.lineWidth = 1.2 * Math.max(1, k * 0.8);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  // tick marks on the ring
  for (let k = 0; k < 4; k++) {
    const th = (k * Math.PI) / 2 + Math.PI / 4;
    c.beginPath();
    c.moveTo(x + Math.cos(th) * r, y + Math.sin(th) * r);
    c.lineTo(x + Math.cos(th) * (r + 7), y + Math.sin(th) * (r + 7));
    c.stroke();
  }
  // SAFE AREA: the label box always lands fully inside the frame, CALLOUT_SAFE of
  // the width from every edge (the quality bar's 64 px at 1920): it flips to the
  // other side of its leader if it would cross an edge, then clamps. A tag
  // clipped by the frame edge (No. 08's ALREADY AIMED HERE) can't happen.
  mono(c, Math.round(13 * k), 500);
  const tw = c.measureText(label).width;
  const pd = 8 * k;
  mono(c, Math.round(11 * k), 400);
  const vw = value ? c.measureText(value).width : 0;
  mono(c, Math.round(13 * k), 500);
  const boxW = Math.max(tw, vw) + pd * 2;
  // the frame in design units: the HUD draws under the cinema's scale transform, so the canvas's
  // device size divided by that scale (at the design size the scale is 1 and nothing changes)
  const tf = c.getTransform();
  const Wc = c.canvas.width / (Math.abs(tf.a) || 1);
  const Hc = c.canvas.height / (Math.abs(tf.d) || 1);
  const m = Math.round(Math.min(Wc, Hc) * CALLOUT_SAFE);
  let right = lx > x;
  const fits = (rt: boolean) => (rt ? lx + 28 + boxW <= Wc - m : lx - 28 - boxW >= m);
  if (!fits(right) && fits(!right)) right = !right;
  ly = Math.min(Math.max(ly, m + 11 * k), Hc - m - 26 * k);
  const ex = x + Math.sign(lx - x) * r * 0.72;
  const ey = y + Math.sign(ly - y) * r * 0.72;
  c.beginPath();
  c.moveTo(ex, ey);
  c.lineTo(lx, ly);
  c.lineTo(lx + (right ? 24 : -24), ly);
  c.stroke();
  let bx = right ? lx + 28 : lx - 28 - boxW;
  bx = Math.min(Math.max(bx, m), Wc - m - boxW);
  c.fillStyle = color;
  c.fillRect(bx, ly - 11 * k, tw + pd * 2, 19 * k);
  c.fillStyle = '#05070b';
  c.fillText(label, bx + pd, ly + 3.5 * k);
  mono(c, Math.round(11 * k), 400);
  if (value) {
    // a plate under the second line: bare, it fell to 1.2-1.4:1 on bright frames and strokes crossed it (Nos. 01, 08, 12)
    c.fillStyle = inkLuminance(c, valueColor) < CALLOUT_DARK_INK ? CALLOUT_GROUND.paper : CALLOUT_GROUND.dark;
    c.fillRect(bx, ly + 8 * k, vw + pd * 2, 19 * k);
    // (QA: a page that defines window.__calloutSubs logs each second line drawn: tools/mvqa/lyricswaps.mts)
    (globalThis as { __calloutSubs?: string[] }).__calloutSubs?.push(value);
  }
  c.fillStyle = valueColor;
  c.fillText(value, bx + pd, ly + 22 * k);
  c.restore();
}

/** corner brackets around the frame (the camera's own chrome) */
export function frameMarks(c: CanvasRenderingContext2D, W: number, H: number, a = 1) {
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = HUD.faint;
  c.lineWidth = 1.2;
  const m = 34;
  const L = 22;
  for (const [x, y, sx, sy] of [
    [m, m, 1, 1],
    [W - m, m, -1, 1],
    [m, H - m, 1, -1],
    [W - m, H - m, -1, -1],
  ]) {
    c.beginPath();
    c.moveTo(x, y + sy * L);
    c.lineTo(x, y);
    c.lineTo(x + sx * L, y);
    c.stroke();
  }
  c.restore();
}
