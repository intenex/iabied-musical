# Release and playback checks

[The show](https://everyonewilldie.com/show) ·
[Prologue](https://everyonewilldie.com/show/book-01) ·
[Questions](https://everyonewilldie.com/show/book-01/play) ·
[Finale](https://everyonewilldie.com/show/book-20)

The interludes include 21 scenes, 15 optional conversations and a separate curtain call.
Each has a 16∶9 and a 9∶16 cut, with four streaming sizes from 360p to
1080p. The native 4K masters stay in the [screening folder](README.md#watch).
Voice recordings, translations, song streams and the score come from the
same show as before.

## Check from a checkout

Run this manually from the repository root with the project dependencies
installed. It reads 74 master playlists and 296 variant playlists from the
interlude host. It checks the running order, camera pairs, dimensions and
timing against `public/show/timing` without downloading the video segments.

```sh
node_modules/.bin/tsx show/june-felix/check-streams.mts --live
```

Check the public player in addition to the streams. Open the Prologue in
a wide window and in portrait. In **Play along**, take the question near
the end and check the return to the kitchen. The overture cuts directly
to the Prologue. The curtain call ends on the existing end card.

## Make the streaming copies

Start with the [verified HD prints](README.md#make-the-films) and the
[scored finale](curtain/README.md#screen-the-bows-with-the-existing-cue).
Each command uses the local screening folder. The packer works on one
camera at a time and resumes from its checks.

```sh
src=show/june-felix
out=out/june-felix
python3 -B "$src/adaptive.py" --output "$out"
python3 -B "$src/adaptive.py" --output "$out" --curtain
python3 -B "$src/adaptive.py" --output "$out" --verify
python3 -B "$src/adaptive.py" --output "$out" --curtain --verify
python3 -B "$src/streams.py" --output "$out"
```

The last command checks all file names, sizes, SHA-256 digests and paired
revisions. New releases include the hashes of **both HD masters** in the
revision. Re-encoding either camera changes both stream paths and both
MP4 paths, even if the animation settings stayed the same. The output
is the revision map for
[scene-films.ts](../../src/show/scene-films.ts). Keep `book-20` in
`CURTAIN_CALL` because its score is attached after the silent render.
Check the candidate map against the local packages before shipping.

```sh
node_modules/.bin/tsx "$src/check-streams.mts" "$out"
node_modules/.bin/tsx "$src/local.mts" "$out" 5196 --adaptive --curtain
```

## Keep the phone backups with the streams

Build a **local** snapshot from the verified folder. Use a fresh destination
and point `--previous` at the last published snapshot. Keep its receipt
beside its `media/` directory. The example uses the local archive of this
release as the previous one.

```sh
previous=out/june-felix-pages
next=out/june-felix-pages-next
python3 -B "$src/snapshot.py" --output "$out" --previous "$previous" "$next"
python3 -B "$src/snapshot.py" --output "$out" --previous "$previous" "$next" --verify
```

The new folder contains `manifest.json` and `media/`. The manifest records
the current revisions and the size and SHA-256 digest of each file. The
snapshot retains all previous media URLs and rejects changes to the bytes
behind them. Only `_headers` and `current.json` can change at the same URL.
Use `--initial` only when starting an empty host. You can run the
local checks with `python3 -B -m unittest test_snapshot` from this directory.

For each new camera cut, [compact.py](compact.py) pairs the highest
suitable stream up to 720p with the original AAC audio. It checks frame
timestamps, audio packets and the 24 MiB limit. On a phone, open
[Just a Tool](https://everyonewilldie.com/show/book-11) and try rotating
during the phone pickup. See the [recovery tests](README.md#watch-on-a-phone)
for a missing playlist and a stall during a line.

## Returning to an open Show

`current.json` lists the active revision of each film and the previous
pairs available at this host. The Show requests it without caching when
a scene loads, comes on stage, resumes or returns to the foreground.
There is no background polling. The lookup runs alongside the timing
request and times out after 2.2 seconds. The browser saves only the
public list of revisions and their predecessors. After a reload or a
change of network, a server still on an earlier release cannot move the
player back. The saved list must also cover the version in the site
build. With storage blocked, the same check runs in memory for the life
of the tab. If the lookup fails, the player uses the newest valid list
it has or the version in the site build. Switching releases in an open
scene retains the playhead, pause state and choice of camera. If both
video sources failed, a newer release picks up from the radio play,
including any change of position while the picture was unavailable.

The snapshot is a release as soon as the host serves its index. Verify
the complete set, including the phone copies, **before** uploading.
Keep the current map in the site build too. A tab opened before the
lookup was introduced needs to load the new site once.

Run `node_modules/.bin/tsx show/june-felix/test-current.mts` offline to
test incomplete, malformed and stale snapshots. The
[phone tests](README.md#watch-on-a-phone) also exercise a running player.

## Release order

1. Use the dedicated **iabied-interludes-2** Pages project for the checked
   `media/` directory only. It includes the HLS directories, `play/`,
   `current.json` and `_headers`. A Pages upload replaces a complete snapshot. Keep the
   manifest, comparison reels, temporary files, scripts and editable sets
   outside the upload. The song projects have their own release directories.
2. Verify the new streams with `check-streams.mts --live` against the
   candidate checkout. Confirm both camera cuts are available before
   pushing the map to `main`.
   `python3 tools/site/point-show.py PROJECT` writes that map, the curtain
   call and the host from the project's own `current.json`, and refuses if
   any film in it isn't live.
3. Build the existing **iabied-musical** Vercel project from the merged
   `main` with `bash scripts/build-vercel.sh`. The song release computer
   supplies the ignored `public/films/*.mp4` fallbacks. Check these against
   the live deployment when preparing a site release on another machine.
   A fresh clone alone lacks the 38 fallback files.
4. Stage the prebuilt production deployment without switching the domains.
   Recheck the song catalogue, media files, current production deployment
   and `origin/main` before promotion. Rebuild if another release landed.
   Check the public player at both [everyonewilldie.com](https://everyonewilldie.com/show)
   and [the Vercel address](https://iabied-musical.vercel.app/show).

Release is manual. When a stream fails, the player can resume from its
compact MP4. A film-host outage falls back to the book audio and captions
on the site. A site rollback can promote the preceding Vercel
deployment, provided it still has the current songs. For an individual
scene, the previous `rN` revisions resolve to the original films host.
