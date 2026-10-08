# The book: spoken scenes and their voices

The musical plays as one continuous film. Spoken scenes ("the book") stitch the 19 songs together. This folder holds them:

| Path | What |
|---|---|
| `show/book/NN-slug.md` | one scene per file, plain text (scene `book-NN` leads into song No. NN) |
| `show/cast.json` | the speaking cast: ElevenLabs voice id, voice settings and a free macOS scratch voice per character |
| `show/voice/<hash>.mp3` + `.json` | the paid voice clips, one per line, **committed** (they cost money; never delete them) |

The voice tool, `tools/voice/voice.ts`, turns a scene into mixed scene audio plus a timing file (word- and letter-level) that drives lip-sync, acting, the camera and the subtitles.

## Writing and editing a scene

The syntax is documented at the top of [`src/show/script.ts`](../src/show/script.ts). In short:

```
---
title: Prologue
clock: 11:52 PM
set: kitchen
act: overture
before: easy-call
underscore: easy-call 8        ← vamp the next song's opening bars under the last 8 s
---
(Stage direction.)
FELIX: [delighted] There she is!   ← NAME: line. [tag] = how it's said
JUNE: It has a *bright* future.    ← *emphasis* = a gesture or camera hit
FELIX: Wait, you--                 ← -- : cut off by the next line
@beat 1.5                          ← silence before the next line (seconds)
@shot close JUNE                   ← camera for the next line
? side why-quit "Why not fix it from the inside?"
...                                ← an optional play-along side question
?end
```

Some tips:

- **Audio tags** go to the voice model (Eleven v4) as written: `[tired]`, `[whispers]`, `[laughs]`, `[sighs]`, `[quietly]`, `[grinning]`. They never show in the subtitles. SSML `<break>` does not work; use `@beat`, an ellipsis (`...`) or a full stop.
- **Editing a line re-voices that line only.** Each clip is cached on its model, voice, settings and exact text. The neighbouring lines go along as prosody context but are not part of the cache key, so editing a line never re-voices the lines around it.
- **Changing a character in `cast.json` re-voices every line that character speaks** (a new voice id or any setting change). Check the cost with `--dry` first.
- **Stage directions and `@shot`** cost nothing and add no time. They are recorded as timed events for the renderer. Only `@beat` adds silence.

## Voicing a scene

Run everything from the repo root with Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`).

```sh
# 1. scratch first (free, macOS `say`): check pacing, length and the subtitles
npx tsx tools/voice/voice.ts scene book-01 --scratch

# 2. see exactly what a real run would send and spend (nothing is sent)
npx tsx tools/voice/voice.ts scene book-01 --dry

# 3. the real thing (ElevenLabs). Only uncached lines are voiced.
npx tsx tools/voice/voice.ts scene book-01            # add --yes if it's over 1,500 characters

