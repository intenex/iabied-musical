import type { Clock } from '../../motion/video.ts';
import type { TimedLine } from '../../score/timemap.ts';
import type { Voice } from '../../score/types.ts';
import type { Cinema } from '../cinema.ts';
import { withoutTextAudit } from './fit.ts';
import { bandOf, fitBegin, fitCard, fitEnd, fitGround, fitRow, fitting, inkOf, unionBox, type FitBox, type FitRow } from './lyricfit.ts';

/**
 * READ-ALONG LYRICS: every sung line on screen, word-synced, for every video.
 *
 * A line appears just before its first word with every word visible in its unsung ink (UNSUNG)
 * (so the viewer can read ahead), then each word lights exactly as it is
 * sung: a karaoke fill that sweeps through the word over its sung duration,
 * a pop, a chromatic split that converges, sparks at the fill edge, and real
 * bloom (the lit part is also drawn into cin.glow, the HDR overlay). A
 * Cherenkov cursor glides under the word being sung. Lines leave with a
 * rise and blur.
 *
 * The song runtime draws this after each section's HUD. Sections steer it
 * with `lyrics(ctx, t)`, returning a LyricLook (placement, theme, font,
 * size, emphasis) so the words sit inside the composition of each shot.
 * Every sung line is always shown; `mode: 'quiet'` only makes it smaller and
 * calmer when the shot's own hero type already carries the same words.
 */

/**
 * 'fire' = warm firelight (No. 08's skeptic, who trusts only the fire's circle);
 * 'gold' = showbiz gold (No. 09's hostess, the bulbs and every YES);
 * 'intertitle' = cream words on a silent film's black art-deco title card (No. 16's crooner, spoken);
 * 'singalong' = cream words on a glass lantern slide with the bouncing ball (No. 16's crooner, sung);
 * 'neon' / 'neonGold' = tube lettering on a wet sign backer: each word is a clear
 *   tube until it's sung, then strikes with a stutter (No. 17's rap in white, the chant in gold);
 * 'enamel' = sign-painter caps on a porcelain enamel plate (No. 17's narrator, spoken)
 * 'cardRed' / 'cardBone' = a card stunt's two-sided flip cards, one card per word, held up
 *   back-out until the word is sung, then flipped face-out (No. 18's crowd in white on red stock,
 *   the narrator in black on bone stock); use with the 'card' font
 * 'stitchRed' / 'stitchInk' / 'goldwork' / 'sampler' = needlework on a strip of linen tape pinned
 *   to the scene (No. 19): each word drawn in the designer's brown ink, then worked as it's sung,
 *   the needle travelling along it: stem stitch in madder wool (the narrator) or walnut wool (the
 *   skeptic), couched gold thread (the choir), cross stitch (the prayer); use with 'wool' / 'woolUp'
 * 'traffolyte' = white engraved caps cut through a black traffolyte label strip held by two screws, each word filling
 *   with lamp light as it's sung (No. 14's engineer, sung: the control room's own engraved plates, SPEED, NARROW
 *   MARGINS, SPARK DISPLAY); use with the 'plate' font
 * 'placard' / 'placardTeal' / 'placardRed' = sign-painter's Clarendon on a painted plywood board, the scenery of the
 *   songs staged with June and Felix (No. 07: the chorus on cream, the Debunker on her teal); use with 'clarendon'
 * 'quiz' / 'quizNight' / 'quizGold' = a 1960s studio's printed cards with a cream rim, like the labels on No. 09's set
 *   (the Hostess on cream, the Skeptic on his black nameplate, the crew on the YES! sign's yellow); use with 'futura'
 * 'gods' / 'godsGold' / 'godsCold' = the same printed card as a board game's cards (No. 02: the ape-god on aubergine, the
 *   crowd on egg yellow, everything after the ninth chair on night blue); use with 'parlour'
 * 'tag' / 'tagGrown' = a luggage label like the ones let down on strings in No. 06's sky, its top corners cut, on night
 *   blue stock: the words fill with lamplight as they're sung; `tagGrown` in the blue of the mind grown on Earth
 */
export type LyricTheme =
  | 'night' | 'paper' | 'red' | 'blue' | 'fire' | 'gold' | 'film' | 'ledger' | 'orb' | 'printout' | 'washi' | 'washiNight'
  | 'bandRed' | 'bandInk' | 'bandGold' | 'bandBlue' | 'print' | 'intertitle' | 'singalong' | 'neon' | 'neonGold' | 'enamel' | 'cardRed' | 'cardBone'
  | 'stitchRed' | 'stitchInk' | 'goldwork' | 'sampler' | 'traffolyte' | 'placard' | 'placardTeal' | 'placardRed'
  | 'quiz' | 'quizNight' | 'quizGold'
  | 'gods' | 'godsGold' | 'godsCold'
  | 'tag' | 'tagGrown';
export type LyricFont = 'serif' | 'display' | 'mono' | 'sans' | 'roman' | 'tube' | 'card' | 'wool' | 'woolUp' | 'plate' | 'clarendon' | 'futura' | 'parlour';

export interface LyricLook {
  /** vertical anchor: 'low' (default), 'high', 'mid', or a 0..1 fraction of the frame height */
  place?: 'low' | 'high' | 'mid' | number;
  /** horizontal anchor 0..1 (default 0.5) */
  x?: number;
  align?: 'center' | 'left' | 'right';
  theme?: LyricTheme;
  /** overrides the voice/section default font */
  font?: LyricFont;
  /** font for backing-vocal echoes (default: the small serif echo), e.g. 'mono' when the machine voice echoes itself */
  backFont?: LyricFont;
  /** size multiplier */
  scale?: number;
  /** 'quiet' when the shot's hero type already shows these words */
  mode?: 'full' | 'quiet';
  /** max line width as a fraction of the frame width */
  width?: number;
  /** kick pulse 0..1 for the active word's glow */
  pulse?: number;
  /**
   * per-voice overrides of font, theme and scale (e.g. No. 07: the male chorus in
   * letterpress caps, the soloist in serif), so two voices never look alike.
   * Placement stays the shot's.
   */
  voices?: Partial<Record<Voice, Pick<LyricLook, 'font' | 'theme' | 'scale'>>>;
  /**
   * a line that arrives while an older one is still on screen waits CLEAR_FIRST
   * seconds before it draws, so the older line has risen out of its way first
   * (it still starts rising when the new window opens). For a short line sung
   * right before the next (No. 14's "Safe." / "Gone."), where the two would
   * otherwise cross. Opt-in; off by default.
   */
  clearFirst?: boolean;
  /**
   * `clearFirst` on a panel: how long the panel takes to ease to a line's room (s; default SWAP.ease). The words stay
   * on it as it does. Opt-in.
   */
  swapEase?: number;
  /**
   * no sparks at the fill edge. They're stroked 1.6 px lines as long as a third of the type's size, so on type many
   * times the usual size (No. 14's curse cards) they read as a scribble by the word. Opt-in.
   */
  noFillSparks?: boolean;
  /**
   * how long the song's last sung line stays after its last word, in seconds
   * (default LAST_HOLD: it's the last thing said). A film whose closing titles
   * follow straight after sets less (No. 12's Coda: the line used to hang ~2 s
   * over its first card). Read from the look of the call that draws that line.
   */
  lastHold?: number;
  /**
   * a time (s) by which every line this call draws that arrives before it has gone: a hard cut a line mustn't fade
   * across. Opt-in, for a line whose last word ends just before a cut (No. 01's intro: "...know" ends ~7.0 and the
   * kit's usual 0.25 s minimum stay ran its fade over the next shot's board, 7.2-7.7). The line still finishes its
   * last word; lines arriving at or after this time are unaffected. Return the same value for the whole section
   * (key it to the cut, not to t), or a line could come back once the look stops setting it.
   */
  goneBy?: number;
  /**
   * an identical repeat cross-fades in place instead of stacking. When a lead line has the same words as the lead
   * line before it (case and punctuation aside), both styled by this call, and arrives while that one is still up,
   * the older copy doesn't rise out of its way: it stays on the anchor, on top, and fades out over REPEAT_XFADE
   * from the moment the repeat arrives, or once its last word has lit (REPEAT_HOLD after it starts) if that's later
   * (before its last word ends, if need be: only here); the repeat fades in under it on the same spot with no rise,
   * blur or light sweep, so every sung word lights and the highlight simply starts over. For a chanted refrain (No.
   * 01's "IF ANYONE BUILDS IT, EVERYONE DIES" x3, where a blurred copy sat under the identical new line for ~0.3 s).
   * Opt-in; off by default.
   */
  repeatInPlace?: boolean;
  /**
   * a backing echo sits under the lead line it follows (the latest lead line that starts before the echo does), not
   * under the newest. That lead holds, dimmed to ECHO_LEAD.dim, until the echo's last word ends (it doesn't fade out at
   * its usual time), and the two rise together as the next lead takes the anchor. For a tag sung over the start of the
   * next line (No. 02's "(Said the tiger-god)" over "No sting? ...": under the newest lead it named the wrong god).
   * Word timing is untouched. Not with clearFirst (that look's older line leaves first; the echo then sits as usual).
   * Opt-in; off by default.
   */
  echoWithLead?: boolean;
  /**
   * keep the brackets the score writes round an echo inside a lead line ("Call it what you want (it wants)", "It went
   * hard (hard)"): the echo prints as the lyric sheet has it, set apart, where the bare words read as a typing mistake
   * in caps ("IT WENT HARD HARD"). Word timing, wrapping rules and every other look are untouched. Opt-in (No. 04's
   * choruses, sweep 10 round 4); off by default, and then nothing changes. A translated line carries its own brackets
   * in its lyric file (full-width ones are never stripped).
   */
  parens?: boolean;
  /**
   * the least room (px at 1080: design units, like the grounds' paddings) a panel keeps from the frame's top and sides.
   * Opt-in, for a film whose panels crowd the frame (No. 17: 64). A line wraps narrower if its panel, with the
   * panel's own side padding (groundSide), would come closer than this to the frame's sides (the default width, 0.86
   * of a 9:16 frame, brought No. 17's two-row enamel plates to ~20 px from its edges); and when the panel grows toward
   * the top (on a 'high' line, the older line rises above the newest as it leaves: No. 17's backer came to ~8 px from
   * the top at 149.4), the panel and all its lines move down together to keep this room, easing back up as the older
   * line goes (the panel's own SLIP_SETTLE). Panels only: not the soft scrim, No. 15's banderole (its tails overhang)
   * or No. 18's cards.
   */
  frameRoom?: number;
  /**
   * a line doesn't start to rise for its successor (STACK_LEAD) while this look isn't yet the one that successor arrives
   * in: before the cut to the successor's section, or a change of this look's place, that falls inside the lead-in. The
   * older line keeps its place, and its panel its size, to the last frame of its own shot; from the cut on, every frame
   * is as before (the rise is as far along as it was). For a line whose successor belongs to the next section and
   * arrives on that section's cut (No. 17's "...Nobody can do that sum" under the loop's "Maybe the next rung's...":
   * the plate rose and grew a row over the three frames before the cut, 124.70-124.77, and at 68.57-68.63). Word timing
   * is untouched. Not across a section's cut that leaves the read-along where it is when nothing arrives on the cut (the
   * older line is still up after it; the next section's look puts the newer line on the same ground in the same place:
   * place, x, theme, font, scale; and that look is `clearFirst`, so the newer line waits for the older one): there the
   * rise is one move that runs through the cut, and it is left alone (No. 13's verse slip at the foot, 23.10-23.20).
   * Opt-in; off by default, and then nothing changes. (QA: `?holdtocut=1` turns it on for every look.)
   */
  holdToCut?: boolean;
  /**
   * a line that arrives late is whole by its first word. A line usually arrives 0.4 s before its first word and its
   * ground fades in over 0.25 s; one that had to wait (for the cut its look holds it to, PLACE_HOLD, or for an older line
   * on another look's panel to go, `clearFirst`) arrives with less time than that, or after its first word has begun,
   * and that word was sung on a see-through ground (No. 15's red scroll under "The elders never agree...", 77.80-78.03,
   * and at 34.1, 165.3, 190.0). With this, a line with less than the fade's 0.25 s left before its first word fades in
   * over the time left, ground and words together, with no rise; with under two frames left, or none, it is whole on
   * its first frame. Lines that arrive on time, panel swaps and in-place repeats are untouched, and so is word timing.
   * Opt-in; off by default, and then nothing changes. (QA: `?wholebyfirst=1` turns it on for every look.)
   */
  wholeByFirst?: boolean;
  /**
   * `clearFirst` on a panel: a swap waits for the older line's own backing echo. A lead line with an echo sung after it
   * ("It's gotta work on the first try!" ... "(First try!)") was swapped for the next lead at that lead's usual
   * read-ahead, so the echo was sung under the NEXT line's words (No. 13 at 38.4-39.1, 84.9-85.5, 152.1-152.8). With
   * this the swap starts no earlier than the echo's last word has lit (its start + REPEAT_HOLD), and at the latest four
   * frames before the newer line's first word, the two fades shrinking as in any close swap (SWAP), so the newer words
   * are whole as their first word is sung. The echoed line stays on the card while its echo is sung. Word timing is
   * untouched. Opt-in; off by default, and then nothing changes. (QA: `?echoholdsswap=1` turns it on for every look.)
   */
  echoHoldsSwap?: boolean;
  /**
   * `clearFirst` on a panel: no frame of a swap shows the panel with neither line. The older words fade out over
   * [s, gone] and the newer ones fade in from that same instant (SWAP), so a frame that falls on or just after it
   * drew the slip bare for one frame (No. 12's bridge card, 196.60, 201.07, 204.43; No. 13's chorus slip with only
   * its echo, 39.00, 152.70). With this the hand-off instant moves to the middle of the frame it falls in (at most
   * half a frame either way, from the film's frame rate and the two lines' times): the older line is drawn on
   * every frame before the newer line's first frame, and that first frame shows the newer line about half in.
   * The fades' lengths, the panel's ease and word timing are unchanged. Opt-in; off by default, and then nothing
   * changes. (QA: `?nogap=1` turns it on for every look.)
   */
  noGap?: boolean;
  /**
   * cuts (film times, s) a lead line waits for: a line whose usual arrival (0.4 s before its first word) falls before
   * one of these, and whose first word starts on or after it, arrives on that cut, and the line before it does not
   * start rising for it before the cut either (no STACK_LEAD lead-in; the rise is then as far along on the cut frame
   * as it would have been). For two shots that share the lyric's spot, where PLACE_HOLD cannot hold the newcomer
   * because the look does not move: the newer line came up under the older one a few frames before the cut (No. 11's
   * wish, round 8: 62.6 TOOL to CHIP, 92.57 and 104.57 in verse 2, 54.0 and 113.57 POCKET to CITY). Key the times to
   * the film's own cut constants, not bare numbers. The look of the call that draws the newer line decides; across a
   * section change, give the outgoing section's look the same list so its line does not rise early. Word timing is
   * untouched. Opt-in; off (unset) by default, and then nothing changes. (No QA flag: it needs the film's cut times.)
   */
  arriveOnCut?: number[];
  /**
   * `wholeByFirst` for backing echoes: an echo that arrives with less than 0.25 s before its first word (held to its
   * shot's cut) fades in over the time left, with no rise and no entrance sweep, or is whole at once. Without it the
   * sweep's light line ran under words still rising in, an underline alone for a few frames (No. 09's final,
   * "(Do that!)", 154.12-154.4, round 8). Lead lines keep `wholeByFirst`. Opt-in; off by default, and then nothing
   * changes.
   */
  echoWholeByFirst?: boolean;
  /**
   * with `repeatInPlace`: a repeat counts as one only where the look keeps both copies in one place (place, x, theme,
   * font, scale at each copy's first word). A cut that moves the read-along between the copies then makes an ordinary
   * hand-off. Without it, the older copy's leave at that cut (PLACE_HOLD) fell before its cross-fade's start and the copy
   * was not drawn at all for its whole life (No. 09's chorus 2 in 9:16, 75.0-77.0; its final, 151.7-154.1). Opt-in; off
   * by default, and then nothing changes (No. 01 in 9:16 has repeats across a move at 60.4, 124.3, 199.9 and keeps them).
   */
  repeatSamePlace?: boolean;
  /**
   * the soft scrim's strength, 0..1 (default 1): the pale pad the paper themes lay behind dark ink, the dark one the night
   * themes lay behind light type. For a shot whose own ground already carries the words (dark ink on pale sand or sky:
   * No. 08's "Fifteen-nineteen." at 8.0-9.3 in 9:16, No. 01's board lines), where the pad reads as a pale oval; 0 drops
   * it. Only the soft scrim: a panel (slip, scroll, card, plate, backer, tape) is its theme's ground and is not
   * affected. Check the line still reads at phone size before lowering it. (QA: `?lyricscrim=0.4` sets it for every
   * look that sets none.)
   */
  scrim?: number;
  /**
   * set by the song runtime (song.ts lyricLooks) and the site's live lyrics (src/i18n/overlay.ts), never by a section:
   * this call's look at another time. With it a line is drawn only while its look puts it where it's sung (PLACE_HOLD):
   * its read-ahead waits for the look's last change before its first word (a cut: No. 01's "Don't have to see it
   * coming..." used to ghost in at the foot of the old shot over "(Easy, easy call)" and jump to the top at the cut,
   * 46.15), and it leaves by the look's first change after its last word, instead of jumping with it.
   * `section`: the look a line of that section wears at t instead (its own section's; the one on screen's when its
   * section has no module), and whether that look's section is on screen then: how `holdToCut` knows where a line of
   * the next section will arrive.
   */
  at?: (t: number, section?: string) => LyricLook;
  /** set on a look `at` returns, never by a section: this look's section isn't the one on screen then (a section's cut
   * counts as a change of place for PLACE_HOLD: a line goes with its own section's shot, and the next section's read-ahead
   * waits for that section's: No. 13's verse slip used to ride into the next shot over the incoming line, 23.27-23.55) */
  offScreen?: boolean;
}

/** how far a sung word's pop may grow into the space beside it, on each side, as a fraction of the type
 * size, counting the scale-up and the chromatic split (a word space is ~0.25 em; 0.05 keeps a clear gap) */
const POP_ROOM = 0.05;
/** the chromatic split's widest offset at a word's onset (each fringe copy, as a fraction of the type size): `em`, shrunk
 * with a long word's pop (POP_ROOM). Big Shoulders' counters and letter gaps are so narrow that a short word, whose split
 * nothing shrank, closed them: No. 11's "IN" (167.9 s) flashed as a red/white/blue striped block for three frames, and
 * "I'M" as a solid slab. On that face the split stops at `display`, the split a four-letter word already gets there
 * ("YOUR"), so only short display words change (mv7, 2026-11-03).
 * In 9:16 the fringes are laid over the letters (source-over, not added as light), so even capped they painted a short
 * word's letters blue, its last letter whole where the sweep hadn't reached (No. 11's "IN" at 167.9 s, 1080x1920): there
 * a short display word (one whose split the `display` cap trims) splits only `portrait`, and its letters are inked
 * again over the fringes, so the colour shows only past their edges (mv7, 2026-11-03) */
const SPLIT = { em: 0.09, display: 0.045, portrait: 0.025 };
/** the light blade at the sweep edge lights letters, not air: across a hyphen or dash inside a word (an open gap the
 * height of the type) it fades out, easing over this much of the type size at each end of the mark (No. 11's
 * "SABLE-MINI" at 166.9 s drew a free-standing vertical bar through its hyphen; mv7, 2026-11-03) */
const BLADE_DASH_EASE = 0.06;
/** hyphens and dashes the blade fades across */
const DASHES = /[-\u2010-\u2015\u2212]/;
/** how long the song's last sung line stays after its last word (any other line leaves 0.7 s after), unless a look sets `lastHold` */
const LAST_HOLD = 2.2;
/** after an outgoing line has faded, how long the scrim/slip takes to ease back to the newer line's width
 * (it keeps the outgoing line's full width while that line is still visible, so the old line's ends never
 * hang past the paper; No. 12's poem-slip hand-offs, mv-12 2026-10-23) */
const SLIP_SETTLE = 0.25;
/** No. 17's enamel plate in a hand-off (the plate stays): the outgoing line's words hold until the next line
 * starts to arrive and fade out by their usual vanish, over at least this long (s), so the plate is never
 * left between two faint lines (it was for ~4 frames at 17.5) */
const FIRED_HANDOFF = 2 / 30;
/** how long a `clearFirst` line waits for the older line to rise clear (the 0.3 s easeOut rise is ~96 % done) */
export const CLEAR_FIRST = 0.2;
/**
 * `clearFirst` hand-offs (mv7, 2026-11-03): the older line is gone, or nearly, when the newer one starts to draw. It
 * used to keep the usual minimum stay (its last word + 0.25 s), so it held ~0.3-0.55 s into the newer line (No. 07's
 * "...nations do!" -> "The economists...", 35.36-35.65). Now:
 *   - `exit`: once its last word has ended, the older line fades out over at least this long (s);
 *   - `overlap`: and it may still show at most this long after the newer line starts to draw (s), when its last
 *     word allows (a line sung straight into the next can't go before its last word ends + `exit`);
 *   - `lead`: the newer line waits CLEAR_FIRST, and longer while the older one is still fading, but it always
 *     arrives at least this long before its own first word (s).
 * So the two show together for `overlap`, or for `exit` + `lead` minus the gap between the older line's last word
 * and the newer one's first, whichever is longer (0.22 s for a line sung straight into the next).
 */
const CLEAR = { exit: 0.1, overlap: 0.12, lead: 0.12 };
/**
 * `clearFirst` on a panel (sweep 9, docs/09-lyrics.md › clearFirst › On a panel): the newer line swaps in place for the
 * older one. The panel stays drawn throughout, is never seen bare, and the two lines' words never show in the same frame:
 *   1. `ease`: first the panel eases (smoothstep) out to hold both lines, the older words still on it and still lighting;
 *   2. `out`: then the older words fade out where they are, over this long (s), once their last word has ended;
 *   3. `in`: straight after, the newer words fade in where they'll stay (no rise), over this long (s), whole on the panel,
 *      ideally done before their first word; with room to spare they start at the kit's usual read-ahead (0.4 s before);
 *   4. `ease`: and with the newer words on it, the panel eases to their own room, if they need less.
 * When the two lines are too close for `out` + `in`, those shrink together toward `min` (2 frames each); closer still,
 * the older line starts to go before its last word ends (but not until that word has lit, REPEAT_HOLD), and only then
 * does the newer line arrive late. Word times never move: only when the panel and the unsung words show.
 * `hold`: a panel that would settle for less than this long between two swaps stays out, so it doesn't pulse in and out
 * round a short line.
 * (mv7-kit6 eased the panel between the two lines with no words on it, 0.2 s of a bare plate at every hand-off: No. 19's
 * banderole and tape through every chorus, No. 13's chorus slip, No. 12's poem slip; mv7-kit5 cross-faded the two
 * word over word for ~0.15 s and drew the newer line while the panel was still growing to it: No. 13 at 13.98.)
 */
const SWAP = { out: 0.08, ease: 0.2, in: 0.08, min: 2 / 30, hold: 0.35 };
/**
 * every line's exit fade lasts at least this long (s), ending at its vanish: a line whose vanish is its last word's end (a
 * `goneBy` at that word) used to go in one frame (No. 19's "Bathe the children..." at 202.13, its panel with it). The fade
 * then starts in that last word's final frames; no word lights at a different time.
 */
const EXIT_MIN = 0.1;
/** when a line's exit fade starts: its usual 0.28 s before it goes (not before its last word ends), but at least EXIT_MIN */
const exitFrom = (w: { vanish: number; end: number }, usual = 0.28) => Math.min(Math.max(w.vanish - usual, w.end), w.vanish - EXIT_MIN);
/**
 * PLACE_HOLD (`LyricLook.at`): a line's anchor (its place, x, align, theme, font, scale, mode) counts as moved when its
 * place or x moves by more than `tol` of the frame or anything else changes; the change is looked for on a grid of
 * `step` (s), then pinned down by `bisect` halvings (to ~1/1000 s). A line sung across a change (mid-line) isn't held:
 * that's the shot's choice.
 */
const PLACE_HOLD = { tol: 0.03, step: 1 / 30, bisect: 5 };
/**
 * a stacked hand-off (a line arriving while the one before is still up): the older line starts rising out of the way this
 * long (s) before the newer one's window opens, so it has cleared the anchor before the newer words show. It used to start
 * as they did, and the two lines' words overlapped for 2-4 frames as the newer one faded in (critics 10 and 08, sweep 9).
 * When the newer line shows and when its words light are unchanged.
 */
const STACK_LEAD = 0.1;
/** QA: `?holdtocut=1` turns `LyricLook.holdToCut` on for every look of the page (a before/after without a film edit) */
const HOLD_TO_CUT_ALL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('holdtocut') === '1';
/** `wholeByFirst`: a line with less than `under` s left before its first word fades in over the time left; with less than
 * `min` s left it is whole at once. QA: `?wholebyfirst=1` turns the option on for every look of the page */
const LATE = { under: 0.25, min: 2 / 30 };
const WHOLE_BY_FIRST_ALL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('wholebyfirst') === '1';
/** QA: `?echoholdsswap=1` turns `LyricLook.echoHoldsSwap` on for every look of the page */
const ECHO_HOLDS_SWAP_ALL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('echoholdsswap') === '1';
/** QA: `?nogap=1` turns `LyricLook.noGap` on for every look of the page */
const NO_GAP_ALL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('nogap') === '1';
/** QA: `?repeatsameplace=1` / `?echowholebyfirst=1` turn `LyricLook.repeatSamePlace` / `echoWholeByFirst` on for every look */
const REPEAT_SAME_PLACE_ALL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('repeatsameplace') === '1';
const ECHO_WHOLE_BY_FIRST_ALL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('echowholebyfirst') === '1';
/** QA: `?lyricscrim=0.4` is `LyricLook.scrim` for every look of the page that sets none (1, the kit's own, without it) */
const SCRIM_ALL = (() => {
  const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lyricscrim') : null;
  return v === null || v === '' || !Number.isFinite(Number(v)) ? 1 : Math.min(1, Math.max(0, Number(v)));
})();
/** `repeatInPlace`: how long an identical repeat's cross-fade takes (s): the older copy fades out as the repeat fades in */
const REPEAT_XFADE = 0.25;
/**
 * `clearFirst` on a panel: a gap between two lead lines shorter than this (s) that a backing echo on the same panel holds
 * up is a hand-off: the older line stays and the two swap in place (SWAP). The lead used to leave with the echo still up,
 * so the panel shrank to the echo alone for 2-3 frames and jumped wide again as the next line came (No. 13's "(First
 * try!)" at 38.6, 85.0, 152.4)
 */
const ECHO_BRIDGE = 1.2;
/**
 * `echoWithLead`: the lead an echo sits under dims to `dim` of its strength over `ease` (s), from when the next lead
 * arrives (or when it would have started to leave, if sooner; never before its own last word ends), and leaves `exit`
 * (s) after the echo's last word ends, with the echo
 */
const ECHO_LEAD = { dim: 0.45, ease: 0.3, exit: 0.28 };
/** `repeatInPlace`: how long the older copy's last word shows lit before its cross-fade may start (s), so it's seen lighting */
const REPEAT_HOLD = 0.08;

/**
 * THE UNSUNG WORDS (the read-ahead): how a line's not-yet-sung words are drawn, per theme. They used to be the
 * theme's `dim`, a faint tint of the sung colour (light words at 0.24-0.42 alpha), which vanished on pale, gold,
 * red and dark grounds (review-c: Nos. 02-10, 12-18; mv-kit3 2026-10-26). Now:
 *   - `ink`: the unsung word's own colour. On a free-floating line (no panel behind it) it's opaque, the old ghost
 *     as it read on its theme's own ground but raised (contrast ~4.5-5 on that ground, still ~3.3 under the sung
 *     colour), so it reads the same over a white card, the red stage or the night; on a panel (slip, scroll,
 *     plate, card) it's the panel's ink, raised to ~0.6 (the panel is its ground);
 *   - `rim`: light words on no panel also get a soft dark rim under them (UNSUNG_RIM), the same kind of edge the
 *     sung serif words get from their drop shadow, so a pale ghost still parts from a pale or mid-tone ground.
 *     Dark ink on paper needs none (its own scrim is the paper).
 * The sung word stays the hero: brighter (or blacker), filled hot, popped, bloomed and underlined.
 * For No. 17's neon (`neon`, `neonGold`) `ink` is the unlit glass; for No. 18's cards (`cardRed`, `cardBone`) the
 * word's ghost printed on the card's back; for No. 19's needlework the designer's ink (unchanged).
 * To make a theme's unsung words lighter or darker, change its `ink` here (check it over its film's palest and
 * darkest shots, both aspects).
 */
const UNSUNG: Record<LyricTheme, { ink: string; rim?: string }> = {
  night: { ink: '#88857E', rim: 'rgba(3,5,10,0.8)' },
  blue: { ink: '#7A8CB8', rim: 'rgba(2,6,18,0.8)' },
  red: { ink: '#B86A60', rim: 'rgba(10,1,1,0.8)' },
  fire: { ink: '#977858', rim: 'rgba(12,5,2,0.8)' },
  gold: { ink: '#A08862', rim: 'rgba(10,6,1,0.8)' },
  film: { ink: '#737D98', rim: 'rgba(2,4,12,0.8)' },
  orb: { ink: '#877D84', rim: 'rgba(7,6,11,0.8)' },
  paper: { ink: 'rgba(21,17,13,0.6)' },
  ledger: { ink: 'rgba(21,26,22,0.6)' },
  printout: { ink: 'rgba(21,26,22,0.6)' },
  washi: { ink: 'rgba(26,23,20,0.6)' },
  washiNight: { ink: 'rgba(239,230,210,0.56)' },
  bandRed: { ink: 'rgba(120,40,24,0.6)' },
  bandInk: { ink: 'rgba(30,26,22,0.6)' },
  bandBlue: { ink: 'rgba(36,70,120,0.6)' },
  bandGold: { ink: 'rgba(96,70,14,0.6)' },
  print: { ink: 'rgba(30,26,22,0.6)' },
  intertitle: { ink: 'rgba(237,227,200,0.52)' },
  singalong: { ink: 'rgba(239,230,207,0.52)' },
  enamel: { ink: 'rgba(22,23,26,0.6)' },
  neon: { ink: 'rgba(214,212,206,0.46)' },
  neonGold: { ink: 'rgba(222,214,196,0.46)' },
  cardRed: { ink: 'rgba(120,96,70,0.7)' },
  cardBone: { ink: 'rgba(214,208,196,0.62)' },
  stitchRed: { ink: 'rgba(104,74,46,0.62)' },
  stitchInk: { ink: 'rgba(104,74,46,0.62)' },
  goldwork: { ink: 'rgba(104,74,46,0.62)' },
  sampler: { ink: 'rgba(104,74,46,0.55)' },
  traffolyte: { ink: 'rgba(236,232,220,0.66)' },
  placard: { ink: 'rgba(58,40,34,0.62)' },
  placardTeal: { ink: 'rgba(244,231,201,0.60)' },
  placardRed: { ink: 'rgba(244,231,201,0.62)' },
  quiz: { ink: 'rgba(28,34,40,0.58)' },
  quizNight: { ink: 'rgba(250,240,216,0.60)' },
  quizGold: { ink: 'rgba(60,30,10,0.60)' },
  gods: { ink: 'rgba(255,236,206,0.60)' },
  godsGold: { ink: 'rgba(74,22,40,0.60)' },
  godsCold: { ink: 'rgba(206,226,250,0.56)' },
  tag: { ink: 'rgba(214,222,244,0.62)' },
  tagGrown: { ink: 'rgba(190,212,250,0.56)' },
};
/** the unsung words' rim (UNSUNG.rim): its blur and its drop below the letters, as fractions of the type size
 * (resolution-independent: scaled with the HUD), and how many times it's laid (each pass darkens it near the letters) */
