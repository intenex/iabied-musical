# mn-d (builder D) · No. 11 br · resume note

Written at WRAP UP on 2026-10-03 (morning). Brief: `docs/progress/11-sable-mini-briefs.md`, sections **Every builder** and **mn-d**.

## Done (committed and pushed), as of the resumed session (2026-10-03, after 08:20)

- All 11 shots built: LABS, CHAIN, ALERT, ROUTES (`br-route.ts`), REPORT, HEALTH, SCAN, EARTH (`br-earth.ts`, the planet's city lights patched to GPU blue + hoarded sites), CURE (`br-label.ts`, thermal labels + A's 3D orb), CONTACTS, JOBS. No placeholders or debug labels left.
- On A's real phone/hand/UI kit/orb; thumb rests off the content (`THUMB_REST`, A's `rest`), the camera rolls out most of the phone's lean (`LEVEL`), macro pushes stop down with a short shutter.
- Director notes from round 1 addressed: the Earth is the widest image; the scan's "12" is 12 when it lands on "twelve" (`BR_SCAN.count`); debug labels removed. (The thumb glow is A's; not worked around.)
- EDIT.md D block written (shot table, cameras, recipes, re-render and QA commands).
- qa-fit clean in both aspects (127.2–166.3). qa-contact: A's hand doesn't log contactCheck; the two taps checked visually at 12 fps (Mild lands cleanly; the alibi chip tap lands, the thumb covers the chip at the tap as expected).

## Next

1. Review round 2 and 3 at full size, both aspects (all 28 review times), against docs/img/bar/ and the style refs; score every rubric row; fix anything under 4.
2. Final report to the director.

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
