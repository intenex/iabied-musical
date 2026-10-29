# The show's subtitles in other languages

The spoken scenes between the songs (June and Felix in the kitchen, and their side questions) have English
subtitles that read along word by word from each scene's voiced timing (`public/show/timing/<clip>.json`).
Other languages are translated subtitle cards over the same timing:

```
public/show/subtitles/
  README.md              this file
  ja/<clip>.json         Japanese
  zh-Hans/<clip>.json    Simplified Chinese (mainland)
  <lang>/<clip>.json     any new language: one new folder (BCP 47 tag), then add it to LANGS in src/i18n/langs.ts
```

A clip is a scene (`book-01`) or a side question (`book-01~why-quit`), exactly as in `public/show/timing/`. Scenes
with no spoken lines (the overture, the knock, the curtain call) have no file. The player (`Subtitles` and
`RadioView` in `src/site/ShowRadio.tsx`) draws the viewer's language when its file exists, and English otherwise.

## A file

```json
{
  "lang": "ja",
  "clip": "book-01",
  "lines": [
    { "i": 0, "who": "FELIX", "en": "Sis! Keep it down, Ada's asleep. I have news.",
      "cards": [
      { "text": "ジューン！ 静かに\nエイダが寝てるんだ" },
      { "from": "I have", "text": "ニュースがある" }
    ] },
    { "i": 1, "who": "JUNE", "en": "So do I. You first.",
      "text": "私も。お先にどうぞ" }
  ]
}
```

- **One entry per spoken line**, in the timing file's order, with its `i` (`lines[].i`). `who` and `en` are the
  English reference: they aren't drawn, they let an editor check each line against the original, and the check
  flags a line whose English has changed since it was translated.
- **`text`** is a line shown as one card. **`cards`** splits a long line: the first card starts with the line;
  each later card names the English words it starts on (`"from": "I have"`, matched in order, case and punctuation
  ignored; a number is an English word index), and arrives just before those words are spoken. A card stays up
  until the next one; the line comes and goes exactly as the English line does.
- **A card is one or two rows**: put `\n` where the second row starts. If a row is too wide for a phone, the
  browser wraps it, so keep rows short.

## How to write them

Subtitles, not a transcript. The viewer is listening to English and reading you at the same time.

- **Rows**: Japanese 13–16 characters, Chinese 14–16 (the check warns over 16 and fails over 18). Two rows at most.
  Break rows at a natural phrase boundary: never inside a word or a compound, and in Japanese never between a word
  and its particle.
- **Cards**: split a long line at its pauses (the worksheet's ‖ marks) or between sentences, so each card arrives
  as that part is spoken. Give each card at least a second.
- **Reading speed** (characters a second, punctuation not counted): Japanese 6 is comfortable and 8 is the limit,
  Chinese 8 and 11. When a line is fast, condense it: keep the meaning, the joke and the argument, drop fillers,
  repetitions and the obvious.
- **Punctuation**, full-width only:
  - Japanese: `、。！？「」……` (and `『』` inside `「」`).
  - Chinese: `，。！？“”……：；` (and `‘’` inside `“”`).
  - A card doesn't end on `。`, `，` or `、`; it may end on `！`, `？` or `……`. A sentence break inside a card
    takes `。`.
  - A line that is cut off (the English ends in `—`) ends in `――` (Japanese) or `——` (Chinese).
  - Numbers in half-width digits (2015年, 91, 10%), except in set phrases.
  - Anything a character reads aloud or quotes goes in quotation marks.
- **Voices**: keep each character's personality (docs/progress/i18n.md, "The show's subtitles"), and use the
  glossary there so a term reads the same in the scenes, the songs and the site.
- **Hand-offs**: a scene's last line often runs straight into its song's first line, and some lines quote a
  song. Use that song's own translation (`public/lyrics/<lang>/<song>.json`) so the link survives.

## Checks and tools

```bash
npx tsx tools/i18n/subs-check.ts                  # every language: lines present, anchors match, rows, speed, punctuation
npx tsx tools/i18n/subs-check.ts ja --show        # every card with its time and reading speed
npx tsx tools/i18n/subs-check.ts --sheet          # the translator's worksheet: each line's timing, pauses and length budget
npx tsx tools/i18n/subs-check.ts ko --skeleton    # a new language: every clip's lines with their English (keeps translations)
```

A scene that is re-voiced (`tools/voice/voice.ts scene NN`) keeps its line indices unless lines were added or
removed; run the check after any re-voice, and fix what it flags (the English text, anchors that moved).