const UNSUNG_RIM = { blur: 0.14, drop: 0.03, passes: 2 };
/** the word being sung: how far its letters not yet swept are lifted from the unsung ink toward the sung colour (0..1),
 * so a line steps sung > being sung > unsung (the director, 2026-10-26: with the raised unsung ink the current word no
 * longer stood out). Its onset flash (the chromatic split) is drawn over the unsung ink too. */
const CURRENT_LIFT = 0.4;

/**
 * BALANCED LINE BREAKS: when a line needs more than one row at its width, it takes the fewest rows (as a greedy
 * wrap would) but chooses where they break so the rows come out even, preferring breaks at the ends of phrases.
 * The greedy wrap filled each row and often left one word alone on the last ("night", "WHILE", "SIX.", "BILLION":
 * review-c; mv-kit3 2026-10-26). Among the ways to break the line into that many rows (every row of two or more
 * words within the width), the kit takes the one with the least
 *     (longest row / the even row width) + the cost of each break,
 * where a break after a sentence's end (. ! ? …) is free, after a clause (, ; : —) costs WRAP.clause, anywhere
 * else WRAP.plain, plus WRAP.lean after a word that leans on the next one (WRAP_LEAN: "a", "of", "the", "my"...),
 * plus WRAP.lone for each row of a single word (in a line of three or more).
 * So a break at a comma or a sentence's end wins over an even mid-phrase break while its longest row is under ~55 %
 * longer than the even width ("Some of you built me a little church, / I didn't even ask", not "...a little /
 * church, ..."). Tuned over every sung line of all 19 films in both aspects (tools/mvqa/kit3/wrapsim.py replays a
 * wraps.mts dump with other costs): one-word rows went from 173 to 3 (lines too narrow for any other break).
 * `balance: false` brings back the greedy wrap.
 */
const WRAP = { balance: true, plain: 0.62, clause: 0.05, lean: 0.25, lone: 0.5 };
/** words that lean on the next one: a row shouldn't end on them (WRAP.lean) */
const WRAP_LEAN = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'with', 'from', 'into', 'onto', 'and', 'or', 'but', 'nor', 'as', 'if', 'than', 'my', 'your', 'our', 'their', 'his', 'its', 'i', 'no', 'some', 'every', 'each', 'these', 'those']);

interface Palette {
  /** fill at the sweep edge */
  hot: string;
  /** extrusion / depth colour */
  deep: string;
  lit: string;
  accent: string;
  glow: string;
  scrim: string;
  fringeA: string;
  fringeB: string;
}

const PAL: Record<LyricTheme, Palette> = {
  night: { hot: '#D9E6FF', deep: '#0A1330', lit: '#F2EDE2', accent: '#6FA0FF', glow: '#5B8FFF', scrim: 'rgba(3,5,10,0.62)', fringeA: '#FF4A3D', fringeB: '#3D7BFF' },
  blue: { hot: '#FFFFFF', deep: '#081542', lit: '#EAF1FF', accent: '#8FB6FF', glow: '#3D7BFF', scrim: 'rgba(2,6,18,0.62)', fringeA: '#FF4A3D', fringeB: '#7FDBFF' },
  red: { hot: '#FFFFFF', deep: '#3A0706', lit: '#FFE3DF', accent: '#FF3B2F', glow: '#FF3B2F', scrim: 'rgba(10,1,1,0.78)', fringeA: '#FFB35C', fringeB: '#FF2A6D' },
  paper: { hot: '#1F3F99', deep: 'rgba(21,17,13,0.18)', lit: '#15110D', accent: '#1F3F99', glow: '#3D7BFF', scrim: 'rgba(236,230,216,0.72)', fringeA: '#C23A2B', fringeB: '#1F3F99' },
  fire: { hot: '#FFF3DC', deep: '#3A1405', lit: '#FFE9C9', accent: '#FF8A2A', glow: '#FF7A1F', scrim: 'rgba(12,5,2,0.66)', fringeA: '#FFC24A', fringeB: '#FF3D1F' },
  gold: { hot: '#FFF8E2', deep: '#3A2604', lit: '#FFE7B0', accent: '#F2B630', glow: '#FFB21F', scrim: 'rgba(10,6,1,0.66)', fringeA: '#FF4A3D', fringeB: '#FFD36B' },
  // light written into a long exposure: a white-hot core, a Cherenkov-blue glow, a red halation fringe (No. 10's Sable)
  film: { hot: '#FFFFFF', deep: '#0A1640', lit: '#EEF3FF', accent: '#7FA8FF', glow: '#3D7BFF', scrim: 'rgba(2,4,12,0.60)', fringeA: '#FF4A2A', fringeB: '#8E7BFF' },
  // ribbon ink on a strip of green-bar printout (No. 10's run log)
  // a friendly assistant's glass orb: pearl core, lilac glow, coral and Cherenkov-blue fringes (No. 11's Sable-mini: the blue core shows at the edges)
  orb: { hot: '#FFFFFF', deep: '#2A1640', lit: '#FFF3F7', accent: '#C7A6FF', glow: '#C7A6FF', scrim: 'rgba(7,6,11,0.62)', fringeA: '#FF8FA3', fringeB: '#3D7BFF' },
  ledger: { hot: '#0E6B32', deep: 'rgba(16,24,18,0.16)', lit: '#151A16', accent: '#1E7A3E', glow: '#3DFF7A', scrim: 'rgba(226,238,222,0.86)', fringeA: '#C23A2B', fringeB: '#1E7A3E' },
  // the ledger's ink on its own torn-off strip of green-bar paper, for a dot-matrix voice over a dark scene (No. 11's THE LOG)
  printout: { hot: '#0E6B32', deep: 'rgba(16,24,18,0.16)', lit: '#151A16', accent: '#1E7A3E', glow: '#3DFF7A', scrim: 'rgba(233,238,224,1)', fringeA: '#C23A2B', fringeB: '#1E7A3E' },
  // sumi ink on a printed poem slip (tanzaku) set into a woodblock print, karaoke fill in vermilion (No. 12)
  washi: { hot: '#B5442C', deep: 'rgba(26,23,20,0.14)', lit: '#1A1714', accent: '#B5442C', glow: '#E07A4F', scrim: 'rgba(243,230,191,1)', fringeA: '#B5442C', fringeB: '#1F3A68' },
  // the same slip printed in dark ink for the night prints, pale text, pale keyline
  washiNight: { hot: '#FFD58A', deep: 'rgba(0,0,0,0.30)', lit: '#EFE6D2', accent: '#E07A4F', glow: '#E07A4F', scrim: 'rgba(42,38,34,1)', fringeA: '#B5442C', fringeB: '#6C8CC4' },
  // ink on a parchment banderole (a speech scroll), the period's own way to show who speaks (No. 15):
  // vermilion ink for one voice, black for the other, gold ink when they sing together
  bandRed: { hot: '#E0583A', deep: 'rgba(60,20,10,0.14)', lit: '#A62A16', accent: '#A62A16', glow: '#E8643C', scrim: 'rgba(241,227,190,1)', fringeA: '#A62A16', fringeB: '#1E1A16' },
  bandInk: { hot: '#A62A16', deep: 'rgba(30,26,22,0.14)', lit: '#1E1A16', accent: '#1E1A16', glow: '#6B5A44', scrim: 'rgba(241,227,190,1)', fringeA: '#A62A16', fringeB: '#1E1A16' },
  // azurite ink: No. 15's second chapter, the AI makers' slogans
  bandBlue: { hot: '#6E9BE0', deep: 'rgba(20,30,60,0.14)', lit: '#2E5C9E', accent: '#2E5C9E', glow: '#6E9BE0', scrim: 'rgba(241,227,190,1)', fringeA: '#A62A16', fringeB: '#2E5C9E' },
  bandGold: { hot: '#E2BC52', deep: 'rgba(60,40,10,0.16)', lit: '#7E5A10', accent: '#B8901E', glow: '#E2BC52', scrim: 'rgba(241,227,190,1)', fringeA: '#A62A16', fringeB: '#7E5A10' },
  // the book's own letterpress on a pasted slip of laid paper (No. 15's storyteller), rubric red at the sweep
  print: { hot: '#A62A16', deep: 'rgba(30,26,22,0.12)', lit: '#1E1A16', accent: '#A62A16', glow: '#6B5A44', scrim: 'rgba(239,228,200,1)', fringeA: '#A62A16', fringeB: '#1E1A16' },
  // a 1920s picture palace (No. 16): light on a black card, printed on film: no fringes, no bloom.
  // The spoken crooner: cream on a black art-deco intertitle card, the sweep a warm white
  intertitle: { hot: '#FFF7E6', deep: 'rgba(0,0,0,0.30)', lit: '#EDE3C8', accent: '#E9DFC4', glow: '#EDE3C8', scrim: 'rgba(20,16,13,1)', fringeA: '#EDE3C8', fringeB: '#EDE3C8' },
  // the sung crooner: cream on a glass lantern slide (the sing-along), the bouncing ball tinted lemon at its rim
  singalong: { hot: '#FFF8EA', deep: 'rgba(0,0,0,0.30)', lit: '#EFE6CF', accent: '#F1E4B8', glow: '#EAD27A', scrim: 'rgba(11,10,9,1)', fringeA: '#EFE6CF', fringeB: '#EFE6CF' },
  // neon signs at night (No. 17): `hot` is the tube's white-hot core, `lit` the gas's colour through the
  // glass, `glow` its halo, UNSUNG the unlit tube (white and gold are phosphor-coated tubes: milky when off)
  neon: { hot: '#FFFFFF', deep: '#0A0B10', lit: '#F1EEFF', accent: '#C9D6FF', glow: '#C8D4FF', scrim: 'rgba(12,13,17,1)', fringeA: '#F1EEFF', fringeB: '#F1EEFF' },
  neonGold: { hot: '#FFF6DE', deep: '#0A0B10', lit: '#FFC23D', accent: '#FFC23D', glow: '#FFAA1A', scrim: 'rgba(12,13,17,1)', fringeA: '#FFC23D', fringeB: '#FFC23D' },
  // sign-painter's ink fired on a cream porcelain enamel plate (No. 17's narrator): the sweep is the ink going down
  enamel: { hot: '#4A505C', deep: 'rgba(22,23,26,0.12)', lit: '#16171A', accent: '#16171A', glow: '#16171A', scrim: 'rgba(238,234,224,1)', fringeA: '#16171A', fringeB: '#16171A' },
  // a card stunt's flip cards (No. 18): `lit` the face's stock, `hot` its printed word, `deep` the back's
  // stock, UNSUNG the word's ghost on the back (so a line reads ahead), `accent` the stock's cut edge
  cardRed: { hot: '#FBF5E9', deep: '#E9E1CF', lit: '#C8202A', accent: '#F4EEE2', glow: '#C8202A', scrim: 'rgba(0,0,0,0)', fringeA: '#C8202A', fringeB: '#C8202A' },
  cardBone: { hot: '#17140F', deep: '#2B2B30', lit: '#EEE7D6', accent: '#F7F2E6', glow: '#EEE7D6', scrim: 'rgba(0,0,0,0)', fringeA: '#17140F', fringeB: '#17140F' },
  // needlework on linen tape (No. 19): `lit` the thread, `hot` its sheen in the raking light, `deep` its shade,
  // UNSUNG the designer's ink drawing underneath, `accent` the couching silk (gold) or the pins' heads
  stitchRed: { hot: '#D06A55', deep: '#4A120D', lit: '#9C2B22', accent: '#B23A2E', glow: '#9C2B22', scrim: 'rgba(0,0,0,0)', fringeA: '#9C2B22', fringeB: '#9C2B22' },
  stitchInk: { hot: '#A88462', deep: '#1E140C', lit: '#5C3E27', accent: '#2F3F5E', glow: '#46301F', scrim: 'rgba(0,0,0,0)', fringeA: '#46301F', fringeB: '#46301F' },
  goldwork: { hot: '#FFF2C0', deep: '#5E430F', lit: '#C99A33', accent: '#8E2E22', glow: '#FFC94A', scrim: 'rgba(0,0,0,0)', fringeA: '#C99A33', fringeB: '#C99A33' },
  sampler: { hot: '#6F86B4', deep: '#16223A', lit: '#33486F', accent: '#9C2B22', glow: '#33486F', scrim: 'rgba(0,0,0,0)', fringeA: '#33486F', fringeB: '#33486F' },
  // an engraved label (No. 14): UNSUNG the white core cut through the black, `lit` that core with a lamp behind it,
  // `hot` the lamp's filament at the sweep, `glow` its amber halo (the room's lamps), `scrim` the black traffolyte
  traffolyte: { hot: '#FFF8E8', deep: 'rgba(0,0,0,0.85)', lit: '#FFE4AE', accent: '#FFB347', glow: '#FFB347', scrim: 'rgba(20,18,16,1)', fringeA: '#FFE4AE', fringeB: '#FFE4AE' },
  // a painted plywood board (No. 07's scenery): `lit` the letters repainted as they're sung, `hot` the wet paint at the
  // sweep's edge, `scrim` the board
  placard: { hot: '#E0523F', deep: '#2A1C1A', lit: '#B02A20', accent: '#2F7F80', glow: '#B02A20', scrim: 'rgba(244,231,201,1)', fringeA: '#B02A20', fringeB: '#B02A20' },
  placardTeal: { hot: '#FFF7DC', deep: '#16302F', lit: '#FFD978', accent: '#FFD978', glow: '#FFD978', scrim: 'rgba(35,96,97,1)', fringeA: '#FFD978', fringeB: '#FFD978' },
  placardRed: { hot: '#FFF7DC', deep: '#3A0F0B', lit: '#FFE08A', accent: '#FFE08A', glow: '#FFE08A', scrim: 'rgba(160,48,38,1)', fringeA: '#FFE08A', fringeB: '#FFE08A' },
  // a printed studio card (No. 09's quiz show): `lit` the ink the letters turn as they're sung, `scrim` the card
  quiz: { hot: '#F0642E', deep: '#1C2228', lit: '#C8321F', accent: '#1F7A80', glow: '#C8321F', scrim: 'rgba(250,240,216,1)', fringeA: '#C8321F', fringeB: '#C8321F' },
  quizNight: { hot: '#FFFDF2', deep: '#0C0D10', lit: '#FFC94A', accent: '#FFC94A', glow: '#FFC94A', scrim: 'rgba(22,23,27,1)', fringeA: '#FFC94A', fringeB: '#FFC94A' },
  quizGold: { hot: '#E0462C', deep: '#2A1408', lit: '#A81C18', accent: '#A81C18', glow: '#A81C18', scrim: 'rgba(255,208,70,1)', fringeA: '#A81C18', fringeB: '#A81C18' },
  gods: { hot: '#FFFDF2', deep: '#1E0719', lit: '#FFCB45', accent: '#FFCB45', glow: '#FFCB45', scrim: 'rgba(62,16,54,1)', fringeA: '#FFCB45', fringeB: '#FFCB45' },
  godsGold: { hot: '#E8431F', deep: '#3A0F1E', lit: '#A3123F', accent: '#A3123F', glow: '#A3123F', scrim: 'rgba(255,206,84,1)', fringeA: '#A3123F', fringeB: '#A3123F' },
  godsCold: { hot: '#FFFFFF', deep: '#030814', lit: '#8FD8FF', accent: '#8FD8FF', glow: '#8FD8FF', scrim: 'rgba(10,20,44,1)', fringeA: '#8FD8FF', fringeB: '#8FD8FF' },
  tag: { hot: '#FFFDF2', deep: '#0A1330', lit: '#FFD98C', accent: '#FFD98C', glow: '#FFD98C', scrim: 'rgba(26,34,76,1)', fringeA: '#FFD98C', fringeB: '#FFD98C' },
  tagGrown: { hot: '#FFFFFF', deep: '#030814', lit: '#86C5FF', accent: '#86C5FF', glow: '#86C5FF', scrim: 'rgba(8,20,58,1)', fringeA: '#86C5FF', fringeB: '#86C5FF' },
};

/** a palette's unsung words (UNSUNG) */
const THEME_OF = new Map((Object.keys(PAL) as LyricTheme[]).map((k) => [PAL[k], k] as const));
const unsung = (p: Palette) => UNSUNG[THEME_OF.get(p) ?? 'night'];

