# r3-light: the light and the lens (anim-r3)

## RESUME HERE

Owner of `src/cinema/look/toy/look.ts`, `look-approved.ts`, the light levels in `set.ts` / `set-night.ts` /
`set-moonbeam.ts`, `tools/toycam/`, `tools/toyqa/skinpar*`. Worktree `out/wt-r3-light` (branch `r3-light`), dev server
:5458 (PID in `.vite.pid`), scratch `~/code/iabied-musical/out/r3/light/`.

**State.** Step 1 (the light and the grade on the old cast) is landed. Next, in the director's order (2026-11-13, the
round wraps at about 06:00 UTC): (2) re-frame closes and singles for the smaller heads with a general rule in the framing
code, book-01 first, both aspects; (3) depth of field with bokeh in closes and longer lenses. The pass over every film's
lighting states is dropped.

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
