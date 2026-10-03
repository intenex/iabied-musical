# No. 09 "Could a Superintelligence Do That?": live progress

The live checklist for this film. The director updates it and commits after every phase, so any session can resume from **Next step** at the bottom. The playbook is in [../13-handoff.md](../13-handoff.md).

The user's request (2026-10-02): "Here's the next video to work on", meaning build it to the full standard and release it, end to end.

## Facts

| | |
|---|---|
| Take | `songs/09-could-a-superintelligence-do-that/audio/take1.m4a` (3:11; the Style says 176 BPM swing, the take runs at about 176.5) |
| Score | `src/videos/could-a-superintelligence-do-that/score.ts`, catalog id `could-a-superintelligence-do-that` |
| Timing | `public/timing/could-a-superintelligence-do-that.json`, `public/audio/could-a-superintelligence-do-that.m4a` |
| Book | `docs/book/09-could-a-superintelligence-do-that.md`; Ch. 6 "We'd Lose", second half (`ref/book/chapters/06-wed-lose.md`, from "So we will pretend that nobody in the big boats…" to the end) |
| Film | id `quiz-3d`, folder `src/cinema/songs/quiz/`, heroes `src/cinema/heroes/qz-*.ts` |
| Storyboard | `docs/storyboard-09.md` |
| Builders | agents `qz-a` … `qz-e` (brief template: `docs/14-builder-brief.md`) |
| Release | slug `could-a-superintelligence-do-that`, folder `out/films-site/could-a-superintelligence-do-that/r1` |

**Voices:**
- THE HOSTESS (female): `lead`, sung, and in the spoken outro.
- MR. SOBERSKEPTIC (male baritone): `duet`.
- THE ANNOUNCER (the big spoken intro): `spoken`.
- The backing singers: `choir` for their own lines ("Humans did that too!", "Nature's just the floor!"); `backing` for the bracketed answers and the audience's "Ooooh!".

**Sections** (aligned starts, from `songs/09-could-a-superintelligence-do-that/work/analyze.log`):

| intro | ch1 | v1 | v2 | ch2 | v3 | bonus | br1 | br2 | final | outro |
|---|---|---|---|---|---|---|---|---|---|---|
| 0.28 | 20.49 | 31.29 | 54.24 | 74.43 | 86.53 | 106.73 | 121.61 | 137.87 | 151.49 | 170.55 |

- First sung word per section: intro 1.96, ch1 21.12, v1 32.20, v2 55.10, ch2 75.19, v3 86.06 (a pickup), bonus 106.36 (a pickup), br1 122.36, br2 138.42, final 152.10, outro 171.14.
- The take ends at 191.6: the hostess's last word is at 183.5, then a buzzer and applause, then canned laughter from 188.5 to 191.

## Checklist

