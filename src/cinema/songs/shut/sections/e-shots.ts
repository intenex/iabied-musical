import type { ETimes } from './e-time.ts';

/**
 * CHORUS 3 + OUTRO shot windows (builder E). Which shot is on screen is chosen from the OUTPUT frame's time
 * (sub.frameT), never sub.t, so a cut never double-exposes (docs/07-cinema.md). Every edge is a sung word (e-time.ts)
 * plus a named lead; change a cut here and both the camera and the lyric placement follow.
 */

/** cut leads before/after a word (s): negative = before the word */
export const CUT = {
  /** E2: the echo's "(Shut" cuts to the high wide */
  echo: 0,
  /** E3: "Every" (the map) */
  map: -0.06,
  /** E4: the chant's "Shut" cuts to the scoreboard */
  board: 0,
  /** E5: the aerial on "nation" (the board's 0 has had a beat to read) */
  nations: 0,
  /** E6: the gestures' long lens opens on "Not" (half light) */
  gestures: -0.04,
  /** E6b: the slam insert cuts in ON the band's downbeat under "pause" (166.27), the north end as every bank blazes,
   *  for slamLen (s); E7 starts where it did (downbeat + 0.75). Round 3 (review-c): it was 0.2 s after the downbeat,
   *  so E6's whole frame jumped twice as bright in one frame and stayed (luma 72 -> 141, both aspects), which read
   *  as an exposure pop, not a light cue; now the floods' slam lands on a real cut */
  slam: 0,
  slamLen: 0.75,
  /** E8: the three waves on "Shut" */
  waves: -0.05,
  /** E9: the breathe aerial on "And" */
  breathe: -0.04,
  /** F2: the march on "March," (the third ask is the march itself) */
  track: -0.08,
  /** F3: back to your card on "Talk" */
  talk: -0.08,
  /** F4: the full-time wide after "Talk about it." ends (in the silence) */
  fullTime: 0.15,
};

export type ChorusShot = 'voices' | 'echo' | 'map' | 'zero' | 'nations' | 'gestures' | 'slam' | 'gestures2' | 'waves' | 'breathe';
export type OutroShot = 'card' | 'track' | 'talk' | 'fulltime';

/** chorus 3's shot at frame time ft */
export function chorusShot(T: ETimes, ft: number): ChorusShot {
  if (ft < T.echoShut1 + CUT.echo) return 'voices';
  if (ft < T.every1 + CUT.map) return 'echo';
  if (ft < T.shut2 + CUT.board) return 'map';
  if (ft < T.nation + CUT.nations) return 'zero';
  if (ft < T.not1 + CUT.gestures) return 'nations';
  if (ft < T.band + CUT.slam) return 'gestures';
  if (ft < T.band + CUT.slam + CUT.slamLen) return 'slam';
  if (ft < T.shut3 + CUT.waves) return 'gestures2';
  if (ft < T.and + CUT.breathe) return 'waves';
  return 'breathe';
}
/** each chorus-3 shot's start (frame time) */
export function chorusShotStart(T: ETimes, id: ChorusShot) {
  switch (id) {
    case 'voices': return T.chorusStart;
    case 'echo': return T.echoShut1 + CUT.echo;
    case 'map': return T.every1 + CUT.map;
    case 'zero': return T.shut2 + CUT.board;
    case 'nations': return T.nation + CUT.nations;
    case 'gestures': return T.not1 + CUT.gestures;
    case 'slam': return T.band + CUT.slam;
    case 'gestures2': return T.band + CUT.slam + CUT.slamLen;
    case 'waves': return T.shut3 + CUT.waves;
    case 'breathe': return T.and + CUT.breathe;
  }
}

/** the outro's shot at frame time ft */
export function outroShot(T: ETimes, ft: number): OutroShot {
  if (ft < T.march + CUT.track) return 'card';
  if (ft < T.talk + CUT.talk) return 'track';
  if (ft < T.o4End + CUT.fullTime) return 'talk';
  return 'fulltime';
}
export function outroShotStart(T: ETimes, id: OutroShot) {
  switch (id) {
    case 'card': return T.outroStart;
    case 'track': return T.march + CUT.track;
    case 'talk': return T.talk + CUT.talk;
    case 'fulltime': return T.o4End + CUT.fullTime;
  }
}
