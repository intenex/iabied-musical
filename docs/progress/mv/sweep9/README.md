# Sweep 9: the director's log (newest first)

Brief: [brief.md](brief.md). The user's rule: 100% of every 5-hour window, resume at each reset, until 100% weekly. Weekly resets 2026-11-15 07:00 UTC.

## 2026-11-09 14:40 UTC, window 1 (resets 19:00 UTC)

Sweep 8 is live in all three languages and nothing is running. Base: `mv9-base` = main 28d490c04. No builders yet. All 19 critics launched at 14:35 UTC over the released masters (`out/review/mv9/masters.tsv`); each writes `out/review/mv9/critic/NN.md`. As they report, their files go in `critic/` here and the builders start, later films first.

**Next, in order:**
1. Copy the critics' files here, spot-check the top rows in the masters, rank the films.
2. Builders `mv9-NN` from Part B of the brief, 7-8 at once while no release renders, about 3 while one does.
3. When a window runs out: merge what's gated, queue patch releases (`out/queue/rolling.txt`, ranges in `out/queue/ranges/NN-<sha8>.txt`, `touch out/queue/site-defer` and `bash tools/mvqa/siteflush.sh start` first), and let them render through the wait.
4. At the sweep's end: trailer r10 if its shots changed, tiles, review kit (`python3 tools/offline/review-kit.py`), storage cleanup.
