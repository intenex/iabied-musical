# mn-d (builder D) · No. 11 br · resume note

Written at WRAP UP on 2026-10-03 (morning). Brief: `docs/progress/11-sable-mini-briefs.md`, sections **Every builder** and **mn-d**.

## Done (committed and pushed), as of the resumed session (2026-10-03, after 08:20)

- All 11 shots built: LABS, CHAIN, ALERT, ROUTES (`br-route.ts`), REPORT, HEALTH, SCAN, EARTH (`br-earth.ts`, the planet's city lights patched to GPU blue + hoarded sites), CURE (`br-label.ts`, thermal labels + A's 3D orb), CONTACTS, JOBS. No placeholders or debug labels left.
- On A's real phone/hand/UI kit/orb; thumb rests off the content (`THUMB_REST`, A's `rest`), the camera rolls out most of the phone's lean (`LEVEL`), macro pushes stop down with a short shutter.
- Director notes from round 1 addressed: the Earth is the widest image; the scan's "12" is 12 when it lands on "twelve" (`BR_SCAN.count`); debug labels removed. (The thumb glow is A's; not worked around.)
- EDIT.md D block written (shot table, cameras, recipes, re-render and QA commands).
- qa-fit clean in both aspects (127.2–166.3). qa-contact: A's hand doesn't log contactCheck; the two taps checked visually at 12 fps (Mild lands cleanly; the alibi chip tap lands, the thumb covers the chip at the tap as expected).

## State after three review rounds (both aspects) — ready for director review

Rounds: R1 (framing, roll, pushes, jobs order), R2 (portrait band for the read-along, hard flicker, Barely push), R3 (after A's hand/orb fixes c02f890: thumb rest low on the border). Final frames: scratchpad `mn-d/F` (16:9) and `mn-d/Fp` (9:16), 28 review times each. Render ≤ 0.4 s/frame.

Rubric (self-scored, whole bridge; 16:9 / 9:16): Form 4/4 · Light & material 4/4 · Depth & optics 4/4 (phone shots have black backgrounds: the camera looks down onto the dark sheets) · Camera 4/4 · Type 4/4 · Sync 5/5 · Idea 4/4 · Lyrics 4/4 · Clarity 4/4 · Style 4/4 (ROUTES and CURE read as real print; the phone UI as the base medium).

Could still improve: a little room depth behind the phone shots (sheet light, window bokeh: A's room); the LABS globe could get a subtle pixel-grid macro at the start; the cure's labels could get a printer-head sound-sync shimmer.

## Resume commands

```bash
cd /Users/intenex/Dropbox/code/iabied-musical
git log --oneline -- src/cinema/songs/mini/sections/br*.ts
npx tsc --noEmit -p . 2>&1 | grep mini/sections/br
D=<scratchpad>/mn-d
npx tsx render/frames.ts --video mini-3d --at 128.2,129.5,131.0,132.1,133.4,134.1,135.0,136.4,138.1,139.8,140.8,142.1,143.5,144.5,145.9,147.3,149.1,150.9,152.0,153.9,155.0,156.6,158.5,160.5,161.9,163.5,165.0,165.7 --out $D/r3 --sheet
npx tsx render/frames.ts --video mini-3d --at 128.2,133.4,136.4,140.8,143.5,147.3,149.1,158.5,163.5 --w 1080 --h 1920 --out $D/r3p --sheet
npx tsx render/qa-fit.ts --video mini-3d --from 127.2 --to 166.3
npx tsx render/qa-fit.ts --video mini-3d --from 127.2 --to 166.3 --w 1080 --h 1920
```

To commit copy.ts, use the D block only:

```bash
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/mini/copy.ts "// ============================================================== D · BR (builder D)" "\n// =+ E · " <other br files>
```

Other new files: run `git add <file>` first, then `git commit -m ... -- <paths>`.
