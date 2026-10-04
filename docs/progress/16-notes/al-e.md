# al-e (builder E): final + outro — working note

Resume: read this, my EDIT.md block (`## E · FINAL + OUTRO`), and `git log -- src/cinema/songs/alarm/sections/e-*.ts src/cinema/songs/alarm/sections/final.ts src/cinema/songs/alarm/sections/outro.ts`.

## Done
- v0 (31526c4): the whole final and outro, built on A's house, B's fire and gauges, C's crooner and quartet (all live mode). Files: `sections/final.ts`, `outro.ts`, `e-stage.ts` (the shared live world), `e-cam.ts` (one shot list for both), `e-time.ts`, `e-easel.ts`, `e-curtain.ts` + `e-curtain-art.ts` (the painted fire curtain), `e-bill.ts` (pasted bills: the notice, the snipe, the end card), `e-screen.ts` (the burned screen), `e-embers.ts`, `e-art.ts` (canvas toolkit). Copy block `E_FINAL`, `E_CURTAIN`, `E_END`.
- Rounds 1–5 (look-dev): camera keys stop by default (an auto tangent overshot the holds); haze per shot; exposure, bloom and halation down; the row is now five low gauges at the footlights plus his barometer on a tall stand at his left hand (the knob was out of reach); the burned screen's hole frames his head in F0; the end bill covers the notice.

## Next
- Round 6+: check F0's halo framing, the hole label, the end card; portrait (9:16) pass for every shot; qa-fit in both aspects; motion strips (the flips, the drop, the pastes, the glide); performance (≈1.8 s per frame on the busiest shots; budget 1.2 s).
- Integrate al-b's reworked sheet fire when it lands (my note: the tongues read as scattered candle flames).
- Optional: the quartet's lyric echo placement; the crooner's walk-off.

## How I render (stable snapshot, immune to other builders' half-saved files)
```bash
S=/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/c5056e79-2b39-4f91-9430-ef05daebb54a/scratchpad/al-e   # (this session's scratchpad)
$S/sync.sh main     # worktree $S/wt at main + my working files, vite build to $S/dist, preview on :5215
npx tsx render/frames.ts --video alarm-3d --base http://127.0.0.1:5215 --at 175.0,179.1 --out $S/rN --sheet
```
(sync.sh: `git -C $S/wt checkout -f --detach main`, copy `sections/e-*.ts final.ts outro.ts copy.ts`, `npx vite build --outDir $S/dist`, `npx vite preview --port 5215`.) A new session recreates it: `git worktree add --detach <scratch>/wt main && ln -s $PWD/node_modules <scratch>/wt/node_modules`.
