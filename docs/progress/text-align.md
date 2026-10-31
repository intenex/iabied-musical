# Text alignment in every film (2026-10-30)

**The user's reports (2026-10-30):**
1. No. 01 Easy Call: "the top of the EASY CALL letters on the screen with all the letters is cut off at the top; this happens in several places" (the departure board's big split-flap header).
2. The read-along lyrics in many films: "the text is not perfectly aligned to the background", e.g. No. 15's "There is no winner but Death" riding high on its cream ribbon. "Please make sure you have a system that makes sure all subtitles in all languages are perfectly aligned and not off in some way, figure out why this happens and make sure it's fixed in all films."

## RESUME HERE (2026-10-31)

- **Done and live.** `text-align` was merged into main (cd0d1ab2).
  - All 19 films were re-released at 1080p from cadf359a, which also holds the overnight sweep, and went live 2026-10-31 09:25 JST (catalog ace39e36; docs/13-handoff.md's song table).
  - The site's live ja / zh-Hans / en lyrics were deployed with the fixed kit.
  - out/queue/queue3.sh re-cut 18 clean cuts from that code (all but No. 07, whose clean picture didn't change), and they went live with `CLEAN_LIVE` 09dee62f.
- **The check stays in use:** every polish branch keeps `npx tsx tools/mvqa/textfit.mts --base <no-reload server> --video <id>` at 0 failing on the films it touches.
- **Open:** "Not covered / left" below.
- The evidence is still in `out/text-align/` (16 MB, untracked).

## The branch at its end (2026-10-30; merged and released since, history)

- **Branch** `text-align` (from main f5fbf2ad), pushed, **not merged, not released**. The head is `git log -1 origin/text-align`.
- **State: DONE, waiting for review.** In all 19 films and both aspects, every lyric line sits centred on its ground: 0 failing, down from 2,169 of 2,938 measured lines. The site's live ja / zh-Hans / en lyrics pass at five screen sizes: 0 failing, down from 16,907 of 20,605. No. 01's header and No. 03's flap cards pass the flap check. Fitted plates, boards and chips: 0 off centre, down from 2,368 of 2,912.
- **Next (the main session):**
  1. Review the contact sheets and the key crops in `/Users/intenex/code/iabied-musical/out/text-align/` (list under "Evidence").
  2. Merge `text-align`. Re-release **all 19 films** at 1080p, since every film's lyric ground moved: `nohup bash tools/mvqa/releaseall.sh <sha> 3`. Count the films site under 20,000 files first.
  3. Re-render the clean cuts whose picture changed. The clean cuts have no lyrics, but they draw the scene and the HUD. **No. 01** changes (the rail) and **No. 03** (the flap cards). With the fitText commit `174395d2`, also **Nos. 02, 05, 09-18** (their plates, boards and chips). Run `tools/i18n/clean.sh`, deploy `out/i18n/films` to iabied-clean, and bump `CLEAN_LIVE`.
  4. Deploy the site, since the live ja / zh / en lyrics draw with the fixed kit, once the book-01 hold in docs/13-handoff.md is lifted.
  5. `174395d2` (fitText) stands alone. Revert just that commit if plates, boards and chips should stay as they were; then only Nos. 01 and 03 need new clean cuts.

## Why it happened

**In one paragraph:** the lyric grounds were placed from the font's em box with hand-tuned nudges, never from the words themselves. A line sits on its baseline, and only its cap band carries ink (0.70 em in Fraunces, 0.80 in Big Shoulders and Martian Mono, ~0.9 for a CJK face). So the ground's centre and the words' centre met only by luck, at one face and one size. Where the nudges didn't fit, the words rode high or low:
- 'high' placements: the ground hung ~28 px low under its words, which is No. 15's ribbon.
- a backing echo: the ground was centred as if the echo sat above the lead, so it rode 40-75 px high.
- CJK in the site's live lyrics: up to 77 px off, ink 19 px past the ribbon.
- everything else: 1-7 px off.

Four grounds also sized their padding in canvas pixels, so on the site they changed with every screen (up to 40 px) and would double at 4K. The same em-box assumption put fitText's caps 5-10 % of their size high in every plate, board and chip, and set No. 03's flap letters 10 px high on their cards. No. 01's report was different: a rail of the monumental board sat in front of the header's flaps.

1. **Lyric grounds placed from the em box.** Every ground (No. 15's banderole and print slip, No. 11/14's printout, No. 12's poem slip, No. 16's title card and lantern slide, No. 17's neon backer and enamel plate, No. 18/19's print slip, No. 19's linen tape, and the soft scrim behind every other theme) was centred at `anchorY - totalH/2 + 10` (low) or `anchorY - rise + totalH/2 - 20` ('high'), with `totalH` counting each row as one em. No. 16/17/19's panels had a hand-tuned patch (`cyCard`); nothing else did.
2. **Paddings in canvas pixels** (`Math.min(c.canvas.width, c.canvas.height) / 1080`) in the banderole, the print slip, the printout and the poem slip.
3. **The italic leans past its advance**, and grounds were centred on the advance box, so an italic Fraunces line sat 1-7 px right of centre.
4. **CJK faces are taller and sit lower than Latin caps.** The ground also didn't grow for them, so its margins shrank.
5. **No. 01's header:** the monumental board's bottom rail (`ch-world.ts`, centred at `MONO_Y - mh/2 - 0.25`, 0.5 tall) hung 0.31 below the main board's top edge, in front of the header row. It hid the top of the EASY CALL letters in every wide shot of the intro and the three choruses. The flap glyphs themselves were right: the cap band is centred in the SDF atlas.
6. **No. 03's flap cards** set the baseline at `size * 0.36` below the slot's middle, a 0.72 em cap height. Big Shoulders' is 0.80.
7. **fitText** centred the em block with the baseline at 0.8 em. No. 18's scoreboard words had 13 % of their board above them and 28 % below. Its fixed baseline also let ink run past 67 boxes, by up to 6.9 px (No. 13's price stamps and tray card, No. 14's sheet titles, No. 15's ledger).
8. **Found on the way:** a section can leave `textBaseline = 'middle'` set while it measures (No. 10's captions), which halves any cap height measured then.

## The fix (commits on `text-align`)

| commit | what |
|---|---|
| `eef7d42e` | The QA hook and the check. `src/cinema/kit/lyricfit.ts` (new) holds the optical band (`bandOf`: the face's own 'H' for Latin, the ink of '国' in the row's own font stack for CJK) and the record of every ground and row as drawn. `tools/mvqa/textfit.mts` (new). |
| `a1fccf67` | Every lyric ground is centred on its words' optical band and their ink, where they're drawn: the stack, the backing echoes, and a line easing out. Its size is unchanged, except that a taller face (CJK) grows it by the difference so it keeps the designed margins. `cyCard` is gone. Paddings are in design units. The print slip centres its words between its rules, the lantern slide below the ball's headroom, and No. 18's cards on their word. |
| `b7a19da1` | Easy Call: the monumental board's frame stops `MONO_FRAME_GAP` (0.05) above `BOARD_TOP`. The rail keeps its top edge, so the monumental board's bottom row is as before. The header's own hood, always there behind the rail, now shows like every data row's. |
| `8f08fe07` | `src/cinema/kit/tileqa.ts` (new): the glyph atlases and 3D flap boards register for the check. No. 03's flap faces are centred on the card's split by the measured cap height. |
| `057cf649` | A panel grows evenly when its words' ink, descenders and karaoke underline included, would come within 0.06 of the type size of its inner edge (`GROUND_PAD`, `INK_ROOM`). Centred on their cap band, No. 12's display caps had put the underline 1.7 px from the poem slip's keyline. |
| `be3a7f26` | The lyric metrics are measured from the alphabetic baseline whatever a section left set, and `drawLyrics` restores the hud's text alignment afterwards. |
| `174395d2` | fitText: middle-set text is centred on its optical band. It rises only as far as its descenders need to stay inside the padding. 'top' and 'bottom' are unchanged. |
| `bd97e250` | The check's modes, contact sheets and docs. |

Docs: `docs/09-lyrics.md` ("The ground", rule 6), `docs/11-editing.md` (the recipe "Lyric words sit off their plate", the fitText note), the edit maps `src/cinema/songs/easy/EDIT.md` (`MONO_FRAME_GAP`, the flap check) and `src/cinema/songs/grown/EDIT.md` (flap faces). Kit constants (`PRINT_RULE`, `INK_ROOM`, `GROUND_PAD`) are documented where they're defined in `src/cinema/kit/lyrics.ts`.

## The check: `tools/mvqa/textfit.mts`

On a dev server; for long runs, use a no-reload one: `npx vite --config tools/i18n/vite.norld.config.ts --port <p> --strictPort --host 127.0.0.1`.

```bash
npx tsx tools/mvqa/textfit.mts --base http://127.0.0.1:<p> [--video gold-3d,...]        # every film, both aspects (~25 min for all)
npx tsx tools/mvqa/textfit.mts --base http://127.0.0.1:<p> --live ja,zh-Hans,en          # the site's live lyrics, 5 screens (~3 min)
npx tsx tools/mvqa/textfit.mts --base http://127.0.0.1:<p> --flaps [--video easy-3d,...] # split-flap and tile letters
npx tsx tools/mvqa/textfit.mts --base http://127.0.0.1:<p> --fitted [--video ...]        # plates, boards, chips (fitText)
npx tsx tools/mvqa/textfit.mts --base ... --sheet out/textfit/films.json --worst 4 --out <dir>   # a contact sheet per film
```

- **How it measures.** The page sets `window.__lyricFit = []`. The kit then records every ground as drawn (its edge, the inner edge the ink must stay inside, and the box the words are centred in) and every row (baseline, glyph ink, optical band, the karaoke underline), in design units. Each lyric line is drawn at the middle of its sung words. If that frame isn't settled (a hand-off, a ground still easing), it tries either side, then just after the line, then every other frame across it. Rows are measured where they rest. Every line was measured, before and after.
- **What fails:**
  - `dy`, the box's centre minus the words' optical centre, above 1 px;
  - ink, descenders and underline included, closer than 2 px to the inner edge;
  - a row drawn with a leaked `textAlign`;
  - in live mode, a ground whose padding changes with the screen (960x540@2, 1920x1080@2, 390x693@3, 540x960@2, 393x852@3).
- **Flaps:** every registered glyph atlas, with each cap glyph's ink centred on its slot's split and clear of its edges. Every 3D flap board is stepped through the film (every 1 s here), casting rays straight at each lit cell's letters, and anything opaque in front of their top or bottom edge is listed. No. 01's strike-through bars across a row's middle are on purpose and aren't counted.
- **Fitted:** every middle-set fitText block, from setup on and every 4 s through the film. Off-centre blocks fail unless their ink sits against the padding (they rose to keep descenders in); ink past the box is listed.

### Films: before → after (both aspects)

Offsets and clearances are in design px (the short side is 1080). The records are lines per frame; No. 18 counts each card. "–": no panel, only the soft scrim.

| No. | film | grounds | records | worst offset (px) | least clearance (px) | failing |
|---|---|---|---|---|---|---|
| 01 | Easy Call | scrim | 154 | 45.1 → 0 | – | 137 → 0 |
| 02 | And Yet | scrim | 116 | 45.1 → 0 | – | 112 → 0 |
| 03 | Grown, Not Crafted | scrim | 180 | 53.2 → 0 | – | 156 → 0 |
| 04 | Go Hard | scrim | 108 | 7.4 → 0 | – | 107 → 0 |
| 05 | Ice Cream | scrim | 124 | 46.4 → 0 | – | 122 → 0 |
| 06 | Correct Nest | scrim | 104 | 27.6 → 0 | – | 104 → 0 |
| 07 | Hopes and Copes | scrim | 96 | 44.5 → 0 | – | 96 → 0 |
| 08 | Point a Stick | scrim | 128 | 74.7 → 0 | – | 128 → 0 |
| 09 | Could a Superintelligence Do That? | scrim | 144 | 46.4 → 0 | – | 140 → 0 |
| 10 | Sixteen Hours | scrim | 128 | 5.9 → 0 | – | 128 → 0 |
| 11 | Sable Mini | printout, scrim | 142 | 45.6 → 0 | 8 → 6.1 | 140 → 0 |
| 12 | The World Doesn't End When You Die | poem slip, scrim | 82 | 3.8 → 0 | 4.6 → 3.8 | 82 → 0 |
| 13 | First Try | scrim | 112 | 45.1 → 0 | – | 112 → 0 |
| 14 | Prompt Critical | printout, scrim | 188 | 37.6 → 0 | **-0.8** → 6.8 | 187 → 0 |
| 15 | Lead into Gold | print slip, banderole | 124 | 27.6 → 0 | **-15.6** → 3 | 124 → 0 |
| 16 | I Don't Want to Be Alarmist | title card, lantern, scrim | 128 | 42.3 → 0 | 8 → 5.4 | 111 → 0 |
| 17 | Ladder in the Dark | enamel, neon | 114 | 4.8 → 0 | 22.3 → 20.1 | 114 → 0 |
| 18 | Shut It Down | print slip, cards | 660 | 27.4 → 0 | **-11.1** → 3.5 | 10 → 0 |
| 19 | Where There's Life | linen tape, print slip | 106 | 22.6 → 0 | **-6.9** → 4.6 | 59 → 0 |
| | **all** | | **2,938** | **74.7 → 0** | **-15.6 → 3** | **2,169 → 0** |

Negative clearance: ink past the ground's inner edge. No. 15's "There is no winner but Death" crossed its ribbon's top by 15.6 px.

### The site's live lyrics: before → after (all 19 songs)

| language, screen | records | worst offset (px) | least clearance (px) | failing |
|---|---|---|---|---|
| en 960x540@2 (the film's size) | 1,469 | 74.7 → 0 | -15.6 → 3.4 | 1,050 → 0 |
| en 1920x1080@2 (a 4K screen) | 1,469 | 74.7 → 0 | -3 → 3.4 | 1,050 → 0 |
| en phones (390x693@3, 393x852@3, 540x960@2) | 1,469 each | 66.8 → 0 | -9.5 → 3 | 1,119 → 0 each |
| ja 960x540@2 | 1,322 | 76.8 → 0 | -19 → 6.9 | 1,022 → 0 |
| ja 1920x1080@2 | 1,322 | 76.8 → 0 | -6.6 → 6.9 | 1,022 → 0 |
| ja phones | 1,322 each | 68.7 → 0 | -14.7 → 7 | 1,219 → 0 each |
| zh-Hans 960x540@2 | 1,330 | 76.8 → 0 | -19.5 → 6.9 | 1,034 → 0 |
| zh-Hans 1920x1080@2 | 1,330 | 76.8 → 0 | -6.9 → 6.9 | 1,034 → 0 |
| zh-Hans phones | 1,330 each | 68.7 → 0 | -15 → 7 | 1,227 → 0 each |
| **all** | **20,605** | | | **16,907 → 0** |

The ground's padding changed with the screen in 1,980 records before (printout, poem slip, print slip, banderole; up to 40 px between a phone and a 4K screen); after, in none.

### Split-flap and tile letters: before → after

| film | what | before | after |
|---|---|---|---|
| No. 01 | the board, stepped every 1 s | 23 lit header cells with the monumental board's bottom rail (16.58 × 0.50 × 0.80) cutting their letters' top, from 3.5 s | 0 |
| No. 01, 09 | the SDF flap drum (`heroes/flapboard.ts`) | 35 glyphs centred (worst 1 px: '2' overshoots), ≥ 38 px clear | same |
| No. 09 | the tote boards (11) | 0 | 0 |
| No. 09 | the podium nameplates' atlas | centred (worst 1 px) | same |
| No. 03 | the hero flap cards' atlas | all 21 faces 9-12 px high on the card (off its split) | worst 1.5 px ('2', overshoot) |

### fitText (plates, boards, chips): before → after

A block counts as off centre when it's more than 2 % of its size, and at least 1 px, from its box's centre, unless its ink sits against the padding, where it rose to keep its descenders in.

| No. | film | blocks (caps / mixed) | caps off centre | mixed off centre | ink past the box | largest move |
|---|---|---|---|---|---|---|
| 02 | And Yet | 39 (0 / 39) | 0 → 0 | 35 → 0 | 0 → 0 | 18 px (texture) |
| 05 | Ice Cream | 1 (0 / 1) | 0 → 0 | 1 → 0 | 0 → 0 | 9 |
| 09 | Could a Superintelligence Do That? | 165 (112 / 53) | 87 → 0 | 50 → 0 | 4 → 0 | 37 |
| 10 | Sixteen Hours | 349 (121 / 228) | 97 → 0 | 227 → 0 | 0 → 0 | 31 |
| 11 | Sable Mini | 465 (62 / 403) | 13 → 0 | 266 → 0 | 0 → 0 | 6 |
| 12 | The World Doesn't End… | 198 (104 / 94) | 83 → 0 | 82 → 0 | 1 → 0 | 7 |
| 13 | First Try | 214 (186 / 28) | 169 → 0 | 22 → 0 | 8 → 2 | 44 |
| 14 | Prompt Critical | 285 (269 / 16) | 192 → 0 | 11 → 0 | 37 → 0 | 34 |
| 15 | Lead into Gold | 350 (175 / 175) | 174 → 0 | 174 → 0 | 8 → 1 | 10 |
| 16 | I Don't Want to Be Alarmist | 302 (184 / 118) | 137 → 0 | 117 → 0 | 7 → 0 | 44 |
| 17 | Ladder in the Dark | 38 (38 / 0) | 30 → 0 | 0 → 0 | 0 → 0 | 36 |
| 18 | Shut It Down | 506 (476 / 30) | 379 → 0 | 22 → 0 | 2 → 0 | 35 |
| | **all** (01, 03, 04, 06-08 and 19 use no fitText) | **2,912** | **1,361 → 0** | **1,007 → 0** | **67 → 3** | |

Moves are in the box's own pixels: often a texture, so a 44 px move on a 415 px poster word is 0.1 of its size. The 3 boxes still past their edge, by 0.1-1.1 px, have ink taller than the box: "(THE SECOND / CHANCE)", "NAME (256 LETTERS)" and "The Alchymists of this Towne.".

## Films whose pixels change

- **Released films (burned-in lyrics): all 19.** Every film's lyric ground moved: the scrim's halo in every film, and the panels in Nos. 11, 12, 14-19. Nos. 01 and 03 also change in the picture, and Nos. 02, 05 and 09-18 in their fitted plates, boards and chips (`174395d2`).
- **Clean cuts:** Nos. 01 and 03; with `174395d2`, also Nos. 02, 05 and 09-18.
- **The site's live lyrics** (ja / zh-Hans / en): every song, after a site deploy. No data changes: `public/lyrics/looks/*.json` hold the looks, not the positions.

## Evidence (kept)

`/Users/intenex/code/iabied-musical/out/text-align/` (in the main checkout, untracked):
- `sheets/NN-<id>.jpg`: one contact sheet per film. Each row is one of its worst lines before the fix, BEFORE | AFTER, cropped round the ground (round the words on a soft scrim), 4 lines per aspect, full-quality frames from the same picks in both runs.
- `key/`: the two reports and the main kinds of fix, before and after at full size:
  - Easy Call's header at 13.2, 52.6 and 211.5 s;
  - Lead into Gold's ribbon at 60.5 s, and the same ribbon live in Japanese;
  - No. 12's poem slip; No. 16's lantern slide;
  - No. 03's flap cards; No. 18's scoreboard and No. 02's card (fitText).
- `results/*.json.gz`: the check's raw results, before and after (films, live, fitted).

## Not covered / left

- **The Show's subtitles** (the book films, `public/show/subtitles/`, drawn by the site's HTML) are a different system and weren't checked.
- **No. 16's lantern slide** keeps its headroom over the words for the bouncing ball, as designed. The words are centred in the slide below that headroom, so with no ball the slide reads a little top-heavy.
- **Display type's extrusion** (Big Shoulders' stacked offset copies) falls outside the band. The face is what's centred, and its "shadow" hangs below-right.
- **4K:** the grounds' paddings are now in design units, so the final 4K pass draws them in proportion. That pass hasn't been run.
