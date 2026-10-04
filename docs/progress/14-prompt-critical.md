# No. 14 "Prompt Critical": live progress

Part of the pipeline ([PIPELINE.md](PIPELINE.md)); the user added it on 2026-10-03 at 22:40 ("please do as much as you can on it same as before mindful of usage and then continue when usage resets and finish up"). The playbook is in [../13-handoff.md](../13-handoff.md). **The user's usage rule (2026-10-03):** keep going until usage is 100% used (the 5-hour window, resuming after each reset, and the weekly limit), and keep all work resumable by another session on a different account: commit and push everything, keep this file's Next step exact.

## Facts

| | |
|---|---|
| Take | `songs/14-prompt-critical/audio/take1.m4a` (4:52; dark cinematic industrial ballad at 104.96 BPM, not the 88 the Style asked). WAV beside it is gitignored: `ffmpeg -i take1.m4a -ar 44100 -ac 2 take1.wav` |
| Score | `src/videos/prompt-critical/score.ts`, catalog id `prompt-critical` |
| Book | `docs/book/14-prompt-critical.md`; Ch. 10 "A Cursed Problem", the NUCLEAR REACTORS section (`ref/book/chapters/10-a-cursed-problem.md`); the teakettle from Ch. 12 |
| Lyrics | `songs/14-prompt-critical/lyrics.md`, the 2026-10-03 clarity pass (whole sparks instead of percents; brake rods introduced before their speed-up tips). The take sings them as written |
| Voices | THE ENGINEER spoken (intro, definitions, build, outro): `spoken`; sung (verses): `lead`. THE GAUGE (female chant: both hooks, "Stop!"): `duet` |
| Sections (stamps) | intro 0 · v1 35.98 · def 80.43 · hook 93.11 · v2 117.13 · build 147.37 (the instrumental drop ≈178–191 sits at its end) · v3 191.49 · final 236.81 · outro 263.78 · end 292.0 |
| Environment | Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH` (the shell defaults to 16). Deploy Vercel with the default PATH (the signed-in global CLI) |

## Checklist

- [x] Take saved, stamps read (`songs/14-prompt-critical/work/stamps.srt`, gitignored work dir)
- [x] Score from the stamps (4e87323)
- [x] Aligned and QA'd (`~/.venvs/iabied-align/bin/python tools/align/analyze.py --song prompt-critical --audio songs/14-prompt-critical/audio/take1.wav --asr-prompt --bpm 104.96`): **593/593 words from audio**, 7 lines anchored in `anchors.json` from the vocal stem's voiced segments (and the final hook's last line from its twin in the first hook, log-mel ncc 0.86). "Curse one." is sung at 41.03, not the stamp's 35.98. Beat-grid warp fixed ("A brake that hits the gas." over 4 beats, not the stamp's 16: the drop follows it). `check-timing` ok. Published to `public/timing/prompt-critical.json` and `public/audio/prompt-critical.m4a`. Aligned section starts: intro 1.34 · v1 35.66 · def 79.11 · hook 92.82 · v2 115.65 · build 145.27 · v3 190.82 · final 234.23 · outro 261.66
- [x] Book brief and Ch. 10 re-read; `docs/storyboard-14.md` (the control room with two gauges: the reactor's with a red line at 10,065, the AI mind's with none; the four curse lamps and their AI twin; counted sparks)
- [x] Scaffold `src/cinema/songs/pc/` (video `pc-3d`), registered in `src/videos/index.ts`: palette `PC`, looks `ROOM` / `MANUAL`, copy.ts SHARED (room, curse lamps + AI twin, the sparks' counts, the gauge, prompt critical defined, the night, the teakettle caption, end card), EDIT.md, placeholder sections
- [x] Builder briefs `docs/progress/14-prompt-critical-briefs.md` (pc-a … pc-e)
- [ ] Builders, director reviews in both aspects, seams, release r1, phone cuts

## Next step

**Resumed 2026-10-04 07:00 PDT** (a fresh session after the usage reset; 0% of the window and of the week). All five builders relaunched from their notes (pc-a, pc-d, pc-e at 07:05; pc-b, pc-c at 07:30 with the director's notes). **Director's round-2 review** (07:10–07:30, a frozen snapshot of HEAD on :5195, ~140 frames per aspect: scratchpad `dir/land`, `dir/port`): the whole film reads, and most shots are at the bar. Notes sent:
- pc-a: v1's CRT run (44.5–78.2) is ten near-identical frontal frames: vary the camera with the story; check the "fast ones alone" lift-away to 10,000 lands; the hall's black ceiling void; 9:16 AI lamps blooming at 35.4.
- pc-b: "Safe." stacked on the incoming next line (97.3, 241.0); the lyric over the dial's labels at 110.5; name the HAIR flags; the F-PULL callout too small; in 9:16 the two dials never share a frame.
- pc-c: the drop's steam puffs (pc-core) read as grey cotton balls: make them real steam.
- pc-d: the lid's scale at 186.0 (keep the model's stand/case in frame, darker room); full black before 190.82; 9:16 147.6 strip over UNIT 4.
- pc-e: the hand renders saturated orange (233.5); "Shut it down." (Shut 235.02 / it 235.24 / down 235.36–235.61) needs a held frame with a legible OFF plate, the throw on "Shut", the AI lamps dark on "down"; "Speed?" under the exiting line; the dark, simple blueprints.
EDIT.md › Release is written (9fe2980). When every builder reports: a final director pass in both aspects, then release r1 (step 3 below).
**Round 2 landed (2026-10-04 ~09:30):** pc-a (intro, v1: the CRT run in 15 shots, the room lit in pools, `roomEnv`/`ceilingGlow` opt-ins in pc-room), pc-b (def, hook, final: `clearFirst` for "Safe."/"Gone.", the dial framed high, named HAIR flags, both dials in one held F-PULL frame in both aspects, a desk lamp on the manual), pc-c (v2 and the core: the drop's steam as a raymarched cloud, white-hot keeps its block seams, v2 on the room probe) and pc-d (build and drop: the drop's light, the lid landing on the stuck rods, black before v3, 9:16 S0) all finished with every rubric row at 4+ in both aspects and qa-fit clean. pc-e (v3, outro) is finishing: the hand's skin, the held "Shut it down." frame with the AI · MAIN POWER / OFF plate (approved), the blueprints, qa-fit, the outro. Director's final pass rendering from a snapshot of 33a5437.


**Paused again 2026-10-04 02:20 at the weekly limit** (98% of the week after one short round; the week resets 2026-10-05 03:00 PDT; the backstop task `iabied-resume-no09` fires at 03:10 and resumes as director if no other session's heartbeat is fresh). In that round pc-c finished its round-1 notes (355ce8a, 52d559b: the lamp shots' camera and focus, `room.adopt` for the core and binder, the slam jolt); pc-a, pc-b, pc-d and pc-e were mid-round and sent WRAP UP: their notes say what's done and the exact next step. Then one short bounded check round each: pc-d tuned the drop's core light (d6b20aa: `CORE_KEY` 7, `UP_KEY` 4; 16:9 checked, 9:16 not); pc-b confirmed the lit hook isn't too dark after `room.adopt` (no change); pc-a centred the SPEED lamp behind "Speed." (c0964e6). pc-d has `room.adopt(core.group)` in build.ts. Open across builders: the core's chrome hanger rods glare as long white lines in the drop's lid shot at 185.2 (pc-c's core, flagged by pc-d); the steam picking up the core's glow (pc-c); pc-e's contact QA (`npx tsx render/qa-contact.ts --video pc-3d --from 232.4 --to 235.6`, 12 fps, in the background), its hand shots and qa-fit; pc-a's notes 3–4; pc-b's full both-aspect review of def, hook and final. Every builder's note ends with its exact next step.

**Earlier pause, 2026-10-04 00:20 at the usage limit** (5-hour window ~88%, resets 02:10 PDT; weekly 94%, resets 2026-10-05 03:00 PDT). All five builders were sent WRAP UP and write their notes in `docs/progress/14-notes/pc-*.md`. State at the pause: every section has a real first build and most have had two or three review rounds (pc-a intro/v1 round 2; pc-b hook, def and final first passes plus the manual; pc-c v2 round 3; pc-d build + drop round 2; pc-e v3 first full pass and the outro's engraved kettle). Shared heroes landed and documented in EDIT.md: `pc-room.ts` + `pc-sparks.ts` (A), `pc-gauge.ts` (B; mount with `ROOM_SCALE`), `pc-core.ts` (C); pc-b's `sections/hook-set.ts` `buildSet(ctx)` is the shared room + gauges + manual set. Room conventions every builder must keep: `room.adopt(obj)` for any hero in the room; never pass `rods.out = 0` for every rod (the total rod count must not show).

**Director's round-1 review (2026-10-04 00:35, 55 frames per aspect):** the film reads: a real control room, the counted sparks, the gauge and its hair, the core with the water brake and the red tips, the night and the drop (no mushroom cloud), the AI's curses, the AI MIND gauge with no line, the engraved kettle. Numbered notes are at the end of each builder's note (`14-notes/pc-*.md` › Director's round-1 notes). The engineer's spoken lines now use the `printout` strip film-wide (look.ts).

**Director decisions so far:** pc-b's spoken lines over the manual use the `printout` strip theme (approved); in the final the AI MIND twin starts dark (as v3's OFF left it) and strikes up fresh at the pull-back (answers in `14-notes/pc-b.md`). pc-c flags a lyric jump when a line's place changes across a cut while the next line starts at once: watch for it at the seams.

**On resume (same session after 02:10, or a fresh session on any account):**
1. `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`; start the dev server (`npx vite` on 5178, or the Browser pane's "vite" config).
2. Relaunch pc-a … pc-e as background agents with the briefs prompt (first paragraph of `14-prompt-critical-briefs.md`) plus "You are resuming builder X; read your note `docs/progress/14-notes/pc-x.md`, your EDIT.md block and `git log -- <your files>`". (In the same session, SendMessage `pc-a` … `pc-e` "RESUME: continue from your note" keeps their context.)
3. When each reports: director review of every section at full size in both aspects (render ~45 key frames per aspect with `render/frames.ts --video pc-3d`, view them in sheets), numbered notes back to the builder, seams at the section cuts, EDIT.md › Release, then release r1 (worktree → vite build → rc-preview :5180 → render both aspects → phone.sh highlight → hls.sh → 720p fallbacks → wrangler → catalog `film` + `video: 'pc-3d'` + real minutes (4.9) → Vercel with the default PATH → verify live → phone cuts).
