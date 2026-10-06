# The quality bar, and how we hit it

"Grown, Not Crafted" (No. 03, Cinema rebuild) is the bar for every video in this musical. **No video ships below it.** Its frames live in [`img/bar/`](img/bar/). Before, after and during every build, compare your frames with them at full size. The earlier references (`ref/study/`, the P(doom) video) are what got us here; ours now sit at or above them.

**The second reference (2026-10-02): style fidelity.** The user asked that every film also match the art-style quality of [this post](https://x.com/cherry_mx_reds/status/2105816670896009224), where each medium (woodblock, X-ray, neon, stained glass, chalk, halftone newspaper, black-figure vase…) is so convincingly rendered that it reads as a real piece made in it. What makes it work, and how we apply it, is in [15-style-fidelity.md](15-style-fidelity.md). Score the **Style** rubric row beside the others.

## What the bar looks like

Open these side by side with your work:

| frame | what it demonstrates |
|---|---|
| `003.40-typewriter-macro` | a hero object with real materials, one motivated lamp, shallow focus, physical sync (each keystroke on its word) |
| `020.50-weight-panes` | an abstract idea (layers of weights) made concrete and legible: distinct glass planes, readable numbers, light stepping on words |
| `029.30-weight-needles` | a field of thousands of elements that still reads crisply (fewer, sharper, lit by the hero light) |
| `041.95-growth-burst` / `045.60-grown-type` | a generative hero (3D space colonization) and type built *out of* the hero |
| `057.60-creature-reveal` / `171.80-mask-creature` | a raymarched creature with engraving, wet eyes, blinking, HUD tracking its eyes |
| `072.20-type-tunnel` | type as architecture: extruded, lit, the camera flying through it on the beat |
| `086.40-dna-child` | the argument in one image: DNA letters assembling a child whose readout says UNREADABLE |
| `103.20-threat-glass` | the violent peak: extruded red type through shattering glass, motion blur, handheld camera |
| `155.80-black-hole-words` | a physically inspired hero (bent light, disk, warped grid) carrying the lyric in orbit |
| `163.90-vessels-xray` / `166.30-theatre` | engraved procedural models, volumetric light, stage depth, foreground parallax |
| `211.00-chant-tower` | the climax: the chant stacked into a monument, the creature rising behind |

Common to all of them:
- a sculpted hero with real form
- designed light: bone key, Cherenkov rim, emission
- depth: foreground, midground, background, bokeh, motion blur
- a camera that moves with intent
- type living in the space
- every hit on a word or a beat
- one idea per shot, carried all the way

## Why it's good: the techniques

1. **The Cinema renderer** (`src/cinema/cinema.ts`). Each frame averages 8–16 sub-frames across the shutter and a thin lens, which gives true motion blur, true bokeh and anti-aliasing. Then come bloom, halation, an AgX curve, a grade, lens aberration and film grain. It's offline, so we spend up to about 1 s per frame. It's the single biggest reason the frames look filmed instead of drawn.
2. **Engraving as the house material.** Bone lines on obsidian that follow the form, thicken in the light and vanish in shadow (`kit/engrave.ts`, the shoggoth shader, `heroes/*`). It gives CG an illustrated, luxurious surface and one consistent world.
3. **Raymarched heroes for organic form** (`heroes/shoggoth.ts`, `singularity.ts`, `theatre.ts`). SDF creatures, black holes and volumetric stages on a full-screen quad that writes `gl_FragDepth`, so they composite with meshes and inherit the lens. Always use a tight bounding volume, and scale noise and fog with size.
4. **Real 3D type.** Extruded, bevelled TrueType (`heroes/blocktype.ts`, `sections/pre2-extrude.ts`) and SDF text (`kit/text3d.ts`). Type is lit, occluded and defocused. It can be built from the hero (GROWN from branches), shatter, stack or form architecture.
5. **Instanced systems with state in the shader.** Hundreds of thousands of cells, needles, glyphs or particles, posed from `uTime` in the vertex shader. Particles that defocus themselves (`dust.ts`, `cin.lensUniforms`) so they bokeh smoothly instead of splitting into sub-frame copies.
6. **Light design per shot.** One motivated key, a coloured rim, emission where the idea lives (the Cherenkov seam, the growth front, the fill of the sung word). Colour means something: Cherenkov is growth or intelligence, red is threat, bone is human.
7. **The camera with intent.** Eased dollies, cranes and orbits; whips and hard cuts on downbeats; handheld on impacts; focus pulled on purpose. Shots end on the next cut's first frame where possible (the bead carrying across into the chorus).
8. **Sync to words, not bars.** Every lyric-driven event uses aligned word `t0`s ([06-sync.md](06-sync.md)). Beat-driven motion uses kick and snare onsets.
9. **Read-along lyrics as design** ([09-lyrics.md](09-lyrics.md)).
10. **HUD like film UI.** Sparse Martian Mono instruments tracking 3D points (callouts on eyes, readouts that make the argument: `UNDERSTOOD 0.000%`, `0 results`, `UNREADABLE`).

## How we got there: the process (repeat it for every song)

1. **Alignment first.** Run the aligner and pass its QA gate (spectrogram sync sheet) before any visuals.
2. **Book first, then the storyboard.** Read the song's brief (`docs/book/NN-slug.md`) and the chapters it cites in full ([10-book.md](10-book.md)). Then storyboard one hero concept per section, tied to the song's argument: every lyric line mapped to its idea in the book and to the image that explains it, witty but clear, with sync points from the aligned times (`docs/storyboard-NN.md`). Plan the colour arc and one recurring device across the song.
3. **Build the heroes and shared kit before the sections** (new materials, creatures, type systems).
4. **Parallel section builders with strict file ownership.** Four builders, each owning a set of sections and their helpers, briefed with [07-cinema.md](07-cinema.md), the storyboard, the book brief and the chapter paths, and this doc and its bar frames. They must not edit shared files; they report shared bugs.
   - **Git with many builders in one tree:** everyone shares one index, so `git add` then `git commit` can sweep another builder's staged files into your commit. Commit owned files with `git commit -m "…" -- <paths>`. For shared files with others' uncommitted edits (`copy.ts`, `EDIT.md`), use a private index (`GIT_INDEX_FILE=/tmp/idx-NAME git read-tree HEAD`, then `git apply --cached` your block and commit with the same `GIT_INDEX_FILE`). Never `add -A`, `commit -a`, `stash` or `reset --hard`.
5. **Every builder iterates three or more rounds per shot:** build, render full-size stills at the sync moments, compare side by side with `img/bar/`, score on the rubric, and improve. Contact sheets are only for motion (12 fps strips).
6. **Director review at full size.** Open real 1920×1080 frames, not thumbnails. Anything under 4 on any rubric row gets a specific polish note: what's wrong, and what the fix should achieve. Send polish lists and repeat until every row is 4 or more.
7. **Fix shared-kit bugs immediately and tell every builder.** The bugs we hit:
   - troika dropping sync callbacks (use `whenSynced`)
   - a grain hash that made a grid pattern
   - agitation multiplying the tentacle phase
   - noise and fog not scaling with creature size
   - inside-out tube geometry
   - glow floods from atmosphere terms on axis
8. **Final render from an isolated worktree** at the release commit (so ongoing work can't disturb it), in both aspects, then phone cuts and site cuts ([05-production.md](05-production.md)).

## Lessons (what separated crude from great)

- **Crude comes from primitives.** Flat shapes with a glow read as clip-art. Always give the hero form, material and light.
- **Noisy fields look cheap; crisp elements look expensive.** Fewer, sharper, lit objects beat 30k blurry ones.
- **Legibility beats spectacle.** If a still can't be read (the old stack of sheets, the old needles), rebuild it until it can. Use a smaller aperture, bigger elements and one clear read per word.
- **Physicality sells motion.** A recoil, a click of light when a mask lands, a camera kick on impact, overshoot and settle.
- **Fast moves ghost under a long shutter.** Shorten that move within the shutter, or cut instead.
- **Every section needs one image someone would screenshot.** If you can't name it, the section isn't done.
- **Glass needs something behind it.** A transparent hero against black reads as metal. Put a soft light card or a beam behind it, on the line of sight, so the refraction shows. (No. 01, the falling tumbler.)
- **Show data as an instrument, never as dye.** Tinting real water to show temperature made it read as tea. A framed THERMAL VIEW beside the NAKED EYE half reads instantly. (No. 01, "it gets warm".)
- **Every label needs its subject in the same frame.** "MELTED" means nothing unless the ICE CUBE is in the frame too. Frame claims as whole sentences. (No. 01, the board.)
- **Engraving aliases at speed and out of focus.** Fade line work to its average tone when it's defocused or moving fast, or it turns into stripe moiré.
- **Shorten the shutter per shot** (the section's `shutter` option) for page turns, drops and whips. Don't add samples instead.
- **Keep every HUD element at least 64 px from the frame edge, in both aspects.** Put verdict chips on clean wall or floor, never over busy detail.

## Checklist before a video ships

- [ ] Sync sheet passes: no sung line on a guessed time.
- [ ] Every section scores at least 4 on every rubric row at full size, 16:9 and 9:16, including Clarity: a non-reader could explain every line from the picture.
- [ ] Read-along lyrics: every line readable as sung, integrated, never clashing with the HUD.
- [ ] Side by side with `img/bar/`, the new frames hold up.
- [ ] Side by side with the style reference frames (`ref/styles/`, see [15-style-fidelity.md](15-style-fidelity.md)), the film's medium reads as real: its material, details, typography and wit. Style scores 4 or more.
- [ ] **Text fits everywhere.** Every card, plate, label and sign lays its text out with `src/cinema/kit/fit.ts` (`fitText` / `fillFitted`, with a safe margin inside any printed frame); 3D type printed on a tile or plate is shrunk into the plate's inner box with `fit3d` (`src/cinema/kit/text3d.ts`). `npx tsx render/qa-fit.ts --video <id>` passes in both aspects: it flags canvas text past its canvas edge, canvas text crossing a border stroked on the same canvas, and 3D type running off the plate it lies on (`src/cinema/kit/audit3d.ts`). Then look at the cards in the actual shots too: a line that nearly touches a frame reads as touching it once the card is seen in perspective.
- [ ] **No interpenetration.** A hand never passes through a card or prop it touches (attach held things to a grip frame), and stacked things layer correctly (a later card covers an earlier card's seal). Every section where a hand touches something calls `contactCheck` (`src/cinema/kit/contact.ts`), and `npx tsx render/qa-contact.ts --video <id>` passes (0 interpenetrations over the film's contact windows). Scrub every contact moment at 12 fps too.
- [ ] **Hands move like hands.** Build hand moves from `src/cinema/kit/motion.ts`: arcs, soft landings, fingers moving one after another, follow-through. A chain of eased ramps reads as robotic ([07-cinema.md](07-cinema.md) "Natural motion and contact").
- [ ] **Count what you draw.** Fingers on hands, legs on creatures, digits in numbers: the picture must match the words exactly (No. 02's "six-finger" hand once had seven).
- [ ] Final render from a worktree; phone cuts under 30 MB; site cuts deployed.
