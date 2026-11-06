# show-seamless: no pause between the Show's items (2026-11-02)

## RESUME HERE

- **State:** built and measured on branch `show-seamless` (worktree `out/wt-seamless`, dev server 5341), rebased onto main after the new Overture (`show-overture`, book-00 r8) and re-measured there. Not merged, not deployed.
- **To ship (the director):** merge `show-seamless` into main and deploy the site as usual. Nothing else changes: no films, no release folders.
- **Not verified on a real iPhone or desktop Safari.** WebKit was tested headless (Playwright's WebKit, native HLS). iOS's autoplay rules can't be tested headless; see "Phones and Safari" below for what the pool relies on.

The user (2026-11-01): "the loading between each section right now isn't very seamless, like when a June and Felix animation ends and the music video begins there's some pause in between. Ideally it would be insanely smooth and have no lag in between and it would just perfectly flow from one to the next when a user is in the play all in a row mode."

The Show (`/show`) is the only play-all path. The song page ends on a card with a "Play the next song" link, and nothing else on the site auto-advances.

## What the pause was

Measured with `tools/site/show-seams.ts` (below). Before the change, every hand-off did these things:

1. **A dip to black.** The screen faded to black over the item's last 200 ms, then came back up over 200 ms (`DIP_MS`). Each hand-off showed about 0.2 s of full black and 0.4 s of dimming.
2. **The controls popped up.** At the swap the transport reset to "nothing playing" for a frame. That woke the hidden chrome (the title bar and transport) for 2.8 s at every hand-off.
3. **Safari: about 150–215 ms of silence.** Safari's own HLS player takes ~150 ms from `play()` to sound, even when the stream is buffered. The play was only sent after the old item ended.
4. **Phones (by reasoning; not testable headless): a real stop.** Each item had a brand-new `<video>`. On iOS a new element neither preloads nor starts with sound until a tap unlocks it. So the hidden next item fetched nothing ahead, and its `play()` on hand-off was refused ("Tap to play"). The only exception would be WebKit's one-second grace after a tapped element ends.
5. **Soft starts.** Each new hls.js player began at the default bandwidth guess. It loaded a 480p test fragment first, so a film's first seconds could be soft.

Chrome's sound gap was already small (16–38 ms), because the next item was mounted and buffered 10 s ahead.

## What changed

| file | change |
|---|---|
| `src/site/media-pool.ts` (new) | `MediaPool`: four `<video>` elements made once per Show and reused for every film and radio play. `unlock()`, called inside any tap or key press (capture phase), asks each idle element to play and pause. iOS and Safari then let it preload and start with sound later, without a tap of its own. |
| `src/site/Player.tsx` | `FilmPlayer` takes an optional `pool`. With one, it borrows an element for its whole life: a new cut, the fallback or a retry reuses the element, and a pending seek is cleared when it's given back. hls.js now starts from the last film's measured bandwidth (`abrEwmaDefaultEstimate`, no test fragment) and keeps at most 30 s behind the play head (`backBufferLength`). |
| `src/site/ShowSlot.tsx` | Films and radio plays use the pool. A radio play's voice plays in a pooled `<video>`. Each slot reports `primed`: its first frame or sound is decoded where it will start (any cue applied), with more buffered behind it. |
| `src/site/Show.tsx` | **Straight cuts.** When an item ends by itself and the next one is primed, the player cuts at once: no dip, and the transport carries over, so hidden chrome stays hidden. The next item's `play()` goes out **START_LAG early**. That's the measured time this browser takes from `play()` to its clock moving: starts at 25 ms (Chrome, Firefox) or 150 ms (Safari), then re-measured on every hand-off. Its sound then starts as the old one's stops; the picture cuts on the old one's `ended`. The early start is undone if the viewer pauses or seeks back in that last moment. After a silent card, the play goes out at the cut. The dip now runs only for jumps (chapters, previous/next) and for a next item that isn't ready yet (a slow link). |
| `src/site/ShowData.tsx` | `PRELOAD_S` went from 10 to 20 s. The next item buffers ~20 s while the current one is already fully buffered. |
| `tools/site/show-seams.ts` (new) | The gap probe. |
| `tools/site/show-controls-check.ts` (new) | Checks the controls with the pool: next/previous, the strip, the arrow seek, the scrubber, play/pause, the element count. |

## Phones and Safari

- **Autoplay and preloading (iOS, and desktop Safari set to "Stop media with sound").**
  - WebKit lets a media element load ahead and start with sound only once a user gesture has unlocked it: a `play()` or `load()` during a tap.
  - The pool's elements are all unlocked by the first tap in the Show (the lobby's "Take your seat", Play, or any tap or key). Later taps unlock any element made since.
  - Each hand-off then plays an element that is already unlocked and already buffered.
  - **Not testable headless.** Playwright's WebKit doesn't enforce the gesture rules. One check on an iPhone is worth doing: play straight through 01 → Easy Call → 02 → And Yet, and watch that no "Tap to play" card appears.
