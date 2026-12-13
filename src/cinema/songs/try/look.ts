import type * as THREE from 'three';
import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 13 on screen (director-owned; docs/storyboard-13.md › The
 * voices on screen). Every section's lyrics() hook spreads one of these:
 *
 *   lyrics: (ctx, t) => ({ ...VERSE, place: 'low' })    // the verses over the page (the narrator on a pasted slip)
 *   lyrics: (ctx, t) => ({ ...VERSE_DARK, place: 'low' }) // the verses over the dark desk
 *   lyrics: (ctx, t) => ({ ...VOICES, place: 'low' })   // the intro, the bridge's page (ink on paper)
 *   lyrics: (ctx, t) => ({ ...SPACE, place: 'low' })    // over space, the bridge's black, dark shots
 *   lyrics: (ctx, t) => ({ ...CHORUS, place: 'high' })  // the choruses (display caps)
 *
 *   - THE NARRATOR (`lead`): the house sans, bold; in the verses printed on a pasted slip (`print`), elsewhere in
 *     ink on paper (`paper`) or light over dark (`night`); in the choruses, display caps;
 *   - THE GANG (`choir`): display caps in the `red` theme, a rubber stamp or a poster slab; in v2 its two shouts
 *     print on the narrator's slip (GANG_SLIP), so the hand-offs swap in place;
 *   - the echo (`backing`, "(First try!)"): the small serif echo.
 */
export const VOICES: LyricLook = {
  voices: {
    lead: { font: 'sans', theme: 'paper' },
    choir: { font: 'display', theme: 'red' },
    backing: { theme: 'paper' },
  },
};

/**
 * The verses' narrator (v1, pre, v2, v3; sweep 7 window 8, critic-w2 #2): the lead's words printed on a pasted slip of
 * paper with a soft shadow on the page (the kit's `print` ground: a cream laid-paper slip with the printer's rules,
 * the sung word inked black with a red sweep, like the film's own typed slips and its red pen), not grey sans floating
 * over bare paper as a caption. VERSE over the page, VERSE_DARK over the dark desk (the same slip, a light echo).
 * The choruses keep CHORUS, the bridge and v2's space shot keep SPACE. `clearFirst`: a line sung straight after the one
 * before waits until that one has risen off the anchor, so the two slips never overlap with words across each other
 * (at 23.3 the incoming slip's rule and words ran through the outgoing line's second row for ~0.15 s).
 */
export const VERSE: LyricLook = {
  clearFirst: true,
  noGap: true, // the kit: no frame of a swap shows the slip without its line (39.00, 152.70, 13.87, 20.00 ...)
  voices: {
    lead: { font: 'sans', theme: 'print' },
    choir: { font: 'display', theme: 'red' },
    backing: { theme: 'paper' },
  },
};

export const VERSE_DARK: LyricLook = {
  clearFirst: true,
  noGap: true, // the kit: no frame of a swap shows the slip without its line (39.00, 152.70, 13.87, 20.00 ...)
  voices: {
    lead: { font: 'sans', theme: 'print' },
    choir: { font: 'display', theme: 'red' },
    backing: { theme: 'night' },
  },
};

/**
 * v2's two gang shouts ("There goes the line home!", "And they still fell!"; sweep 7, mv7-13 2026-11-03): the gang's
 * display caps printed on the narrator's slip, not a free red shout. Each is sung straight out of a narrator's line and
 * straight into the next (gaps of 0.01 s at 73.14, 74.54, 77.26, 78.36), and a free line over a slip stacked on it:
 * both lines showed for ~0.2 s, the shout's words hung ~15 px past the slip, and the ground jumped from the slip to a
 * dark scrim in one frame. On the same slip (the kit's `print` ground, the same theme as the narrator) clearFirst swaps
 * them in place: the older words go, the slip eases, the newer line comes in whole. The gang still reads as the gang:
 * the poster face in caps (the kit sets it 1.28x the narrator's size; a voice `scale` here would replace the shot's
 * own 1.15 / 1.3, not multiply it), the sung word's sweep red. To go back to the free red shout, drop `gangOnSlip`
 * from v2's lyrics hook (and the hand-offs stack again).
 */
export const GANG_SLIP: NonNullable<LyricLook['voices']>['choir'] = { font: 'display', theme: 'print' };
/** a verse look with the gang on the narrator's slip (v2) */
export const gangOnSlip = (look: LyricLook): LyricLook => ({ ...look, voices: { ...look.voices, choir: GANG_SLIP } });

export const SPACE: LyricLook = {
  // (sweep 8: a line sung straight after the last stacked on it, word over word, in the bridge: 135.7)
  clearFirst: true,
  voices: {
    lead: { font: 'sans', theme: 'night' },
    choir: { font: 'display', theme: 'red' },
    backing: { theme: 'night' },
  },
};

/**
 * The choruses: the poster caps on the narrator's pasted slip (sweep 8: dark ink on the `paper` theme's soft scrim, a grey
 * fog on the dark desk, the words dark on dark at its edges). `clearFirst` as in the verses: the slips swap in place.
 * `parens` (sweep 10 round 6; before: `&echoparens=0`): the sung echo keeps the lyric sheet's brackets, "(First try!)",
 * so the small italic under a line reads as the backing voices' aside and not as a stray caption (ECHO_PARENS).
 */
