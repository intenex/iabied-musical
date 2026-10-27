/** Opening frames for five finite camera phrases. Establish the shared table
 * before coming to the people. Recognition approaches from the child's side;
 * the requested stop holds the actual contact before an adult-side reaction.
 * The drawing is the opening/ending subject, not a permanent framing constraint.
 */
export const HOME_SHOTS = [
  { eye: [.50, 2.40, 4.08], target: [-.10, 1.70, .66], lens: 36, focus: [-.08, 1.82, .72] },
  { eye: [.90, 2.55, 4.85], target: [-.05, 1.85, -.55], lens: 38, focus: [-.20, 1.75, .75] },
  { eye: [.46, 2.40, 4.12], target: [-.10, 1.68, .62], lens: 36.5, focus: [0, 2.05, -1.2] },
  { eye: [.42, 2.48, 4.00], target: [-.10, 1.64, .74], lens: 35, focus: [-.38, 1.37, 1.02] },
  { eye: [.55, 2.6, 4.5], target: [-.05, 1.4, .75], lens: 40, focus: [.25, 1.21, 1.65] },
] as const;

type Point = readonly [number, number, number];
type Shot = { eye: Point; target: Point; lens: number; focus: Point };
type CameraKey = readonly [number, Shot];
const PHRASES: readonly (readonly CameraKey[])[] = [
  [
    [0, HOME_SHOTS[0]],
    // Let the pencil finish. The approach answers the child's invitation,
    // rather than distracting from the first look with a moving camera.
    [1.72, HOME_SHOTS[0]],
    [2.80, { eye: [.45, 2.42, 4.00], target: [-.10, 1.69, .65], lens: 35.5, focus: [-.05, 1.86, .64] }],
    [4.80, { eye: [.36, 2.45, 3.94], target: [-.10, 1.66, .62], lens: 33.5, focus: [-.12, 1.89, .62] }],
  ],
  [
    [0, HOME_SHOTS[1]],
    [.35, HOME_SHOTS[1]],
    // Open the view as the family notices the useful system. After the reveal
    // the camera stays still and attention returns from outside to the people.
    [2.10, { eye: [1.02, 2.62, 5.18], target: [-.05, 1.92, -.98], lens: 39, focus: [0, 2.10, -1.4] }],
    [2.55, { eye: [1.02, 2.62, 5.18], target: [-.05, 1.92, -.98], lens: 39, focus: [0, 2.10, -1.4] }],
    [4.20, { eye: [1.02, 2.62, 5.18], target: [-.05, 1.92, -.98], lens: 39, focus: [-.10, 1.88, .62] }],
  ],
  [
    [0, HOME_SHOTS[2]],
    // Recognition precedes shelter: focus comes inside before the camera
    // follows the adult's offer and the child's independent acceptance.
    [1.40, { ...HOME_SHOTS[2], focus: [-.12, 1.90, .60] }],
    // The offer and acceptance happen in the established room. Only then does
    // the higher two-shot let the child's folded posture and adult's concern
    // carry the image. A small child-side bias differs from the stop response.
    [2.65, { eye: [.33, 2.36, 3.79], target: [-.13, 1.74, .64], lens: 35, focus: [-.18, 1.88, .64] }],
    [4.80, { eye: [-.22, 2.20, 2.88], target: [-.18, 1.91, .58], lens: 34, focus: [-.18, 1.89, .64] }],
  ],
  [
    [0, HOME_SHOTS[3]],
    [.65, HOME_SHOTS[3]],
    // Keep the reaching hand and glass in the shot through physical contact.
    // The family receives the camera's attention after the finger arrives.
    [1.85, { eye: [.34, 2.47, 3.97], target: [-.10, 1.63, .73], lens: 34.3, focus: [-.38, 1.37, 1.02] }],
    [3.40, { eye: [.24, 2.43, 3.99], target: [-.14, 1.65, .73], lens: 31.8, focus: [-.14, 1.84, .63] }],
  ],
  [
    [0, HOME_SHOTS[4]],
    [.25, HOME_SHOTS[4]],
    // A final finite approach belongs to the drawing and the empty places.
    [3.80, { eye: [.25, 2.75, 3.85], target: [.12, 1.24, 1.20], lens: 36, focus: [.25, 1.22, 1.65] }],
  ],
];

/** Uses the same retained request clock as the family performance. The caller
 * must freeze/resume this clock with elapsed, including a paused chapter seek.
 */
export type HomeShotRequest = { stopRequested: boolean; requestElapsed: number };
const STOP_REACTION: Shot = {
  eye: [.46, 2.23, 2.83], target: [-.13, 1.94, .61], lens: 34,
  // Front facial planes are at z=.54–.78, rather than the glass at z=1.13.
  focus: [-.13, 1.96, .64],
};

export function cinemaEase(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function homeShot(chapter: number, elapsed: number, request?: HomeShotRequest) {
  const index = Number.isFinite(chapter) ? Math.max(0, Math.min(4, Math.trunc(chapter))) : 0;
  const time = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  const keys = PHRASES[index];
  let a = keys[0], b = a;
  for (let i = 1; i < keys.length; i++) { b = keys[i]; if (time < b[0]) break; a = b; }
  const t = a[0] === b[0] ? 0 : cinemaEase((time - a[0]) / (b[0] - a[0]));
  const point = (from: Point, to: Point): [number, number, number] => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
    from[2] + (to[2] - from[2]) * t,
  ];
  const established = {
    eye: point(a[1].eye, b[1].eye),
    target: point(a[1].target, b[1].target),
    lens: a[1].lens + (b[1].lens - a[1].lens) * t,
    focus: point(a[1].focus, b[1].focus),
  };
  if (index !== 3 || !request?.stopRequested) return established;
  const requestTime = Number.isFinite(request.requestElapsed) ? Math.max(0, request.requestElapsed) : 0;
  // The finger arrives at chapter 1.85. An early request cannot cut ahead of
  // it, and a late request cannot inherit an already-finished camera move.
  const response = Math.max(0, Math.min(requestTime, time - 1.85));
  const reaction = cinemaEase((response - 1.10) / 2.70);
  const blend = (from: readonly number[], to: readonly number[]): [number, number, number] => [
    from[0] + (to[0] - from[0]) * reaction,
    from[1] + (to[1] - from[1]) * reaction,
    from[2] + (to[2] - from[2]) * reaction,
  ];
  return {
    eye: blend(established.eye, STOP_REACTION.eye),
    target: blend(established.target, STOP_REACTION.target),
    lens: established.lens + (STOP_REACTION.lens - established.lens) * reaction,
    focus: blend(established.focus, STOP_REACTION.focus),
  };
}