- [x] Take saved, line stamps read (`songs/09-could-a-superintelligence-do-that/work/stamps.srt`, gitignored)
- [x] Score matched to the take
- [x] Aligned and QA passed: 417/418 words from audio, three manual anchors (`anchors.json`: the intro's "Please", chorus 2's second "Could a superintelligence", the final's slow "Don't ask why"); the sync sheet checked row by row (commit b6c2187)
- [x] Book brief and Ch. 6 (second half) read; `docs/storyboard-09.md` written and committed (4b40b82)
- [x] Film folder scaffolded (video.ts, palette.ts, look.ts, copy.ts, EDIT.md, placeholder sections), registered in `src/videos/index.ts`, plus a 'gold' lyric theme in the kit (d1c0f82)
- [x] Builders A–E launched on 2026-10-02; exact briefs in [09-could-a-superintelligence-do-that-briefs.md](09-could-a-superintelligence-do-that-briefs.md) (68c1af4)
- [ ] Director reviews done; all five builders signed off
- [ ] Director seams pass; whole-film contact sheets in both aspects; EDIT.md Release section
- [ ] Final render from a worktree (both aspects); phone cuts
- [ ] HLS `out/films-site/could-a-superintelligence-do-that/r1` + 720p fallbacks; wrangler deploy; catalog entry; vercel deploy
- [ ] Verified live; phone cuts sent to the user

## Builder status

| builder | owns | status |
|---|---|---|
| qz-a | intro, ch1; heroes `qz-studio.ts` (+ qz-rig, qz-fx, qz-house, qz-board, qz-glyph), `qz-chorus.ts` | **SIGNED OFF** (round 2: c6939de, EDIT 68d3b18). Rubric 4+ in both aspects, Style 4. Recheck the hostess shots after B's face work at the seams pass |
| qz-b | v1; heroes `qz-puppets.ts` (+ parts, mesh, mat), `qz-podium.ts` | **The only builder left.** Puppets approved (ef8d4af). v1 round 4 applied the director's five early notes (33c1aef, note 354ad08). **Remaining:** a full round in both aspects, the contact QA re-run, the rubric scoring, then the director's full-size review and sign-off. Viewfinder workaround in v1 (qz-house's TvCam hood is solid: tidy after release) |
| qz-c | v2, v3 | **SIGNED OFF** (round 2: f446892). Rubric 4+ in both aspects, Style 5, Idea 5 |
| qz-d | bonus, br1, br2 (+ br2-tower dressing) | **SIGNED OFF** (round 2: b2a4db4). Rubric 4+ in both aspects; br1 Style 5; the endless-tower thesis climb |
| qz-e | ch2, final, outro; hero `qz-plaques.ts` (+ final-shaft) | **SIGNED OFF** (round 2: a3f5a94). Rubric 4+ in both aspects, Style 4, Camera 5 |

## Decisions and notes

- **Style fidelity (the user's direction, 2026-10-02):** match the art-style quality of the referenced post (docs/15-style-fidelity.md; frames in `ref/styles/`). This is the first film reviewed with the new **Style** rubric row. The storyboard's "Style fidelity" section adds motivated medium switches: the scope as a CRT, an X-ray of the sealed box, the factory as a blueprint, the cell as a textbook plate, 2008 as a newspaper page, and a CRT switch-off. All builders were told (f4e9294).
- **Shared-kit change:** `cin.grade.crt` and `cin.grade.scanlines` (7b3cbf0, both default 0) for E's switch-off.
- **Heroes landed:** E's plaques (0824b4d, refined 736c4b6 and 424f1c8); B's puppets and podium first pass (342f098, relayed to A, C, D and E). A's studio is still pending.

- Long lines are split at sentence breaks ("Question one!" / the question), so each read-along line fits.
- The take sings "Work the memory chips just right" (the lyric sheet's wording), so the score matches.
- The final "try" is held from 160.0 to about 162.6, but its word ends at 160.3 in the timing. The line stays on screen until "Could it?" at 163.4.

## Director reviews

- **A (intro, ch1), round 1 (2026-10-02 evening, both aspects).** Strong; 4+ on most rows, Style 4. Round-2 notes sent: the lyric over the WOULD IT? panel at 28.6; lyric bands over busy bulbs and the portal in the wides (5.0, 9.0, 21.6, 26.0, and 9:16 5.0–9.0). A's last uncommitted edit (the puppets looking at fixed points, not the live camera) was committed as cb97eb7.
- **C (v2, v3), round 1 (both aspects).** Excellent; Style 5, Idea 5 (X-ray film, blueprint, PLATE 9). Round-2 notes sent:
  - three stacked type layers at 71.0;
  - the lyric over WOULD IT? at 88.3 and 90.5;
  - bin-tag legibility;
  - the OOOH! sign too small at 73.5;
  - the daylight reveal at 97.3 must read as sun;
  - the blown background at 105.0.
- **B:** the puppets' card shows its green back to camera; asked for the face to present by default.
- **A: signed off** after round 2 (lyric bands on dark areas).
- **Shared fix 367d94b:** three's Reflector overwrote the studio deck's colour with grey (found by D). The deck is now deep black everywhere, and all builders were told.
- **E (ch2, final, outro), round 1 (both aspects).** The outro is strong. Round-2 notes sent:
  - the final repeats earlier choruses' compositions, so make the rise visible in every shot;
  - the crane back at 168.8–170.2 is near-black;
  - the storeroom's `?` tags are invisible;
  - the podium spot pool;
  - vary ch2's echo shots.

## Next step

**Paused at the 5-hour usage limit (84%, 2026-10-02 ~19:30 PDT; resets 22:20).** The scheduled task `iabied-resume-no09` fires at 22:25 PDT and resumes automatically.

State: A, C, D and E are **SIGNED OFF**. Only **B (v1)** remains.

On resume:
1. Relaunch qz-b from its brief (in `09-could-a-superintelligence-do-that-briefs.md`) plus "resume from docs/progress/09-notes/qz-b.md". It finishes its round, then reports.
2. Do the director's full-size review of v1 (both aspects, rubric including Style), then sign off.
3. **Seams pass:**
   - whole-film contact sheets in both aspects (one frame per sung line);
   - check every section boundary;
   - recheck the hostess close-ups in A's intro and ch1 now that B's faces are final;
   - check `copy.ts` holds every word;
   - fill in the EDIT.md Release section;
   - run `npx tsx render/qa-fit.ts --video quiz-3d` (whole film, both aspects).
4. **Release r1** per docs/11-editing.md "Re-release":
   - worktree, vite build, preview on :5180;
   - render both aspects;
   - `phone.sh` (pick a highlight start, e.g. the final chorus around 151);
   - `hls.sh` into `out/films-site/could-a-superintelligence-do-that/r1`;
   - the 720p fallbacks;
   - wrangler deploy (never `--force`);
   - the catalog `film` entry plus the real `minutes` (3.2);
   - the vercel deploy.
5. Verify live, then send the phone cuts to the user with SendUserFile.
6. Known issue to tidy after release: the TvCam viewfinder hood in qz-house.ts is a solid box, so the screen can't be seen. B worked around it in v1.
