/** Five restrained shots of the same room. Coordinates are authored staging, not data. */
export const HOME_SHOTS = [
  { eye: [2.3, 2.75, 5.55], target: [0, 1.9, -.45], lens: 40 },
  { eye: [2.35, 3.1, 6.5], target: [.1, 2.15, -1.7], lens: 40 },
  { eye: [2.2, 2.7, 5.9], target: [.15, 2.05, -.85], lens: 40 },
  { eye: [1.85, 2.65, 5.3], target: [0, 1.8, -.25], lens: 40 },
  { eye: [2.3, 2.75, 5.55], target: [0, 1.8, -.3], lens: 40 },
] as const;

export function cinemaEase(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function homeShot(chapter: number, elapsed: number) {
  const shot = HOME_SHOTS[Math.max(0, Math.min(4, Math.trunc(chapter)))];
  // A finite dolly, never an orbit or a perpetual camera bob.
  const drift = cinemaEase(elapsed / 8);
  return {
    eye: [shot.eye[0] - drift * .1, shot.eye[1], shot.eye[2] - drift * .15] as [number, number, number],
    target: [...shot.target] as [number, number, number],
    lens: shot.lens,
  };
}