export const ECHO_PARENS = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('echoparens') === '0'),
};
export const CHORUS: LyricLook = {
  clearFirst: true,
  noGap: true, // the kit: no frame of a swap shows the slip without its line (39.00, 152.70, 13.87, 20.00 ...)
  parens: ECHO_PARENS.on,
  // the kit's opt-ins (sweep 10 round 6; before: delete the line). holdToCut: the card at the top holds still to the last
  // frame of its shot when the next line arrives somewhere else after a cut (it drifted up and off the frame at 56.50-56.57
  // and 96.87-96.93). Not on the verse looks: at 23.10-23.17 the slip stays at the foot across the cut, and holding it
  // turned a smooth lift into a 120 px jump on the cut frame.
  holdToCut: true,
  // echoHoldsSwap: a line keeps its place over its own sung echo "(First try!)" until the echo's last word has lit, then
  // swaps to the next line (38.43-39.17, 47.80-48.20, 84.83-85.60, 94.17-94.60, 152.13-152.87)
  echoHoldsSwap: true,
  voices: {
    lead: { font: 'display', theme: 'print' },
    choir: { font: 'display', theme: 'print' },
    backing: { theme: 'print' },
  },
};

/**
 * The choruses' read-along max width (fraction of the frame width; `undefined` = the kit's default), one value through
 * ch1, ch2 and the final so no line re-wraps at a cut. 9:16: at the kit's 0.86 the hook broke as "NO SECOND SHOT, NO
 * DO-OVERS, NO / REWIND!" (review-c). The kit wraps greedily, so it can't break after "SHOT,"; this width breaks it
 * after "DO-OVERS," ("… DO-OVERS, / NO REWIND!") and keeps "IT'S GOTTA WORK ON THE FIRST TRY!" on one row. The
 * window is narrow: the display caps' row widths (measured as kit/lyrics.ts layout() does) are IT'S … TRY! 0.7709,
 * NO SECOND … DO-OVERS, 0.6994 and … DO-OVERS, NO 0.7745, so it must stay in [0.771, 0.7745). If a chorus line's words,
 * the display font or its size change, re-measure (13.md › round 3 has the script) and check the 9:16 frames.
 */
export const CHORUS_LYRIC_W = { l: undefined as number | undefined, p: 0.7727 };
/** CHORUS_LYRIC_W for this aspect */
export const chorusLyricW = (portrait: boolean) => (portrait ? CHORUS_LYRIC_W.p : CHORUS_LYRIC_W.l);

/**
 * The renderer's shadow map, set by name in every section's update (sweep 10 round 9, critic 9's blocker 2). The
 * intro sets it per shot (on in S5 only), v1, pre and v3 on; v2, the choruses, the bridge and the final never set it,
 * so it carried over from whatever frame the page drew before (a release worker's page starts fresh, with it off).
 * Each of those four now sets `SHADOW_MAP[...]` every frame: off, the fresh page's value, so no frame drawn fresh
 * changes. Measured (`out/review/mv10/13/r9/shadow/`): at 43, 83, 89 (the copier close, the scan) and 130, 150, 170
 * on and off draw byte-identical frames; in v2 (62, 76) they differ by an invisible amount (PSNR 59-71 dB), where
 * the page's lamp throws its shadow map. The pale copier panel critic 9 saw against the release is not this setting.
 * Probe: `?shadowmap=1` turns it on in those sections for a test frame.
 */
const SHADOW_ON = typeof location !== 'undefined' && new URLSearchParams(location.search).get('shadowmap') === '1';
export const SHADOW_MAP: Record<'v2' | 'ch' | 'br' | 'final', boolean> = { v2: SHADOW_ON, ch: SHADOW_ON, br: SHADOW_ON, final: SHADOW_ON };

/**
 * The shadow map's switch, made pure (sweep 10 round 9, second run; `&shadowpure=0` = the old plain assignment).
 * three compiles each material's shader with the shadow map's state at the moment it is first drawn, and does not
 * recompile when `renderer.shadowMap.enabled` changes later (WebGLRenderer's `setProgram` checks the lights' state
 * version, which counts shadow-casting lights, not the switch). So a frame drawn after one with the other setting kept
 * the older shaders: the intro's S5 (on) drawn fresh threw the counters' and the slip's shadows, drawn after S4 (off,
 * film order: the release) threw none; v2 (off) drawn after an "on" frame sampled a stale map (16:9 62.0, 45.8 dB).
 * `setShadowMap` marks every material in the scene for a recompile whenever the switch changes, so each frame's
 * shaders match its own setting, whatever was drawn before (the program cache makes the second time cheap).
 */
export const SHADOW_PURE = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('shadowpure') === '0');
export function setShadowMap(cin: { renderer: THREE.WebGLRenderer; scene: THREE.Scene }, on: boolean) {
  const r = cin.renderer;
  if (SHADOW_PURE && r.shadowMap.enabled !== on) {
    cin.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true;
    });
  }
  r.shadowMap.enabled = on;
}
