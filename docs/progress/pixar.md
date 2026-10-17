# The Pixar pass: live checklist

Read first: [../17-pixar-bar.md](../17-pixar-bar.md) (the ask, the bar, the rubric) and [pixar-briefs.md](pixar-briefs.md) (the builders, the critic, the smoothing agent).

## RESUME HERE

**The run (the user, 2026-10-17 ~17:00 UTC):**
- Work until Sunday midnight Pacific, **2026-10-18 07:00 UTC**, when the weekly limit resets. Then stop and report: before/after clips plus resume notes.
- Stop at **80% of each 5-hour window** and resume right after it resets.
- Use gauntlet loops; compare honestly with Pixar.
- When it passes, re-render and release all 36 book films and send the phone cuts.

**The user's answers (2026-10-17):**
- Download the official Pixar trailers as the bar (done, `ref/pixar/trailers/`).
- Keep the characters and rebuild them at Pixar fidelity.
- Release when it passes.
- Stop at the weekly reset.

**Release blocker:** Cloudflare (`npx wrangler login`) and Vercel (`vercel login`) are signed out on the new Mac. The user signs in. Without that, renders are packaged locally and the release waits.

**The old 83b9c6ff re-release batch is superseded.** Its fixes are in HEAD and ride along with this pass. Live now: 00 r4, 01 r5 and 10 r2 from that batch; the other films are on their earlier releases.

**State:** wave 0 (setup) in progress.

**Next:** see "Log" below for the latest step.

## Schedule (UTC)

| window | what |
|---|---|
| until 21:00 (stop at 80%) | wave 0: bar, rubric, pack, baseline critics, builders launched; wave 1 rounds |
| 21:00 – 02:00 | wave 1 → smoothing → wave 2; freeze at the end, then the release renders run through the pause |
| 02:00 – 07:00 | review renders, release in running order, phone cuts; fixes only for flagged films; 07:00 stop and report |

## Builders

| name | owns | resume note |
|---|---|---|
| pixar-face | face.ts, sculpt-face.ts, face-rig.ts, materials.ts, the face lab | show-notes/pixar/pixar-face.md |
| pixar-body | character.ts, sculpt.ts, rig.ts, bake.ts, worker.ts, secondary/hands files | show-notes/pixar/pixar-body.md |
| pixar-acting | perform.ts, poses.ts, src/show/director.ts, gesture/gaze/lipsync files | show-notes/pixar/pixar-acting.md |
| pixar-keeper | qa.ts, toy-qa.ts, look.ts, look-approved.ts, set*.ts, tools/toy* | show-notes/pixar/pixar-keeper.md |
| director (main) | tools/gauntlet/, these docs, scripts and timing | this file |

## Scores (critic rounds)

| round | commit | 1 appeal | 2 face | 3 lips | 4 eyes | 5 body | 6 hands | 7 overlap | 8 pose | 9 acting | 10 polish | largest gap |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

## Log

- 2026-10-17 17:45 UTC: plan approved. yt-dlp installed; six official Pixar trailers downloaded (205 MB) to `ref/pixar/trailers/`. ref-curator is building `ref/pixar/bar/`. Rubric `docs/17-pixar-bar.md` and the briefs written.
