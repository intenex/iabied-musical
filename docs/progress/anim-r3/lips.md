# r3-lips: the lip-sync on the rebuilt heads

The user's second priority for this round: "the lip syncing to the audio as perfect as possible". Earlier words: "make the
mouths move just like a real human might when speaking with incredibly high yet still very natural and nice looking
precision". The sound is final (never run `tools/voice`).

## RESUME HERE (2026-11-14 05:50 UTC)

**State.** Branch `r3-lips` (worktree `out/wt-r3-lips`; start a dev server on :5461 as brief.md says), scratch
`~/code/iabied-musical/out/r3/lips/` (land with `bash out/r3/lips/tools/land.sh`: it stops at a rebase conflict). r3-face's
new heads are in (67265a576 and after) and the mouth's speech morphs are r3-lips' (the director, 04:26 UTC). Landed, in
order: the study and spec, the lips lab, `acro`, `teethshow`, `teethlow`, `jawbox`, `tonguerest`, `roundsoft`, `eejaw`, `tonguedim`, `lipbow`, `intenseceil`, `evenmouth`, `teethlit` (the
table below). All of this round's off (`&toyoff=lipsr3`) is identical to before on every channel (lipstrace + lipsdiff,
45,907 frames) and plays the old sculpt constants. The offline measures hold (`out/r3/lips/m/final` against `m/base`):
closures never or one frame 0 / 0, vowels seen under 0.5 / 0.7 7 / 77, the jaw's peak within a frame of the voice's 67%,
the mouth against the voice's loudness 0.517 to 0.518 (70 ms ahead); one-frame changes over 0.3: pucker 1,997 to 1,378,
jaw 1,253 to 1,153, the top lip's raise 431 to 853 (the teeth showing as a closure lets go: watch it in the clips; if it
flutters, ease `upperLipRaise` over two frames after a closure). Frame cost: none added (no new geometry; the lab loads
and renders in the same 18-20 s).

