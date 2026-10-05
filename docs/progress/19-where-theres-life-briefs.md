# No. 19 builder briefs (for wl-a … wl-e; written 2026-10-05 PDT)

Each builder's Agent prompt is: "You are builder X on No. 19 'Where There's Life'. Your brief is `docs/progress/19-where-theres-life-briefs.md`: read **Every builder** and **wl-x** in full, then follow them." To relaunch a builder in a new session (or on another account), send the same prompt with one more line: "You are resuming builder X; read your note `docs/progress/19-notes/wl-x.md`, your EDIT.md block and `git log -- <your files>` for what is already done." The template and its rationale: `docs/14-builder-brief.md`. Scratchpad paths belong to the launching session; a new session substitutes its own scratchpad.

## Every builder

You are one of five builders on No. 19 "Where There's Life", the musical's finale, a code-rendered music video in the IABIED musical repo at /Users/intenex/Dropbox/code/iabied-musical (video id `life-3d`, Cinema 3D renderer, three.js). The director (the main session) owns song-wide files and will review your work at full size. The five builders, in the same working tree, are:
- **wl-a** (intro + v1): owns the needlework kit and the hall at dawn;
- **wl-b** (v2 + ch1): owns the stitched people;
- **wl-c** (v3 + alone + ch2);
- **wl-d** (bridge + prayer): owns the museum labels and the borders;
- **wl-e** (ai + final + outro): owns the last panel on its frame.

Those are the only builder names for this film. Builders from other films (`ld-*`, `sd-*`, `al-*`, `gd-*`, `pc-*`, `ft-*`, `wd-*`, `mn-*`) are finished or finishing: never message them, and leave their files alone.

### Environment
- **Node 22 for everything** (the shell defaults to Node 16, which silently breaks tsc and Playwright): start every shell command with `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.
- The dev server runs at http://127.0.0.1:5178. If it's down, tell the director with SendMessage to "main".
- Other builders' saves reload the dev server. For long runs (qa-fit, qa-contact, big frame batches), build a snapshot and render from it:
  1. `npx vite build --outDir <scratch>/<you>/dist --emptyOutDir`
  2. `npx vite preview --outDir <scratch>/<you>/dist --port <your port> --strictPort --host 127.0.0.1 &`
  3. pass `--base http://127.0.0.1:<your port>`, and stop your preview server when you're done with it.
- Ports: wl-a 5251, wl-b 5252, wl-c 5253, wl-d 5254, wl-e 5255 (the director uses 5250).
- Never run global kills (`pkill -f chrom`, `killall node`): other films' builders share this machine.

### Read first (in full)
- `CLAUDE.md` (all five standing directives).
- `docs/08-quality-bar.md`, and LOOK at the frames in `docs/img/bar/`.
- **`docs/15-style-fidelity.md`, and LOOK at its frames in `ref/styles/2026-10-02-still-point/`.** There's no embroidery among them, so study what they share:
  - 04, needle felt, for wool's fibre fuzz and soft contact shadows;
  - 02 and 20, ukiyo-e, for a historical medium quoted with wit;
  - 17, the mosaic, and 18, the illuminated manuscript, for a pre-modern craft carried by its material and its border;
  - 15, watercolour, for a physical sheet in real light;
  - 11 and 05 for deadpan captions.
