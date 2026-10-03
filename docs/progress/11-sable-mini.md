# No. 11 "Sable-Mini": live progress

Part of the overnight pipeline ([PIPELINE.md](PIPELINE.md)). The playbook is in [../13-handoff.md](../13-handoff.md).

## Facts

| | |
|---|---|
| Take | `songs/11-sable-mini/audio/take1.m4a` (3:32; sultry dark R&B pop at about 96.75 BPM, not the 92 the style asked for) |
| Score | `src/videos/sable-mini/score.ts`, catalog id `sable-mini` |
| Book | `docs/book/11-sable-mini.md`; Ch. 8 "Expansion" |
| Voices | SABLE singing: `lead`; whispering: `whisper`; as the AI doctor: `duet`. THE LOG (No. 10's robot announcer, intro and outro): `spoken` |

## Checklist

- [x] Take saved, stamps read
- [x] Score matched to the take's stamps (tempo from onset autocorrelation, checked against No. 10's known 99.9; the choruses sit exactly 24 bars apart). Story-critical whispered asides ("I made it", "It cures Alzheimer's, though", "for now") are unbracketed `whisper` lines so the aligner must find them
- [ ] **Aligned** — blocked: the aligner's Python environment was removed on 2026-10-02 (see PIPELINE.md, "For the user"). Needs the user's yes to reinstall librosa + demucs. Then: `python3 tools/align/analyze.py --song sable-mini --audio songs/11-sable-mini/audio/take1.wav --asr-prompt --bpm 96.75`, sync-sheet QA, publish
- [x] Book brief and Ch. 8 read; `docs/storyboard-11.md` on stamp times (the whole film is one phone in your hand at night; the friendly orb is the anchor; the autocomplete chip writes Sable's alibi; medium switches: datamosh, stained glass, banknote intaglio, route map, pharmacy label). **Re-key every sync point to aligned words once aligned**
- [ ] Scaffold, builders, reviews, seams, release r1, phone cuts

## Next step

Waits on: (1) the aligner environment (user's yes), (2) No. 10's builders getting far enough along that five more builders fit. Then scaffold `mini-3d` and launch mn-a … mn-e.
