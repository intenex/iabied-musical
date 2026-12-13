# Fit fix (sweep 10, round 10): ja / zh-Hans boxes, steps and breaks sized from the English

Branch `mv10-fit` (worktree `out/wt-cjkpins`), Opus builder, 2026-12-13. Work list: every BROKEN, ODD and CANNOT TELL
row of `out/review/mv10/critic10/fit-audit.md` except No. 14's `＝` underline (landed), plus No. 12's end card, No. 19's
wall title and No. 01's zh-Hans split-flap gap. Pairs: `out/review/mv10/fit/<NN>-<site>/director-pair.jpg` (main
checkout; English left, then before, then after; crops of 1920x1080 / 1080x1920 frames).

Gated head: 781f32937

| film | site | time | cause | fix | before → after (a viewer) |
|---|---|---|---|---|---|
| No. 14 `pc-3d` | test sheet on the clipboard (build S1/S3) | 147.3-149.8, 151.8-154.7 | `typeLine` stepped every glyph by the Latin 'M' advance (0.75 em); a kanji is 1 em | `songs/pc/sections/build-art.ts:148` sends a line with a glyph outside Latin-1 to `typeWide` (:171): each wide glyph steps by its measured width, a space between two wide glyphs (break mark) by nothing, `maxW` fits the sum | 停電でも冷却ポンプは… and 1回目 / 中止 / 1986年4月26日 overlapped into smudges; zh's question was spaced out letter by letter (全 厂 停 电) → clean typed lines; every row fits its sheet (the `maxW` rows shrink if needed; none overflowed) |
| No. 08 `stick-3d` | HOW WAS THAT ALLOWED? cards | ch1 75.96-81.0, 86.4; ch2 144.2-149.2, 154.6; final 216.4-221.4, 226.9 | `CARD_ASPECT` gave 0.27 card-heights per letter; a CJK character needs about 1.9 of those | `heroes/ps-stick.ts:433-439` `cardLen` (CJK = `CARD_CJK` 1.9 letters, a break-mark space 0) | そんなの / 凭什么 sat small on wide-margined cards (about 60% of HOW) → the same letter size as the one-character cards; the row stays narrower than English's in both aspects |
| No. 02 `andyet-3d` | AND YET stamp mark (every impression and the die's relief) | 69.8-73.1, 80.0, 113.3-116.6, 123.5, 156.8-175.5 | `drawMark` capped the word at 640 px, squeezing それでも to 0.52 | `heroes/cards-art.ts:1560` `MARK_CJK_SQUEEZE` 0.8 and :1598-1605: a CJK word (checked on the words as drawn, `T()`) is set smaller instead | それでも's kana drawn at half width → near-square glyphs, a little shorter, in the same stamp. At the film's distances the difference barely shows (pair at 72.0, 16:9). 9:16: no frame found where a mark reads at full size (tried 70.5-170); the texture is the same in both aspects. zh 然而 (unsqueezed) unchanged |
| No. 01 `easy-3d` | WILL NOT WIN stamp (ja) | 30.40-32.41 | maxWidth 860 squeezes 当たりません to 0.68 (English 0.77) | none: left | reads fine on the ticket at 32.3 (pair `01-stamp`) |
| No. 01 `easy-3d` | monumental split-flap board (zh-Hans) | 58.26-60.38 (and held), 122.1, 197.76-200.08 | the words' columns are copy.ts's English ones; 造出 is 2 cells, so 它 stood at column 7 after five blank flaps | `songs/easy/sections/chorus.ts:538-541` (solid scripts: a word at most one blank after the word before it on its row, only moved left) and :551 (a `MONO_BLANKS` cell skips a cell a moved word holds) | 造出 _ _ _ _ _ 它, 若 _ _ 有人 → 造出 _ 它, 若 _ 有人. ja unchanged (its words already sit one blank apart: 60.2 md5-equal, both aspects) |
| No. 16 `alarm-3d` | stencil 密閉・テスト on the test box (newspaper photo) | the PAPER shot, about 135.7-139.8 (the audit's 34.4-35.85 is not when it shows) | CANNOT TELL | none | fine: reads clearly on the lintel, no squeeze a viewer would see (pair `16-stencil`, 138.5) |
| No. 07 `hopes-3d` | the *cope footnote on the intro broadside (ja) | intro E, about 13.5-16.6 | CANNOT TELL | none | fine: four lines, centred, well clear of the sheet's foot (pair `07-footnote`, 15.8) |
| No. 14 `pc-3d` | the same sheet (CANNOT TELL row) | 148.5, 153.0 | = row 1 | = row 1 | confirmed and fixed |
| No. 12 `world-3d` | end card, the next line (ja) | about 297 to the end | `第{n}曲 「一発勝負」に続く`: a short and a long phrase, so 9:16's two-line fit broke inside the long one at the larger size | table `public/i18n/films/ja/the-world-doesnt-end-when-you-die.json` (both keys): `続きは第{n}曲 「一発勝負」` | 9:16 第13曲「一発 / 勝負」に続く → 続きは第13曲 / 「一発勝負」; 16:9 one line, same width |
| No. 19 `life-3d` | gilt wall title (ja) | 7.2-11.0 (the intro) | 命あるかぎり has no phrase break, so 9:16's two lines split it 命あるか / ぎり | table `public/i18n/films/ja/where-theres-life.json`: `命ある かぎり` | 9:16 命ある / かぎり; 16:9 one line, unchanged look. `SHARED.title.name` draws only in `GiltTitle` (intro-title.ts); the slate and end card have their own keys |

Not fixed, seen in passing: No. 19's title board headline (ja, 9:16, 8.5 s) breaks 世界が「もう終わり / だ」と確信し、
(`SHARED.title.lines[0]`): a table re-phrase like row 7's would fix it; left because it was outside row 7 and other
agents work on No. 19.

## English and ja identity

English byte-identical by construction (each new path is taken only for CJK text or `solidScript()`) and by frames,
md5-equal to the head before the change: No. 14 148.5, 153.0 (16:9, 9:16); No. 08 78.5 (both); No. 02 72.0 (both);
No. 01 31.6, 60.2 (both; 9:16 31.6 equal with a warm-up frame first, 112 dB off as the first frame of a cold page).
No. 01 ja 60.2 (both aspects) md5-equal: the board fix leaves ja alone. Nos. 12 and 19: ja tables only.

## Gates (on 781f32937, origin/main 3633eea9e merged)

- `nice -n 10 npx tsc --noEmit -p .`: clean.
- `tools/i18n/check.ts ja zh-Hans --song`: prompt-critical 93/93, point-a-stick 64/64, and-yet 58/58 (the old short
  unit #56 でも / 但 0.11 s), easy-call 77/77, the-world-doesnt-end-when-you-die 41/41, where-theres-life 53/53, both
  languages; no lyric touched.
- `tools/i18n/film-strings.mts --missing --lang ja,zh-Hans` over the six films: 0 new. One missing in No. 19 in both
  (`Nobody has built a superintelligence yet.`), from main's copy.ts, not this branch. It rewrote
  `public/i18n/films/en/prompt-critical.json` and `where-theres-life.json`; both reverted.

## changed: (re-render these for ja and zh-Hans; English unchanged everywhere)

- No. 14 `pc-3d`, ja and zh-Hans, 16:9 and 9:16: 145.3-292.0 (the sheet is typed from build's first shot; the room's
  clipboard keeps it to the end in a render that passes through build. Tight: 145.3-190.8).
- No. 08 `stick-3d`, ja and zh-Hans, 16:9 and 9:16: 75.0-91.5, 143.0-157.5, 215.0-229.0.
- No. 02 `andyet-3d`, ja only, 16:9 and 9:16: 68.0-89.3, 113.2-124.0, 154.0-176.0 (zh-Hans draws the same).
- No. 01 `easy-3d`, zh-Hans only, 16:9 and 9:16: 58.0-78.52, 121.8-138.28, 197.5-217.98.
- No. 12 `world-3d`, ja only, 16:9 and 9:16: 296.0-303.2.
- No. 19 `life-3d`, ja only, 16:9 and 9:16: 0-16.73.

Dev server 5620 stopped; nothing left running.

## Landing review (2026-12-13, ticket `out/review/mv10/critic10/fit-review.md`)

HOLD on row 2 only (No. 08): drop e16385ccc; rows 1 and 3-6 are ready. origin/main 859495c25 (wave 18) merged clean as
9e0162b27. **No. 08 9:16 final chorus collides:** `songs/stick/sections/final.ts` `signAt()` (9:16 only, passed as
`layout.at`) places the cards with its own copy of the old `CARD_ASPECT` (0.27 × `w.length`), while the hero now builds
そんなの / 凭什么 / 行？ wider, so the cards overlap: ja そんなの runs over あり at 218.5 and 220.5 (frames in
`out/review/mv10/critic10/fitv/b-stick-ja-p/`); zh 凭什么 over 这 and 行？ over 也 by the same arithmetic. ch1 and ch2
(stack layout) and every 16:9 layout use the cards' own widths and are clean. The fix for a later run: `signAt` uses the
hero's width (export `CARD_ASPECT` from `heroes/ps-stick.ts`); every ja / zh row then stays narrower than English's
THAT ALLOWED? row. Heroes: `cards-art.ts` loads only through `heroes/cards.ts` (No. 02's sections only), `ps-stick.ts`
only from No. 08's br2 / ch1 / ch2 / final. English md5-equal to main (with a warm-up frame): No. 14 148.5, 153.0
(16:9); No. 02 72.0, 167.0 (16:9); No. 01 60.2, 123.4 (9:16). No. 14 ja 195.0, 232.8, 240.0, 255.0 md5-equal to main
after the sheet is drawn: the change stays inside build. Ranges for the ja/zh line: No. 14 145.3-190.8; No. 02
68.0-89.3, 113.2-124.0, 154.0-176.0; No. 19 0-16.73; Nos. 01 and 12 are full renders already; No. 08 none (dropped).
Gates: tsc clean; i18n check 6/6 as the record; missing scan 0 new (the en lists it rewrote reverted).

## Row 2, second run (No. 08, after the landing review's HOLD)

Gated head: 32a3b4e7c

- **What was wrong:** `songs/stick/sections/final.ts` `signAt` (the 9:16 final chorus's two-line sign, `layout.at`) had
  its own copy of the old card width (`0.3 + 0.27 * w.length`), so after e16385ccc it spaced the cards for widths
  they no longer had: ja そんなの (2.35 card-heights, spaced for 1.38) ran over あり at 218.5-220.5.
- **Fix:** `heroes/ps-stick.ts` exports `CARD_ASPECT`; `signAt` uses it (`const aspect = CARD_ASPECT`). English: the
  same expression (`cardLen` returns the length when not a solid script / no CJK), so today's positions exactly.
- **Every layout of the four cards:** `git grep -n "signAt\|cardLen\|CARD_ASPECT" src/cinema` finds only this one copy.
  ch1 (16:9 row, 9:16 two rows), ch2 (lying, stacked, both aspects) and the final 16:9 row go through
  `AllowedCards.layoutOf`, which reads each card's built aspect. Every ja / zh row is no wider (in card-heights) than
  the English row it stands in for (ja そんなの+あり 3.68, zh 凭什么+这 2.66, against THAT ALLOWED? 4.11; one-row 16:9:
  ja 5.83, zh 4.81 against 6.33), so no row needed two rows or a shared reduction.
- **Measured (full size, px between neighbouring cards' paper; distance to the frame edges):** ch1 16:9 78.5: gaps
  39-42 (ja and zh), edges ja 117 / 114, zh 252 / 222. Final 9:16 218.5 and 220.5, top row: gap 23 (en 22), edges ja
  120 / 171, zh 225 / 306; bottom rows clear (no overlap). Final 16:9 218.5 ja: gaps 26-27, edges 280 / 429. ch1 9:16
  and ch2 (both aspects; the chessboard and sand defeat the automatic scan): checked by eye at 76.5, 78.5, 80.8, 145.0,
  147.5, 149.0: no side overlap, no card off the frame; the front row overlaps the back row's foot exactly as English
  does. Frames at 217.0 / 220.5 (final), 76.5-80.8 (ch1), 145.0-149.0 (ch2), both aspects, both languages.
- **English md5-equal to main** (main's `ps-stick.ts` and `final.ts` checked out in the tree, rendered, restored) at
  216.0, 218.5 and 220.5 in 16:9 and 9:16.
- **Gates:** `tsc` clean; `tools/i18n/check.ts ja zh-Hans --song point-a-stick` 64/64 both; `--missing` stick-3d: 0.
- Pair: `out/review/mv10/fit/08-cards/director-pair.jpg` (en | ja or zh before (main) | after, at 78.5, 147.5, 218.5,
  16:9 then 9:16).

changed: No. 08 `stick-3d`, ja and zh-Hans, 16:9 and 9:16: 75.0-91.5 (ch1 S4 ALLOWED and the reprise at 86.4),
143.0-157.5 (ch2 D and 154.6), 215.0-229.0 (final D and E).

## Landing review, second run (row 2, 2026-12-13)

READY: the No. 08 fix 32a3b4e7c holds; nothing to drop. origin/main f2cc481d9 (wave 19) merged clean as 4d2e0ac3d.
`final.ts` `signAt` now takes `ps-stick.ts`'s exported `CARD_ASPECT`. English is the same formula: `cardLen` returns
`w.length` when `!solidScript()`, so `max(0.82, 0.3 + 0.27 * w.length)` exactly as the old private copy. Every layout is
either `signAt` (final, 9:16) or `AllowedCards.layoutOf` (the built cards' aspects); `git grep` finds no other copy.
English final chorus md5-equal to main at 218.5 and 220.5, both aspects (warm-up 216.0 first). ja and zh-Hans, all three
choruses, both aspects (frames `out/review/mv10/critic10/fitv/s2-*`): no card overlaps a neighbour in its row, none
leaves the frame. Smallest neighbour gap / edge margin, px at 1920x1080 or 1080x1920 (red-border boxes):
ch1 16:9 ja 61 / 70, zh 62 / 221; ch1 9:16 ja about 34 / 134, zh 40 / 240; ch2 16:9 ja 49 / over 500, zh 49 / over 600;
ch2 9:16 ja 30 / 230, zh 28 / 254; final 16:9 ja 34 / 194, zh 40 / 220 (English 35 / 164); final 9:16 ja 40 / 120,
zh 41 / 228. The 9:16 stacked rows overlap vertically by design: the back row stands behind, as in English. Gates: tsc
clean; point-a-stick 64/64 both; missing 0. No. 08's cards exist only in ch1 (66.2-91.5), ch2 (134.5-157.5) and final
(206.8-229.0), so its ranges are 75.0-91.5, 143.0-157.5, 215.0-229.0.
