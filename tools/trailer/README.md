# The trailer

A 1:58 trailer for the whole musical, cut from the released music videos. It's built in code, like the films: one edit file drives both cuts (16:9 and 9:16), the mix, the title cards and the homepage's media.

June and Felix's company are in it since the songs were restaged with them (December 2026). Every sung line plays over its own film at the same moment, so the burned-in read-along lyric is always in sync with what you hear.

## Files

| File | What it holds |
|---|---|
| `edit.json` | The edit: songs, every shot in order, the title cards (all on-screen words), and the sound-design cues |
| `build.py` | Builds the mix and both picture cuts from `edit.json` |
| `cards.html` + `cards.ts` | The title cards and song tags, drawn in canvas and rendered to ProRes 4444 with alpha |
| `sfx.py` | Makes the ElevenLabs sound kit (braams, impacts, risers, swells, tape stop) from its prompts |
| `patch.py` | New pictures for some shots of the live trailer, keeping its sound and every other shot: for a Mac without `out/trailer` (sound kit, plates) |
| `hero.json` + `hero.py` | The homepage's silent hero loop. A shot with `"native": true` is filmed by the stage program in slow motion (`JF_SLOW`, docs/numbers.md) |
| `loop.json` | The first hero loop's edit |
| `previews.json` + `previews.py` | The programme tiles: one seamless 3 to 5 s loop per song |
| `package.sh` | Packages everything for the films site: HLS, fallbacks, posters, loop and tiles |
| `audit.py` | Checks a mix without ears: loudness curve, spectrogram with the cuts marked, and clicks at boundaries |
| `listen.py` | A second pair of ears: an audio model reviews the mix against the edit list |
| `serve.py` | Serves `out/trailer/site` with CORS and range requests for local testing |
| `windows.py` | Finds the cuts in each plate and moves any shot, hero shot or tile that a film's re-edit left crossing one; `probe` looks at every shot's edges and middle at low resolution, with no plates |
| `hits.py` | Lists the trailer, hero and tile shots whose plate windows (film time, computed as `build2.py`, `hero.py` and `previews.py` do) overlap the release queue's pending ranges, per language, with the plate and shot cache paths; `--json`, `--selftest`, `--compare` (the round 9 hand log). Reads files only |
| `queue13-trailer.sh` | The whole unattended rev: waits for the film jobs, plates, windows, masters in three languages, hero, tiles, QA, packages, films deploy, site. Copy it to `out/queue/`, change `REV`, `NAME` and the baselines for the next rev |

**Before a trailer rebuild:** run `python3 -I tools/trailer/hits.py` on the final queue to see which shots the film releases change.
Plate and shot cache keys hold no film rev, so a build that does not move the old caches aside (as `queue17-trailer.sh` step 2 does) must first delete the paths it lists.

All outputs go to `out/trailer/`, which is gitignored and regenerable. The ElevenLabs kit is `out/trailer/sfx/`; `sfx.py` only makes the files that are missing, so keep that folder to keep the exact sounds.

## The current cut (r5): `edit5.json` + `build2.py`

Since r2 the trailer is one continuous piece of music: a composed score under the narration, then No. 01's last chorus. The picture is cut to its bar grid; `build2.py`'s docstring describes the model. r5 (2:30) has three changes from r4:
- the user's notes of 2026-10-29: every shot ends and starts clear of its film's own cuts, with no one-frame flashes;
- the melt is held, the fall is faster, and the 10% ad is held without the second 10% slide;
- the numbers line is voiced.

- **Narration recorded for the trailer.** `vo/numbers.mp3` is "Nobody knows how the numbers make it talk." in an ElevenLabs clone of No. 10's narrator. Its word times are in `vo/numbers.json` (ElevenLabs forced alignment). In the edit it is a `vo` entry with `file`, `wordsFile` and `trFrom` (the lyric line its translations come from).
- **Japanese and Chinese.** The same picture and sound get translated words.
  - The plates are rendered with `?lang=<lang>` (src/cinema/kit/i18n.ts, tables in `public/i18n/films/<lang>/`), so the words on screen in the films are translated too, and cached as `<plate>_<lang>.mp4`. Deleting a plate re-renders it. A film with no table yet stays English: rebuild once the tables land and pass the audit (docs/i18n-add-a-language.md).
  - The captions come from the site's lyric translations (`public/lyrics/<lang>/<song>.json`, matched by line), timed exactly as the site's read-along times them (`src/i18n/timing.ts`). A line's `tr.<lang>` overrides its text.
  - `caption: "tr"` captions a line only in translations: the go-hard log's words are on screen in English.
  - Each card's `i18n.<lang>` block holds its translated text and layout.
  - Fonts: Noto Serif/Sans JP and SC from Google Fonts, the faces the site uses.

```bash
npx tsx tools/trailer/cards.ts --edit tools/trailer/edit5.json [--lang ja|zh-Hans]          # the cards (one language)
npx tsx tools/trailer/cards.ts --edit tools/trailer/edit5.json --lang ja --still c-end:3.5  # a still to check type
~/.venvs/iabied-align/bin/python tools/trailer/build2.py --edit tools/trailer/edit5.json --name trailer5 --base http://127.0.0.1:5264 [--lang ja]
bash tools/trailer/package_trailer.sh trailer5 r5                                         # HLS, fallbacks, posters (per language: see the script)
```
`--base` must be a dev server of the films' code. Use a no-reload one (tools/i18n/vite.norld.config.ts), started after the last film edit.

