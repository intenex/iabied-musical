# The December release: new June and Felix, five restaged songs, better figures in five more

**Now (25 December, 20:05):** the new June and Felix are live: all 36 scenes and the curtain call, project `iabied-interludes-2`. Live songs: Nos. 07, 09, 04, the figure fixes in 03, 05, 10 and 18 (all drawn with the cast as it was on 22 and 23 December), and **No. 16 in English (r21, project `iabied-i-dont-want-to-be-alarmist`, final cast)**. **Frames draw in this order:** 16 Japanese; then every English film (06, 02, 07, 09, 04); then 16 Chinese; then Japanese and Chinese song by song. The cutouts of 18, 03 and 10 are drawn with the final cast (old ones: `out/numbers/cutouts-before`) and are being patched into the live films in three languages (18 becomes r21/r10/r10, 03 r18/r7/r7, 10 r21/r8/r8); 10 is packed and checked in all three languages (deploy the whole folder), 18 in English; 03 and 18's other languages are being made. Not yet: those releases, then the homepage loop and trailer. Update this file after every step; delete it when all is live. The Mac was unplugged and shut at 19:41: renders wait for the charger (`give-way.sh`, `go-first.sh`, `render/load.ts`) and carry on by themselves.

## What goes out

| What | New | How |
|---|---|---|
| 07 Hopes and Copes, 09 Could a Superintelligence, 16 Alarmist, 06 Correct Nest, 02 And Yet | whole films | `docs/11-editing.md`, "Publish a film from this Mac"; en, ja, zh-Hans |
| 04 Go Hard | 0–15.9 and 188.7–211.3 s | staged plates |
| 03 Grown | 165.97–169.70 s (the mask is still landing at 169.03) | cutout `grown-actor` |
| 05 Ice Cream | 59.17–63.13 s | staged plates `ice-cream` |
| 10 Sixteen Hours | 45.77–49.95, 229.4–233.1 s | cutouts `sixteen-*` |
| 18 Shut It Down | 98.73–101.57 (the shot before the row ends its camera move earlier), 139.1–157.8 s | cutouts `shut-*` |

## Before a staged song's final frames

1. `bash tools/dev/edges.sh SONG` with `SHEET=`: nothing may change a frame before or after its cut. Done for 02, 04, 06, 07, 09, 16 (2026-12-22).
2. After the 16:9 frames: look at one frame a second, and at every place where a tile jumps between two frames. In No. 07 that found men standing in the curtain.
3. `out/numbers/stage-rel SONG lights` (0.2 s): where the light steps between two frames that aren't a cut. A lamp switched by a yes/no flag instead of a cue does that; so do intended flashes and an iris closing. Done for 02, 04, 06, 07, 09, 16 (2026-12-23): 09's day and night lamps now cross-fade. `stage SONG pops [tall] [FRAME COUNT]` finds props that vanish or jump, but builds every frame (3 a second): for spot checks.
4. `bash tools/dev/lyzone.sh SONG VIDEO [tall]`: the read-along over every shot. In 02 it covered four signs (raised on 2026-12-23).
5. To redo single pictures, delete them and run `plates.sh` again: it plays the shot and draws only what is missing.

## After the songs: the homepage

The hero loop and the trailer (`tools/trailer`, r12) still show shots of the old films of 02, 03, 04, 06, 07, 09, 10, 16, 18. The tiles and posters go out with each song (`tools/site/tile.sh`). When all songs are live: new hero loop, then the trailer, from the new films.

## State

- **Live (2026-12-23): 07 Hopes and Copes** in en (r19), ja and zh-Hans (r7), project `iabied-hopes-and-copes`, with its tile, poster, card and credits. Three of its old models stay credited while the trailer still shows its old globe shot (their `status` in `assets/models.json` says so).
- Then 09 (live), 04 (live), 05, the cutouts, 16, 06, 02: each in its three languages before the next, each waiting for 8 GB of free disk. The 9:16 framing of 09, 16, 06 and 02 was looked at shot by shot before their frames were drawn (`tools/dev/pair.sh` shows a moment in both shapes).
- The six songs' frames (16, 06, 02, then 07, 09 and 04 again) are queued one after another, each in its three languages before the next, drawn with `out/numbers/stage-show`. While they draw, leave `film.metal`, `water.metal`, `transport.metal`, `stage.metal`, `show/numbers/words` and `out/figure/cast` alone: the stage reads them when it starts.

