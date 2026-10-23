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

---

## No. 13 "First Try" (IN PROGRESS, paused 2026-10-23 for the usage window; renders of 299c3b8d)

**Where I am:** the 16:9 film has been combed: 2 fps sheets of all of it, plus strips and full-size frames at the reach, the cut into space, the lyric hand-offs, v3's trays, the bridge and the final. The motion pass is done in both aspects, new and release. **Next:** the 9:16 sheets (`out/review/mv/review-b/13/sheets/np_*.jpg`) and full-size 9:16 frames, a release comparison at the reach and the final, then the verdict and scores. Evidence and working notes are in `out/review/mv/review-b/13/` (`notes.md`).

**So far:** the cameras are calm and cut on the words, like No. 03. The motion pass finds no fast shifts and no jitter in the new film; the release had whips and jitter at 8–10.5 s. The zine, cassette and copier gags read. Provisional defects (16:9; worst first):
1. **The wrench passes through the closing fist (28.93–29.25 L).** In the held-wide reach, the open fingers overlap the wrench's head (its jaw around the index fingertip, 28.93–29.06). The fist then closes while the wrench's handle slides straight through it (29.10–29.25; `q-reach-hand.jpg`). The arm is a bare, rubbery forearm filling two-thirds of the frame, with a ring crease like a cuff and dark purple knuckles; the progress file says "navy sleeve", but none shows (`g-reach.jpg`). **Fix:** the hand grips the wrench's handle (a grip frame, `kit/contact.ts`) and lets go cleanly before the glow takes it. Show the sleeve, and soften the knuckle shading.
2. **A smeary lyric seam on the cut into space (56.47–56.8 L).** The chorus's last line hangs on over black space in a big blurred cream glow for about 0.3 s, sliding up off the top while the caption slip slides in under it (`q-space-in2.jpg`). **Fix:** the outgoing line and its glow end on the cut.
3. **The bridge's header hides BEFORE | AFTER (125.4–135 L).** The card "WHY THE BOOK CALLS AI A CURSED PROBLEM" lands over the left half of the BEFORE | AFTER sign and stays there through the bridge (`q-brhead.jpg`, `g-l4.jpg` 125.6). **Fix:** set the card clear of the sign.
4. **A busy move in the held alchemist woodcut (138.5–139.7 L).** The two counters float up from the bottom edge through the read-along, while the BEFORE | AFTER header drifts up off the top (`q-counters.jpg`). **Fix:** have the counters land beside the alchemist away from the lyric, and keep the header in frame.
5. **The final zine cover is a type pile-up (163.6–165.5 L).** The NOBODY stamp sits over ALLOWED / TRY, the FIRST TRY! ransom letters and the NOBODY title: four layers of type, illegible at full size (`g-l5.jpg` 164.3). **Fix:** the stamp lands on a clear part of the cover.
6. **Check:** the AI's glow sits on the TRY 1 OF 1 counter's front corner (159.6–160.3 L, `q-glow.jpg`). It reads as touching the steel, not passing beside it.
7. **Minor:**
   - 113.5–116.5 L: the v3 lyric rides over the rule trays and their labels (legible, but busy).
   - 52.5–55.6 L: the NOBODY stamps land over the ONE SHOT. NO REDOS. scrawl. That's natural for a stamp.

---

## No. 15 "Lead Into Gold" (reviewed 2026-10-23, renders of e7e1088f)

**Verdict:** at the level of Nos. 01–03. The hand-coloured book reads as a real medium, the cameras are calm in both aspects, and the scrolls change between lines. What's left is small:
- one 9:16 framing that loses the singer;
- the elders' blank white backs;
- a cluttered swivel.

### Clearly better than the release
- **Cameras.** Over the encoded films, the release has fast camera moves at ten moments in 16:9 and eighteen in 9:16, including 212–221 px/frame whips at 151.6, 201.2 and 203.7. The new film has none in either aspect, and no jitter. Its page turns and cuts land on the words.
- **The read-along banderoles.** They now move only between lines or on cuts. "I won't fail!" sits clear of his cap in 9:16.
- **Death's dance and the processions.** Both swing and settle instead of jerking.

