/** HUD drawing helpers (Canvas2D, design units): callouts, readouts, frames. */

export const HUD = {
  bone: '#ECE6D8',
  dim: 'rgba(236,230,216,0.55)',
  faint: 'rgba(236,230,216,0.22)',
  blue: '#6FA0FF',
  red: '#FF3B2F',
};

export function mono(c: CanvasRenderingContext2D, size: number, weight = 400) {
  c.font = `${weight} ${size}px "Martian Mono"`;
}

/** leader line from a tracked point to a label box, with a ring on the target */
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
  /** the sub-line's colour (default: dim bone, for dark sets; pass dark ink, e.g. '#1E2430', on paper) */
  valueColor: string = HUD.dim,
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
  const ex = x + Math.sign(lx - x) * r * 0.72;
  const ey = y + Math.sign(ly - y) * r * 0.72;
  c.beginPath();
  c.moveTo(ex, ey);
  c.lineTo(lx, ly);
  c.lineTo(lx + (lx > x ? 24 : -24), ly);
  c.stroke();
  mono(c, Math.round(13 * k), 500);
  const tw = c.measureText(label).width;
  const pd = 8 * k;
  const bx = lx > x ? lx + 28 : lx - 28 - tw - pd * 2;
  c.fillStyle = color;
  c.fillRect(bx, ly - 11 * k, tw + pd * 2, 19 * k);
  c.fillStyle = '#05070b';
  c.fillText(label, bx + pd, ly + 3.5 * k);
  mono(c, Math.round(11 * k), 400);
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
