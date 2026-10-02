# qz-b (builder B) resume note: No. 09 v1, and the shared puppets and podium

State at the usage limit (2026-10-02). Everything below is committed and pushed. Last commit: see `git log --oneline -- src/cinema/heroes/qz-puppets*.ts`.

## Done (commits)
- **342f098**: the shared heroes' first pass, with the API published in each header.
  - `heroes/qz-puppets.ts`: Puppet, the ARM_POSES with two-bone IK blended on arcs, `armsAt()`, `ik` targets, look-at, blinks, `speak()` replacement mouths, the card and mic.
  - `heroes/qz-podium.ts`: Podium with the split-flap nameplate that can riffle to a new name, the 5×7 bulb score, the buzzer and the NO lamp; Lectern with its card stack; the verdict flash.
  - Also the B copy block (PUPPETS, PODIUM) and a v1 blocking pass.
- **1aa2a81**: the sculpted puppets behind the same API.
  - SDF sculpts meshed once per page in a Web Worker pool, on a block-sparse mesher with baked AO, region edges and skin weights.
  - Seven watertight replacement mouths each: a shared lattice and a mouth box that cross-fades to the head.
  - No. 02's anatomical hands.
  - The `?qzdev` look-dev sheet.
- **a000a04**: the appeal pass, following director notes 1–6. Items still open are listed under "Next" below.
  - Hostess: an onion beehive with no band, a nape flip, comb grooves and anisotropic sheen; an egg face; a button nose; a smaller mouth with painted lips; upper-lid-only blinks with a soft socket rim; pastel lids and a bold wing; a slim neck with collarbones.
  - Skeptic: rebuilt from big soft forms, with a square jaw and a tight mouth.
  - Hair grows from exact skull fields, and every sculpt has a culling margin.
  - The `v1-time.ts` word module and the V1 words in copy.ts.
- Other builders (C v2, E ch2/final/outro) already use the puppets and podium through the API.