## Each song, once its frames are in

1. Look: one frame a second, and the jump scan, in both shapes; page stills with the lyrics at 70% of every shot (`render/frames.ts --at …`: in No. 16 the card covered the dial's label at the punchline, which the pictures alone didn't show). `python3 tools/mvqa/flashmeter.py FILM --runs`: never more than three flashes in a second (24 December: all 19 live films, both shapes, are within it).
2. `STEPS="2 3 4 5" bash render/staged.sh <song> [ja|zh-Hans]`, `tools/site/tile.sh`, `scripts/og-cards.ts`.
3. Deploy the project, `bash tools/mvqa/checklive.sh <song>` (every file; a new project answers a few pieces with 522 in its first minute), then the catalogue, the site build, `scripts/preview-vercel.ts`, the deploy.
4. Delete the masters and, after the third language, the frames.

## 23 December, early: last checks of Nos. 16, 06 and 02 before their final frames

- **24 December, `pops` read again, entry by entry (04, 07, 02, 16, 06 in 16:9).** Rule: a line whose part is a performer, or a prop in somebody's hand, gets the frame before and the frame after looked at. That found props that left a hand in mid-shot: No. 16's pails (now thrown, kept, and set down) and No. 06's slates (now held from the cut, turned over between two hands on the word, and let hang from one). Also: No. 07's plinth and No. 02's toy car. No. 09: the Hostess carries the WOULD IT? card behind her hip and flicks it up, the crossed-out answers fall off their hooks, and the sun is hoisted out before the stage turns. In 9:16 the picture reaches above the lights, so props waiting overhead have to hang higher than 16:9 needs (`aloft()` in `quiz-sets.hpp`): a case lid, the sun and a plaque were showing there, and the night sky switched on in one frame.
- `stage SHOW pops` over all three: what is left is intended (camera flash, stamps, sparks of the paper fire, cards that flip up). Fixed: No. 16's evening paper is lifted off the tray, the boarding pass is in the lady's hand from the cut, REALLY swings out from behind OUT LOUD, THE ANSWERS spring up out of the drawer; No. 06's chalkboards come out from behind the captains' backs; No. 02's truck falls in from above the frame and cards grow as they flip.
- Lyrics over every shot in both shapes (`tools/dev/lyzone.sh`): No. 06 has its own label behind the words; No. 16's two trio lines have a card; signs, faces and counted things stand clear of the words in all three.
- Clothes: the T-shirt used to be left undrawn too close to an open coat's edge, so the background or a straight cut showed when the coat swung open. `wardrobe.py` `OPEN` keeps more of it. The new cuts of the four everyday outfits are in `out/figure/cast` (the ones before: `cast-before`). June and Felix scenes 00 to 06 were made with the old ones; their worst frames were looked at in the masters and show no gap. A comparison made with `JF_DRAFT` exaggerates it: the quick drape swings coats open further than the real one.
- `out/numbers/stage-final` and `stage-rel` are the build of this commit. Next: rebuild `out/dist-rc` before No. 16's and No. 06's films are made (the lyric code changed).
- No. 09 is live in English (r16, `iabied-could-a-superintelligence-do-that`), checked on the public page. Its Japanese and Chinese frames are drawing; `film09.sh` assembles each as it finishes.
- `tools/mvqa/livepatch.py` was tried end to end on half a second of No. 05 (seams 34 to 38 dB, everything else byte for byte the live film, 9 minutes). No. 05's Neanderthal and stork models aren't on this Mac: fine, no changed second is in their sections, and the tool checks that.
- When a staged song's frames are deleted, keep the seconds the homepage loop and the trailer will use (No. 09: 9.5 to 13.5 and 150 to 170 s, all looks).
- **No. 09 is live in English (r16), Japanese and Chinese (r5), 23 December.** Its frames are deleted except 9.5 to 13.5 and 150 to 170 s, all looks, for the homepage loop and the trailer.
- The 9:16 cuts of Nos. 06, 02 and 16 were scanned for props that pop in or vanish: nothing beyond flames, snow and smoke.

