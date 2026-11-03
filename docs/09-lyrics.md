# Read-along lyrics (required in every video)

Every sung line is on screen, word-synced, so viewers can read along. This is not optional and not a subtitle track: it's part of the design and holds to the same quality bar as the rest of the frame.

## What the shared layer does (`src/cinema/kit/lyrics.ts`)

The song runtime draws it automatically after each section's HUD, from the aligned word times in `timing.json`.

- **Arrival:** a line arrives about 0.4 s before its first word, behind a thin light sweep, with every word dimly visible so the viewer can read ahead.
- **The fill:** each word fills with a hot karaoke sweep over its sung duration (word `t0` → `t1`). There is a light blade at the sweep edge, a pop, and a chromatic split that converges on the onset. Sparks fly off the fill edge, and the lit part blooms through the HDR overlay (`cin.glow`), so the text glows like light in the scene. The split is capped so a word stays legible: a long word's split shrinks with its pop (`POP_ROOM`), and on Big Shoulders it never passes `SPLIT.display` (0.045 em), since a short word's full split closed the face's narrow counters (No. 11's "IN" flashed as a striped block). The blade lights letters, not air: it fades across a hyphen or dash inside a word (`BLADE_DASH_EASE`; No. 11's "SABLE-MINI"). In 9:16 the fringes are laid over the letters instead of added as light, so a short display word there (one the `display` cap trims) splits only `SPLIT.portrait` (0.025 em) and its letters are inked again over the fringes. The colour then shows only past the letters' edges and never paints a letter (No. 11's "IN" at 167.9 turned its N blue).
- **The cursor:** a Cherenkov bar glides under the word being sung.
- **Exit:** lines leave with a rise and blur. When the singer runs one line into the next, the newest line takes the anchor and the outgoing one eases up out of its way, across section changes too, so read order stays top-to-bottom. A line never starts its exit before its last word ends (the one exception is an identical repeat under `repeatInPlace`, below). Never move a line's `place` to dodge an overlap.
- **Backing vocals:** shown as a smaller echo (serif by default; a section can set `backFont`, e.g. `'mono'` when the machine voice echoes itself). An echo leaves 0.7 s after its last word, and hands over to the next line of any voice across a section change. Only the song's very last line holds longer (2.2 s).
- **Voice defaults:**
  - Chorus and drop lines: extruded Big Shoulders caps.
  - Verses, pre-choruses, bridge and outro: Fraunces italic.
  - Machine voice (whisper or robot): red or blue Martian Mono.
- **Unsung lines:** optional lines the take never sang (`detected === false`) are skipped.
- **The ground:** each film's lyric look draws the words on a ground: a soft scrim (night, paper, red, blue…) or a panel (No. 11/14's printout, No. 12's poem slip, No. 15's banderole and print slip, No. 16's title card and lantern slide, No. 17's neon backer and enamel plate, No. 18's flip cards, No. 19's linen tape, the engraved label below). Every ground is centred on the words it carries by their **optical band**, never by the font's em box: from the cap height down to the baseline for Latin type (ascenders and descenders hang a little past it, as in any well-set title), or the ideographic face for Japanese and Chinese (`src/cinema/kit/lyricfit.ts`, `bandOf`), and across on their ink (an italic leans past its advance). The ground keeps its designed size; only where it sits follows the words. Paddings are in design units (the short side is 1080), so a ground looks the same at 1080p, at 4K and in the site's live lyrics at any screen size.

## What each section does: `lyrics(ctx, t) → LyricLook`

Style the layer for the shot at time `t`:
- `place`: `'low'` (default), `'high'`, `'mid'` or a 0..1 fraction of the frame height. `x` and `align` set the horizontal position.
- `theme`: `'night' | 'blue' | 'red' | 'paper'` (use `paper` for dark text on light sets).
- `font`, `scale`, `width`.
- `pulse`: kick-driven glow.
- `mode: 'quiet'`: only when the shot's own hero type already shows the same words legibly at that moment. The line is still shown, just smaller and calmer.
- `repeatInPlace: true` (opt-in, off by default): for a chanted refrain sung twice or more in a row (No. 01's "IF ANYONE BUILDS IT, EVERYONE DIES"). When a lead line has the same words as the lead line before it (case and punctuation aside), both styled by this section, and arrives while that one is still up, the two don't stack: the older copy stays on the anchor, on top, and fades out over `REPEAT_XFADE` (0.25 s) from the moment the repeat arrives, or once its last word has lit (`REPEAT_HOLD`, 0.08 s after that word starts) if that's later, so every sung word lights (even if the word hasn't quite ended); the repeat fades in under it on the same spot with no rise, blur or light sweep. It reads as one line whose highlight starts over. Other lines and other sections are untouched. Set it on every look that styles the repeated lines (a whole chorus is simplest); a `goneBy` cut before the repeat arrives wins.

- `clearFirst: true` (opt-in, off by default): for lines sung straight into the next (No. 07's "...nations do!" → "The economists...", No. 14's "Safe." / "Gone.", No. 18's rally). When a line's window opens while the line before it is still up, the older line starts rising out of the way as usual, and the newer one waits `CLEAR_FIRST` (0.2 s) before it draws, so the two never cross. The older line doesn't keep the usual minimum stay: it fades out over `CLEAR.exit` (0.1 s) once its last word ends, and is gone at most `CLEAR.overlap` (0.12 s) after the newer line starts to draw. If its last word ends too late for that, the newer line waits longer, but it always arrives `CLEAR.lead` (0.12 s) before its own first word. So the two lines show together for 0.12 s, or for 0.22 s minus the gap between the older line's last word and the newer line's first, whichever is longer. The wait is worked out from the two lines' timings, never from what is on screen at that moment, so it holds after the older line has gone. Set it on the look of the section that draws both lines. It is a lyric timing change for that film, so re-export the ja/zh looks at release.
  - **On a panel** (both lines styled by the same call on the same panel ground: any theme whose letters come and go with their panel, e.g. No. 13's and No. 18's `print` slip, No. 14's `traffolyte` label, `printout`, `enamel`; mv7-kit4 to mv7-kit6, 2026-11-03), the newer line swaps in place instead of stacking. The panel stays drawn throughout, and the two lines' words never show in the same frame (`SWAP`): (1) the older line's words fade out where they are over `SWAP.out` (0.08 s), once its last word has ended; (2) then the panel eases once (smoothstep) from the older line's room to the newer one's, with no words on it, over `SWAP.ease` (0.2 s) when the newer line needs more room on any side; when it needs less, the panel eases over 0.2 s while the newer words show, still holding them whole; (3) then the newer line's words fade in where they'll stay (no rise) over `SWAP.in` (0.08 s), whole on the panel. With room to spare they start at the kit's usual read-ahead (0.4 s before the first word), so the line is whole before it's sung. When the two lines are too close for that, the three times shrink together toward `SWAP.min` (2 frames each). Closer still (lines sung straight into each other), the older line starts to go before its last word ends, but never until that word has lit (`REPEAT_HOLD`, 0.08 s after it starts), so the newer line is still whole by its first word; only if that isn't enough does it arrive late. Before: kit3 let the panel go between the two lines (No. 18's slip vanished for 3 frames at 184.13); kit4 grew it in the frame the newer line drew and, in a `'high'` look, jumped it up a row as the older line went (No. 18, 185.73: 102 → 164 px); kit5 cross-faded the two lines word over word for ~0.15 s and drew the newer line while the panel was still growing to it (No. 13's slips at 13.98 and 100.6). QA: `window.__lyricPanel` (each panel's outline and the words on it) and `window.__lyricPlans` (each swap's schedule); `out/mv7-kit6/probe.mts` logs them per frame. On a scrim or cards, clearFirst still stacks as above.

- `frameRoom: 64` (opt-in, off by default; px at 1080, the grounds' design units): a panel keeps that much room from the frame's top and sides. A line wraps narrower when its panel (with the panel's own side padding, `groundSide`) would come closer to the frame's sides, and when a hand-off grows the panel toward the top (on a `'high'` line the older line rises above the newest as it leaves), the panel and all its lines move down together to keep the room, then ease back up as the older line goes (over the panel's own 0.25 s settle). Panels only: not the soft scrim, No. 15's banderole or No. 18's cards. For No. 17 (its 9:16 enamel plates ~20 px from the sides, its neon backer ~8 px from the top at 149.4): set it on `CLIMB` in `src/cinema/songs/ladder/look.ts`. The narrower wrap is a lyric layout change: run textfit on the film and re-export its ja/zh looks.

### The engraved label (`traffolyte` + `plate`, opt-in; built for No. 14)

White engraved caps cut through a black traffolyte strip, the two-layer plastic of the control room's own labels (SPEED, NARROW MARGINS, SPARK DISPLAY). The font is the plates' own type: Big Shoulders 700, tracked 0.06 (`plate`). The strip has a bevelled edge that shows a hairline of the white core, faint machining marks, and a chrome screw at each end. Each word is the plain white core until it's sung. Then lamp light fills its letters from behind, left to right: warm white, hot at the sweep's edge, with an amber halo and a little spill on the black. It surges as it strikes and then stays lit, like the room's lamps. There's no light line, chromatic split, pop, blur or cursor, because the label is the medium. Constants: `LABEL` in `kit/lyrics.ts` (type size, padding, bevel, screws, the lamp's spill, halo and surge). Colours: `PAL.traffolyte` and `UNSUNG.traffolyte`.

To adopt it in No. 14, change the sung voice in `src/cinema/songs/pc/look.ts` and leave the other two voices as they are:
```ts
export const ROOM: LyricLook = {
  voices: {
    spoken: { font: 'mono', theme: 'printout' },
    lead: { font: 'plate', theme: 'traffolyte' },
    duet: { font: 'display', theme: 'fire' },
  },
};
```
- `MANUAL` keeps its ink on the manual's paper (`lead: { font: 'sans', theme: 'paper' }`), unless the label reads better there too.
- v1's NAME card (`'name'` in `sections/v1.ts`) overrides only the font: `lead: { ...LOOK.voices?.lead, font: NAME_FONT }`. Under the new ROOM it would become a giant label. Either keep it off the label (`lead: { font: NAME_FONT, theme: 'night' }`), or set `font: 'plate'` and check the plate at NAME_SCALE.
- Update the look.ts comment ("engraved-label sans") and the EDIT.md rows. Run textfit on `pc-3d` and re-export the ja/zh looks: it's a lyric look change.

Rules:
1. **Never hide a sung line.** The viewer must be able to read every word as it's sung.
2. **Keep the lyric zone clear.** Move a section's own HUD text (readouts, typed transcripts, labels) away from where the lyrics sit, or move the lyrics.
3. **Legibility first, then flash.** Keep it readable at phone size in 9:16. Use `paper` on light sets, and pick placements where the background behind the text is calm.
4. **Integrate.** Choose placement per shot so the words belong to the composition (e.g. high when the hero is low, beside the hero in wide shots, centred in black moments). Tie `pulse` to the kick in high-energy sections. Sections may add their own in-scene lyric treatments (3D type, words in the world) on top, but the read-along line stays.
5. **Sync is sacred.** The layer uses aligned word times. If a word looks early or late, fix the timing (see [06-sync.md](06-sync.md)), never the visuals.
6. **Words sit centred on their ground.** Never nudge a ground or the words by hand to fix how they sit: the kit centres every ground on its words' optical band (above). Check it after any change to the kit, a look or a font, in every film and both aspects, and in the site's live ja / zh-Hans / en lyrics:
   ```bash
   npx tsx tools/mvqa/textfit.mts --base <dev server> [--video gold-3d,...]       # the films
   npx tsx tools/mvqa/textfit.mts --base <dev server> --live ja,zh-Hans,en          # the site's live lyrics
   npx tsx tools/mvqa/textfit.mts --base <dev server> --flaps                        # split-flap and tile letters
   ```
   It draws every line at the middle of its sung words and measures, from what the kit records as it draws (a page that sets `window.__lyricFit = []`), how far each ground's centre is from its words' optical centre (fails above 1 px) and how much room the ink (descenders and the karaoke underline included) keeps inside the ground's edge (fails under 2 px). `--sheet <results.json>` makes a contact sheet of the worst lines per film. History and numbers: docs/progress/text-align.md.
