# site-critic: the whole live site, walked as a first-time visitor (sweep 8)

Branch `site-critic`; nothing deployed by this builder (the director merges and deploys).

## How it was walked

Chrome for Testing, one browser at a time, on a Mac at load 300-400.

- `tools/site/site-walk.mts`: every page, viewport and language: overflow, clipped or overlapping text, CJK line breaks, untranslated strings, tap targets, broken images, console errors, CLS, LCP. Screens go to its `--out`.
- `tools/site/song-play-check.mts`: each song page's player (first press, keys, scrub, full screen, end card, language switch, rotate).
- `tools/site/trailer-check.mts`: the trailer (keys, language switch, rotate, end card).
- `tools/site/show-walk.mts`: the Show (lobby, seat, subtitles, programme, side questions, Resume).
- `tools/site/autoplay-check.mts`: the browser's real autoplay rules (shared links, hand-offs, leaving a film).
