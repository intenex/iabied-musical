# The overnight pipeline (started 2026-10-02 evening)

**The user's request (2026-10-02, ~20:05 PDT):** keep working until the usage limit truly runs out, resume as soon as it resets, and keep a pipeline going all night across every reset. The queue:

| order | film | take | state |
|---|---|---|---|
| 1 | No. 09 Could a Superintelligence Do That? | `songs/09-could-a-superintelligence-do-that/audio/take1.m4a` | **RELEASED r1** 2026-10-03 00:25; phone cuts sent. See [09-could-a-superintelligence-do-that.md](09-could-a-superintelligence-do-that.md) |
| 2 | No. 10 Sixteen Hours | `songs/10-sixteen-hours/audio/take1.m4a` (4:34) | **RELEASED r1** 2026-10-03 04:55; phone cuts sent. r2 list in its EDIT.md. See [10-sixteen-hours.md](10-sixteen-hours.md) |
| 3 | No. 11 Sable-Mini | `songs/11-sable-mini/audio/take1.m4a` (3:32, saved, stamps read) | aligned + published; storyboard re-keyed; scaffold `mini-3d` (2f02a25); **RELEASED r1** 2026-10-03 10:25; phone cuts sent. See [11-sable-mini.md](11-sable-mini.md) |
| 4 | No. 12 The World Doesn't End When You Die | `songs/12-the-world-doesnt-end-when-you-die/audio/take1.m4a` (5:03, saved, stamps read) | aligned; storyboard re-keyed (ac4edfd); scaffold `world-3d` (542c491); briefs ready (d9233a9); **wd-a launched 08:25** (the shared heroes `wd-view`/`wd-print` are the critical path); wd-b … wd-e follow as No. 11's builders finish (at most about six builders at once) |
| 5 | No. 13 First Try | `songs/13-first-try/audio/take1.m4a` (3:00, saved) | aligned + published; re-aligned 04:40 (the take sings the chorus tag 3× in ch1 and 2× in the final; score fixed, 7be62ec); storyboard (5c5047e), scaffold `try-3d` (769e0dc), briefs (4ab1f18) ready; launch ft-a … ft-e after No. 12's builders are well along (the user added it 2026-10-02 22:40: "keep going ... resuming until they're all done without ever pausing") |
| 6 | No. 14 Prompt Critical | `songs/14-prompt-critical/audio/take1.m4a` (4:52, saved, stamps read) | added by the user 2026-10-03 22:40; score from the stamps (4e87323); aligning. See [14-prompt-critical.md](14-prompt-critical.md) |

- Nothing after No. 14 is queued; don't start No. 15+ unasked.
- Each film follows the playbook in [../13-handoff.md](../13-handoff.md), all five standing directives in CLAUDE.md, and the style reference [../15-style-fidelity.md](../15-style-fidelity.md). Each gets its own progress file `docs/progress/NN-slug.md` and briefs file.
- **Overlap is fine.** While one film's builders are in review rounds, the director may align and storyboard the next film. Keep at most about five builders running at once (2026-10-03 05:00: No. 10's last three builders overlap No. 11's five while they finish; the weekly limit, not concurrency, is what binds).
- Send each finished film's phone cuts to the user with SendUserFile as it ships (they'll see them in the morning).

## The aligner's environment

`~/miniconda3/bin` was removed on 2026-10-02 at 21:45 (the user freeing space). With the user's yes (22:50), the aligner now runs from the venv **`~/.venvs/iabied-align`** (Python 3.12, outside Dropbox): `~/.venvs/iabied-align/bin/python tools/align/analyze.py …`. Rebuild instructions are in `tools/align/README.md`. Model weights (Whisper, HTDemucs, MMS_FA) are cached in `~/.cache`.

## The weekly limit

On 2026-10-02 the 5-hour window filled at about 1% a minute with six builders running, and each 10% of the window cost about 2% of the weekly limit (33% used at 23:00, resets 2026-10-05 10:00 UTC). Expect the weekly limit to bind before all five films ship; when it does, wrap up as at a window's end and sleep until the weekly reset (chained 2 h sleeps), re-arming the backstop each time.

## The usage protocol (every session, every film)