## 23 December, morning

- **No. 04 Go Hard is live** in en (r16), ja and zh-Hans (r7), project `iabied-go-hard`: the new opening and ending, patched into the live films. English frames kept in `out/plates/go-hard` for the homepage and the trailer. The homepage tiles and share cards of 03, 04, 05, 10 and 18 show none of the old figures and stay.
- `out/pages/iabied-<song>` of every song that is live (03, 04, 05, 07, 09, 10, 18) holds only `_headers` and the tile now (the disk was nearly full). **Never deploy them as they are: a deploy is the whole project, and it would take the films offline.** To change one of those films, `livepatch.py` starts from the live stream; put the tile and all three languages in the folder first.
- `livepatch.py` compares the joins at a quarter of the size now: No. 10's film grain alone is 28 dB. No. 05's page needs the stork (its second verse loads it): the downloads of `stork` and `neanderthal` were still in `~/Downloads`, and are unpacked in `assets/models/`.
- The sailor suit's collar is one flap from the neck now (`costumes.py` `middy`), cut before No. 16's frames began. `costumes.py` keeps to `JF_CAST` like `wardrobe.py`.
- **No. 05 is patched and uploaded** (en r20, ja and zh-Hans r7, project `iabied-ice-cream`, every file checked). Nos. 18, 10 and 03 follow; the site switches to all four in one deploy, with the credits (the downloaded tiger is out, the body model is in for 03, 10, 18).
- No. 10's ending asked for the engineers' pictures ten frames before they exist, and the section failed to load: it waits for them now. That film is patched from a build of `90686d61a` (port 5181), the others from `6ea5b1264`.
- No. 16, 16:9: the lifeboat close-up (73.5 s) cut off Ada's cap and her wave. Fixed; those 49 frames are drawn again, and `stage-final` and `stage-rel` are that build.
- **Order from here (the user's: June and Felix first):** the patches, then June and Felix's other 30 scenes, then the frames of 16, 06 and 02. The song queue is stopped meanwhile (`plates.sh` keeps what is there). Two halves of the scenes run side by side under one `give-way.sh`: each frame is part CPU, part GPU.
- Homepage loop: `tools/trailer/hero.json` is the next cut (r13), with ten slow-motion moments of the new cast that the stage films itself (`JF_SLOW`). It needs No. 02's, 06's and 16's looks to be final, not their frames.
- Don't draw native stills while a page render runs (the patches): a page can lose a texture without an error. After a patch, compare the languages frame by frame over the new seconds: what differs should only be words.

## 23 December, afternoon

- **Nos. 03, 05, 10 and 18 are live** in three languages, each in its own Pages project: grown-not-crafted r17/r6/r6, ice-cream r20/r7/r7, sixteen-hours r20/r7/r7, shut-it-down r20/r9/r9 (en/ja/zh-Hans).
- No. 18 was packed twice: at three cuts the people were half transparent for one frame, because the cutout show's `to` lay past the page's cut and the shutter saw the next shot's camera. `cutout.hpp` now ends a shot where the camera jumps. After drawing cutouts, look at the last picture before and the first after every cut.
- `LOCAL=rN` on `livepatch.py` changes a version that is packed here but not live yet; ranges must then start and end on whole 4 s pieces.
- **June and Felix, interruptions:** macOS throws a long render off the graphics card now and then, about every 15 minutes ("Impacting Interactivity"). `show/june-felix/steady.py` goes on from the frame where it broke, with `out/june-felix/stage-steady`: the masters' engine plus one change, it hangs the clothes from the last cut on instead of the last 26 frames, so the folds are the same. It draws the last good frame again and compares: 42 dB or it plays the scene from its start. In real use: 87 to 93 dB. The log of each scene says so ("frame N again").
- **The masters' engine is commit `d29a7a6fe`.** `geometry.hpp` has changed since, and the baked `light.bin` belongs to the old one: a newer build stops with "Missing or stale room lighting". The curtain call is built from today's tree with that one file put back.
- Curtain call: Ada wore the old costume's shoulder pads over her new backpack straps, and her sleeve gaped at the armpit. Both fixed; looked at in 28 stills over the whole film, both shapes.
- No. 02 was looked at again, 48 moments in both shapes: nothing to fix.
- Each finished scene gets a contact sheet, a scan for single odd frames and its streaming copies while the next ones render. So far every flagged frame is a blink or a quick hand.
- Free disk swings by several GB with macOS's swap files. The masters stop below 2 GB.

## 24 December: the characters are redone

The user (23 December): far better, "insanely natural and perfect and flawless in every way", and no final renders before that. Done since, all in `main`:

- hands rest on things (`laid.hpp`), idle arms hang (`hang.hpp`), calm turns on the spot (`gait.hpp`), people stand where they don't cover each other
- new faces, eyes, lips and hair ends for all four; clothes cut and hung again, everyday and stage costumes
- the songs' gestures are ones people make: laced fingers, one hand over the other, arms folded, holding the sides when laughing (`puppet.hpp`: `CLASP`, `HEARTS`, `WAITING`, `FOLD`, `BELLY`, `SELFHUG`; hands that touch keep their places to each other, `Arm::meet`). `look.sh NAME poses …` shows the whole gesture book, `… fitting …` every costume, `stage SHOW widths [tall]` which shots are close-ups
- every close-up of Nos. 02, 04, 07, 09 and 16 looked at at full size: bow ties, loose curls, the gown's sleeves, the dial, the playing piece, props that crossed a face
- all 36 scenes looked at in both shapes, the curtain call shot by shot; `check-mouth`, `check-curtain`: clean

Then, in this order:

1. Light at full quality: `light.sh 2048 5.35`, `light.sh --curtain 1536 7.4`.
2. `build.sh --fine`, `build.sh --fine --curtain`; stills from these builds, and only then the masters: `movies.py --pair --fine` (all 36), `movies.py --curtain --fine`, under `tools/dev/give-way.sh`. A changed shader, light, pose or build makes the finished ones stale.
3. `RELEASE.md`, with the body model's credit row.
4. Nos. 16, 06 and 02 with the new cast: every shot has been looked at again; frames, then release.
5. Nos. 07, 09 and 04 again, and the patched seconds of 03, 05, 10 and 18: they are live with the cast of 22 December. Their old frames in `out/plates` are deleted or stale: draw with `FRESH=1`.

## 25 December: whole-song scans, and what they found

Every song was scanned in both shapes before its last frames (`show/numbers/scan.sh`, `docs/numbers.md`):

- `faces`: nobody's arm or prop across a face, nothing pushed into a head. Fixed in 02, 06, 07, 09, 16.
- `cropped`: nobody cut by the side of the picture, mostly in 9:16. Fixed in 02, 06, 07, 09, 16. Left on purpose: in No. 16 the girl walks in at 105.0 s; in No. 04 the curtain closes over the student at 209 s.
- `stage SHOW shots` now prints what each picture holds beside its time, so a time in a scan leads to its `shoot(...)` line.
- No. 16, found by eye at full size: steam was a string of grey balls (silk ribbons now, only where a fire is put out), a candle stood across a paper nurse's face (it melts), the globe's lower half showed between the steps below the stage in 9:16 (`portal()` has a black board now). **So: look at the 9:16 frames at full height, the steps and the ceiling included.**
- **Lyrics over the picture** (`tools/dev/lyzone.sh`): every shot of all six songs, both shapes, looked at. Raised, widened or turned in 02, 04, 06, 07 and 09 where the card covered a sign, a face or a number; signs people hold up are sharp in 02. `cropped` was run again after that: the last greenhouse shot of 06 had lost Dr. Okafor. **After any change of framing run both.**
- **No. 18's cards:** Ada holds hers by the lower edge (the grip was measured for grown hands), Felix's hand lies on her coat, and no skin shows beside a collar zipped to the chin (`collar_only` in `costumes.py`).
