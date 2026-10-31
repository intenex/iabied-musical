# Accuracy audit: the site's English against the book

The rule (docs/10-book.md): the book drives the direction, and every claim must be understood and accurate. The
translators found six places where the English said more than the book (fixed in fcda731a). This pass checks the
rest systematically. Branch `accuracy-audit` (from origin/main at 586b6482), worktree `out/wt-accuracy`; not merged,
nothing deployed.

**Scope.** Every factual claim attributed to the book or cited to a chapter in: the songs' programme notes
(src/site/copy/songs/*.ts: idea, why, analogy, libretto footnotes and their `book` sources, open), The Argument
(src/site/copy/argument.ts), What Now (src/site/copy/now.ts) and the homepage (src/site/copy/home.ts,
src/site/home/programme.ts, the catalog's claim and logline lines in src/content/catalog.ts).

**Method.** For each claim: find the passage in ref/book/chapters/ (never committed; quoted here only in a few
words), check numbers, hedges, order, attribution and quotes, and fix the English only where it overstates,
misstates or misattributes, keeping the voice and the length. Each fixed line is fixed the same way in
src/site/copy/lang/ja/ and lang/zh-Hans/ (glossary: docs/progress/i18n.md). Lyrics sung in the films are not
changed here: an inaccurate lyric is listed under **Lyrics flagged**.

**Checks:** `npx tsc --noEmit -p .`, `npx tsx tools/i18n/notes-check.ts`, `npx tsx tools/site/check-notes.ts`.

## Findings

Each row: where (field, and the footnote's marked words), before → after (the changed words only), and the passage
(chapter, part).

### No. 01 Easy Call (Introduction)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| footnote "Some things about the future" | "The book opens with a distinction" → "The book’s introduction turns on a distinction" | Introduction: the chapter opens with the 2023 one-sentence letter, MIRI's history and the thesis; the hard/easy distinction comes after |
| footnote "ice cube" | "add up to a certain outcome" → "a near-certain outcome" | Introduction, the lottery and the ice cube: the uncertainty adds up to a "near-certain prediction" |
| footnote "nobody's built it yet" | "a nuclear war; it never came" → "so far it hasn’t happened, because people have worked hard to prevent it" | Introduction, the closing pages: nuclear war has not happened "to date" |

Checked and kept: "30 to 50 years" (the book: thirty or fifty, as what most computer scientists in 2015 would have
said); "powered flight" for the book's heavier-than-air flight (the Wright brothers' 1903 flight; a fair plain
word); "the title of its last chapter" (Chapter 14 is the last numbered chapter; Closing Words is a short coda).
