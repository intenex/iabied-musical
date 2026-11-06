# site-critic: the whole live site, walked as a first-time visitor (sweep 8)

Branch `site-critic`; nothing deployed by this builder (the director merges and deploys).

## How it was walked

Chrome for Testing, one browser at a time, on a Mac at load 300-400.

- `tools/site/site-walk.mts`: every page, viewport and language: overflow, clipped or overlapping text, CJK line breaks, untranslated strings, tap targets, broken images, console errors, CLS, LCP. Screens go to its `--out`.
- `tools/site/song-play-check.mts`: each song page's player (first press, keys, scrub, full screen, end card, language switch, rotate).
- `tools/site/trailer-check.mts`: the trailer (keys, language switch, rotate, end card).
- `tools/site/show-walk.mts`: the Show (lobby, seat, subtitles, programme, side questions, Resume).
- `tools/site/autoplay-check.mts`: the browser's real autoplay rules (shared links, hand-offs, leaving a film).

## Defects

Every row was reproduced on the live site or its code, fixed, and checked on a local production build unless it says otherwise.

| # | where | what a viewer saw | cause | fix | check |
|---|---|---|---|---|---|
| 1 | song page, all 19 | After the first press, Space could pause the film but never resume it, and the arrows did nothing | focus stayed on the hidden Play button: Space pressed it (play, then the click reached the screen behind it, which paused) | focus moves on to the transport's play and pause; a control keeps Space only if the keyboard came to it (`kit/keys.ts`, also used by the Show and the trailer) | `song-play-check` |
| 2 | trailer | The first Space to pause closed the trailer | focus was on its close button | focus on the dialog; Space, K, arrows, F | `trailer-check` |
| 3 | trailer on a phone | Turning the phone kept the wrong cut, letterboxed | the shape was read once on opening | it follows `resize`, at the same moment | `trailer-check` |
| 4 | the Show's programme | "The running order" ran over the header's What Now, Go deeper, Sources; on a phone on its side the close button sat under Menu | the drawer opened from the top of the screen, under the header's stacking | it opens under the header, and on a short screen scrolls as one | `show-walk`, by eye |
| 5 | ja, zh headings | A line starting on a lone 。 or ，(The Argument's closing title, step lines, the homepage's ideas); single characters alone on a last line, in headings, tiles, chips and paragraphs | `word-break: keep-all` with `overflow-wrap: anywhere` breaks a long run anywhere; `max-width` in `ch` is about half as many characters in these scripts | display lines balance (Japanese by phrase where the browser can); running text `text-wrap: pretty`; those headings measured in `em` | `site-walk`: 55 kinds of break before, 0 after, on the four pages walked at four sizes |
| 6 | homepage, a phone on its side | The hero was 640 px tall on a 390 px screen: Play the trailer was below the fold | `min-height: max(640px, 100svh)` | a compact hero on short screens | by eye at 844x390 |
| 7 | song page, a phone on its side | Before playing, the film was 290 px wide, too small for its own title | the desktop's margins in `--sp-w` | the film takes the screen's height | by eye |
| 8 | homepage from about 1500 px wide | The title's second row broke, "EVERYONE / DIES." | the copy's `max-width` of 1040 px | 1400 px | by eye at 1920, 2560 |
| 9 | The Argument, wide screens | The opening sat left of the page's centred thread | no auto margin | centred | by eye at 1920, 3840 |
| 10 | 3840x2160 at 100% scaling | Tiny type, a screen-wide tile with a small preview, columns in a corner | px caps made for desktops | `big-screen.css`: the 1920 layout at twice the size. CSS zoom doubles vw and vh, so what's sized by the screen says half; the read-along overlay measures in screen pixels and stays at scale 1 | `site-walk`, `show-walk`, by eye (en, zh, the Show, the lyric overlay) |
| 11 | any page, scrolled | Text ghosting through the header | header alpha 0.82 | 0.93 | by eye |
| 12 | feature tile | A soft picture on a screen of DPR 1 | the small preview unless DPR x 600 > 700 | sized from the screen's width | by code; the walk loads the larger cut |
| 13 | phone | Small tap targets (the ideas' song links, footers, the wordmark, "Watch it first") | 17-23 px tall | a larger hit area without moving the type | by code |
| 14 | the Show, song page in full screen | The controls faded out from under a resting mouse, and the next click fell through to the film and paused it | the idle timer ignored hover | they stay while a mouse rests on them | by code; `autoplay-check` clicks a header link |
| 15 | the Show | The scrubber had no name for a screen reader | a plain div | `role="slider"`, its time, in three languages | by code |
