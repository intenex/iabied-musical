import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';

/**
 * THE VOID BEHIND EVERY SHOT, SET BY EVERY SECTION (round 9; the purity audit's row for `sixteen`). Only v2 and pre2
 * set `scene.background` (#020306); the other eight sections drew on whatever the frame before them left, so a frame
 * of chorus 2, the bridge, the final or the outro drawn straight after pre2 had #020306 behind it, and the same frame
 * drawn on a fresh page (as the release's parallel pieces draw it) had the Cinema's default #05070B. Each of those
 * sections now sets the void itself, to the value a fresh page draws at that film time (`color`, the Cinema's
 * default), so a frame is the same whatever was drawn before it, and fresh frames do not change.
 * `on: false`, or `&bg10=0` on the studio URL, = as it was (the void inherited).
 */
export const FRESH_BG = { on: true, color: 0x05070b };
let bgQ: boolean | undefined;
const bg = new THREE.Color(FRESH_BG.color);
/** call first thing in a section's update (intro, v1, pre1, ch1, ch2, br, final, outro; v2 and pre2 set their own) */
export function freshBackground(cin: Cinema) {
  if (bgQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    bgQ = !(q && q.get('bg10') === '0');
  }
  if (!FRESH_BG.on || !bgQ) return;
  bg.set(FRESH_BG.color);
  cin.scene.background = bg;
}
