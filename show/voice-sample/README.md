# Voice sample: more expressive delivery (2026-10-08)

The user found June (and Felix) too flat. Example: right after Felix whispers "It made the plague", they both go back to talking normally when both should be anxious. These are two scenes re-directed for the user to approve before the whole book is re-voiced:

- `01s-prologue.md`: the prologue, the fleece-vest scene, without its side question.
- `12s-the-ending.md`: "It made the plague".

What changed:
- **Direction:** every line has detailed emotional direction in v4 audio tags, placed beside the words they colour, often two or three per line. Example: `[quietly, voice tight, holding it together] … [shaky breath] … [frightened, almost angry]`.
- **Voice settings:** JUNE and FELIX use stability 0.25 (was 0.45 / 0.4) and style 0.5 (was 0.25 / 0.35); similarity and speed are unchanged.
  - `show/cast.json` is still on the old settings. Change it only once the user approves; these clips are then cache hits.

Listen: `out/voice-sample/` (before and after, sent to the user). Voice the samples with
`npx tsx tools/voice/voice.ts scene show/voice-sample/01s-prologue.md --yes`, with cast.json temporarily on the settings above. It writes `book-01s`; move its audio and timing out of `public/` afterwards.
