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
- [x] Builders launched 2026-10-03 ~05:00 and all five finished by 09:30 (briefs: [11-sable-mini-briefs.md](11-sable-mini-briefs.md); notes in `11-notes/`)
- [x] Director reviews in both aspects (rounds 1–2; the hand, the orb, the LOG's printout strip), seams checked (16 frames around the 8 cuts)
- [~] Release r1: rendering from the worktree at 2bdeff5 (script `release-mini.sh`: both aspects, phone cuts at 50.5, HLS r1, 720p fallbacks)

## Builders

| builder | sections | shared heroes | status (2026-10-03 04:30, wrapped at the usage limit) |
|---|---|---|---|
| mn-a | intro, v1 | mn-phone.ts (+ mn-hand.ts), mn-ui.ts, mn-orb.ts | heroes landed (2b2642c) + grip fix (b75d06a: fingertips on the band, `rest` thumb, screen flip, macro to ~3 pt). Intro is a test scene, v1 the placeholder. First on resume: the hand's fill too hot, chat bubbles tiny, overShoulder room too dark, the orb unreviewed, macro subpixels flat. Note `11-notes/mn-a.md` (1c000b0) |
| mn-b | pre1, ch1, ch2 | mn-chorus.ts (Crowd, chorusTimes/State/Chip) | kit landed (faafaf6); ch1 + ch2 first pass (026430f, shared `ch1-hook.ts`); pre1 placeholder. Owes mn-e exports (toolBadge, drawTally, ✓ marks) first on resume. Note `11-notes/mn-b.md` (e42a20d) |
| mn-c | v2 | mn-resources.ts | widget landed (d3c77fc); v2 first cut, all eight app shots (6661a37); camera moves for M4–M8, chip taps, widget/caption overlaps, lyric zone, medium polish, QA to do. Note `11-notes/mn-c.md` (d528744) |
| mn-d | br | none | first cut, 9 of 11 shots (ec06760), route map (17a8fa3); the night Earth and the pharmacy label still placeholders. Note `11-notes/mn-d.md` (53e0161) |
| mn-e | final, outro | none | end card done (dot-matrix on green-bar under a lamp); final first cut; outro screens built but outro.ts shows only the end card. Note `11-notes/mn-e.md` |

## Next step

**Release r1 in progress (2026-10-03 09:30).** The worktree `out/wt` is at 2bdeff5; `out/dist-rc` is served on :5180 (preview `rc-preview`); the render and packaging script writes `out/mini-3d_final_{1920x1080,1080x1920}.mp4`, the phone cuts, `out/films-site/sable-mini/r1` and `public/films/sable-mini-720p.mp4` / `-720x1280.mp4`. Then: `npx wrangler pages deploy out/films-site --project-name iabied-films --branch main`; the catalog `film` entry (`video: 'mini-3d'`, minutes 3.5; see EDIT.md › Release); `bash scripts/build-vercel.sh && npx vercel deploy --prebuilt --prod --yes`; verify live; remove the worktree (unlink node_modules first); send the phone cuts.