### Defects (worst first)
1. **9:16 loses the singer on "Why are you so sure I'll fail? Name the reason that says I can't!" (85.0–90.0 P).** The frame holds THE PRINCIPLES OF ALCHEMY card while the brother, who sings the line, is out of frame. From 87.5 only his red hand pokes in at the left edge (`g-p1.jpg` 88.0, 89.0; the same as the release in `g-p1r.jpg`). **Fix:** frame him and the card together in 9:16, or cut to him for the first half of the line.
2. **The elders turn into blank white cut-outs (78.3–78.8, L and P).** On "The elders never agree", the pull-tab turns the elders. A turned elder shows a plain white back: a white ghost figure for about 0.4 s, with a black silhouette flashing beside it (`q-elder.jpg`; the release had the same white figure, `g-l1r.jpg` 78.5). **Fix:** print the backs with the reverse of each figure, as the fold-out's show-through fix did, so a turned elder still reads as a person.
3. **A clutter at the end of the engineer / AI-maker swivel (168.4–168.9, L and P).** Back to back on one fold works, and nothing passes through. But once the maker is in front, the engineer's orange head pokes up behind the maker's hat, and his pale arms stick out on both sides. For about half a second the maker reads as a two-headed, four-armed figure (`q-swivel.jpg`). **Fix:** the engineer's arms tuck in, and his head is hidden behind the maker's, before the swivel completes.
4. **A two-line scroll clipped at the top edge (74.4–74.9 L).** When "Go before the elders…" shares its banderole with the next line, the first line runs off the top of the frame (`g-l1.jpg` 74.6). The release clipped it too, over the elders. 9:16 is fine. **Fix:** hang that scroll lower in 16:9.
5. **Minor:**
   - At a few hand-offs an empty banderole shows for 0.2–0.4 s before the next line inks in: 4.0 over the page turn, 7.5, 16.0 and 186.5. It reads as a hiccup.
   - The talkers: at mid and wide framings the paper figures' mouths are too small to read, so the head and arm carry the singing. That suits the medium. The brother's arm gesture at 45.6–46.0 is eased, with one smeared frame at 45.77 (`q-bro-talk.jpg`).
   - The fold-out's back panels read blue-grey for about 1 s (197.5–198.8; the builder's own open item).

### Scores (this review; 1–5, L / P)
| Form | Light & material | Depth & optics | Camera | Type | Lyrics | Clarity | Style | Talkers |
|---|---|---|---|---|---|---|---|---|
| 4 / 4 | 4 / 4 | 4 / 4 | 5 / 4.5 | 4 / 4 | 4 / 4 | 4 / 3.5 (85–90) | 5 / 5 | 3.5 (small mouths at distance; natural for paper figures) |

Evidence: `out/review/mv/review-b/15/`.

---

## No. 12 "The World Doesn't End When You Die" (reviewed 2026-10-23, renders of 93c8477b)

**Verdict:** at the level of Nos. 01–03, and the calmest film I've reviewed. The woodblock prints, the No. 03-style mind, the natural-history plate, the three-ways triptych and the star atlas each read as their real medium. The camera holds or glides everywhere. One fidgety element is left (the baren), plus small type and timing things.

### Clearly better than the release
- **Cameras.** Over the encoded films, the new 16:9 has no fast moves, pops or jitter at all. The release whipped at 118.9, and its 9:16 made four fast moves at 118.9–130.4. In the new 9:16 there are only two small 15–17 px steps at 42.1–42.2.
- **Continuity.** View 1 carries into the inside of the mind without the release's reset jump at 61.3.
- **Lyric hand-offs.** They're clean in both aspects, including the long two-line ones in the choruses.

### Defects (worst first)
1. **The baren buzzes over the print (17.0–28.5, L and P).** While the colour blocks print, the baren is a blurred brown disc that zips across the whole sheet in about 0.2 s, roughly 250 px/frame, dozens of times (`q-baren2.jpg`, `g-l1.jpg`). It reads as a fly crossing the picture, not a hand rubbing a block, and it's the only fidgety motion left in the film. The release had it too (`q-baren.jpg`). **Fix:** fewer, slower, eased strokes, one per colour block, with the baren in focus and in contact with the sheet. Or keep it just off the paper's edge, with only the colour soaking in.
2. **The last sung line hangs over into the Coda (269.8–271.8, L and P).** "IT JUST DOESN'T LAST MUCH LONGER" stays up for 2 s after the View 7 print has gone. It jumps from its slip to bare white type on black at 270.0–270.2, then fades under the first Coda line (`q-coda.jpg`). The director's queue already has this; it's the kit's `songLast` hold. **Fix:** the line should leave with the print, on the swell.
3. **9:16 frames the treaty without its seals (241.5–250 P; also 16:9 from 244).** On "They'll know we didn't mean to", the note says "THEIR AI AND OURS MEET HERE, AND MAKE PEACE", but the camera moves on to TERRA. The two seals on the boundary are at the left edge, then out of frame (`sheets/np_16.jpg`). **Fix:** hold both seals in frame while the note is up.
4. **The 9:16 reactor sketch is faint (81.5–86.5 P).** The "ITS SKETCH" label and the pale purple strokes sit on pale cloud at the right edge, and barely read. This is the builder's own open item 21. **Fix:** set it against the blue sky, or ink it darker.
5. **Minor:**
   - In the Coda, the labels "THE STORY YOU JUST HEARD" (272.0) and "THE ENDING" appear as blank grey bars a frame or two before their text, and fade out as blank bars (278.0).
   - At 185.5 both globes are briefly labelled "A COOL EARTH" before the right one becomes "A HOT EARTH".

