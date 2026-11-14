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

## lips2 (r3-lips2, 2026-11-14 05:48-06:40 UTC): the mouth stepped through frame by frame against the voice

### RESUME HERE (lips2)

**State (06:30 UTC, wrapped).** Branch `r3-lips2` (pushed; its worktree was removed and both dev servers stopped: make a
worktree as brief.md says, with a dev server and a frozen copy 100 ports up; the scratch tools take the tree's path and
the base URL, and clips.sh, qa.sh and pairs.sh name `out/wt-r3-lips2` and :5568 at their top). Scratch
`~/code/iabied-musical/out/r3/lips2/`. Landed on `anim-r3`: 796175872 (`chopen`, `diphjaw`, `ohglide`, the lab's `&set=`),
1b2a8adbd (the lab's sh/ch tile), 7569647eb (`lowteeth`), 8fd40db52 (`chopen` not under a bite). All four off
(`&toyoff=chopen,diphjaw,ohglide,lowteeth`, or `lipsr3`) is identical to before on every channel (lipstrace + lipsdiff,
45,907 frames). Re-checked on r3-face2's newest head (June's fuller lips, 7d3e5524b and after): the lab's 24 shapes
(`out/r3/lips2/lab/new-june/easy-3d_sheet.jpg`) and 01 at 40.23, 40.33, 41.07, 41.63 (`out/r3/lips2/st1.jpg`, off over on,
the mouth and the film's own framing). Frame cost: none added (no geometry, no shader change).

**Review clips with sound** (this pass's four switches off | on, the mouth enlarged, the wave and words under):
`out/r3/lips2/review/r3-lips2-all-book-01-39-43-land-pair.mp4`, `...-book-01-81-85-...`, `...-book-16-28-34-...`,
`...-book-19-50-57-...` (`bash out/r3/lips2/tools/pairs.sh` renders them again on the frozen server). Nobody has played
them by ear yet: the lead (below) is the thing to listen for.

**Scratch kept** (`out/r3/lips2/`, 31 MB + the pairs; it was 261 MB): `a/strip-*.jpg` (before) and `b/strip-*.jpg` (after), `cmp-fine.jpg`, `cmp-dont.jpg`,
`st1.jpg`, `st2.jpg`, `st2-june.jpg`, `st3-full.jpg`, `st4-19.jpg`, `lab/` (the sheets), `m/on` (the metrics), `qa/` (the
reports), `review/` (the pairs), `tools/` (clips.sh, trace.mts, voice.mts, strip.py, keys.mts, qa.sh, pairs.sh), the mouth
tracks. The clips, stills, traces and voice files they were made from were deleted (all regenerable).

**The exact next step**: "What is left, ranked (lips2)" at the end of this section, item 1 first.

**How the stepping was done** (repeat it after any change):
```bash
S=~/code/iabied-musical/out/r3/lips2
bash $S/tools/clips.sh <tag> http://127.0.0.1:5568        # the four spans at 1920x1080 30 fps with sound + mouth tracks
npx tsx $S/tools/trace.mts $PWD book-01 JUNE 39.6 42.4 $S/<tag>/tr-01a.json   # the played channels and the lip keys
npx tsx $S/tools/voice.mts $PWD book-01 39.6 42.4 $S/a/voice-01a.raw           # the CLEAN voice in scene time (the film's mix has a bed 5 dB under the voice: useless as a wave)
~/.venvs/iabied-align/bin/python -I $S/tools/strip.py <clip.mp4> $S/track-<film>-<t0>-<t1>.json <trace.json> <t0> <ACTOR> <out.jpg> 12 160 0.5 <voice.raw>
```
A strip is every frame's mouth enlarged; under each the time, the word, the played channels (J jaw, C closure, F bite,
P pucker, N funnel, U top lip, T tongue); under each row the clean voice's wave (one tile = one frame), the words' starts
(blue) and the lip keys at their sounds' times. Before: `out/r3/lips2/a/strip-*.jpg` (all four spans); after:
`out/r3/lips2/b/strip-01a.jpg`, `strip-01b.jpg`, `strip-16F.jpg` (19's after is in its pair clip); before over after:
`out/r3/lips2/cmp-fine.jpg`, `cmp-dont.jpg`.

### Sync: the mouth is 2 to 3 frames AHEAD of the voice, by design; nothing is late

Read off the clean voice's wave, every event in the four clips lands before its sound, none after:

| event | the mouth | the voice | ahead |
|---|---|---|---|
| the b of "job" (01) | shut 40.43-40.53 | closure 40.52-40.58, burst 40.58 | 2.7 frames; lets go a frame before the burst |
| the "o" of "job" | open 40.30-40.40 | 40.33-40.51 | 1 frame at its start, 3 at its end (the closure eats it) |
| the m of "My" (01) | shut 39.90-40.00, open 40.03 | murmur from 39.98, vowel 40.04 | on the frame |
| the m of "making" | shut 40.67-40.73 | the z of "was" 40.68-40.73, the m about 40.74-40.77 | 2 frames |
| "Fine." opens (01) | 82.33-82.37 | 82.38 | 1 frame |
| the b of "table" (19) | shut 55.97-56.07 | closure 56.03-56.10 | 2 frames; the release on the frame |
| "Ada" opens (16) | 0.76 from 31.30 | vowel from 31.38 | 2.4 frames |
| the s of "use" (16) | teeth 31.10-31.23 | hiss 31.18-31.35 | 2.5 frames |
| the z of "years" (19) | 51.50-51.63 | 51.60-51.72 | 3 frames |
| the s of "inside" (19) | 52.83-53.00 | 52.93-53.07 | 3 frames |
| the f of "from" (19) | bite 52.40-52.50 | 52.55-52.60 | 4 frames: the bite plays over the voice's "it" |

This is lipsync.ts's leads as earlier rounds set them from studio films (LEAD.jaw 0.04, .lips 0.05, .close 0.045, .fv 0.065
plus STUDIO.lead 0.033: 73 to 98 ms). **It is the one decision left for the director or the user**: `&toystudiolead=0`
(node: `TOY_STUDIOLEAD=0`) plays everything 33 ms later, about one frame ahead instead of two; it was not changed here
because it moves every line of 36 films and can only be judged by ear. If it is cut, LEAD.fv 0.065 is the first to follow
(the bite is over before its sound).

### The misses, film and time (what was fixed is marked)

**01 39.6-42.4, June, "My job was making sure the AI we're building".**
- 40.17-40.27 "job" and 40.97-41.17 "sure": the j / sh was the mouth drawn in to half its width round both rows of teeth
  with no dark between, a small white block for 4 and 7 frames. **Fixed (`chopen`).**
- 40.00 to 40.03 "My": from sealed to 0.63 open in one frame (the jaw was 0.33 under the shut lips). Left: a real M lets go
  in about a frame; it reads as a pop only in the enlarged crop.
- 40.43-40.53 the b of "job" shuts while the voice's "o" is at its loudest (40.47-40.51): the lead, above.
- 41.60-41.83 "AI": one opening 0.55 to 0.70 and out. Right.

**01 81.2-84.4, Felix, "Fine. Till nine."**
- 82.40-82.67 "Fine.": the jaw held 0.79-0.73 for nine frames, then 0.61 to 0.25 in one (82.67 to 82.70). **Fixed
  (`diphjaw`)**: 0.75, 0.70, 0.63, 0.56, 0.43, 0.20 from 82.53.
- 83.50 to 83.53 "nine": the jaw 0.37 to 0.77 in one frame and wide through the "ll" of "Till" and the n of "nine"; the
  voice's n is 83.60-83.69 and its vowel starts 83.69. Four frames early. **Not fixed**: the generator's fit
  (speech-align.ts, word 11 of `0ff52f9e4d2db5d8@82.360`) has the vowel at 83.615, the n's murmur being as loud as the
  vowel. The fix is in tools/toyface/speechalign.mts: a nasal or an l before a vowel is told from it by its spectrum
  (little above 1 kHz), not by loudness.
- 81.50-81.75 the sigh: the mouth stays shut (r3-lips' item 6, the performed tags).

**16 28-34, Felix, "Don't. Don't use Ada."**
- 30.47-31.07 "Don't use": a pucker of 0.82-0.95 for 18 frames from the first frame of the word, an "oo" where the voice
  says "oh". **Partly fixed (`ohglide`)**: 30.47-30.57 is now the "oh" (pucker 0.59, the funnel whole), the "oo" from 30.60.
  Left: 30.70-31.07 is still one small hole through the "n't" and the y of "use" (TONGUE_LIPS runs a vowel's lips through
  the tongue's consonants; a rounded one could ease to half through them).
- 29.57-29.80 the first "Don't.": the jaw peaks at 0.33 for two frames under a pucker of 0.72: a stressed word as a small
  round mouth (r3-lips' "under 0.6" list). Left: its vowel is keyed AW then U and squeezed between the d's clamp and the
  glide; the voice's "oh" runs 29.60-29.80, the fit's vowel only 29.617-29.742.

**19 50-57, June, "Three years trying to fix it from the inside. Turns out I needed one kitchen table."**
- 55.57-55.67 "kitchen": the ch a white block. **Fixed (`chopen`).**
- 52.40-52.50 the f of "from" bites over the voice's "it" (the table above); "it" gets no opening of its own.
- 54.00-54.23 "Turns": the rounding of "ur" plays 54.00-54.23 and the mouth is at the teeth band through the voice's "ur"
  (54.22-54.43): six frames early. **Not fixed**: the timing has the word at 54.30-54.45, the voice says it 54.12-54.47
  (the first word after a pause inside a line; the generator's word span).
- The smile-talk holds, the laugh at 50.33-50.67 is the acting's and reads.

### Landed (lips2)

| change | switch | where | numbers |
|---|---|---|---|
| a sh / ch / j is a soft flared mouth with the teeth apart: funnel 1 to 0.85, pucker 0.5 to 0.32, the top lip's raise 0.2 to 0.1, and the jaw under it at least 0.2 (it fell to 0.05-0.16) | `chopen` | lipsync.ts CH_OPEN (over VISEME_CH in SHAPE_CH; a floor on the played jaw in lipsyncAt, not under an F/V's bite: 12 frames, "future" 01 91.67) | lab `out/r3/lips2/lab/ch1/sheet.jpg` (the variants tried: "b" is it), `lab/lld.jpg` (June and Felix, last tile); film 01 40.23, 41.07 `out/r3/lips2/st1.jpg` |
| a long "eye" or "ay" closes through its glide: from the glide's start less 0.03 s to the vowel's end the jaw eases down by 0.35, where the hold is 0.12 s or longer | `diphjaw` | lipsync.ts DIPH_JAW, JawKey.gl | `out/r3/lips2/cmp-fine.jpg` (before over after). One-frame jaw changes over 0.3: 1,153 to 1,081 |
| the "oo" a long "oh" glides into keeps room for the "oh" (half its span, as an open first half already did) | `ohglide` | lipsync.ts OH_GLIDE, the rounding pass in buildTrack | `out/r3/lips2/cmp-dont.jpg`. One-frame pucker changes over 0.3: 1,378 to 1,304, funnel 1,279 to 1,203 |
| the lower teeth show as a row of tips on the widest open vowels: while an "ah", "eh" or "aw" plays, the lower lip's pull-down rises to 0.55 as the played jaw opens from 0.42 to 0.66 (not under a bite or a closure) | `lowteeth` | lipsync.ts LOW_TEETH (in lipsyncAt, after the jaw's clamps) | 3,885 of 45,907 frames, only lowerLipDepress. Lab `out/r3/lips2/lab/lld.jpg` (0.2 now, 0.4, 0.6 on June and Felix); film 01 41.70 (June's "AI"), 82.47 and 83.67 (Felix's "Fine", "nine") `out/r3/lips2/st2.jpg`, `st2-june.jpg` (off over on): a row of lower teeth along the bottom of the wide opens, as the reference's "back" and "stock"; a mid vowel keeps the lip over them. The face QA on 01 36-48 and 81-88, 16 22-34, 19 50-57 with everything on: 0 issues |
| the lips lab plays a list of variants in one page load: `&set=[["name",{channels}],...]` | none (a lab) | src/cinema/labs/look-toy-lips.ts | 12 variants in 20 s |

The offline measures (`out/r3/lips2/m/on` against r3-lips' `out/r3/lips/m/final`, tools/toyface/lipscmp.py): closures
never or one frame 0 / 0, vowels seen under 0.5 / 0.7 7 / 77, the stressed against the small words 0.60 / 0.29, the mouth
against the voice 0.518 to 0.521; one-frame changes over 0.3: the top lip 853 to 742 as well. The tongue's visible flicks
471 to 507 (the jaw lower through a glide lets an n's tongue tip rise sooner: "Fine." 01 82.87).

Okafor on his old head with everything on (10 at 4.10 and 21.97, `out/r3/lips2/st3-full.jpg`, off | on): the lower teeth
show in his widest vowels too, nothing broken. Ada has no spoken line in these films.

### The face QA on films r3-lips did not cover

`render/toy-qa.ts --kinds teeth-through,lip-cross,lid-through --skin land --jump 0`, the whole film each, at 6add2887c:
book-02, 05, 06, 12, 14: **0 issues in each** (`out/r3/lips2/qa/<film>/<film>-qa.md`). Run again with
`bash out/r3/lips2/tools/qa.sh http://127.0.0.1:5568 book-02 ...`.

### Against the reference's talking mouths (ref crops: `out/r3/lips/spec/ref-june-front.jpg`)

- The reference's open vowels (EH "ten", AE "back", AH "stock", AO "walked") show the LOWER teeth as a row of tips along the
  bottom; ours showed none. In the lab (`out/r3/lips2/lab/lld.jpg`) `lowerLipDepress` 0.6 on an A or E at a jaw of 0.5-0.8
  brings them in as a thin line, 0.4 does not. **Landed as `lowteeth`** (the table above). Both rows are still smooth
  bars, not separate teeth (the sculpt's TEETH: a row of tips would want the gaps between them drawn).
- Its lips are a clear coral against the skin; ours are nearly the skin's colour, so the mouth's shape reads only by its
  dark and its teeth (r3-skin's or r3-face2's, not the lip-sync's).
- Its T/S hold shows both rows of teeth inside full lips; ours is the upper row resting on the lower lip. **Tried, not
  taken** (`out/r3/lips2/lab/s.jpg`, June over Felix): `lowerLipDepress` 0.6 on the S brings the lower row in, but the
  corners square off into clenched teeth, on Felix most; on every s, t, d and n of a line that is the grimace the user
  called scary. At 0.4 nothing shows. It wants the S's corners kept soft in the sculpt first.

### What is left, ranked (lips2)

1. **The lead** (the table above): decide by ear between `&toystudiolead=0` and as it is.
2. **The generator's word and vowel spans** where a nasal or an l runs into a vowel ("Till nine" 01 83.5) and at the first
   word after a pause inside a line ("Turns" 19 54.0): tools/toyface/speechalign.mts, then regenerate speech-align.ts.
3. **A rounded vowel's lips through the tongue's consonants** ("Don't use" 16 30.70-31.07): ease to half.
4. **F/V's lead** (LEAD.fv 0.065): "from" 19 52.40-52.50 bites four frames before its sound.
5. r3-lips' own list above (the performed tags, Ada and Okafor).

## lips3 (r3-lips3, 2026-11-14 06:33-07:20 UTC): the lead measured against the studios, every word's lead listed, the pucker's hole

### RESUME HERE (lips3)

**State (wrapped).** Branch `r3-lips3` (pushed; its worktree was removed and both dev servers, :5484 and :5584,
stopped: make a worktree as brief.md says). Scratch `~/code/iabied-musical/out/r3/lips3/`: `wl-all-base.txt` (every word's lead, all 37 films, the
outliers listed), `pucker-cmp.jpg` and `pk4/row.jpg` (the pucker before and after), `chk/chk.jpg`, `chk0/felix-cmp.jpg`
(the checks after landing); the stills and traces they were made from were deleted. Landed (dd5d8f86c): `tools/toyface/wordlead.mts` (the measure), `puckerbare` (face-rig.ts), `puckerhole`
(face.ts). **lipsync.ts and speech-align.ts were not changed**: the lips trace is identical to before (lipstrace +
lipsdiff, 45,907 frames), tsc clean, and `npx tsx tools/toyface/speechalign.mts` writes speech-align.ts byte for byte as
committed (so a generator change shows as exactly the words it moves). Frame cost: none.

**For the user's ear**: `~/code/iabied-musical/out/review/anim-r3/lips-lead/book-01-39.6-42.4-lead-pair.mp4` (with
sound; left as it is, right `&toystudiolead=0`, the mouth enlarged, the wave and the words under), and each side alone
beside it (`...-lead-as-it-is.mp4`, `...-lead-0.mp4`).

### 2. The lead: measured, and left as it is

`npx tsx tools/toyface/wordlead.mts <tree>` measures ours the way `tools/toyface/refmouth.py stats` measures the labelled
studio shots (`tools/toyface/refmouth-labels`, 11 animated): on the films' 30 fps frame grid, a frame's time its first
instant, against each line's clean voice at its true placement; a lead is sound time less picture time.

| event | the studios (animated, median, quartiles) | ours, all 37 films | ours less theirs |
|---|---|---|---|
| a B/P: the first shut frame before the closure's sound | n 4: +94 ms (78..99) | n 369: **+56 ms** (18..81) | -38 ms, 1.1 frames under |
| a B/P: the first open frame against the burst (+ = after it) | n 5: -57 ms (-69..-49) | n 369: -6 ms (-31..22) | ours lets go 1.5 frames later |
| an M: the first shut frame before the murmur | none timed | n 197: +53 ms | |
| a stressed vowel: the opening's plateau middle before the voice's loudest moment | n 22: +77 ms (61..138) | n 686: **+68 ms** (31..100) | -9 ms, 0.3 frame under |
| the closure's hold / the plateau | 3 frames / 3 frames (24 fps) | 3 / 3 (30 fps) | |

The studios' numbers are `refmouth.py stats` run again on the committed labels (they match lipsync-pro.md's table).
**Ours does not exceed the studio median on any event: it is 0.3 to 1.1 frames under it.** By the rule set for this
pass (bring ours down only if it is more than half a frame over), `STUDIO.lead` stays 0.033. r3-lips2's "2 to 3 frames
ahead" read by eye on four clips is the same thing: +56 to +68 ms is 1.7 to 2.0 frames at 30 fps, and the studios'
+77 to +94 ms is 2.3 to 2.8. `&toystudiolead=0` would put ours 1.3 to 2.1 frames under the studios (closures +23 ms).

### 1. Every word's lead (the mouth's vowel onset against the voice's), and what was not fixed

The same tool, per word: the played jaw's half-way rise into the word's first vowel against the voice's vowel onset (the
steep rise of the voice's 0.75-3 kHz band nearest the vowel: a nasal's or an l's murmur stays under it). All 37 films,
2,097 words with a clear onset: **median +65 ms (1.9 frames), quartiles 24..106 ms**; after a pause of 0.15 s or more
+83 ms (n 816, ANTICIPATE's longer rise), inside a phrase +56 ms (n 1,281). **More than 2 frames from the median: 607
(early 257, late 350); more than 3: 385.** The list, worst first: `out/r3/lips3/wl-all-base.txt` (`V=1`, `WORDS=a,b`
prints named words). The two words r3-lips2 named: "nine." 01 83.69 is 1.6 frames early of the median, "Turns" 19 54.22
2.8 frames early.

**Not fixed, and why.** Neither is the generator's span. "nine": the fit has the vowel from 83.615 and the letters warp
it to about 83.66; the voice starts it at 83.69: under a frame. The other three frames are the lead by design: the jaw
is whole LEAD.jaw + STUDIO.lead (73 ms) before the vowel, which is longer than the n before it (60-90 ms), so the mouth
is wide through the n. "Turns": the rounding of "ur" forms ROUND's 80 ms + LEAD.lips + STUDIO.lead (163 ms, 4.9 frames)
before its vowel, over the t. So before and after are the same: 607 / 607. The measure itself is still loose (a
function word between two vowels takes its neighbour's rise; "one", "AI", "you" top the list for that reason): look at
the top 30 on strips (r3-lips2's `strip.py`) before fitting any rule to it.

**The exact next step**, if the timing is taken further: a vowel's jaw should not be whole before the consonant in
front of it has sounded, where that consonant is a nasal, an l or an aspirated stop (lipsync.ts, the jaw key's `tn`:
hold it to the consonant's `snd` + about 0.02); then run wordlead.mts again and the list's early side should fall.

### The second checker's two findings (the director, 06:41 UTC)

**June's "oo" a black hole** (03 at 22, 07 at 26, 16 at 26): two causes, both fixed behind switches.

| change | switch | where | what it does |
|---|---|---|---|
| lips drawn in to a pucker don't bare the teeth as well: from a pucker of 0.45 to 0.8 the top lip's raise, the lower lip's pull-down and the stretch ease out by 0.8, whichever layer asked (the speech's "ee" beside a W, or an intense attitude's raised lip from the acting) | `puckerbare` | face-rig.ts PUCKER_BARE, in morphWeights (`// r3:lips3`) | "everyone" 16 26.13: the pucker 1.0 sat under a raise of 0.46 that held its sides apart: a black wedge a third of the mouth wide. Now a small opening with the teeth's edge in it |
| the mouth's shade takes the pucker's seal as the lips' morphs do (it gives way as the jaw opens from 0.12 to 0.35), and through a sealed pout's hole the teeth take 0.75 of the seal's shade | `puckerhole` | face.ts PUCKER_HOLE (`// r3:lips3`, the hook where the mouth's shade is set) | an open "oo" (pucker over 0.8 on a jaw of 0.2-0.4) was shaded as a sealed pout: the inside near black, the teeth brown. A sealed pout's hole now shows the teeth's edge softly in a warm dark (07 25.83, 26.47) |

Stills, before over after, enlarged: `out/r3/lips3/pucker-cmp.jpg` (16 26.13, 07 25.83, 07 26.47; this one at `lit` 0.5),
`out/r3/lips3/pk4/row.jpg` (07, before | after at the landed 0.75). Both switches are sculpt switches (`lipsr3` turns
them off too). Checked after landing (dd5d8f86c): 01 at 16.87, 41.07, 82.47, 19 at 52.6 and 54.1, 16 at 30.6 at the films' own
framing (`out/r3/lips3/chk/chk.jpg`): nothing broken; Felix's "Don't use" 16 30.6 and 31.0 off over on
(`out/r3/lips3/chk0/felix-cmp.jpg`): his sealed pout's hole a little lighter with the teeth's edge in it, the open "oh"
the same. Not re-checked: the lab's OO / W tiles on Ada and Okafor; the face QA.

**Her mouth pulling to one side** at 03 22, 07 26, 08 34, 13 30, 15 38, 17 18 and 22, 16 26 and 42: **not the speech's.**
At all nine the lip-sync's own left and right differ by 0.04-0.07 on any channel and its `mouthSide` is 0.01-0.02
(`evenmouth`). What is left is the expression's (EXPRESS or the affects: `mouthSide`, a one-sided corner), r3-acting3's;
and in a three-quarter view the pucker's hole sat off to one side (fixed above).

### What is left, ranked (lips3)

1. The by-design early jaw through a nasal, an l or an aspirated stop (above: "nine", "Turns").
2. "Don't use" 16 30.70-31.07 holds one pucker (r3-lips2's item 3) and F/V's lead (LEAD.fv 0.065; "from" 19 52.40):
   not touched this pass.
3. **Felix's open "oh" shows a bright red tongue under a white bar of lower teeth** ("Don't" 16 30.6, funnel 1.0 on a jaw
   of 0.4, seen from above; it was so before this pass, `out/r3/lips3/chk0/felix-cmp.jpg`): `teethlit` lights the whole
   inside of an open rounding. Shade the tongue and the lower row there (face.ts: TONGUE_DIM.k lower under a funnel, or
   TEETH_LIT.round nearer 0.85 for the lower set alone).
4. The pucker in the lips lab on Ada and Okafor with `puckerbare` and `puckerhole`; the face QA on 03, 07, 16.

**Asks.** r3-acting3: the nine frames above are the expression's side pull (the speech's is even).