const FONTS: Record<LyricFont, { family: string; weight: number; italic: boolean; upper: boolean; track: number }> = {
  serif: { family: 'Fraunces', weight: 460, italic: true, upper: false, track: 0 },
  display: { family: 'Big Shoulders Display', weight: 800, italic: false, upper: true, track: 0.02 },
  mono: { family: 'Martian Mono', weight: 500, italic: false, upper: true, track: 0.04 },
  sans: { family: 'Inter Tight', weight: 700, italic: false, upper: false, track: -0.01 },
  // an upright old-style roman for a printed book's text (No. 15)
  roman: { family: 'Fraunces', weight: 520, italic: false, upper: false, track: 0 },
  // the hairline of Big Shoulders, stroked into a round glass tube by the neon grounds (No. 17)
  tube: { family: 'Big Shoulders Display', weight: 100, italic: false, upper: true, track: 0.1 },
  // a card stunt's printed word: Big Shoulders at its heaviest, one card per word (No. 18)
  card: { family: 'Big Shoulders Display', weight: 900, italic: false, upper: true, track: 0.03 },
  // Fraunces heavy enough to carry two or three rows of stitches in a stroke (No. 19's needlework)
  wool: { family: 'Fraunces', weight: 720, italic: true, upper: false, track: 0.025 },
  woolUp: { family: 'Fraunces', weight: 720, italic: false, upper: false, track: 0.025 },
  // the engraver's condensed caps of No. 14's control-room plates (pc-room.ts plateCanvas: Big Shoulders 700, tracked 0.06)
  plate: { family: 'Big Shoulders Display', weight: 700, italic: false, upper: true, track: 0.06 },
  // the sign-painter's Clarendon of the staged songs' scenery (Besley, a revival of the 1845 original)
  clarendon: { family: 'Besley', weight: 760, italic: false, upper: false, track: 0 },
  // the geometric sans of No. 09's 1960s studio signs (Jost, after the 1920s German originals)
  futura: { family: 'Jost', weight: 700, italic: false, upper: false, track: 0 },
  // the soft old-style of No. 02's board game, as heavy as its cards' own lettering
  parlour: { family: 'Fraunces', weight: 740, italic: false, upper: false, track: 0 },
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
/** `wholeByFirst`: how far in a late line is (0..1): over the time it had left before its first word; whole at once with none */
const lateIn = (t: number, w: { appear: number; inLate?: number }) => (w.inLate! > 0 ? seg(t, w.appear, w.appear + w.inLate!) : t >= w.appear ? 1 : 0);
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

type Win = { appear: number; vanish: number; first: number; end: number; onCut?: boolean; outFrom?: number; replaces?: TimedLine; inFor?: number; held?: boolean; dimFrom?: number; inLate?: number };
/**
 * when a line is on screen. `next` is the next line of the same kind (leads
 * among leads, backing among backing); `songLast` marks the last line of the
 * whole song, which holds a little longer (it's the last thing said). A
 * backing line with no later backing line is not the song's last line unless
 * nothing at all follows it. (`outFrom`, an older copy's cross-fade start, and `replaces`, the copy a repeat takes
 * the place of, are set only by `repeatInPlace`, in drawLyricsNow.)
 */
function windowOf(line: TimedLine, next: TimedLine | undefined, songLast = !next, lastHold = LAST_HOLD): Win {
  const first = line.words[0]?.t0 ?? line.t0;
  const last = line.words[line.words.length - 1];
  const end = Math.max(last?.t1 ?? line.t1, (last?.t0 ?? line.t0) + 0.25);
  const appear = first - 0.4;
  let vanish = end + (next || !songLast ? 0.7 : Math.max(0.7, lastHold));
  if (next) vanish = Math.min(vanish, (next.words[0]?.t0 ?? next.t0) - 0.3);
  // never leave before the last word is done (the exit starts at `end` at the earliest)
  return { appear, vanish: Math.max(vanish, end + 0.25), first, end };
}

function isBacking(l: TimedLine) {
  return l.voice === 'backing';
}

function displayText(w: string, upper: boolean, parens = false) {
  const s = parens ? w : w.replace(/^\(|\)$/g, '').replace(/[()]/g, '');
  return upper ? s.toUpperCase() : s;
}

function defaultFont(clock: Clock, l: TimedLine): LyricFont {
  if (l.voice === 'whisper' || l.voice === 'robot') return 'mono';
  const kind = clock.score.sections.find((s) => s.id === l.section)?.kind;
  if (kind === 'chorus' || kind === 'drop') return 'display';
  return 'serif';
}

function defaultTheme(l: TimedLine): LyricTheme {
  if (l.voice === 'whisper') return 'red';
  return 'night';
}

interface Laid {
  line: TimedLine;
  /**
   * each row's words (x from the row's start), its baseline offset y from the first row's, its advance width, and
   * for centring its ground (lyricfit.ts): the optical band [ascent, descent] about the baseline (bandOf), the
   * face's Latin cap height (what the grounds' sizes were designed round), and the ink's left and right edges from
   * the row's start (an italic leans past its advance)
   */
  rows: { words: { i: number; text: string; x: number; w: number }[]; y: number; width: number; band: [number, number]; cap: number; inkL: number; inkR: number; inkA: number; inkD: number }[];
  size: number;
  font: (typeof FONTS)[LyricFont];
  pal: Palette;
  quiet: boolean;
  noSparks: boolean;
  /** the width the line was wrapped at, and the word space (design px) */
  maxW: number;
  space: number;
}

/** where each row starts (word indexes; the first is 0): the fewest rows at maxW, broken evenly (WRAP) */
const wrapCache = new Map<string, number[]>();
function wrapStarts(ws: number[], raw: string[], space: number, maxW: number): number[] {
  const n = ws.length;
  const greedy = [0];
  let cw = 0;
  for (let k = 0; k < n; k++) {
    const first = k === greedy[greedy.length - 1];
    if (!first && cw + space + ws[k] > maxW) {
      greedy.push(k);
      cw = ws[k];
    } else cw += first ? ws[k] : space + ws[k];
  }
  const N = greedy.length;
  if (!WRAP.balance || N < 2) return greedy;
  const key = `${maxW.toFixed(1)}|${space.toFixed(2)}|${ws.map((w) => w.toFixed(1)).join(',')}|${raw.join(' ')}`;
  const hit = wrapCache.get(key);
  if (hit) return hit;
  const rowW = (a: number, b: number) => {
    let s = 0;
    for (let k = a; k < b; k++) s += ws[k] + (k > a ? space : 0);
    return s;
  };
  const even = rowW(0, n) / N;
  // the cost of a break before word k (after word k - 1)
  const cost = (k: number) => {
    const t = raw[k - 1].replace(/["'”’)\]]+$/, '');
    if (/[.!?…]$/.test(t)) return 0;
    const lean = WRAP_LEAN.has(t.replace(/^["'“‘(]+/, '').toLowerCase()) ? WRAP.lean : 0;
    return (/[,;:—–]$/.test(t) ? WRAP.clause : WRAP.plain) + lean;
  };
  let best = greedy;
  let bestS = Infinity;
  const cur = [0];
  const rec = (start: number, left: number, longest: number, pen: number) => {
    if (left === 1) {
      const w = rowW(start, n);
      if (n - start > 1 && w > maxW) return;
      const s = Math.max(longest, w) / even + pen + (n - start === 1 && n >= 3 ? WRAP.lone : 0);
      if (s < bestS - 1e-9) {
        bestS = s;
        best = [...cur];
      }
      return;
    }
    for (let e = start + 1; e <= n - (left - 1); e++) {
      const w = rowW(start, e);
      if (e - start > 1 && w > maxW) break;
      cur.push(e);
      rec(e, left - 1, Math.max(longest, w), pen + cost(e) + (e - start === 1 && n >= 3 ? WRAP.lone : 0));
      cur.pop();
    }
  };
  rec(0, N, 0, 0);
  if (wrapCache.size > 4000) wrapCache.clear();
  wrapCache.set(key, best);
  return best;
}

/**
 * Lyrics in other scripts (the site draws them live over a clean film in Japanese or Chinese: src/i18n/langs.ts
 * sets this): `families` maps a lyric font's family ('Fraunces', 'Big Shoulders Display', 'Martian Mono',
 * 'Inter Tight') to a CSS fallback list tried after it for the glyphs it lacks; `upright` draws the italic fonts
 * upright (CJK faces have no italic and the browser would slant them). Empty in the films.
 */
export const LYRIC_SCRIPT: { families: Record<string, string>; upright: boolean } = { families: {}, upright: false };

function setFont(c: CanvasRenderingContext2D, f: (typeof FONTS)[LyricFont], size: number) {
  const fb = LYRIC_SCRIPT.families[f.family];
  c.font = `${f.italic && !LYRIC_SCRIPT.upright ? 'italic ' : ''}${f.weight} ${size}px "${f.family}"${fb ? `, ${fb}` : ''}`;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${f.track * size}px`;
}

function layout(cin: Cinema, clock: Clock, line: TimedLine, look: LyricLook, secondary: boolean): Laid {
  const c = cin.hud;
  const v = look.voices?.[line.voice ?? 'lead'];
  if (v) look = { ...look, ...v };
  const fontKey = look.font ?? defaultFont(clock, line);
  const f = FONTS[fontKey];
  const quiet = look.mode === 'quiet';
  const base = cin.portrait ? 50 : 56;
  const k = (fontKey === 'display' ? 1.28 : fontKey === 'tube' ? TUBE.size : fontKey === 'card' ? FLIP.size : fontKey === 'wool' || fontKey === 'woolUp' ? NEEDLE.size : fontKey === 'plate' ? LABEL.size : fontKey === 'clarendon' || fontKey === 'futura' || fontKey === 'parlour' ? BOARD.size : fontKey === 'mono' ? 0.72 : 1) * (look.scale ?? 1) * (quiet ? 0.72 : 1) * (secondary ? 0.66 : 1);
  const size = base * k;
  const theme = look.theme ?? defaultTheme(line);
  // frameRoom: the line wraps narrower if its panel would come closer than that to the frame's sides
  const side = look.frameRoom !== undefined ? groundSide(PAL[theme]) : null;
  const maxW = Math.min(cin.W * (look.width ?? (cin.portrait ? 0.86 : 0.72)), side === null ? Infinity : cin.W - 2 * (look.frameRoom! + side) * (Math.min(cin.W, cin.H) / 1080));
  setFont(c, f, size);
  // (the ink and band below are measured from the alphabetic baseline and the left edge, as the rows are drawn,
  // whatever a section's hud left set)
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  // (a card per word: the extra gap keeps neighbouring cards apart)
  const space = c.measureText(' ').width + f.track * size + (fontKey === 'card' ? FLIP.gap * size : 0);
  // the rows: the fewest at maxW, broken evenly at phrase ends (WRAP)
  const items = line.words.map((w, i) => {
    const text = displayText(w.text, f.upper, look.parens);
    const m = c.measureText(text);
    return { i, text, w: m.width, l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent };
  });
  const starts = wrapStarts(
    items.map((it) => it.w),
    line.words.map((w) => w.text),
    space,
    maxW,
  );
  const rows: Laid['rows'] = starts.map((s0, r) => {
    const row: Laid['rows'][number] = { words: [], y: 0, width: 0, band: [0, 0], cap: 0, inkL: Infinity, inkR: -Infinity, inkA: 0, inkD: 0 };
    for (const it of items.slice(s0, starts[r + 1] ?? items.length)) {
      const x = row.words.length ? row.width + space : 0;
      row.words.push({ i: it.i, text: it.text, x, w: it.w });
      row.width = x + it.w;
      row.inkL = Math.min(row.inkL, x - it.l);
      row.inkR = Math.max(row.inkR, x + it.r);
      row.inkA = Math.max(row.inkA, it.a);
      row.inkD = Math.max(row.inkD, it.d);
    }
    row.band = bandOf(c, row.words.map((w) => w.text).join(' '));
    row.cap = bandOf(c, 'H')[0];
    return row;
  });
  // the sing-along leaves room between rows for the bouncing ball, which rides above the letters
  const lh = size * (fontKey === 'display' ? 1.02 : fontKey === 'tube' ? TUBE.lead : fontKey === 'card' ? FLIP.lead : fontKey === 'wool' || fontKey === 'woolUp' ? NEEDLE.lead : fontKey === 'plate' ? LABEL.lead : fontKey === 'clarendon' || fontKey === 'futura' || fontKey === 'parlour' ? BOARD.lead : theme === 'singalong' ? 1.5 : 1.18);
  rows.forEach((r, j) => (r.y = j * lh));
  return { line, rows, size, font: f, pal: PAL[theme], quiet, noSparks: !!look.noFillSparks, maxW, space };
}

/** draw all lines active at t */
/**
 * `only` limits drawing to some lines (the song runtime styles each line with
 * the look of the section that owns it, so a line pre-rolling into the next
 * shot already wears that shot's look). Windows are still timed against the
 * full line list.
 */
export function drawLyrics(cin: Cinema, clock: Clock, t: number, look: LyricLook = {}, only?: (l: TimedLine) => boolean) {
  // (the lyrics set the text alignment they draw with; the section's hud gets its own back, as it left it)
  const c = cin.hud;
  const g = cin.glow;
  const keep = [c.textAlign, c.textBaseline, g.textAlign, g.textBaseline] as const;
  try {
    // the read-along's words rise past the frame edge as they leave, on purpose: keep them out of the text audit (kit/fit.ts)
    return withoutTextAudit(() => drawLyricsNow(cin, clock, t, look, only));
  } finally {
    [c.textAlign, c.textBaseline, g.textAlign, g.textBaseline] = keep;
  }
}

function drawLyricsNow(cin: Cinema, clock: Clock, t: number, look: LyricLook = {}, only?: (l: TimedLine) => boolean) {
  const all = clock.lines.filter((l) => l.detected !== false && l.words.length);
  const leads = all.filter((l) => !isBacking(l));
  const backs = all.filter(isBacking);
  const startOf = (l: TimedLine) => l.words[0]?.t0 ?? l.t0;
  const lastStart = Math.max(...all.map(startOf));
  // repeatInPlace: does lead n repeat lead o (the one before it) word for word, both styled by this call, arriving while o is up?
  const wordsOf = (l: TimedLine) => l.words.map((w) => w.text).join(' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // (repeatSamePlace, opt-in, round 8's second stretch: and only where the look keeps the two copies in one place. A cut that moves the
  // read-along between them, as No. 09's chorus 2 in 9:16 and its final, isn't a repeat in place: the older copy's
  // PLACE_HOLD leave then fell before its cross-fade's start, and it wasn't drawn at all for its whole life, 75.0-77.0)
  const repeats = (o: TimedLine | undefined, n: TimedLine | undefined) =>
    !!o && !!n && (!only || (only(o) && only(n))) && windowOf(n, undefined).appear < windowOf(o, n).vanish && wordsOf(o) === wordsOf(n) &&
    (!(look.repeatSamePlace || REPEAT_SAME_PLACE_ALL) || !look.at || sameAnchor(anchorAt(o, startOf(o)), anchorAt(n, startOf(n))));
  // clearFirst, a hand-off from a panel to a different look (No. 19's linen tape to the choir's banderole, 160.77, 194.6):
  // lead i follows lead i - 1, both styled by this call, the older on a panel, the newer in another theme. The older line
  // doesn't rise or hand its ground on: its panel goes with its words, where it is, and the newer line arrives once it has
  // gone, on its own ground. (The older panel used to stay whole while its words faded off it, then vanish in a frame.)
  const palOf = (l: TimedLine) => layout(cin, clock, l, look, false).pal;
  // is a backing echo styled by this call up through [a, b], on the same panel as lead lines o and n? (ECHO_BRIDGE)
  const echoHolds = (o: TimedLine, n: TimedLine, a: number, b: number) => {
    const po = palOf(o);
    if (!panelInk(po) || palOf(n) !== po) return false;
    return backs.some((bk, k) => {
      if (only && !only(bk)) return false;
      const wb = windowOf(bk, backs[k + 1]);
      return wb.appear <= a && wb.vanish >= b && layout(cin, clock, bk, { ...look, font: look.backFont ?? 'serif' }, true).pal === po;
    });
  };
  const crossIn = (i: number) => {
    if (!look.clearFirst || i < 1 || i >= leads.length) return false;
    const [o, n] = [leads[i - 1], leads[i]];
    if ((only && !(only(o) && only(n))) || (look.repeatInPlace && repeats(o, n))) return false;
    const po = palOf(o);
    return panelInk(po) && palOf(n) !== po;
  };
  const win = (arr: TimedLine[], i: number) => {
    const w = windowOf(arr[i], arr[i + 1], startOf(arr[i]) >= lastStart, look.lastHold);
    // repeatInPlace: the older copy cross-fades out over REPEAT_XFADE as its repeat arrives, but not before its last
    // word has lit (REPEAT_HOLD); the repeat arrives in its place
    if (look.repeatInPlace && arr === leads) {
      if (repeats(arr[i], arr[i + 1])) {
        const lastWord = arr[i].words[arr[i].words.length - 1];
        w.outFrom = Math.max(windowOf(arr[i + 1], undefined).appear, (lastWord?.t0 ?? arr[i].t0) + REPEAT_HOLD);
        w.vanish = w.outFrom + REPEAT_XFADE;
      }
      if (repeats(arr[i - 1], arr[i])) w.replaces = arr[i - 1];
    }
    // echoWithLead: a lead holds, dimmed, until its own echoes' last words end, and leaves with them (ECHO_LEAD)
    if (look.echoWithLead && arr === leads) {
      let to = -Infinity;
      for (const k of echoesOf(arr[i])) {
        const ew = echoWin(k);
        to = Math.max(to, ew.vanish, ew.end + ECHO_LEAD.exit);
      }
      if (to > w.vanish) {
        const n = arr[i + 1];
        w.dimFrom = Math.max(w.end, Math.min(exitFrom(w), n ? windowOf(n, undefined).appear : Infinity));
        w.vanish = to;
      }
    }
    // clearFirst: a line whose successor (drawn by this call) will wait for it leaves soon after its last word, so
    // it's gone CLEAR.overlap after that successor starts to draw (CLEAR; the successor's wait is below). (Handing over
    // to a different look from a panel, crossIn: it's gone by the time the successor would start to draw, CLEAR_FIRST.)
    if (look.clearFirst && arr === leads) {
      const n = arr[i + 1];
      if (n && (!only || (only(arr[i]) && only(n))) && !(look.repeatInPlace && repeats(arr[i], n))) {
        const na = windowOf(n, undefined).appear;
        if (w.vanish > na) w.vanish = Math.max(w.end + CLEAR.exit, Math.min(w.vanish, na + CLEAR_FIRST + (crossIn(i + 1) ? 0 : CLEAR.overlap)));
      }
    }
    // clearFirst on a panel: an echo holding the panel through a short gap to the next lead keeps this line up into a swap
    if (look.clearFirst && arr === leads) {
      const n = arr[i + 1];
      if (n && (!only || (only(arr[i]) && only(n))) && !(look.repeatInPlace && repeats(arr[i], n))) {
        const na = windowOf(n, undefined).appear;
        if (na >= w.vanish && na - w.vanish < ECHO_BRIDGE && echoHolds(arr[i], n, w.vanish, na)) w.vanish = na + 1 / 60;
      }
    }
    // goneBy: gone by the cut (but never before its last word ends)
    if (look.goneBy !== undefined && w.appear < look.goneBy) w.vanish = Math.max(Math.min(w.vanish, look.goneBy), w.end);
    // (a cut before the repeat arrives: the older copy leaves by it, as any line does)
    if (w.outFrom !== undefined && w.outFrom >= w.vanish) w.outFrom = undefined;
    return w;
  };
  // the next line of any voice (a backing echo hands over to it across a section change)
  const nextAny = (l: TimedLine) => all.find((m) => startOf(m) > startOf(l));
  // across a section change the neighbours are drawn by different calls (and
  // may sit in the same place), so they hand over instead of stacking: the
  // outgoing line leaves right after its last word, the incoming one arrives
  // as it goes
  const handed = (arr: TimedLine[], i: number) => {
    const w = win(arr, i);
    // a backing echo hands over to whatever is sung next (any voice) when another section owns it
    const n = arr === backs ? nextAny(arr[i]) : arr[i + 1];
    if (only && n && only(arr[i]) !== only(n)) w.vanish = Math.max(w.end + 0.25, Math.min(w.vanish, (n.words[0]?.t0 ?? n.t0) - 0.2));
    return w;
  };
  // a backing echo ("(Said the scorpion-god)") that overlaps the start of the
  // NEXT lead line leaves right after its last word, so it doesn't sit under
  // the new line naming the wrong speaker (No. 02 pre-chorus; docs/progress/02-and-yet-r2.md item 11)
  const BACK_YIELD = 0.2;
  const yieldBack = (l: TimedLine, w: ReturnType<typeof windowOf>) => {
    const nextLead = leads.find((m) => startOf(m) > startOf(l));
    if (nextLead && startOf(nextLead) < w.vanish) w.vanish = Math.min(w.vanish, Math.max(w.end + BACK_YIELD, startOf(nextLead)));
    return w;
  };
  // echoWithLead: the lead each echo follows (the latest lead that starts before it, both styled by this call), and an
  // echo's window as it's drawn
  const ownerOf = (bk: TimedLine) => {
    let o: TimedLine | undefined;
    for (const m of leads) if (startOf(m) < startOf(bk)) o = m;
    return o && (!only || (only(o) && only(bk))) ? o : undefined;
  };
  const echoesOf = (l: TimedLine) => backs.flatMap((bk, k) => (ownerOf(bk) === l ? [k] : []));
  const echoWin = (k: number) => yieldBack(backs[k], only ? handed(backs, k) : win(backs, k));
  // clearFirst on a panel (mv7-kit5): a swap is decided from the two lines' windows: lead i swaps lead i - 1 when both
  // are styled by this call on the same panel and lead i's window opens before lead i - 1 has gone, a hand-off
  const swapIn = (i: number) => {
    if (!look.clearFirst || i < 1 || i >= leads.length) return false;
    const o = leads[i - 1];
    const n = leads[i];
    if ((only && !(only(o) && only(n))) || (look.repeatInPlace && repeats(o, n))) return false;
    const pal = layout(cin, clock, n, look, false).pal;
    return panelInk(pal) && layout(cin, clock, o, look, false).pal === pal && win(leads, i).appear < win(leads, i - 1).vanish;
  };
  // THE SWAP'S SCHEDULE (SWAP), from the two lines' windows: the panel eases out to hold both over [from, s], the older
  // words go over [s, gone], the newer words come in over [arrive, shown] (arrive = gone), and the panel eases to the
  // newer line's room over [gone, settled]
  type Plan = { from: number; s: number; gone: number; arrive: number; shown: number; settled: number };
  const plans = new Map<number, Plan | null>();
  const plan = (i: number): Plan | null => {
    if (plans.has(i)) return plans.get(i)!;
    let p: Plan | null = null;
    if (swapIn(i)) {
      const [o, n] = [leads[i - 1], leads[i]];
      const [wo, wn] = [win(leads, i - 1), win(leads, i)];
      const ease = look.swapEase ?? SWAP.ease;
      const nom = [SWAP.out, SWAP.in];
      const low = [SWAP.min, SWAP.min];
      const sum = (v: number[]) => v[0] + v[1];
      // the older line goes once its last word has ended and its own words are whole (a short line swapped in late)
      const prev = plan(i - 1);
      const whole = prev ? prev.shown : wo.appear + 0.3;
      const from = Math.max(wo.end, whole);
      const room = wn.first - from;
      const d = room >= sum(nom) ? nom : room > sum(low) ? nom.map((x, k) => low[k] + (x - low[k]) * ((room - sum(low)) / (sum(nom) - sum(low)))) : low;
      // with room to spare the newer words start at the usual read-ahead; too close even at `min`, the older line goes
      // before its last word ends (once it has lit), and then the newer one arrives late
      const lastT0 = o.words[o.words.length - 1]?.t0 ?? o.t0;
      let s = room >= sum(low) ? Math.max(from, wn.first - 0.4 - d[0]) : Math.max(lastT0 + REPEAT_HOLD, whole, wn.first - sum(low));
      let dd = d;
      // echoHoldsSwap (opt-in): the swap waits until the older line's own echo has lit its last word, but the newer words
      // are still whole by their first word (the fades shrink toward `min`, as in any close swap)
      if (look.echoHoldsSwap || ECHO_HOLDS_SWAP_ALL) {
        let lit = -Infinity;
        for (const bk of backs) {
          if (ownerOf(bk) !== o || startOf(bk) >= wn.first) continue;
          lit = Math.max(lit, (bk.words[bk.words.length - 1]?.t0 ?? bk.t0) + REPEAT_HOLD);
        }
        const cap = wn.first - sum(low);
        if (lit > s && cap > s) {
          s = Math.min(lit, cap);
          const left = wn.first - s;
          dd = left >= sum(nom) ? nom : left > sum(low) ? nom.map((x, k) => low[k] + (x - low[k]) * ((left - sum(low)) / (sum(nom) - sum(low)))) : low;
        }
      }
      p = { from: s - ease, s, gone: s + dd[0], arrive: s + dd[0], shown: s + sum(dd), settled: s + dd[0] + ease };
      // noGap (opt-in): the hand-off instant (gone = arrive) moves to the middle of the frame interval it falls in, so
      // no frame lands where the older words have just gone and the newer ones have not yet begun (a bare panel for a
      // frame). The first frame at or after `gone` becomes the newer line's first frame (half its fade in); every frame
      // before it still has the older line. At most half a frame either way; both fades keep their lengths (each is at
      // least SWAP.min, two frames, so the older fade still ends after it starts)
      if (look.noGap || NO_GAP_ALL) {
        const fps = cin.fps || 30;
        const h = (Math.ceil(p.gone * fps - 1e-6) - 0.5) / fps;
        p = { ...p, gone: h, arrive: h, shown: h + dd[1] };
      }
      // QA: a page that defines window.__lyricPlans gets each swap's schedule against the two lines' words
      (globalThis as { __lyricPlans?: unknown[] }).__lyricPlans?.push({ line: n.words.map((w) => w.text).join(' '), oEnd: wo.end, lastT0, first: wn.first, ...p });
    }
    plans.set(i, p);
    return p;
  };
  // PLACE_HOLD: where a line's look puts it (its anchor), and the times its look changes that, from the look at other times
  type Anchor = { y: number; x: number; align: string; theme: string; font: string; scale: number; mode: string; hi: boolean; off: boolean };
  const anchorOf = (lk: LyricLook, l: TimedLine): Anchor => {
    const v = lk.voices?.[l.voice ?? 'lead'];
    const k = v ? { ...lk, ...v } : lk;
    const y = typeof k.place === 'number' ? k.place : k.place === 'high' ? 0.17 : k.place === 'mid' ? 0.5 : cin.portrait ? 0.83 : 0.86;
    const font = isBacking(l) ? (k.backFont ?? 'serif') : (k.font ?? defaultFont(clock, l));
    return { y, x: k.x ?? 0.5, align: k.align ?? 'center', theme: k.theme ?? defaultTheme(l), font, scale: k.scale ?? 1, mode: k.mode ?? 'full', hi: k.place === 'high', off: !!lk.offScreen };
  };
  const sameAnchor = (a: Anchor, b: Anchor) =>
    Math.abs(a.y - b.y) < PLACE_HOLD.tol && Math.abs(a.x - b.x) < PLACE_HOLD.tol && a.align === b.align && a.theme === b.theme && a.font === b.font && Math.abs(a.scale - b.scale) < 0.08 && a.mode === b.mode && a.hi === b.hi && a.off === b.off;
  const anchorAt = (l: TimedLine, tt: number) => anchorOf(look.at!(tt), l);
  // the time the anchor changes from `a`'s to `b`'s between ta and tb (searched from the `from` end), or undefined
  const changeAt = (l: TimedLine, ta: number, tb: number, fromEnd: boolean) => {
    const ref = anchorAt(l, fromEnd ? tb : ta);
    if (sameAnchor(anchorAt(l, fromEnd ? ta : tb), ref)) return undefined;
    // step away from the reference end until the anchor differs, then halve the step's interval
    let near = fromEnd ? tb : ta;
    let far = near;
    for (;;) {
      const nx = fromEnd ? Math.max(ta, near - PLACE_HOLD.step) : Math.min(tb, near + PLACE_HOLD.step);
      if (!sameAnchor(anchorAt(l, nx), ref)) {
        far = nx;
        break;
      }
      near = nx;
      if (nx === (fromEnd ? ta : tb)) return undefined;
    }
    for (let k = 0; k < PLACE_HOLD.bisect; k++) {
      const mid = (near + far) / 2;
      if (sameAnchor(anchorAt(l, mid), ref)) near = mid;
      else far = mid;
    }
    // (the first time on the reference side: a held line arrives there; a leaving line has gone by there)
    return near;
  };
  // a line's held leave, from its window: by its look's first change after its last word (undefined: its look keeps it)
  const leaveOf = (l: TimedLine, w: Win) => {
    let v = w.vanish > w.end ? changeAt(l, w.end, w.vanish, false) : undefined;
    // (moved while it was sung: its section was cut away from, or its look moved it mid-line. It's no longer where it
    // was read, so it goes straight after its last word: No. 13's verse slip at 23.29, its chorus slip at 96.95)
    if (w.vanish > w.end + EXIT_MIN && !sameAnchor(anchorAt(l, w.first), anchorAt(l, w.end))) v = Math.min(v ?? Infinity, w.end + EXIT_MIN);
    return v;
  };
  const holds = new Map<TimedLine, { appear?: number; vanish?: number }>();
  // a line's held arrival and leave, from its window (cached for this frame)
  const holdOf = (l: TimedLine, w: Win) => {
    let h = holds.get(l);
    if (!h) {
      h = {};
      if (w.first > w.appear) h.appear = changeAt(l, w.appear, w.first, true);
      h.vanish = leaveOf(l, w);
      holds.set(l, h);
    }
    return h;
  };
  // (`arrive` / `leave`: whether the line's arrival and its leave are its own: a panel swap times them instead)
  const placeHold = (l: TimedLine, w: Win, arrive = true, leave = true) => {
    if (!look.at || t < w.appear - STACK_LEAD - 0.05 || t > w.vanish + SLIP_SETTLE + 0.05) return;
    const h = holdOf(l, w);
    if (arrive && h.appear !== undefined && h.appear > w.appear) Object.assign(w, { appear: h.appear, held: true });
    if (leave && h.vanish !== undefined && h.vanish < w.vanish) {
      w.vanish = Math.max(w.end, h.vanish);
      // repeatSamePlace (opt-in): a repeat's older copy whose cross-fade would start after this leave fades out as any
      // line does, by the leave (its outFrom past its vanish hid it for its whole life: No. 09's final, 151.7-154.1)
      if ((look.repeatSamePlace || REPEAT_SAME_PLACE_ALL) && w.outFrom !== undefined && w.outFrom >= w.vanish) w.outFrom = undefined;
    }
  };
  // when lead i has gone, as `active` times it (its window, a swap's schedule, PLACE_HOLD's leave), whatever t is
  const goneAt = (i: number) => {
    const out = plan(i + 1);
    if (out) return out.gone;
    const w = only ? handed(leads, i) : win(leads, i);
    const v = look.at ? leaveOf(leads[i], w) : undefined;
    return v !== undefined && v < w.vanish ? Math.max(w.end, v) : w.vanish;
  };
  // STACK_LEAD only for a true stacked hand-off: the lead before is still up as this one's window opens (a line after a
  // gap gets no lead-in: the older card was widened and lifted as it faded, No. 16 at 108.17)
  const stacksOn = (i: number, w: Win) => i > 0 && t < w.appear && (only ? handed(leads, i - 1) : win(leads, i - 1)).vanish > w.appear;
  // holdToCut (opt-in): no lead-in while this call's look isn't yet the one the newer line arrives in (its section's cut,
  // or a change of place, inside the lead-in): the older line holds still to the last frame of its shot. From the newer
  // line's arrival on, nothing differs: the rise is timed from its window as before
  // (round 7: but not across a section's cut that leaves the read-along where it is, when nothing arrives on that cut.
  // That is: the older line is still up after the cut; the look it is sung in now and the look the newer line arrives in
  // (each its own section's, each on screen at its time) give the two lines one ground in one place (place, x, theme,
  // font, scale); and the newer line's look is `clearFirst`, so it comes in only once the older line has cleared. The
  // rise is then one move that runs through the cut. Held, the line stood still to the cut and made 70 % of the rise in
  // the cut's one frame, for a line that was not there yet: No. 13's verse slip at the foot, 23.10-23.20, the words
  // 120 px up and the slip a row taller in one frame. Still held: a line that goes on the cut; a hand-over to another
  // ground (No. 17's gold chant to its white rap, 56.43); and a stacked hand-over, where the newer line arrives on the
  // cut itself and the jump is part of the cut (No. 17 in 9:16, 68.57-68.63: looked at both ways in round 7))
  const sameAcrossCut = (i: number, w: Win) => {
    const [o, n] = [leads[i - 1], leads[i]];
    if (!o || o.section === n.section || goneAt(i - 1) <= w.appear + EXIT_MIN) return false;
    const [lo, ln] = [look.at!(t, o.section), look.at!(w.appear, n.section)];
    if (!ln.clearFirst) return false;
    const [a, b] = [anchorOf(lo, o), anchorOf(ln, n)];
    return !a.off && !b.off && sameAnchor(a, b);
  };
  const heldToCut = (i: number, l: TimedLine, w: Win) =>
    (look.holdToCut || HOLD_TO_CUT_ALL) && !!look.at && t < w.appear && !sameAnchor(anchorAt(l, t), anchorAt(l, w.appear)) && !sameAcrossCut(i, w);
  const active = (arr: TimedLine[], mine: boolean) =>
    arr
      .map((l, i) => {
        const w0 = only ? handed(arr, i) : win(arr, i);
        const w = arr === backs ? yieldBack(l, w0) : w0;
        const p = arr[i - 1];
        if (only && p && only(p) !== only(l)) w.appear = Math.max(w.appear, Math.min(w.first - 0.12, handed(arr, i - 1).vanish - 0.15));
        // a panel swap (SWAP): the older line's words go over [s, gone]; the newer line is on the panel from `from` (its
        // words wait until `arrive`: the wait below), so the panel always has a line holding it up
        if (arr === leads) {
          const out = plan(i + 1);
          if (out) Object.assign(w, { outFrom: out.s, vanish: out.gone });
          const sw = plan(i);
          if (sw) w.appear = Math.min(w.appear, sw.from);
        }
        // PLACE_HOLD: only where the look puts the line as it's sung (not in a panel swap: the swap has its own schedule)
        placeHold(l, w, !(arr === leads && plan(i)), !(arr === leads && plan(i + 1)));
        // arriveOnCut (opt-in): a lead whose arrival falls before a listed cut and whose first word starts on or after it
        // arrives on the cut, with no lead-in for the line before it (the filter below)
        if (arr === leads && look.arriveOnCut && !(plan(i))) {
          const c = look.arriveOnCut.find((x) => w.appear < x && x <= w.first);
          if (c !== undefined) Object.assign(w, { appear: c, onCut: true });
        }
        return { l, w };
      })
      .filter(({ l, w }, i) => t >= w.appear - (arr === leads && stacksOn(i, w) && !heldToCut(i, l, w) && !w.onCut ? STACK_LEAD : 0) && t <= w.vanish && (!mine || !only || only(l)));
  // every lead on screen (whoever draws it), so a line can make room for its successor
  const leadAll = active(leads, false);
  // this call's lead lines that faded within SLIP_SETTLE: they size the scrim's width (only) as it eases back
  const leaving = leads
    .map((l, i) => {
      const w = only ? handed(leads, i) : win(leads, i);
      placeHold(l, w, !plan(i), !plan(i + 1));
      return { l, w };
    })
    .filter(({ l, w }) => t > w.vanish && t <= w.vanish + SLIP_SETTLE && (!only || only(l)));
  const back = active(backs, true);
  if (!leadAll.some(({ l, w }) => (!only || only(l)) && t >= w.appear) && !back.length) return;
  const H = cin.H;
  const anchorY =
    typeof look.place === 'number' ? look.place * H : look.place === 'high' ? H * 0.17 : look.place === 'mid' ? H * 0.5 : H * (cin.portrait ? 0.83 : 0.86);
  const anchorX = (look.x ?? 0.5) * cin.W;
  const align = look.align ?? 'center';
  const blockH = (lay: Laid) => lay.rows[lay.rows.length - 1].y + lay.size;
  // when the singer runs one line into the next, the newest line takes the
  // anchor and the older one rises out of its way as it arrives (it's leaving
  // anyway), so read-order stays top-to-bottom and nothing jumps. This holds
  // across a section change too: the outgoing section's line rises for the
  // incoming section's line even though another call draws it.
  const all2 = leadAll.map(({ l, w }) => ({ l, w, lay: layout(cin, clock, l, look, false), off: 0 }));
  // repeatInPlace: line j is an identical repeat taking line j - 1's place, so it pushes nothing up
  const inPlace = (j: number) => j > 0 && all2[j].w.replaces !== undefined && all2[j].w.replaces === all2[j - 1].l;
  // clearFirst on a panel (mv7-kit4, No. 14's label, 2026-11-03): line j takes its predecessor's place on the panel
  // instead of stacking under it. The older line fades where it is, the newer one draws once it has gone (the wait
  // below), and the panel goes once from the older line's size to the newer one's as that one draws (the sizing
  // below skips a line still waiting). It used to stack: the waiting line sized the panel from its window, so a
  // short line between two longer ones (No. 14's "Speed?" at 201.06) had the strip shrink onto it and grow straight
  // back, empty, before the next words drew.
  // (the oldest line on screen swaps too when its predecessor has just gone: that one settles where it was, in place)
  // (mv7-kit5: a swap is decided from the two lines' windows: `swapIn`, above)
  const swaps = (j: number) => swapIn(leads.indexOf(all2[j].l));
  const crosses = (j: number) => crossIn(leads.indexOf(all2[j].l));
  const backLays = back.map(({ l, w }) => ({ lay: layout(cin, clock, l, { ...look, font: look.backFont ?? 'serif' }, true), w }));
  // echoWithLead: an echo whose lead is stacked under a newer line sits under its lead, between the two (its lead rises
  // by the echoes' room too, as the newer line arrives: `lift`). An echo whose lead is the newest sits as usual.
  const pairs = new Map<number, { j: number; lift: number; dy: number }>();
  const echoRoom = new Map<number, number>();
  if (look.echoWithLead)
    for (let j = 0; j < all2.length - 1; j++) {
      const nx = all2[j + 1];
      if (inPlace(j + 1) || swaps(j + 1) || crosses(j + 1)) continue;
      const own = backLays.map((b, i) => i).filter((i) => ownerOf(back[i].l) === all2[j].l);
      if (!own.length) continue;
      const lift = easeOut(seg(t, nx.w.appear - STACK_LEAD, nx.w.appear - STACK_LEAD + 0.3));
      let dy = 0;
      for (const i of own) {
        pairs.set(i, { j, lift, dy });
        dy += blockH(backLays[i].lay) + 6;
      }
      const s0 = backLays[own[0]].lay.size;
      // (the echoes' block, and the gap under it to the newer line: a lead's own line gap, 12, plus its row)
      echoRoom.set(j, look.place === 'high' ? 18 + nx.lay.size + dy - 6 - s0 : dy - 6 + 12);
    }
  let push = 0;
  for (let j = all2.length - 1; j >= 0; j--) {
    if (look.place === 'high') {
      // hanging from the anchor: the newest takes it and each older line rises by its OWN height as
      // its successor arrives (by the successor's, a two-row line hung over a one-row successor: No. 17 at 143)
      const nxt = all2[j + 1];
      if (nxt && !inPlace(j + 1) && !swaps(j + 1) && !crosses(j + 1)) push += (blockH(all2[j].lay) + 12 + (echoRoom.get(j) ?? 0)) * easeOut(seg(t, nxt.w.appear - STACK_LEAD, nxt.w.appear - STACK_LEAD + 0.3));
      all2[j].off = push;
    } else {
      const er = echoRoom.get(j);
      if (er !== undefined) push += er * easeOut(seg(t, all2[j + 1].w.appear - STACK_LEAD, all2[j + 1].w.appear - STACK_LEAD + 0.3));
      all2[j].off = push;
      if (!inPlace(j) && !swaps(j) && !crosses(j)) push += (blockH(all2[j].lay) + 12) * easeOut(seg(t, all2[j].w.appear - STACK_LEAD, all2[j].w.appear - STACK_LEAD + 0.3));
    }
  }
  // clearFirst: the older line started rising at the newer one's window (above); the newer one draws only once that
  // rise is nearly done (CLEAR_FIRST), so they never cross, and later still while the older one fades, but at least
  // CLEAR.lead before its own first word (CLEAR). Decided from the two lines' windows, not from what's on screen at
  // t, so the wait holds after the older line has gone (it used to end there, and the newer line jumped ahead by
  // CLEAR_FIRST). An in-place repeat doesn't wait.
  // (a panel swap: the newer line's words come in over [arrive, shown], once the older words have gone and the panel
  // holds the newer line whole: SWAP)
  if (look.clearFirst)
    all2.forEach((d) => {
      const i = leads.indexOf(d.l);
      if (i < 1 || (d.w.replaces !== undefined && d.w.replaces === leads[i - 1]) || d.w.held) return;
      const sw = plan(i);
      if (sw) {
        d.w = { ...d.w, appear: sw.arrive, inFor: sw.shown - sw.arrive };
        return;
      }
      // (mv7-kit7: a run's first line on a panel after a FREE line drawn by another call (a section's first line, the
      // last section's line on no panel): nothing on a panel to clear, and the section hand-off already times the two
      // (the free line rises and fades as with clearFirst off), so it arrives on time and only the hand-offs after it
      // swap. It used to wait CLEAR_FIRST too, arriving after its first word was sung: No. 14's label on "Curse
      // three." (117.08) after the hook's fire line. After another section's line on a panel it still waits: that slip
      // is still rising out of the way, and without the wait No. 13's "Before, the AI's small" (23.30, 9:16) came in
      // over "...left to wonder why?" for ~0.15 s. (The line before is judged as THIS look styles it: the other
      // section's look isn't known here, so No. 13's "Hacker types..." (96.96) still waits after ch2's paper line.)
      if (only && only(d.l) && !only(leads[i - 1]) && panelInk(d.lay.pal) && !panelInk(layout(cin, clock, leads[i - 1], look, false).pal)) return;
      const pv = (only ? handed(leads, i - 1) : win(leads, i - 1)).vanish;
      // (crossIn: once the older line and its panel have gone, never on them)
      if (crossIn(i)) {
        if (pv > d.w.appear) d.w = { ...d.w, appear: pv };
        return;
      }
      if (pv > d.w.appear) d.w = { ...d.w, appear: Math.max(d.w.appear + CLEAR_FIRST, Math.min(d.w.first - CLEAR.lead, pv - CLEAR.overlap)) };
    });
  // wholeByFirst (opt-in): a line arriving with less than the ground's fade left before its first word (held to a cut, or
  // kept waiting above) fades in over the time left, or is whole at once (LATE). Not a swap or an in-place repeat
  // (round 7: never over the line before it. When that line is drawn by this call and doesn't rise out of the way (a
  // hand-off in place to the other voice's ground, `crossIn`), the newer line waits until it has gone, as a line that
  // isn't held does above. A line held to a change of place skips that wait: its look has moved, so the older line was
  // taken to have stayed behind. But an older line still being sung across the move is carried into the new place for
  // its last frames, and the newer one was printed whole over it: No. 15, "Stop every alchemist..." under "The elders
  // never agree...", 9:16 77.63-77.77; 165.20-165.30; both aspects 31.67-31.77. From the two lines' windows, not
  // from what is on screen at t, so the wait holds after the older line has gone)
  if (look.wholeByFirst || WHOLE_BY_FIRST_ALL)
    for (const d of all2) {
      if (d.w.inFor !== undefined || d.w.replaces !== undefined) continue;
      const i = leads.indexOf(d.l);
      if (d.w.held && crossIn(i)) {
        const gone = goneAt(i - 1);
        if (gone > d.w.appear) d.w = { ...d.w, appear: gone };
      }
      const left = d.w.first - d.w.appear;
      if (left < LATE.under) d.w = { ...d.w, inLate: left < LATE.min ? 0 : left };
    }
  // echoWholeByFirst (opt-in): the same for a backing echo that arrives late (held to its shot's cut): it fades in over
  // the time left before its first word, with no rise and no entrance sweep, or is whole at once (LATE)
  if (look.echoWholeByFirst || ECHO_WHOLE_BY_FIRST_ALL)
    for (const b of backLays) {
      if (b.w.inFor !== undefined || b.w.replaces !== undefined) continue;
      const left = b.w.first - b.w.appear;
      if (left < LATE.under) b.w = { ...b.w, inLate: left < LATE.min ? 0 : left };
    }
  const drawn = all2.filter(({ l }) => !only || only(l));
  // QA (tools/mvqa/kit3/wraps.mts): a page that defines window.__lyricRows gets each drawn line's rows
  const qaRows = (globalThis as { __lyricRows?: unknown[] }).__lyricRows;
  if (qaRows)
    for (const d of drawn)
      qaRows.push({
        line: d.l.words.map((w) => w.text).join(' '),
        voice: d.l.voice ?? 'lead',
        rows: d.lay.rows.map((r) => r.words.map((w) => w.text).join(' ')),
        w: d.lay.rows.map((r) => Math.round(r.width)),
        max: Math.round(d.lay.maxW),
        // each word's width and the word space (design px), so tools can try other wraps offline
        ws: d.lay.rows.flatMap((r) => r.words.map((w) => +w.w.toFixed(2))),
        sp: +d.lay.space.toFixed(2),
      });
  // QA: a page that defines window.__lyricWins gets each drawn lead line's window as drawn (when it arrives and
  // leaves, its words' span, whether the call's look sets clearFirst), for hand-off tables (docs/09-lyrics.md)
  const qaWins = (globalThis as { __lyricWins?: unknown[] }).__lyricWins;
  if (qaWins)
    for (const d of drawn)
      qaWins.push({ line: d.l.words.map((w) => w.text).join(' '), section: d.l.section, appear: d.w.appear, vanish: d.w.vanish, first: d.w.first, end: d.w.end, clearFirst: !!look.clearFirst });
  // bottom-anchored: the block's last row sits on the anchor; 'high' hangs from it
  const place = (d: (typeof all2)[number]) => (look.place === 'high' ? anchorY - d.off : anchorY - d.off - blockH(d.lay) + d.lay.size);
  // echoWithLead: where a paired echo sits, under its own lead (as echoY puts one under the lead it's under)
  const pairedY = (i: number) => {
    const p = pairs.get(i)!;
    const d = all2[p.j];
    return (look.place === 'high' ? place(d) + blockH(d.lay) + 18 : place(d) + blockH(d.lay) - d.lay.size + 12 + backLays[i].lay.size) + p.dy;
  };
  // scrim behind everything, sized to the text
  const newest = drawn[drawn.length - 1];
  // (the newest line that has arrived holds the ground: a line still waiting to draw on a panel, or in its STACK_LEAD
  // lead-in, holds nothing yet. It held it for one frame at the end of the older line's fade: No. 16's card at 63.0)
  const lead = [...drawn].reverse().find((d) => t >= d.w.appear) ?? newest;
  // (clearFirst on a panel: a line still waiting to draw doesn't size the panel yet, so the panel keeps the older
  // line's size until the newer one draws: `swaps` above)
  const sized = look.clearFirst && drawn.length && panelInk(drawn[0].lay.pal) ? drawn.filter((d) => t >= d.w.appear) : drawn;
  // backing vocals: an echo under (or over) the lead ('high': under the line it hangs below; through a swap on a panel
  // it moves with the panel: `by` in roomOf and roomAt)
  // (the lead an echo sits under: a drawn one, else one of this call's leads up at any time in the echo's window, so the
  // echo doesn't hop between the anchor and its place under the lead as leads come and go: No. 01's "(Easy, easy call)"
  // moved 77 px in a frame at 44.43, 52.47, 53.70)
  const echoLead = (() => {
    if (drawn.length) return lead;
    for (const { l, w } of back)
      for (let i = 0; i < leads.length; i++) {
        const m = leads[i];
        if ((only && !only(m)) || Math.abs(startOf(m) - startOf(l)) > 8) continue;
        const wm = only ? handed(leads, i) : win(leads, i);
        if (wm.appear < w.vanish && wm.vanish > w.appear) return { lay: layout(cin, clock, m, look, false) };
      }
    return undefined;
  })();
  const echoY = (top: { lay: Laid } | undefined) => {
    const under = top ?? echoLead;
    return !under ? anchorY : look.place === 'high' ? anchorY + blockH(under.lay) + 12 + 6 : anchorY + 12 + (backLays[0]?.lay.size ?? 0);
  };
  // THE GROUND'S CENTRE (kit/lyricfit.ts): every ground (slip, scroll, card, slide, backer, plate, tape, scrim) is
  // centred on the rows it carries as they're drawn: up and down on their optical band (the cap height to the
  // baseline; a CJK face's own height), across on their ink (an italic leans past its advance). The lead lines at
  // their place in the stack, the backing echoes under them, and a line that has just left while the ground eases
  // back from it. Its size is unchanged (em-based, as designed); only where it sits. (It used to be placed from the
  // em box with fixed nudges: the 'high' grounds hung ~28 px low under their words, the cards' own fix aside, and a
  // backing echo moved every ground up by the echo's height.)
  // (`latin`: the same rows' extent as if each were Latin type, cap height to baseline: what the grounds' sizes were
  // designed round. A taller face, a CJK row, grows its ground by the difference, so it keeps the designed margins)
  const optOf = (lay: Laid, y0: number, acc: FitBox | null, latin = false) => {
    for (const r of lay.rows) {
      const ry = y0 + r.y;
      const rx = align === 'center' ? anchorX - r.width / 2 : align === 'left' ? anchorX : anchorX - r.width;
      acc = unionBox(acc, latin ? [rx, ry - r.cap, rx, ry] : [rx + r.inkL, ry - r.band[0], rx + r.inkR, ry + r.band[1]]);
    }
    return acc;
  };
  // the room a set of lead lines takes on the ground, with the backing echoes under them: the widest lead row, the
  // stack's span and rise, the newest line's height (what a 'high' ground hangs), the rows' optical box (and as Latin
  // type), and the ink's own reach above and below (ascenders, descenders, and the karaoke underline wherever a row
  // can carry it: a panel grows evenly until it keeps INK_ROOM inside its inner edge, GROUND_ROOM)
  type Lead = (typeof all2)[number];
  const roomOf = (set: Lead[]) => {
    let w = 0;
    let span = 0;
    let rise = 0;
    for (const d of set) {
      w = Math.max(w, ...d.lay.rows.map((r) => r.width));
      span = Math.max(span, d.off + blockH(d.lay));
      rise = Math.max(rise, d.off);
    }
    const top = set[set.length - 1];
    let opt: FitBox | null = null;
    let optL: FitBox | null = null;
    let inkTop = Infinity;
    let inkBot = -Infinity;
    const lay1 = (lay: Laid, y0: number) => {
      opt = optOf(lay, y0, opt, false);
      optL = optOf(lay, y0, optL, true);
      const under = !lay.quiet && lay.pal !== PAL.singalong && !tubeInk(lay.pal) && !boardInk(lay.pal) && lay.pal !== PAL.enamel && lay.pal !== PAL.traffolyte ? lay.size * 0.25 : 0;
      for (const r of lay.rows) {
        inkTop = Math.min(inkTop, y0 + r.y - r.inkA);
        inkBot = Math.max(inkBot, y0 + r.y + Math.max(r.inkD, under));
      }
    };
    for (const d of set) lay1(d.lay, place(d));
    const by = echoY(top ?? newest);
    let byk = by;
    backLays.forEach((b, i) => {
      // (echoWithLead: a paired echo with its own lead, where that lead is in this set)
      const p = pairs.get(i);
      if (p && set.includes(all2[p.j])) {
        lay1(b.lay, pairedY(i));
        return;
      }
      lay1(b.lay, byk);
      byk += blockH(b.lay) + 6;
    });
    return { w, span, rise, topH: top ? blockH(top.lay) : 0, opt: opt as FitBox | null, optL: optL as FitBox | null, inkTop, inkBot, by };
  };
  // clearFirst on a panel: through a swap the panel eases out to hold both lines while the older words are on it, and to
  // the newer line's room once the newer words are (SWAP), so it stays drawn, never jumps, and holds whatever is on it.
  // Worked out from the swaps' schedules, not from what's on screen at t: back from the newest line to the last line
  // whose swap has settled, then each swap in turn, so a run of close swaps is one smooth path. (kit4 sized the panel from
  // every line drawn: it grew in the frame the newer line drew, No. 14's lamp questions; and the gone line, eased from
  // below, sat a row above in a 'high' look: No. 18's print slip jumped 102 -> 164 px as the older line went, 185.73.)
  const roomAt = (() => {
    const all = roomOf(sized);
    if (!look.clearFirst || !newest || !panelInk(newest.lay.pal)) return all;
    // (a line that waits for this panel to go comes on its own ground: it never sizes this one. The older panel used to
    // jump to the newer line's width as it left)
    let iN = leads.indexOf(newest.l);
    while (crossIn(iN) && drawn.some((d) => d.l === leads[iN - 1])) iN--;
    let i0 = iN;
    while (i0 >= 1 && plan(i0) && t < plan(i0)!.settled) i0--;
    if (i0 === iN && !plan(iN + 1)) return all;
    type Room = ReturnType<typeof roomOf>;
    const mix = (a: number, b: number, k: number) => a + (b - a) * k;
    const mixBox = (a: FitBox | null, b: FitBox | null, k: number): FitBox | null => (a && b ? [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k), mix(a[3], b[3], k)] : b ?? a);
    const mixRoom = (a: Room, b: Room, k: number): Room => ({
      w: mix(a.w, b.w, k),
      span: mix(a.span, b.span, k),
      rise: mix(a.rise, b.rise, k),
      topH: mix(a.topH, b.topH, k),
      opt: mixBox(a.opt, b.opt, k),
      optL: mixBox(a.optL, b.optL, k),
      inkTop: mix(a.inkTop, b.inkTop, k),
      inkBot: mix(a.inkBot, b.inkBot, k),
      by: mix(a.by, b.by, k),
    });
    const both = (a: Room, b: Room): Room => ({
      w: Math.max(a.w, b.w),
      span: Math.max(a.span, b.span),
      rise: Math.max(a.rise, b.rise),
      topH: Math.max(a.topH, b.topH),
      opt: a.opt && b.opt ? unionBox(a.opt, b.opt) : b.opt ?? a.opt,
      optL: a.optL && b.optL ? unionBox(a.optL, b.optL) : b.optL ?? a.optL,
      inkTop: Math.min(a.inkTop, b.inkTop),
      inkBot: Math.max(a.inkBot, b.inkBot),
      by: Math.max(a.by, b.by),
    });
    const smooth = (x: number) => x * x * (3 - 2 * x);
    // a line's room on the panel: with whatever else is on it (never a line of this run of swaps, still drawn or gone)
    const swapping = (d: Lead) => {
      const i = leads.indexOf(d.l);
      return (i >= i0 && i <= iN) || !!plan(i + 1);
    };
    const others = sized.filter((d) => !swapping(d));
    const roomOfLine = (i: number) => {
      const d = drawn.find((x) => x.l === leads[i]) ?? { l: leads[i], w: win(leads, i), lay: layout(cin, clock, leads[i], look, false), off: newest.off };
      return roomOf([...others, d].sort((a, b) => leads.indexOf(a.l) - leads.indexOf(b.l)));
    };
    // where the panel settles for line i: its room, and the next line's too when that swap is due too soon to settle (SWAP.hold)
    const settle = (i: number) => {
      const r = roomOfLine(i);
      const [p, q] = [plan(i), plan(i + 1)];
      return q && q.from - (p ? p.settled : -Infinity) < SWAP.hold ? both(r, roomOfLine(i + 1)) : r;
    };
    let r = settle(i0);
    for (let i = i0 + 1; i <= iN + 1; i++) {
      const p = plan(i);
      if (!p || t < p.from) break;
      r = mixRoom(r, both(settle(i - 1), roomOfLine(i)), smooth(seg(t, p.from, p.s)));
      r = mixRoom(r, settle(i), smooth(seg(t, p.gone, p.settled)));
    }
    return r;
  })();
  // the scrim keeps an outgoing line's full room (width and height) while that line is still visible,
  // so its ends never hang past the paper, then eases back to the newer line over SLIP_SETTLE once it
  // has gone (below); keep() is no longer applied here
  let maxWidth = roomAt.w;
  let span = roomAt.span;
  let rise = roomAt.rise;
  // (the lines that faded within SLIP_SETTLE, where they sat: the ground's centre eases back from them too)
  const gone: { lay: Laid; y: number; f: number }[] = [];
  if (drawn.length) {
    for (const g of leaving) {
      // (an older copy that cross-faded into its repeat: the repeat holds the same room, so nothing to ease back from)
      if (g.w.outFrom !== undefined) continue;
      // (a line its successor swapped out on a panel: the swap's own ease above goes from its room; one that handed over to
      // a different look went with its own panel)
      if (swapIn(leads.indexOf(g.l) + 1) || crossIn(leads.indexOf(g.l) + 1)) continue;
      // (nor one whose successor was held to a place change: that one arrives somewhere else, on its own ground)
      if (lead?.w.held && lead.w.appear > g.w.vanish) continue;
      const x = seg(t, g.w.vanish, g.w.vanish + SLIP_SETTLE);
      const f = 1 - x * x * (3 - 2 * x);
      const lay = layout(cin, clock, g.l, look, false);
      // where it sat when it left: just older than every line still on screen (the stacking loop above)
      const first = all2[0];
      const offG = look.place === 'high' && first ? push + (blockH(lay) + 12) * easeOut(seg(t, first.w.appear, first.w.appear + 0.3)) : push;
      maxWidth += Math.max(0, Math.max(...lay.rows.map((r) => r.width)) - maxWidth) * f;
      span += Math.max(0, offG + blockH(lay) - span) * f;
      rise += Math.max(0, offG - rise) * f;
      gone.push({ lay, y: look.place === 'high' ? anchorY - offG : anchorY - offG - blockH(lay) + lay.size, f });
    }
  }
  let backH = 0;
  backLays.forEach((b, i) => {
    maxWidth = Math.max(maxWidth, ...b.lay.rows.map((r) => r.width));
    // (echoWithLead: a paired echo lifted into the stack is in its lead's rise already, not below the anchor)
    backH += (blockH(b.lay) + 10) * (1 - (pairs.get(i)?.lift ?? 0));
  });
  // does this call's next lead line arrive before d leaves? then d's fade-out doesn't dim the ground
  const holdsFor = (d: (typeof all2)[number]) => {
    const i = leads.indexOf(d.l);
    const n = i >= 0 ? leads[i + 1] : undefined;
    if (!n || (only && !only(n))) return false;
    // (a line due to be swapped never starts its own leave: the panel stays. It used to dim for 3-5 frames, its swap's
    // `gone` being earlier than the newer line's window, and snap back as the swap began: No. 19 at 57.90, No. 14 at 20.93)
    if (plan(i + 1)) return true;
    if (crossIn(i + 1)) return false;
    const nw = only ? handed(leads, i + 1) : win(leads, i + 1);
    // (a successor held to a place change arrives where its look then puts it: it doesn't hold this ground. No. 16's slide
    // at 127.8 stayed whole while its words faded, then went in a frame)
    const ha = look.at ? holdOf(n, nw).appear : undefined;
    return (ha !== undefined && ha > nw.appear ? ha : nw.appear) <= d.w.vanish;
  };
  // through a hand-off the ground stays fully on: an older line still drawn holds it, and one that has just
  // faded holds it as it eases out, so close lines don't make the slip blink between them (No. 12 br 209.9)
  // (each holder's term: the drawn lines in order, then the faded lines, then the backing echoes)
  const grounds = [
    // (a line swapping in on a panel arrives on the panel the swap holds up: SWAP)
    // (an older line handing over to a different look, crossIn, goes with its panel: its own exit fade, not held)
    ...drawn.map((d) =>
      d === lead
        ? (plan(leads.indexOf(d.l)) ? 1 : d.w.inLate !== undefined ? lateIn(t, d.w) : seg(t, d.w.appear, d.w.appear + 0.25)) * (holdsFor(d) ? 1 : 1 - seg(t, exitFrom(d.w, 0.25), d.w.vanish))
        : t < d.w.appear
          ? 0
          : crossIn(leads.indexOf(d.l) + 1)
            ? 1 - seg(t, exitFrom(d.w, 0.25), d.w.vanish)
            : 1,
    ),
    // (only a true hand-off: the newer line arrived before this one left, on the same look; after a gap the newer line fades in on its own)
    ...(lead ? leaving.map((g) => (lead.w.appear <= g.w.vanish && !crossIn(leads.indexOf(g.l) + 1) ? 1 : 0)) : []),
    ...backLays.map((d) => seg(t, d.w.appear, d.w.appear + 0.25) * (1 - seg(t, d.w.vanish - 0.25, d.w.vanish))),
  ];
  const vis = Math.max(...grounds);
  const pal0 = (drawn[0] ?? backLays[0]).lay.pal;
  // a panel carries its letters (Fired: No. 17's enamel plate, and every slip, scroll, card, slide, backer and
  // tape): while the panel itself fades in or out, it and its words are drawn together on a layer laid in at
  // the panel's strength, so the words never fade apart from it and the panel never shows empty
  const fired = panelInk(pal0) && vis > 0;
  const layer = fired && vis < 1 ? firedLayer(cin) : undefined;
  // how much the ground is held up by everything but term k
  const heldBy = (k: number) => Math.max(0, ...grounds.filter((_, j) => j !== k));
  // did the newest line arrive on a ground its predecessor in this call was still holding up?
  const arrivedHeld = (d: (typeof all2)[number]) => {
    const i = leads.indexOf(d.l);
    const p = i > 0 ? leads[i - 1] : undefined;
    if (!p || (only && !only(p)) || crossIn(i)) return false;
    return (only ? handed(leads, i) : win(leads, i)).appear <= (only ? handed(leads, i - 1) : win(leads, i - 1)).vanish;
  };
  // a line its successor arrives on: its words hold until that successor starts to arrive (FIRED_HANDOFF)
  const handsAt = (d: (typeof all2)[number]) => {
    const i = leads.indexOf(d.l);
    // (a line swapped out on a panel goes on the swap's own schedule: its outFrom and vanish, SWAP)
    if (plan(i + 1)) return undefined;
    return holdsFor(d) ? (only ? handed(leads, i + 1) : win(leads, i + 1)).appear : undefined;
  };
  const fireOf = (d: (typeof all2)[number]): Fired | undefined => {
    if (!fired || !panelInk(d.lay.pal)) return undefined;
    // an older line leaves on the ground the newest holds up: it fades on its own, where the stack holds it
    if (d !== lead) return { in: 1, out: 1, ground: vis, c: layer, handsAt: handsAt(d) };
    const others = heldBy(drawn.indexOf(d));
    return { in: Math.max(arrivedHeld(d) ? 1 : 0, others), out: Math.max(holdsFor(d) ? 1 : 0, others), ground: vis, c: layer, handsAt: handsAt(d) };
  };
  const fireOfBack = (i: number): Fired | undefined => {
    if (!fired || !panelInk(backLays[i].lay.pal)) return undefined;
    const others = heldBy(grounds.length - backLays.length + i);
    return { in: others, out: others, ground: vis, c: layer };
  };
  // (the rows' optical box: the lead lines and the echoes as `roomAt` has them, then the lines that just left, eased out)
  const optAll = (latin: boolean) => {
    let o = latin ? roomAt.optL : roomAt.opt;
    if (o)
      for (const g of gone) {
        const q = optOf(g.lay, g.y, null, latin)!;
        o = [o[0] + Math.min(0, q[0] - o[0]) * g.f, o[1] + Math.min(0, q[1] - o[1]) * g.f, o[2] + Math.max(0, q[2] - o[2]) * g.f, o[3] + Math.max(0, q[3] - o[3]) * g.f];
      }
    return o;
  };
  const opt = optAll(false);
  const optL = optAll(true);
  const taller = opt && optL ? Math.max(0, opt[3] - opt[1] - (optL[3] - optL[1])) : 0;
  const { inkTop, inkBot } = roomAt;
  // QA (lyricfit.ts): the ground and the rows as drawn, for a page that asks (tools/mvqa/textfit.mts)
  fitBegin(
    THEME_OF.get(pal0) ?? '?',
    look.place ?? 'low',
    align,
    (newest ?? drawn[0] ?? backLays[0])?.lay.size ?? 0,
    vis,
    all2.every(({ w }) => t >= w.appear + 0.3) && !leaving.length,
  );
  // (QA, mv7-kit6: this call's panel and the words on it, for a page that defines window.__lyricPanel)
  qaPanel = (globalThis as { __lyricPanel?: unknown[] }).__lyricPanel ? { theme: THEME_OF.get(pal0) ?? '?', vis, panel: null, lines: [] } : null;
  // frameRoom: how far the panel and its lines move down to keep their room from the frame's top
  let drop = 0;
  if (vis > 0 && opt) {
    let totalH = (look.place === 'high' ? roomAt.topH + rise : span) + backH + taller;
    const gx = (opt[0] + opt[2]) / 2;
    const gy0 = (opt[1] + opt[3]) / 2;
    const size0 = (newest ?? drawn[0])?.lay.size ?? 56;
    const room = groundRoom(pal0, cin);
    if (room && Number.isFinite(inkTop)) {
      const need = Math.max(room.top ? gy0 - inkTop : 0, inkBot - gy0) + room.inset + INK_ROOM * size0;
      const half = (totalH + room.padV) / 2;
      if (need > half) totalH += 2 * (need - half);
    }
    if (look.frameRoom !== undefined && room) drop = Math.max(0, look.frameRoom * (Math.min(cin.W, cin.H) / 1080) - (gy0 - (totalH + room.padV) / 2));
    const gy = gy0 + drop;
    // QA (mv7-kit6, tools: out/mv7-kit6/probe.mts): a page that defines window.__lyricPanel gets the panel's outline (its own
    // width rule, groundSide, and its vertical room) and each line's words as drawn on it (drawLine: qaPanel)
    const side = groundSide(pal0);
    if (qaPanel && side !== null && room) {
      const hw = maxWidth / 2 + side * (Math.min(cin.W, cin.H) / 1080);
      const hh = (totalH + room.padV) / 2;
      qaPanel.panel = [gx - hw, gy - hh, gx + hw, gy + hh];
    }
    // (a fading panel goes whole onto its layer, which is laid in at its strength below)
    const pa = layer ? 1 : vis;
    const pc = layer ?? cin.hud;
    if (pal0 === PAL.intertitle) intertitleCard(cin, gx, 'center', gy, maxWidth, totalH, pa, t, pc);
    else if (pal0 === PAL.singalong) lanternSlide(cin, gx, 'center', gy, maxWidth, totalH, pa, size0, pc);
    else if (tubeInk(pal0)) neonBacker(cin, gx, 'center', gy, maxWidth, totalH, pa, t, pal0, pc);
    else if (pal0 === PAL.enamel) enamelPlate(cin, gx, 'center', gy, maxWidth, totalH, pa, pc);
    else if (boardInk(pal0)) paintedBoard(cin, gx, 'center', gy, maxWidth, totalH, pa, pal0, pc);
    else if (pal0 === PAL.traffolyte) traffolytePlate(cin, gx, 'center', gy, maxWidth, totalH, pa, pc);
    else if (flipInk(pal0)) {
      // (the cards are their own ground)
    } else if (needleInk(pal0)) linenTape(cin, gx, 'center', gy, maxWidth, totalH, pa, size0, pc);
    else if (pal0 === PAL.printout) printoutSlip(cin, gx, 'center', gy, maxWidth, totalH, pa, pc);
    else if (pal0 === PAL.washi || pal0 === PAL.washiNight) poemSlip(cin, gx, 'center', gy, maxWidth, totalH, pa, pal0 === PAL.washiNight, pc);
    else if (pal0 === PAL.bandRed || pal0 === PAL.bandInk || pal0 === PAL.bandGold || pal0 === PAL.bandBlue) banderole(cin, gx, 'center', gy, maxWidth, totalH, pa, pc);
    else if (pal0 === PAL.print) printSlip(cin, gx, 'center', gy, maxWidth, totalH, pa, pc);
    else scrim(cin, gx, 'center', gy, maxWidth, totalH, pal0, vis * (drawn[0]?.lay.quiet ? 0.6 : 1) * Math.min(1, Math.max(0, look.scrim ?? SCRIM_ALL)));
  }
  // repeatInPlace: a repeat is drawn under the copy it replaces, which dissolves off it (its last word lights on top)
  const order = [...drawn];
  for (let k = 1; k < order.length; k++) if (order[k].w.replaces !== undefined && order[k].w.replaces === order[k - 1].l) [order[k - 1], order[k]] = [order[k], order[k - 1]];
  // (with a fading plate's layer: its own lines go on the layer, it's laid in, then any other line on top)
  const lines = (pick: (f: Fired | undefined) => boolean) => {
    for (const d of order) {
      const f = fireOf(d);
      if (pick(f)) drawLine(cin, t, d.lay, d.w, anchorX, place(d) + drop, align, look.pulse ?? 0, f);
    }
    let by = roomAt.by;
    backLays.forEach((b, i) => {
      const f = fireOfBack(i);
      // (echoWithLead: a paired echo is drawn under its own lead)
      if (pairs.has(i)) {
        if (pick(f)) drawLine(cin, t, b.lay, b.w, anchorX, pairedY(i) + drop, align, 0, f);
        return;
      }
      if (pick(f)) drawLine(cin, t, b.lay, b.w, anchorX, by + drop, align, 0, f);
      by += blockH(b.lay) + 6;
    });
  };
  if (!layer) lines(() => true);
  else {
    lines((f) => !!f);
    const h = cin.hud;
    h.save();
    h.setTransform(1, 0, 0, 1, 0, 0);
    h.globalAlpha = vis;
    h.drawImage(layer.canvas, 0, 0);
    h.restore();
    lines((f) => !f);
  }
  if (qaPanel) (globalThis as { __lyricPanel?: unknown[] }).__lyricPanel?.push(qaPanel);
  qaPanel = null;
  fitEnd();
}

/** QA (mv7-kit6): the panel drawLyricsNow is drawing, and each line's words on it as drawLine draws them (their strength
 * and their ink's box, the karaoke underline included), for a page that defines window.__lyricPanel */
let qaPanel: { theme: string; vis: number; panel: FitBox | null; lines: { text: string; a: number; box: FitBox }[] } | null = null;

/**
 * A line on a panel (panelInk: No. 17's enamel plate first, then every slip, scroll, card, slide, backer
 * and tape): its letters are fired into the panel, so they come and go WITH it.
 * `in`/`out` (0..1) say how much the ground is held up by something else as the line arrives / leaves:
 * 1 (a hand-off on a panel that stays) and the line fades on its own, rising in from below as every line
 * does but never rising out past the panel's top (No. 15 186.6); 0 (the panel itself fades in or out
 * with this line) and its words stay whole and still on it, so a panel is never seen empty (review-a: No.
 * 17's blank slabs for 4-6 frames at 31.0, 186.5, 189.5; No. 12's slip at 32.1; No. 15's scroll at 16.2).
 * Fired letters never blur and arrive as one line (no per-word stagger). `ground` is the panel's
 * strength; `c` the fading panel's layer, when it has one (firedLayer); `handsAt` when the line's
 * successor arrives on the same panel (its words hold till then: FIRED_HANDOFF; No. 15 4.17, 7.63).
 */
type Fired = { in: number; out: number; ground: number; c?: CanvasRenderingContext2D; handsAt?: number };

/** the scratch layer a fading panel and its letters are drawn on together (cleared, in the hud's units) */
let firedCanvas: HTMLCanvasElement | null = null;
function firedLayer(cin: Cinema) {
  const src = cin.hudCanvas;
  firedCanvas ??= document.createElement('canvas');
  if (firedCanvas.width !== src.width || firedCanvas.height !== src.height) {
    firedCanvas.width = src.width;
    firedCanvas.height = src.height;
  }
  const l = firedCanvas.getContext('2d')!;
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.globalAlpha = 1;
  l.globalCompositeOperation = 'source-over';
  l.filter = 'none';
  l.shadowColor = 'rgba(0,0,0,0)';
  l.lineJoin = 'miter';
  l.lineCap = 'butt';
  l.setLineDash([]);
  l.clearRect(0, 0, firedCanvas.width, firedCanvas.height);
  l.setTransform(cin.hud.getTransform());
  l.textBaseline = 'alphabetic';
  l.textAlign = 'left';
  (l as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  return l;
}

/** dark ink on a light ground: no additive fringes, no black drop shadow */
/** a printed book's grounds (No. 15): ink on a banderole or a pasted slip */
const bookInk = (p: Palette) => p === PAL.bandRed || p === PAL.bandInk || p === PAL.bandGold || p === PAL.bandBlue || p === PAL.print;

const inky = (p: Palette) =>
  p === PAL.paper || p === PAL.printout || p === PAL.washi || p === PAL.bandRed || p === PAL.bandInk || p === PAL.bandGold || p === PAL.bandBlue || p === PAL.print || p === PAL.enamel || p === PAL.placard || p === PAL.quiz || p === PAL.quizGold || p === PAL.godsGold;

/** a painted plywood board or a printed studio card (BOARD): every colour of them */
const boardInk = (p: Palette) =>
  p === PAL.placard || p === PAL.placardTeal || p === PAL.placardRed || p === PAL.quiz || p === PAL.quizNight || p === PAL.quizGold || p === PAL.gods || p === PAL.godsGold || p === PAL.godsCold || p === PAL.tag || p === PAL.tagGrown;

/**
 * light on a dark card, printed on film (No. 16's intertitle and sing-along slide):
 * composited like ink (no additive fringes, no drop shadow, nothing in the
 * bloom overlay) but light-on-dark: the words, the sweep and the cursor are
 * cream and warm white on the hud alone
 */
const cardInk = (p: Palette) => p === PAL.intertitle || p === PAL.singalong || p === PAL.placardTeal || p === PAL.placardRed || p === PAL.quizNight || p === PAL.gods || p === PAL.godsCold || p === PAL.tag || p === PAL.tagGrown;

/** No. 17's neon grounds: each word is a glass tube that strikes as it's sung (drawn by tubeWord, not the karaoke fill) */
const tubeInk = (p: Palette) => p === PAL.neon || p === PAL.neonGold;

/** No. 18's card stunt: each word is a two-sided card flipped face-out as it's sung (drawn by cardWord) */
const flipInk = (p: Palette) => p === PAL.cardRed || p === PAL.cardBone;

/** No. 19's needlework: each word worked in thread on linen tape as it's sung (drawn by needleWord) */
const needleInk = (p: Palette) => p === PAL.stitchRed || p === PAL.stitchInk || p === PAL.goldwork || p === PAL.sampler;

/**
 * the grounds that are panels (a shape with an edge that reads as a thing the words are on): No. 11/14's
 * printout strip, No. 12's poem slip, No. 15's banderole, the print slip (15, 18, 19), No. 16's title card
 * and lantern slide, No. 17's neon backer and enamel plate, No. 19's linen tape, No. 14's engraved label. Their words are Fired
 * (they come and go with the panel). Not the soft scrim (no edge: never seen as an empty panel), nor
 * No. 18's flip cards (each card is its own word)
 */
const panelInk = (p: Palette) =>
  p === PAL.printout || p === PAL.washi || p === PAL.washiNight || bookInk(p) || cardInk(p) || tubeInk(p) || p === PAL.enamel || needleInk(p) || p === PAL.traffolyte || boardInk(p);

/**
 * a medium's own letters with no screen effects (No. 16's film cards, No. 17's enamel plate):
 * no entrance light line, no chromatic split, no extrusion, no bloom
 */
const plain = (p: Palette) => cardInk(p) || p === PAL.enamel || flipInk(p) || needleInk(p) || p === PAL.traffolyte || boardInk(p);

/** a small integer hash (0..1) for texture tiles, free of the sine hash's streaks */
const ihash = (n: number) => {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};

/** a deterministic tile of film-grain specks, built once (the same in every worker) */
let grainTile: HTMLCanvasElement | null = null;
const GRAIN_N = 128;
function grainCanvas() {
  if (grainTile) return grainTile;
  const cv = document.createElement('canvas');
  cv.width = cv.height = GRAIN_N;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(GRAIN_N, GRAIN_N);
  for (let i = 0; i < GRAIN_N * GRAIN_N; i++) {
    const v = ihash(i * 2654435761 + 977);
    // a low mottle of silver, and now and then a brighter speck
    const a = v * v * v * 0.08 + (ihash(i * 40503 + 13) > 0.996 ? 0.22 : 0);
    img.data[i * 4] = 255;
    img.data[i * 4 + 1] = 242;
    img.data[i * 4 + 2] = 218;
    img.data[i * 4 + 3] = Math.round(a * 255);
  }
  g.putImageData(img, 0, 0);
  grainTile = cv;
  return cv;
}

/** the grain over a card: it changes every film frame (24 a second), like the print's own grain */
function filmTooth(c: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, t: number, a: number) {
  const pat = c.createPattern(grainCanvas(), 'repeat');
  if (!pat) return;
  const f = Math.floor(t * 24);
  // scaled up a little so the smoothing clumps the specks like silver grain
  pat.setTransform(new DOMMatrix().translate(Math.floor(ihash(f * 7919 + 1) * GRAIN_N), Math.floor(ihash(f * 104729 + 3) * GRAIN_N)).scale(1.6));
  c.save();
  c.globalAlpha *= a;
  c.fillStyle = pat;
  c.fillRect(x0, y0, w, h);
  c.restore();
}

/** a rectangle path with stepped (ziggurat) corners: two steps of n/2 cut into each corner */
function steppedRect(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, n: number) {
  const s = n / 2;
  c.beginPath();
  c.moveTo(x0 + n, y0);
  c.lineTo(x1 - n, y0);
  c.lineTo(x1 - n, y0 + s);
  c.lineTo(x1 - s, y0 + s);
  c.lineTo(x1 - s, y0 + n);
  c.lineTo(x1, y0 + n);
  c.lineTo(x1, y1 - n);
  c.lineTo(x1 - s, y1 - n);
  c.lineTo(x1 - s, y1 - s);
  c.lineTo(x1 - n, y1 - s);
  c.lineTo(x1 - n, y1);
  c.lineTo(x0 + n, y1);
  c.lineTo(x0 + n, y1 - s);
  c.lineTo(x0 + s, y1 - s);
  c.lineTo(x0 + s, y1 - n);
  c.lineTo(x0, y1 - n);
  c.lineTo(x0, y0 + n);
  c.lineTo(x0 + s, y0 + n);
  c.lineTo(x0 + s, y0 + s);
  c.lineTo(x0 + n, y0 + s);
  c.closePath();
}

/**
 * an art-deco fan (a half sunburst): tapered rays from a hub half-disc out to
 * radius r, inside a double arc. Pivots on (px, py) and opens down (dir 1) or
 * up (dir -1).
 */
function decoFan(c: CanvasRenderingContext2D, px: number, py: number, r: number, dir: 1 | -1, col: string, k: number) {
  const base = dir > 0 ? 0 : Math.PI;
  const N = 9;
  const r0 = r * 0.36;
  const hw = (Math.PI / N) * 0.3;
  const at = (a: number, rr: number): [number, number] => [px + Math.cos(a) * rr, py + Math.sin(a) * rr];
  c.fillStyle = col;
  for (let i = 0; i < N; i++) {
    const am = base + (Math.PI * (i + 0.5)) / N;
    c.beginPath();
    c.moveTo(...at(am - hw * 0.3, r0 + 1.5 * k));
    c.lineTo(...at(am - hw, r));
    c.arc(px, py, r, am - hw, am + hw);
    c.lineTo(...at(am + hw * 0.3, r0 + 1.5 * k));
    c.closePath();
    c.fill();
  }
  c.beginPath();
  c.arc(px, py, r0, base, base + Math.PI);
  c.closePath();
  c.fill();
  c.strokeStyle = col;
  c.lineWidth = 1 * k;
  for (const rr of [r + 2.5 * k, r + 5 * k]) {
    c.beginPath();
    c.arc(px, py, rr, base, base + Math.PI);
    c.stroke();
  }
}

/**
 * The printout theme's ground: a torn-off strip of continuous green-bar paper
 * behind the words (cream stock, pale green bands, tractor-feed holes in both
 * margins, perforated top and bottom edges, a soft shadow on the scene).
 */
function printoutSlip(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number, c: CanvasRenderingContext2D = cin.hud) {
  // (design units, like the words: the canvas's own pixels would grow it at 4K and on a large screen's live lyrics)
  const k = Math.min(cin.W, cin.H) / 1080;
  const margin = 34 * k;
  const pw = textW + 2 * margin + 56 * k;
  const ph = h + GROUND_PAD.printout.padV * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  const y0 = cy - ph / 2;
  const tooth = 7 * k;
  const ti = GROUND_PAD.printout.inset * k;
  fitGround('printout', [x0, y0, x0 + pw, y0 + ph], [x0 + margin, y0 + ti, x0 + pw - margin, y0 + ph - ti]);
  c.save();
  c.globalAlpha = a;
  c.beginPath();
  c.moveTo(x0, y0);
  for (let px = x0; px < x0 + pw; px += tooth) c.lineTo(Math.min(px + tooth / 2, x0 + pw), y0 + (Math.floor((px - x0) / tooth) % 2 ? 0 : ti));
  c.lineTo(x0 + pw, y0);
  c.lineTo(x0 + pw, y0 + ph);
  for (let px = x0 + pw; px > x0; px -= tooth) c.lineTo(Math.max(px - tooth / 2, x0), y0 + ph - (Math.floor((x0 + pw - px) / tooth) % 2 ? 0 : ti));
  c.lineTo(x0, y0 + ph);
  c.closePath();
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 26 * k;
  c.shadowOffsetY = 9 * k;
  const paper = c.createLinearGradient(0, y0, 0, y0 + ph);
  paper.addColorStop(0, '#EEF2E6');
  paper.addColorStop(1, '#DDE4D2');
  c.fillStyle = paper;
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  c.clip();
  // green bars, one band per printed line pitch
  const band = 24 * k;
  c.fillStyle = 'rgba(150,196,140,0.32)';
  for (let by = y0 + band * 0.4; by < y0 + ph; by += band * 2) c.fillRect(x0 + margin, by, pw - 2 * margin, band);
  // margin perforations and tractor-feed holes
  c.strokeStyle = 'rgba(90,110,84,0.35)';
  c.lineWidth = Math.max(1, k);
  c.setLineDash([3 * k, 3 * k]);
  for (const mx of [x0 + margin, x0 + pw - margin]) {
    c.beginPath();
    c.moveTo(mx, y0);
    c.lineTo(mx, y0 + ph);
    c.stroke();
  }
  c.setLineDash([]);
  c.fillStyle = 'rgba(12,12,14,0.92)';
  const pitch = 22 * k;
  for (const hx of [x0 + margin / 2, x0 + pw - margin / 2])
    for (let hy = y0 + pitch / 2; hy < y0 + ph; hy += pitch) {
      c.beginPath();
      c.arc(hx, hy, 4.2 * k, 0, Math.PI * 2);
      c.fill();
    }
  c.restore();
}

/**
 * The washi themes' ground: a poem slip printed into the woodblock print (no
 * shadow: it's part of the print): flat title-slip yellow (or dark ink at
 * night) with seeded paper fibres, a double sumi keyline, and a Prussian
 * bokashi wiped along the top edge as on ukiyo-e poem slips.
 */
/**
 * The banderole themes' ground: a parchment speech scroll behind the words, as
 * engraved in a 16th–17th-century book. The ribbon waves a little, each end
 * turns back behind itself into a swallowtail, the turned-back ends are a
 * shade darker and hatched like an engraving, an ink keyline runs round it,
 * and it casts a soft shadow on the page. Pure in its size (no time), so it
 * holds still while the words sweep.
 */
function banderole(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number, c: CanvasRenderingContext2D = cin.hud) {
  // (design units, like the words: the canvas's own pixels would grow it at 4K and on a large screen's live lyrics)
  const k = Math.min(cin.W, cin.H) / 1080;
  const bw = textW + 76 * k;
  const bh = h + GROUND_PAD.banderole.padV * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const xL = cx - bw / 2;
  const xR = cx + bw / 2;
  const y0 = cy - bh / 2;
  const amp = Math.min(GROUND_PAD.banderole.inset * k, bh * 0.08);
  const wave = (px: number) => amp * Math.sin(((px - xL) / bw) * Math.PI * 2 + 0.6);
  const ink = 'rgba(42,33,26,0.92)';
  const tailW = Math.min(60 * k, bh * 0.9);
  const drop = bh * 0.34;
  const seed = Math.round(bw * 7 + bh * 13);
  fitGround('banderole', [xL, y0, xR, y0 + bh], [xL, y0 + amp, xR, y0 + bh - amp]);
  c.save();
  c.globalAlpha = a;
  c.lineJoin = 'round';
  // the turned-back tails, behind the body
  for (const side of [-1, 1]) {
    const ex = side < 0 ? xL : xR;
    const ty = y0 + drop + wave(ex);
    const inner = ex - side * 14 * k;
    const outer = ex + side * tailW;
    const notch = ex + side * tailW * 0.62;
    const tail = new Path2D();
    tail.moveTo(inner, ty);
    tail.lineTo(outer, ty + 2 * k);
    tail.lineTo(notch, ty + bh * 0.5);
    tail.lineTo(outer, ty + bh - 2 * k);
    tail.lineTo(inner, ty + bh);
    tail.closePath();
    c.shadowColor = 'rgba(0,0,0,0.30)';
    c.shadowBlur = 14 * k;
    c.shadowOffsetY = 4 * k;
    c.fillStyle = '#D8C495';
    c.fill(tail);
    c.shadowColor = 'rgba(0,0,0,0)';
    c.save();
    c.clip(tail);
    // engraved hatching on the shaded underside
    c.strokeStyle = 'rgba(42,33,26,0.55)';
    c.lineWidth = Math.max(0.7, 0.9 * k);
    for (let hy = ty - bh; hy < ty + 2 * bh; hy += 4.2 * k) {
      c.beginPath();
      c.moveTo(Math.min(inner, outer) - 4 * k, hy);
      c.lineTo(Math.max(inner, outer) + 4 * k, hy + side * 0.45 * tailW);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = ink;
    c.lineWidth = 1.5 * k;
    c.stroke(tail);
    // the fold where the ribbon turns under
    c.beginPath();
    c.moveTo(ex, y0 + bh + wave(ex));
    c.lineTo(inner, ty + bh);
    c.lineTo(ex, ty + bh - 6 * k);
    c.closePath();
    c.fillStyle = '#A8925F';
    c.fill();
    c.stroke();
  }
  // the body
  const N = 48;
  c.beginPath();
  for (let i = 0; i <= N; i++) {
    const px = xL + (bw * i) / N;
    if (i === 0) c.moveTo(px, y0 + wave(px));
    else c.lineTo(px, y0 + wave(px));
  }
  for (let i = N; i >= 0; i--) {
    const px = xL + (bw * i) / N;
    c.lineTo(px, y0 + bh + wave(px));
  }
  c.closePath();
  c.shadowColor = 'rgba(0,0,0,0.32)';
  c.shadowBlur = 18 * k;
  c.shadowOffsetY = 5 * k;
  const g = c.createLinearGradient(0, y0, 0, y0 + bh);
  g.addColorStop(0, '#F4E8C6');
  g.addColorStop(0.7, '#EEDDB3');
  g.addColorStop(1, '#E2CC98');
  c.fillStyle = g;
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  c.save();
  c.clip();
  // parchment fibre and the engraver's shading along the lower edge (it curves away from the light)
  c.strokeStyle = 'rgba(120,92,50,0.10)';
  c.lineWidth = Math.max(0.6, 0.8 * k);
  const nf = Math.round((bw * bh) / (1100 * k * k));
  for (let i = 0; i < nf; i++) {
    const fx = xL + hash(seed + i * 3) * bw;
    const fy = y0 + hash(seed + i * 3 + 1) * bh;
    const len = (5 + 14 * hash(seed + i * 3 + 2)) * k;
    c.beginPath();
    c.moveTo(fx, fy);
    c.lineTo(fx + len, fy + (hash(seed + i * 7) - 0.5) * 3 * k);
    c.stroke();
  }
  // short engraved strokes standing on the lower edge, longer where the ribbon dips away from the light
  c.strokeStyle = 'rgba(42,33,26,0.30)';
  c.lineWidth = Math.max(0.6, 0.8 * k);
  c.beginPath();
  for (let px = xL + 3 * k; px < xR - 3 * k; px += 3.4 * k) {
    const dip = 0.5 - 0.5 * Math.sin(((px - xL) / bw) * Math.PI * 2 + 0.6);
    const len = (2.5 + 6 * dip + 2 * hash(seed + Math.round(px))) * k;
    const yb = y0 + bh + wave(px) - 1.5 * k;
    c.moveTo(px, yb);
    c.lineTo(px + 0.8 * k, yb - len);
  }
  c.stroke();
  c.restore();
  c.strokeStyle = ink;
  c.lineWidth = 1.7 * k;
  c.stroke();
  c.restore();
}

/**
 * The print theme's ground: a slip of laid paper pasted onto the scene, its
 * edges cut by hand (not quite square), chain lines showing through, a
 * printer's rule above and below the text block, and a soft shadow.
 */
/** the print slip's two rules: the top one's distance from the slip's top edge, the bottom one's from its bottom edge, and their weight (px at 1080) */
const PRINT_RULE = { top: 11, bottom: 13, w: 1.6 };

/** the room ink keeps inside a panel's inner edge, as a fraction of the type size (GROUND_ROOM) */
const INK_ROOM = 0.06;
/**
 * THE GROUNDS' VERTICAL ROOM (px at 1080): what each panel adds to its words' em block (`padV`, top and bottom
 * together) and how far its inner edge sits inside its outer edge (`inset`: a keyline, the printer's rules, the
 * printout's teeth, the ribbon's wave). The words sit centred on their optical band; a panel grows evenly when
 * their ink (descenders and the karaoke underline included) would come within INK_ROOM of that inner edge (the
 * display caps on No. 12's slip, No. 15's descenders on the ribbon). `top: false`: only the bottom counts (the
 * lantern slide keeps the ball's headroom over the words).
 */
const GROUND_PAD = {
  printout: { padV: 30, inset: 2.2 },
  banderole: { padV: 30, inset: 7 },
  printSlip: { padV: 46, inset: PRINT_RULE.bottom },
  poemSlip: { padV: 40, inset: 7.5 },
};
/** `frameRoom`: how far a panel reaches past its words on each side (px at 1080), or null where the kit doesn't keep
 * it off the frame's sides (the soft scrim has no edge, No. 15's banderole's tails overhang, No. 18's cards are their
 * own ground). Each is its ground's own width rule (printoutSlip, printSlip, poemSlip, ...) */
function groundSide(p: Palette): number | null {
  if (p === PAL.printout) return 34 + 28;
  if (p === PAL.print) return 32;
  if (p === PAL.washi || p === PAL.washiNight) return 34;
  if (p === PAL.intertitle) return CARD.padX;
  if (p === PAL.singalong) return SLIDE.padX;
  if (tubeInk(p)) return BACKER.padX;
  if (p === PAL.enamel) return PLATE.padX;
  if (boardInk(p)) return BOARD.padX;
  if (needleInk(p)) return NEEDLE.padX;
  if (p === PAL.traffolyte) return LABEL.padX;
  return null;
}

function groundRoom(p: Palette, cin: Cinema): { padV: number; inset: number; top: boolean } | null {
  const k = Math.min(cin.W, cin.H) / 1080;
  const g = (padV: number, inset: number, top = true) => ({ padV: padV * k, inset: inset * k, top });
  if (p === PAL.intertitle) return g(2 * CARD.padY, CARD.inner);
  if (p === PAL.singalong) return g(SLIDE.padTop + SLIDE.padBottom, SLIDE.keyline, false);
  if (tubeInk(p)) return g(2 * BACKER.padY, 2);
  if (p === PAL.enamel) return g(2 * PLATE.padY, PLATE.keyline + PLATE.keyW);
  if (boardInk(p)) return g(2 * BOARD.padY, BOARD.edge + BOARD.ink + BOARD.rule);
  if (p === PAL.traffolyte) return g(2 * LABEL.padY, LABEL.bevel + LABEL.bevelW);
  if (needleInk(p)) return g(2 * NEEDLE.padY, 2);
  if (p === PAL.printout) return g(GROUND_PAD.printout.padV, GROUND_PAD.printout.inset);
  if (p === PAL.washi || p === PAL.washiNight) return g(GROUND_PAD.poemSlip.padV, GROUND_PAD.poemSlip.inset);
  if (p === PAL.bandRed || p === PAL.bandInk || p === PAL.bandGold || p === PAL.bandBlue) return g(GROUND_PAD.banderole.padV, GROUND_PAD.banderole.inset);
  if (p === PAL.print) return g(GROUND_PAD.printSlip.padV, GROUND_PAD.printSlip.inset);
  return null;
}

function printSlip(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number, c: CanvasRenderingContext2D = cin.hud) {
  // (design units, like the words: the canvas's own pixels would grow it at 4K and on a large screen's live lyrics)
  const k = Math.min(cin.W, cin.H) / 1080;
  const pw = textW + 64 * k;
  const ph = h + GROUND_PAD.printSlip.padV * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  // the printer's rules: the top one PRINT_RULE.top below the slip's edge, the bottom one PRINT_RULE.bottom above it;
  // the text is centred between them (cy)
  const rt = (PRINT_RULE.top + PRINT_RULE.w) * k;
  const rb = PRINT_RULE.bottom * k;
  const y0 = cy - (ph + rt - rb) / 2;
  const seed = Math.round(pw * 5 + ph * 11);
  const j = (i: number) => (hash(seed + i) - 0.5) * 3 * k;
  const rules: FitBox = [x0 + 18 * k, y0 + rt, x0 + pw - 18 * k, y0 + ph - rb];
  fitGround('printSlip', [x0, y0, x0 + pw, y0 + ph], rules, rules);
  c.save();
  c.globalAlpha = a;
  c.beginPath();
  c.moveTo(x0 + j(1), y0 + j(2));
  c.lineTo(x0 + pw + j(3), y0 + j(4));
  c.lineTo(x0 + pw + j(5), y0 + ph + j(6));
  c.lineTo(x0 + j(7), y0 + ph + j(8));
  c.closePath();
  c.shadowColor = 'rgba(0,0,0,0.34)';
  c.shadowBlur = 16 * k;
  c.shadowOffsetY = 4 * k;
  c.fillStyle = '#EFE4C8';
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  c.save();
  c.clip();
  // chain lines (about 25 mm apart on the sheet) and a little foxing
  c.strokeStyle = 'rgba(150,125,85,0.10)';
  c.lineWidth = 1.2 * k;
  for (let px = x0 + 18 * k; px < x0 + pw; px += 38 * k) {
    c.beginPath();
    c.moveTo(px, y0);
    c.lineTo(px + 1.5 * k, y0 + ph);
    c.stroke();
  }
  for (let i = 0; i < 6; i++) {
    c.fillStyle = `rgba(190,150,90,${0.06 + 0.08 * hash(seed + 40 + i)})`;
    c.beginPath();
    c.arc(x0 + hash(seed + 50 + i) * pw, y0 + hash(seed + 60 + i) * ph, (1.5 + 4 * hash(seed + 70 + i)) * k, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  // the printer's rules
  c.fillStyle = 'rgba(30,26,22,0.85)';
  c.fillRect(x0 + 18 * k, y0 + PRINT_RULE.top * k, pw - 36 * k, PRINT_RULE.w * k);
  c.fillRect(x0 + 18 * k, y0 + ph - PRINT_RULE.bottom * k, pw - 36 * k, PRINT_RULE.w * k);
  c.restore();
}

/**
 * The intertitle theme's ground (No. 16's crooner, spoken): a silent film's
 * dialogue title card. A very slightly warm black card with the projector's hot
 * spot and a faint film-grain tooth, a cream double keyline inset with stepped
 * (ziggurat) corners, a small art-deco fan hung from the top rule and standing
 * on the bottom rule (each breaks the inner rule), and a soft shadow on the
 * scene. Holds still while the words sweep; only the grain moves.
 */
const CARD = {
  /** the card's margin round the words */
  padX: 50,
  padY: 44,
  /** the keylines' insets from the card's edge, and their corner steps */
  outer: 9,
  inner: 14.5,
  notch: 14,
  /** the fans' radius */
  fan: 18,
  cream: 'rgba(233,223,196,0.92)',
};

function intertitleCard(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number, t: number, c: CanvasRenderingContext2D = cin.hud) {
  const k = Math.min(cin.W, cin.H) / 1080;
  const pw = textW + 2 * CARD.padX * k;
  const ph = h + 2 * CARD.padY * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  const y0 = cy - ph / 2;
  const x1 = x0 + pw;
  const y1 = y0 + ph;
  const ii = CARD.inner * k;
  fitGround('intertitle', [x0, y0, x1, y1], [x0 + ii, y0 + ii, x1 - ii, y1 - ii]);
  c.save();
  c.globalAlpha = a;
  c.shadowColor = 'rgba(0,0,0,0.55)';
  c.shadowBlur = 30 * k;
  c.shadowOffsetY = 8 * k;
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#110E0B');
  g.addColorStop(1, '#0A0807');
  c.fillStyle = g;
  c.fillRect(x0, y0, pw, ph);
  c.shadowColor = 'rgba(0,0,0,0)';
  c.save();
  c.beginPath();
  c.rect(x0, y0, pw, ph);
  c.clip();
  // the projector's hot spot: the middle of the card a touch less black
  c.save();
  c.translate(cx, cy);
  c.scale(1, ph / pw);
  const hs = c.createRadialGradient(0, 0, 0, 0, 0, pw * 0.62);
  hs.addColorStop(0, 'rgba(255,236,204,0.05)');
  hs.addColorStop(1, 'rgba(255,236,204,0)');
  c.fillStyle = hs;
  c.fillRect(-pw, -pw, pw * 2, pw * 2);
  c.restore();
  // the double keyline; the inner rule breaks where the fans sit on it
  const o = CARD.outer * k;
  const i = CARD.inner * k;
  const n = CARD.notch * k;
  const R = CARD.fan * k;
  c.strokeStyle = CARD.cream;
  c.lineWidth = 2.2 * k;
  steppedRect(c, x0 + o, y0 + o, x1 - o, y1 - o, n);
  c.stroke();
  c.save();
  c.beginPath();
  c.rect(x0, y0, pw, ph);
  const gap = R + 8 * k;
  c.rect(cx - gap, y0, gap * 2, i + 3 * k);
  c.rect(cx - gap, y1 - i - 3 * k, gap * 2, i + 3 * k);
  c.clip('evenodd');
  c.lineWidth = 1 * k;
  steppedRect(c, x0 + i, y0 + i, x1 - i, y1 - i, n);
  c.stroke();
  c.restore();
  // the fans, centred on the outer rule top and bottom, opening into the card
  decoFan(c, cx, y0 + o, R, 1, CARD.cream, k);
  decoFan(c, cx, y1 - o, R, -1, CARD.cream, k);
  // a dot in each corner's step
  c.fillStyle = CARD.cream;
  for (const [px, py] of [[x0 + o + n * 0.5, y0 + o + n * 0.5], [x1 - o - n * 0.5, y0 + o + n * 0.5], [x0 + o + n * 0.5, y1 - o - n * 0.5], [x1 - o - n * 0.5, y1 - o - n * 0.5]]) {
    c.beginPath();
    c.arc(px, py, 1.6 * k, 0, Math.PI * 2);
    c.fill();
  }
  filmTooth(c, x0, y0, pw, ph, t, 1);
  c.restore();
  c.restore();
}

/**
 * The singalong theme's ground (No. 16's crooner, sung): a glass lantern slide
 * from the 1920s sing-along. A plate of black glass bound in black paper tape,
 * slightly rounded corners and a soft shadow; a faint sheen across the glass
 * and a little dust on it; a thin cream keyline with small deco corner arcs,
 * hand-tinted (the lemon dye strays a hair off the line, as real tints did);
 * the white thumb-spot on the binding at the lower left (it told the
 * projectionist which way up the slide goes). It leaves headroom over the
 * words for the bouncing ball's hops.
 */
const SLIDE = {
  padX: 50,
  /** headroom over the words for the ball, as a fraction of the type size, plus a margin */
  headroom: 0.66,
  padTop: 22,
  padBottom: 24,
  /** the binding tape's width, the keyline's inset, the corner radius */
  tape: 5,
  keyline: 12,
  radius: 12,
  cream: 'rgba(236,226,198,0.82)',
  dye: 'rgba(234,210,122,0.30)',
};

function lanternSlide(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number, size: number, c: CanvasRenderingContext2D = cin.hud) {
  const k = Math.min(cin.W, cin.H) / 1080;
  const top = size * SLIDE.headroom + SLIDE.padTop * k;
  const pw = textW + 2 * SLIDE.padX * k;
  const ph = h + top + SLIDE.padBottom * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  // the words' box (the slide below the ball's headroom) is centred on cy
  const y0 = cy - (size * SLIDE.headroom + ph) / 2;
  const r = SLIDE.radius * k;
  const tp = SLIDE.tape * k;
  const seed = Math.round(pw * 3 + ph * 17);
  // (the words are centred below the ball's headroom)
  const kl = SLIDE.keyline * k;
  fitGround('lantern', [x0, y0, x0 + pw, y0 + ph], [x0 + kl, y0 + kl, x0 + pw - kl, y0 + ph - kl], [x0, y0 + size * SLIDE.headroom, x0 + pw, y0 + ph]);
  c.save();
  c.globalAlpha = a;
  // the bound plate
  c.shadowColor = 'rgba(0,0,0,0.55)';
  c.shadowBlur = 26 * k;
  c.shadowOffsetY = 7 * k;
  c.beginPath();
  c.roundRect(x0, y0, pw, ph, r);
  c.fillStyle = '#1C1914';
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  // the glass inside the binding
  c.beginPath();
  c.roundRect(x0 + tp, y0 + tp, pw - 2 * tp, ph - 2 * tp, r - tp * 0.6);
  const gl = c.createLinearGradient(x0, y0, x0 + pw * 0.4, y0 + ph);
  gl.addColorStop(0, '#0E0D0C');
  gl.addColorStop(1, '#070706');
  c.fillStyle = gl;
  c.fill();
  c.save();
  c.clip();
  // the sheen: two slanted glints of reflected light near the left end of the glass
  c.save();
  c.translate(x0 + Math.min(pw * 0.14, 150 * k), y0 + ph / 2);
  c.rotate(0.42);
  for (const [bx0, bw, ba] of [[0, 30, 0.04], [40, 9, 0.035]] as const) {
    const sh = c.createLinearGradient(bx0 * k, 0, (bx0 + bw) * k, 0);
    sh.addColorStop(0, 'rgba(255,248,232,0)');
    sh.addColorStop(0.5, `rgba(255,248,232,${ba})`);
    sh.addColorStop(1, 'rgba(255,248,232,0)');
    c.fillStyle = sh;
    c.fillRect(bx0 * k, -ph, bw * k, ph * 2);
  }
  c.restore();
  // a little dust on the glass, seeded by the slide's size so it holds still
  const nd = Math.round((pw * ph) / (5200 * k * k));
  for (let j = 0; j < nd; j++) {
    c.fillStyle = `rgba(240,232,212,${(0.08 + 0.18 * ihash(seed + j * 3 + 2)).toFixed(3)})`;
    c.beginPath();
    c.arc(x0 + ihash(seed + j * 3) * pw, y0 + ihash(seed + j * 3 + 1) * ph, (0.5 + 1.1 * ihash(seed + j * 7)) * k, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  // the keyline, then its hand-tint a hair off register
  const ki = SLIDE.keyline * k;
  const kr = 7 * k;
  c.strokeStyle = SLIDE.dye;
  c.lineWidth = 3.4 * k;
  c.beginPath();
  c.roundRect(x0 + ki + 0.9 * k, y0 + ki + 0.7 * k, pw - 2 * ki, ph - 2 * ki, kr);
  c.stroke();
  c.strokeStyle = SLIDE.cream;
  c.lineWidth = 1.3 * k;
  c.beginPath();
  c.roundRect(x0 + ki, y0 + ki, pw - 2 * ki, ph - 2 * ki, kr);
  c.stroke();
  // deco corner arcs: two quarter circles nested in each corner of the keyline
  c.lineWidth = 1 * k;
  const corners: [number, number, number][] = [
    [x0 + ki, y0 + ki, 0],
    [x0 + pw - ki, y0 + ki, Math.PI / 2],
    [x0 + pw - ki, y0 + ph - ki, Math.PI],
    [x0 + ki, y0 + ph - ki, (3 * Math.PI) / 2],
  ];
  for (const [px, py, rot] of corners) {
    for (const rr of [9 * k, 14 * k]) {
      c.beginPath();
      c.arc(px, py, rr, rot, rot + Math.PI / 2);
      c.stroke();
    }
  }
  // the thumb-spot on the binding, lower left
  c.fillStyle = '#F2EEE2';
  c.beginPath();
  c.arc(x0 + tp * 1.6, y0 + ph - tp * 1.6, 2.4 * k, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function poemSlip(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number, night: boolean, c: CanvasRenderingContext2D = cin.hud) {
  // (design units, like the words: the canvas's own pixels would grow it at 4K and on a large screen's live lyrics)
  const k = Math.min(cin.W, cin.H) / 1080;
  const pw = textW + 68 * k;
  const ph = h + GROUND_PAD.poemSlip.padV * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  const y0 = cy - ph / 2;
  const ink = night ? '#CFC4AE' : '#1A1714';
  const ki = GROUND_PAD.poemSlip.inset * k;
  fitGround('poemSlip', [x0, y0, x0 + pw, y0 + ph], [x0 + ki, y0 + ki, x0 + pw - ki, y0 + ph - ki]);
  c.save();
  c.globalAlpha = a;
  c.fillStyle = night ? '#2A2622' : '#F3E6BF';
  c.fillRect(x0, y0, pw, ph);
  c.save();
  c.beginPath();
  c.rect(x0, y0, pw, ph);
  c.clip();
  // the bokashi: Prussian blue wiped along the top, fading out over ~18% of the slip
  const bk = c.createLinearGradient(0, y0, 0, y0 + ph * 0.18);
  bk.addColorStop(0, night ? 'rgba(80,110,170,0.45)' : 'rgba(31,58,104,0.55)');
  bk.addColorStop(1, 'rgba(31,58,104,0)');
  c.fillStyle = bk;
  c.fillRect(x0, y0, pw, ph * 0.18);
  // kozo fibres, seeded by the slip's size so they hold still
  c.strokeStyle = night ? 'rgba(240,230,210,0.07)' : 'rgba(120,96,60,0.10)';
  c.lineWidth = Math.max(0.6, 0.8 * k);
  const n = Math.round((pw * ph) / (900 * k * k));
  const seed = Math.round(pw * 7 + ph * 13);
  for (let i = 0; i < n; i++) {
    const fx = x0 + hash(seed + i * 3) * pw;
    const fy = y0 + hash(seed + i * 3 + 1) * ph;
    const ang = (hash(seed + i * 3 + 2) - 0.5) * 2.2;
    const len = (6 + 18 * hash(seed + i * 5)) * k;
    c.beginPath();
    c.moveTo(fx, fy);
    c.quadraticCurveTo(fx + Math.cos(ang) * len * 0.5, fy + Math.sin(ang) * len * 0.5 + 2 * k, fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
    c.stroke();
  }
  c.restore();
  // the double keyline
  c.strokeStyle = ink;
  c.lineWidth = 2.6 * k;
  c.strokeRect(x0 + 1.3 * k, y0 + 1.3 * k, pw - 2.6 * k, ph - 2.6 * k);
  c.lineWidth = 1 * k;
  c.strokeRect(x0 + 7 * k, y0 + 7 * k, pw - 14 * k, ph - 14 * k);
  c.restore();
}

function scrim(cin: Cinema, x: number, align: string, cy: number, w: number, h: number, pal: Palette, a: number) {
  const c = cin.hud;
  const cx = align === 'center' ? x : align === 'left' ? x + w / 2 : x - w / 2;
  const rx = w * 0.62 + 120;
  const ry = h * 0.9 + 70;
  fitGround('scrim', [cx - rx, cy - ry, cx + rx, cy + ry], [cx - rx, cy - ry, cx + rx, cy + ry], [cx - rx, cy - ry, cx + rx, cy + ry], true);
  c.save();
  c.globalAlpha = a;
  c.translate(cx, cy);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, pal.scrim);
  g.addColorStop(0.55, pal.scrim.replace(/[\d.]+\)$/, (m) => `${parseFloat(m) * 0.55})`));
  // fade to the scrim's own colour at zero alpha (fading to transparent black rings grey on paper)
  g.addColorStop(1, pal.scrim.replace(/[\d.]+\)$/, '0)'));
  c.fillStyle = g;
  c.fillRect(-rx, -rx, rx * 2, rx * 2);
  c.restore();
}

function drawLine(cin: Cinema, t: number, lay: Laid, win: ReturnType<typeof windowOf>, ax: number, ay: number, align: string, pulse: number, fire?: Fired) {
  const c = fire?.c ?? cin.hud;
  const g = cin.glow;
  const { line, rows, size, font, pal, quiet } = lay;
  // (`inFor`: a line swapping in on a panel fades in over the swap's own time, where it stays: SWAP)
  // (`inLate`: a late line fades in over the time left before its first word, where it stays, or is whole at once: wholeByFirst)
  const late = win.inLate !== undefined;
  const inP = late ? lateIn(t, win) : easeOut(seg(t, win.appear, win.appear + (win.inFor ?? 0.32)));
  // repeatInPlace: a repeat arrives where its identical older copy stands (no rise, blur or sweep; it fades in over
  // REPEAT_XFADE) and that copy fades out where it stands (from `outFrom`, no rise or blur): a cross-fade in place
  const inPlace = win.replaces !== undefined;
  const outInPlace = win.outFrom !== undefined;
  // (fired words its successor arrives on hold until it starts to: FIRED_HANDOFF; the vanish is the same)
  const outFrom = win.outFrom ?? exitFrom(win);
  const outP = seg(t, fire?.handsAt !== undefined ? Math.min(Math.max(outFrom, fire.handsAt), win.vanish - FIRED_HANDOFF) : outFrom, win.vanish);
  if (inP <= 0 || outP >= 1) return;
  // (echoWithLead: a lead holding for its echo dims from `dimFrom`: ECHO_LEAD)
  const dimK = win.dimFrom === undefined ? 1 : 1 - (1 - ECHO_LEAD.dim) * easeOut(seg(t, win.dimFrom, win.dimFrom + ECHO_LEAD.ease));
  const words = line.words;
  // which word is being sung (the last one that has started)
  let cur = -1;
  for (let i = 0; i < words.length; i++) if (t >= words[i].t0 - 0.03) cur = i;
  setFont(c, font, size);
  setFont(g, font, size);
  c.textBaseline = 'alphabetic';
  g.textBaseline = 'alphabetic';
  // (the rows are laid out for left-aligned words: a section's hud must not leak its own alignment into them)
  c.textAlign = 'left';
  g.textAlign = 'left';
  // (fired letters move with their panel: they rise in only on a panel something else holds up, and never
  // rise out past its top: an outgoing line fades where the stack holds it, inside the panel's room)
  const inR = inPlace || win.inFor !== undefined || late ? 0 : 1 - inP;
  const outR = outInPlace ? 0 : outP;
  const rise = fire ? inR * size * 0.45 * fire.in : inR * size * 0.45 - outR * size * 0.5;
  // (what a fired line draws in the bloom overlay is off its panel's layer: it's laid in at the panel's strength)
  const gk = fire?.c ? fire.ground : 1;
  // fired letters arrive as one line (no per-word stagger) and, against the plate's own strength, are
  // whole whenever the plate comes or goes with them (their own fade only where it holds: Fired)
  const fireIn = fire ? (late ? lateIn(t, win) : seg(t, win.appear, win.appear + (win.inFor ?? (inPlace ? REPEAT_XFADE : 0.3)))) : 0;
  const fireA = fire ? Math.min(1, ((1 - (1 - easeOut(fireIn)) * fire.in) * (1 - outP * fire.out)) / Math.max(fire.ground, 1e-3)) : 0;
  // entrance: a thin light line sweeps across the line as it arrives (not on No. 16's cards: the card itself arrives)
  const sw = seg(t, win.appear, win.appear + 0.42);
  if (sw > 0 && sw < 1 && !bookInk(pal) && !quiet && !plain(pal) && !tubeInk(pal) && !inPlace && !late) {
    const r0 = rows[rows.length - 1];
    const rx0 = align === 'center' ? ax - r0.width / 2 : align === 'left' ? ax : ax - r0.width;
    const wmax = Math.max(...rows.map((r) => r.width));
    const lx = rx0 - 30 + (wmax + 60) * easeOut(sw);
    const ly = ay + r0.y + size * 0.26;
    for (const ctx of [c, g]) {
      ctx.save();
      ctx.globalAlpha = Math.sin(sw * Math.PI) * (ctx === g ? 0.8 * gk : 0.9);
      const lg = ctx.createLinearGradient(lx - 260, 0, lx, 0);
      lg.addColorStop(0, 'rgba(0,0,0,0)');
      lg.addColorStop(1, pal.accent);
      ctx.fillStyle = lg;
      ctx.fillRect(lx - 260, ly, 260, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(lx - 3, ly - 1, 6, 4);
      ctx.restore();
    }
  }
  // the sing-along's bouncing ball, drawn under the words so a hop never covers a letter
  if (pal === PAL.singalong && !quiet) bouncingBall(c, t, lay, ax, ay + rise, align, 1 - outP);
  let cursor: { x: number; y: number; w: number; a: number } | null = null;
  // QA (lyricfit.ts): each row as drawn, at rest (no pop), with its optical band and the underline under it
  const qa: FitRow[] | null = fitting() ? [] : null;
  // (QA, mv7-kit6: these words' strength and ink box on the panel being drawn: qaPanel)
  if (qaPanel) {
    const a = (fire ? fireA : (late ? lateIn(t, win) : easeOut(seg(t, win.appear, win.appear + 0.3))) * (1 - outP)) * dimK;
    const under = !quiet && pal !== PAL.singalong && !tubeInk(pal) && !boardInk(pal) && pal !== PAL.enamel && pal !== PAL.traffolyte ? size * 0.25 : 0;
    let box: FitBox | null = null;
    for (const r of rows) {
      const rx = align === 'center' ? ax - r.width / 2 : align === 'left' ? ax : ax - r.width;
      const ry = ay + r.y + rise;
      box = unionBox(box, [rx + r.inkL, ry - r.inkA, rx + r.inkR, ry + Math.max(r.inkD, under)]);
    }
    if (a > 0 && box) qaPanel.lines.push({ text: line.words.map((w) => w.text).join(' '), a, box });
  }
  // (QA: each line as drawn, for a page that defines window.__lyricDrawn: tools/mvqa/lyricswaps.mts)
  const qaDrawn = (globalThis as { __lyricDrawn?: unknown[] }).__lyricDrawn;
  if (qaDrawn) {
    const a = (fire ? fireA : (late ? lateIn(t, win) : easeOut(seg(t, win.appear, win.appear + 0.3))) * (1 - outP)) * dimK;
    let box: FitBox | null = null;
    for (const r of rows) {
      const rx = align === 'center' ? ax - r.width / 2 : align === 'left' ? ax : ax - r.width;
      box = unionBox(box, [rx + r.inkL, ay + r.y + rise - r.inkA, rx + r.inkR, ay + r.y + rise + r.inkD]);
    }
    if (a > 0) qaDrawn.push({ text: line.words.map((w) => w.text).join(' '), a, x: ax, y: ay, box });
  }
  rows.forEach((row) => {
    const rx = align === 'center' ? ax - row.width / 2 : align === 'left' ? ax : ax - row.width;
    const ry = ay + row.y + rise;
    if (qa) {
      let ink: FitBox | null = null;
      for (const rw of row.words) ink = unionBox(ink, inkOf(c, rw.text, rx + rw.x, ry));
      const text = row.words.map((rw) => rw.text).join(' ');
      const b = bandOf(c, text);
      qa.push({ text, y: ry, ink: ink!, band: [ry - b[0], ry + b[1]], settled: inP >= 0.999 && outP <= 0, rise: -rise, textAlign: c.textAlign });
    }
    row.words.forEach((rw, k) => {
      const w = words[rw.i];
      const x = rx + rw.x;
      const stagger = fire ? fireIn : inPlace ? seg(t, win.appear, win.appear + REPEAT_XFADE) : late ? lateIn(t, win) : seg(t, win.appear + k * 0.022, win.appear + k * 0.022 + 0.3);
      const alphaIn = (fire ? fireA : easeOut(stagger) * (1 - outP)) * dimK;
      if (alphaIn <= 0) return;
      // a neon sign's word: glass until it's sung, then it strikes (no fill, no blur, no pop)
      if (tubeInk(pal)) {
        tubeWord(c, g, rw.text, x, ry, size, pal, t - w.t0, rw.i + Math.round(line.t0 * 10) * 7, outP, alphaIn, quiet, gk);
        return;
      }
      // a card stunt's card: back-out until it's sung, then flipped face-out
      if (flipInk(pal)) {
        cardWord(c, rw.text, x, ry, rw.w, size, pal, t - w.t0, rw.i + Math.round(line.t0 * 10) * 7, alphaIn, t);
        return;
      }
      // needlework: the designer's ink until it's sung, then the needle works the word left to right
      if (needleInk(pal)) {
        const started = t >= w.t0 - 0.03;
        const dur = Math.max(NEEDLE.minDur, Math.min(NEEDLE.maxDur, (w.t1 ?? w.t0 + 0.3) - w.t0));
        needleWord(c, rw.text, x, ry, rw.w, size, c.font, `${font.track * size}px`, pal, started ? clamp01((t - (w.t0 - 0.03)) / dur) : 0, t - w.t0, rw.i + Math.round(line.t0 * 10) * 7, alphaIn);
        return;
      }
      const started = t >= w.t0 - 0.03;
      const dur = Math.max(0.12, Math.min(1.6, (w.t1 ?? w.t0 + 0.3) - w.t0));
      const fill = started ? clamp01((t - (w.t0 - 0.03)) / dur) : 0;
      // an engraved label's word: the white core until it's sung, then lamp light fills it (no pop, split, blur or cursor)
      if (pal === PAL.traffolyte) {
        labelWord(c, g, rw.text, x, ry, rw.w, size, pal, fill, t - w.t0, rw.i === cur, alphaIn, gk, quiet);
        return;
      }
      const age = t - w.t0;
      const pop = started ? Math.exp(-Math.max(0, age) / 0.09) : 0;
      const isCur = rw.i === cur;
      // entrance blur, per word; the exit blur stays light (outP²) so a line reads until it goes
      const blur = fire ? 0 : (inPlace ? 0 : (1 - stagger) * 6) + (outInPlace ? 0 : outP * outP * 3);
      c.save();
      c.globalAlpha = alphaIn;
      if (blur > 0.3) c.filter = `blur(${blur.toFixed(1)}px)`;
      // (the sing-along's words pop less: the ball rests just above them)
      // a long word's pop is capped so it grows into at most POP_ROOM of a word space on each side
      // (at 14 % a long word ran into its neighbours: "Andremember", No. 09's mv-09 2026-10-23)
      const amp = quiet ? 0.06 : pal === PAL.singalong ? 0.08 : 0.14;
      // (popK < 1 only for long words; the chromatic split below shrinks by the same factor)
      const popK = Math.min(1, (2 * POP_ROOM * size) / Math.max(1, rw.w) / amp);
      const sc = 1 + pop * amp * popK;
      const cx0 = x + rw.w / 2;
      c.translate(cx0, ry);
      c.scale(sc, sc);
      c.translate(-cx0, -ry);
      // depth: display type is extruded (a stack of offset copies), serif gets a soft drop
      const deep = font.family === 'Big Shoulders Display' && !quiet && !plain(pal);
      if (deep) {
        const layers = 6;
        const dx = size * 0.011;
        const dy = size * 0.016;
        c.fillStyle = pal.deep;
        for (let L = layers; L >= 1; L--) c.fillText(rw.text, x + dx * L, ry + dy * L);
      }
      // unsung: the read-ahead, in its own ink, on a soft rim when it floats free (UNSUNG); the sung fill covers it
      const un = unsung(pal);
      c.fillStyle = un.ink;
      if (un.rim) {
        const hs = c.getTransform().a;
        c.shadowColor = un.rim;
        c.shadowBlur = size * UNSUNG_RIM.blur * hs;
        c.shadowOffsetY = size * UNSUNG_RIM.drop * hs;
        for (let p = 1; p < UNSUNG_RIM.passes; p++) c.fillText(rw.text, x, ry);
      }
      c.fillText(rw.text, x, ry);
      if (un.rim) {
        c.shadowColor = 'rgba(0,0,0,0)';
        c.shadowBlur = 0;
        c.shadowOffsetY = 0;
      }
      // the word being sung: its letters not yet swept are lifted toward the sung colour (CURRENT_LIFT)
      if (isCur && fill < 1 && !quiet) {
        c.globalAlpha = alphaIn * CURRENT_LIFT;
        c.fillStyle = pal.lit;
        c.fillText(rw.text, x, ry);
        c.globalAlpha = alphaIn;
      }
      // chromatic split converging on the onset (over the unsung ink, so the word flashes as it starts)
      if (pop > 0.05 && !quiet && !plain(pal)) {
        const bs = font.family === 'Big Shoulders Display';
        // (a short display word in 9:16: SPLIT.portrait, and its letters inked again over the fringes, below)
        const tight = cin.portrait && bs && SPLIT.em * popK > SPLIT.display;
        const d = pop * size * (tight ? SPLIT.portrait : Math.min(SPLIT.em * popK, bs ? SPLIT.display : SPLIT.em));
        c.globalCompositeOperation = cin.portrait || inky(pal) ? 'source-over' : 'lighter';
        c.globalAlpha = alphaIn * pop * 0.8;
        c.fillStyle = pal.fringeA;
        c.fillText(rw.text, x - d, ry);
        c.fillStyle = pal.fringeB;
        c.fillText(rw.text, x + d, ry);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = alphaIn;
        if (tight) {
          c.fillStyle = un.ink;
          c.fillText(rw.text, x, ry);
          if (isCur && fill < 1) {
            c.globalAlpha = alphaIn * CURRENT_LIFT;
            c.fillStyle = pal.lit;
            c.fillText(rw.text, x, ry);
            c.globalAlpha = alphaIn;
          }
        }
      }
      // sung part: karaoke fill sweeping through the word, hot at the leading edge
      if (fill > 0) {
        const fw = (rw.w + size * 0.1) * fill;
        c.save();
        c.beginPath();
        c.rect(x - size, ry - size * 1.3, fw + size, size * 1.9);
        c.clip();
        if (!deep) {
          c.shadowColor = inky(pal) || cardInk(pal) ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.6)';
          c.shadowBlur = size * 0.22;
          c.shadowOffsetY = size * 0.04;
        }
        const edge = x + fw;
        const gr = c.createLinearGradient(edge - size * 1.6, 0, edge, 0);
        gr.addColorStop(0, pal.lit);
        gr.addColorStop(1, fill < 1 ? pal.hot : pal.lit);
        c.fillStyle = gr;
        c.fillText(rw.text, x, ry);
        c.restore();
        // the light blade at the sweep edge
        const bladeA = fill < 1 && !quiet ? bladeOverDash(c, rw.text, fw, size) : 0;
        if (bladeA > 0) {
          c.save();
          const bx = x + fw;
          const bg = c.createLinearGradient(0, ry - size * 0.95, 0, ry + size * 0.2);
          bg.addColorStop(0, 'rgba(255,255,255,0)');
          bg.addColorStop(0.5, inky(pal) ? pal.accent : cardInk(pal) ? pal.hot : '#FFFFFF');
          bg.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = bg;
          c.globalAlpha = alphaIn * 0.9 * bladeA;
          c.fillRect(bx - 1.2, ry - size * 0.95, 2.4, size * 1.15);
          c.restore();
        }
      }
      c.restore();
      // bloom: the word being sung glows in the HDR overlay (not on No. 16's cards: they're printed on film)
      if (fill > 0 && (isCur || pop > 0.02) && !plain(pal)) {
        const glowA = (isCur ? 0.32 + 0.3 * pulse : 0) + pop * 0.7;
        g.save();
        g.globalAlpha = Math.min(1, glowA) * alphaIn * gk * (quiet ? 0.5 : 1);
        // the bloom leaves with the line (blurred and faded alike), never as a lone crisp word
        if (outP > 0 && !outInPlace) g.filter = `blur(${(outP * outP * 3).toFixed(1)}px)`;
        g.beginPath();
        g.rect(x - size, ry - size * 1.3, (rw.w + size * 0.1) * fill + size, size * 1.9);
        g.clip();
        g.translate(cx0, ry);
        g.scale(sc, sc);
        g.translate(-cx0, -ry);
        g.fillStyle = pal.glow;
        g.fillText(rw.text, x, ry);
        g.restore();
        // on a printed book's scroll or slip (No. 15) the fill edge sheds a quill's ink specks,
        // kept on the paper (stroked sparks read as scratches across the page)
        if (isCur && fill < 1 && !quiet && bookInk(pal)) {
          const ex = x + rw.w * fill;
          g.save();
          g.fillStyle = pal.lit;
          for (let s = 0; s < 4; s++) {
            const seed = rw.i * 31 + s * 7 + Math.floor(t * 12);
            g.globalAlpha = alphaIn * gk * (0.35 + 0.35 * hash(seed + 3));
            g.beginPath();
            g.arc(ex + (hash(seed) - 0.3) * size * 0.22, ry - size * (0.12 + 0.42 * hash(seed + 2)), size * (0.018 + 0.03 * hash(seed + 1)), 0, Math.PI * 2);
            g.fill();
          }
          g.restore();
        } else if (isCur && fill < 1 && !quiet && !lay.noSparks) {
          const ex = x + rw.w * fill;
          g.save();
          g.globalAlpha = alphaIn * gk;
          g.strokeStyle = pal.accent;
          g.lineWidth = 1.6;
          for (let s = 0; s < 7; s++) {
            const seed = rw.i * 31 + s * 7 + Math.floor(t * 24);
            const a = (hash(seed) - 0.5) * 2.4 - 1.57;
            const len = size * (0.12 + 0.3 * hash(seed + 1));
            const oy = ry - size * (0.1 + 0.6 * hash(seed + 2));
            g.beginPath();
            g.moveTo(ex, oy);
            g.lineTo(ex + Math.cos(a) * len, oy + Math.sin(a) * len);
            g.stroke();
          }
          g.restore();
        }
      }
      if (isCur) cursor = { x, y: ry, w: rw.w, a: alphaIn };
    });
  });
  // the singing cursor: a light bar gliding under the current word (the sing-along has its ball instead)
  // (and none on No. 17's signs: a tube strikes, an enamel plate's letters are fired in)
  if (cursor && !quiet && pal !== PAL.singalong && !tubeInk(pal) && !boardInk(pal) && pal !== PAL.enamel) {
    const cr = cursor as { x: number; y: number; w: number; a: number };
    const w = words[cur];
    const into = seg(t, w.t0 - 0.03, w.t0 + 0.09);
    const prev = cur > 0 ? findWord(rows, cur - 1, ax, ay + rise, align) : null;
    let bx = cr.x;
    let bw = cr.w;
    if (prev && prev.y === cr.y) {
      bx = prev.x + (cr.x - prev.x) * easeOut(into);
      bw = prev.w + (cr.w - prev.w) * easeOut(into);
    }
    const by = cr.y + size * 0.2;
    c.save();
    c.globalAlpha = cr.a * 0.95;
    c.fillStyle = pal.accent;
    c.fillRect(bx, by, bw, Math.max(2, cardInk(pal) ? size * 0.03 : size * 0.05));
    c.restore();
    const qr = qa?.find((q) => Math.abs(q.y - cr.y) < 0.5);
    if (qr) qr.under = [bx, by, bx + bw, by + Math.max(2, cardInk(pal) ? size * 0.03 : size * 0.05)];
    if (!cardInk(pal)) {
      g.save();
      g.globalAlpha = cr.a * 0.55 * gk;
      g.fillStyle = pal.glow;
      g.fillRect(bx, by, bw, Math.max(3, size * 0.06));
      g.restore();
    }
  }
  qa?.forEach(fitRow);
}

/** the sweep-edge blade's strength at `u` px into a word: 1, falling to 0 across a hyphen or dash (BLADE_DASH_EASE).
 * Words without one never measure anything, so they draw exactly as before */
function bladeOverDash(c: CanvasRenderingContext2D, text: string, u: number, size: number) {
  if (!DASHES.test(text)) return 1;
  const m = BLADE_DASH_EASE * size;
  const step = (a: number, b: number, v: number) => {
    const k = clamp01((v - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  let k = 1;
  for (let j = 0; j < text.length; j++) {
    if (!DASHES.test(text[j])) continue;
    const x0 = c.measureText(text.slice(0, j)).width;
    const x1 = c.measureText(text.slice(0, j + 1)).width;
    k = Math.min(k, 1 - step(x0 - m, x0 + m, u) * (1 - step(x1 - m, x1 + m, u)));
  }
  return k;
}

/**
 * The sing-along's bouncing ball (No. 16; the 1920s "follow the bouncing ball"):
 * a small bright ball that hops onto each word exactly at the word's start
 * time, arcing from the previous word's centre to the next word's centre,
 * squashing a little as it lands, and resting on top of the word between hops.
 * It rides above the tallest letters (and the rows of a sing-along line are set
 * wider apart to make room), hops in from the left onto the first word, and
 * fades out once the last word is sung. At a row break it never flies back
 * across the letters: it hops off the end of the row, fading, and hops in from
 * the left onto the next row's first word, low, in the gap between the rows.
 * A pure function of t: frames render in parallel workers, so there is no
 * per-frame state.
 */
const BALL = {
  /** radius, as a fraction of the type size */
  r: 0.125,
  /** the gap between the tallest letter and the resting ball, as a fraction of the type size */
  gap: 0.1,
  /** a hop's length in seconds: this fraction of the time between the two words' starts, within [min, max] */
  hopShare: 0.62,
  hopMin: 0.1,
  hopMax: 0.36,
  /** a hop's height in type sizes: base + distance / (size * per), at most max */
  hBase: 0.26,
  hPer: 10,
  hMax: 0.46,
  /** a row break's hop off the row and onto the next (type sizes across, and high) */
  breakAcross: 0.9,
  breakHigh: 0.14,
  /** the hop in onto the first word (seconds) and the fade after the last word */
  hopIn: 0.3,
  fadeOut: 0.2,
};

function bouncingBall(c: CanvasRenderingContext2D, t: number, lay: Laid, ax: number, ay: number, align: string, fade: number) {
  const { line, rows, size } = lay;
  const words = line.words;
  const n = words.length;
  if (!n || fade <= 0) return;
  const first = words[0].t0;
  const lw = words[n - 1];
  const end = Math.max(lw.t1 ?? lw.t0 + 0.3, lw.t0 + 0.25);
  if (t < first - BALL.hopIn || t > end + BALL.fadeOut) return;
  const R = size * BALL.r;
  // the floor: above the tallest letter of the face (the font is already set by drawLine)
  const floor = c.measureText('dhklbfI').actualBoundingBoxAscent + size * BALL.gap;
  // where the ball lands on each word: its centre, on top of its row (y is the ball's bottom)
  const spot: { x: number; y: number; row: number }[] = [];
  rows.forEach((row, j) => {
    const rx = align === 'center' ? ax - row.width / 2 : align === 'left' ? ax : ax - row.width;
    for (const rw of row.words) spot[rw.i] = { x: rx + rw.x + rw.w / 2, y: ay + row.y - floor, row: j };
  });
  const from = (i: number) => (i > 0 ? spot[i - 1] : { x: spot[0].x - size * 1.3, y: spot[0].y, row: 0 });
  const arc = (A: { x: number; y: number }, B: { x: number; y: number }, p: number, hop: number) => {
    const y = A.y + (B.y - A.y) * p - hop * 4 * p * (1 - p);
    const vy = Math.abs(B.y - A.y - hop * 4 * (1 - 2 * p)) / (hop * 4 + Math.abs(B.y - A.y));
    return { x: A.x + (B.x - A.x) * p, y, s: 1 + 0.22 * vy * vy };
  };
  const hopLen = (i: number) => {
    if (i === 0) return BALL.hopIn;
    const gap = words[i].t0 - words[i - 1].t0;
    return Math.min(gap, Math.max(BALL.hopMin, Math.min(BALL.hopMax, gap * BALL.hopShare)));
  };
  let cur = -1;
  for (let i = 0; i < n; i++) if (t >= words[i].t0) cur = i;
  let bx: number;
  let by: number;
  let sx = 1;
  let sy = 1;
  let blink = 1;
  const next = cur + 1;
  if (next < n && t >= words[next].t0 - hopLen(next)) {
    // in flight to the next word: level speed across, a parabola up and down, stretched as it falls
    const A = from(next);
    const B = spot[next];
    const H = hopLen(next);
    const p = clamp01((t - (words[next].t0 - H)) / H);
    let f: ReturnType<typeof arc>;
    if (next > 0 && B.row !== A.row) {
      // a row break: off the end of this row (fading), then in from the left onto the next row, low
      const off = { x: A.x + size * BALL.breakAcross, y: A.y };
      const on = { x: B.x - size * BALL.breakAcross, y: B.y };
      f = p < 0.5 ? arc(A, off, p * 2, size * BALL.hBase) : arc(on, B, p * 2 - 1, size * BALL.breakHigh);
      blink = p < 0.5 ? 1 - seg(p, 0.2, 0.5) : seg(p, 0.5, 0.75);
    } else {
      f = arc(A, B, p, size * Math.min(BALL.hMax, BALL.hBase + Math.abs(B.x - A.x) / (size * BALL.hPer)));
    }
    bx = f.x;
    by = f.y;
    sy = f.s;
    sx = 1 / sy;
  } else {
    // resting on the current word: a squash on landing, then a small settle if there's time before the next hop
    const S = spot[cur];
    const age = t - words[cur].t0;
    const sq = Math.exp(-age / 0.045);
    sx = 1 + 0.42 * sq;
    sy = 1 - 0.34 * sq;
    bx = S.x;
    by = S.y;
    const rest = next < n ? words[next].t0 - hopLen(next) - words[cur].t0 : Infinity;
    if (rest > 0.34) by -= size * 0.07 * Math.sin(Math.PI * seg(age, 0.07, 0.25));
  }
  const alpha = blink * fade * seg(t, first - BALL.hopIn, first - BALL.hopIn + 0.12) * (1 - seg(t, end, end + BALL.fadeOut));
  if (alpha <= 0) return;
  const cy = by - R * sy;
  c.save();
  c.globalAlpha = alpha;
  // a soft halo of its own light on the black glass (drawn on the hud: no bloom)
  const hg = c.createRadialGradient(bx, cy, R * 0.6, bx, cy, R * 2.6);
  hg.addColorStop(0, 'rgba(255,240,205,0.22)');
  hg.addColorStop(1, 'rgba(255,240,205,0)');
  c.fillStyle = hg;
  c.fillRect(bx - R * 2.6, cy - R * 2.6, R * 5.2, R * 5.2);
  c.translate(bx, cy);
  c.scale(sx, sy);
  const bg = c.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.08, 0, 0, R);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.55, '#FFF4D8');
  bg.addColorStop(1, '#E6CC84');
  c.fillStyle = bg;
  c.beginPath();
  c.arc(0, 0, R, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function findWord(rows: Laid['rows'], i: number, ax: number, ay: number, align: string) {
  for (const row of rows) {
    const rx = align === 'center' ? ax - row.width / 2 : align === 'left' ? ax : ax - row.width;
    for (const rw of row.words) if (rw.i === i) return { x: rx + rw.x, y: ay + row.y, w: rw.w };
  }
  return null;
}

/**
 * No. 17's neon lyric: every word is bent glass. Before it's sung it hangs on
 * the backer as an unlit tube (white and gold tubes are phosphor-coated, so
 * they read milky when off); on its first sung moment it strikes with a quick
 * stutter (on, off, on, dim, on: a cold tube catching), then burns steady: the
 * gas colour through the glass, a white-hot core, the light thrown on the wet
 * backer around it, and its halo in the bloom overlay. A sign animates by
 * switching, so there is no sweep and nothing in between. When the line
 * leaves, the tubes cut out with one flicker and the glass fades. The letters
 * are the hairline of Big Shoulders (the `tube` font) stroked round: one tube
 * per stroke, rounded ends, like a glass-bender's block caps.
 */
const TUBE = {
  /** type size (× the base, like display's 1.28) and line spacing (× the size) */
  size: 1.3,
  lead: 1.16,
  /** the tube's width round the hairline (fraction of the type size); the hairline itself is the white-hot core */
  w: 0.062,
  /** a glint along the top of the glass (offset, fraction of the tube width) and its strength */
  glint: 0.16,
  glintA: 0.22,
  /**
   * the strike: [seconds after the word starts, brightness]; each word stretches it a little (×0.8–1.2).
   * The lyrics draw once per frame, so each step lasts about a frame at 30 fps (shorter steps can fall
   * between frames and the word would just switch on)
   */
  stutter: [[-0.02, 1], [0.035, 0.12], [0.07, 0.9], [0.105, 0.25], [0.14, 1]] as [number, number][],
  /** a word just struck burns a little hot, easing to steady over this long */
  surge: 0.18,
  /** the light thrown on the backer: blur (type sizes) and strength */
  spill: 0.42,
  spillA: 0.5,
  /** the halo in the bloom overlay: width (× the tube) and strength (a word just struck burns hotter) */
  halo: 1.3,
  haloA: 0.34,
  /** the line leaving: [fraction of the exit, brightness] (one flicker, then dark) */
  cutout: [[0, 1], [0.08, 0.15], [0.13, 0.7], [0.19, 0]] as [number, number][],
};

function stepLevel(steps: [number, number][], x: number, stretch = 1) {
  let L = 0;
  for (const [at, l] of steps) if (x >= at * stretch) L = l;
  return L;
}

function tubeWord(
  c: CanvasRenderingContext2D,
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  pal: Palette,
  age: number,
  seed: number,
  outP: number,
  a: number,
  quiet: boolean,
  /** the halo's strength against the glass's (a tube on a fading backer's layer: the backer's strength) */
  gk = 1,
) {
  const tw = size * TUBE.w;
  const L = (age < TUBE.stutter[0][0] ? 0 : stepLevel(TUBE.stutter, age, 0.8 + 0.4 * hash(seed))) * (outP > 0 ? stepLevel(TUBE.cutout, outP) : 1);
  const surge = 1 + 1.4 * Math.exp(-Math.max(0, age - 0.14) / TUBE.surge);
  // (the tube's round pen is set inside each context's own save(): it was set before it, so the HUD and the glow layer
  // kept round caps and joins for the page's life, and a later stroke that set no pen of its own, the backer's rim,
  // was drawn by where its page had started. Every stroke of the neon and enamel grounds now sets its own: `rimPen`)
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.globalAlpha = a;
  // the glass, lit or not: a round tube with a glint along its top (unlit: UNSUNG's ink)
  c.strokeStyle = unsung(pal).ink;
  c.lineWidth = tw;
  c.strokeText(text, x, y);
  c.globalAlpha = a * TUBE.glintA;
  c.fillStyle = '#F0F4FC';
  c.fillText(text, x - tw * 0.08, y - tw * TUBE.glint);
  if (L > 0) {
    // the light it throws on the wet backer
    c.save();
    c.globalAlpha = a * L * TUBE.spillA * (quiet ? 0.6 : 1);
    c.shadowColor = pal.glow;
    c.shadowBlur = size * TUBE.spill;
    c.strokeStyle = pal.lit;
    c.lineWidth = tw;
    c.strokeText(text, x, y);
    c.restore();
    // the gas through the glass, and the white-hot core inside it
    c.globalAlpha = a * L;
    c.strokeStyle = pal.lit;
    c.lineWidth = tw;
    c.strokeText(text, x, y);
    c.fillStyle = pal.hot;
    c.fillText(text, x, y);
    // the halo, bloomed by the renderer
    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.globalAlpha = Math.min(1, a * L * TUBE.haloA * surge * (quiet ? 0.5 : 1)) * gk;
    g.strokeStyle = pal.glow;
    g.lineWidth = tw * TUBE.halo;
    g.strokeText(text, x, y);
    g.restore();
  }
  c.restore();
}

/**
 * The pen No. 17's grounds (the neon backer, the enamel plate) stroke their rims with, set by each ground inside its own
 * save(): round caps and joins on the HUD; butt and miter on a fading panel's own layer, as `firedLayer` hands it over.
 * These are the pens those strokes had in every frame of a running render (the tube's pen used to leak onto the HUD and
 * No. 17 pinned it there, `pinHudPen` in heroes/ld-night.ts; the layer is reset for each frame), so no frame changes, and
 * none depends any longer on what its page drew before it.
 */
function rimPen(cin: Cinema, c: CanvasRenderingContext2D) {
  const onHud = c === cin.hud;
  c.lineCap = onHud ? 'round' : 'butt';
  c.lineJoin = onHud ? 'round' : 'miter';
}

/**
 * The neon lyric's ground: the sign's backer, a sheet of steel painted
 * blue-black, wet. Bolted at the corners, a light catch along its top edge,
 * a dull sheen across it, beads of rain that catch the tubes' colour, and a
 * few rivulets running down it (a pure function of t). Its size follows the
 * words, like every card.
 */
const BACKER = {
  padX: 46,
  padY: 30,
  radius: 4,
  /** the bolts' inset from the corners and their radius */
  bolt: 12,
  boltR: 3.2,
  paint: ['#15171C', '#0B0C10'],
  /** beads per 10,000 px² (at 1080p), rivulets per 100 px of width, and their speed (px/s) */
  beads: 1.3,
  rivulets: 0.9,
  runSpeed: 70,
};

function neonBacker(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number, t: number, pal: Palette, c: CanvasRenderingContext2D = cin.hud) {
  const k = Math.min(cin.W, cin.H) / 1080;
  const pw = textW + 2 * BACKER.padX * k;
  const ph = h + 2 * BACKER.padY * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  const y0 = cy - ph / 2;
  const seed = Math.round(pw * 5 + ph * 11);
  fitGround('neon', [x0, y0, x0 + pw, y0 + ph], [x0 + 2 * k, y0 + 2 * k, x0 + pw - 2 * k, y0 + ph - 2 * k]);
  c.save();
  c.globalAlpha = a;
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 24 * k;
  c.shadowOffsetY = 6 * k;
  c.beginPath();
  c.roundRect(x0, y0, pw, ph, BACKER.radius * k);
  const pg = c.createLinearGradient(0, y0, 0, y0 + ph);
  pg.addColorStop(0, BACKER.paint[0]);
  pg.addColorStop(1, BACKER.paint[1]);
  c.fillStyle = pg;
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  c.save();
  c.clip();
  // a dull wet sheen across the paint
  c.save();
  c.translate(x0 + pw * 0.3, y0 + ph / 2);
  c.rotate(-0.5);
  const sh = c.createLinearGradient(-pw * 0.25, 0, pw * 0.25, 0);
  sh.addColorStop(0, 'rgba(200,215,240,0)');
  sh.addColorStop(0.5, 'rgba(200,215,240,0.045)');
  sh.addColorStop(1, 'rgba(200,215,240,0)');
  c.fillStyle = sh;
  c.fillRect(-pw * 0.25, -pw, pw * 0.5, pw * 2);
  c.restore();
  // rivulets: a bead running down, leaving a wet trail that catches the light
  const nr = Math.max(2, Math.round((pw / (100 * k)) * BACKER.rivulets));
  for (let j = 0; j < nr; j++) {
    const rx = x0 + (0.04 + 0.92 * ihash(seed + j * 13)) * pw;
    const len = (0.35 + 0.5 * ihash(seed + j * 13 + 1)) * ph;
    const period = (ph + len) / (BACKER.runSpeed * k * (0.6 + 0.8 * ihash(seed + j * 13 + 2)));
    const ph0 = ihash(seed + j * 13 + 3) * period;
    const head = y0 + (((t + ph0) % period) / period) * (ph + len);
    const tg = c.createLinearGradient(0, head - len, 0, head);
    tg.addColorStop(0, 'rgba(210,222,245,0)');
    tg.addColorStop(1, 'rgba(210,222,245,0.10)');
    c.fillStyle = tg;
    c.fillRect(rx - 0.8 * k, head - len, 1.6 * k, len);
    c.fillStyle = pal.glow;
    c.globalAlpha = a * 0.55;
    c.beginPath();
    c.ellipse(rx, head, 1.7 * k, 2.4 * k, 0, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = a;
  }
  // beads of rain: a dark lens with a point of the sign's colour in it
  const nb = Math.round(((pw * ph) / (10000 * k * k)) * BACKER.beads);
  for (let j = 0; j < nb; j++) {
    const bx = x0 + ihash(seed + j * 7 + 101) * pw;
    const by = y0 + ihash(seed + j * 7 + 102) * ph;
    const br = (0.9 + 1.7 * ihash(seed + j * 7 + 103)) * k;
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath();
    c.arc(bx, by + br * 0.25, br, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = pal.glow;
    c.globalAlpha = a * (0.25 + 0.4 * ihash(seed + j * 7 + 104));
    c.beginPath();
    c.arc(bx - br * 0.3, by - br * 0.3, br * 0.42, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = a;
  }
  c.restore();
  // the rim: a light catch along the top edge, the bottom edge in shadow
  rimPen(cin, c);
  c.lineWidth = 1.2 * k;
  c.strokeStyle = 'rgba(190,205,230,0.16)';
  c.beginPath();
  c.moveTo(x0 + BACKER.radius * k, y0 + 0.6 * k);
  c.lineTo(x0 + pw - BACKER.radius * k, y0 + 0.6 * k);
  c.stroke();
  c.strokeStyle = 'rgba(0,0,0,0.5)';
  c.beginPath();
  c.roundRect(x0 + 0.5 * k, y0 + 0.5 * k, pw - k, ph - k, BACKER.radius * k);
  c.stroke();
  // the bolts
  const bi = BACKER.bolt * k;
  for (const [px, py] of [[x0 + bi, y0 + bi], [x0 + pw - bi, y0 + bi], [x0 + bi, y0 + ph - bi], [x0 + pw - bi, y0 + ph - bi]]) {
    const bg = c.createRadialGradient(px - 1 * k, py - 1 * k, 0.3 * k, px, py, BACKER.boltR * k);
    bg.addColorStop(0, '#5A606C');
    bg.addColorStop(1, '#1A1C22');
    c.fillStyle = bg;
    c.beginPath();
    c.arc(px, py, BACKER.boltR * k, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/**
 * The enamel lyric's ground (No. 17's narrator, spoken): a porcelain enamel
 * plate, the honest medium beside the neon. Cream vitreous enamel fired over
 * iron, glossy (a work lamp's hot spot above, a specular band across), an ink
 * keyline inset, bolt holes near the corners with the enamel chipped round
 * them to black iron and rust bleeding down, a chip or two on the edge. The
 * letters are the sign-painter's caps (Big Shoulders), black ink.
 */
const PLATE = {
  padX: 56,
  padY: 34,
  radius: 14,
  /** the ink keyline's inset and width */
  keyline: 9,
  keyW: 2.6,
  /** the bolt holes' inset from the corners, and radius */
  hole: 21,
  holeR: 4.2,
  enamel: ['#F3EFE6', '#E2DCCF'],
  ink: '#16171A',
  iron: '#1D1E22',
  rust: 'rgba(110,58,30,0.42)',
};

function enamelChip(c: CanvasRenderingContext2D, px: number, py: number, r: number, seed: number) {
  c.beginPath();
  const n = 9;
  for (let j = 0; j <= n; j++) {
    const ang = (j / n) * Math.PI * 2;
    const rr = r * (0.7 + 0.6 * ihash(seed + (j % n)));
    const qx = px + Math.cos(ang) * rr;
    const qy = py + Math.sin(ang) * rr;
    if (j === 0) c.moveTo(qx, qy);
    else c.lineTo(qx, qy);
  }
  c.closePath();
}

function enamelPlate(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number, c: CanvasRenderingContext2D = cin.hud) {
  const k = Math.min(cin.W, cin.H) / 1080;
  const pw = textW + 2 * PLATE.padX * k;
  const ph = h + 2 * PLATE.padY * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  const y0 = cy - ph / 2;
  const r = PLATE.radius * k;
  const seed = Math.round(pw * 3 + ph * 19);
  const kin = (PLATE.keyline + PLATE.keyW) * k;
  fitGround('enamel', [x0, y0, x0 + pw, y0 + ph], [x0 + kin, y0 + kin, x0 + pw - kin, y0 + ph - kin]);
  c.save();
  c.globalAlpha = a;
  c.shadowColor = 'rgba(0,0,0,0.55)';
  c.shadowBlur = 22 * k;
  c.shadowOffsetY = 6 * k;
  c.beginPath();
  c.roundRect(x0, y0, pw, ph, r);
  const eg = c.createLinearGradient(0, y0, 0, y0 + ph);
  eg.addColorStop(0, PLATE.enamel[0]);
  eg.addColorStop(1, PLATE.enamel[1]);
  c.fillStyle = eg;
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  c.save();
  c.clip();
  // the work lamp's hot spot from above, and the glaze's specular band
  const lg = c.createRadialGradient(cx, y0 - ph * 0.2, 0, cx, y0 - ph * 0.2, pw * 0.55);
  lg.addColorStop(0, 'rgba(255,236,205,0.30)');
  lg.addColorStop(1, 'rgba(255,236,205,0)');
  c.fillStyle = lg;
  c.fillRect(x0, y0, pw, ph);
  c.save();
  c.translate(x0 + pw * 0.68, y0 + ph / 2);
  c.rotate(-0.35);
  const sp = c.createLinearGradient(-ph * 0.3, 0, ph * 0.3, 0);
  sp.addColorStop(0, 'rgba(255,255,255,0)');
  sp.addColorStop(0.5, 'rgba(255,255,255,0.22)');
  sp.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = sp;
  c.fillRect(-ph * 0.3, -pw, ph * 0.6, pw * 2);
  c.restore();
  // a chip or two on the edge, to the iron
  for (let j = 0; j < 2; j++) {
    const side = ihash(seed + j * 5);
    const along = 0.15 + 0.7 * ihash(seed + j * 5 + 1);
    const px = side < 0.5 ? x0 + along * pw : side < 0.75 ? x0 : x0 + pw;
    const py = side < 0.25 ? y0 : side < 0.5 ? y0 + ph : y0 + along * ph;
    c.fillStyle = PLATE.iron;
    enamelChip(c, px, py, (3 + 4 * ihash(seed + j * 5 + 2)) * k, seed + j * 31);
    c.fill();
  }
  c.restore();
  // the keyline
  const ki = PLATE.keyline * k;
  rimPen(cin, c);
  c.strokeStyle = PLATE.ink;
  c.lineWidth = PLATE.keyW * k;
  c.beginPath();
  c.roundRect(x0 + ki, y0 + ki, pw - 2 * ki, ph - 2 * ki, Math.max(1, r - ki * 0.7));
  c.stroke();
  // the bolt holes: enamel chipped round each to the iron, rust bleeding down
  const hi = PLATE.hole * k;
  [[x0 + hi, y0 + hi], [x0 + pw - hi, y0 + hi], [x0 + hi, y0 + ph - hi], [x0 + pw - hi, y0 + ph - hi]].forEach(([px, py], j) => {
    const rl = (10 + 16 * ihash(seed + j * 11 + 40)) * k;
    const rg = c.createLinearGradient(0, py, 0, py + rl);
    rg.addColorStop(0, PLATE.rust);
    rg.addColorStop(1, 'rgba(110,58,30,0)');
    c.fillStyle = rg;
    c.fillRect(px - 2.2 * k, py, 4.4 * k, rl);
    c.fillStyle = PLATE.iron;
    enamelChip(c, px, py, PLATE.holeR * k * (1.5 + 0.6 * ihash(seed + j * 11 + 41)), seed + j * 11 + 42);
    c.fill();
    c.fillStyle = '#050506';
    c.beginPath();
    c.arc(px, py, PLATE.holeR * k * 0.7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(200,200,205,0.35)';
    c.beginPath();
    c.arc(px - PLATE.holeR * k * 0.2, py - PLATE.holeR * k * 0.25, PLATE.holeR * k * 0.25, 0, Math.PI * 2);
    c.fill();
  });
  c.restore();
}

// ---------------------------------------------------------------- the staged songs' painted boards
/**
 * THE PAINTED BOARD (themes 'placard', 'placardTeal', 'placardRed'; font 'clarendon'): a sheet of scenery plywood, like
 * the signs round the performers (show/numbers/flats.hpp): the sawn edge left cream, a brush-drawn ink outline that
 * wavers a little, flat poster paint with its weave and brush hatching, a thin rule inside. The letters are the
 * sign-painter's Clarendon; as a word is sung it's repainted in the bright colour, wet at the sweep's edge. No light
 * line, split, bloom or cursor: it's paint.
 */
const BOARD = {
  /** type size (× the base) and row pitch (× the type size) */
  size: 0.94,
  lead: 1.2,
  /** the board's padding round the words (px at 1080) */
  padX: 54,
  padY: 27,
  /** from the outside in: the sawn edge, the brush outline, the gap and the thin rule */
  edge: 6,
  ink: 4.6,
  gap: 5,
  rule: 1.6,
  /** how far the outline's brush wavers, and the length of one waver */
  waver: 1.1,
  wave: 46,
  wood: '#F3E4C2',
  line: '#2A1C1A',
  paint: {
    placard: { fill: ['#F8EDD3', '#EBDCB8'], rule: 'rgba(176,42,32,0.75)', hatch: 'rgba(120,84,48,0.07)' },
    placardTeal: { fill: ['#2A6E6F', '#1F595B'], rule: 'rgba(255,217,120,0.7)', hatch: 'rgba(8,30,30,0.13)' },
    placardRed: { fill: ['#AC3A2E', '#8E2A21'], rule: 'rgba(255,224,138,0.7)', hatch: 'rgba(50,6,4,0.13)' },
  } as Record<string, { fill: [string, string]; rule: string; hatch: string }>,
  /** the quiz show's printed cards: rounded corners, a cream rim round the ink, a thin rule inside */
  card: {
    quiz: { fill: ['#FFF8E6', '#F5E8CA'], line: '#1C2228', rule: '#E8622C' },
    quizNight: { fill: ['#212329', '#131418'], line: '#0B0C0F', rule: '#C99A3C' },
    quizGold: { fill: ['#FFDC5E', '#F8BE3C'], line: '#1C2228', rule: '#C22F2A' },
    gods: { fill: ['#511748', '#360D31'], line: '#1B0617', rule: '#E8A53A' },
    godsGold: { fill: ['#FFD968', '#F7BB3E'], line: '#4A1028', rule: '#D23A5E' },
    godsCold: { fill: ['#122347', '#0A142C'], line: '#040914', rule: '#4FA6E8' },
    tag: { fill: ['#27336B', '#1A2350'], line: '#0C1230', rule: '#E9A43C', cut: 30 },
    tagGrown: { fill: ['#0F2A63', '#0A1B45'], line: '#040A1E', rule: '#4E96F0', cut: 30 },
  } as Record<string, PrintedCard>,
  cardRim: 7,
  cardInk: 5,
  cardRound: 26,
};

function paintedBoard(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number, pal: Palette, c: CanvasRenderingContext2D = cin.hud) {
  const k = Math.min(cin.W, cin.H) / 1080;
  const pw = textW + 2 * BOARD.padX * k;
  const ph = h + 2 * BOARD.padY * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  const y0 = cy - ph / 2;
  const card = BOARD.card[THEME_OF.get(pal) ?? ''];
  if (card) return printedCard(c, k, x0, y0, pw, ph, a, card);
  const paint = BOARD.paint[THEME_OF.get(pal) ?? 'placard'];
  const inner = (BOARD.edge + BOARD.ink + BOARD.gap) * k;
  fitGround('placard', [x0, y0, x0 + pw, y0 + ph], [x0 + inner, y0 + inner, x0 + pw - inner, y0 + ph - inner]);
  // a brushed rectangle: each side wavers by its distance along the board, so easing the size never makes it boil
  const outline = (d: number, amp: number, phase: number) => {
    const l = x0 + d;
    const r = x0 + pw - d;
    const t = y0 + d;
    const b = y0 + ph - d;
    const n = Math.max(2, Math.ceil((r - l) / (12 * k)));
    const w = (s: number, q: number) => amp * k * (0.6 * Math.sin((s / (BOARD.wave * k)) * 1.0 + q + phase) + 0.4 * Math.sin((s / (BOARD.wave * k)) * 2.3 + q * 2.1 + phase));
    c.beginPath();
    for (let j = 0; j <= n; j++) {
      const s = ((r - l) * j) / n;
      c.lineTo(l + s, t + w(s - pw / 2, 1));
    }
    for (let j = 0; j <= n; j++) {
      const s = ((r - l) * j) / n;
      c.lineTo(r - s, b + w(s - pw / 2, 4));
    }
    c.closePath();
  };
  c.save();
  c.globalAlpha = a;
  c.lineJoin = 'round';
  // the sawn sheet and its shadow on the scene behind
  c.shadowColor = 'rgba(12,5,4,0.55)';
  c.shadowBlur = 20 * k;
  c.shadowOffsetY = 7 * k;
  outline(0, 0.5, 0);
  c.fillStyle = BOARD.wood;
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  // the thickness of the ply along the foot
  c.fillStyle = 'rgba(146,104,62,0.55)';
  c.fillRect(x0 + 1.5 * k, y0 + ph - 2.2 * k, pw - 3 * k, 2.2 * k);
  // the paint
  const e = BOARD.edge * k;
  outline(e, BOARD.waver, 0);
  const bg = c.createLinearGradient(0, y0, 0, y0 + ph);
  bg.addColorStop(0, paint.fill[0]);
  bg.addColorStop(1, paint.fill[1]);
  c.fillStyle = bg;
  c.fill();
  c.save();
  c.clip();
  // brush hatching, slanted like the scenery's (anchored to the board's middle)
  c.strokeStyle = paint.hatch;
  c.lineWidth = 2.4 * k;
  const step = 9 * k;
  const reach = Math.ceil((pw / 2 + ph) / step);
  c.beginPath();
  for (let j = -reach; j <= reach; j++) {
    const hx = cx + j * step;
    c.moveTo(hx, y0 + ph);
    c.lineTo(hx + ph * 0.5, y0);
  }
  c.stroke();
  // the lamps catch the top of it
  const sh = c.createLinearGradient(0, y0, 0, y0 + ph * 0.6);
  sh.addColorStop(0, 'rgba(255,240,205,0.12)');
  sh.addColorStop(1, 'rgba(255,240,205,0)');
  c.fillStyle = sh;
  c.fillRect(x0, y0, pw, ph);
  c.restore();
  outline(e + (BOARD.ink * k) / 2, BOARD.waver, 0);
  c.strokeStyle = BOARD.line;
  c.lineWidth = BOARD.ink * k;
  c.stroke();
  const ri = inner + (BOARD.rule * k) / 2;
  c.strokeStyle = paint.rule;
  c.lineWidth = BOARD.rule * k;
  c.strokeRect(x0 + ri, y0 + ri, pw - 2 * ri, ph - 2 * ri);
  c.restore();
}

/** a printed card's colours; `cut` (px at 1080): a luggage label's cut corners at the top, instead of round ones */
type PrintedCard = { fill: [string, string]; line: string; rule: string; cut?: number };

/** one of No. 09's studio cards: a cream rim, an ink line, flat colour and a thin rule, like every label on its set */
function printedCard(c: CanvasRenderingContext2D, k: number, x0: number, y0: number, pw: number, ph: number, a: number, card: PrintedCard) {
  const rim = BOARD.cardRim * k;
  const ink = BOARD.cardInk * k;
  const round = Math.min(BOARD.cardRound * k, ph * 0.32);
  const inner = rim + ink + 6 * k;
  fitGround('placard', [x0, y0, x0 + pw, y0 + ph], [x0 + inner, y0 + inner, x0 + pw - inner, y0 + ph - inner]);
  const box = (d: number) => {
    c.beginPath();
    if (!card.cut) return c.roundRect(x0 + d, y0 + d, pw - 2 * d, ph - 2 * d, Math.max(2 * k, round - d));
    // a luggage label: the top corners cut at 45 degrees (each inset line keeps its distance), every corner a little worn
    const q = card.cut * k - d * 0.586;
    const [l, t, r, b] = [x0 + d, y0 + d, x0 + pw - d, y0 + ph - d];
    const worn = Math.max(1.5 * k, 8 * k - d * 0.6);
    c.moveTo((l + r) / 2, t);
    for (const [px, py, nx, ny] of [[r - q, t, r, t + q], [r, t + q, r, b], [r, b, l, b], [l, b, l, t + q], [l, t + q, l + q, t], [l + q, t, r, t]] as const) c.arcTo(px, py, nx, ny, worn);
    c.closePath();
  };
  c.save();
  c.globalAlpha = a;
  c.shadowColor = 'rgba(4,10,14,0.55)';
  c.shadowBlur = 22 * k;
  c.shadowOffsetY = 7 * k;
  box(0);
  c.fillStyle = '#FBF1DA';
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  box(rim);
  c.fillStyle = card.line;
  c.fill();
  box(rim + ink);
  const bg = c.createLinearGradient(0, y0, 0, y0 + ph);
  bg.addColorStop(0, card.fill[0]);
  bg.addColorStop(1, card.fill[1]);
  c.fillStyle = bg;
  c.fill();
  box(inner + 1.2 * k);
  c.strokeStyle = card.rule;
  c.lineWidth = 2.2 * k;
  c.stroke();
  c.restore();
}

// ---------------------------------------------------------------- No. 14's engraved label
/**
 * THE ENGRAVED LABEL (No. 14's engineer, sung; theme 'traffolyte', font 'plate'): a strip of traffolyte, the
 * two-layer engraving plastic of a 1950s control room's labels (the room's SPEED, NARROW MARGINS, SPARK DISPLAY
 * plates: pc-room.ts plateCanvas), black on top and white underneath. The words are cut through the black to the
 * white core in the engraver's condensed caps, each letter with its cut's shadow under it; the edge is bevelled, so a
 * hairline of the white core shows all round; faint machining marks run along it, and a chrome screw holds each end.
 * As a word is sung, lamp light fills its letters from behind, left to right (the karaoke sweep): warm white, hot at
 * the sweep's edge, an amber halo in the bloom and a little spill on the black, surging as it strikes and then
 * staying lit, as the room's lamps do. No light line, chromatic split, pop, blur or cursor: the label is the medium.
 * Its size follows the words like every panel; its letters come and go with it (panelInk).
 */
const LABEL = {
  /** type size (× the base, like display's 1.28) and row pitch (× the type size) */
  size: 1.16,
  lead: 1.08,
  /** the strip's padding round the words (px at 1080); the ends leave room for the screws */
  padX: 72,
  padY: 24,
  radius: 4,
  /** the bevel: the white core's hairline round the edge (its inset and width) */
  bevel: 3.4,
  bevelW: 1.5,
  /** the screws: each one's centre in from its end of the strip, and its head's radius */
  screw: 34,
  screwR: 9.5,
  black: ['#1D1B19', '#0C0B0A'],
  core: 'rgba(236,232,220,0.55)',
  /** the engraving's cut shadow under each letter (fraction of the type size) */
  cut: 0.035,
  /** the lamp light: its spill on the black round the lit letters (blur in type sizes, strength), its halo in the
   * bloom overlay (strength), and the surge as a word strikes (extra strength, easing over `surge` s) */
  spill: 0.3,
  spillA: 0.4,
  haloA: 0.26,
  surgeA: 0.55,
  surge: 0.22,
};

function traffolytePlate(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number, c: CanvasRenderingContext2D = cin.hud) {
  const k = Math.min(cin.W, cin.H) / 1080;
  const pw = textW + 2 * LABEL.padX * k;
  const ph = h + 2 * LABEL.padY * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  const y0 = cy - ph / 2;
  const r = LABEL.radius * k;
  const bi = (LABEL.bevel + LABEL.bevelW) * k;
  const seed = Math.round(pw * 3 + ph * 19);
  fitGround('traffolyte', [x0, y0, x0 + pw, y0 + ph], [x0 + bi, y0 + bi, x0 + pw - bi, y0 + ph - bi]);
  c.save();
  c.globalAlpha = a;
  // the strip, and its shadow on the panel it's screwed to
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 14 * k;
  c.shadowOffsetY = 4 * k;
  c.beginPath();
  c.roundRect(x0, y0, pw, ph, r);
  const bg = c.createLinearGradient(0, y0, 0, y0 + ph);
  bg.addColorStop(0, LABEL.black[0]);
  bg.addColorStop(1, LABEL.black[1]);
  c.fillStyle = bg;
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  c.save();
  c.clip();
  // faint machining marks along it (a pure function of its size) and a satin sheen from the room's light above
  for (let j = 0; j < 40; j++) {
    c.fillStyle = `rgba(255,255,255,${(0.012 + 0.02 * ihash(seed + j * 3)).toFixed(4)})`;
    c.fillRect(x0, y0 + ihash(seed + j * 3 + 1) * ph, pw, Math.max(1, k));
  }
  const sh = c.createLinearGradient(0, y0, 0, y0 + ph * 0.55);
  sh.addColorStop(0, 'rgba(255,255,255,0.07)');
  sh.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = sh;
  c.fillRect(x0, y0, pw, ph);
  c.restore();
  // the bevel: the white core shows as a hairline all round, and the top edge catches the light
  const bv = LABEL.bevel * k;
  c.strokeStyle = LABEL.core;
  c.lineWidth = LABEL.bevelW * k;
  c.beginPath();
  c.roundRect(x0 + bv, y0 + bv, pw - 2 * bv, ph - 2 * bv, Math.max(1, r - bv * 0.5));
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.12)';
  c.lineWidth = 1.2 * k;
  c.beginPath();
  c.moveTo(x0 + r, y0 + 0.6 * k);
  c.lineTo(x0 + pw - r, y0 + 0.6 * k);
  c.stroke();
  // the two screws: domed chrome heads in their countersinks, the slots at random angles
  const sr = LABEL.screwR * k;
  const sy = y0 + ph / 2;
  for (let j = 0; j < 2; j++) {
    const sx = j === 0 ? x0 + LABEL.screw * k : x0 + pw - LABEL.screw * k;
    c.fillStyle = 'rgba(0,0,0,0.7)';
    c.beginPath();
    c.arc(sx, sy + 0.8 * k, sr * 1.14, 0, Math.PI * 2);
    c.fill();
    const hg = c.createRadialGradient(sx - sr * 0.35, sy - sr * 0.4, sr * 0.1, sx, sy, sr);
    hg.addColorStop(0, '#E6E8EA');
    hg.addColorStop(0.55, '#9DA1A5');
    hg.addColorStop(1, '#45484B');
    c.fillStyle = hg;
    c.beginPath();
    c.arc(sx, sy, sr, 0, Math.PI * 2);
    c.fill();
    const ang = ihash(seed + j * 17 + 5) * Math.PI;
    c.strokeStyle = '#1C1D1E';
    c.lineWidth = Math.max(1.2, sr * 0.22);
    c.beginPath();
    c.moveTo(sx - Math.cos(ang) * sr * 0.78, sy - Math.sin(ang) * sr * 0.78);
    c.lineTo(sx + Math.cos(ang) * sr * 0.78, sy + Math.sin(ang) * sr * 0.78);
    c.stroke();
  }
  c.restore();
}

/** one word of an engraved label (LABEL): its cut and white core, and the lamp light filling it as it's sung */
function labelWord(
  c: CanvasRenderingContext2D,
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  w: number,
  size: number,
  pal: Palette,
  fill: number,
  age: number,
  cur: boolean,
  a: number,
  gk: number,
  quiet: boolean,
) {
  c.save();
  c.globalAlpha = a;
  // the cut: the engraving's wall in shadow under each letter, then the white core (UNSUNG)
  c.fillStyle = PAL.traffolyte.deep;
  c.fillText(text, x, y + size * LABEL.cut);
  c.fillStyle = unsung(pal).ink;
  c.fillText(text, x, y);
  // the word being sung: the lamp behind it warming, its letters not yet swept lifted a little (CURRENT_LIFT)
  if (cur && fill < 1 && !quiet) {
    c.globalAlpha = a * CURRENT_LIFT * 0.6;
    c.fillStyle = pal.lit;
    c.fillText(text, x, y);
    c.globalAlpha = a;
  }
  if (fill > 0) {
    const fw = (w + size * 0.1) * fill;
    const surge = Math.exp(-Math.max(0, age) / LABEL.surge);
    c.save();
    c.beginPath();
    c.rect(x - size, y - size * 1.3, fw + size, size * 1.9);
    c.clip();
    // the light it spills on the black round its letters
    const hs = c.getTransform().a;
    c.save();
    c.globalAlpha = Math.min(1, a * LABEL.spillA * (1 + surge) * (quiet ? 0.6 : 1));
    c.shadowColor = pal.glow;
    c.shadowBlur = size * LABEL.spill * hs;
    c.fillStyle = pal.lit;
    c.fillText(text, x, y);
    c.restore();
    // the letters lit: warm white, hot at the sweep's edge
    const edge = x + fw;
    const gr = c.createLinearGradient(edge - size * 1.6, 0, edge, 0);
    gr.addColorStop(0, pal.lit);
    gr.addColorStop(1, fill < 1 ? pal.hot : pal.lit);
    c.fillStyle = gr;
    c.fillText(text, x, y);
    c.restore();
    // its halo, bloomed by the renderer
    g.save();
    g.globalAlpha = Math.min(1, a * gk * (LABEL.haloA + LABEL.surgeA * surge) * (quiet ? 0.5 : 1));
    g.beginPath();
    g.rect(x - size, y - size * 1.3, fw + size, size * 1.9);
    g.clip();
    g.fillStyle = pal.glow;
    g.fillText(text, x, y);
    g.restore();
  }
  c.restore();
}

// ---------------------------------------------------------------- No. 18's flip cards
/**
 * THE FLIP CARD (No. 18's card stunt): every word is a two-sided card held up in
 * the stands. It shows its back (plain stock, the word's ghost printed tone on
 * tone so the line reads ahead) until the word is sung; then it flips face-out
 * about its horizontal axis, with a little overshoot past flat, and its sheen
 * runs down the face under the floodlights. Held by hand: each card sits a hair
 * off level and bobs. The face is flat stock and flat ink; nothing glows.
 */
const FLIP = {
  /** type size (× the base size) and row pitch (× the type size) */
  size: 1.12,
  lead: 1.5,
  /** extra word gap (× the type size), so neighbouring cards never touch */
  gap: 0.34,
  /** the card round its word: sides, above the cap height, below the baseline (× the type size) */
  padX: 0.15,
  padTop: 0.2,
  padBot: 0.21,
  corner: 0.04,
  /** the flip turns over this long before the word and lands this long after it (s): edge-on just
   * before the onset, so the word reads on the beat and the turn itself shows for about six frames */
  early: 0.12,
  land: 0.06,
  /** then it rocks past flat and settles: amplitude (rad), decay (s), rate (rad/s) */
  rock: 0.42,
  rockT: 0.09,
  rockW: 26,
  /** the sheen down the face as it lands (s, peak alpha) */
  sheen: 0.32,
  sheenA: 0.3,
  /** held by hand: max tilt (rad), bob (px at type size 56) and its rate (rad/s) */
  tilt: 0.02,
  bob: 0.9,
  bobRate: 1.6,
  /** the stock's shadow on what's behind it */
  shadowA: 0.5,
};

/** the card stock's fibre: a deterministic tile of faint light and dark specks, built once */
let stockTile: HTMLCanvasElement | null = null;
function stockCanvas() {
  if (stockTile) return stockTile;
  const n = 96;
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const v = ihash(i * 2246822519 + 41);
    const light = v > 0.5;
    const a = Math.pow(Math.abs(v - 0.5) * 2, 3) * 0.1;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = light ? 255 : 0;
    img.data[i * 4 + 3] = Math.round(a * 255);
  }
  g.putImageData(img, 0, 0);
  stockTile = cv;
  return cv;
}

function cardWord(c: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, size: number, pal: Palette, age: number, seed: number, a: number, t: number) {
  const capH = c.measureText('H').actualBoundingBoxAscent;
  const px = size * FLIP.padX;
  // the card: the word's advance and its optical band (the cap height; a CJK word's taller face) with their pads,
  // centred on the band and the word's ink (kit/lyricfit.ts)
  const [ba, bd] = bandOf(c, text);
  const ink = inkOf(c, text, x, y);
  const cw = w + px * 2;
  const ch = Math.max(capH, ba + bd) + size * (FLIP.padTop + FLIP.padBot);
  const cx = (ink[0] + ink[2]) / 2;
  const cy = y + (bd - ba) / 2;
  if (fitting()) {
    const card: FitBox = [cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2];
    fitCard({ kind: 'card', outer: card, inner: card, box: card }, { text, y, ink, band: [y - ba, y + bd], settled: age > FLIP.land + 0.3, rise: 0, textAlign: c.textAlign });
  }
  // the flip: back-out (θ = π) to face-out (θ = 0), eased through edge-on, then a rock past flat
  const p = seg(age, -FLIP.early, FLIP.land);
  const after = age - FLIP.land;
  const th = after > 0 ? -FLIP.rock * Math.exp(-after / FLIP.rockT) * Math.sin(FLIP.rockW * after) : Math.PI * (0.5 + 0.5 * Math.cos(Math.PI * p));
  const k = Math.cos(th);
  const face = k >= 0;
  const hk = Math.max(Math.abs(k), 0.035);
  const tilt = (ihash(seed * 7 + 3) - 0.5) * 2 * FLIP.tilt;
  const bob = Math.sin(t * FLIP.bobRate + seed * 1.7) * FLIP.bob * (size / 56);
  const r = size * FLIP.corner;
  c.save();
  c.globalAlpha = a;
  c.translate(cx, cy + bob);
  c.rotate(tilt);
  // the card's shadow, offset in screen space (unscaled, so a card mid-flip still sits on something)
  c.save();
  c.shadowColor = `rgba(0,0,0,${FLIP.shadowA})`;
  c.shadowBlur = size * 0.22;
  c.shadowOffsetY = size * 0.07;
  c.scale(1, hk);
  c.beginPath();
  c.roundRect(-cw / 2, -ch / 2, cw, ch, r);
  c.fillStyle = face ? pal.lit : pal.deep;
  c.fill();
  c.restore();
  c.scale(1, hk);
  c.beginPath();
  c.roundRect(-cw / 2, -ch / 2, cw, ch, r);
  c.save();
  c.clip();
  // the floodlights from above: the stock a touch lighter at the top, darker as it turns away
  const lg = c.createLinearGradient(0, -ch / 2, 0, ch / 2);
  lg.addColorStop(0, 'rgba(255,255,255,0.10)');
  lg.addColorStop(1, 'rgba(0,0,0,0.12)');
  c.fillStyle = lg;
  c.fillRect(-cw / 2, -ch / 2, cw, ch);
  c.globalAlpha = a * 0.9;
  const pat = c.createPattern(stockCanvas(), 'repeat');
  if (pat) {
    pat.setTransform(new DOMMatrix().translate(ihash(seed) * 96, ihash(seed + 1) * 96));
    c.fillStyle = pat;
    c.fillRect(-cw / 2, -ch / 2, cw, ch);
  }
  c.globalAlpha = a;
  // the printed word (the ghost on the back reads ahead; the face is solid ink)
  c.textBaseline = 'alphabetic';
  c.fillStyle = face ? pal.hot : unsung(pal).ink;
  c.fillText(text, x - cx, y - cy);
  // turned away from the lights mid-flip
  const away = 1 - Math.abs(k);
  if (away > 0.01) {
    c.fillStyle = `rgba(0,0,0,${(away * 0.55).toFixed(3)})`;
    c.fillRect(-cw / 2, -ch / 2, cw, ch);
  }
  // the sheen runs down the face as it lands
  if (face && age > 0 && age < FLIP.sheen) {
    const q = age / FLIP.sheen;
    const sy = -ch / 2 + ch * 1.4 * q - ch * 0.2;
    const sg = c.createLinearGradient(0, sy - ch * 0.35, 0, sy + ch * 0.35);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, `rgba(255,255,255,${(FLIP.sheenA * (1 - q)).toFixed(3)})`);
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sg;
    c.fillRect(-cw / 2, -ch / 2, cw, ch);
  }
  c.restore();
  // the cut edge: a hairline of bare stock along the top, brightest when the card is edge-on to us
  c.strokeStyle = pal.accent;
  c.globalAlpha = a * (0.35 + 0.5 * away);
  c.lineWidth = Math.max(1, size * 0.02) / hk;
  c.beginPath();
  c.moveTo(-cw / 2 + r, -ch / 2);
  c.lineTo(cw / 2 - r, -ch / 2);
  c.stroke();
  c.restore();
}

// ---------------------------------------------------------------- No. 19's needlework
/**
 * NEEDLEWORK ON LINEN TAPE (No. 19, the embroidered chronicle): each line sits on a
 * strip of unbleached linen tape pinned to the scene (frayed ends, two dressmaker's
 * pins, its shadow raked by the dawn from the left). Every word is first the
 * designer's brown ink drawing on the tape; as it's sung the needle travels along
 * it, left to right over the word's duration, and leaves it worked in thread:
 *   - stitchRed / stitchInk: stem stitch in wool (rows of short slanted stitches,
 *     each with its shade and its sheen, a little fuzz), madder or walnut;
 *   - goldwork: couched gold, pairs of twisted gilt threads held down by tiny
 *     silk stitches, a glint sweeping it as it lands;
 *   - sampler: cross stitch on the counted grid, the letters stepped by the grid.
 * The worked word casts a small shadow down-right (the light rakes from the left).
 * Each worked word is drawn once into an offscreen canvas and cached.
 */
const NEEDLE = {
  /** type size (× the base size) and row pitch (× the type size) */
  size: 1.16,
  lead: 1.3,
  /** a word is worked over its sung duration, within these bounds (s) */
  minDur: 0.2,
  maxDur: 0.9,
  /** stem stitch: stitch length and thread width (× the type size), slant (rad), advance along a row (× length) */
  len: 0.25,
  wid: 0.066,
  slant: -0.95,
  step: 0.5,
  /** couched gold: thread width and pair spacing (× the type size), couching interval (× the type size) */
  goldW: 0.05,
  goldGap: 0.115,
  couch: 0.34,
  /** the glint across a gold word as it lands (s) */
  glint: 0.45,
  /** cross stitch: the grid cell (× the type size) */
  cell: 0.068,
  /** the raking light: the worked word's shadow offset (× the type size) and alpha */
  shadowX: 0.02,
  shadowY: 0.028,
  shadowA: 0.3,
  /** the needle at the working edge: length (× the type size) */
  needle: 0.62,
  /** the tape round the text: padding (px at 1080) and the fray at each end */
  padX: 46,
  padY: 26,
  fray: 22,
};

type Worked = { cv: HTMLCanvasElement; sh: HTMLCanvasElement; m: number; asc: number };
const workedCache = new Map<string, Worked>();

/** short, deterministic per-index noise */
const nz = (i: number, s: number) => ihash(i * 7919 + s * 104729 + 17);

function stemStitches(g: CanvasRenderingContext2D, W: number, H: number, size: number, pal: Palette, seed: number) {
  const L = size * NEEDLE.len;
  const wd = size * NEEDLE.wid;
  const ux = Math.cos(NEEDLE.slant);
  const uy = Math.sin(NEEDLE.slant);
  g.lineCap = 'round';
  let n = 0;
  // rows run across the word; the stitches in a row overlap like a twisted rope
  for (let y = -L; y < H + L; y += wd * 1.05) {
    const off = nz(n++, seed) * L * NEEDLE.step;
    for (let x = -L + off; x < W + L; x += L * NEEDLE.step) {
      const j = nz(n++, seed);
      const l = L * (0.85 + 0.3 * j);
      const x1 = x + ux * l;
      const y1 = y + uy * l * 0.55;
      // the stitch's shade, its body and the sheen where the raking light catches the wool
      g.strokeStyle = pal.deep;
      g.lineWidth = wd * 1.45;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x1, y1);
      g.stroke();
      g.strokeStyle = pal.lit;
      g.globalAlpha = 0.85 + 0.15 * j;
      g.lineWidth = wd;
      g.beginPath();
      g.moveTo(x - wd * 0.15, y - wd * 0.2);
      g.lineTo(x1 - wd * 0.15, y1 - wd * 0.2);
      g.stroke();
      g.strokeStyle = pal.hot;
      g.globalAlpha = 0.35 + 0.35 * nz(n++, seed);
      g.lineWidth = wd * 0.3;
      g.beginPath();
      g.moveTo(x + (x1 - x) * 0.25 - wd * 0.3, y + (y1 - y) * 0.25 - wd * 0.35);
      g.lineTo(x + (x1 - x) * 0.7 - wd * 0.3, y + (y1 - y) * 0.7 - wd * 0.35);
      g.stroke();
      g.globalAlpha = 1;
    }
  }
  // the wool's fuzz
  g.strokeStyle = pal.hot;
  g.lineWidth = Math.max(0.6, wd * 0.12);
  const hairs = Math.round((W * H) / (size * size * 0.02));
  for (let i = 0; i < hairs; i++) {
    const hx = nz(n++, seed) * W;
    const hy = nz(n++, seed) * H;
    const a = nz(n++, seed) * Math.PI * 2;
    const hl = wd * (0.6 + 1.2 * nz(n++, seed));
    g.globalAlpha = 0.25;
    g.beginPath();
    g.moveTo(hx, hy);
    g.lineTo(hx + Math.cos(a) * hl, hy + Math.sin(a) * hl);
    g.stroke();
  }
  g.globalAlpha = 1;
}

function couchedGold(g: CanvasRenderingContext2D, W: number, H: number, size: number, pal: Palette, seed: number) {
  const tw = size * NEEDLE.goldW;
  const gap = size * NEEDLE.goldGap;
  const cI = size * NEEDLE.couch;
  g.lineCap = 'butt';
  let n = 0;
  let row = 0;
  for (let y = tw; y < H; y += gap, row++) {
    for (const dy of [0, tw * 1.05]) {
      const yy = y + dy;
      g.strokeStyle = pal.deep;
      g.lineWidth = tw * 1.15;
      g.beginPath();
      g.moveTo(0, yy + tw * 0.12);
      g.lineTo(W, yy + tw * 0.12);
      g.stroke();
      g.strokeStyle = pal.lit;
      g.lineWidth = tw * 0.85;
      g.beginPath();
      g.moveTo(0, yy);
      g.lineTo(W, yy);
      g.stroke();
      // the twist of the gilt thread: short bright ridges
      g.strokeStyle = pal.hot;
      g.lineWidth = Math.max(0.7, tw * 0.28);
      for (let x = nz(n++, seed) * tw; x < W; x += tw * 1.1) {
        g.globalAlpha = 0.45 + 0.4 * nz(n++, seed);
        g.beginPath();
        g.moveTo(x, yy + tw * 0.3);
        g.lineTo(x + tw * 0.55, yy - tw * 0.3);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    // the couching: tiny silk stitches over the pair, bricked row to row
    g.strokeStyle = pal.accent;
    g.lineWidth = Math.max(0.7, tw * 0.26);
    g.globalAlpha = 0.75;
    for (let x = (row % 2) * cI * 0.5 + nz(n++, seed) * tw; x < W; x += cI * (0.85 + 0.3 * nz(n++, seed))) {
      g.beginPath();
      g.moveTo(x, y - tw * 0.55);
      g.lineTo(x + tw * 0.15, y + tw * 1.6);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
}

function crossStitches(g: CanvasRenderingContext2D, mask: HTMLCanvasElement, W: number, H: number, size: number, pal: Palette, seed: number) {
  // the counted grid: sample the word at one cell per stitch, then work an X in every inked cell
  const cs = size * NEEDLE.cell;
  const cols = Math.ceil(W / cs);
  const rows = Math.ceil(H / cs);
  const sm = document.createElement('canvas');
  sm.width = cols;
  sm.height = rows;
  const sg = sm.getContext('2d', { willReadFrequently: true })!;
  sg.imageSmoothingEnabled = true;
  sg.drawImage(mask, 0, 0, cols, rows);
  const d = sg.getImageData(0, 0, cols, rows).data;
  g.lineCap = 'round';
  let n = 0;
  for (let r = 0; r < rows; r++)
    for (let q = 0; q < cols; q++) {
      if (d[(r * cols + q) * 4 + 3] < 110) continue;
      const x0 = q * cs + cs * 0.16;
      const y0 = r * cs + cs * 0.16;
      const e = cs * 0.68;
      const j = nz(n++, seed);
      for (const [lw, col, o] of [
        [cs * 0.34, pal.deep, 0.06],
        [cs * 0.26, pal.lit, 0],
        [cs * 0.09, pal.hot, -0.06],
      ] as [number, string, number][]) {
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.globalAlpha = col === pal.hot ? 0.5 + 0.3 * j : 1;
        g.beginPath();
        g.moveTo(x0 + o * cs, y0 + e + o * cs);
        g.lineTo(x0 + e + o * cs, y0 + o * cs);
        g.moveTo(x0 + o * cs, y0 + o * cs);
        g.lineTo(x0 + e + o * cs, y0 + e + o * cs);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
}

type LS = CanvasRenderingContext2D & { letterSpacing?: string };
function workedWord(text: string, font: string, ls: string, size: number, pal: Palette, seed: number): Worked {
  const key = `${pal.lit}|${font}|${ls}|${size.toFixed(2)}|${text}`;
  const hit = workedCache.get(key);
  if (hit) return hit;
  const probe = document.createElement('canvas').getContext('2d')! as LS;
  probe.font = font;
  probe.letterSpacing = ls;
  const mt = probe.measureText(text);
  const asc = Math.ceil(mt.actualBoundingBoxAscent);
  const desc = Math.ceil(mt.actualBoundingBoxDescent);
  const m = Math.ceil(size * 0.25);
  const W = Math.ceil(mt.width) + m * 2;
  const H = asc + desc + m * 2;
  const mk = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d')!;
    g.font = font;
    (g as LS).letterSpacing = ls;
    g.textBaseline = 'alphabetic';
    return [cv, g];
  };
  const [mask, mg] = mk();
  mg.fillStyle = '#000';
  mg.fillText(text, m, m + asc);
  const [cv, g] = mk();
  if (pal === PAL.goldwork) couchedGold(g, W, H, size, pal, seed);
  else if (pal === PAL.sampler) crossStitches(g, mask, W, H, size, pal, seed);
  else stemStitches(g, W, H, size, pal, seed);
  // the thread stays only inside the letters (the sampler's grid is its own mask)
  if (pal !== PAL.sampler) {
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(mask, 0, 0);
    g.globalCompositeOperation = 'source-over';
  }
  const [sh, shg] = mk();
  shg.filter = `blur(${Math.max(0.6, size * 0.012).toFixed(1)}px)`;
  shg.drawImage(cv, 0, 0);
  shg.filter = 'none';
  shg.globalCompositeOperation = 'source-in';
  shg.fillStyle = '#1A1208';
  shg.fillRect(0, 0, W, H);
  const out = { cv, sh, m, asc };
  if (workedCache.size > 600) workedCache.delete(workedCache.keys().next().value!);
  workedCache.set(key, out);
  return out;
}

function needleWord(c: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, size: number, font: string, ls: string, pal: Palette, fill: number, age: number, seed: number, a: number) {
  c.save();
  c.globalAlpha = a;
  c.textBaseline = 'alphabetic';
  // the designer's ink drawing, under the thread (and all there is before the word is sung)
  c.fillStyle = unsung(pal).ink;
  c.fillText(text, x, y);
  if (fill > 0) {
    // (the tracking comes from the font, not the context: the hud's letterSpacing getter can read back empty)
    const wk = workedWord(text, font, ls, size, pal, seed);
    const ox = x - wk.m;
    const oy = y - wk.m - wk.asc;
    const edge = ox + wk.m + w * fill;
    c.save();
    c.beginPath();
    // the worked part, up to the needle (a slanted edge, the way the stitches lie)
    c.moveTo(ox - size, oy - size);
    c.lineTo(edge + size * 0.12 + (fill >= 1 ? size * 2 : 0), oy - size);
    c.lineTo(edge - size * 0.12 + (fill >= 1 ? size * 2 : 0), oy + wk.cv.height + size);
    c.lineTo(ox - size, oy + wk.cv.height + size);
    c.closePath();
    c.clip();
    c.globalAlpha = a * NEEDLE.shadowA;
    c.drawImage(wk.sh, ox + size * NEEDLE.shadowX, oy + size * NEEDLE.shadowY);
    c.globalAlpha = a;
    c.drawImage(wk.cv, ox, oy);
    // the gold catches the dawn as it lands
    if (pal === PAL.goldwork && age > 0 && age < NEEDLE.glint) {
      const q = age / NEEDLE.glint;
      const gx = ox + (wk.cv.width + size) * q - size * 0.5;
      const gl = c.createLinearGradient(gx - size * 0.4, 0, gx + size * 0.4, 0);
      gl.addColorStop(0, 'rgba(255,248,220,0)');
      gl.addColorStop(0.5, `rgba(255,248,220,${(0.55 * (1 - q)).toFixed(3)})`);
      gl.addColorStop(1, 'rgba(255,248,220,0)');
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = gl;
      c.fillRect(ox, oy, wk.cv.width, wk.cv.height);
      c.globalCompositeOperation = 'source-over';
    }
    c.restore();
    // the needle at the working edge, its thread trailing back into the work
    if (fill < 1) {
      const nx = edge;
      const ny = y - wk.asc * 0.45;
      const L = size * NEEDLE.needle;
      const ang = -0.95;
      const ex = nx + Math.cos(ang) * L;
      const ey = ny + Math.sin(ang) * L;
      c.lineCap = 'round';
      c.strokeStyle = pal === PAL.goldwork ? pal.lit : pal.lit;
      c.lineWidth = Math.max(1, size * 0.03);
      c.beginPath();
      c.moveTo(ex, ey);
      c.quadraticCurveTo(nx + size * 0.5, ny - size * 0.9, nx + size * 0.9, ny - size * 0.2);
      c.stroke();
      c.strokeStyle = 'rgba(40,40,44,0.5)';
      c.lineWidth = Math.max(1.2, size * 0.034);
      c.beginPath();
      c.moveTo(nx + 1.5, ny + 2);
      c.lineTo(ex + 1.5, ey + 2);
      c.stroke();
      const ng = c.createLinearGradient(nx, ny, ex, ey);
      ng.addColorStop(0, '#8E9298');
      ng.addColorStop(0.5, '#F2F4F6');
      ng.addColorStop(1, '#9A9EA4');
      c.strokeStyle = ng;
      c.lineWidth = Math.max(1, size * 0.026);
      c.beginPath();
      c.moveTo(nx, ny);
      c.lineTo(ex, ey);
      c.stroke();
      // the eye
      c.strokeStyle = '#6E7278';
      c.lineWidth = Math.max(0.8, size * 0.01);
      c.beginPath();
      c.ellipse(ex - Math.cos(ang) * size * 0.05, ey - Math.sin(ang) * size * 0.05, size * 0.012, size * 0.035, ang + Math.PI / 2, 0, Math.PI * 2);
      c.stroke();
    }
  }
  c.restore();
}

/** the linen weave, a deterministic tile built once */
let linenTile: HTMLCanvasElement | null = null;
function linenCanvas() {
  if (linenTile) return linenTile;
  const n = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#E4D7B8';
  g.fillRect(0, 0, n, n);
  // warp and weft: one-pixel threads, each a little lighter or darker, with slubs
  for (let i = 0; i < n; i++) {
    const v = ihash(i * 31 + 5);
    g.fillStyle = v > 0.5 ? `rgba(255,250,236,${(0.1 + 0.18 * v).toFixed(3)})` : `rgba(110,88,56,${(0.05 + 0.12 * v).toFixed(3)})`;
    g.fillRect(0, i, n, 1);
    const u = ihash(i * 53 + 11);
    g.fillStyle = u > 0.5 ? `rgba(255,250,236,${(0.08 + 0.14 * u).toFixed(3)})` : `rgba(110,88,56,${(0.05 + 0.1 * u).toFixed(3)})`;
    g.fillRect(i, 0, 1, n);
  }
  for (let i = 0; i < 40; i++) {
    const x = ihash(i * 97 + 1) * n;
    const y = Math.floor(ihash(i * 89 + 3) * n);
    g.fillStyle = `rgba(120,96,60,${(0.1 + 0.15 * ihash(i * 7)).toFixed(3)})`;
    g.fillRect(x, y, 6 + 14 * ihash(i * 13), 1);
  }
  linenTile = cv;
  return cv;
}

function linenTape(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number, size: number, c: CanvasRenderingContext2D = cin.hud) {
  const k = Math.min(cin.W, cin.H) / 1080;
  const pw = textW + 2 * NEEDLE.padX * k;
  const ph = h + 2 * NEEDLE.padY * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  const y0 = cy - ph / 2;
  const fr = NEEDLE.fray * k;
  const seed = Math.round(pw * 3 + ph * 19);
  fitGround('linen', [x0, y0, x0 + pw, y0 + ph], [x0, y0 + 2 * k, x0 + pw, y0 + ph - 2 * k]);
  // the tape's outline: straight selvedges top and bottom, frayed cut ends
  const path = new Path2D();
  path.moveTo(x0, y0);
  path.lineTo(x0 + pw, y0);
  const steps = 14;
  for (let i = 1; i <= steps; i++) path.lineTo(x0 + pw + fr * (0.25 + 0.75 * ihash(seed + i)), y0 + (ph * i) / steps);
  path.lineTo(x0, y0 + ph);
  for (let i = steps - 1; i >= 0; i--) path.lineTo(x0 - fr * (0.25 + 0.75 * ihash(seed + 40 + i)), y0 + (ph * i) / steps);
  path.closePath();
  c.save();
  c.globalAlpha = a;
  // its shadow on the cloth or wall behind, raked from the left
  c.shadowColor = 'rgba(30,20,8,0.45)';
  c.shadowBlur = 14 * k;
  c.shadowOffsetX = 7 * k;
  c.shadowOffsetY = 6 * k;
  c.fillStyle = '#E4D7B8';
  c.fill(path);
  c.shadowColor = 'rgba(0,0,0,0)';
  c.save();
  c.clip(path);
  const pat = c.createPattern(linenCanvas(), 'repeat');
  if (pat) {
    pat.setTransform(new DOMMatrix().translate(seed % 128, (seed * 7) % 128).scale(Math.max(1, k * 1.2)));
    c.fillStyle = pat;
    c.fillRect(x0 - fr, y0, pw + fr * 2, ph);
  }
  // the dawn rakes from the left: warmer there, falling off to the right; the selvedges catch it
  const lg = c.createLinearGradient(x0, 0, x0 + pw, 0);
  lg.addColorStop(0, 'rgba(255,200,120,0.14)');
  lg.addColorStop(1, 'rgba(40,30,20,0.10)');
  c.fillStyle = lg;
  c.fillRect(x0 - fr, y0, pw + fr * 2, ph);
  c.fillStyle = 'rgba(255,248,230,0.35)';
  c.fillRect(x0 - fr, y0, pw + fr * 2, 1.5 * k);
  c.fillStyle = 'rgba(70,52,30,0.25)';
  c.fillRect(x0 - fr, y0 + ph - 2 * k, pw + fr * 2, 2 * k);
  c.restore();
  // loose threads at the cut ends
  c.strokeStyle = 'rgba(214,198,164,0.9)';
  c.lineWidth = Math.max(0.8, 1.1 * k);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const yy = y0 + ph * (0.1 + 0.8 * ihash(seed + side * 31 + i * 5));
      const xx = side < 0 ? x0 - fr * 0.6 : x0 + pw + fr * 0.6;
      const l = fr * (0.4 + 0.9 * ihash(seed + i * 17 + side));
      c.beginPath();
      c.moveTo(xx, yy);
      c.quadraticCurveTo(xx + side * l * 0.6, yy + (ihash(seed + i) - 0.5) * 6 * k, xx + side * l, yy + (ihash(seed + i + 9) - 0.5) * 10 * k);
      c.stroke();
    }
  }
  // two dressmaker's pins, one near each end, heads up and to the left
  for (const px of [x0 + 16 * k, x0 + pw - 16 * k]) {
    const top = y0 - 8 * k;
    const bot = y0 + ph * 0.62;
    c.strokeStyle = 'rgba(30,22,10,0.35)';
    c.lineWidth = 2.2 * k;
    c.beginPath();
    c.moveTo(px + 4 * k, top + 5 * k);
    c.lineTo(px + 7 * k, bot + 4 * k);
    c.stroke();
    const sg = c.createLinearGradient(px - 2 * k, 0, px + 2 * k, 0);
    sg.addColorStop(0, '#7C8086');
    sg.addColorStop(0.5, '#EEF0F2');
    sg.addColorStop(1, '#8A8E94');
    c.strokeStyle = sg;
    c.lineWidth = 1.6 * k;
    c.beginPath();
    c.moveTo(px, top);
    c.lineTo(px + 3 * k, bot);
    c.stroke();
    const hr = 5.5 * k;
    const hg = c.createRadialGradient(px - hr * 0.35, top - hr * 0.4, hr * 0.1, px, top, hr);
    hg.addColorStop(0, '#FFF6EE');
    hg.addColorStop(0.35, '#E9E1D6');
    hg.addColorStop(1, '#9C9286');
    c.fillStyle = hg;
    c.beginPath();
    c.arc(px, top, hr, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  void size;
}
