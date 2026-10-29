# pixar-lips: resume note

June's and Felix's speaking mouths at a feature-animation standard. The plan is [docs/research/lipsync-pro.md](../../../research/lipsync-pro.md) §3; this builder does L3, L1, L2, L4 and L6, then L9, L10 and L8 (L0, L5, L7 and L12 need downloads the user hasn't approved). The user's direction: natural, calm and appealing beats amplitude; no bigger jaws, no toothy mouths; every earlier fix stays; a change that reads mumbly or slack is backed off.

## RESUME HERE (run 1, 2026-10-29, branch `lips-r1`; nothing merged to main, the director reviews and merges)

**Where:** worktree `out/wt-lips` on `lips-r1` (from origin/main 1d3e400e), node_modules, public/.cache, assets/models, ref/book and ref/styles linked from the main tree. Never edit the main tree; never touch :5263 or :5291.

**Switches** (each change is behind one; `&toyoff=a,b` in a page, `TOY_OFF=a,b` for the node probes; `lipsr1` = all of them, main's lip-sync; face-rig.ts `lipsOn`):
| item | switch | where |
|---|---|---|
| L3 one corner side per thought | `cornerside` | lipsync.ts CORNER_SIDE |
| L1 accent hierarchy, the "uh" | `accents` | lipsync.ts ACCENTS (+ `&toyaccents=reduced,jaw,ee,func`), face-rig.ts UH |
| L2 lips parted in short pauses | `pauseopen` | lipsync.ts PAUSE_OPEN |
| L4 T/D/N/L the tongue's, a vowel's lips run on | `tonguelips` | lipsync.ts TONGUE_LIPS, face-rig.ts TONGUE |
| L6 upper teeth, not lower | `upperteeth` | face-rig.ts UPPER_TEETH |

**Landed on `lips-r1`:** see the item list below (commit, numbers).

**The numbers** (all 37 book films, 1,125 s of lines; `bash tools/toyface/lipsmetrics.sh <tree> <out> [TOY_OFF]`, `python3 tools/toyface/lipscmp.py <out1> <out2> ...`). Baseline = origin/main 1d3e400e (`<S>/m/main`):
- accents: J p50 func 0.37 / unstressed 0.40 / stressed 0.66 (1.80x); a line's peak / median p50 1.74
- pauses: short gaps (0.2-0.6 s) shut 87%, long 98%
- corners: 23.3 side switches a minute (a lead corner 0.2+; every phrase's L - R: 46.3)
- lip keys 10,340, L/T/D/N 25.2%
- envcorr 0.4726 (-30 ms); visible tongue flicks (tongueUp 0.3+ in a frame, the jaw over 0.15) 687; vowelvis 3780 vowels, < 0.5: 11, < 0.7: 93, mean 0.963; shut: closures 0/0 frames, vowels on the grid < 0.7: 111; closures 0/0; lowpeaks 13 of 2976 words; mouthpeak spread 0.034 s, 71% within a frame; snaps jaw turns 5.07/s

**Items:**
- **L3 `cornerside`** (lipsync.ts CORNER_SIDE). The habitual side (SPEECH_SIDE) leads every phrase; it switches only at a new turn that starts a new non-neutral mood, at least 0.6 s after the last corners (so they ease out before the other side eases in). Same-side phrases closer than 0.6 s join (one key, at most 12 s); phrase keys take the most of each channel (mouthSide the most each way) instead of adding; one accent per phrase, its most stressed word. Switches 23.3 -> 2.99 a minute (both measures); corner channels' total travel: pull 885 -> 766, depress 510 -> 319, dimple 32 -> 16, chin 56 -> 32. Felix 01 81.2-87.7: one key R 82.12-87.54, mouthSide -0.07..-0.15 throughout (was -0.15 / +0.07 / -0.15 / +0.04 / -0.14). Only corner channels differ (lipsdiff). Tried first: switching on any new mood after a full stop (the research's rule) gave 5.1 a minute, most of them slides inside a turn.

- **L1 `accents`** (lipsync.ts ACCENTS; face-rig.ts UH). REDUCED 0.5 -> 0.36, UNSTRESSED.jaw 0.36 -> 0.26 (ee 0.3 -> 0.22), GAIN.func 0.8 -> 0.75; an unstressed or reduced A/E/I/AW (not a glide, not an "ee": not -y/-ies..., not he/she/we/me/be) says UH, a relaxed "uh" (top lip 0.1, no stretch, no corner pull); a reduced function word's rounded vowel (you, to, for, or, so) keeps the old cut and gain (ROUND.jaw already takes 40%, the lips say it); TONGUE_JAW's gate 0.12-0.4 -> 0.09-0.32 with the smaller jaws. Numbers vs main: J p50 func 0.37 -> 0.26, unstressed 0.40 -> 0.29, stressed 0.66 = 0.66 (1.80x -> 2.60x); a line's peak / median 1.74 -> 2.12; played peaks 0.35/0.37/0.61 -> 0.25/0.28/0.61; jaw turns 5.07 -> 4.55/s, jaw flicks 2260 -> 1628; vowelvis < 0.5 / < 0.7 11/93 -> 4/54 (3159 vowels of J 0.25+, was 3780); shut's vowels < 0.7 111 -> 80; closures 0/0 = 0/0; lowpeaks 13 -> 14 ("you" at 0.11-0.12); visible tongue flicks 687 -> 492; snaps > 0.3 jaw 1165 -> 1206 (the largest the same). **envcorr 0.4726 -> 0.4381 (JUDGMENT CALL, below the research's 0.47 guard):** the clean voice says small words nearly as loud as stressed ones (FIT.loud, dB from the line's median syllable, p50: function words -0.6, unstressed -1.2, stressed -0.5; `<S>/dbprobe.mts`), so any jaw hierarchy lowers the jaw-loudness correlation in proportion: function words only 0.4468, unstressed only 0.4585, midway (0.40/0.28/0.24) 0.4441, full 0.4381; a stronger LOUD below the median (0.04-0.08/dB) +0.002-0.006; easing the cuts by the voice's level (a loud small word kept) 0.444-0.451 but the hierarchy fell to 1.84-1.94. Timing is unchanged: best lag -30 ms (63% of lines within a frame), mouthpeak spread 0.034 s, 71% within a frame. If the renders read mumbly, dial back with `&toyaccents=0.42,0.30,0.25,0.75` (2.04x, envcorr ~0.454) or switch off.

- **L2 `pauseopen`** (lipsync.ts PAUSE_OPEN). A pause inside a line under 0.6 s (by the line's own character timing, as acting.ts LIFE.pause judges a thought) holds the jaw at 0.05 x the mood's gain or more over the lip-sync's span of it (eased 0.05 s outside), the returned jaw too (perform's `shut` 0.85 there); not where the tag in force is angry (ANGRY or MOODS' angry: firm, bitter, frustrated, sharp...), which keep the pressed/shut lips; an M/B/P or F/V after it still closes or bites (CLOSE/FV_JAW clamp to 0.06/0.1). Short gaps (0.2-0.6 s) shut 87% -> 12% (the rest: angry/firm lines by design, and a rounded vowel's ROUND.jaw cut leading into "to"/"you" at 0.02); long gaps 98% = 98%; closures 0/0, shut, vowelvis the same; only jawOpen and the returned jaw change (+0.035-0.054; mouthSide by SPEECH_SIDE.shift, 0.005); envcorr 0.4381 -> 0.4343 (the jaw no longer 0 in the voice's silences).

- **L4 `tonguelips`** (lipsync.ts TONGUE_LIPS; face-rig.ts TONGUE). T/D/N/L's key is the tongue alone (TONGUE: tongueUp 1; TONGUE_JAW and ALV as before); after the rules that size a vowel's room, a syllable's last vowel key runs on through the consonants with no shape of their own (t, d, n, l, k, g, h, ng) to the next shape in its word, or the word's end. Lip-shape keys 10,340 -> 7,738 (the 2,602 T/D/N/L keys now tongue only). Flicks (0.08 there and back in 2 frames) stretch 503 -> 291, top lip 749 -> 414 (main 578 / 693); one-frame moves > 0.1 top lip 4090 -> 3471, lower lip 2135 -> 1984, stretch 4087 -> 4390; snaps > 0.3 stretch 73 -> 85, top lip 420 -> 440: an E/I's own 0.08 s rise into a word that starts on t/d/n/l ("until" 01 47.9, "that" 02 12.37) is no longer cushioned by the L shape's 0.15/0.25 (L10's gentler vowel ramps are the fix). vowelvis, shut, closures, lowpeaks, envcorr the same; an L word's tongue peak 0.62 = 0.62. "Don't" 16 30.53-30.83: the O's funnel 0.94 holds through n't with no top lip or stretch (was 0.24 / 0.14 from the D and N over it); the angry "Don't." 29.53: the square AW holds through n't; "could," 09 23.08: the oo holds through the d.

- **L6 `upperteeth`** (face-rig.ts UPPER_TEETH). lowerLipDepress E 0.18 -> 0.08, I 0.2 -> 0.08, S 0.18 -> 0.06 (A, AW and the angry SQUARE keep theirs). Only lowerLipDepress changes (lipsdiff: at most -0.16, 14,470 frames); its one-frame moves > 0.1 1984 -> 831, flicks 203 -> 44. Still to check by eye (renders): lab stills of E, I, S front and three-quarter, frames 14 38.2-38.7 ("six") and 07 28.6-28.8 ("we"), and the face pass's teeth-through (the lower lip now nearer the lower teeth).

**Tools** (tools/toyface): `lipsmetrics.sh` (every probe into a folder), `lipscmp.py` (side by side), `lipsprobe.mts` (accents, pauses, corners, keys, one-frame moves, flicks, jaw reversals, anticipation), `lipstrace.mts` + `lipsdiff.py` (every channel every frame; all switches off must be IDENTICAL to main), `lipsch.mts` (a channel trace with the words).

**GPU rule:** nothing renders until `out/i18n/clean2.log` has "ALL DONE" and `out/trailer/hero-r4b.log` has "hero exit".

**Next:** L9, L10, L8; then the renders (below).

`<S>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/182719fa-16a0-4fd8-9b98-69414f0be436/scratchpad/lips` (metrics `<S>/m/*`, traces `<S>/tr/*`, the origin/main snapshot `<S>/main`).
