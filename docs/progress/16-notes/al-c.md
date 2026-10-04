# al-c (builder C) · No. 16 v2 + THE PEOPLE · working note

**Done**
- `heroes/al-people*.ts` sculpted cast (API in the header and in EDIT.md › C). Commits 9b0b95d (v0 API), 7fc8c296 (sculpts, cache).
- Baked mesh cache: `npx tsx tools/people/bake.ts` → `public/.cache/al-people/<hash>/` (gitignored). Re-run after any sculpt edit (the hash changes by itself).
- v2 v0 (af5725c7): all ten shots in place, keyed to words; copy.ts › V2; EDIT.md › C.

**Next**
1. v2 review rounds in both aspects (9:16 not yet checked): ship framing (the list's direction), the lowering shot, the boarding shot (the lady's step reads), the descent, the sank card; qa-fit.
2. People: crowd faces (eyes, brows) look like mannequins at medium shots; the slick hair's hairline; hands at rest; re-bake after.
3. The quartet's iris-inset helper (for v1/v3 asides): not built yet.

**Commands**
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video alarm-3d --at 71.5,72.8,74.4,76.5,78.5,79.3,80.4,81.6,83.4,84.6,85.4,86.4 --out <scratch>/v2 --sheet
npx tsx tools/people/bake.ts            # after editing a sculpt
```
