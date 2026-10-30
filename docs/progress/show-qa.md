# The Show's final QA before launch (2026-10-30)

The ask (the main session, for the user's "extremely polished in every regard and ready for launch"): find every
flaw a viewer would hit in https://iabied-musical.vercel.app/show, on desktop and on a phone, in English, Japanese
and Chinese; fix the site bugs on branch `show-qa`; list film, audio and script problems without re-rendering or
re-voicing anything.

## RESUME HERE

- **Branch `show-qa`**, cut from origin/main c2ad3f7c, pushed, not merged, nothing deployed. Every commit passes
  `npx tsc --noEmit -p .`; the head passes `npx vite build`. The worktree out/wt-show-qa was removed at the end.
- **For the main session:** review and merge `show-qa`, deploy, then the items under "Open" (one needs a real
  iPhone). The branch touches only site code: src/site/{Player,Show,ShowSlot,ShowData,ShowChapters}.tsx,
  src/site/show.css, src/site/kit/{Header.tsx,header.css}, and this note. It merges cleanly into origin/main as of f3f148f1.
- The test scripts (Chrome for Testing through Playwright, never the user's Chrome) lived in the session's scratch
  folder; their method is below, so they can be rewritten in minutes.

## What was checked

All on the live site (site fe6b6b7b, films and book release 1), fixes checked on a local build of the branch.

- **Every media file the Show uses** (242 checks): the 19 songs' HLS masters in both aspects, their 19 clean cuts,
  the 36 scene and side-question films; every variant playlist complete (ENDLIST), first and last segment 200,
  durations equal across variants and aspects; the 38 MP4 fallbacks (current: same bytes as the main tree's,
  re-exported with each rev); 37 timing files, 37 voiced audio files, 34 subtitle files per language, the 19 songs'
  looks and lyrics in ja and zh-Hans. Nothing missing, nothing stale. The live bundle's scene-film revs and
  CLEAN_LIVE match main.
- **The whole running order, 42 items** (overture, 19 scenes, 19 songs, the knock, the intermission, the curtain
  call): each item's start (the right film, rev, aspect and clean cut), a seek to the middle (plays on), a seek to
  4 s before the end, the dip and the hand-off (the next item playing about 0.3 s after its turn, a song picking up
  on the scene's vamp downbeat), the end card. Run in full in English at 1440x900, 390x844, 768x1024 and 844x390
  (a phone on its side), in Japanese at 390x844, in Chinese at 1440x900; in part at 375x812 (English) and 1440x900
  (Japanese). No 404s, no console errors, no failed requests.
- **Subtitles in Japanese and Chinese**, every translated card sampled with the film paused inside the card's
  window: the 19 scenes (434 cards in ja at 390x844, 452 in zh at 375x812) and the 15 side questions (113 in ja
  at 390x844, 120 in zh at 1440x900). All on time, in the right language, inside the screen and clear of the
  controls.
- **Read-along over the clean cuts:** 3 sung lines in each of the 19 songs in Chinese at 390x844 (the lyric
  canvases drawn), a frame of each song in Japanese; frames in English and Chinese at the same instants match.
- **Live language switches** en → ja → zh → en during a song (burned-in cut to clean cut and back, at the same
  place) and a scene (subtitles switch at once); the interface follows.
- **The rest of the house:** the lobby (Take your seat, Resume, Start from the overture, Start from a song, the
  mode), the programme drawer, keys (space, ←/→, shift+←/→, c, Escape; space on a focused button), resume after a
  reload (deep link and lobby), play-along side questions (chips in a scene's last seconds, the side film, back to
  the scene's end), the after card (moves on by itself after 15 s), the intermission, the curtain call, the end
  card, reduced motion (the cards arrive still), the tap-to-play card under a strict autoplay rule.
- **Network:** the films' host blocked (pages.dev unreachable), a slow 4G phone (1.6 Mbps, 150 ms), the request
  list before a phone's first frame.
- **Audio:** EBU R128 (ffmpeg ebur128) of all 56 items' audio, checked equal to the HLS audio within 0.1 LU on three
  items; the short-term loudness at every hand-off.

## Fixed (branch `show-qa`)

1. **Phones loaded two films for every item** (05ab7d34). FilmPlayer started each film with the 16:9 cut and
   switched to the 9:16 cut a frame later; with native HLS (Safari, and Chrome now) the replaced `<video>` kept
   downloading the 16:9 stream: about 3 MB more per item, and on a 1.6 Mbps phone the first frame came at 19.5 s
   instead of 15.4 s. The same race made **Resume after a reload restart the item at 0:00 on phones** (seen on
   live: saved at 1:03, resumed at 0:00; intermittent, when the cached 16:9 cut became ready before the switch and
   took the seek), and could drop the vamp-downbeat cue at a scene-to-song hand-off. The frame's shape is now
   measured before any stream is attached, and a replaced element's download is stopped.
2. **The knock that ends Act I was labelled as the overture** (b60d9258): "The Interactive Musical" over "A Knock"
   in the controls, the strip and the tab (`book-09b` parsed as scene 0). Its kicker is now its act, "Act I".
3. **The header's Menu button ran off phone screens on the Show** (b0d48f6d): with the Sources fold in the header
   it ended at x=408 on 390, 375 and 360 px screens in English (361 in Japanese at 360). Under 440 px the Show's
   header keeps the Menu and language buttons as icons (their names stay for screen readers); 320 px screens get a
   smaller wordmark (the homepage overflowed there too).
4. **The programme opened at the top of Act I** (9319afb0), focus on its close button, wherever the show was: one
   selector list matched the close button first. It now opens on (and scrolled to) the item that's playing.
5. **The controls didn't fit tablets** (2109b454): between 761 and about 1020 px the strip's 42 segments spilled
   under the mode switch, and at 768x1024 (an iPad held upright) the full-screen button was pushed off the screen
   in English and Japanese. The strip packs tighter below 1200 px, goes below 960 px (the programme lists every
   item), and the mode switch goes below 820 px (it stays in the programme and the lobby). On a phone on its side
   the subtitles sit just above the controls instead of over the characters' faces.
6. **A scene whose film can't load was skipped** (0585c258) with "Couldn't load … Skipping ahead": with the films'
   host blocked or down, all 36 scenes vanished while the songs played on from their MP4 fallbacks. A failed (or
   25-s-late) scene film now hands over to the scene's radio play, from where the film had got to: voice,
   subtitles and slate all come from the site itself.
7. **The programme's song lengths** came from the catalog's rounded minutes (Grown, Not Crafted 3:30 for a 3:45
   film) (24f03880); they now come from the released films' lengths, as on the homepage.
8. **Keyboard focus went invisible** (d3148a1f): with a control focused by keyboard, the chrome still faded 2.8 s
   after the last key, taking the focused control with it (opacity 0). It now stays up while a control in it or in
   the header has keyboard focus; after a mouse click it fades as before.
9. **The stage could be scrolled out of view** (9af1f164): the Show's frame was `overflow: hidden`, still a scroll
   box, and the closed programme gave it 690 px to scroll on phones; anything that scrolled an element into view
   (seen: a tap on a side question's chip by the test browser; a screen reader can do the same) shoved the stage
   up, leaving the controls at the top of a black screen. It's `overflow: clip` now.

## Open (for the main session or the user)

- **Seeking ahead in a site-served audio or MP4 stalls about 20 s in Chrome** (medium). The curtain call (and a
  scene's radio play, and a song's MP4 fallback) is served by Vercel over HTTP/2; seeking past what's buffered sends
  a second range request that waits behind the first, still-open stream on the same connection: the curtain call
  scrubbed to 1:43 resumed after 18.2 s, a song's MP4 fallback after 23 s. With HTTP/2 off the same request takes
  76 ms. The films (HLS from Cloudflare) are unaffected. Reloading the stalled element doesn't help (37 s). A remedy:
  give the radio slot its file whole (fetched as a Blob as it starts or while it's preloaded; the curtain call is
  2.4 MB, the scenes 0.4 to 2.7 MB), so its seeks need no range requests; the MP4 fallbacks can stay as they are.
- **iPhone hand-offs need a real iPhone check.** Each item is a new `<video>`. WebKit lets an unmuted element start
  without a tap only in the second after a tap-started element ends (gesture forwarding); the Show's hand-offs call
  play() about 0.3 s after `ended`, so the chain should hold, but after the intermission's 8-s card and the
  play-along card's 15-s countdown (no media playing) the next film probably shows "Tap to play". Under a simulated
  strict rule (play() only inside a tap) every hand-off asks for a tap.
- **Chrome now plays HLS natively** (desktop, Android), so `canPlayType` sends it past hls.js and its
  `capLevelToPlayerSize`: a 390 px phone climbs to the 1080p rendition (3 to 3.9 MB per 4-s segment, about 2.4 times
  the 720p data). Player.tsx's comment still says "everything else through hls.js". Low.
- **Audio levels** (no jarring jumps): scenes -18.0 LUFS (±0.3, by design), songs -14.5 to -18.1 (most -15 to -17),
  overture and curtain call -16.0, the knock -25.6 (a stinger). Songs that end big (Go Hard, First Try, Lead Into
  Gold, Ladder in the Dark, Could a Superintelligence Do That?) hand over to dialogue 6 to 9 LU quieter; they decay
  to silence in their last second, so the step is a musical ending. Outliers:
  - **No. 18 Shut It Down ends on a cut** (film audio, both aspects): its last 2 s decay from -14 to -25 dBFS RMS and
    stop at 3:15.95 still sounding (the Suno take itself ends there), straight into Scene 19. A 1 to 1.5 s fade in
    the film's audio would soften it.
  - Hopes and Copes is the quietest song (-18.1 LUFS, about 2.3 LU under the songs' average); Prompt Critical the
    loudest (-14.5).
- **Script and content** (voices unchanged):
  - Scene 16, line 8: "Would you put her on that plane?" The plane is set up only in the optional side question
    that follows ("you wouldn't board a plane at even the low number"); watched straight through, "that plane" has
    nothing to refer to.
  - Scene 14's side question says the test AIs "hacked a real company"; No. 04 Go Hard sings "hacked two companies".
  - Still open from the i18n rounds: No. 12's first line sings 予言 / 预言 (prophecy) where the notes say 予測 / 预测;
    the Chinese lyric files quote with 「」 in 13 songs (mainland usage is “”).
- **Films:** no problem seen in the frames sampled (the middle of all 42 items at four sizes, both languages' songs);
  this was not a shot-by-shot review. Words inside the films stay English in Japanese and Chinese, by design.
- Slow connections: before the first frame a phone also fetches the song's lyric timing (about 95 KB) for the scrub
  bar's section ticks, and the Sources fold's code (about 80 KB). Minor.

## How it was tested (to redo)

- Chrome for Testing (playwright-core's `chromium` channel with render/browser.ts's `NO_APP_COPY`; autoplay allowed
  except where noted), contexts at 1440x900, 768x1024 (touch), 390x844 and 375x812 (DPR 2, mobile, touch),
  844x390 (DPR 3, mobile).
- The walk: deep-link `/show/<first item>?lang=<l>`; per item wait for the media clock to move, record the
  master playlists requested; wake the controls (until `.show-chrome` is fully up), click the scrub bar at 50 %
  and at (d - 4)/d; poll `location.pathname`, the dip and the next item's clock. Under the machine's load (load
  average 30 to 460 during these runs) a click on controls still fading in falls through to the stage and pauses:
  wait for the controls before clicking.
- Subtitles: for each line and card, the window from `cueAt` (ShowData.tsx) and `timeCards` (src/i18n/subs.ts);
  pause the film inside it and read `.show-slot.on .subs-line` (the hidden slots keep their own subtitles).
- Loudness: `ffmpeg -i <file or HLS variant> -vn -af ebur128=peak=true:framelog=info -f null -`.
- A dev server for the branch must not share `node_modules/.vite` with the other sessions' servers: give it its own
  `cacheDir` through a wrapper config.
