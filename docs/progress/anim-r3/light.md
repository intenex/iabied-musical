# r3-light: the light and the lens (anim-r3)

## RESUME HERE

Owner of `src/cinema/look/toy/look.ts`, `look-approved.ts`, the light levels in `set.ts` / `set-night.ts` /
`set-moonbeam.ts`, `tools/toycam/`, `tools/toyqa/skinpar*`. Worktree `out/wt-r3-light` (branch `r3-light`), dev server
:5458 (PID in `.vite.pid`), scratch `~/code/iabied-musical/out/r3/light/`.

**State.** Steps 1 (the light and the grade), 2 (the re-frame for the smaller heads, a general rule: no pin was
touched) and 3a (a wider aperture on faces) are landed. In flight: 3b, a per-shot pull-back onto a longer lens for the
few wide-angle closes and singles (see "Next"). The pass over every film's lighting states is dropped (the director,
2026-11-13: the round wraps at about 06:00 UTC).

### Landed

1. **The R3 light, step 1** (look.ts; `&toyr3=0` plays the look as before the round, the before of any pair):
   - `R3_CLOSE` (feeds `CLOSE_LIGHT`): the subject of a close, single or OTS takes less of the room's flat direct light
     (`direct` 0.5 -> 0.3), the made-up key comes from further round to the lamp's side and higher (`lead` 0.5 -> 0.9,
     `min` 0.6 -> 0.7, `pitch` 0.35 -> 0.45) at `k` 0.45 -> 0.8: the cheek toward the lens falls into a soft shade (short
     lighting, as ref_030 and ref_017). The rim panel behind the head is the night's cool blue (`rimCol` 0xb0c4ff, `rim`
     35 -> 48) and goes back to the old warm one (`R3_RIM_DAY`) with the grey hour, the dawn and the day (a blue rim under
     the dawn's sun read as blue hair: 19 at 54). Old overrides still work: `&toyclose=direct,k,rim`,
     `&toyclosedir=lead,pitch`.
   - `R3_GRADE`: the film tone curve (`film` 0.6, `contrast` 1.35, `toe` 0.6: deeper darks that keep their colour, a real
     shoulder on foreheads and the cardigan), saturation x `sat` 0.92 (the curve enriches the skin's orange), and only
     lamps and glints bloom (`bloomAt` 1.2: at the engine's 0.8 every lit face wore an orange haze against the dark
     walls). `&toyr3grade=film,contrast,toe,sat,bloomAt`.
   - `R3_LENS.fill` 1.2 (cinema.ts `dofFill`): the lens's four views melt into one soft disc instead of four sharp copies
     of the kitchen and the city lights. `&toyr3lens=fill`.
   - Checked before/after (`&toyr3=0` against the default) on 01 (2, 30, 41, 46, 53, 84), 12 (10, 30), 16 (10, 33),
     19 (20, 54), 10 (11, 26, 50): sheets in `out/r3/light/cmp/` (`s1_*.jpg` ours before | after over the reference,
     `regA.jpg`, `regB.jpg` before | after). The dark kitchen (12, 10 at 50) reads the same, a little deeper.

2. **R3_FRAME, the shots on a face re-framed for the round's proportions** (look.ts `r3Frame`, called at the end of
   `shotCam`; `&toyr3frame=0` off, `&toyr3frame=zoomClose,zoomSingle,zoomOts,eyes,head` to try in 16:9). Every plan, pin
   and search still frames the head it knew; the played camera then:
   - takes a longer lens: tan(half-angle) / `zoom` (close 1.12, single 1.12, OTS 1.1; 9:16 OTS `otsPort` 1.04), by the
     share the subject's head is smaller than the toy's (`DIMS.headScale`: June and Felix whole, Okafor and Ada none). The
     camera stays where it was, so eye-lines, cheats, sides and clearances are untouched and nothing bulges;
   - tilts down until the subject's calm eyes (CALM's rest: what the camera itself follows) sit `eyes` of the frame's
     height from the top (16:9 0.36, 9:16 0.34): the reference's upper third. It only raises the picture, at most `max`
     0.13 of the frame, and stops where the calm crown would come within `head` (0.035 / 0.04) of the top;
   - 9:16 closes and singles are sized by height in `portraitSingle`: the frame now ends `below` 0.55 m (close) and
     0.86 m (single) under the eyes (0.62 and 0.95 before; tighter cut the hands of a gesture, 01 at 84).
   - Checked: 01 at 7, 15, 38, 41, 53, 84 in 16:9 (`cmp/f1.jpg`) and 15, 41, 53, 84 in 9:16 (`cmp/p1.jpg`, before over
     after at the first try's tighter `below`), 16 at 8 and 33, 19 at 20 and 54, 10 at 11 and 26, 12 at 30 and 40
     (`cmp/f2.jpg`), and a clip of 01 39.8-42.1 (`clip-f2-41.mp4`): a background patch moves by the grain alone.
   - Not done: two-shots and wides keep their lenses (the heads are smaller in them; the reference's two-shots are
     tighter); the released pins' `adj` values were not re-searched for the new proportions.

3. **R3_LENS apertures** (look.ts, where `cin.shot` is called; `&toyr3lens=fill,close,single,ots,two`): the lens's
   radius on a face, by the shot as it plays: close 0.012 m (0.0042 before), single 0.009 and OTS 0.008 (0.0036), two-shot
   0.004 (0.0024). With `fill` the kitchen and the city behind a close melt into soft discs; the face stays sharp from the
   nose to the ear (`cmp/d1.jpg`, `cmp/d1_41crop.jpg` at full size). Wides, establishing shots and inserts are unchanged.
   Also in this commit: June's top-knot may leave the frame (`R3_FRAME.knot`: hair more than `min` 0.075 m over the
   cranium counts only `keep` 0.03 for the headroom), as in ref_030; with the knot counted her eyes stayed at 44%.