- **Start lag.** Safari's own HLS player takes ~150 ms from `play()` to sound, so in Safari the next item's play goes out `START_LAG` early. It starts at 150 ms and then follows the measured value: the mean of the last few hand-offs, at most 400 ms.
  - Chrome and Firefox start a buffered element at once. Their hls.js `<video>` also plays on up to ~0.1 s past its listed duration (to the longer track's end), so a play sent early overlapped by 30–90 ms.
  - So there the play goes out on `ended`, inside the event, before the re-render: a 10–38 ms gap.
- **The first frame.** Safari sets up a video's picture only while the video is drawn. A cut to a video that waited with `visibility: hidden` flashed ~0.1 s of black, and drawing it only for the last 1.5 s didn't help.
  - So the item the show cuts to next is drawn the whole time it waits, just under the item on stage (`.show-slot.off.warm`, z-index 1 under 2).
  - The item on stage covers it: a film with its own opaque frame, or a radio play or card with a copy of the sky behind it (`backdrop`).
  - Other waiting slots stay `visibility: hidden`. Every slot off stage is `inert` and `aria-hidden`.
- **The ended event.** Safari reports a film as stopped a moment before its `ended` event. The transport counts an item at its end that moves on by itself as still playing, so the hidden chrome doesn't wake.
- **The film's real end.** A playlist's duration is off by up to ~0.15 s either way: Safari ended Easy Call 37 ms short of it, Chrome 96 ms past it. Once a stream is buffered to its end, the slot uses the buffer's end, so the early start is timed against the real end.

## Memory

- At the cut, the outgoing slot's element goes back to the pool. Its hls.js player is destroyed (its MSE buffers freed), and its `src` is removed and `load()`ed.
- hls.js keeps 20 s ahead and at most 30 s behind. (2026-11-06: since `site-player`, 120 s ahead and 90 s behind on a desktop, less on phones, in `src/site/stream.ts`; the next item also starts as soon as the current stream is all in, on a device with room. `docs/progress/site-player.md`.)
- At most two films hold buffers at once: the one on stage and the next one. During a side question, a third is parked.
- The pool starts with four elements and makes more only if all four are busy, which the Show never needs.

## How to measure again

```
npx tsx tools/site/show-seams.ts --base http://127.0.0.1:5341 --from book-01 --lead 24 [--aspect portrait] [--kbps 4000 --rtt 150]
WEBKIT_PATH=~/Library/Caches/ms-playwright/webkit-2368/pw_run.sh npx tsx tools/site/show-seams.ts --browser webkit --from book-01 --lead 24
npx tsx tools/site/show-controls-check.ts --base http://127.0.0.1:5341
```

- `--lead` is how far before the item's end to start. Use `PRELOAD_S` + 4: 24 now, 14 for the old code.
- `--from intermission` times the card → 10 hand-off.
- `--block book-02` makes book-02 a radio play.
- `--delay book-01:3500` holds each of book-01's stream requests 3.5 s, so it isn't ready at the hand-off.
- `--kbps`/`--rtt` slow the link once the page is up.
- **Run one probe at a time.** The screencast drops frames when the Mac is busy, so its "black at the cut" reads long; the in-page numbers are not affected.
- The probe's "near-black run" also counts black that's in the films themselves. Easy Call opens on near-black, and several songs end on black. Read it together with "frames decoded when it came on stage" and the saved frames (`--out`).

## The overture → prologue hand-off (after the `show-overture` merge)

The overture's `SEAMLESS_INTO` (`book-00` → `book-01`) is kept: that hand-off never dips. Now it is also a straight cut like every other hand-off. There's one difference: if the prologue isn't ready when the overture ends, the overture holds its last frame (which is the prologue's first) until the prologue can start, for up to `SEAMLESS_HOLD_MS` (12 s), then cuts anyway. The hold applies even to a "next" pressed by hand. Every other hand-off whose next item isn't ready still dips.
- Tested by holding back book-01's stream requests 3.5 s each (`--delay book-01:3500`): the overture held for 3.17 s, with no dip and the chrome hidden. The prologue then came up with its first frame already decoded.

**Re-measured on the merged code:**