## Next, in order
1. **Puppet appeal** (the director's notes, the top priority). Run at least two more look-dev rounds on both puppets, then send the director fresh sheet paths.
   - **Lips (note 2):** the painted outline now reads as a flat red cut-out on the face. Make the sculpted lip forms match the painted outline:
     - fuller, rounded lower-lip roll;
     - upper-lip border ridge;
     - corners tucked in with no notch;
     - open shapes: dark interior plus a hint of upper teeth.

     `addMouth()` is in `heroes/qz-puppets-sculpt.ts`. The paint is `T.paint(R.lips, …)` and its `at()` helper. The lip centre sink factors are 0.84 (upper) and 0.8 (lower).
   - **Hostess:**
     - a faint dark crease where the cheek apple meets the back-of-jaw cone (I raised the blends to 0.03 and 0.034; check it);
     - face still a little long and gaunt, so try fuller cheeks;
     - eyes: check the wing reads (`paint` in parts, `wa` 0.0021) and the catchlight (`corneaMaterial`);
     - neck and shoulders (note 5): check at bust framing.
   - **Skeptic (note 4):** check the side and back hair reads as volume with strands, not a headband (`skepticHair` vol 0.0035 + 0.0055; `mPomade` in the material). His brows should sit visibly above the frames; `EYES.skeptic.brow` is at y 1.5775.
   - **Note 6 references:** Wes Anderson (Fantastic Mr. Fox, Isle of Dogs), Laika, Rankin/Bass. Simplified readable shapes, few strong planes, integrated mouth.
   - **Note 7:** frame v1 at medium and bust shots until the faces hold up in close-up.
   - **A's report:** a faint translucent, offset copy of the hostess's silhouette in close-ups at about 17.5 s and 31.5 s. Suspects:
     - the cornea or lens additive materials;
     - the per-frame `mouth`/`card` visibility toggles;
     - the hair sheen (`directSpecular` add in `qz-puppets-mat.ts`).

     Render A's frames, find it, and fix it in the puppet material.
2. **Meshing time:** now about 7–8 s wall per page (56 s of work total) because of the culling margins. Ideas:
   - use 1.2 mm cells for head and mouths (they must stay equal for a watertight swap);
   - a smaller hostess mouth box;
   - set margins per primitive (`KMAX - k`) instead of the flat 0.03.

   The meshing time is printed by every frames.ts run (`[qz-puppets] … ms wall`).
3. **Build v1 for real** in A's Studio Nine. Replace `v1.ts` and `v1-stage.ts`, which still use the stand-in stage.
   - **Rule:** choose the shot (its id, start and end) from `sub.frameT`, never `sub.t`, so cut frames don't double-expose (E's 21c9976). Toggle visibility on cuts the same way, for example the card moving from the lectern to her glove (`lectern.update({ taken })` and `pose.card`).
   - **Placement:**
     - parent everything to `S.stage`;
     - lectern at (−3.5, 0, 1.5) yaw 0.3, podium at (3.5, 0, 1.5) yaw −0.3;
     - puppets 0.42 m behind their props (E's `skepticSpot()` pattern in `ch2-stage.ts`);
     - the exhibit on `S.plinthTop` (bell jar inside 0.88 m wide × 0.71 m tall, `plinth.dome` 0 flies it off);
     - E's `FloorRow` at `STUDIO.slots.floor` (plaque 1 lands by itself on "known!"; feed `kick` to the camera).
   - **Shot plan** (word times in `v1-time.ts`; words in copy.ts V1):

     | shot | lyric | what's on screen |
     |---|---|---|
     | S1 | "Question one!" | `S.board.land(0, T.one, V1.question)`; the hostess takes card 1 from the lectern (`take`, then `cardUp` on "one"); the plinth rises |
     | S2 | "A phone … power light" | the exhibit (phone on an easel, cable, small desk speaker with a green LED); engraved brass tags spring up on phone, speaker, power; a fast push-in on "tiny" |
     | S3 | "power" | macro LED set, built about 25× scale away from the stage because the camera near plane is 0.05: epoxy dome, reflector cup, glowing chip, bond wire |
     | S4 | "Film that light and nothing else" | `S.cams[1]` rolls in (pose pos/pan/tilt, `tally`, `turret` quarter turn on "light"); its viewfinder gets a canvas phosphor-green map of only the dot (`V1.viewfinder`) |
     | S5 | "can you steal … tonight?" | the phone lock screen (padlock, `V1.phone`); the hostess presents to the skeptic on "tonight" |
     | S6 | skeptic | "Pfft" scoff, `crossArms`, NO lamp on "not!" |
     | S7 | "Buzz!" | `verdict(t, T.buzz, 'buzz')` with the buzzer lamp and kick |
     | S8 | "It flickers with the secret" | the oscilloscope CRT (the motivated medium switch): graticule, beam bloom, phosphor persistence; the trace dips with the phone's work; caption `V1.flicker` as a period TV super |
     | S9 | "and some humans read it with a phone!" | the researchers' phone on a stand filming the LED, cabled to the scope; the decode fills `V1.decode`; tag `V1.researchers` on "phone" |
     | S10 | "I thought this show stuck to the facts!" | skeptic `protest` |
     | S11 | "That's the fact! It's already known!" | low on the apron; plaque 1 slams on "known!"; caption `V1.ai` |

   - **Before reporting:** fill in the EDIT.md B block (shot table, API summaries, recipes); run qa-fit in both aspects; run contact probes at 12 fps; do three or more full-size rounds in both aspects.
4. **Podium polish:**
   - the nameplate's split-flap cells should match No. 01 quality;
   - the lectern card stack's top-card face;
   - check that the buzzer slam IK (`Puppet.wristForPalm` plus `podium.buzzerTop()`) touches without passing through.

## Files (all mine)
- **Heroes:**
  - `src/cinema/heroes/qz-puppets.ts`: API, poses, IK, mouth track, blinks.
  - `qz-puppets-parts.ts`: rig, materials per region (LOOK), lids (LIDS), hands, props, worker pool, page cache.
  - `qz-puppets-sculpt.ts`: every sculpt, mouths (MOUTHS, MOUTH_BOX), EYES, SEAM, CELL.
  - `qz-puppets-mesh.ts`: sparse mesher; Tagged (margin, bias, paint); AO, region and skin bakes.
  - `qz-puppets-mat.ts`: region shader, media (resin, sequins, satin, comb, pomade, tweed…), hair sheen, eye and cornea materials.
  - `qz-puppets-worker.ts`.
  - `qz-podium.ts`.
- **Sections:** `src/cinema/songs/quiz/sections/v1.ts` (still blocking), `v1-stage.ts` (stand-in, to replace), `v1-dev.ts` (look-dev), `v1-time.ts`.
- **Copy:** `copy.ts`, B block: PUPPETS, PODIUM, V1.

## Review commands
- **Look-dev sheet** (12 views; the frame time picks the view): set the times to 40,40.1,…,41.1, for example ``T=$(node -e "console.log(Array.from({length:12},(_,i)=>(40+i*0.1).toFixed(1)).join(','))")``, then run:
  ```bash
  npx tsx render/frames.ts --video quiz-3d --at $T --q "&qzdev=hostess&qzsheet=1&qzlook=0,1.6,9" --out <dir> --sheet
  ```
  The skeptic sheet is the same with `qzdev=skeptic&qzlook=0,1.5,9`. Single views: `&qzdev=hostess&qzcam=face|mouth|bust|full|hands&qzmouth=A&qzyaw=0.6`.
- **Node timing of the sculpts** (no browser): write a small tsx script that calls `buildPiece(kind, piece)` from `qz-puppets-sculpt.ts` for each of `PIECES[kind]`.
- **Latest sheets:**
  - `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/3977edae-7df7-43dd-a0db-bbbc85ed4d10/scratchpad/qz-b/dev/h13/` (hostess)
  - `…/dev/s10/` (skeptic, before the last small tweaks)

## Known issues
- Uncommitted WIP in the shared tree is live for every builder. Keep it compiling and rendering between edits: a shader error once hid the puppet bodies in E's sections for 7 minutes.
- In Vite dev, the page-wide geometry cache keys on the sculpt module URL (`SCULPT_KEY`).
- pieces-sculpt's bins return a box-distance lower bound in empty bins. Never offset a binned field. That's why the hair grows from `hostessSkull()`/`skepticSkull()`.
