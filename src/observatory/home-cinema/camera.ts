/** Five deliberate shots of the same room. Coordinates are authored staging, not data.
 * Keep the family at a conversational height: the drawing sits in the foreground,
 * rather than looking down over a miniature kitchen. Only the useful-power shot
 * opens the room up. Reaction and contact return close enough for the eyes and the
 * protective hand to read; the same foreground drawing survives the empty chairs.
 */
export const HOME_SHOTS = [
  { eye: [.55, 2.43, 4.22], target: [-.12, 1.67, .65], lens: 37, focus: [-.12, 1.8, .7] },
  { eye: [1.0, 2.6, 5.1], target: [-.05, 1.9, -.95], lens: 39, focus: [0, 2.1, -1.4] },
  { eye: [.5, 2.45, 4.3], target: [-.1, 1.65, .6], lens: 37, focus: [-.12, 1.85, .58] },
  { eye: [.42, 2.48, 4.15], target: [-.1, 1.65, .72], lens: 38, focus: [-.1, 1.75, .65] },
  { eye: [.55, 2.6, 4.5], target: [-.05, 1.4, .75], lens: 40, focus: [.25, 1.21, 1.65] },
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
    eye: [shot.eye[0] - drift * .035, shot.eye[1], shot.eye[2] - drift * .055] as [number, number, number],
    target: [...shot.target] as [number, number, number],
    lens: shot.lens,
    focus: [...shot.focus] as [number, number, number],
  };
}