| hand-off | Chrome: sound / dip / chrome | WebKit: sound / dip / chrome |
|---|---|---|
| overture (r8) → 01 | +35 ms / 0 / hidden | −1 / 0 / hidden |
| 01 → Easy Call | +35 / 0 / hidden | −131 / 0 / hidden |
| Easy Call → 02 | +9 / 0 / hidden | −86 / 0 / hidden |
| 09b → intermission card | — / 0 / hidden | |
| intermission → 10 | 0 / 0 / hidden | +70 / 0 / hidden |
| 19 → curtain call (radio play) | +29 / 0 / hidden | +1 / 0 / hidden |
| 02 radio play → And Yet | +20 / 0 / hidden | |
| 03 → its song, 9:16 | +34 / 0 / hidden | |

`show-controls-check.ts`: all 11 ok. `tsc`: clean.

## Measurements (2026-11-02)

**Setup:**
- Chrome for Testing and Playwright's WebKit, headless, against the live films.
- **Before:** the live site at `origin/main` (`--lead 14`).
- **After:** this branch on the dev server (`--lead 24`).

**Columns:**
- **sound:** the old item's clock stops → the new one's starts. Negative means a short overlap.
- **dip:** time the black overlay was more than half on.
- **chrome:** whether the hidden controls popped up at the hand-off.

The raw runs are in the session scratchpad (`seam/before2`, `after3`, `after6`).

| hand-off | before: sound / dip / chrome | after: sound / dip / chrome |
|---|---|---|
| overture film → 01 film | +40 ms / 233 ms / woke | −75 ms* / 0 / hidden |
| 01 → Easy Call (scene → song) | +31 / 199 / woke | **+31** / 0 / hidden |
| Easy Call → 02 (song → scene) | +10 / 199 / woke | **+10** / 0 / hidden |
| 09b → intermission card | — / 233 / woke | — / 0 / hidden |
| intermission → 10 | +21 / 216 / woke | **−12** / 0 / hidden |
| 19 → curtain call (song → radio play) | +22 / 217 / woke | **+16** / 0 / hidden |
| 02 radio play → And Yet | +33 / 200 / woke | −15* / 0 / hidden |
| 01 → Easy Call, 9:16 (390×780) | +27 / 216 / woke | **+38** (03 → its song) / 0 / hidden |
| Easy Call → 02, 9:16 | +30 / 217 / woke | −76* / 0 / hidden |
| 03 → its song, 6 Mbit/s, 100 ms RTT | +22 / 216 / woke | −94* / 0 / hidden |
| WebKit 01 → Easy Call | +248 / 318 / woke | **−130** / 0 / hidden |
| WebKit Easy Call → 02 | +211 / 218 / woke | **−56** / 0 / hidden |
| WebKit intermission → 10 | +450 / 217 / woke | +60* / 0 / hidden |
| WebKit 05 → Ice Cream, 9:16 | +434 / 385 / woke | −88* / 0 / hidden |

- **Bold** after-values are the final build (`after6`).
- \* marks `after3`. That build also sent Chrome's play early, which overlapped by 15–94 ms. The final build sends Chrome's play on `ended` (10–38 ms gaps).
- In both builds the dip is 0 and the chrome stays hidden.

**First frame at the cut:**
- The new item had 1–4 frames decoded when it came on stage, in every run.
- The screencast's near-black runs at the cut are the films' own black. Easy Call opens on near-black, and songs end on black. 01 → Easy Call's run before was shorter only because the popped-up chrome lit the frame.
- In WebKit the first frame used to come up ~0.1 s late, black. That's fixed by drawing the waiting item under the stage (frames checked at the cut, 9:16).

**Safari's overlap.**
- WebKit headless starts faster than its first 150 ms guess, so a first hand-off can overlap by 50–130 ms.
- The measured lag then takes over: from the second hand-off on, the overlap shrinks toward 0.
- **Worth a listen in real Safari.** If the overlap still reads as early, lower `START_LAG`'s Safari value in `Show.tsx`.

**Controls (`show-controls-check.ts`, all ok):**
- book-01 plays; → seeks +5 s; the scrubber lands at the middle; space pauses and plays.
- Shift+→ goes to Easy Call; Shift+← comes back.
- The strip jumps to 03, and 03 hands off to its song.
- One `<video>` element on the page, and the transport names the song.

**See-through check:**
- A radio play and the intermission card, each with the next film drawn under it, at 375 px and 960 px wide.
- Nothing of the film shows through: the sky copy covers it.

**Typecheck:** `npx tsc --noEmit -p .` is clean. The repo has no lint or test scripts.