**The user's rule (2026-10-03 22:45):** keep going until usage is 100% used: the 5-hour window (resume once it resets) and the weekly limit (go fully to 100%). As usage nears the limit, make all work resumable by another session **on a different account**: such a session has none of this session's memory, scheduled tasks or agents, only the repo. So everything is committed and pushed, every builder note is current, and the in-progress film's progress file ends with the exact next step (commands included).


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
- **2026-10-03 00:00–00:30 PDT:** second pause (80–86%). No. 09 released r1 and phone cuts sent; Nos. 11–13 aligned on the rebuilt venv (`~/.venvs/iabied-align`, the user's yes) and published; No. 10's five builders wrapped with notes. The director sleeps until 03:21 (reset 03:20); backstop armed for 03:35.
- **2026-10-03 03:21 PDT:** resumed after the reset (0%, weekly 43%). No. 10 builders resumed; director notes (outro end card missing, opaque ghosts, blockout exterior; bridge lyric legibility). Aligner fix: word ends wait for the decay after the peak and a lasting drop, and a line's last word stops before the next line (a hand-placed word used to end after 0.07 s); Nos. 10–13 re-aligned (7be62ec). No. 13's score was missing two tag repeats in ch1 and one in the final (unprompted Whisper hears them); fixed and anchored. Lyric kit: readable exits (f9eb801). No. 11 storyboard re-keyed, scaffolded, briefed; mn-a … mn-e launched ~05:00. Usage 37% of the window and 48% of the week at 04:43: at this pace the weekly limit binds after about 20 more working hours.
- **2026-10-03 04:30 PDT:** third pause (89% of the window, 56% of the week; reset 08:20). No. 10 reviewed, frozen and rendering r1 (the release script runs through the pause); No. 11's five builders wrapped with first cuts; Nos. 12 and 13 scaffolded and briefed. On wake: finish No. 10's release (catalog, Vercel, verify, phone cuts), resume mn-a … mn-e with the relays owed, launch wd-a … wd-e. Backstop armed for 08:35. The weekly limit rose 13 points in this window: about three more windows this week.
- **2026-10-03 04:55 PDT:** No. 10 released r1 and verified live; phone cuts sent. Sleeping to the 08:20 reset.
- **2026-10-03 08:21 PDT:** resumed after the reset (0% of the window, 56% of the week; weekly reset 2026-10-05 03:00 PDT). mn-a … mn-e resumed with SendMessage and the relays (grip fix b75d06a; mn-b's exports for mn-e). wd-a launched first for No. 12, since every other No. 12 builder builds on its two heroes; wd-b … wd-e go in as No. 11's builders finish, so No. 11 ships before the weekly limit binds. Backstop re-armed for 13:35 (reset 13:20).
- **2026-10-03 10:05 PDT:** fourth pause (88% of the window, 69% of the week; reset 13:20). No. 11's five builders all finished (reviews in both aspects; the hand and orb rebuilt; THE LOG on a green-bar `printout` strip) and r1 is rendered and packaging. No. 12: wd-a and wd-b done; wd-c/d/e launched 09:30 and wrapped with first passes. Kit: `printout`, `washi`/`washiNight` lyric themes; No. 12's `screenStarts` boundaries; No. 12's and No. 13's ch1 beat-grid warps fixed (lines placed where they're sung). Backstop armed for 13:35.
- **2026-10-03 10:25 PDT:** No. 11 released r1 and verified live; phone cuts sent. Sleeping to the 13:20 reset; then resume wd-c, wd-d and wd-e.
- **2026-10-03 14:03 PDT:** the backstop took over (the sleeping director never woke after the 13:20 reset; heartbeat 1 h 44 m stale). Usage 0% of the window, 70% of the week. wd-c, wd-d and wd-e relaunched fresh from their notes (decision: no swallow leaves the wire in ch2; br empties it in View 4). No. 13: ft-a and ft-b launched (the page/gap/counters and the chorus kit are the critical path); ft-c/d/e follow as No. 12's builders finish.
- **2026-10-03 15:25 PDT:** the backstop's builders all finished by 15:02 and its session went idle (it couldn't re-arm itself); the main session took the pipeline back (35% of the window, 75% of the week; window reset 19:00). No. 12: every section built; director review and seams done; v3 plate fixes with wd-c, then release r1. No. 13: ft-b done; ft-c, ft-d, ft-e launched and ft-a resumed. Also today: No. 13's last beat-grid warps fixed (870ec9a), No. 14's lyrics clarity pass for the user (61322bc), lyric kit slip hand-off (6ea0555).
- **2026-10-03 17:05 PDT:** No. 12 released r1 and verified live; phone cuts sent. No. 13's builders wrapped at 83% of the window (82% of the week). Sleeping to the 19:00 reset; then resume ft-c, ft-d, ft-e from their notes. Backstop re-armed for 19:15. The weekly limit (reset 2026-10-05 03:00) will bind during the next window: finish No. 13's builds first, then its review and release after the weekly reset if needed.
- **2026-10-03 21:15 PDT:** resumed at the user's request (the machine slept through the 19:00 reset; the backstop fired at 21:10 and was stopped before it changed anything). 3% of the window, 83% of the week. No. 13: ft-c, ft-d, ft-e relaunched from their notes.
- **2026-10-03 22:35 PDT:** No. 13 released r1 and verified live; phone cuts sent. **The queue (Nos. 09–13) is complete.** 19% of the window, 85% of the week. Notes: the shell's default Node is 16 since the restart; renders and tsc need `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`, but deploy Vercel with the default PATH (the globally installed CLI is the signed-in one). No backstop armed: nothing is queued. Next films (No. 14+) only when the user asks.
- **2026-10-03 23:12 PDT:** No. 14: take, score, aligned (593/593), storyboard, scaffold `pc-3d`, briefs all committed; pc-a … pc-e launched. 24% of the window, 86% of the week. Per the user, run to 100% of both limits; wrap the builders with notes first.
- **2026-10-04 01:00 PDT:** the user asked for full-screen playback: shipped (381d8a8, live as main-09vZjPbq.js): a full-screen button, F or double-click; controls fade after 2.5 s while playing and return on hover or pause; clicking the film plays/pauses; Esc leaves; fills the window where element full screen is refused (iPhone Safari, webviews). No. 14's builders are wrapped with notes and the director's round-1 notes; 92% of the window, 96% of the week; sleeping to the 02:10 reset, then resume pc-a … pc-e until the week runs out (backstop armed for 02:25).
- **2026-10-04 02:12 PDT:** resumed after the reset (0% of the window, 96% of the week). pc-a … pc-e resumed by SendMessage on their round-1 notes. Plan: WRAP UP at about 98.5% of the week so every note is current before it runs out. The backstop is re-armed for 2026-10-05 03:10 PDT (after the weekly reset at 03:00); it relaunches the builders from their notes if no director is alive.
- **2026-10-04 02:35 PDT:** the week reached 99% (the window only 19%: resuming five large builder contexts costs about 2% of the week each round). All five builders wrapped with current notes; pc-a, pc-b and pc-d then did one short check round each. Everything is committed and pushed; `docs/progress/14-prompt-critical.md` › Next step lists what's open per builder. Any session that picks this up after the weekly reset (2026-10-05 03:00 PDT) follows its "On resume" steps; the backstop fires at 03:10.
