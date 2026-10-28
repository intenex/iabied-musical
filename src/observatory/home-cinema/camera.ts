/** Opening frames for five finite camera phrases. Establish the shared table
 * before coming to the people. Recognition approaches from the child's side;
 * the requested stop holds the actual contact before an adult-side reaction.
 * The drawing is the opening/ending subject, not a permanent framing constraint.
 */
export const HOME_SHOTS = [
  { eye: [.50, 2.40, 4.08], target: [-.10, 1.70, .66], lens: 36, focus: [-.08, 1.82, .72] },
  { eye: [.90, 2.55, 4.85], target: [-.05, 1.85, -.55], lens: 38, focus: [-.20, 1.75, .75] },
  { eye: [.90, 4.00, 5.80], target: [0, 1.65, -1.25], lens: 39, focus: [1.2, 1.1, -7.1] },
  { eye: [.42, 2.48, 4.00], target: [-.10, 1.64, .74], lens: 35, focus: [-.38, 1.37, 1.02] },
  { eye: [.55, 2.6, 4.5], target: [-.05, 1.4, .75], lens: 40, focus: [.25, 1.21, 1.65] },
] as const;

type Point = readonly [number, number, number];
type Shot = { eye: Point; target: Point; lens: number; focus: Point };
type CameraKey = readonly [number, Shot];
/** Exterior insert above and beyond the service gantry. The living upstream
 * channel, intake and dry downstream branch share the crop with the receiver. */
export const HOME_RESOURCE_SHOT: Shot = {
  eye: [-1.8, 5.6, -3.7], target: [1.45, .9, -8.0], lens: 39,
  focus: [1.45, .9, -8.0],
};
export const HOME_RESOURCE_CUT = 1.7;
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
    // Look over the real sill before coming to the reaction. The river,
    // intake and receiving machine share one view with the people below it.
    [1.40, HOME_SHOTS[2]],
    [4.80, HOME_SHOTS[2]],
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
export type HomeShotRequest = { stopRequested: boolean; requestElapsed: number; scriptedRequest?: boolean };
/** Contact, acknowledgement and the child's receipt of the embrace come
 * first. The consequence is then an editorial cut to the same working line,
 * rather than a flight through the people or a caption about unseen activity. */
export const HOME_MANUFACTURE_CUT = 4.25;
export const HOME_MANUFACTURE_SHOT: Shot = {
  // Look into the working plane from below the kitchen transom: its bar now
  // clears the raised casting instead of bisecting it. The frontal angle
  // retains the open bearing, receiving carriage and full outgoing travel.
  eye: [2.8, 2.8, .70], target: [1.2, 3.04, -4.10], lens: 36,
  focus: [1.2, 2.85, -4.04],
};
export function homeManufactureReveal(chapter: number, elapsed: number, request?: HomeShotRequest) {
  if (chapter !== 3 || !(request?.stopRequested || request?.scriptedRequest)) return 0;
  const authored = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  const requested = request.stopRequested ? Number.isFinite(request.requestElapsed) ? Math.max(0, request.requestElapsed) : 0 : authored;
  return Math.min(requested, authored - 1.85) >= HOME_MANUFACTURE_CUT ? 1 : 0;
}
const STOP_REACTION: Shot = {
  eye: [.46, 2.23, 2.83], target: [-.13, 1.94, .61], lens: 34,
  // Front facial planes are at z=.54–.78, rather than the glass at z=1.13.
  focus: [-.13, 1.96, .64],
};

export function cinemaEase(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

/** Resource evidence remains in the held composition for motion-off visitors. */
export function homeResourceReveal(chapter: number, _elapsed: number) {
  return chapter === 2 ? 1 : 0;
}

export function homeShot(chapter: number, elapsed: number, request?: HomeShotRequest) {
  const index = Number.isFinite(chapter) ? Math.max(0, Math.min(4, Math.trunc(chapter))) : 0;
  const time = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  // An editorial cut is deliberate here. A camera flight from the breakfast
  // table to the window would cross the people and spend the causal event in
  // transit. The next chapter returns to their request and physical contact.
  if (index === 2 && time >= HOME_RESOURCE_CUT) return {
    eye: [...HOME_RESOURCE_SHOT.eye] as [number, number, number], target: [...HOME_RESOURCE_SHOT.target] as [number, number, number],
    lens: HOME_RESOURCE_SHOT.lens, focus: [...HOME_RESOURCE_SHOT.focus] as [number, number, number],
  };
  if (homeManufactureReveal(index, time, request)) return {
    eye: [...HOME_MANUFACTURE_SHOT.eye] as [number, number, number], target: [...HOME_MANUFACTURE_SHOT.target] as [number, number, number],
    lens: HOME_MANUFACTURE_SHOT.lens, focus: [...HOME_MANUFACTURE_SHOT.focus] as [number, number, number],
  };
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
  if (index !== 3 || !(request?.stopRequested || request?.scriptedRequest)) return established;
  const requestTime = request.stopRequested ? Number.isFinite(request.requestElapsed) ? Math.max(0, request.requestElapsed) : 0 : time;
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
