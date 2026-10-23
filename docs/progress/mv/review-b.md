# Fresh-eyes review B (mv-review-b): Nos. 09, 13, 15, 12, 18, 14, 11

The second reviewer of the music-video polish pass ([brief.md](brief.md), [README.md](README.md)). Each film's whole-film render (`out/review/mv/<slug>-new-{720p,720x1280}.mp4`) is watched as a first-time viewer would, then compared with its release (`public/films/<slug>-*.mp4`) at the same times and calibrated against Nos. 01–03 (`easy-call`, `and-yet`, `grown-not-crafted`). mv-review-a covers Nos. 07, 10, 17 and 16 (`review-a.md`).

**How:** 2 fps contact sheets of both aspects; 10–30 fps strips and full-size frames around every talker, hand, contact, cut and anything doubtful; a per-frame image-motion pass over the encoded mp4s of the new film and the release (phase-correlation pan speed, pops, jitter, one-frame blends, luma flicker). Evidence (stills, strips, sheets, the motion logs `m-{n,r}{l,p}.txt`) is in `out/review/mv/review-b/<NN>/` (gitignored); the scripts are in `out/review/mv/review-b/bin/` (`rb_motion.py <mp4>` runs on any film).

Times are in seconds. L = 16:9, P = 9:16.

---

## No. 09 "Could a Superintelligence Do That?" (reviewed 2026-10-23, renders of a629c08e)

**Verdict:** the cameras and the look now stand next to Nos. 01–03, but the talkers don't yet. The hostess's close-ups are much better. The skeptic still mumbles behind a near-shut mouth with a kiss-pucker O, and both puppets' warm mid-shots still show the dark replacement-face "muzzle". A new flicker in THE CEILING shot and stepped defocus on camera 2's viewfinder are the crispness faults.

**Note:** both renders predate the kit's word-pop fix (1754e0d1, "Andremember"), so re-render before any release.

### Clearly better than the release
- **Cameras.** The release's whips, snap zooms and the 70 m rocket climb are gone. Over the encoded films, the release has a handheld-jitter window (122.6–123.0 L) and fast moves at 160.7–161.5, 174.9–175.0 and 176.7–177.1. The new film has no jitter window, and its only fast frame-to-frame shifts are cuts and the one DING kick at 157.30 (49 px, the same as the release's 48). The ch2 crane (78–79.5) glides. Final G's crane back (167.2–168.6) is fast but smooth and reads as one motivated move.
- **The hostess's close-up talk.** In outro A (171.0–172.5, `s-outro-face.jpg` vs `s-outro-face-rel.jpg`) the dark muzzle band and the hard mouth swaps are gone. "Folks" is now a round open O with a dark interior (171.80–172.13) instead of the release's tiny kiss. There's a blink before the line. Her collarbones are soft ridges, not wires (`q-reveal-pair.jpg`).
- **Framing.** Bonus B5 "It's the air!" now frames her (both aspects). The bridge cuts to THE CEILING sign. The storeroom of covered plinths (176.9–178.6) is a strong, calm image.
- **Lyrics.** The read-along sits on dark bands almost everywhere, in both aspects, and the hand-offs are clean.

### Defects (worst first)
1. **The skeptic still talks like a dummy: every line, both aspects.** In "Pfft! Obviously not!" (43.1–44.6 L, `s-skep-face.jpg`), the mouth stays a near-closed slit through "Obviously". "Not!" is a small round pucker (44.03–44.27): the same kiss-O the pass removed from the hostess. Meanwhile his face is frozen while the arms snap from the open gesture into the cross in 3 frames (43.55–43.65, smeared; `q-turn.jpg`, the same as the release in `q-turn-rel.jpg`). The head swings about 40° to camera in 4–5 frames (43.65–43.80). "I thought this show stuck to the facts!" (51.0–52.4, `s-skep2.jpg`) and "Self-copying machines?" (92.0–93.1, `s-skep3.jpg`) barely part the lips. **Fix to achieve:** his mouth should read the words the way the hostess's now does:
   - the jaw drops on the open vowels ("OB-", "not", "thought", "show", "ma-"), using her round open O with an interior, never the pucker;
   - the arms cross over about 8–10 frames with the hands trailing;
   - the head turn takes about 8 frames, eyes first;
   - the cheeks or brow move a little with the scoff.
