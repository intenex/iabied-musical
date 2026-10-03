# mn-a (builder A: intro + v1; the phone, the hand, the room, the UI kit, the orb): notes

Last updated 2026-10-03, at WRAP UP (usage window). Brief: `docs/progress/11-sable-mini-briefs.md` (Every builder + mn-a).

## Done (committed and pushed)
- `2b2642c` first APIs of the four shared heroes (full API in each file header):
  - `src/cinema/heroes/mn-phone.ts`: MnPhone.create(cin, {room, hand, density}). Covers the screen canvas (1170×2532, `screen.draw(c, t)` in UI points, `prepare(t)`), update(t, state) per sub-frame, the glass + display shader (subpixel macro, smudges, scratch, dust, room reflection, edge highlight), the room (sheets, pillow, wall with window, curtain, bedside table and lamp, city bokeh points), the screen-coloured spot light, the face-down leak light, framings, anchors (screenPoint, ptToWorld, screenNormal, screenCorners) and tapAt. Units: 1 world unit = 10 cm.
  - `src/cinema/heroes/mn-ui.ts`: the UI kit (statusBar, lockClock, banner/bannerStack, bubble/typingDots/chatThread, keyboard, suggest/suggestLayout = the alibi chip, appFrame, appIcon, card, caption, screenTime, checkmark, tapRipple, orbAvatar).
  - `src/cinema/heroes/mn-orb.ts`: MnOrb (raymarched liquid-glass orb, back-faced proxy sphere, writes depth), drawOrb (the same shader rendered into any 2D canvas via the cinema renderer), initOrb, orbBreath, ORB_GLSL.
  - `src/cinema/heroes/mn-hand.ts`: the ay-hand gripping the phone, thumb IK.
- `b75d06a` the GRIP fix the director relayed from mn-d. The fingertips now rest on the band, not the glass; verified in a front view at 16.0 s. The grip is refit, the thumb crosses the screen and taps, and the thumb IK is a fast Gauss-Newton solve. `phone.update(t, { rest })` overrides where the thumb hovers. UI is re-exported from mn-phone. The screen texture flip and the macro working distance (12 mm, fov from `size`) are fixed. API unchanged; the director has NOT yet been told this landed, so tell main first thing on resume.
- `sections/intro.ts` is a WIP TEST SCENE, not the real intro. It has the lock screen, banners, a chat and debug cameras (`--q "&mnshot=front|side|back|left|wide|screen|macro|macro20|overShoulder|handOnSheets|window|faceDown"`; `&mnthumb=off` skips the IK). `v1.ts` is still the placeholder.

## Known problems (fix next, in this order)
1. The hand's fill light (`MnHand.fill`) is far too hot: it puts a red bloom round the thumb and blows out the pad. Cut it to about a tenth, and keep the screen spot light from blowing out the thumb.
2. chatThread draws its bubbles tiny at the bottom left (see the frame at 16.0). Check the bubble scale and translate (the pop-in transform around ox/oy) and the layout x.
3. The room is invisible in overShoulder (too dark, and the camera looks down at the sheets): give the sheets a faint screen spill and a window glow; check the framings 'overShoulder', 'handOnSheets', 'window' and 'faceDown'.
4. The orb hasn't been looked at yet in 3D or 2D: render `drawOrb` in the intro (t 9–14) and an MnOrb huge, and look at both.
5. Subpixel macro: it works, but the bars are flat and over-saturated; add emitter bloom and softer bar shapes. The screen at mid range is good.
6. Then build the real intro and v1 per the storyboard (INTRO, V1) with an `intro-time.ts`/`v1-time.ts` word-time module, copy.ts block `A · INTRO + V1 (builder A)` and the EDIT.md block, and use mn-b's crowd (`heroes/mn-chorus.ts`, `Crowd.create`) for v1's pull out. Then do the review rounds (review times are in the brief), qa-fit and qa-contact.

## Resume commands
```
cd /Users/intenex/Dropbox/code/iabied-musical
git log --oneline -- src/cinema/heroes/mn-*.ts src/cinema/songs/mini/sections/intro.ts src/cinema/songs/mini/sections/v1.ts
SP=<scratchpad>/mn-a   # frames go here
npx tsx render/frames.ts --video mini-3d --at 2.5,16.0 --out $SP/r1 --q "&mnshot=front"
npx tsx render/frames.ts --video mini-3d --at 0.8,2.3,4.0,6.6,8.0,9.5,11.0,12.5,14.7,15.6,17.0,18.2 --out $SP/r1 --sheet
npx tsc --noEmit -p .
```
