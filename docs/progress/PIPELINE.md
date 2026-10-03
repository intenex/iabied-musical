# The overnight pipeline (started 2026-10-02 evening)

**The user's request (2026-10-02, ~20:05 PDT):** keep working until the usage limit truly runs out, resume as soon as it resets, and keep a pipeline going all night across every reset. The queue:

| order | film | take | state |
|---|---|---|---|
| 1 | No. 09 Could a Superintelligence Do That? | `songs/09-could-a-superintelligence-do-that/audio/take1.m4a` | builders A, C, D, E signed off; B (v1) finishing; then seams, release r1, live check, phone cuts. See [09-could-a-superintelligence-do-that.md](09-could-a-superintelligence-do-that.md) |
| 2 | No. 10 Sixteen Hours | `songs/10-sixteen-hours/audio/take1.m4a` (4:34) | aligned, QA'd and published (3a5afe6); next: book brief, storyboard, builders. See [10-sixteen-hours.md](10-sixteen-hours.md) |
| 3 | No. 11 Sable-Mini | `songs/11-sable-mini/audio/take1.m4a` (3:32, saved, stamps read) | after No. 10 |
| 4 | No. 12 The World Doesn't End When You Die | `songs/12-the-world-doesnt-end-when-you-die/audio/take1.m4a` (5:03, saved, stamps read) | after No. 11 |
| 5 | No. 13 First Try | `songs/13-first-try/audio/take1.m4a` (3:00, saved) | after No. 12 (the user added it 2026-10-02 22:40: "keep going ... resuming until they're all done without ever pausing") |

- Nothing after No. 13 is queued; don't start No. 14+ unasked.
- Each film follows the playbook in [../13-handoff.md](../13-handoff.md), all five standing directives in CLAUDE.md, and the style reference [../15-style-fidelity.md](../15-style-fidelity.md). Each gets its own progress file `docs/progress/NN-slug.md` and briefs file.
- **Overlap is fine.** While one film's builders are in review rounds, the director may align and storyboard the next film. Keep at most about five builders running at once.
- Send each finished film's phone cuts to the user with SendUserFile as it ships (they'll see them in the morning).

## The aligner's environment

`~/miniconda3/bin` was removed on 2026-10-02 at 21:45 (the user freeing space). With the user's yes (22:50), the aligner now runs from the venv **`~/.venvs/iabied-align`** (Python 3.12, outside Dropbox): `~/.venvs/iabied-align/bin/python tools/align/analyze.py …`. Rebuild instructions are in `tools/align/README.md`. Model weights (Whisper, HTDemucs, MMS_FA) are cached in `~/.cache`.

## The weekly limit

On 2026-10-02 the 5-hour window filled at about 1% a minute with six builders running, and each 10% of the window cost about 2% of the weekly limit (33% used at 23:00, resets 2026-10-05 10:00 UTC). Expect the weekly limit to bind before all five films ship; when it does, wrap up as at a window's end and sleep until the weekly reset (chained 2 h sleeps), re-arming the backstop each time.

## The usage protocol (every session, every film)

1. **Check `get_usage`** (ccd_session_mgmt) at every phase and at least every 20–30 minutes.
2. **Use the window to the end.** The user wants work to run until the limit actually runs out.
3. **At about 93% of the 5-hour window:**
   1. Send WRAP UP to every builder: finish the current edit, get tsc clean, commit and push, update `docs/progress/NN-notes/<name>.md`, stop.
   2. Update the film's progress file "Next step" and this file's queue table, then commit and push.
   3. **The director keeps its own session alive across the reset.** Start a background `sleep` that ends about one minute after the reset (one background command can wait at most 2 h, so chain sleeps if the reset is further away). End the turn. When the sleep finishes after the reset, the director is re-invoked with its full context and resumes the builders with SendMessage, so they keep their contexts too.
   4. **Backstop.** Re-arm the scheduled task `iabied-resume-no09` (scheduled-tasks `update_scheduled_task`) for reset + 15 minutes. Its run starts a fresh director session only if the heartbeat is stale (below), so two directors never run at once.
4. **Heartbeat.** The active director writes the current time to `out/director-heartbeat` (gitignored, local) at every phase and on every wake: `date +%s > out/director-heartbeat`. A fresh director (the backstop) proceeds only if the heartbeat is older than 25 minutes; otherwise it exits without doing anything.

## How the backstop resumes (a fresh session)

1. Read CLAUDE.md, [../13-handoff.md](../13-handoff.md), this file, the in-progress film's progress file, and its builder notes in `docs/progress/NN-notes/`.
2. Relaunch every unfinished builder from its briefs file with "You are resuming builder X; read <note>". Use this session's scratchpad paths.
3. Carry on with the queue, following the usage protocol above.

## Log

- **2026-10-02 20:20 PDT:** first overnight pause at 93% (the reset is at 22:20). The director session sleeps across the reset and resumes builder B with SendMessage. The backstop task `iabied-resume-no09` is armed for 22:35.
- **2026-10-02 22:21 PDT:** resumed after the reset (0%). qz-b resumed; No. 10's alignment QA'd and published. Found the aligner's Python removed (see above).
