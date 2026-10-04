# No. 12 "The World Doesn't End When You Die": live progress

Part of the overnight pipeline ([PIPELINE.md](PIPELINE.md)). The playbook is in [../13-handoff.md](../13-handoff.md).

## Facts

| | |
|---|---|
| Take | `songs/12-the-world-doesnt-end-when-you-die/audio/take1.m4a` (5:03 file; the song ends about 4:36, then the piano fades) |
| Score | `src/videos/the-world-doesnt-end-when-you-die/score.ts`, catalog id `the-world-doesnt-end-when-you-die` |
| Book | `docs/book/12-the-world-doesnt-end-when-you-die.md`; Ch. 9 "Ascension" (+ the Coda) |
| Voices | HER: `lead` (spoken first line: `spoken`); HIM (verse 2): `duet`; BOTH and the choir echoes: `choir` |

## Checklist

- [x] Take saved, stamps read
- [x] Score matched to the take's stamps: 68.0 BPM (onset autocorrelation, as the Style asks), bar grid on the chorus kick (LEAD_IN 2.0). The echo lines that carry the story ("Machines doubling every day", "Then doubling every hour") are `choir`, not optional backing
- [x] Aligned and QA'd: **323/323 words from audio.** Three score stamp fixes (the stem is silent 17–32.4 s: v1 starts at 32.4; v2's first line at 61.8; ch1's at 89.2), then 10 lines anchored in `anchors.json` from the stem's band energies, checked against Whisper (+0.12 s bias). `check-timing` ok. Published to `public/timing/the-world-doesnt-end-when-you-die.json` and `public/audio/…m4a`. The intro is now 0–32.4 s (piano + the spoken line at 9.9): re-key the storyboard
- [x] Book brief, Ch. 9 and the Coda read; `docs/storyboard-12.md` on stamp times: "Views of the Same Wire", a woodblock print series of one view (birds on a wire, field, factory, sun) as the world ends behind it; v2 in No. 03's medium, v3 as a natural-history chromolithograph plate, the aliens' celestial atlas (`HIC FUERUNT STELLAE`), the Coda plate. **Re-key sync points once aligned**
- [x] Storyboard re-keyed to the aligned word starts (ac4edfd): the intro runs to 32.4
- [x] Scaffold (542c491): video `world-3d`, palette `WD`, looks `DAY`/`NIGHT`, copy.ts SHARED (the series, the seven views' cartouches, `ONE OF ONE · NO REPRINTS`, the counters, the Coda, end card), EDIT.md
- [x] Builder briefs: [12-the-world-doesnt-end-when-you-die-briefs.md](12-the-world-doesnt-end-when-you-die-briefs.md) (wd-a … wd-e)
- [x] Builders (five), director reviews in both aspects, seams, **released r1** 2026-10-03 17:00, phone cuts sent

## Next step

**Released (r1)** 2026-10-03 17:00 from the worktree at 20a0b31: HLS at `iabied-films.pages.dev/the-world-doesnt-end-when-you-die/r1` (both playlists 200), 720p fallbacks, catalog `film` entry (891cfee), Vercel production (bundle main-CCNqgxYG.js); verified playing live (303.2 s from r1). Phone cuts sent (27 MB each, highlight from 87.0). Open for r2: `src/cinema/songs/world/EDIT.md` › Open for r2.

**2026-10-03 16:03:** wd-c's plate fixes signed off in both aspects (6431776: a solved rostrum camera, holds while labels print, every label whole and clear of the lyric band; the swallow wing). **r1 rendering** from the worktree at 20a0b31 (`release-world.sh`, log in the scratchpad); then wrangler, catalog, Vercel, verify, phone cuts.

**2026-10-03 15:50 (main director):** all five sections built. Director review in both aspects (43 frames each) and the seams (12 frames around the cuts) pass, except v3's plate: label ghosting during camera moves (137), the read-along over plate labels (128, 147, 154) and labels cut at the frame edge. Sent to wd-c, who is fixing them now. Kit fix 6ea0555: the poem slip eases from two lines to one at chorus hand-offs. EDIT.md › Release written (f5a4387). **When wd-c reports:** check 117–157 in both aspects, then release r1 with the scratchpad's `release-world.sh` (worktree at HEAD, rc-preview on 5180), phone cuts (highlight 87.0), catalog `film` + `video: 'world-3d'` + `minutes: 5.1`, Vercel, verify live.

**Resumed 2026-10-03 14:03 (backstop director):** wd-c, wd-d, wd-e relaunched fresh from their notes. Decision for wd-c ↔ wd-d: no swallow leaves the wire in ch2; br starts from View 3 with every bird and empties the wire in View 4. Then the director's notes, seams, release r1, phone cuts.

**Paused at the usage limit (2026-10-03 10:05; reset 13:20 PDT).** Done: wd-a (intro, v1, the view, the woodblock look) and wd-b (v2, ch1, the counters), three rounds each. Wrapped mid-build, notes current: wd-c (v3 built as a Haeckel chromolithograph plate, one frame reviewed; ch2 not started; 7d2f002), wd-d (br first pass, 16:9 round 1 only; 687e815), wd-e (outro first pass incl. the Coda on No. 01's watershed and the colophon end card, 16:9 only; bd not started; e98e033). **On resume:** SendMessage wd-c, wd-d and wd-e "RESUME: continue from your note; the window reset". Open decision for wd-c ↔ wd-d: whether a swallow leaves the wire on ch2's "longer" (br would start with three birds). Then the director's notes on each section in both aspects, seams, release r1, phone cuts.

wd-a launched 2026-10-03 08:25 (intro, v1 and the two shared heroes `wd-view.ts`/`wd-print.ts`; note `12-notes/wd-a.md`). wd-a's hero APIs are committed (dda0ec0, e1af7b8; summary in `src/cinema/songs/world/EDIT.md` › A, full API in each file's header). Launch wd-b … wd-e from the briefs file as No. 11's builders finish, and give each this relay: `const view = new View(); ctx.group.add(view.group)` in setup; in update `view.update(viewState(n, {heat, glass, …}), sub.t); viewCam(ctx.cin)` (or `shotOn(cin, 'birds'|'sun'|'factory'|…, k)`) then `printGrade(ctx.cin)`; in hud `frame(ctx.cin, { view: n })`. Pigments are display hex and come out exact only under `printGrade(cin)` (every print material inverts the Cinema's AgX curve). For their own scenes: `fillMaterial` / `keyLine` / `printShape` / `outline` / `curl` and the GLSL chunk `PRINT_GLSL`. The world fits inside camera.far = 400 (sky plane at z = -270). **Section boundaries** (a55bf90; they differ a little from the briefs): `screenStarts(clock)` / `screenSpan(clock, id)` from video.ts; on screen intro 0 · v1 32.28 · v2 61.31 · ch1 86.93 · v3 115.73 · ch2 156.76 · br 185.34 · bd 228.14 · outro 259.03. wd-b launched 08:55 (v2 + ch1). **wd-a and wd-b finished ~09:30** (three rounds each, both aspects; notes in `12-notes/`). wd-c, wd-d and wd-e launched 09:30 with these relays. **Lyric looks** (5ec92c9): `DAY` = the read-along on a printed poem slip (kit theme `washi`), `NIGHT_PRINT` = the slip in dark ink, `NIGHT` = no slip (off the print). **For wd-c (ch2):** wd-b's DOUBLING COUNTERS are published (fb24a8f; EDIT.md › B in a84371c): `src/cinema/heroes/wd-chorus.ts`; `const T = chorusTimes(ctx, 'ch2')` (every hook word by line text) · `const s = chorusState(T, sub.t, { dayArrive?, hourArrive?, … })` · `view.update(chorusView(s, viewState(3)), sub.t)` · `chorusCam(ctx.cin, s, sub.t)` · in hud `drawCounters(ctx.cin, chorusState(T, t), { box? })`. Then reviews, seams, release r1, phone cuts.