### Scores (this review; 1–5, L / P)
| Form | Light & material | Depth & optics | Camera | Type | Lyrics | Clarity | Style |
|---|---|---|---|---|---|---|---|
| 4.5 / 4.5 | 4.5 / 4.5 | 4 / 4 | 4.5 / 4.5 (the baren) | 4 / 4 | 4 / 4 (the Coda hold) | 4.5 / 4 | 5 / 5 |

Evidence: `out/review/mv/review-b/12/`.

---

## No. 18 "Shut It Down" (reviewed 2026-10-23, renders of cd95dd2a)

**Verdict:** at the level of Nos. 01–03 for camera and idea. The card stunt reads instantly, and the cameras now hold and cut where the release crash-zoomed and swooped. Two moments still jar:
- a marcher sweeps across the lens;
- the outro card's slip swaps in a glitchy flash.

The people are stylised toys by design, and their hands now hold the cards properly.

### Clearly better than the release
- **Cameras.** Over the encoded 16:9 film, the release's fast moves at 2.2, 64.4–64.9 and 150.2–150.3 (52–76 px/frame) are gone. The only flags left are two cuts. The choruses no longer wobble on every "down!", and the row (147.9–151.9) is one smooth track instead of four stop-starts.
- **The seam (127.4–128.9).** A laughing point across the aisle, with both cards gripped (`q-seam.jpg`), replaces the release's two straight arms shot out and back.
- **The POV (48.3–49.4).** One eased tilt from the seat card up to the stands, with the hands holding the card's edges (`g-l1.jpg`).

### Defects (worst first)
1. **A marcher sweeps across the lens (156.2–156.45, L and P).** On "Would be marching right beside you", a hi-vis worker enters at the right edge right beside the camera. His huge, out-of-focus arm and shoulder cross a third of the frame in 2–3 frames, then he settles waving (`q-march.jpg`). It reads as something hitting the camera. The release had the same entry (`q-march-rel.jpg`). **Fix:** he walks into frame from mid-ground, or he's already in place at the cut. Nothing crosses the lens at that speed.
2. **The outro card's slip swaps in a glitchy flash (182.22–182.38, L and P).** As "Call your representatives" begins, the old CARD STUNT slip flies off in two frames. A black slot band shows for two frames, then the AFTER THE RALLY list blurs in (`q-card.jpg`). **Fix:** print the AFTER THE RALLY list on the card from the first frame of the shot, or turn the card over in one eased move.
3. **Stacked lyric hand-offs over busy backgrounds (L, 0.2–0.5 s each).**
   - At 83.87–84.10 "PUT THE AI CHIPS…" and "NINE TOP CHIPS IN YOUR GARAGE…" sit four rows deep on the cut, the outgoing rows ghosted over the incoming (`q-84.jpg`).
   - At 45.9–46.5 the same happens over the scoreboard with "IT DOESN'T TAKE A MIRACLE" / "JUST A WORLD…".
   - At 148–151.5 (L and P), "MOMS AND DADS AND COPS AND SOLDIERS" lies across the crowd's backs.

   **Fix:** let the outgoing line clear before the next one lands where the lines don't overlap in the song, and give the crowd shot a darker band.
4. **Minor:**
   - In the POV's first frame (48.3 L), your own knees are featureless grey sacks.
   - In 9:16 (148–151.5) the card held up on shoulders is cut at the top ("UT IT").
   - The people's faces are small at every distance, so the seam's "laugh" reads only as a gesture. That's acceptable for toys.