2. **The hostess's dark "muzzle" in warm mid-shots (L, P).** The replacement-face seam's shading brackets her mouth from cheekbones to chin, so she reads as a ventriloquist's dummy. It shows in the reveal (53.2–53.7, `q-reveal-pair.jpg`, the same as the release) and in v3's "What's the smallest little factory" (87.5–89.9, `q-arm88b.jpg`). It was fixed only in outro A, with a fill lamp. **Fix:** soften the seam's shading on the face material itself, so the lower face matches the upper face's tone in every shot.
3. **"And remember," is hummed (171.14–171.70, L and P).** Through "And re-mem-" her lips never part more than a 2–3 px slit (`s-outro-face.jpg`); only "folks" opens. The release at least opened on "And". **Fix:** visible jaw on "And" and "-mem-" (a closed M, then the release), a smaller open on "-ber". It's the film's quiet close-up, so every syllable is seen.
4. **THE CEILING shot flickers (149.53–151.5; strong in L, softer in P).** The haze behind the bulbs boils in dark blotches frame to frame, and the chase blinks some bulbs at frame rate (`q-ceil2.jpg`). Mean luma swings 8–15 levels on every frame in 16:9 (63 54 53 54 63 47 55 48 52 47 50 61 56 46…). It's the film's thesis image, and it's new with this shot. **Fix:** a still or slowly drifting haze, and a chase stepped on the beat (or held). It should read as a calm, endless tower.
5. **Stepped defocus on camera 2's viewfinder (39.1–39.7, L and P).** After the rack to the light ("nothing else"), the viewfinder's `LIGHT ONLY` splits into 2–3 copies while the camera body stays crisp (`p-vf2.jpg`). In 9:16 the viewfinder fills the left half as a black slab with the ghosted text for about 0.6 s (`p-vf.jpg`; 16:9 in `l-vf.jpg`). **Fix:** the r2 lesson. Give the shot enough lens samples, or fade the screen text to its average as it defocuses.
6. **9:16 loses the subject on "If life can do it, folks, a mind can do it, and do more" (146.0–148.0 P).** The frame is empty rigging over the dark plaque row, and the PREDICTED (2008) / HAPPENED cards are cut off at the left edge, with only "APPENED" visible (`sheets/np_09.jpg`, `g-p1.jpg` 146.5). The line's argument, prediction against reality, isn't on screen. **Fix:** frame the two cards in 9:16 (stacked, or one then the other) and hold them until "more".
7. **A lyric clipped by the top edge (46.37–47.0 L).** The first row of "Buzz! It flickers with the secret…" is cut off by the frame top over the red ✕ flash (`g-l9.jpg`, the same as the release). **Fix:** move that shot's lyric down (its `LYRIC_PLACE`).
8. **9:16 lyric on top of sign lettering (ch2 75.0–76.6 P).** "COULD A SUPERINTELLIGENCE DO THAT?" lies on the logo's own SUPERINTELLIGENCE / DO THAT? bulb letters, and the dim unsung words vanish into the sign (`g-p4.jpg` 75.5). **Fix:** set it on the dark curtain or deck below the logo.
9. **Low-contrast lyric in the 9:16 intro (10.0–12.9 P).** "AND THE ANSWER IS ALWAYS YES!" is white caps on the bright cream singers' screen (`p-yes.jpg`, the same as the release). **Fix:** move it onto the dark below the screen, or give it a scrim.
10. **The outro's rule payoff is weaker than the release (173.0–176.0 L).** The view down the rail leaves the hostess and her TONIGHT'S RULE card tiny at the far end, and the card is unreadable at 175.6. The release had her at mid-shot with the card legible (`g-l11.jpg` vs `g-l11r.jpg`). The rule is readable again only at 179.3. **Fix:** end the rail move close enough that the card reads on "humans already know".
11. **Minor:**
    - In v3 (87.5–89.9 L) the raised forearm holding card 3 reads as a dark ringed rod, because the glove's underside is unlit, unlike the white glove on the other arm (the same as the release).
    - At 16.5–17.0 L the THE HOSTESS cast super's right edge butts the fading lyric.
    - The 26.0 P DING shot is a dark board slab with the DING lamp out of frame (the same as the release).

### Scores (this review; 1–5, L / P)
| Form | Light & material | Depth & optics | Camera | Type | Lyrics | Clarity | Style | Talkers |
|---|---|---|---|---|---|---|---|---|
| 4 / 4 | 4 / 4 | 3.5 / 3.5 (the viewfinder's stepped defocus, the ceiling's boil) | 4.5 / 4.5 | 4 / 4 | 3.5 / 3.5 (the clipped Buzz row, the 9:16 sign clash, the cream screen) | 4 / 3.5 (9:16 146–148) | 4 / 4 | 3 (the skeptic, the mid-shot muzzle) |