## The shape (r1)

| Time | Section | Shots (`id`: song, line) |
|---|---|---|
| 0:00 | Cold open | `open-light`, `open-future`, `open-youcan`: No. 01's departures board. "Some things about the future, you can't know. Some things… you can." |
| 0:13 | Premise | card `c-race` "Right now, they're racing to build a mind smarter than all of us." · `chips`/`begin`/`tunnel`: No. 10 "Two hundred thousand computer chips… Begin." · `grown-talks`/`grown-made`: No. 03 "It talks. We didn't build it, we grew it… We don't know what we made." |
| 0:34 | The turn to fun | card `c-catchy` "The end of the world has never been this catchy." over No. 05's music box |
| 0:37 | The range, one hook per song, each with a song tag | `ice`, `andyet`, `gohard`, `hopes`, `quiz`, `alarm`, `sable` |
| 1:03 | The turn | tape stop, silence, `wont`: No. 10 "Sixteen hours, I could solve it… but I won't" · `hair` No. 14 · `topone` No. 17 · `firsttry` No. 13 · `shipmind` No. 08 "Not made of wood, but made of thought: a mind smarter than you and me" |
| 1:23 | Climax | `shut` No. 18 "Not a pause, not a promise… Shut it down!" · `lasthope`/`wherelife` No. 19 "But we will not put our last hope in doing nothing." → "Where there's life, there's hope!" |
| 1:39 | Title | `board`: No. 01's marquee spells the title as it's sung · card `c-title` · `coda`: "But nobody's built it yet… We can still decide." |
| 1:52 | End card | `c-end`, with No. 19's last "And win." under it |

The exact times are in `out/trailer/trailer-timeline.json` after a build.

## Recipes

- **Change any on-screen words** (cards, tags, end card): edit the card in `edit.json` › `cards`, then re-render the cards and rebuild. The 9:16 layout of a card is its `portrait` block.
- **Swap a hook**: change the shot's `src` and `line` (the lyric text exactly as in `songs/NN-*/timing.json`, and `n` for which occurrence). `pre`/`post` set the picture and audio around the sung words. In-points are keyed to lyric text, not timestamps, except where a shot is pinned to a film's own cut (`in` + `lead`).
- **A sliver of the next/previous film shot shows at a cut**: set `trimHead`/`trimTail` (seconds) on that shot. The picture moves to the film's own cut, and the audio keeps its pre-roll as a crossfaded J-cut.
- **A shot is too loud or quiet**: change its `lufs` (each shot's audio is normalised to it; the master then applies one gain to −14 LUFS). The shape of the trailer lives in these numbers.
- **Add or move a sound effect**: add or move an entry in `audio` with `at` set to a shot id and an `offset` in seconds. Run `python3 tools/trailer/sfx.py` to add new sounds to the kit (prompts in `sfx.py`).
- **Change a song tag's position** (when it collides with a film's lyrics): set the tag card's `pos` to `tl` (top left) or `bl` (bottom left).

## Commands

```bash
npx tsx tools/trailer/cards.ts                                   # render every card, both aspects (or --only id,id --aspect landscape)
npx tsx tools/trailer/cards.ts --still c-title:2.5               # a quick still to out/trailer/stills/
~/.venvs/iabied-align/bin/python tools/trailer/build.py --audio-only --name v9   # the mix alone (fast)
~/.venvs/iabied-align/bin/python -I tools/trailer/audit.py v9    # loudness/spectrogram/clicks -> out/trailer/look/v9-audit.png
python3 tools/trailer/listen.py v9                               # an audio model's review of the mix
~/.venvs/iabied-align/bin/python tools/trailer/build.py --draft --aspect landscape --name v9   # a quick picture cut
~/.venvs/iabied-align/bin/python tools/trailer/build.py --name trailer                         # the masters, both aspects
bash tools/trailer/package.sh                                    # HLS, fallbacks, posters, loop, tiles -> out/trailer/site/<rev>/
```

## Release

The homepage reads its media from `https://iabied-films.pages.dev/trailer/<rev>/` (`src/site/home/media.ts`, `TRAILER_REV`).

1. Bump `rev` in `edit.json` and `TRAILER_REV` for a new version, so old caches never mix with new files.
2. Run `package.sh`.
3. Copy `out/trailer/site/<rev>` to `out/films-site/trailer/<rev>`.
4. Count the files against Cloudflare's 20,000 cap (docs/13-handoff.md › "Cloudflare caps").
5. Deploy the films site, then the site.

To test locally before the films deploy, start the `trailer-media` preview server (`serve.py`, port 8790) and run Vite with `VITE_TRAILER_BASE=http://127.0.0.1:8790/r1`.

## Rules it follows

- **The new cast is welcome** wherever a song's film has it. Up to r12 the rule was "no people", because the old figures were awkward. The hero loop shows no readable words (one loop serves all three languages): look at every shot in both shapes.
- **Lyrics in sync.** Every sung line plays over its own film at the same moment, so the read-along lyric is always right.
- **Sound kit.** The sound effects are generated with ElevenLabs (`sfx.py`). The score beds it can also generate aren't used in r1; the songs are the score.
