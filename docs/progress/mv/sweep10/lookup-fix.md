# Lookup fix (sweep 10, round 10, branch `mv10-lookup`)

Small ja / zh-Hans faults found by reading code (`out/review/mv10/critic10/lookup-audit.md`, `split-review.md` item 6 (a),
`glyph-audit.md` and the subscript note), fixed before the release renders. English is byte-identical: every changed
code path computes the same values for English strings, and one English frame in each changed range per film is
md5-equal to main's (list below).

Gated head: 71ee0ec9f (the code; this record's commit on top)

| film | site | time | cause | fix (file:line) | before → after (what a viewer sees) |
|---|---|---|---|---|---|
| 11 Sable-Mini | V2 money, three banknote notifications | 92.98 / 93.96 / 94.90 (zh-Hans) | `copy.ts` `notes[].word` was translated (加密币…) and then used to look up the lyric word's time: NaN | `copy.ts:384-386` `word:` → `key:` (in `NOT_WORDS`, stays English); `v2-money.ts:245` reads `n.key` | zh: an empty phone, the notes never land → the three notes land on "crypto / lobbyist / freelance" as in English. ja had no entry for these words (they are on its `keep` list), so ja was right and is unchanged (frame md5-equal) |
| 11 Sable-Mini | P2 deck, your own Messages cards | 47.1-48.7 (ja, zh-Hans) | `pre1-deck.ts:48` tested `it.app === 'Messages'`, translated to メッセージ / 信息 | `copy.ts` deck rows: `kind: 'you'` on the five Messages rows; `pre1-deck.ts:37,48` tests `it.kind === 'you'` | your own messages looked like every other app's card → they carry the lighter "you" tint again |
| 14 Prompt Critical | DEF manual, red china-marker underlines | from 83.5 (ja) | `def-manual.ts:228` looked for ASCII `=`; the ja rows use the full-width `＝` (no space after it) | `def-manual.ts:228-230`: `search(/[=＝]/)`, and a space is measured after the sign only when the row has one (English: the same string as before). Code, not the table: the ASCII `=` would sit in the ja row as a narrow Latin glyph among full-width ones | ja: the underline ran under the whole row (即発＝今すぐ) → it underlines only 今すぐ / 止まらない, as English underlines RIGHT NOW |
| 16 Alarmist | intro programme card | 0-3.0 (ja, zh-Hans) | `al-film.ts` 'programme' took every all-caps line as a caps line; CJK has no case, so every line was big display caps | `sections/intro.ts`: `PROGRAMME_CAPS = [0, 2]` passed as `caps`; `heroes/al-film.ts` `CardSpec.caps?` (optional; unset = the old case test, so every other caller is unchanged) | five equal big lines → 平穏座 / 歴史の「ちょっぴり」 big, the three small lines in the small serif, as in English |
| 03 Grown | bridge persona readout, glitch on "friend" | 172.04-172.6 (ja, zh-Hans) | `bridge-mask.ts:189` blocked out `[AEIOU]`; CJK rows have none, so nothing was blocked | `bridge-mask.ts`: `MASK_GLITCH` (kana and CJK ideographs too); a CJK character is blocked when its offset % 3 is 1. English: the same output (checked for FRIENDLY, HELPFUL, FINE) | the rows only jumped and went red → お▮立ち, 友▮的, 乐▮助人, 没▮题: blocked, still readable |
| 08 Point a Stick | second bridge, `tagCard` (the title, the caption, PHYSICS / BIOLOGY / THE BRAIN) | 202.9-206.8 (ja, zh-Hans) | width = character count x 0.52 em (word) / 0.46 em (sub); a CJK glyph is a full em, and break-mark spaces counted too | `br2-cards.ts:250-262`: `tagLen()`: in a solid script, a CJK character counts 1 / em, a space 0; English: `length`, exactly as before (computed: 62.78, 32.51, 31.31, 33.70, 52.59, 24.72 before and after). The only other caller, br1's 1519 card, is digits: unchanged | the text ran into or past the tags' borders (ルールをどれだけ知っているか cut at both ends, 物理's sub past its tag) → every tag holds its text with English's inner margin, both aspects, nothing leaves the frame |
| 01 Easy Call | bridge page 1, oxygen callout | 140.3-144.6 (ja, zh-Hans) | `O₂`: the subscript ₂ is in none of the faces (Martian Mono, Noto Sans JP / SC, M PLUS 1 Code), so a system face drew it | tables: ja `酸素・新しい排ガス`, zh-Hans `氧气 · 新的废气` | O₂ with an odd small 2 → 酸素 / 氧气, a word a lay reader knows |

## Subscripts and superscripts (item 7)

`grep -n "[₀-₉⁰-⁹²³]"` over the ja and zh-Hans tables, each checked against the cmap of the face that draws it
(`out/i18n/venv`, fontTools; Noto from `public/.cache/i18n-fonts/*.cmap.json`):

- `₂` (U+2082) is in no house face and no CJK face. No. 01 `O₂ · NEW WASTE GAS`: rewritten (above). No. 09 `CO₂ FROM THE AIR`
  (ja, zh-Hans) is rewritten on `mv10-face` (二酸化炭素 / 二氧化碳), in review: not touched here. No. 01's `H₂O` entries are
  already words (水分子); zh-Hans `H₂O` on the keep list is drawn as English draws it.
- `¹ ² ³` (Latin-1) are in Martian Mono, Fraunces, Inter Tight, Noto Sans JP / SC and M PLUS 1 Code: No. 01 `~{n}¹³`
  (THERMAL MOTION), No. 06 `¹ 真実` / `² 善` / `² 做得对` (footnote marks, drawn by the same face as English) and the
  kept `E = mc²` stay. No frame needed: the face has the glyph.

## No. 10 Sixteen Hours: waits

`mv10-face` (which changes `heroes/sh-log.ts` near the banner and this film's tables) has not landed: `git grep banner
origin/main -- src/cinema/songs/sixteen/copy.ts` finds only a comment, no `LOG.banner` entry, and `origin/mv10-face` is not
an ancestor of `origin/main`. No. 10's four rows (S3 THE LOG SEES at 185.9, F7 THEOREM at 217-220, the ANSWERS CORRECT
and RIEMANN cues, the E2b CANNOT TELL at 138.6) are not started. Note for whoever takes them: the log's cues live in
`heroes/sh-log.ts`, a shared hero file (lines 377-379 and 457: cue by hour instead of text); `sections/br.ts:461` and
`sections/final.ts:463` are the film's own.

## English proofs

md5-equal to main (the director's 5619 server for 03, 08, 11, 14; this tree with the change stashed for 16), 1920x1080 16:9:
No. 11 48.0, 95.6; No. 14 84.3, 87.3; No. 16 0.8, 1.3, 1.8, 2.5; No. 03 171.0, 172.3; No. 08 203.6, 204.8, 206.3. No. 01 is
a table change in ja and zh-Hans only.

## Pairs

`out/review/mv10/lookup/<NN>-<site>/director-pair.jpg` (main checkout), 1400 px wide, each row EN | BEFORE | AFTER at the
same film time, crops of full-size frames; rows ja then zh-Hans (No. 11 money: zh-Hans then ja, the ja row unchanged).
`11-money` (95.6), `11-deck` (48.0), `14-def-underline` (87.3, ja), `16-programme` (1.8), `03-mask-glitch` (172.3),
`08-tags` (204.8: `director-pair.jpg` = 16:9 title and caption, `-16x9-stakes.jpg`, `-9x16.jpg`), `01-oxygen` (141.6).
For No. 08 and No. 16 the "before" is today's main's code (this tree with the change stashed): the 5619 server predates the
split fix that landed today for No. 08's caption.

## changed:

Per film, per language, per aspect (film seconds; generous, from the prop's first frame to its last):

- changed: No. 11 sable-mini, ja: 46.5-48.8 (16:9, 9:16)
- changed: No. 11 sable-mini, zh-Hans: 46.5-48.8, 92.5-96.8 (16:9, 9:16)
- changed: No. 14 prompt-critical, ja: 83.4-292.0 (16:9, 9:16; the marked manual page stays on the desk to the end)
- changed: No. 16 i-dont-want-to-be-alarmist, ja: 0-3.0 (16:9, 9:16)
- changed: No. 16 i-dont-want-to-be-alarmist, zh-Hans: 0-3.0 (16:9, 9:16)
- changed: No. 03 grown-not-crafted, ja: 171.9-173.7 (16:9, 9:16)
- changed: No. 03 grown-not-crafted, zh-Hans: 171.9-173.7 (16:9, 9:16)
- changed: No. 08 point-a-stick, ja: 202.9-206.8 (16:9, 9:16)
- changed: No. 08 point-a-stick, zh-Hans: 202.9-206.8 (16:9, 9:16)
- changed: No. 01 easy-call, ja: 140.2-144.7 (16:9, 9:16)
- changed: No. 01 easy-call, zh-Hans: 140.2-144.7 (16:9, 9:16)

English: no change in any film.

## Shared files

- `src/cinema/heroes/al-film.ts`: an optional `CardSpec.caps` field read only by the 'programme' style; only No. 16's
  `intro.ts` sets it. `drawCard` is called only by No. 16; the file is also loaded (for `NEWSREEL_FPS`, via `al-people.ts`)
  by No. 18's `sd-people.ts`, which is unaffected. Unset, the code is the old expression. Flag for the director: it is a
  hero outside the film's folder.
- Nothing else outside the films' own folders and tables.

## Gates
On 71ee0ec9f (origin/main merged at b6afc0731):
- `nice -n 10 npx tsc --noEmit -p .`: clean.
- `tools/i18n/check.ts ja zh-Hans --song` sable-mini 74/74, prompt-critical 93/93, i-dont-want-to-be-alarmist 64/64,
  grown-not-crafted 92/92, point-a-stick 64/64, easy-call 77/77 in both; short units only the old ones (No. 16 zh #2 这种,
  No. 03 #1 "m"); no lyric touched.
- `tools/i18n/film-strings.mts --missing --lang ja,zh-Hans` over the six films: 0 missing in both. It rewrote
  `public/i18n/films/en/sable-mini.json` and `prompt-critical.json`; both reverted.
- Dev server 5620 stopped; nothing left running.

## Landing review (2026-12-13, Opus)

READY TO LAND, with the ranges below (ticket: `out/review/mv10/critic10/lookup-review.md`). Merged `origin/main` at
fcb801376 (waves 13-15; clean, the same 16 files; No. 03's wave 13 fixes untouched: this branch changes only
`bridge-mask.ts` there). `tsc` clean after the merge.

- English byte-identical by the code (every changed expression returns the old value for an English string; `tagCard`'s
  width is `s.length * size * 0.52 + 6` exactly as before when `solidScript()` is off or the string has no CJK; the
  underline adds the old `' '` because every English and zh-Hans row has a space after its `=`) and by frames: md5-equal
  to main at 11 47.5 / 93.9, 14 87.3, 16 0.5 / 1.5 / 2.8, 03 172.3, 08 204.5 (both aspects where listed).
- The shared file (`heroes/al-film.ts`): proven. `caps` is optional, unset gives the old expression, only No. 16's intro
  sets it; No. 18 reaches the file only for the constant `NEWSREEL_FPS` (via `al-people.ts`) and never calls `drawCard`.
  No. 18 en 130 / 150 (16:9), 130 (9:16), ja 130 (16:9), 150 (9:16): md5-equal; en 45.0 (16:9, the first frame of a
  fresh page) 113 dB from main's: render noise (the film's own frame at 45.0 differs by 65 dB with seek history).
- Ranges recomputed from the code: No. 08's tags are on screen for the whole of shot G (from "And" 199.86 − 0.12 to
  br2's end 207.21), not 202.9-206.8: ja 200.5 differs from main (the title tag cut at both ends), 199.5 and 207.5 equal.
  No. 14's marked page is in def, hook, build, v3 and final only (not v2, not the outro); 117.3, 147.2, 264.0 equal.
  No. 03's glitch runs from "friend" 172.04 to the bridge's end 172.53.

changed: (ja and zh-Hans; English and No. 18 none; both aspects)
- changed: No. 11 sable-mini, ja: 46.5-48.8
- changed: No. 11 sable-mini, zh-Hans: 46.5-48.8, 92.5-96.8
- changed: No. 14 prompt-critical, ja: 83.8-117.2, 147.3-263.9
- changed: No. 16 i-dont-want-to-be-alarmist, ja and zh-Hans: 0-3.0
- changed: No. 03 grown-not-crafted, ja and zh-Hans: 171.9-172.7
- changed: No. 08 point-a-stick, ja and zh-Hans: 199.6-207.4
- changed: No. 01 easy-call, ja and zh-Hans: 140.2-144.7