**Scratch** (`~/code/iabied-musical/out/r3/lips/`, 74 MB after the clean-up; was 705 MB): `spec/` (the reference's target
crops), `refcache/work/{labels,sheets}` (the reference's mouth sheets; `scene01ref/align.json` its phoneme times),
`lab/` (lab sheets by step), `st/` (film stills, off over on), `review/` (five pair clips with sound and `fr/` stills from
them), `clips/` (per-frame mouth sheets of 01 39.6-43.2 before and after), `m/` (metrics), `qa/` (the face QA reports),
`tools/` (track.py, zoom.py, grid.py, oursheet.py, pair.py, land.sh, qa-clip.sh). The extracted reference frames, the
audio intermediates, the traces and the single-side clips were deleted (all regenerable). Both dev servers are stopped.

**Checked.** The face QA (teeth-through, lip-cross, lid-through; `render/toy-qa.ts --skin land`) on book-01, on and
off: 0 issues both ways (`out/r3/lips/qa/`). Clips with sound, before (`&toyoff=lipsr3`) | after, the mouth enlarged
under each: `out/r3/lips/review/r3-lips-all-book-01-36-48-land-pair.mp4`, `...-book-01-81-88-...`, `...-book-16-28-34-...`,
`...-book-19-50-57-...`, `...-book-10-64-66-...`. The two book-01 pairs were re-rendered at af5c28149 (everything but
`evenmouth` and `teethlit`); the other three are from before `tonguedim`, `lipbow`, `intenseceil` and r3-skin's 5472d14bd. Stills from them:
`out/r3/lips/review/fr/p-41.63.jpg`, `fr/felix-pair.jpg`. Ada and Okafor in the lab (`out/r3/lips/lab/ada-okafor.jpg`):
the same shapes on their old heads, nothing broken; Okafor speaking in the film, 10 at 3.12, 19.74, 22.0
(`out/r3/lips/st/okafor-10.jpg`, off over on): the teeth read, the tongue no longer a white blob. June's laugh 19 50.6
and Felix's "Don't." 16 29.78 (`out/r3/lips/st/c-16-19.jpg`, `review/fr/felix16-pair.jpg`): nothing toothy or broken.

**The exact next step** (what is left, ranked):
1. **Watch the pair clips with sound** (a person, or frame by frame): the stills from them read right, but nobody has
   played them. Re-render after any further change: `PREFIX=r3-lips REVIEW=out/r3/lips/review bash tools/toyface/lipspair.sh all <film> <t0> <t1> land '&toyoff=lipsr3' '' <base>`
   on a frozen server (`vite --config tools/i18n/vite.norld.config.ts --port 5561`), never while editing `src/` or rebasing.
2. **The face QA on all 36 films** (`bash out/r3/lips/tools/qa-clip.sh <film> <t0> <t1>` runs it on and off, then the
   pair): done for 01, 16, 19 and 10 only (0 issues both ways).
3. **Look again at the pucker's hole and the tongue** now that r3-skin's 5472d14bd is in (materials.ts `MOUTH_IN_SEAL`
   0.8: the inside near black through a sealed pucker; `TONGUE_SPEC` 0.25: the tongue's highlight): the lab's OO, W and
   L tiles. If the tongue is now too dark with face.ts TONGUE_DIM on top, raise TONGUE_DIM.k from 0.5.
4. **The open mouth's top lip is a flat line**; the reference's keeps its bow (an M) as it lifts. `upperLipRaise`'s field in
   sculpt-face.ts: raise the two peaks more than the middle.
4b. **A "sh" shows both rows of teeth lit** (the lab's SH/CH tile with `teethlit`): if it reads as a grimace in a
   close, take CH's `upperLipRaise` 0.2 out (face-rig.ts VISEME_CH) or raise TEETH_LIT.round from 0.7.
5. **The lower teeth as tips on the widest opens** (reference #2175, #921): ours shows none; `lowerLipDepress` on a
   stressed A (0.2 now) to about 0.4, only past jaw 0.6.
6. **Ada and Okafor**: the same lab (`&who=ada`, `&who=okafor`); nothing was fitted on them.
7. The timing leftovers of §2 (the one-frame pops, "people building"'s two closures run together, the performed tags).

**How to verify.** `bash tools/toyface/lipsmetrics.sh . <out>` then `python3 tools/toyface/lipscmp.py <out> ...` (2 minutes
but for envcorr's 6); `npx tsx tools/toyface/lipstrace.mts` + `lipsdiff.py` for "a switch off is identical".

**Asks.**
- r3-face (rest shape, yours): June's and Felix's lips at rest are right for the speech shapes; if the lips change again,
  re-run the lips lab front and profile and tell r3-lips' successor. The sculpt's getters (`TEETH.edgeU`, `JAW.ell`) and
  `LIP_BOW` in the upperLipRaise field are r3-lips' switches: keep them when you edit round them.
- r3-skin: done (5472d14bd, 5c3cab85d). Nothing open. (The teeth going brown in a small rounded opening was face.ts's
  run-time shade, now `teethlit`.)
- r3-acting: **14 at 10** (and any other closed-mouth moment the director's check flags): June's mouth pulled to one
  side there is the expression's (`mouthSide`, `dimple`, a one-sided `lipCornerPull` in EXPRESS or the affects), not the
  lip-sync's: on the rebuilt lips a `mouthSide` over about 0.15 or a one-sided corner over about 0.3 reads as a sneer.
  While she talks the lip-sync now adds almost none of its own (`evenmouth`), so what is left of a slant in 16 at 26-42
  is the expression's too.
- r3-body: two hooks in your files, `// r3:lips`: bake.ts posts `location.search` with each job, worker.ts keeps it in
  `globalThis.__toyQuery` (the sculpt switches read it).

## Landed (each behind `&toyoff=<name>`, node `TOY_OFF=`; `lipsr3` turns all of this round's off)

| change | switch | where | numbers |
|---|---|---|---|
| an acronym said "ay-EYE": the letters before the last at 0.7 of their jaw, the plain ceiling in an intense line | `acro` | lipsync.ts ACRO | the show's 16 acronyms ("AI", "AIs"), 131 of 45,907 frames. Felix 01 16.73-17.00: the jaw 0.93 then 1.00 (nine frames at 0.85+) becomes 0.63 then 0.79; June 01 41.5-41.8: 0.68 / 0.70 becomes 0.56 / 0.70. Off = identical (lipstrace + lipsdiff) |
| the upper teeth show in an open mouth: each shape's top-lip raise up to A 0.6, AW 0.45, E 0.8, I 0.85, S 0.75, UH 0.5, TH 0.5 (were 0.1-0.3), at most 0.9 | `teethshow` (`&toyteeth=k` scales it, 0 = off) | lipsync.ts TEETH_SHOW, SHAPE_CH (VISEME_CH with the round's changes; face-rig.ts untouched) | only upperLipRaise changes (26,241 of 45,907 frames, at most +0.78). By eye: lab `out/r3/lips/lab/teeth-old/` against `lab/old-june/`; 01 40.07-42.6 `out/r3/lips/st/teeth-01.jpg` (off over on): an "ee", "eh", "s" and "ah" carry a band of upper teeth as the reference's do, no lower teeth. **Fitted on the old face; refit on the new head** (r3-face's fuller top lip hides more: its work-in-progress head needed 0.8-1.0 for the band, `out/r3/lips/lab/ulr-cmp.jpg`) |
| the upper teeth's edge 1.8 mm lower (edgeU -0.003), the lower set's 0.8 mm lower (edgeD -0.0024), on the rebuilt heads | `teethlow` (a sculpt switch: face-rig.ts `sculptOn`, read in the bake's workers through `globalThis.__toyQuery`) | sculpt-face.ts TEETH_LOW, TEETH's getters | with it `teethshow`'s raises came down (A 0.45, AW 0.35, E 0.55, I 0.6, S 0.5, UH 0.3, TH 0.35). Lab: `out/r3/lips/lab/new-june/` (before) against `lab/jawbox/`, Felix `lab/felix1/`; film 01 16.87, 40.07-41.63, 82.2-82.5 `out/r3/lips/st/r3-01.jpg` (off over on): every open mouth carries a band of upper teeth, F/V's teeth rest on the lip |
| the jaw's opening a rounded rectangle (JAW.ell 0.28, was 0.38) | `jawbox` (sculpt switch) | sculpt-face.ts JAW_BOX, JAW's getter | a mild change: the opening 10-25% taller beside the middle |
| the resting tongue 5.5 mm lower and 4 mm further back in an open mouth; an L's and a TH's tongue where they were | `tonguerest` (`&toytonguerest=down,back`) | face.ts TONGUE_REST (a hook at the tongue's matrix, `// r3:lips`) | film 01 16.87, 40.07-41.63, 82.5 `out/r3/lips/st/tongue-01.jpg` (before over after; the after row also has r3-face's second head): the open mouth reads as teeth over a dark inside, the tongue a dim shape at the bottom, not a pink slab |
| an OO and a W pucker less: U 1.05 / 0.6 to 0.85 / 0.4 (pucker / funnel), W 1.15 / 0.35 to 0.75 / 0.2 | `roundsoft` | lipsync.ts ROUND_SOFT (over VISEME_CH in SHAPE_CH) | lab `out/r3/lips/lab/round0-both.jpg` (before: a kiss with pinched corners, a beak in profile), `lab/pk/pk.jpg` (the variants tried; the first is W now), against the reference `lab/round1-cmp.jpg`. One-frame pucker changes over 0.3: 1,997 to 1,383 |
| a stressed "ee" / "ih" opens the jaw 0.4 (was 0.5): the teeth band, not a tall mouth | `eejaw` | lipsync.ts EE_JAW (JAW_OF.i, .y) | 2,950 frames; vowels seen under 0.5 / 0.7 the same (7 / 77), words under 0.12 of the jaw 9 to 11 |
| the tongue's colour x 0.5 and its gloss x 0.25 at any opening | `tonguedim` | face.ts TONGUE_DIM (a hook in the mouth's shading, `// r3:lips`) | `out/r3/lips/st/tonguedim-01.jpg` (off over on). The white wet highlight on a lifted tongue (an L, 01 42.6) is the tongue medium's own in materials.ts (r3-skin's): asked |
| the lifted top lip keeps its bow: the middle 30% less, the ends 45% less | `lipbow` (sculpt switch) | sculpt-face.ts LIP_BOW, the upperLipRaise field | lab `out/r3/lips/lab/bow/` (FV, AH, EH, EE, S, smile-talk): the opening's top edge is a soft M over the teeth, not a flat line |
| an intense line's jaw eases toward the maximum instead of reaching it (1.0 asks 0.83) | `intenseceil` | lipsync.ts INTENSE_CEIL, ceilJaw | 716 frames. "Stock options" 01 18.27-18.53: 0.94 then 0.99 becomes 0.80 then 0.85 (the reference's widest mouths are about half as tall as wide) |
| the talking mouth is even (the director's "June's mouth pulls sideways into a sneer", 02 at 46, 16 at 26, 38, 42): a quiet or tired line's corners down 0.3 / 0.26 (were 0.5 on one side, 0.12 on the other), an angry one's 0.3 / 0.25, neutral 0.14 / 0.12 with no shift, a wry line's lead 0.4 with 0.14 on the other side; a stressed word's corner accent on both corners (0.85 on the other; it was one side's alone); the habitual side's 15% to 4% and its shift 0.1 to 0.03 | `evenmouth` | lipsync.ts EVEN_MOUTH, CORNERS, accentCh, SPEECH_SIDE | the cause was the lip-sync's own: with the teeth showing, the habitual side lifted the top lip 0.55 on one side and 0.41 on the other over a corner pulled down 0.51 against 0.07. Now 0.42 / 0.39 over 0.34 / 0.39 (02 at 46). The mouth's sideways travel 0.20 to 0.06 a second of speech. Stills, off over on: `out/r3/lips/st/evenmouth.jpg`. **14 at 10 is not the lip-sync's**: June isn't speaking there, the lopsided closed smile is the acting's expression (the same with the switch off) |
| the teeth are lit in an open rounding (a "sh", an "r", an "oh"): the mouth's shade takes it as 0.7 of a sealed pucker's (the director's review 3: June's slightly open mouth "a dark mass", 01 at 41) | `teethlit` (sculpt switch) | face.ts TEETH_LIT (a hook in the mouth's shading, `// r3:lips`) | lab `out/r3/lips/lab/teethlit.jpg` (off over on: OH, OO, W, R, SH; a sealed OO and W keep their dark hole); film 01 41.07, 41.2, 42.83 and the laugh 19 50.6 `out/r3/lips/st/teethlit-film.jpg`: light teeth where there was a brown mass, no white bar in the laugh. **And a slightly parted mouth's teeth are lit sooner** (fully from an opening of 0.14, was 0.32; the director: "a dark slot, a small black hole in the face"): 01 40.53-41.43 `out/r3/lips/st/smallopen-01.jpg`, 16 at 26.33 and 38.0, 19 at 52.6 and 54.0 `st/smallopen-16-19.jpg` (off over on): the upper teeth's edge softly lit in a small opening, a closure's seam still dark (40.53), from above the lower row shows (19 at 54.0) |
| the lips lab | none (a lab) | src/cinema/labs/look-toy-lips.ts, one line in labs/index.ts (`// r3:lips`) | 24 shapes as the lip-sync plays them: `npx tsx render/frames.ts --lab look-toy-lips --video easy-3d --at 0,1,...,23 --w 480 --h 360 --out <dir> --sheet --q '&who=june&view=0'` (view 1 three-quarter, 2 profile), 18 s |

## 1. How the reference's mouths talk (ref/anim-ref/scene01-ref.mp4)

Method: its sound separated, transcribed and force-aligned (`tools/toyface/refmouth.py prep`, with
`REFMOUTH_CACHE=out/r3/lips/refcache`, the film linked as `av/scene01ref.mp4`); the mouth followed through ten speaking
shots by patch matching on the nose (`out/r3/lips/tools/track.py` writes the refmouth labels); every frame's mouth crop
with the phonemes, a kymograph and the spectrogram under it (`refmouth.py sheet`, sheets in
`out/r3/lips/refcache/work/sheets/`). The shots: June close 25.6-31.2 ("I quit. Today. I walked away from four years of
stock."), 37.0-40.8 ("Because if I'm right, it's worth nothing."), profile 42.2-51.6 ("If anyone builds a mind smarter
..."), close 72.1-77.2 ("One in ten. One in five. Then they go back to their desks."); Felix 3.2-6.3, 11.7-19.1
("Galvanic wants me. I'd be building the computers ..."), 41, 56.5-60.5, 77.4-82.5.

The reference is a video model's: its picture runs 3-6 frames loose against its own sound and it closes the lips on
sounds that don't (the t of "walked"). It is a guide to shapes and blending, not timing. What it shows, per sound class:

| sound | what the mouth does (frame numbers are the reference's, 30 fps) |
|---|---|
| rest | lips together, full, the lower a little fuller than the upper; a soft line, corners a touch down; about 1.25 nose widths wide (#2194) |
| M/B/P | the lips meet over their whole width and the mouth narrows about 15% and looks fuller (B, #2261); an M pressed harder goes thin and flat, less red showing (#1117). Held 3-5 frames. Never a gap at the corners |
| F/V | the upper teeth show as a row of six and the lower lip rises to rest on their edge, rolled in a little: no dark gap, no lower teeth (#2219-2221). Held 3-4 frames, then the jaw drops straight out of it |
| W, OO | the mouth narrows to 0.5-0.65 of its rest width, the lips thicken and push forward (in profile they stand out past the rest line by about a third of a lip, #1431), a small lens-shaped hole in the middle a third of that width (#2200, #2258, #892). It forms 2-3 frames before the sound and opens into the vowel from the middle |
| OH, AO | a tall oval, narrower than rest (0.8), the upper teeth's edge at the top and the lower teeth's tips at the bottom (#866) |
| AH, AA | the jaw drops most: the opening about 0.55 of its width tall, a rounded rectangle; the upper teeth's lower half under the top lip, the tongue salmon across the bottom, the lower teeth a row; the chin 10-12% of the face lower (#921, #465) |
| AE, EH | open about 0.35 of the width and at full rest width or a little wider; upper teeth edge, lower teeth tips, a dark inside (#2175, #2266) |
| AY | an oval 0.3 tall that closes toward the EE band (#2214 then #2218) |
| EE, IH, and N/T/S/Z holds | "the teeth band": the lips stretched to about 1.15, the upper teeth whole (eight of them), the lower lip's edge on their lower edge, a thin dark line or the lower teeth's tips under it; corners back and a touch up (#2170, #902, #776). This is also where the mouth waits between words inside a phrase |
| TH | open about 0.25; the tongue fills the lower half up to the upper teeth's edge (#2248) |
| L, D/T/N | the teeth band with the jaw a little lower; the tongue isn't shown separately |
| R | a loose rounding, about 0.8 wide, no seal |
| K/G | nothing of its own: the vowel's shape with the jaw half way up |
| smile-talk (Felix 13.7-15.7) | the corners stay up and out and the cheeks up through the whole phrase; the upper teeth band never leaves; vowels open under it by the lower lip and jaw alone (#423, #455, #465); a P still closes fully inside the smile (#446) |
| frown-talk (Felix 81.0, June 26) | the corners level or down, the mouth squarer, both rows of teeth in the wide ones (#2430); June's worried rest keeps the lips parted on the teeth through a 0.7 s pause (#780-796) |

And the motion:
- **Few, clear poses.** A phrase is three or four mouth poses with eases between, not a shape per letter. Stressed vowels
  get the big openings (#921 "stock", #865 "walked", #2175 "ten"); small words pass on the teeth band or a small oval.
- **Stress.** The widest opening of a phrase is 2-3 times its small ones, the same ratio ours has (2.0-2.3).
- **Blending.** A shape takes 2-3 frames to form and 2-4 to leave; a pucker starts inside the vowel before it. Nothing
  forms in one frame except a closure's last step.
- **Pauses.** Inside a line the mouth doesn't shut: it waits on the teeth band or just parted. At a line's end it eases
  shut over 6-10 frames.
- **The rest of the face.** The chin's outline drops with every open vowel; the cheeks rise and the lower lids with
  them on the smile-talk; the nostrils widen a little on the widest opens; the upper lip thins on EE and thickens on OO.
- **Teeth.** The upper teeth show in nearly every open frame; the lower only on the wide opens and the T/S hold.

Target crops (not committed: they are cut from the user's upload): `out/r3/lips/spec/ref-june-front.jpg` (16 shapes),
`out/r3/lips/spec/ref-felix-profile.jpg` (smile-talk, frown-talk, the profile's protrusion).

## 2. Ours against the voice, the current build (all 37 timing files, 1,126 s of lines)

`out/r3/lips/m/base` (lipsmetrics.sh at origin/anim-r3 e19c840e): the same as lips-r2 + anim-r2 left it.

| measure | value |
|---|---|
| envcorr (the mouth's opening against the clean voice's loudness), true placement | 0.517, the mouth 70 ms ahead |
| the voice speaking, the mouth shut | 7 spans, 1.63 s: all performed sighs, laughs and a yawn |
| the mouth open in silence | 1 span, 0.15 s ("centuries." 02 20.83) |
| closures never shut / shut one frame | 0 / 0 of 651 |
| vowels seen under 0.5 / 0.7 of what was asked | 7 / 77 of 3,618 |
| stressed against small words (played jaw) | 0.61 against 0.29-0.31 |
| the jaw's peak against the voice's | median +10 ms, 67% within a frame |
| one-frame changes over 0.3 | pucker 1,997, closure 1,669, funnel 1,318, jaw 1,253, F/V bite 972 (34,047 frames) |

**What is left, ranked** (film, time, word):
1. One-frame pops of the lips (0 to 1 in a frame): "people" 02 21.63, "everybody's." 18 35.77, "from" 01~why-quit 2.27,
   "the" 18 48.27, "game." 09 10.87 (closures); "Professional" 16~the-number 9.23, "2015," 02 18.47, "Give" 01 80.20,
   "of" 01 51.77, "words" 03~look-inside 8.33 (bites); "a" 09 1.93, "it" 15~the-cures 0.87 (puckers).
2. Open vowels seen under half: 11 11.49 (AW), "handful" 18 31.50, "everybody's." 18 35.85, "smarter" 08 24.16,
   "wanting?" 05 62.58, "everybody" 18 57.37.
3. Under 0.6: "some" 03 28.41, 16 4.57 (E>I), "wanted" 04~real-case 14.11, "disappointed." 19 14.62, "nobody's" 01
   47.29, "out" 05~retrain 1.69, 05 38.13, 16~the-number 7.19, "Don't." 16 29.78, "about" 06 34.99.
4. Reduced vowels nearly lost: "experiments" 09~speed-limits 12.63, 09~speed-limits 9.40, "thousand" 02 36.21, "me" 10
   23.82, "of" 14~warning 6.81, "invented" 02 2.30.
5. Small words under 0.12 of the jaw: "you" x5 (05 20.93), "do" x2 (02 10.26), "to" x2 (07 31.02).
6. The performed tags the mouth doesn't play: 01 5.58 and 6.33 (June), 01 81.49 (Felix's sigh), 05 63.35, 10 0.77
   (Okafor's yawn), 11 23.83, 15 4.37.
7. "centuries." 02 20.83 opens 0.15 s into the pause.

None of these is the gap the user sees. The gap is the shapes: on the toy head an open vowel is a dark slot, a pucker a
keyhole, the teeth a flat card. That waits for the new head; the timing under it measures at the studio numbers.

## 3. The mouth-shape set (the spec for r3-face)

Widths are against the rest mouth's; "open" is the opening's height against its own width. The channel column is what
lipsync.ts plays today (face-rig.ts `VISEME_CH`), so the sculpt only has to make each channel look like its row.

| shape | target (crop) | channels today | needs from the sculpt |
|---|---|---|---|
| rest | #2194: full lips together, soft line | none | the lip line soft, the lower lip fuller, no slot, no crease at the corners |
| M/B/P | #2261, #1117: sealed over the whole width, 0.85 wide, fuller; an M thinner | `mouthClose` 1, `lipPress` 0.6, `lipRollInU/D` 0.25 | `mouthClose` seals to the corners with the jaw at 0.06-0.35 under it; `lipPress` thins the red, doesn't cut a groove |
| F/V | #2219: six upper teeth on the lower lip, no gap | `lipTuckD` 1, `upperLipRaise` 0.6, `lipStretch` 0.2, jaw 0.06 | `lipTuckD` brings the lower lip's inner edge up to the upper teeth's edge and in under them; `upperLipRaise` 0.6 bares the teeth's lower two thirds |
| AH/AA | #921: open 0.55, width 0.85, teeth top, tongue bottom | `jawOpen` 0.85, `upperLipRaise` 0.3, `lowerLipDepress` 0.2 | the jaw's arc carries the chin's outline down and back; the lips keep their thickness; the corners round (a rounded rectangle, not a lens); upper teeth's lower half shows |
| AE/EH | #2175, #2266: open 0.35, width 1.0-1.05 | `jawOpen` 0.38, `lipStretch` 0.3, `upperLipRaise` 0.2, `lipCornerPull` 0.1 | as AH, wider; lower teeth tips at the bottom edge |
| EE/IH | #2170, #902: the teeth band, width 1.15, open 0.25 | `jawOpen` 0.2, `lipStretch` 0.45, `upperLipRaise` 0.22, `lipCornerPull` 0.15, `lowerLipDepress` 0.08 | `lipStretch` pulls the corners back along the teeth (not just sideways), thinning the upper lip; the upper teeth whole at jaw 0.2 |
| OH/AO | #866: tall oval, width 0.8 | `jawOpen` 0.4-0.75, `lipFunnel` 1 / 0.45, `lipPucker` 0.6 / 0.12 | `lipFunnel` brings the corners in and the lips forward, flared, the opening an oval |
| OO, W | #892, #2200, #2258: width 0.5-0.65, lips forward and thick, a small middle hole | `lipPucker` 1.05-1.15, `lipFunnel` 0.35-0.6, jaw 0.05 | `lipPucker` narrows to half and pushes forward a third of a lip (it must read in profile); the hole a soft lens in the middle, the sides sealed (`sealA/B/H`) |
| R | loose rounding, width 0.8 | `lipPucker` 0.55, `lipFunnel` 0.55, jaw 0.2 | half of OO, never sealed |
| L, T/D/N | the teeth band with the tongue tip behind the upper teeth | `tongueUp` 1, jaw 0.32 (the lips keep the vowel's) | the tongue tip rises behind the upper teeth, visible only as a soft shape under them |
| TH | #2248: open 0.25, the tongue to the upper teeth's edge | `tongueOut` 1, jaw 0.22, `upperLipRaise` 0.25 | the tongue's tip fills the lower half of the opening, flat and wide, not a point; it doesn't pass the lips |
| S/Z | #776: teeth together, both rows, lips parted a little square | jaw 0.05, `lipStretch` 0.25, `upperLipRaise` 0.18, `lowerLipDepress` 0.06 | at jaw 0.05 the teeth meet and show as a band |
| SH/CH | lips forward and flared, teeth near | `lipFunnel` 1, `lipPucker` 0.5, jaw 0.14, `upperLipRaise` 0.2 | as OH with the jaw nearly shut |
| K/G | the vowel's shape, the jaw half way | none of its own | none |
| UH (unstressed) | a small soft oval, 0.9 wide | `jawOpen` 0.26, `upperLipRaise` 0.1 | a small opening is an oval with the upper teeth's edge, not a slit |
| smile-talk | #423, #455, #465: the corners and cheeks held, the band of upper teeth, vowels under it | the viseme + `lipCornerPull` 0.4-1, `cheekRaise` (face.ts TALK_SMILE keeps 70% through a rounding) | `lipCornerPull` with `jawOpen`: the upper lip stays stretched on the teeth, the lower lip drops; the cheek's apple and the lower lid rise with the pull |
| frown-talk | #2430, #780: corners level or down, squarer, both rows on wide ones | the viseme + `lipCornerDepress`, `upperLipRaise` / `lowerLipDepress` (lipsync.ts SQUARE on angry stresses) | `lipCornerDepress` with `jawOpen` squares the opening instead of pinching it |

What the lip-sync will retune once the shapes are in (mine, face-rig.ts `VISEME_CH` values and lipsync.ts): each shape's
jaw and lip weights against these crops, the teeth showing (`upperLipRaise` on A, E, UH), the pucker's weights for the
new seal, `JAW_OF`, the pauses' wait on the teeth band (`PAUSE_OPEN.jaw`).

## Tools added this round

- `out/r3/lips/tools/track.py` (the reference's mouth boxes), `zoom.py` (the target crops), `grid.py` (a gridded frame to
  read positions): scratch, they only serve the reference study.
