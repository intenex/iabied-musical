import type { LyricLook } from '../../kit/lyrics.ts';
import * as THREE from 'three';
import type { Cinema, Grade } from '../../cinema.ts';
import { PC } from './palette.ts';

/**
 * THE FILM'S SHARED LOOK (sweep 10; the recipe: docs/progress/mv/sweep10/look.md). Laid on every shot's grade before the
 * section's own `update`, so one shot can still override a field (`cin.grade.ao = 0`).
 *   - `ao`       how dark a crease or a contact gets: a label plate on its panel, a meter in its cut-out, a lever's base on
 *                the desk, the chart's rail over its paper. 0 = off; the house 0.7 was too heavy on this dim room
 *   - `aoRadius` how far a crease's shade reaches, in metres. PINNED at 12 mm: left unset it follows the focus distance
 *                (about 6 cm in a mid shot), and every lamp and meter on the dark panels wore a wide black halo
 *   - `contact`  the short shadow where a thing touches what it stands on, cast from the shot's key light
 * Not used, on purpose: `film` (the filmic curve burnt the lit lamp lenses to a white disc and took the dim room down
 * toward black) and `dofFill` (no shot here breaks its blur into copies).
 * `&look10=0` on the studio URL (or `--q '&look10=0'` on render/frames.ts) shows the film as it was before.
 * Recipes: ./EDIT.md "Look: the grounding (the film's shared look)".
 */
export const FILM_LOOK: Partial<Grade> = { ao: 0.45, aoRadius: 0.012, contact: 0.6 };

/** every section's `setup` calls this (a render can start in any section) */
export function layFilmLook(cin: Cinema) {
  const off = typeof location !== 'undefined' && new URLSearchParams(location.search).get('look10') === '0';
  cin.filmLook = off ? {} : { ...FILM_LOOK };
}

/** FRAME ORDER (sweep 10 round 9; `&bg14=0` = before). intro, v1, def, hook, v2 and final never set the scene's
 *  background, so theirs was whatever the section drawn before them left: the renderer's #05070b after a fresh page or a
 *  straight run from the start, PC.night after build or v3 (a render worker or a seek that drew those first). Each now
 *  sets the value a straight run gives it: `early` for intro to v2 (nothing before them sets one), `final` for the final
 *  (it follows v3, which sets PC.night). build, v3 and outro set their own as before */
export const SCENE_BG = { on: flag10('bg14'), early: '#05070b', final: PC.night };
export function sceneBg(cin: Cinema, hex: string) {
  if (SCENE_BG.on) cin.scene.background = new THREE.Color(hex);
}

/** a film-local switch on the studio URL: true unless `&<name>=0` (so `--q '&fix10=0'` on render/frames.ts shows the
 *  before). Sweep 10 round 3's: `fix10` (the critic's defects), `boom10` (the drop's light and smoke), `wide10` (the
 *  hall's wides) */
export function flag10(name: string): boolean {
  return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get(name) === '0');
}

/** how long the empty label or strip takes to grow for a longer line (s): one line swaps for the next nearly in place, with
 *  no blank strip on screen for a beat (the kit's default 0.2 s read as a glitch at every long line; sweep 8) */
export const SWAP_EASE = 0.1;

/**
 * The voices of No. 14 on screen (director-owned; docs/storyboard-14.md › The
 * voices on screen). Every section's lyrics() hook spreads one of these:
 *
 *   lyrics: (ctx, t) => ({ ...ROOM, place: 'low' })    // over the control room, the core, dark shots
 *   lyrics: (ctx, t) => ({ ...MANUAL, place: 'low' })  // over the operating manual's paper plates
 *
 *   - THE ENGINEER, spoken (`spoken`): typewritten on the control room's
 *     printout strip (`mono` on the `printout` slip), one sentence per card,
 *     legible over dark panels and paper alike (director, 2026-10-04: the
 *     `paper` theme left grey type on the dark room). A section may override
 *     it where the line is set on a printed page (e.g. the outro's catalogue);
 *   - THE ENGINEER, sung (`lead`): an engraved traffolyte label over the room
 *     (`plate` on `traffolyte`: white caps cut through a black strip held by two
 *     screws, each word filling with lamp light as it's sung, the room's own
 *     SPEED / NARROW MARGINS plates; critic-w2 #6, kit LABEL), or ink on the
 *     manual's paper (`paper`);
 *   - THE GAUGE (`duet`): glowing nixie-orange display caps (`fire`).
 */
export const ROOM: LyricLook = {
  swapEase: SWAP_EASE,
  voices: {
    spoken: { font: 'mono', theme: 'printout' },
    lead: { font: 'plate', theme: 'traffolyte' },
    duet: { font: 'display', theme: 'fire' },
  },
};

/**
 * The sung verses (v1, v2, v3 spread this, not ROOM): ROOM with the label kept LABEL_ROOM px (at 1080) clear of the
 * frame's sides and top (kit `frameRoom`). The strip reaches 72 px past its words each side (the screws), so at the
 * kit's 9:16 width (0.86) a long line's strip came within ~4 px of the frame's edges; now it wraps narrower. Not on
 * ROOM itself: the printout strip (spoken: intro, def, build) keeps its own phone width (PHONE_PRINTOUT).
 */
export const LABEL_ROOM = 64;
export const SUNG: LyricLook = { ...ROOM, frameRoom: LABEL_ROOM };

export const MANUAL: LyricLook = {
  swapEase: SWAP_EASE,
  voices: {
    spoken: { font: 'mono', theme: 'printout' },
    lead: { font: 'sans', theme: 'paper' },
    duet: { font: 'display', theme: 'fire' },
  },
};

/**
 * 9:16: the engineer's typed printout strip (`spoken`) is set `scale` larger on a phone, on a strip up to `width` of the
 * frame (unless the shot sets its own width), so its two-line cards keep their breaks ("THE TEST HAS FAILED THREE TIMES. /
 * NOBODY WANTS A FOURTH.": at 1.3 it went to three lines with a widow; at 0.92 the strip's paper touched the frame's sides). Review-c No. 14 item 4: its capitals were
 * ~13-15 px tall at 720x1280, the smallest lyric type in the film, and it tells the story of the night (the intro, the
 * definitions, the build); now ~17-18 px. 16:9 keeps its size. Applied by phonePrintout() in intro.ts, def.ts, build.ts.
 */
export const PHONE_PRINTOUT = { scale: 1.1, width: 0.88 };

/** a section's look with the printout strip at its phone size in 9:16 (16:9 unchanged) */
export function phonePrintout(look: LyricLook | null | undefined, portrait: boolean): LyricLook | null | undefined {
  const v = look?.voices?.spoken;
  if (!look || !portrait || !v) return look;
  return { ...look, width: look.width ?? PHONE_PRINTOUT.width, voices: { ...look.voices, spoken: { ...v, scale: (v.scale ?? 1) * PHONE_PRINTOUT.scale } } };
}
