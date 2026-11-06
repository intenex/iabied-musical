/**
 * A read-along's ground where the shot behind it is bright or busy: the frame's foot darkens smoothly from `from`
 * (fraction of the height) to `alpha` at the bottom edge. Drawn from a section's hud(), under the lyrics.
 */
export function lyricScrim(c: CanvasRenderingContext2D, W: number, H: number, from: number, alpha: number) {
  const g = c.createLinearGradient(0, H * from, 0, H);
  g.addColorStop(0, 'rgba(6,4,3,0)');
  g.addColorStop(0.45, `rgba(6,4,3,${alpha * 0.72})`);
  g.addColorStop(1, `rgba(6,4,3,${alpha})`);
  c.save();
  c.fillStyle = g;
  c.fillRect(0, H * from, W, H * (1 - from));
  c.restore();
}
