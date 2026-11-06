# site-critic: the whole live site, walked as a first-time visitor (sweep 8)

## RESUME HERE

Done. Batches 1 and 2 went to the director for merging. Next command, to walk it again: `npx tsx tools/site/site-walk.mts --base <a build> --out out/site-critic/walk`, then the other checks below.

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
| 5 | ja, zh headings | A line starting on a lone 。 or ，(The Argument's closing title, step lines, the homepage's ideas); single characters alone on a last line, in headings, tiles, chips and paragraphs | `word-break: keep-all` with `overflow-wrap: anywhere` breaks a long run anywhere; `max-width` in `ch` is about half as many characters in these scripts | display lines balance (Japanese by phrase where the browser can); running text `text-wrap: pretty`; those headings measured in `em` | `site-walk`: 55 distinct bad breaks on live across six pages, 0 after on the four pages re-walked (/, /songs, /argument, /now, at four sizes in three languages). A few of the 55 were the checker's own overcount of one line in nested elements |
| 6 | homepage, a phone on its side | The hero was 640 px tall on a 390 px screen: Play the trailer was below the fold | `min-height: max(640px, 100svh)` | a compact hero on short screens | by eye at 844x390 |
| 7 | song page, a phone on its side | Before playing, the film was 290 px wide, too small for its own title | the desktop's margins in `--sp-w` | the film takes the screen's height | by eye |
| 8 | homepage from about 1500 px wide | The title's second row broke, "EVERYONE / DIES." | the copy's `max-width` of 1040 px | 1400 px | by eye at 1920, 2560 |
| 9 | The Argument, wide screens | The opening sat left of the page's centred thread | no auto margin | centred | by eye at 1920, 3840 |
| 10 | 3840x2160 at 100% scaling | Tiny type, a screen-wide tile with a small preview, columns in a corner | px caps made for desktops | `big-screen.css`: the 1920 layout at twice the size. CSS zoom doubles vw and vh, so what's sized by the screen says half; the read-along overlay measures in screen pixels and stays at scale 1 | `site-walk`, `show-walk`, by eye (en, zh, the Show, the lyric overlay) |
| 11 | any page, scrolled | Text ghosting through the header | header alpha 0.82 | 0.93 | by eye |
| 12 | feature tile | A soft picture on a screen of DPR 1 | the small preview unless DPR x 600 > 700 | sized from the screen's width | by code |
| 13 | phone | Small tap targets (the ideas' song links, footers, the wordmark, "Watch it first") | 17-23 px tall | a larger hit area without moving the type | by code |
| 14 | the Show, song page in full screen | The controls faded out from under a resting mouse, and the next click fell through to the film and paused it | the idle timer ignored hover | they stay while a mouse rests on them | by code; `autoplay-check` clicks a header link |
| 15 | the Show | The scrubber had no name for a screen reader | a plain div | `role="slider"`, its time, in three languages | by code |
| 16 | song page, ja and zh on a phone | Seven titles ran off the screen's right edge: four in Japanese (あなたが死んでも、世界は終わらない by 319 px, 不安をあおる気はないけれど, アイスクリーム, セーブル・ミニ), three in Chinese (你死了，世界也不会终结 by 240 px, 我可不想危言耸听, 希望与自我安慰) | `.sp-w { white-space: pre }` at the Latin title's size | the word may wrap in these scripts; a size that fits a seven-character word on a phone | `site-walk` |
| 17 | libretto, ja and zh | A translated lyric broke inside a word (ストレー/トで) | normal CJK breaking, though the lines are written in spaced phrases | `.lb-tr` breaks at its spaces | by eye |
| 17b | lists, ja and zh | A title with a space broke inside a word in the songs' running order (作ったんじゃな/い 育てたんだ) | normal CJK breaking | the running order, tiles and neighbours break at the space, by phrase in Japanese where the browser can | `site-walk`, by eye |
| 18 | libretto on a phone | The amber numbers (14x15 px) and the times (32x11 px) were hard to hit | small type, no hit area | a larger hit area without moving the words | by code |

## Walked and found fine

- Every song page's film starts on the first press through hls.js, moving 0.4-1.1 s after the click, with no film-failed card and no console errors (19 of 19 on live, desktop, English, before fix 1). After the fixes the full `song-play-check` ran on Go Hard (keys, scrub, full screen, end card) and on First Try and Where There's Life on a phone (scrub, language switch, rotate); it wasn't re-run on all 19, but the key handling is shared code.
- The language switch keeps the place (song page, the Show, the trailer). A phone turned round keeps the place and changes cut.
- The Show: the lobby, the seat, the chrome hiding, subtitles and C, deep links, the programme, Pause for questions' card and a side question, Resume after a reload. A shared link asks for one tap, then hand-offs need none; leaving stops the sound.
- The header's Sources fold, the phone menu, the language menu, a libretto note, a doubt's answer, What Now's letter and picker: open and fit, at desktop and phone size.
- Speed: no layout shift on any page walked (CLS 0.000); first paint median 1.2 s, slowest 4.4 s, on a machine at load 300-400; 290 KB of script on the homepage, already split by page. No cheap win left that a viewer would notice.
- Links: 67 external (Sketchfab answers 202 to a script, ifanyonebuildsit.com 429; neither is a broken link) and 54 internal all answer. Unknown addresses land on the homepage or the songs index with a 404 status, by design (`scripts/share-pages.ts`).
- Copy: a dictionary pass over the English found no typos, and a search of `src/site/copy` found no stale claims about live lyrics. The translations weren't proofread. No wording was changed.

## Couldn't check, or left

- Real phones, a real TV and Safari: everything here is Chrome for Testing with emulated sizes. `big-screen.css` relies on CSS zoom doubling vw and vh: Chrome and Playwright's WebKit both do (a small test page; the site itself wasn't walked in WebKit).
- Headless Chrome ignores the autoplay policy, so `autoplay-check` enforces the rule itself. It tests the site's response, not the browser's.
- A film starts at 480p on a fast link and steps up after some seconds: that's `site-player`'s ABR work, not changed here.
- Backstage (`/explore/`) stays English and isn't under `big-screen.css`. Its start page, research library and map were walked on live at desktop and phone size: no console errors or overflow. The overlaps the walk first flagged there were the contents of closed folds (the walker now skips them; one screen checked by eye). The exhibits themselves weren't tried one by one.
- With the chrome up on a phone on its side, the transport covers the film's lyrics. It fades after 2.8 s, and the lyrics are part of the picture, so this was left.
