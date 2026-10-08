import type * as THREE from 'three';
import type { Cinema, SubFrame } from '../../cinema/cinema.ts';
import type { ActorCue, Director, ShotCue } from '../director.ts';
import type { SceneMeta, SceneScript, SceneTiming } from '../types.ts';
import type { Blocking, StageState } from './blocking.ts';

/**
 * A LOOK renders book scenes in one visual style: the Designer Toy kitchen
 * (src/cinema/look/toy) or Lumen, the lines-of-light kitchen of Act II
 * (src/cinema/look/lumen). The scene runtime (scene-section.ts) owns time,
 * the script, the voice timing, the Director (acting cues + shot list) and
 * the Blocking (marks, postures, props, lights); a look turns one StageFrame
 * into a picture: it places its set and cast, poses every character from the
 * cues and the blocking, places the camera for the shot, and sets the grade.
 *
 * Rules of the house apply (docs/07-cinema.md): pure functions of time, no
 * state carried between frames, choose anything that cuts from frameT.
 */

export interface SceneInfo {
  id: string;
  meta: SceneMeta;
  script: SceneScript;
  timing: SceneTiming;
  director: Director;
  blocking: Blocking;
  /** everyone in the scene: the speakers, plus anyone a @do line moves (Ada never speaks) */
  cast: string[];
  /** the kitchen clock at the scene's start, in hours after midnight (11:52 PM → -0.133, 6:38 AM → 6.633) */
  clock0: number;
}

export interface StageFrame {
  /** sub-frame time (s): pose motion on this */
  t: number;
  /** the output frame's time (s): choose shots, cuts and light switches on this */
  frameT: number;
  /** the blocking at t */
  state: StageState;
  /** the Director's acting cues for every cast member at t */
  cues: Record<string, ActorCue>;
  /** the shot on screen (from frameT), with u = 0..1 through it */
  shot: ShotCue & { u: number };
  /** the kitchen clock at t, hours after midnight (drives the window: night → grey → dawn) */
  clock: number;
  scene: SceneInfo;
  /** seconds since this look took over (0 at the switch): for entrances like Lumen's draw-on */
  sinceSwitch: number;
}

export interface Look {
  /** build the set and cast for this scene into `group` (once per page) */
  setup(cin: Cinema, scene: SceneInfo, group: THREE.Group): Promise<void>;
  /** once per output frame before rendering (async text etc.), optional */
  prepare?(cin: Cinema, f: StageFrame): void | Promise<void>;
  /** pose everything, place the camera (cin.shot) and set the grade for this sub-frame */
  frame(cin: Cinema, f: StageFrame, sub: SubFrame): void;
  /** a Canvas2D overlay for frame time t, optional */
  hud?(cin: Cinema, f: StageFrame): void;
  /** sub-frames per output frame (default 4) */
  samples?: number;
}

/** '11:52 PM' → -0.133 (hours after midnight; the night runs from about -0.2 to 7.1) */
export function clockHours(s: string | undefined): number {
  const m = /(\d+):(\d+)\s*(AM|PM)/i.exec(s ?? '');
  if (!m) return 0;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === 'PM') h += 12;
  const hours = h + Number(m[2]) / 60;
  return hours > 18 ? hours - 24 : hours;
}
