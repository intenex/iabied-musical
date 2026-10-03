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
- [x] Aligned and QA'd (venv `~/.venvs/iabied-align`): 376/378 words from audio; 13 lines anchored in `anchors.json` (weak chorus repeats from CTC twins by log-mel cross-correlation, ncc 0.71-0.88; single words from the stem's band energies, cross-checked with Whisper). The two optional "(pocket)" echoes aren't sung in this take and stay hidden. `check-timing` ok. Published to `public/timing/sable-mini.json` and `public/audio/sable-mini.m4a`. **Re-key the storyboard's stamp times to these aligned times when scaffolding**
- [x] Book brief and Ch. 8 read; `docs/storyboard-11.md` on stamp times (the whole film is one phone in your hand at night; the friendly orb is the anchor; the autocomplete chip writes Sable's alibi; medium switches: datamosh, stained glass, banknote intaglio, route map, pharmacy label). **Re-key every sync point to aligned words once aligned**
- [x] Storyboard re-keyed to the aligned word starts (see `git log -- docs/storyboard-11.md`)
- [x] Scaffold (2f02a25): video `mini-3d`, palette `MN`, looks (Sable in the new `orb` lyric theme; whispers serif; the AI doctor clinical; THE LOG in ledger ink), copy.ts SHARED (status bar, app names, **the alibi chips**, the chorus chip, framing, end card), EDIT.md
- [~] Builders launched 2026-10-03 ~05:00 (briefs: [11-sable-mini-briefs.md](11-sable-mini-briefs.md); notes in `11-notes/`)
- [ ] Reviews, seams, release r1, phone cuts

## Builders

| builder | sections | shared heroes | status |
|---|---|---|---|
| mn-a | intro, v1 | mn-phone.ts (phone, hand, room), mn-ui.ts (UI kit, alibi chips), mn-orb.ts | launched |
| mn-b | pre1, ch1, ch2 | mn-chorus.ts (chorus kit, crowd of phones) | launched |
| mn-c | v2 | mn-resources.ts | launched |
| mn-d | br | none | launched |
| mn-e | final, outro | none | launched |

## Next step

Builders running. Director: full-size reviews in both aspects once each reports, then seams, release r1 (same flow as No. 09), phone cuts. On a session restart, relaunch each builder with the prompt at the top of the briefs file plus its resume line.
