/** Opening frames for five finite camera phrases. The table establishes the
 * relationship; the approach gives its faces and hands more of the frame.
 * The drawing's family/heart and the tablet stay in the conversational shots,
 * while the nearest paper edge may leave the frame after its establishing beat.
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
    [4.80, { eye: [.30, 2.45, 3.95], target: [-.10, 1.64, .64], lens: 33.5, focus: [-.18, 1.88, .60] }],
  ],
  [
    [0, HOME_SHOTS[3]],
    [.65, HOME_SHOTS[3]],
    // Keep the reaching hand and glass in the shot through physical contact.
    // The family receives the camera's attention after the finger arrives.
    [1.85, { eye: [.34, 2.47, 3.97], target: [-.10, 1.63, .73], lens: 34.3, focus: [-.38, 1.37, 1.02] }],
    [3.40, { eye: [.28, 2.45, 4.03], target: [-.10, 1.62, .72], lens: 33.5, focus: [-.14, 1.84, .63] }],
  ],
  [
    [0, HOME_SHOTS[4]],
    [.25, HOME_SHOTS[4]],
    // A final finite approach belongs to the drawing and the empty places.
    [3.80, { eye: [.45, 2.46, 4.12], target: [.02, 1.33, .98], lens: 38.5, focus: [.25, 1.22, 1.65] }],
  ],
];

export function cinemaEase(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function homeShot(chapter: number, elapsed: number) {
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
  return {
    eye: point(a[1].eye, b[1].eye),
    target: point(a[1].target, b[1].target),
    lens: a[1].lens + (b[1].lens - a[1].lens) * t,
    focus: point(a[1].focus, b[1].focus),
  };
}