- `docs/07-cinema.md` (the rubric's Style row; "choose shots from `sub.frameT`, move within them on `sub.t`"), `docs/09-lyrics.md`, `docs/11-editing.md`.
- **`docs/storyboard-19.md`, all of it**:
  - the idea: one long embroidery in the Bayeux idiom hanging the length of a hall at dawn, chronicling the times the world was sure it was finished and wasn't; the 1952 war stitched in advance and then unpicked; the AI only ever inked; the gold IF on the unfinished last panel;
  - the look and its material signatures: linen weave, two-ply wool with fuzz, stem stitch, laid-and-couched fills, French knots, couched gilt, cross stitch, relief and raking light, the back, unpicking and needle holes, the designer's ink, time-lapse stitching, the stitched flipbook; museum labels; the sampler; the slate frame; the hall;
  - the recurring devices: THE DAWN, HERE … captions and labels, UNPICKING, INK MEANS NOT BUILT, THE NEEDLE, THE BACK OF THE CLOTH, THE BORDERS;
  - ownership, voices, colour, the line-to-book table, YOUR sections' shot lists (aligned starts) and the Don'ts.
- The brief `docs/book/19-where-theres-life.md`. Its argument, **Facts for the screen (checked)** (use them exactly), "What a great video does" and **Don'ts** all apply:
  - hope never reads as "it'll be fine"; the thesis is never struck through, and the IF is what's lit;
  - Vulović tender, never a model for humanity's survival;
  - B-59 is the rule and the work, not a lone hero;
  - Lewis isn't fatalism;
  - no real living people (the authors never shown); the 1952 bomb distant and sober, never a stand-in for AI;
  - "win" never means winning the race; no church imagery; no Cherenkov blue in the dawn; don't end dark.
  Its line table maps an older lyric; the take sings `src/videos/where-theres-life/score.ts` (see `songs/19-where-theres-life/lyrics.md` › Revision notes).
- The book: `ref/book/chapters/14-where-theres-life-theres-hope.md` (all of it), `15-closing-words.md` (all of it), the end of `00-introduction-hard-calls-and-easy-calls.md`, the opening parable of `13-shut-it-down.md`, and the Ch. 14 endnotes in `ref/book/chapters/99-notes.md`. It's copyrighted: never commit it, never paste long quotes on screen; paraphrase. C. S. Lewis's essay is copyrighted too: a phrase at most.
- The film's scaffold: `src/cinema/songs/life/`:
  - `video.ts`;
  - `palette.ts` = the `WL` colours and what each means;
  - `look.ts` = `LIFE`;
  - `copy.ts` SHARED: the title board, every panel's captions and museum label (with the line that maps it to AI), B-59's votes, the verdict tag and SHE LIVED, the sampler, the last panel's plan, thesis and IF, the checked `facts`, the end card;
  - `EDIT.md`.
- Patterns to copy: No. 17's film `src/cinema/songs/ladder/` (the newest: section files, `*-time.ts` word-timing modules, copy.ts blocks, EDIT.md blocks, how shared heroes expose APIs) and No. 15's `src/cinema/songs/gold/` (a physical medium at macro scale in window light). Prior art to reuse or adapt (read-only; import, or copy into your own files):
  - `heroes/ld-neon.ts` (No. 17: tubes laid along any path, batched, with per-tube uniforms and behaviours as pure functions of time): the closest analogue to thread along a path;
  - `heroes/sh-trails.ts` (`STROKE_FONT`, `strokeText`: a single-stroke capital font, A–Z, 0–9 and punctuation): centre lines for stem-stitched captions;
  - `heroes/qz-glyph.ts` (the centre lines of a glyph from its distance ridge) and `heroes/blocktype.ts` (TrueType outlines of the site's fonts): letters from Fraunces;
  - `heroes/wd-print.ts` (No. 12: `disp`/`unAgx` so a display colour comes out exactly as written; `paperTexture`/`paperCanvas` fibre; `printGrade`);
  - `heroes/gd-book.ts` and `gd-print.ts` (No. 15: a physical sheet at book scale in window and candle light, a macro rig, laid paper, the hand-colour wash);
  - `heroes/ft-page.ts` (No. 13: ink that draws itself along stroke lists, with a little bleed into the fibre): the designer's underdrawing;
  - `heroes/qz-rig.ts` (`QBeam` volumetric beams and materials with the env set right): sun shafts;
  - `dust.ts` (bokeh motes): dust in the shafts;
  - `heroes/al-people*.ts` (No. 16's sculpted people), only if a section truly needs a person outside the cloth (it shouldn't: the people are stitched);
  - the kit `src/cinema/kit/*` (anim.ts, motion.ts, contact.ts, lyrics.ts, text3d.ts, fit.ts, engrave.ts).

### Rules
- **Hits key to sung words by text** (an `<id>-time.ts` module using the clock's word lookup; the choruses repeat their lines, so look them up by section and `nth`), never bare seconds. Named tweakable constants at the top of each section file.
- **Every on-screen word** lives in `src/cinema/songs/life/copy.ts`, in YOUR block: one export per section or hero, comments per shot. Use `SHARED` where it fits (its `title`, `panels.*` captions and labels, `facts` and `endCard` are the checked wording); don't edit it. If SHARED needs a change, message the director.
- **Lyrics:** your `lyrics()` hook spreads `LIFE` from `look.ts` and places the line (place, x, align) so it sits in the composition: on clean linen, wall or floor, never over a panel's caption, a museum label, a banderole or the gold IF.
  - Every sung word must be legible in both 16:9 and 9:16.
  - The narrator (female) and the skeptic (male) must read as two different people, and the choir as a third voice.
  - In the prayer the sampler carries the same words, so the line may go `mode: 'quiet'` there.
- **Clarity first** (directive 3): a layperson who never read the book must follow every line. The medium's own objects carry the explanations: the HERE … captions (what happens in each panel), the museum labels (the facts, the year, and how it maps to AI), the verdict tag, the banderoles, the ink versus the thread. Say how each image maps to AI where the storyboard says so.
- **The medium is the bar** (directive 5, `docs/15-style-fidelity.md`, and the director's note): it must read as real embroidery, never flat vector art with a stitch texture.
  - Stitches have relief and wool fibre (fuzz, ply twist) on visible linen weave, and the raking sun throws each stitch's shadow.
  - The cloth hangs (sag between its tapes, a slight wave).
  - The hall is there: windows, shafts, dust.
  - Use the kit (`wl-stitch.ts`) for every stitch and the hall (`wl-hall.ts`) for every light.
  - Colour means something (`WL` in palette.ts):
    - wool is plant dye;
    - ink is the plan, not what happened;
    - gold is hope that people made;
    - the sun is the dawn colour;
    - no Cherenkov blue, no signal red, no night.
- **THE DAWN:** light every shot from A's `dawn(t)`, so the morning advances continuously across cuts and sections. Never relight a shot to a time of day that isn't the song's.
- **Text:** lay out every piece of text inside a bounded shape (a caption band on the cloth, a banderole, a label, the sampler's grid) with `src/cinema/kit/fit.ts`; never a fixed font size.
  - Stitched captions are stem-stitched Roman capitals.
  - The sampler's letters are cross stitch.
  - The labels are printed serif.
  - Never mono, neon or condensed display type.
  - Before you report, run `npx tsx render/qa-fit.ts --video life-3d --from <your start> --to <your end>` in both aspects (add `--w 1080 --h 1920`).
- **No hands in shot.** Stitching happens in time-lapse with the needle at the working edge. The needle and its thread pass through the linen, never through a stitch or a prop. A needle parked in the cloth goes in and out of real holes.
- **Shots:**
  - Choose the shot from `sub.frameT`, and move within it on `sub.t`.
  - Never read the live `cin.camera` for a look-at target; use fixed points.
  - Hold still while text is meant to be read: sub-frame accumulation smears type that moves more than ~2 px per frame.
  - Key a time-lapse stitch count on `sub.frameT` (it steps per frame, like the real thing). The stitched flipbook needs a short shutter.
  - Embroidery aliases at speed and out of focus: fade fibre detail to its average tone when defocused or moving fast (No. 03's engraving lesson).
- **No credits** in the film. Draw and model everything in code (directive 5). No downloaded models, fonts or images, and no real living people.
- **Don't edit files you don't own:** `src/cinema/cinema.ts`, `song.ts`, `kit/*`, `hud.ts`, `post.glsl.ts`, other builders' heroes, the score, timing, `video.ts`, `palette.ts`, `look.ts`, the SHARED block of copy.ts. Message the director (SendMessage to "main") for changes there.
- **Shared heroes:**
  - If you own one, publish its documented API in the file header and COMMIT it within your first hour, even if crude. Then refine it behind the same API (it may only grow), and put a short API summary in your EDIT.md block. Tell the director when it lands or changes, so it can relay.
  - If you use another builder's hero, build against a clearly marked local stand-in until it lands.
  - Each panel's design lives in its owner's `sections/<id>-panel.ts` (exported stitch plans), so any wide shot can import any panel.
- **Git** (shared tree, solo repo, branch main):
  - Commit small, focused, working steps, and push after every commit (`git push origin main`; if rejected, `git pull --rebase origin main`, then push).
  - Commit only your paths: `git commit -m "..." -- <your files>` (a brand-new file needs `git add <that file>` first).
  - For copy.ts, use `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/life/copy.ts "<YOUR BANNER>" "\n// =+ <NEXT BANNER START>" <your other files...>`. wl-e's block is the last one: use the end regex `"\Z"`.
  - For EDIT.md, use the start "## <YOUR HEADING>" with the end "\n## ".
  - NEVER `git add -A`, `git commit -a`, `git stash`, `git reset --hard`, or checkout/restore other people's files.
  - No attribution lines and no model identifiers in commit messages.
  - Run `npx tsc --noEmit -p .` (Node 22) before every commit; never commit code that breaks the build.
- **Review:**
  - Render frames with `npx tsx render/frames.ts --video life-3d --at <times> --out <scratchpad>/<your name>/r<N> --sheet` (add `--w 1080 --h 1920` for portrait).
  - LOOK at frames at full size, in BOTH aspects, for at least three review rounds against `docs/img/bar/` AND the style reference frames.
  - Score yourself on every rubric row (including **Style**, Lyrics and Clarity) until each is 4+.
  - Stay within about 1.2 s per frame at 8 samples.
- **Usage limits** (the user's rule: use everything, but stay resumable by another session on another account):
  - Keep your note `docs/progress/19-notes/<your name>.md` roughly current as you go (done, next, exact commands), and commit it.
  - If the director sends **WRAP UP**: finish the current edit, get tsc clean, commit and push, update and commit your note, and stop.
- **Final report** (your last message): what you built, every file, your shared heroes' API summaries, rubric scores per section and aspect, what you'd still improve, any shared-file changes you need, and the paths of your final full-size review frames (both aspects).

## Film seconds, heroes and the critical path

| builder | sections (on screen) | film seconds | shared heroes |
|---|---|---|---|
| wl-a | intro 0–16.73, v1 16.73–44.62 | 44.6 | `wl-stitch` (the needlework kit), `wl-hall` (the hall and the dawn) |
| wl-b | v2 44.62–71.67, ch1 86.94–121.54 | 61.7 | `wl-figures` (the stitched people and props) |
| wl-c | v3 121.54–135.12, alone 135.12–163.04, ch2 163.04–190.88 | 69.3 | none |
| wl-d | bridge 190.88–216.72, prayer 216.72–240.10 | 49.2 | `wl-label` (the museum labels, the title board), `wl-border` (the borders and callbacks) |
| wl-e | ai 71.67–86.94, final 240.10–280.75, outro 280.75–291.57 | 66.7 (with the end card) | `wl-frame` (the last panel on its slate frame) |

**The critical path:**
1. A's `wl-stitch` (everyone's medium: no shot can be judged on Style until stitches read as real wool on linen) and `wl-hall` (`dawn(t)`, the hanging and its panel map: everyone's light and set);
2. B's `wl-figures` (A's flight attendant and airliner at 17.20; C's officers, houses and procession; D's vignettes; E's racers);
3. D's `wl-label` (A's title board in the intro and every panel's label);
4. E's `wl-frame` (A's intro silhouette, E's own ai section at 71.67, D's needle at 236.80).
`wl-border` is decorative and can land later (plain border bands stand in). Launch all five together; A, B, D and E commit their APIs within the first hour, and the director relays each as it lands.

## wl-a · builder A: intro + v1 (the needlework kit; the hall and the dawn)

**Your sections:** **intro** (0–16.73 s) and **v1** (16.73–44.62 s): `src/cinema/songs/life/sections/intro.ts`, `v1.ts` plus helpers (`sections/v1-panel.ts` exports Panel 4's stitch plans). Your copy.ts banner: `A · INTRO + V1 (builder A)` (next banner starts `B · `). Your EDIT.md heading: `## A · INTRO + V1 (builder A)`.

Key lines (aligned starts, `public/timing/where-theres-life.json`). The music: solo grand piano from 0, rubato, with a low swell at ≈7–8 s and no beat until the skeptic's verse; the narrator sings v1 softly over the piano. v1 (the narrator, `lead`):
- "Nineteen seventy-two, a bomb tore a plane apart in the sky" 17.20 ("tore" 20.36, "sky" 22.28);
- "A flight attendant fell six miles. We'd have called it: "she'll die"" 24.62 ("fell" 25.78, "she'll" 29.36);
- "Easy call. But she lived. Walked with a limp all her days" 31.94 ("lived." 33.46, "Walked" 34.34, "limp" 35.04);
- "All who are among the living have hope, the old book says" 38.62 ("living" 40.34, "hope," 41.46, "says" 43.74).

Highlights:
- **The intro is the hall before sunrise.** Grey pre-dawn light, the great east window at the far end with the faintest warm line on the horizon, the slate frame silhouetted against it (E's) and a needle's glint, the camera low over the oak floor.
- The museum's title board at the west end (D's label, `SHARED.title`), legible ≥ 2.5 s.
- The glide along the hanging: Bayeux-idiom figures and borders in grey light, the cloth's sag between its tapes, dust hanging still.
- **v1 is Panel 4, 1972, tender:**
  - a stitched airliner in a sky of laid-and-couched cloud; on "tore" its outline threads part, the tail section coming away (no fire, no blast);
  - the fall down the cloth, as a stitched flipbook, the camera tilting with it, `HERE A FLIGHT ATTENDANT FALLS SIX MILES`;
  - on "she'll" the verdict tag `EASY CALL: SHE'LL DIE`; on "lived." `SHE LIVED` in gold beside it (never over it) and `AND LIVES`, and **THE DAWN's first step** (the first warm light on the horizon);
  - her walk with a stick along the lower register on "Walked" (the stitched flipbook);
  - the lower border's living dog trotting past a dead lion on "living" (D's border), and the panel's museum label (D's, `SHARED.panels.fall`).

**You own two SHARED heroes everyone builds on** (the critical path):
1. `src/cinema/heroes/wl-stitch.ts`, THE NEEDLEWORK KIT, the medium of the whole film:
   - **the linen**: plain weave at about 20 threads per cm, slubs, flax shives, age tone, sheen; seams between panels, hems, the lining at the edge; the cloth's thickness and its translucency when backlit.
   - **wool thread**: two plies twisted, fuzz, the abrash of hand-dyed lots; and **gilt thread** (metal, specular, couched in pairs with tiny yellow silk stitches).
   - **every stitch the film uses**, laid along any path or across any shape from a **stitch plan** (vector: outlines, fills with a direction, lettering): stem stitch, laid-and-couched work (laid threads, crossing couching threads, the tiny tacking stitches), split stitch, French knots, satin stitch, couched gilt, and cross stitch on even weave.
   - **relief**: each stitch 0.5–1 mm proud, so the raking sun throws its shadow, and the linen dimples at the needle holes.
   - **lettering**: stem-stitched Roman capitals (centre lines from `sh-trails`'s `STROKE_FONT` or `qz-glyph`'s ridges of Fraunces) and cross-stitch capitals, laid out in a box with fit.ts.
   - **the designer's ink**: iron-gall underdrawing feathered into the weave, which draws itself along stroke lists (as `ft-page`).
   - **time-lapse stitching**: a stitch per frame or from a list of word times, with the needle and its tail of thread at the working edge.
   - **unpicking**: threads drawn out in kinked lengths, needle holes left, the ink line returning.
   - **the back** of any stitch plan: knots, ends darned in, travelling threads between motifs.
   - **the stitched flipbook**: one figure plan repeated in steps along a run of cloth.
   - **level of detail**: fibre and ply that read at macro, fading gracefully to an average tone when defocused, moving fast or far.
   - batched for tens of thousands of stitches (instanced thread segments with per-stitch time, colour and seed, or a relief shader driven by the plan: your call, as long as it reads as real at macro under raking light).
   - Colours as display colours (`WL`, through `wd-print`'s `disp`/`unAgx` where they must come out exact). Every amount comes from the caller.
2. `src/cinema/heroes/wl-hall.ts`, THE HALL AND THE DAWN, at real scale (metres):
   - the long gallery: lime-wash, oak floorboards, a picture rail, a bench or two, tall sash windows of old wavy glass along the south wall with their bars, the great east window at the east end, and the morning outside (fields, a river, a town's roofs, the horizon);
   - **THE DAWN's clock** `dawn(t)`: the sun's direction, colour and intensity and the sky's fill from the song time, rising slowly all song with eased steps on the keyed words (v1 "lived.", ch1 "Rise", v3 "here we still can be", alone "You're not alone!", the final chorus, and "And win." when the sun clears the east sill); the sun as the scene's key with shadows (window bars on the cloth and the floor), shafts with dust (`qz-rig`'s `QBeam`, `dust.ts`), no night and no Cherenkov blue;
   - **the hanging**: one long cloth on an oak rail with linen tapes, sagging between them with a slight wave, and the **panel map** (where each panel's stretch hangs, west to east: the title board, Panel 1 1945–52, 2 the war, 3 1962, 4 1972, 5 2023–26 (here the hanging crosses the hall on a beam, so its back can be seen), 6 the procession, 7 live well, then the frame), a slot for each owner's stitch plans, and your generic **chronicle filler** for stretches nobody visits up close;
   - the **sampler**'s place (between two south windows, for D) and the **frame**'s place (before the east window, for E);
   - a **backlit** mode (the sun through the linen, the back's threads showing through as shadow: C's reveal);
   - named framings (the hall wide, along the wall, a panel square-on, macro on a point of the cloth, the east window, the back of Panel 5) as fixed points.

**Publish wl-stitch's API and COMMIT it within your first hour** (stem stitch along a path with relief and fuzz on visible linen, a laid-and-couched fill, a stitched caption and time-lapse stitching are fine first). Then publish wl-hall's (a blocked-out hall, the hanging on its rail with its sag, the sun and `dawn(t)`, the panel map). Then make both superb behind the same API: at macro under raking light it must read as real wool on real linen.

**You use:** B's people (the flight attendant, the airliner and its fuselage, from ≈17.20), D's labels (the title board in the intro, the v1 label) and border (the dog and the lion), and E's frame (silhouetted in the intro). Stand-ins until they land.

**Review times:** intro 2.0, 6.0, 8.5, 11.0, 14.0, 16.5 · v1 17.5, 20.6, 21.9, 24.9, 26.2, 29.7, 32.2, 33.8, 34.9, 35.4, 38.9, 40.6, 44.1, 44.2.

## wl-b · builder B: v2 + ch1 (1952; the war stitched in advance and unpicked; the stitched people)

**Your sections:** **v2** (44.62–71.67 s) and **ch1** (86.94–121.54 s): `src/cinema/songs/life/sections/v2.ts`, `ch1.ts` plus helpers (`sections/v2-panel.ts` exports Panels 1 and 2's stitch plans, the war and the work that replaced it). Your copy.ts banner: `B · V2 + CH1 (builder B)` (next banner starts `C · `). Your EDIT.md heading: `## B · V2 + CH1 (builder B)`.

Key lines. v2 (THE SKEPTIC, `duet`; a gentle band enters at ≈45.0 under the skeptic: bass and a soft pulse, the beat running at ≈70.9 BPM from here):
- "Nineteen fifty-two, the H-bomb lit a second sun on an island shore" 45.46 ("H-bomb" 47.84, "second" 48.76, "shore" 50.40);
- "Anyone could see it coming: a nuclear world war" 52.82 ("war" 57.00);
- "They were right about the fire, right about the fallout, right about the dead" 58.58 ("fire," 59.92, "fallout," 61.20, "dead" 63.74);
- "They were only wrong about one thing: what we'd decide instead" 65.42 ("decide" 69.62).

ch1 (both, `choir`; organ and strings; the pickup "Where there's" lands "life" on the downbeat 87.92; after the held "win" the band stops dead from ≈119.5 to 121.7):
- "Where there's life, there's hope" 87.06;
- "Where there's breath, there's a choice" 90.62;
- "We can un-write a fate already written" 94.26 ("un-write" 94.72, "written" 96.94);
- "If we lift up our voice" 97.64 ("voice" 99.32);
- "Where there's life, there's hope" 100.38;
- "It's not over, it's not done" 103.84;
- "Rise to the occasion, humanity" 107.96 ("Rise" 107.96);
- "And win" 114.18.

Highlights:
- **Panel 1**: `HERE TWO BOMBS END A WAR` (1945, two small stitched bombs); then Bayeux waves, a far island and two suns: on "second" the second one, bigger, in weld and ash wool, its cloud rising; far off on a ship, men shading their eyes: `THESE MEN WONDER AT A SECOND SUN` (the Bayeux comet's caption). Distant, silent, sober; no islanders (they had been moved away).
- **Panel 2: the war stitched in advance**, as people expected: missiles crossing a sea between two coasts' cities, `HERE COMES THE NUCLEAR WAR · AS ANYONE COULD SEE` on "war"; three beats with a tag on each "right": `THE FIRE`, `THE FALLOUT` (grey French knots), `THE DEAD` (small grey figures lying in the lower border, as the Bayeux border keeps its dead). On "decide" a needle lifts the first stitch of WAR.
- **ch1 is the unpicking** (UNPICKING, the film's literal "un-write a fate already written"):
  - time-lapse, many needles: the war's threads drawn out motif by motif, leaving needle holes and the ink line;
  - in their place, stitched, the work that un-wrote it: `HERE THEY TALK FOR FORTY YEARS` (negotiators at a long table), `HERE THEY SIGN`, `HERE THEY COUNT EACH OTHER'S MISSILES`, `HERE A HOTLINE IS STRUNG` (one thread between the two capitals);
  - `HERE THEY UN-WRITE A FATE ALREADY WRITTEN` on "un-write"; hands raised along the lower register on "voice"; `AND THERE WAS NO NUCLEAR WAR` in gold;
  - the panel's label (`SHARED.panels.war.label`, with its AI line), held legible;
  - on "Rise" the pull back along the hall and **THE DAWN's second step** (the sun's first edge, a gold line across the floor); "And win" held, the needle holes catching the new light.
- The war is never shown happening: it's a fate stitched in advance, then unpicked.

**You own one SHARED hero:** `src/cinema/heroes/wl-figures.ts`, THE STITCHED PEOPLE (and their props), as stitch plans for A's kit:
- **figures in the Bayeux idiom**: profile, outlined in stem stitch, filled in laid-and-couched colour, faceless or with a dot eye, hair and clothes in a few wool colours, the far limb in a different colour as the Bayeux does;
- **roles**: a flight attendant (a uniform and cap), observers on a ship's deck, negotiators, signers, inspectors, a teletype operator, naval officers, people at home in their windows, a procession of everyone (moms and dads, soldiers and police officers, children, old people), people bathing children, reading, playing tennis, teaching, singing, at a pub table with pints and darts;
- **poses**: stand, walk, walk with a limp and a stick, point, wonder (shading the eyes, looking up), raise a hand (no), sign, talk across a table, march, sing, play;
- **banderoles**: speech scrolls with fitted stitched text, stitching out from a mouth or a hand on a time you pass;
- **the stitched flipbook** of any figure, in steps along a run of cloth;
- **stitched props** in the same idiom: an airliner (its outline that can part, and its falling fuselage), cloud, sea waves, a ship, a submarine in cutaway, a destroyer, depth charges, a torpedo, missiles, coastal cities, flames, a long table, a teletype, little houses with a window, a ballot box, a pillar box, a tub, a tennis net, a dartboard.

**Publish and COMMIT within your first hour** (a standing and a walking figure, one banderole, the airliner are fine first). A needs the flight attendant and the airliner at ≈17.20, C the officers, the houses and the procession, D the vignettes' people, E the racers on the last panel.

**You use:** A's kit and hall, D's labels and borders. Stand-ins until they land.

**Review times:** v2 45.8, 48.1, 49.2, 50.8, 53.1, 57.4, 60.2, 61.5, 64.0, 65.8, 69.9, 71.4 · ch1 87.4, 91.0, 94.9, 97.4, 99.6, 100.9, 104.3, 108.4, 110.5, 114.7, 117.7, 121.2.

## wl-c · builder C: v3 + alone + ch2 (one "no"; not alone; every voice)

**Your sections:** **v3** (121.54–135.12 s), **alone** (135.12–163.04 s) and **ch2** (163.04–190.88 s): `src/cinema/songs/life/sections/v3.ts`, `alone.ts`, `ch2.ts` plus helpers (`sections/v3-panel.ts`, `alone-panel.ts`, `ch2-panel.ts`). Your copy.ts banner: `C · V3 + ALONE + CH2 (builder C)` (next banner starts `D · `). Your EDIT.md heading: `## C · V3 + ALONE + CH2 (builder C)`.

Key lines. v3 (the narrator, `lead`; the band comes back in with "Cuban" out of the silence; a steady pulse):
- "Cuban Missile Crisis, a sub with a nuke: three officers had to agree" 121.66 ("Crisis," 122.92, "nuke:" 124.88, "three" 125.48, "agree" 127.06);
- "Two said "launch." One said "no." One voice, and here we still can be" 128.46 ("launch." 129.06, "no." 130.76, "here" 132.30, "be" 133.76).

alone (the band drops out from ≈149 to ≈155.5 (the narrator almost alone on "Twenty twenty-six…") and comes back under "Asking"; the choir's "You're not alone!" runs straight into the chorus):
- the skeptic (`duet`): "Wouldn't it be silly if nobody wanted to die" 135.24 ("silly" 136.08, "die" 138.22); "But everybody thought they were alone, so nobody would try?" 141.38 ("alone," 143.20, "try?" 146.58);
- the narrator (`lead`): "Twenty twenty-six: over a thousand building AI signed their names" 148.68 ("thousand" 150.56, "signed" 152.94); "Asking for a way to slow it down. They're worried just the same" 155.56 ("slow" 157.02, "worried" 158.90);
- the choir (`choir`): "You're not alone!" 161.06 ("alone!" 161.86).

ch2 (both with the choir, `choir`; the choir joins; the band drops out from ≈165 to ≈173.8 (voices nearly a cappella) and comes back at "If we lift up our voice"; from here the take runs at ≈71.75 BPM and the aligned grid drifts out of step: key beat motion to the kick/snare onsets), the chorus as in ch1: "Where there's life, there's hope" 163.16, "Where there's breath, there's a choice" 166.68, "We can un-write a fate already written" 170.26, "If we lift up our voice" 173.64 ("voice" 175.28), "Where there's life, there's hope" 176.34, "It's not over, it's not done" 179.72, "Rise to the occasion, humanity" 183.82 ("humanity" 186.96, held), "And win" 189.98 ("win" 190.36).

Highlights:
- **v3, Panel 3** (dated by its label, 27 October 1962):
  - Bayeux sea bands; a destroyer dropping stitched depth charges (ash bursts) on "Crisis,"; below, the submarine in cutaway, its inside in madder-red wool; its torpedo and warhead on "nuke:";
  - three officers, and on "three" `HERE THREE OFFICERS MUST ALL AGREE TO FIRE`;
  - a scroll stitches out from each officer on its word, `LAUNCH`, `LAUNCH` on "launch." and `NO` on "no." as the third raises his hand; **the frame holds on the raised hand**; `AND NOBODY FIRED`;
  - on "here we still can be" the pull back along the hall past every later panel (everything after exists because of it), and **THE DAWN's third step** (a shaft through the first south window).
  - The rule is the hero, not a lone man: the caption and the label say all three had to agree. The officer is a role, "the officer who said no", never named on screen.
- **alone, Panel 5**:
  - the front: a long row of little stitched houses, one person in each window, each with a scroll `IS IT ONLY ME?`, and `HERE EACH THINKS THEY ARE THE ONLY ONE`;
  - on "alone," the camera arcs round the edge of the cloth (here the hanging crosses the hall on a beam) to **the back**: knots, and from every house to the next, travelling threads, **one thread**;
  - the front again: signatures stitched one after another in many colours, faster and faster to a thousand (illegible scribbles, never real names), `HERE OVER A THOUSAND WHO BUILD AI SIGN THEIR NAMES` on "thousand"; the label (the polls, the officials, the letter);
  - on "You're not alone!" **THE DAWN's fourth step: the sun shines through the linen from behind** (A's backlit mode), and every travelling thread shows through the cloth as a shadow joining every house and every signature; `THEY WERE NOT ALONE` in gold on "alone!".
- **ch2, Panel 6, the procession**:
  - in warm daylight the people leave their houses, and a procession of everyone forms (moms and dads, soldiers and police officers, children, old people, the signers): the stitched flipbook walking east as the camera trucks with it;
  - `HERE THEY FIND EACH OTHER`; the scrolls rise on "voice" (`SHARED.panels.voices.banners`), `HERE THEY LIFT UP THEIR VOICE`; the label (voices alone didn't stop nuclear war and won't stop AI, but they make it easier for leaders to act);
  - the procession's head reaches the working edge; the hall wide in morning sun on "Rise to the occasion"; cut on "win".
  - No crowd stunt and no picture made of people (No. 18's medium): a procession in the Bayeux idiom.

**You use:** A's kit and hall (the backlit mode, the beam-crossing back of Panel 5), B's people (officers, the submarine and destroyer, houses, the procession, signers), D's labels and borders. Stand-ins until they land.

**Review times:** v3 122.0, 123.2, 125.2, 125.9, 127.5, 129.4, 131.1, 132.3, 132.7, 134.3, 134.8 · alone 135.5, 136.4, 138.6, 143.5, 147.0, 149.0, 150.9, 153.4, 157.3, 159.3, 162.0, 162.7, 162.7 · ch2 163.5, 167.2, 170.8, 175.6, 176.8, 180.2, 184.3, 186.8, 190.2.

## wl-d · builder D: bridge + prayer (live well; the sampler; the museum labels, the borders)

**Your sections:** **bridge** (190.88–216.72 s) and **prayer** (216.72–240.10 s): `src/cinema/songs/life/sections/bridge.ts`, `prayer.ts` plus helpers (`sections/bridge-panel.ts` exports Panel 7's stitch plans; the sampler is yours). Your copy.ts banner: `D · BRIDGE + PRAYER (builder D)` (next banner starts `E · `). Your EDIT.md heading: `## D · BRIDGE + PRAYER (builder D)`.

Key lines. bridge (THE SKEPTIC, `duet`, with the choir's "Live well!"; drums, a joyful double-time gospel groove from ≈191; the groove stops at ≈214 under "Not huddled, frightened, in the dark"):
- "And when you've spoken up and done all you can do" 191.00 ("spoken" 191.46, "done" 192.38);
- "Live well!" 194.90 ("well!" 195.30);
- "Bathe the children, read the books, play some tennis, teach, and sing" 196.56 ("Bathe" 196.56, "read" 198.24, "play" 199.82, "tennis," 200.50, "teach," 201.14, "sing" 201.96);
- "Laugh with friends across the table, over a pint and a game of darts" 203.22 ("Laugh" 203.22, "pint" 205.92, "darts" 208.66);
- "Let what comes find us doing human things" 209.92 ("human" 212.08);
- "Not huddled, frightened, in the dark" 213.92 ("huddled," 214.20, "dark" 215.84).

prayer (the choir a cappella, `choir`, the band silent from ≈218 to ≈227 and a soft pad from ≈227 under "And may humanity…"; then the narrator, `spoken`, over a held choir chord (≈236.4–239, the band silent); then the key change's full-band hit at ≈239.0, still in your section until 240.10):
- "May we be wrong, all of us who warned" 218.32 ("wrong," 219.10, "warned" 221.28);
- "And shamed for how wrong we were" 222.02;
- "Fade away, forgotten" 226.20 ("Fade" 226.20, "forgotten" 227.94);
- "And may humanity live happily ever after" 229.58 ("happily" 232.20, "after" 233.76);
- "But we will not put our last hope in doing nothing." 236.36 ("not" 236.80, "nothing." 238.52).

Highlights:
- **bridge, Panel 7, in full morning sun:**
  - first, `HERE THEY SPEAK UP, WRITE AND VOTE` (a figure posting a letter, a figure at a ballot box, two talking), its last stitch on "done";
  - "Live well!": `AND THEN THEY LIVE WELL` in gold as the drums go double time;
  - the vignettes, whipping along the cloth on the beat, each stitched in time-lapse as it's sung: `HERE THEY BATHE THE CHILDREN`, `HERE THEY READ`, `HERE THEY PLAY TENNIS` (a rally in the stitched flipbook), `HERE ONE TEACHES`, `HERE THEY SING`, then the pub table, pints and laughing, a dart thudding into a stitched dartboard on "darts";
  - on "Let what comes find us" the pull back along every vignette (among them No. 17's people from the windows: a child doing homework, two people dancing in a kitchen, an old man and his cat), `HERE IT FINDS THEM DOING HUMAN THINGS`;
  - "Not huddled, frightened, in the dark": in the lower border, a huddle of sheep in dark wool in a shadowed stretch, the people walking past in the sun; the label (Lewis, 1948, and the book's gloss: he wasn't saying the danger was unreal). Never fatalism: the speaking and voting come first.
- **prayer, the sampler** (yours, in a glazed frame between two south windows: A's hall gives its place):
  - the a cappella choir, stillness; the verse cross-stitched line by line as it's sung (the alphabet row and a strawberry-vine border already there);
  - on "Fade away, forgotten", years pass in a few seconds: the sun's patch swings across it day after day, its colours bleach to the faded tones, and dust gathers on the glass;
  - the last motif on "happily ever after": a little house with a family and trees; `WROUGHT BY ALL OF US WHO WARNED`; the label ("Its colours have faded in the sun, as its makers hoped");
  - then, on the spoken "But we will not…", snap back to now (the dawn): macro on the last panel's linen (E's frame); on "not" the gold-threaded needle pierces the linen, and on "nothing." the thread is drawn taut: the first stitch of the gold IF. **The key change's full-band hit (≈239.0) lands in your section** (the final starts on the grid's downbeat, 240.10): the gold thread snaps taut on it and the light floods; hand E a frame it can cut from. The lyric is `mode: 'quiet'` while the sampler shows the same words.

**You own two SHARED heroes:**
1. `src/cinema/heroes/wl-label.ts`, THE MUSEUM LABELS: printed card (off-white board, a slight bevelled edge, a soft shadow on the lime-wash), a heading (panel and year) in small caps and the lines in a printed serif (Fraunces) laid out with fit.ts from a `Label` in copy.ts, the last (AI) line set apart; lit by A's dawn; the **title board** at the west end (`SHARED.title`). Every builder places one under each panel they own. A needs the title board in the intro and the v1 label.
2. `src/cinema/heroes/wl-border.ts`, THE BORDERS: the upper and lower borders along the whole hanging, divided by diagonal bars as the Bayeux's are, with beasts and fables in its idiom. They carry:
   - the living dog and the dead lion (A's v1);
   - the dead of the expected war (B's v2);
   - the frightened sheep (yours);
   - the gold dawn thread along the bottom edge toward the frame;
   - small, warm and decorative, one emblem from each of a few earlier songs, which a layperson needn't know (check each against its storyboard): No. 01's ice cube melting, No. 06's nest of stars, No. 12's birds on a wire, No. 14's reactor (cold), No. 17's ladder lying flat on the ground, No. 18's chip inside its observer's ring.
   It gives a stitch plan for any stretch, and E lights it end to end in the final chorus.

**Publish and COMMIT within your first hour** (a label with fitted text on the wall, the title board, a stretch of border with the dog and the lion are fine first).

**You use:** A's kit and hall (the sampler's place, the dawn for the time-lapse of years), B's people (the vignettes), E's frame (the needle on the spoken line). Stand-ins until they land.

**Review times:** bridge 191.3, 192.7, 195.6, 196.9, 198.5, 200.2, 201.4, 202.3, 203.5, 206.2, 208.9, 212.5, 214.5, 216.3, 216.4 · prayer 218.7, 221.8, 222.5, 226.6, 228.7, 232.6, 234.6, 236.9, 238.8, 239.8.

## wl-e · builder E: ai + final + outro (the last panel; the gold IF; the sun over the sill)

**Your sections:** **ai** (71.67–86.94 s), **final** (240.10–280.75 s) and **outro** (280.75–291.57 s): `src/cinema/songs/life/sections/ai.ts`, `final.ts`, `outro.ts` plus helpers. Your copy.ts banner: `E · AI + FINAL + OUTRO (builder E)` (the last block: it ends at end of file). Your EDIT.md heading: `## E · AI + FINAL + OUTRO (builder E)` (next heading: `## Release (director)`).

Key lines. ai (the narrator, `lead`):
- "Now they race to build AI smarter than us. Build it, and we die" 71.80 ("race" 72.64, "AI" 73.76, "Build" 75.86, "die" 77.52);
- "But nobody's built it yet, and we still get to decide" 79.16 ("built" 80.66, "yet," 81.48, "decide" 83.88).

final (both with the full choir, `choir`; the key change and full band, brass and the whole choir; the band drops out from ≈244 to ≈250.5 (voices alone), thins under the long "humanity" (≈264–271), a breath of silence (≈271–272.3), then "And win!" held to ≈276 over the band):
- "Where there's life, there's hope!" 241.86;
- "Where there's breath, there's a choice!" 244.92;
- "We can un-write a fate already written" 249.06;
- "If we lift up our voice!" 252.50 ("voice!" 254.58);
- "Where there's life, there's hope!" 255.24;
- "It's not over, it's not done!" 258.58;
- "Rise to the occasion, humanity" 262.72 ("Rise" 262.72, "humanity" 266.04);
- "And win!" 272.40 ("win!" 273.38, held).

outro (the narrator, whispered, `whisper`): "And win." 280.92; a single soft piano chord under the whisper, piano ringing on to the end at 291.57.

Highlights:
- **ai, the first look at the last panel** (cut east from B's v2), on its slate frame before the great east window, still in grey light:
  - the designer's ink plan: half-stitched figures racing on horseback toward a vast shape only drawn in ink, labelled `IT`; `HERE THEY RACE TO BUILD AN AI SMARTER THAN US` in ink on "race"; on "Build it" the inked thesis across the top, `IF ANYONE BUILDS IT, EVERYONE DIES`;
  - "But nobody's built it yet": macro on `IT`, only ink, not one stitch; the label (`SHARED.panels.last.label`);
  - on "decide" the needle threaded with gold, parked in the linen beside the IF. Hold.
- **final, full morning**:
  - the wide of the hall in sun on the key change, every panel lit, the borders' gold thread shining end to end (D's border);
  - the gold IF couched in time-lapse on "breath, there's a choice";
  - the 1952 needle holes in full sun on "un-write" (a callback to B's), then the inked race;
  - every stitched person along the chronicle raising a hand, panel after panel, on "lift up our voice!";
  - the borders' callbacks lit in the sun;
  - on "It's not over, it's not done!" the thesis stitched in walnut wool, letter by letter, `IF ANYONE BUILDS IT, EVERYONE DIES`, never struck through, the `IT` still only ink;
  - on "Rise to the occasion, humanity" **the sun rises in the east window behind the frame**: the linen glows, the gold IF finished and blazing, the stitched sun on the panel's horizon lining up with the real one;
  - on "And win!" the camera rises off the frame, `THE REST IS NOT STITCHED YET`.
- **outro**: "And win." whispered over one piano chord; **the sun clears the sill**; the needle rests in the linen with its gold tail; then **the end card** (`SHARED.endCard`, with `act`), legible for at least 4.5 s to the last frame (291.57). No credits. Don't end dark.

**You own one SHARED hero:** `src/cinema/heroes/wl-frame.ts`, THE LAST PANEL:
- the embroiderer's slate frame (two oak rollers and two stretchers, pegs, the linen laced to them, the hanging's cloth wound onto the near roller) on trestles before the east window (A's hall gives its place);
- the unfinished panel: the inked plan (the race and the inked `IT`, drawn as ink that can draw itself), the thesis (inked, then stitched in walnut wool from a time you pass), the IF in couched gilt (stitched from a time you pass), the stitched sun on the panel's horizon;
- the parked needle and its gold tail (pierce and pull on times you pass: D's spoken line);
- the tools on the trestle: a pin cushion, stork scissors, a thimble, skeins in a basket, a spool of gilt;
- backlit by the window (the linen's translucency);
- framings (the frame from the hall, square-on, macro on IT, on the IF, the needle, the last shot).

**Publish and COMMIT within your first hour** (the frame with linen, an inked IT and thesis, a parked needle are fine first). A shows it in the intro, D on the spoken line.

**You use:** A's kit and hall (the dawn's last steps are yours to light: "Rise" and "And win."), B's people (the racers), D's labels and borders. Stand-ins until they land.

**Review times:** ai 72.1, 72.9, 74.2, 76.2, 77.9, 81.0, 82.0, 84.2, 86.6 · final 242.2, 245.4, 249.6, 254.9, 255.7, 259.1, 263.0, 266.5, 267.7, 273.9, 277.4 · outro 281.2, 283.4, 286.6, 289.6, 291.5.