### Scores (this review; 1–5, L / P)
| Form | Light & material | Depth & optics | Camera | Type | Lyrics | Clarity | Style | People |
|---|---|---|---|---|---|---|---|---|
| 4 / 4 | 4 / 4 | 4 / 4 | 4 / 4 (the 156.2 sweep) | 4 / 4 | 4 / 4 | 4.5 / 4.5 | 4 / 4 | 3.5 (stylised; the sweep and the card swap) |

Evidence: `out/review/mv/review-b/18/`.

---

## No. 14 "Prompt Critical" (reviewed 2026-10-23, renders of acdb0b01; 16:9 combed in full, 9:16 sampled at 2 fps)

**Verdict:** at the level of Nos. 01–03 for camera and idea. The spark counting, the nixie gauge and the two-gauge payoff read clearly, and the cameras hold. The release's fast moves are gone:
- the handheld jitter through the drop (179.7–183.0);
- the 356 px/frame jump at 73.6;
- the whips at 42.0, 82.5 and 109.7.

The only fast frame-to-frame shifts left are at hard cuts between near-matching lamp panels (200.87, 201.50, 224.60, 238.20), and the release has those too. What's left is mostly the hands.

### Defects (worst first)
1. **The emergency-stop press is a swipe, then a flat palm (164.8–166.3, L and P).** The hand arrives in about 3 smeared frames, and the cover flips open in 2 frames while the index finger is already on the dome. At 164.93 the fingertip touches the dome through the still-closed cover's front face (`q-estop2.jpg`, `p-estop.jpg`). Then the hand lies flat on the button, fingers spread, for a second (165.4–166.3). It's the same as the release (`q-estop-rel.jpg`), so the builder's flat press-hand item is still open. **Fix:**
   - the hand flips the cover up first (cover clear before any finger reaches the dome);
   - then presses with the heel of the palm or a fist, with a small push and settle;
   - spread the approach over about 0.4 s.
2. **The brake-rod lever reach is a fast swipe (232.6–232.9 L).** The hand enters from the bottom-right edge, smeared, and grabs the lever in about 0.3 s (`q-lever.jpg`). The OFF switch after it (234.2–235.3, `q-off.jpg`) lands softly and reads well. **Fix:** a slower reach with a decelerating landing, like the OFF hand.
3. **The first hook's AI line lands on a blank wall and a blurred gauge (112.6–116.5, L and P).** On "But nobody knows the line for an AI mind", the camera leaves the reactor gauge. 9:16 holds a blank dark wall for about 0.5–1 s (113.5–114.0). Then a heavily defocused gauge fills the frame, and its missing red line can't be read (`g-l1.jpg` 113, 116; the release did the same in `g-l1r.jpg`). The final hook's two-gauge payoff (256–261) does read. **Fix:** frame the AI-mind gauge sharp enough that "no red line" is visible here too, or hold the reactor gauge.
4. **Lyric hand-offs overlap on the gauge closes (107.4–107.6, 111.4–111.6, 255.0–255.3).** The outgoing line and the incoming one overlap for 0.2–0.3 s in the condensed caps, as a dim second row over a bright one. Minor; it's the kit's hand-off.
5. **Minor:**
   - The drop's white-hot core blooms the model's blocks away for several seconds (180–186; the builder's own open item).
   - At 21.0 the "IT BLEW UP ANYWAY" slip appears blank over the clipboard for a frame before it reads.

### Scores (this review; 1–5, L / P)
| Form | Light & material | Depth & optics | Camera | Type | Lyrics | Clarity | Style | Hands |
|---|---|---|---|---|---|---|---|---|
| 4 / 4 | 4 / 4 | 4 / 4 | 4.5 / 4.5 | 4 / 4 | 4 / 4 | 4 / 4 (hook 1's AI gauge) | 4 / 4 | 3 (the e-stop swipe and flat palm, the lever swipe) |

Evidence: `out/review/mv/review-b/14/`.

---

## Where review B stopped (2026-10-23, weekly limit)
- **Done:** Nos. 09, 13, 15, 12, 18 and 14 (14 with 9:16 sampled from its 2 fps sheets, not strip-checked).
- **Not started:** No. 11 Sable-Mini (`out/review/mv/sable-mini-new-{720p,720x1280}.mp4`, the final renders at 11cd7d90).
- **To resume:** the scripts are in `out/review/mv/review-b/bin/`:
  - `rbfilm.sh NN slug` makes the 2 fps sheets and the motion logs of the new film and the release. Edit `S=` to a scratch dir first.
  - `rb_strip.py` makes strips.
  - `rb_grid.py` makes full-size frame grids.

  Use the python with PIL and numpy: `/opt/homebrew/bin/python3.11 -I`.