# re-check a written scene: timing against its audio, loudness
npx tsx tools/voice/voice.ts check book-01
```

The `scene` command takes an id (`book-01`), a number (`01`), a path, or `all`. Each run voices the main scene and every side question. With no `ELEVENLABS_API_KEY` in `.env.local`, it falls back to the scratch voices.

**Re-assembling is free.** After you change a pacing or mix constant, run `scene` again: cached clips are reused and only the mix is rebuilt.

**A line sounds wrong** but the text is right? Ask for a new take of just that line. Give the line number in the `.md` file. The take it replaces is kept in `out/voice-takes/`.

```sh
npx tsx tools/voice/voice.ts retake book-01 33 --dry   # what it would cost
npx tsx tools/voice/voice.ts retake book-01 33,35
```

## Choosing a voice

```sh
npx tsx tools/voice/voice.ts voices --search warm       # the account's voices (id, name, labels)
npx tsx tools/voice/voice.ts audition JUNE --voices EXAVITQu4vr4xnSDxMaL,KoVIHoyLDrQyd4pGalbs
npx tsx tools/voice/voice.ts audition FELIX --voices bIHbv24MWmeRgasZH58o --line "[grinning] Okay. When? Give me a date."
```

An audition voices one short line per candidate: a characterful line of theirs from the book (at most 120 characters), or `--line`. The clips go to `out/voice-audition/<CHAR>/<voice name>.mp3`. To swap a voice, put its id in `show/cast.json` (`voice`, and `voiceName` for humans), then re-run `scene`. Every line of that character re-voices on the next run, so check the cost with `--dry` first.

## Cost and credits

- ElevenLabs bills per character of the text sent, audio tags included. The context text is free. `credits` shows what's left this cycle; `models` lists the models.
- Before any paid call, the tool prints the characters it will send, the credits left, and what will remain afterwards. It **refuses** to run if a run would leave fewer than 1,000 characters, and it **needs `--yes`** for runs over 1,500 characters. `--force` (re-voice everything, even cached clips) always needs `--yes`.
- In October 2026, the account's history showed Eleven v4 deducting far fewer credits than characters sent: 128 credits for about 2,100 characters. The guard still counts every character, so it is a ceiling.
- The `model` in `cast.json` is `eleven_v4`. If the API refuses it, the tool uses `fallbackModel` (`eleven_v3`) and records which model voiced each clip (`modelUsed` in the clip's `.json`).

## What it makes, and where

| Output | Path | In git? |
|---|---|---|
| paid clips (mp3 + request, settings, raw character alignment) | `show/voice/<hash>.mp3`, `.json` | yes |
| scene audio: dialogue + underscore, AAC 192k 44.1 kHz | `public/show/audio/<id>.m4a` | yes |
| scene timing (`SceneTiming`, `src/show/types.ts`) | `public/show/timing/<id>.json` | yes |
| side questions | `public/show/{audio,timing}/<id>~<side>.*` | yes |
| scratch clips | `out/voice-scratch/` | no |
| auditions | `out/voice-audition/<CHAR>/` | no |
| replaced takes | `out/voice-takes/` | no |
| mix stems (dialogue-only, vamp-only, final wav) | `out/voice-mix/` | no |

The timing gives each spoken line its `t0`/`t1`, its words (`words`, matching the subtitle text word for word), its letters (`chars`, for visemes), its tags and emphasis, the clip it came from, and its source line. It also has `events` (directions, shots and beats, each with its time and the line it precedes), `duration`, and `music.underscore` (`song`, `t0`). `scratch: true` marks placeholder timing from the macOS voices.

## How a scene is put together (and where to tune it)

These constants are named at the top of `tools/voice/assemble.ts` and `tools/voice/underscore.ts`.

- **Trim.** Each clip is cut to its speech, found from the audio and its character alignment. About 40 ms of silence is kept at each end (`PAD`). A leading `[sigh]` or `[laugh]` is kept, and stray clicks are dropped. Word times at the clip edges are fitted to the audio, because the aligner tends to stretch them.
- **Pacing.**
  - 0.6 s before the first line (`HEAD`) and 0.8 s after the last (`TAIL`).
  - 0.30 s between lines when the speaker changes (`GAP_CHANGE`), 0.18 s when the same speaker continues (`GAP_SAME`).
  - A line ending in `--` is cut into 0.25 s early (`OVERLAP`).
  - `@beat N` adds N seconds.
- **Level.**
  - Clips are pulled halfway toward the scene's median level, so the takes match but the acting keeps its dynamics.
  - The dialogue is set to −18 LUFS integrated (`DIALOGUE_LUFS`).
  - A look-ahead limiter holds the peaks to −1 dBFS.
- **Underscore ("vamping till ready").**
  - The next song's instrumental stem is used: `songs/NN-slug/work/stems/<hash>/no_vocals.wav`, picked by the hash of the take that `public/timing/<song>.json` was analysed from.
  - The vamp loops the song's first 2 to 4 bars, cut on its downbeats. It skips silent count-ins, and swells or hits that would poke through.
  - It fades in over 2 s, sits 16 dB under the dialogue, and ducks another 5 dB while someone speaks.
  - It ends exactly on a bar line at the scene's end, after a whole number of bars.
- **Into the song.** The song's own first downbeat comes `downbeatTimes[0]` seconds into its film (0.176 s for Easy Call). For a seamless handoff, the player can start the film that much before the scene ends.