### Next (ranked)

1. **Longer lenses where the pin is wide** (3b). 01's lenses as pinned (`tools`: `&toycamdebug` prints `[toy-final]`):
   most closes are 45 mm-equivalent at 1.25 m and singles 42 mm at 1.95 m (now 50 and 47 mm with R3_FRAME's zoom); the
   wide ones are the close of Felix at 9.23 (31 mm at 0.90 m), the OTS at 24.27 (29 mm at 1.50 m), the singles at 81.64
   (34 mm) and 92.39 (38 mm). The fix is a pull-back along the lens axis with the lens narrowed to keep the subject's
   size, chosen once per shot from poses sampled across it (the plan's way: the same for every render worker), clear of
   the room, the furniture and the other's body and not bringing them into the frame.
2. Two-shots and wides: the heads are smaller in them; the reference's two-shots (ref_045, ref_049) are tighter.
3. Contact shadows and occlusion: `&lookdev=ao:0.7,contact:0.6` works today (cinema.ts grounding); needs a cost
   measure and a look at closes (chin, hands on the table) before it goes into `R3_GRADE`.
4. The room's low key: the reference's walls are darker round the lamp's pool (set.ts `LIGHT.fill` 4.5 and the
   hemisphere's lamp share); try 3.0 with the skin's exposure re-checked by `tools/toyqa/skinpar.mts`.
5. Skin parity after R3_CLOSE: run `skinpar.mts` on 01, 14, 16, 19 closes; step 1 was judged by eye.

### How to verify

```bash
B=http://127.0.0.1:5458
npx tsx render/frames.ts --video book-01 --at 2,30,41,46,53,84 --out <dir> --base $B --q '&toysamples=4'          # after
npx tsx render/frames.ts --video book-01 --at 2,30,41,46,53,84 --out <dir0> --base $B --q '&toysamples=4&toyr3=0'  # before
```

Engine look-dev that needs no code: `&lookdev=ao:0.7,contact:0.6,film:1,dofFill:1.2,bloomThreshold:1.2` (cinema.ts lays
these grade fields over every frame).

### Cost

A 1080p frame at `&toysamples=4`: the film curve and the bloom threshold are free; `dofFill` adds one full-screen blur
pass per sub-frame (to be measured on a quiet machine: under the round's load, 300-400, timings swing 3x between runs).

### Asks

None yet.
