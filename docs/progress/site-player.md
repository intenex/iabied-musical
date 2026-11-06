# site-player: the player's stuck subtitles and playback on any screen, any link (sweep 8)

## RESUME HERE

- **Done:** note 1's fix (`seekFilm`, per-source first frame) with its regression test, `tools/site/seek-subs-check.ts`.
- **Trying:** note 2 (hls.js wherever MSE exists, a large buffer, recovery from network drops, a watchdog, the encode ladder, the playback lab).
- **Next command:** `npx tsx tools/site/seek-subs-check.ts --base http://127.0.0.1:5423 --net`

## Note 1: stuck subtitles

**Root cause (reproduced, then fixed).** `seekFilm()` deferred a seek when `readyState < 2` to a one-time `loadeddata` listener. `loadeddata` fires once per source, so a second seek while a first seek's fetch had readyState low waited for ever. The second seek was lost: the film played on from the first target, `pendingSeek` kept the second target, and `filmTime()` returned it for the rest of the film. Subtitles, the scrub bar and the clock all read `filmTime()`, so all three froze.

Before the fix, `tools/site/seek-subs-check.ts --only show` (Chrome for Testing, `book-01`):

```
FAIL a drag lands where it was let go (at 54.3, wanted 19.6)
FAIL paused, dragged far back, played: subtitles follow (28/28 wrong; t 61.37: shows ""Galvanic is pleased to offer you the po", wants "If anyone builds a superintelligence, th")
FAIL paused, dragged far back, played: clock follows (28/28 wrong)
FAIL paused, dragged far back, played: bar follows (28/28 wrong)
FAIL two quick clicks far back, played: subtitles follow (28/28 wrong)
FAIL dragged while playing: subtitles follow (28/28 wrong)
10 FAILED
```

After: all ok. The song page shares `seekFilm`, so its clock was affected the same way; it has its own check in the test.

**The fix (`src/site/Player.tsx`).** The Safari quirk the deferral guards against applies only before a source's first frame. So the player now remembers "first frame seen" per element (`framed`, reset on `emptied`), seeks directly once it has been seen, lands a waiting seek on any sign of a frame (`loadeddata`, `canplay`, `playing`, `seeked`, `timeupdate`), and `filmTime()` lands one itself if it finds the element has a frame.
