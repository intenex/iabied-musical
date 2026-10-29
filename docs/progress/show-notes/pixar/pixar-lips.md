# pixar-lips: resume note

June's and Felix's speaking mouths at a feature-animation standard. The plan is [docs/research/lipsync-pro.md](../../../research/lipsync-pro.md) §3; this builder does L3, L1, L2, L4 and L6, then L9, L10 and L8 (L0, L5, L7 and L12 need downloads the user hasn't approved). The user's direction: natural, calm and appealing beats amplitude; no bigger jaws, no toothy mouths; every earlier fix stays; a change that reads mumbly or slack is backed off.

## RESUME HERE (run 1, 2026-10-29, branch `lips-r1`; nothing merged to main, the director reviews and merges)

**Where:** worktree `out/wt-lips` on `lips-r1` (from origin/main 1d3e400e), node_modules, public/.cache, assets/models, ref/book and ref/styles linked from the main tree. Never edit the main tree; never touch :5263 or :5291.

**Switches** (each change is behind one; `&toyoff=a,b` in a page, `TOY_OFF=a,b` for the node probes; `lipsr1` = all of them, main's lip-sync; face-rig.ts `lipsOn`):
| item | switch | where |
|---|---|---|
| L3 one corner side per thought | `cornerside` | lipsync.ts CORNER_SIDE |

**Landed on `lips-r1`:** see the item list below (commit, numbers).

**The numbers** (all 37 book films, 1,125 s of lines; `bash tools/toyface/lipsmetrics.sh <tree> <out> [TOY_OFF]`, `python3 tools/toyface/lipscmp.py <out1> <out2> ...`). Baseline = origin/main 1d3e400e (`<S>/m/main`):
- accents: J p50 func 0.37 / unstressed 0.40 / stressed 0.66 (1.80x); a line's peak / median p50 1.74
- pauses: short gaps (0.2-0.6 s) shut 87%, long 98%
- corners: 23.3 side switches a minute (a lead corner 0.2+; every phrase's L - R: 46.3)
- lip keys 10,340, L/T/D/N 25.2%
- envcorr 0.4726 (-30 ms); vowelvis 3780 vowels, < 0.5: 11, < 0.7: 93, mean 0.963; shut: closures 0/0 frames, vowels on the grid < 0.7: 111; closures 0/0; lowpeaks 13 of 2976 words; mouthpeak spread 0.034 s, 71% within a frame; snaps jaw turns 5.07/s

**Items:**
- **L3 `cornerside`** (lipsync.ts CORNER_SIDE). The habitual side (SPEECH_SIDE) leads every phrase; it switches only at a new turn that starts a new non-neutral mood, at least 0.6 s after the last corners (so they ease out before the other side eases in). Same-side phrases closer than 0.6 s join (one key, at most 12 s); phrase keys take the most of each channel (mouthSide the most each way) instead of adding; one accent per phrase, its most stressed word. Switches 23.3 -> 2.99 a minute (both measures); corner channels' total travel: pull 885 -> 766, depress 510 -> 319, dimple 32 -> 16, chin 56 -> 32. Felix 01 81.2-87.7: one key R 82.12-87.54, mouthSide -0.07..-0.15 throughout (was -0.15 / +0.07 / -0.15 / +0.04 / -0.14). Only corner channels differ (lipsdiff). Tried first: switching on any new mood after a full stop (the research's rule) gave 5.1 a minute, most of them slides inside a turn.

**Tools** (tools/toyface): `lipsmetrics.sh` (every probe into a folder), `lipscmp.py` (side by side), `lipsprobe.mts` (accents, pauses, corners, keys, one-frame moves, flicks, jaw reversals, anticipation), `lipstrace.mts` + `lipsdiff.py` (every channel every frame; all switches off must be IDENTICAL to main), `lipsch.mts` (a channel trace with the words).

**GPU rule:** nothing renders until `out/i18n/clean2.log` has "ALL DONE" and `out/trailer/hero-r4b.log` has "hero exit".

**Next:** L1 `accents`, L2 `pauseopen`, L4 `tonguelips`, L6 `upperteeth`; then L9, L10, L8; then the renders (below).

`<S>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/182719fa-16a0-4fd8-9b98-69414f0be436/scratchpad/lips` (metrics `<S>/m/*`, traces `<S>/tr/*`, the origin/main snapshot `<S>/main`).
