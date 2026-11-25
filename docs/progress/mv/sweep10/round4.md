# Sweep 10, round 4 (from 2026-11-25 21:30 UTC; the Fable week ends 2026-11-28 16:00 UTC)

The user, 2026-11-25: "continue with the hill climbing to make the music videos as flawless and perfect and triple AAA film quality in every single way", using the whole Fable week on the highest-value work, efficiently. June and Felix's animation stays out of scope.

This page replaces [round3.md](round3.md)'s pacing. Everything else holds: [brief.md](brief.md) (Part C, the rules that outrank flash, file ownership) and sweep 9's gates ([../sweep9/brief.md](../sweep9/brief.md) Part B).

## Where things stand

- Round 3 is on main and live for all 19 films in English, Japanese and Simplified Chinese. Every film branch (`mv9-NN`) equals main; no worktree holds uncommitted work. The release daemon is down and stays down while builders share the GPU.
- The plan has weekly buckets only. The Fable bucket can run out at any moment: commit and push after every verified step and keep RESUME HERE true.
- This Mac panicked on 2026-11-21 when render pages held 98 GB. One render of yours at a time, `--workers 2`, and close your dev server when you stop.

## Three aims, in this order

1. **Flawless.** Nothing a viewer would call a mistake: a lyric word that is hard to read, late, or over a face; a thing that floats, clips, pops, boils or strobes; a hand or face that reads eerie; a frame that is empty or muddy for no reason; text past its card; a seam. Round 3 shipped fast, with one pair looked at per merge, so its fixes need a second look in the released master.
2. **AAA.** The shots that look least like a photographed, lit, expensive production in this film's own medium: light with a key, a fill and a rim; materials with detail at two or three scales; grounding; optics with intent; people and hands that read as real; type made of the film's material.
3. **Film craft across the whole piece.** The first five seconds (would a stranger keep watching?), the last shot (does it land and hold?), the weakest cut, light and colour that stay continuous across cuts, and the plain connecting shots between the hero shots.

Calm and natural outranks all three. Phones matter as much as desktops: judge 9:16 as an equal, never as a crop of 16:9.

## The critic (read-only, Fable)

Sweep 9's brief, Part A, with these changes:
- Masters: the newest English ones, `python3 tools/mvqa/masters.py <slug> 1920x1080` and `1080x1920`.
- Your file: `out/review/mv10/critic4/NN.md`; frames under `out/review/mv10/critic4/NN/`. Write the file early and keep adding to it.
- **Start with a regression check (about 15 calls).** Read `out/review/mv10/critic3/NN.md` and the "landed" lines for your film in `docs/progress/mv/sweep10/README.md` (round 3). For each row a builder says it fixed, look at that time in the new master and mark it `fixed`, `still there` or `worse`.
- Then the whole film in both aspects (1 fps sheets), every sung line in both aspects, motion strips at the contacts and lyric hits, spikes.
- **Four lists:** (1) **defects**, ranked by how much a viewer would notice, only what you saw yourself; (2) **the AAA gap**: the five shots that look least expensive, each with the concrete change in this film's medium that would close the gap; (3) **film craft**: the first five seconds, the last shot, the weakest cut, any break in light or colour across a cut; (4) **judged fine on purpose**, so no builder redoes it.
- **End with a verdict line:** `Verdict: N/10 against a major-label studio lyric film in this medium; builder runs it deserves next: 0, 1 or 2; the single change that would lift it most: ...`.
- Never a note that asks for bigger, faster or busier, or for a different style. About 70 tool calls. Images at most 960x540 or crops, sheets at most 1600x900, at most 4 images a turn. Keep your helpers and frames in your own folder, never at the scratchpad's top level.
- Final report, under 150 words: the regression count (fixed / still there / worse), the top five defects in a line each, the verdict line, your file's path.

## The builder (Fable for pictures; Opus for text, timing and gate fixes)

Round 3's steps, with these changes:
1. **Start (10 minutes at most):** `git status` in your worktree, `git merge origin/mv9-base`, `npx tsc --noEmit -p .`, your record's RESUME HERE, then `out/review/mv10/critic4/NN.md`. Check each row in the picture before you spend on it: critics can be wrong.
2. **Then the work the director names in your prompt, in that order**, one item at a time, each gated and pushed before the next starts. A lift needs: named constants at the top of the file, a `?flag=0` that shows the before, `EDIT.md` updated, a before/after pair in `out/review/mv10/NN/` in 16:9 and 9:16 that you looked at, a two-second clip for anything that moves or could shimmer, the gates.
3. **Budget: about 150 tool calls.** Then update RESUME HERE (done, verified, not verified, the exact next command), put `Gated head: <sha>` and `changed:` in your record, push, stop your dev server, and report.
4. **The machine is shared.** Probe at 960x540 first; full size only for the final pairs; clips two seconds at 1280x720; one render of yours at a time; images you read at most 960x540 or crops, at most 4 a turn; tool calls under about 5 minutes (background longer ones).
5. **Report (under 200 words):** the gated head, each change in a line with its flag and changed ranges, what you looked at in which aspect, what was not run, what's left ranked, shared wishes, trailer shots touched.

A gated head with one clear lift beats three half-built ones. If something is not clearly better at full size, revert it and say so.

## The director and the lander

The director reads every critic's verdict, gives each film its runs (later films and the lowest verdicts first), and looks at pairs. An Opus lander merges gated heads with `out/queue/merge.sh`, logs under "Round 4" in [README.md](README.md), and starts the release daemon English-first once a film's last builder has landed, so each film renders once: `GATE=warn LANES=2 WORKERS=3 bash tools/mvqa/rolling.sh start`, never beside a trailer render.
