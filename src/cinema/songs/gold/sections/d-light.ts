import type { Cinema } from '../../../cinema.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg } from '../../../kit/anim.ts';
import type { Bridge } from './d-bridge.ts';

/**
 * THE BRIDGE'S LIGHT, SHOT BY SHOT (sweep 8, lens "simplistic"). The morning (gd-book's shaft of daylight plus the
 * fill it lifts) ran flat out over the whole bridge, 129-173: the paper clipped white and the ink rose to tan (albedo x
 * too much light), so the rocket's table and the notes read as pale ochre on cream and the keynote as a flat card. Each
 * shot now has its own designed light, as the night chapters do:
 *   MORNING  the launch field and the well: a real shaft through the leaded window, the room's fill low, so the shadows
 *            stay deep and the daylight reads as light, not as a paler page
 *   HOUSE    the keynote: the house lights go down on "Listen to how they talk"; only the stage's own footlights and
 *            the speaker's pool (alch-stage.ts › STAGE_LIGHT) light the theatre, the audience strip a row of silhouettes
 *   PAGE     the page shots (the table, the expert's note, the emblem): the candle rakes across the paper and the shaft
 *            is a pale glow on its far side, so the print is deep and the bursts and the board throw shadows
 *   DUSK     the whole rocket: the morning gone low and warm, so the lit decks behind the door are the brightest thing
 * Each key: when (s), which light, and over how long (0: on a cut, chosen by the frame's time).
 * Change a light: the numbers below; change when: `shotLightKeys`.
 */
export interface ShotLight {
  /** x the window's fill and the ambient */
  fill: number;
  /** x the morning's shaft */
  shaft: number;
  /** x the candle */
  candle: number;
  /** x the exposure */
  expo: number;
  /** + the grade's contrast */
  contrast: number;
  /** + the lens's falloff */
  vignette: number;
}
export const MORNING: ShotLight = { fill: 0.3, shaft: 0.62, candle: 1.0, expo: 1.0, contrast: 0.1, vignette: 0.25 };
export const HOUSE: ShotLight = { fill: 0.07, shaft: 0.0, candle: 0.1, expo: 1.0, contrast: 0.12, vignette: 0.45 };
export const PAGE: ShotLight = { fill: 0.16, shaft: 0.12, candle: 0.5, expo: 1.0, contrast: 0.14, vignette: 0.42 };
export const DUSK: ShotLight = { fill: 0.22, shaft: 0.22, candle: 0.85, expo: 1.0, contrast: 0.12, vignette: 0.4 };
/** the full morning, as the rig has it (the opening's own light, alch.ts › OPENING_LIGHT, runs under this) */
export const FULL: ShotLight = { fill: 1, shaft: 1, candle: 1, expo: 1, contrast: 0, vignette: 0 };

export interface LightKey {
  t: number;
  l: ShotLight;
  dur: number;
}

/** the bridge's light keys, from its word times (RCUT etc. in alch.ts / rocket.ts cut this long before their words) */
export function shotLightKeys(B: Bridge): LightKey[] {
  const { T, turns } = B;
  const cut = 0.1;
  return [
    { t: 0, l: FULL, dur: 0 },
    // the house lights go down over the crane to the stage, from the leaf's landing
    { t: turns.stage + 0.85, l: HOUSE, dur: 1.7 },
    // the emblem: a cut from the stage to the left page
    { t: T.ai + 0.55, l: PAGE, dur: 0 },
    // the turn to the well: the wide spread, the morning back
    { t: turns.wishes - 0.22, l: MORNING, dur: 0 },
    // the table, the note: the page shots
    { t: T.rockets - cut, l: PAGE, dur: 0 },
    // the engineer's shrug on the field
    { t: T.cant - cut, l: MORNING, dur: 0 },
    { t: T.experts - cut, l: PAGE, dur: 0 },
    // the AI maker
    { t: T.thats - cut, l: MORNING, dur: 0 },
    // the whole rocket, the decks lit behind its door
    { t: T.and - cut, l: DUSK, dur: 0 },
  ];
}

/** the light at frame time t */
export function lightAt(keys: LightKey[], t: number): ShotLight {
  let cur = keys[0].l;
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t < k.t) break;
    if (k.dur <= 0) cur = k.l;
    else {
      const u = minJerk(seg(t, k.t, k.t + k.dur));
      const mix = (a: number, b: number) => a + (b - a) * u;
      cur = { fill: mix(cur.fill, k.l.fill), shaft: mix(cur.shaft, k.l.shaft), candle: mix(cur.candle, k.l.candle), expo: mix(cur.expo, k.l.expo), contrast: mix(cur.contrast, k.l.contrast), vignette: mix(cur.vignette, k.l.vignette) };
    }
  }
  return cur;
}

/** after B.update(sub.t) and the section's bookGrade + gradeBridge: this shot's light over the rig and the grade */
export function applyShotLight(B: Bridge, grade: Cinema['grade'], frameT: number) {
  const l = lightAt((B.lightKeys ??= shotLightKeys(B)), frameT);
  const L = B.book.light;
  L.window.intensity *= l.fill;
  L.ambient.intensity *= l.fill;
  L.shaft.intensity *= l.shaft;
  L.candle.intensity *= l.candle;
  grade.exposure *= l.expo;
  grade.contrast += l.contrast;
  grade.vignette += l.vignette;
}
