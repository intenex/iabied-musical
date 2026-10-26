/** Five restrained shots of the same room. Coordinates are authored staging, not data.
 * The opening is a human two-shot: faces and the child's drawing lead, while the
 * window remains a real view behind them. Later shots open that view only when
 * the changing world is the subject; the last returns to the empty family table.
 */
export const HOME_SHOTS = [
  { eye: [.85, 2.55, 4.4], target: [-.1, 1.65, .55], lens: 36, focus: [-.1, 1.85, .5] },
  { eye: [1.1, 2.75, 5.2], target: [-.1, 1.9, -1.1], lens: 39, focus: [0, 2.1, -1.4] },
  { eye: [1.05, 2.65, 4.9], target: [-.15, 1.75, -.25], lens: 38, focus: [-.25, 1.9, .35] },
  { eye: [.9, 2.7, 4.65], target: [-.2, 1.6, .45], lens: 36, focus: [-.3, 1.8, .6] },
  { eye: [.85, 2.85, 5.1], target: [-.05, 1.5, .2], lens: 38, focus: [.25, 1.21, 1.65] },
] as const;

export function cinemaEase(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function homeShot(chapter: number, elapsed: number) {
  const index = Number.isFinite(chapter) ? Math.max(0, Math.min(4, Math.trunc(chapter))) : 0;
  const shot = HOME_SHOTS[index];
  // A finite dolly, never an orbit or a perpetual camera bob.
  const drift = cinemaEase(Number.isFinite(elapsed) ? elapsed / 8 : 0);
  return {
    eye: [shot.eye[0] - drift * .055, shot.eye[1], shot.eye[2] - drift * .09] as [number, number, number],
    target: [...shot.target] as [number, number, number],
    lens: shot.lens,
    focus: [...shot.focus] as [number, number, number],
  };
}
