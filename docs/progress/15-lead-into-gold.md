# No. 15 "Lead Into Gold": live progress

The user sent the take on 2026-10-04 (~07:50 PDT): "Once done with 14 please continue with 15 here." No. 14 finishes and ships first; No. 15's prep (take, score, alignment, book brief, storyboard, scaffold, briefs) runs alongside No. 14's last builder rounds, and its builders launch once No. 14's are done. The playbook is in [../13-handoff.md](../13-handoff.md); the usage rules are in [PIPELINE.md](PIPELINE.md).

## Facts

| | |
|---|---|
| Take | `songs/15-lead-into-gold/audio/take1.m4a` (3:47.6; Opus in m4a with Suno's line stamps). WAV beside it is gitignored: `ffmpeg -i take1.m4a -ar 44100 -ac 2 take1.wav` |
| Tempo | ≈148.9 BPM (multi-lag onset autocorrelation; the same in every section). The Style asked 116 |
| Score | `src/videos/lead-into-gold/score.ts`, catalog id `lead-into-gold` |
| Book | `docs/book/15-lead-into-gold.md`; Ch. 11 "An Alchemy, Not a Science" (`ref/book/chapters/11-*.md`) |
| Lyrics | `songs/15-lead-into-gold/lyrics.md`; the take sings them as written ("led" spelled for Suno, shown as "lead") |
| Voices | THE BROTHER (male tenor): `lead`, also the AI bosses and the breezy engineer in the bridge. THE SISTER (female mezzo): `duet` when sung (her answers, "There is no winner but Death", the frightened mother, the outro), `spoken` for the storyteller intro and the bridge narration. Both on the last line: `choir` |
| Sections (stamps) | intro 0 · v1 18.91 · ch1 45.80 · death1 59.12 · v2 71.81 · ch2 97.42 · death2 110.75 · alch 123.43 · rocket 148.01 · final 174.26 · outro 197.15 · end 227.6 |
| Environment | Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`. Aligner: `~/.venvs/iabied-align/bin/python` |

## Checklist

- [x] Take saved, stamps read (`songs/15-lead-into-gold/work/stamps.srt`, gitignored work dir)
- [x] Score from the stamps
- [x] Aligned and QA'd (8d94f80: 517/517 words from the audio; ten line starts anchored on the vocal stem in `songs/15-lead-into-gold/anchors.json`; sections land on whole bars at 148.9; `check-timing` ok) (`~/.venvs/iabied-align/bin/python tools/align/analyze.py --song lead-into-gold --audio songs/15-lead-into-gold/audio/take1.wav --asr-prompt --bpm 148.9`), published to `public/timing/lead-into-gold.json` and `public/audio/lead-into-gold.m4a`
- [x] Book brief and Ch. 11 + endnotes read in full; `docs/storyboard-15.md` (8f3bd10): a hand-coloured engraved alchemy book of about 1617 with movable paper parts on a candlelit desk
- [x] Scaffold `src/cinema/songs/gold/` (video `gold-3d`), registered in `src/videos/index.ts` (8d2d511), plus the kit's banderole and print lyric themes and the roman font
- [x] Builder briefs `docs/progress/15-lead-into-gold-briefs.md`
- [x] Builders, director reviews in both aspects, seams, release r1, phone cuts (2026-10-04 ~15:10 PDT)

## Next step

**RELEASED r1 2026-10-04 ~15:10 PDT.** HLS `https://iabied-films.pages.dev/lead-into-gold/r1/{landscape,portrait}/master.m3u8` (both 200), 720p fallbacks, catalog `film` + `video: 'gold-3d'`, minutes 3.8 (133f6ce4), Vercel production verified (the live bundle carries `lead-into-gold/r1`; the film plays at `/#/song/lead-into-gold/branch`). Phone cuts sent (highlight from 174.0). Rendered in resumable chunks (`out/render-gold-chunks.sh`). The site was deployed from a clean worktree at HEAD (with `public/films/*.mp4` and `.vercel/project.json` copied in) so no builder's uncommitted edit shipped. r2 list: EDIT.md › Open for r2.


**RELEASE r1 IN PROGRESS (2026-10-04 afternoon):** the director's full-film pass (73 frames per aspect, snapshot of 405bdf7) passed; EDIT.md › Release + Open for r2 written (e320a5e). Worktree `out/wt15` at 405bdf7, its build `out/dist-rc15` served on :5181 (`cd out && npx vite preview --outDir dist-rc15 --port 5181 --strictPort --host 127.0.0.1 &`). Renders: `bash out/render-gold-chunks.sh` (resumable 600-frame chunks for 1920x1080 then 1080x1920; rerun skips finished chunks; log `out/render-gold.log`): **16:9 done** (`out/gold-3d_final_1920x1080.mp4`, 227.6 s), 9:16 running. Then, as No. 14's release: `bash render/phone.sh out/gold-3d_final_<asp>.mp4 174.0 45` for both, `bash render/hls.sh out/gold-3d_final_1920x1080.mp4 out/gold-3d_final_1080x1920.mp4 out/films-site/lead-into-gold/r1`, the two-pass 720p fallbacks into `public/films/lead-into-gold-720p.mp4` / `-720x1280.mp4` (as `out/pkg-pc-land.sh` / `out/pkg-pc-port.sh` with names swapped), `npx wrangler pages deploy out/films-site --project-name iabied-films --branch main` (never --force), the catalog `film` entry (`video: 'gold-3d'`, `score: 'gold-3d'`, minutes 3.8), `bash scripts/build-vercel.sh && npx vercel deploy --prebuilt --prod --yes` with the default PATH (retry once), verify (both playlists 200, the live bundle carries `lead-into-gold/r1`, the film plays at `/#/song/lead-into-gold/branch`), send the phone cuts, remove the worktree (`rm out/wt15/node_modules && git worktree remove out/wt15`).

**Shared heroes landed (2026-10-04 ~09:40–10:00), all in CENTIMETRES on the page (page-local origin at the page centre, +x right, +y up the page, +z out of the paper):** `heroes/gd-book.ts` (gd-a, 4ab3edb: the book, pages, materials, movables, light, framings), `heroes/gd-crucible.ts` + `gd-death.ts` (gd-b, b045b69), `heroes/gd-figures.ts` (gd-c, 81381d4: figures by role, poses, `bandLook()` for banderoles). APIs relayed to every builder; summaries in EDIT.md and each file's header.

**Builders (2026-10-04 afternoon):** gd-d finished alch + rocket with the director's round-2 notes (28dcca5, 8d1e87d; frames `scratchpad/gd-d/final2-*`): CHAP. II in the morning shaft, PLATE XVI's lab with A MIND, the keynote toy theatre with HOW SAFE IT LOOKS turning per slogan (bandBlue scrolls), the robot drafting a robot, the wishing well beside the blueprint, the rocket table of real rates and the 10–20 IN 100 stamp, the fool's cap, the AI maker behind the engineer, the cabin of everyone. gd-b (choruses, the crucible and Death; 1edc937), gd-c (v2 and the figures, round 2: the principles card readable; 1025d56) and gd-a (intro, v1, the book, the town, round 4–7; b2b9cdf) finished with every rubric row 4+ in both aspects. gd-e (final, outro) is on round 2: scrolls inside the frame, THE BILL's total, the end card clear of the shaft's lattice. Then the director's full-film pass in both aspects and release r1. Film-wide look fix in gd-book (299038c: candle falloff, grade, stronger washes, the morning shaft) relayed to all.


Prep is done. **gd-a and gd-b launched 2026-10-04 ~08:40 PDT** (the book and the crucible are the critical path; No. 14's last three builders were finishing, so the total stayed at five). **gd-c launched ~09:10 when pc-c finished. Launch gd-d, gd-e** (background agents named gd-a … gd-e, the prompt in the first paragraph of `15-lead-into-gold-briefs.md`, with this session's scratchpad) as No. 14's builders finish, and No. 14 ships first (the user: "Once done with 14 please continue with 15"). gd-a (the book), gd-b (the crucible) and gd-c (the figures) are the critical path; relay their APIs to the others as they land. Then director reviews in both aspects, seams, release r1, phone cuts (the playbook in `docs/13-handoff.md`).
