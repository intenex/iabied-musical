# Read-along lyrics in other languages

A language's films are rendered with these same lines burned in (`?lang=<id>`, docs/i18n-add-a-language.md). What follows is the fallback path for a film not yet rendered in the language, and the format of the lines, which both paths share.

The site can play any film **without** its burned-in English lyrics (a "clean" cut, rendered with
`?lyrics=0`) and draw the read-along lyrics live on top, in any language, with the film's own lyric
layer (`drawLyrics` in `src/cinema/kit/lyrics.ts`) and the exact look each shot gives its lines.

```
public/lyrics/
  README.md            this file
  looks/<song-id>.json the film's per-frame lyric looks + its English timed lines (made by tools/i18n/looks.ts)
  ja/<song-id>.json    Japanese
  zh-Hans/<song-id>.json  Simplified Chinese (mainland)
  <lang>/<song-id>.json   any new language: one new folder (BCP 47 tag), then add it to LANGS in src/i18n/langs.ts
```

## A language file

```json
{
  "lang": "ja",
  "song": "grown-not-crafted",
  "title": "作ったんじゃない、育ったんだ",
  "lines": [
    { "i": 0, "voice": "spoken", "en": "Once upon a ti—", "text": "むかし むかし" },
    { "i": 1, "voice": "lead", "en": "…", "text": "…" }
  ]
}
```

- `i` is the line's index in `songs/NN-<song-id>/timing.json` (`lines[].index`). Every line of the take has
  an entry, sung or spoken, in order. `voice` and `en` are the English reference (they are not drawn; keep
  them so an editor can check each line against the original).
- `text` is what is drawn. **Spaces split it into karaoke units**: each unit lights up, word by word like the
  English, over its share of the English line's sung time. Units are shown with a word gap between them, as
  Japanese and Chinese lyric subtitles usually are. Keep units short (2–8 characters): the line wraps only at
  unit breaks, and each unit is one beat of the read-along.
- Timing is automatic: the line keeps the English line's start and end, and its units share the English
  words' **sung** time (the pauses between English words are skipped) in proportion to their length
  (a kana or a Chinese character = 1, a kanji ≈ 1.6 morae, Latin letters ≈ 1/3 each, punctuation 0).
  A unit boundary close to an English word boundary snaps to it, so units start on a sung onset.
- Optional, per line:
  - `"units": ["…", "…"]` gives the units explicitly (use it when a unit must contain a space, e.g. a Latin
    name inside a Japanese line). `text` is then ignored for timing (keep it the same words, for reading).
  - `"at": [0, 3, 5]` pins each unit to the English word it starts on (indices into the English line's
    `words`, increasing, first one 0): exact sync for a line whose pauses must land on particular words.
  - `"w": [1, 2, 1]` overrides the units' relative lengths.
- Punctuation: no full stop (`。`) at line ends and no `、` between units (the gap is the comma). `？` `！`
  `「」` `…` are fine. A line that is a single English word may be a single unit.
- Backing vocals in parentheses in the English (`(Said the scorpion-god)`) are translated without the
  parentheses: the layer already draws backing lines as a smaller echo.

## Checks and tools

- `npx tsx tools/i18n/check.ts [lang]` checks every file against timing.json: every line present, in order,
  non-empty, and each unit's lit time long enough to read (it prints the shortest units).
- `python3 tools/i18n/skeleton.py <lang>` writes a new language's files with every line's `en`, `voice` and
  an empty `text` (existing translations are kept).
- `npx tsx tools/i18n/looks.ts` regenerates `looks/` (needs the dev server; see docs/i18n-add-a-language.md).
