# mn-a (builder A: intro + v1; the phone, the hand, the room, the UI kit, the orb): notes

Last updated 2026-10-03 (after the second window). Brief: `docs/progress/11-sable-mini-briefs.md` (Every builder + mn-a). Edit map: `src/cinema/songs/mini/EDIT.md` › A.

## Done (committed and pushed)
- Shared heroes, API in each header (only grows): `heroes/mn-phone.ts` (+ `mn-hand.ts`), `mn-ui.ts`, `mn-orb.ts`.
  - c02f890: the screen as an area light (no lamp-thumb), skin clamped before bloom, a thin rim light; a smooth 3-control thumb IK that reaches the lower and middle screen; the orb rebuilt as a glass ball that refracts a backdrop (`backdropPhone`), three orbiting pastel light rings round a breathing pearl iris, a crisp window reflection, an etched frit, a small-size LOD.
  - 10d26a1: the grip refit (only the fingertips peek past the band), the thumb meshed clear of the glass, the default thumb rest beside the right edge off the glass (430, 490, −2), the skin relief scaled ×10 to the world scale, a 'lying' pose, the `backdrop` bokeh option, a night sky behind the window.
- Intro (572e8d5, then recomposed): I1 face-down → I6, word-keyed (`intro-time.ts`).
- V1 (ae7aa63 and after): S1 VIDEOS → S11 HARD, word-keyed (`v1-time.ts`), the datamosh, routes, both alibi chips, the subpixel push and the cut to the 2,000-chip cage (`v1-rack.ts`), the distillation, B's crowd, the late-night tap, the orb's core.
- copy.ts block A (INTRO, V1); EDIT.md block A (ea279a8).
- qa-fit: intro + v1 clean in 16:9 and 9:16.

## What's next (polish)
1. The rack cage (S5/S7) is dark and abstract in 9:16 (dotted LED rails in black): more rack form (door texture lit), maybe a slow light sweep; a warmer exposure.
2. S3 ALIBI1: the thumb still covers the field at the tap at that camera distance; consider a wider fill or tapping from below.
3. The montage (I4) and routes (S2) could use a slow camera drift within the screen (they're nearly static).
4. The hand in extreme close-ups is still smooth ay-hand forms (director: no new finger SDF; avoid close-ups of the left fingertips).
5. qa-contact wasn't run: the shared hand doesn't report contact spheres (the pad is placed on the glass by construction).

## Resume commands
```
cd /Users/intenex/Dropbox/code/iabied-musical
npx tsx render/frames.ts --video mini-3d --at 0.8,2.3,4.0,6.6,8.0,9.5,11.0,12.5,14.7,15.6,17.0,18.2 --out $SP/intro --sheet
npx tsx render/frames.ts --video mini-3d --at 18.8,20.5,22.5,24.0,25.7,27.5,29.5,31.5,33.4,35.0,36.8,37.5,39.0,40.5,41.3,42.5 --out $SP/v1 --sheet
# add --w 1080 --h 1920; QA: npx tsx render/qa-fit.ts --video mini-3d --from 0 --to 43.3 [--w 1080 --h 1920]
npx tsc --noEmit -p .
```
