# al-c (builder C) · No. 16 v2 + THE PEOPLE · working note

**Done**
- `heroes/al-people*.ts`: the sculpted cast.
  - The API is in the file header and in EDIT.md › C.
  - Commits: 9b0b95d (v0 API), 7fc8c296 (sculpts and cache), c67d9f01 (the iris inset), bad5c1eb → b9361f87 → 20274ae8 → latest (face passes, hats, materials).
  - `al-people-inset.ts`: QuartetInset (the quartet in an iris circle, for the v1 and v3 asides).
  - Baked mesh cache: `npx tsx tools/people/bake.ts` writes `public/.cache/al-people/<hash>/` (gitignored). Re-run after any sculpt edit (the hash changes by itself). Five parallel bakes take about 3 min.
- v2 (af5725c7, 6d72a8ee, a61976df, 03531b4c round 4): all ten shots keyed to words, in both aspects (9:16 plays the split as a cut on "for"). Round 4 (director's notes): ship detail, horizon glow, foreground boats, the lowering crane with sailors paying out, a dolly, an arc and rack, a held pass. qa-fit is clean in both aspects. copy.ts › V2; EDIT.md › C.
- v2 look-dev hooks: `--q "&alpeople=<role>[,variant]"` (add `&hero=1`, `&live=1`), `&alpeople=quartet`, `&alinset=1`, at any v2 time (≈72–86).

**Next (if resumed)**
1. Faces are still sculpted figures, not real faces. Possible next steps: an eyelid crease that reads from below; mouth A/O shapes; a subsurface-like wrap on the skin.
2. The director decides on the other builders' close-ups (al-b 46.6 is low, frontal and defocused; it flattens the face most).
3. v2 polish: the pass insert has no depth (a hand holding it, or the teak rail under it, would help); the descent is dim.

**Commands**
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video alarm-3d --at 71.4,72.4,73.4,74.4,75.6,76.8,77.8,79.2,80.4,81.4,82.9,84.0,85.0,86.2 --out <scratch>/v2 --sheet
npx tsx render/frames.ts --video alarm-3d --at 80.0,81.0 --q "&alpeople=crooner&hero=1" --out <scratch>/cr
npx tsx tools/people/bake.ts            # after editing a sculpt
```
