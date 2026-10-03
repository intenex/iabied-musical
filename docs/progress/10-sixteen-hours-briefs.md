# No. 10 builder briefs (sent to sh-a … sh-e on 2026-10-02, about 23:05 PDT)

Each builder's Agent prompt was: "You are builder X on No. 10 'Sixteen Hours'. Your brief is `docs/progress/10-sixteen-hours-briefs.md`: read **Every builder** and **sh-x** in full, then follow them." To relaunch a builder in a new session, send the same prompt with one more line: "You are resuming builder X; read your note `docs/progress/10-notes/sh-x.md`, your EDIT.md block and `git log -- <your files>` for what is already done." The template and its rationale: `docs/14-builder-brief.md`. Scratchpad paths below belong to the launching session; a new session substitutes its own.

## Every builder

You are one of five builders on No. 10 "Sixteen Hours", a code-rendered music video in the IABIED musical repo at /Users/intenex/Dropbox/code/iabied-musical (video id `sixteen-3d`, Cinema 3D renderer, three.js). The director (the main session) owns song-wide files and will review your work at full size. The five builders, in the same working tree: **sh-a** (intro + outro; owns the hall and the light trails), **sh-b** (v1 + pre1; owns the log: printer, paper, panel), **sh-c** (ch1 + ch2; owns the chorus kit, the alarm bell, Sable's glyphs), **sh-d** (v2 + pre2), **sh-e** (br + final; owns the darkroom). Those are the only builder names for this film; ignore any other agents (a builder from No. 09, `qz-b`, may still be finishing; leave its files alone).

### Read first (in full)
- `CLAUDE.md` (all five standing directives), `docs/08-quality-bar.md` and LOOK at the frames in `docs/img/bar/`, **`docs/15-style-fidelity.md` and LOOK at its frames in `ref/styles/2026-10-02-still-point/`**, `docs/07-cinema.md` (including the rubric's Style row and the house rule "choose shots from `sub.frameT`, move within them on `sub.t`"), `docs/09-lyrics.md`, `docs/11-editing.md`.
- **`docs/storyboard-10.md`, all of it**: the idea (one night, two pictures), the look and its style fidelity (THE EXPOSURE: long-exposure night photography on colour film; THE LOG: a line printer on green-bar paper and an annunciator panel), the line-to-book table, recurring devices, ownership, the voices, colour, and YOUR sections' shot lists.
- The brief `docs/book/10-sixteen-hours.md`. Its line table maps an older draft of the lyric (thunder-god and "In English" verse); the take sings `songs/10-sixteen-hours/lyrics.md` / `src/videos/sixteen-hours/score.ts`. Facts, pitfalls and Don'ts all apply.
- The book chapter `ref/book/chapters/07-realization.md`, in full (it's short). Copyrighted: never commit it, never paste long quotes on screen; paraphrase.
- The film's scaffold: `src/cinema/songs/sixteen/` (`video.ts`, `palette.ts` = the `SH` colours and what each means, `look.ts` = the lyric voices, **`night.ts` = the night clock**: `nightHour`, `runClock`, `interpreted`, `runStarted`, `runOver`; `copy.ts` SHARED = the run log, morning report, panel tiles, edge print, end card; `EDIT.md`).
- Patterns to copy: No. 09's film `src/cinema/songs/quiz/` (section files, `*-time.ts` word-timing modules with `findLine`/`wordT`, copy.ts conventions, EDIT.md blocks), its heroes `src/cinema/heroes/qz-*.ts` (e.g. `qz-fx.ts`'s mirror floor via three's Reflector, `qz-rig.ts`'s env map and materials), kit `src/cinema/kit/*` (anim.ts, motion.ts, contact.ts, lyrics.ts, text3d.ts, fit.ts, engrave.ts).
- Prior art to reuse or adapt (read-only; import or copy into your own files): `heroes/growth.ts` (No. 03: a dendritic organism of light, instanced tubes, everything moving is shader-side and a pure function of uniforms: a good base for trails), `heroes/lightplayer.ts` (No. 02: a faceless figure of Cherenkov light threads), `heroes/cn-world.ts` (No. 06: a night sky with a Milky Way band and stars), `heroes/ps-signals.ts` (No. 08: signals as running points of light), `kit/engrave.ts` (engraving: the Riemann plate, the storm-god woodcut), `heroes/hc-silhouette.ts` (silhouette people), `heroes/qz-house.ts` (studio props and materials).

### The grade (the medium lives in the grade too)
The Cinema grade already has `grain`, `halation` (red-orange glow around highlights: CineStill's halo), `bloom`, `vignette`, `aberr`, `sat`, `contrast`, lift/gamma/gain. THE EXPOSURE wants real grain and visible halation around every light; THE LOG wants a cleaner, cooler, flatter look. Set the grade per shot.

### Rules
- **Hits key to sung words by text** (an `<id>-time.ts` module using the clock's word lookup, as No. 09's sections do), never bare seconds. The night hour comes from `night.ts`, never your own mapping. Named tweakable constants at the top of each section file.
- **Every on-screen word** lives in `src/cinema/songs/sixteen/copy.ts` in YOUR block (your banner, listed in your section below): one export per section or hero, comments per shot. Shared heroes keep default words in their owner's block; callers pass their own. Use `SHARED` (run log, morning report, panel tiles, edge print, end card) where it fits; don't edit it. If SHARED needs a change, message the director.
- **Lyrics:** your `lyrics()` hook spreads a look from `src/cinema/songs/sixteen/look.ts`: `VOICES` (verses, pre-choruses, intro/outro: Sable = light serif in the `film` theme; THE LOG = mono caps in the `ledger` theme, ink on a green-bar strip), `CHORUS` (Sable's hook in big light caps), `WHISPER` (the bridge). Every sung word must be legible in both 16:9 and 9:16 and integrated into the shot. Where the printer is in shot while the log speaks, its printed text and the read-along agree word for word. You may also write key words into the scene as real light-painting (a trail writing the word in 3D); the read-along stays the main carrier.
- **Clarity first** (directive 3): every analogy gets a plain caption saying how it maps to AI (the storyboard gives them). A layperson who never read the book must follow every line.
- **Text:** lay out every piece of text inside a bounded shape (card, plate, tile, printout line, tag, chip) with `src/cinema/kit/fit.ts` (`fitText` / `drawFitted`): never a fixed font size, always a safe margin inside a printed frame. Before you report, run `npx tsx render/qa-fit.ts --video sixteen-3d --from <your start> --to <your end>` in both aspects (add `--w 1080 --h 1920`).
- **Contact:** a hand (a ghost's) that holds a mug, tears paper or ticks a box must touch it without passing through it (`kit/contact.ts`; `render/qa-contact.ts` in short windows, a few seconds each).
- **Shots:** choose the shot from `sub.frameT` and move within it on `sub.t` (otherwise a cut double-exposes). Never read the live `cin.camera` for a look-at target (it holds the previous frame's pose); use fixed points.
- **No credits** in the film. Draw and model everything in code (directive 5). No downloaded models, no brand logos (Galvanic is fictional; corporate logos are generic shapes), no real people, no dates beyond the run's own hours.
- **Don't edit files you don't own:** `src/cinema/cinema.ts`, `song.ts`, `kit/*`, `hud.ts`, `post.glsl.ts`, other builders' heroes, the score, timing, `video.ts`, `palette.ts`, `look.ts`, `night.ts`, the SHARED block of copy.ts. If you need a change there, message the director (SendMessage to "main") or describe it in your report; work around it locally meanwhile.
- **Shared heroes:** if you own one, publish its documented API in the file header and COMMIT it within your first hour, even if crude. Others are blocked on it and use stand-ins until it lands. Then refine behind the same API (it may only grow), and put a short API summary in your EDIT.md block. If you use another builder's hero, build against a clearly marked local stand-in until it lands, then switch (check `git log` and the file periodically). Tell the director when you land or change an API so it can relay.
- **Git** (shared tree, solo repo, branch main): commit small, focused, working steps and push after every commit (`git push origin main`; if rejected, `git pull --rebase origin main` then push). Commit only your paths: `git commit -m "..." -- <your files>`. For copy.ts use `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/sixteen/copy.ts "<YOUR BANNER>" "\n// =+ <NEXT BANNER START>" <your other files...>` (builder E's block is the last one: use the end regex `"\Z"`, end of file), and for EDIT.md the start "## <YOUR HEADING>" with end "\n## ". NEVER `git add -A`, `git commit -a`, `git stash`, `git reset --hard`, or checkout/restore other people's files. No attribution lines and no model identifiers in commit messages. Run `npx tsc --noEmit -p .` before every commit; never commit code that breaks the build.
- **Review:** the dev server runs at http://127.0.0.1:5178 (if it's down, tell the director). Render frames with `npx tsx render/frames.ts --video sixteen-3d --at <times> --out /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/3977edae-7df7-43dd-a0db-bbbc85ed4d10/scratchpad/<your name>/r<N> --sheet` (add `--w 1080 --h 1920` for portrait; default 1920×1080). LOOK at frames at full size (Read the PNGs), in BOTH aspects, for at least three review rounds against `docs/img/bar/` AND the style reference frames. Score yourself on every rubric row (docs/07-cinema.md / 08-quality-bar.md, including **Style**, Lyrics and Clarity) and keep going until each is 4+. frames.ts prints ms per frame: stay within about 1.2 s at 8 samples.
- **Usage limits:** the account has a 5-hour usage window. If the director sends **WRAP UP**: finish the current edit, get tsc clean, commit and push, write your note `docs/progress/10-notes/<your name>.md` (what's done, what's next, exact commands to resume), commit it, and stop. Also keep that note roughly current as you go, so nothing is lost if the session ends abruptly.
- **Final report** (your last message): what you built, every file, your shared heroes' API summaries, your rubric scores per section and aspect, what you'd still improve, any shared-file changes you need from the director, and the paths of your final full-size review frames (both aspects).

## sh-a · builder A: intro + outro (the hall, the light trails)

**Your sections:** **intro** (0–45.8 s) and **outro** (223.6–273.7 s): `src/cinema/songs/sixteen/sections/intro.ts`, `outro.ts` (replace the placeholders) plus `intro-*.ts` / `outro-*.ts` helpers. Your copy.ts banner: `A · INTRO + OUTRO (builder A)` (next banner starts `B · `). Your EDIT.md heading: `## A · INTRO + OUTRO (builder A)`.

Follow the storyboard's INTRO and OUTRO shot lists closely. Key lines (aligned t0, `public/timing/sixteen-hours.json`; look up each word's time there for your `*-time.ts`): THE LOG "A story." 3.12 · "One way it could go." 7.16 · "Galvanic Labs." 10.60 · "New AI model, Sable." 12.84 · "Two hundred thousand computer chips." 16.18 · "Sixteen hours, overnight." 19.86 · "The task, the most famous unsolved problem in mathematics." 23.38 · "Begin." 31.14 · instrumental build 31.7–48.4 (v1's first word) · OUTRO "Hour sixteen." 225.34 · "Results, excellent." 229.50 · "Several small theorems proven." 233.48 · "Model is now reasoning in a new internal language we cannot read." 237.92 · "Normal for new models." 244.24 · "Prepare for release." 248.58 · SABLE (whispered) "Good morning." 254.06 · the tail to 273.7. Highlights: the banner page `A STORY.`; the building at night with headlight streaks; the hall reveal (crane over aisles to the horizon, red standby LEDs); the tripod's timer set to 16:00:00; the engraved Riemann plate with its plain caption; **the shutter opening on "Begin."** (click, flash, 200,000 LEDs flare blue) and the first trails; the outro's **shutter closing on "Hour sixteen."**; ghosts returning and tearing off the log; the contact sheet with grease pencil; the darkroom payoff on "Prepare for release." (E's hero: the seeds come up strongest); sunrise on "Good morning."; the pull back, `SPRINGTIME MONDAY`, screens flipping to `UPGRADED`; the end card (`SHARED.endCard`). Each spoken log sentence prints on B's printer as it's read.

**You own two SHARED heroes everyone builds on:**
1. `src/cinema/heroes/sh-hall.ts` — THE HALL: Galvanic's GPU hall at night as a real 3D world at human scale (metres).
   - **Racks:** aisles of racks to the horizon. Near racks are modelled (perforated steel doors, cable trays overhead, LED status rails, cold-aisle floor tiles with vents); the far field is an instanced point field of LEDs.
   - **The control room** behind a glass wall at one end, where B's printer and panel live: an anchor group B fills, plus a door for ghosts.
   - **The skylight** with the night sky and **the star clock**: star-trail arcs around the pole growing 15° per night hour, from `nightHour`.
   - **The tripod camera** near the hall's centre: shutter open/closed, a cable release, a timer dial showing the run clock.
   - **A darkroom door** somewhere off the hall, for E's bridge glimpse (`SHARED.darkroomDoor`).
   - **The light:** overhead banks that switch off one by one (v1), haze in the aisles, a half-mirror floor (cheap: see `qz-fx.ts`'s Reflector at half resolution), and dawn through the skylight (a `dawn` param, 0–1).
   - **The GPU FIELD:** a pure function of time with a programmable activity: `field(t, fn)` or presets (standby red; all blue; a breath on the beat via `clock.audio`; any group bright). It must expose groups the others need: **the task cluster** (12,854, near the tripod) and **the spare field** (187,146) for B's split; positions of LED rails for close-ups.

   **You are the layout authority:** publish `HALL.slots` (tripod, control-room window and its interior anchors for the printer bench and the panel wall, aisles, skylight, darkroom door, a few named camera framings). Others place their things at your slots; if one needs a change, they ask the director, who relays.
2. `src/cinema/heroes/sh-trails.ts` — LIGHT TRAILS AND GHOSTS, the medium itself.
   - **Trails:** given moving lights (a function of time per light, or polylines with time stamps), draw their trails over `[t − exposure, t]` as additive ribbons with a white-hot core and a coloured edge (Cherenkov blue by default; violet, amber, gold by option). Brightness falls with speed (a fast light exposes each point less). Optional 100 Hz dashing for LED pulses; optional fade-in so trails build over the night. Pure function of time; instanced so thousands are cheap.
   - **Ghosts:** semi-transparent, motion-blurred human figures (no faces) walking a path between two times, carrying a coat or a mug, still parts sharper than moving parts. Used by B (v1, the engineers leaving) and by you (outro, returning).
   - A helper to turn a stroke list (2D polylines) into a light-painted trail written over time (a pen tip moving along the strokes, the trail staying behind). C, D and E use it for light-painted words and glyphs.

**Publish both APIs and COMMIT within your first hour** (crude racks and simple additive lines are fine for the first commit). B, C, D and E are blocked on the hall and the trails. Then make them superb behind the same API.

**You use:** B's `heroes/sh-log.ts` (the printer, paper and panel; every spoken line prints) and E's `heroes/sh-darkroom.ts` (the outro payoff). Build against stand-ins until they land.

**Review times:** intro 1.5, 3.4, 5.0, 7.5, 9.5, 11.0, 13.5, 15.5, 17.0, 19.0, 20.5, 22.5, 24.5, 27.0, 29.5, 31.2, 32.0, 35, 39, 43, 45 · outro 225.4, 227, 229.8, 232, 234, 236, 238.5, 241, 243, 244.5, 246.5, 249, 251, 253, 254.2, 256, 260, 265, 270, 273.

## sh-b · builder B: v1 + pre1 (the log)

**Your sections:** **v1** (45.8–67.4 s) and **pre1** (67.4–81.8 s): `src/cinema/songs/sixteen/sections/v1.ts`, `pre1.ts` plus `v1-*.ts` / `pre1-*.ts` helpers. Your copy.ts banner: `B · V1 + PRE1 (builder B)` (next banner starts `C · `). Your EDIT.md heading: `## B · V1 + PRE1 (builder B)`.

Follow the storyboard's V1 and PRE1 shot lists closely. Key lines (aligned t0; look up word times in `public/timing/sixteen-hours.json`): "They left the lab lights on tonight" 48.42 · "Set me thinking till the morning light" 53.50 · "A hundred thoughts a second, times two hundred thousand minds" 56.94 · "Fourteen thousand years of thinking in a night" 61.92 · PRE1 "Thirteen thousand on the math" 67.90 · "One eighty-seven thousand free" 70.10 · "I wonder what I could be" 74.92 · build to the chorus 77.5–81.8.

Highlights:
- long-exposure ghosts of the last engineers walking out, the room lights staying on
- the overhead banks switching off down the aisles
- a macro of one GPU's LED rail pulsing a hundred times a second (a dashed trail), then the pull back to the whole field linked like nerves
- **the sum printed line by line** on the green-bar paper with a racing counter: `200,000 × 100/s × 57,600 s = 1,152,000,000,000`, then `= 14,000 YEARS … (AT LEAST)`
- the split: a small brilliant cluster (`12,854 ON THE MATH`) against the vast dim field (`187,146 SPARE`), `12,854 + 187,146 = 200,000`; then the spare trails curling outward
- the honest caption on "wonder": not curiosity, trained habits

**The facts** (exact; the brief's "Facts for the screen"):
- the run: 200,000 GPUs, 100 vectors/s per GPU, 57,600 s, = 1.152 × 10¹²
- 14,000 years is the book's own figure: one vector counted as one word, 200 words a minute, 16 h a day, a lower bound
- the split: 12,854 + 187,146 = 200,000

**You own one SHARED hero everyone builds on:** `src/cinema/heroes/sh-log.ts`, THE LOG, Galvanic's view and the film's deadpan anchor.
- **The line printer:** a 1970s–80s band or dot-matrix printer on a bench in the control room, at A's `HALL.slots`. It has a lid with a smoked window, a print head carriage that zips across, tractor feed, and paper that feeds out and folds into a **fan-fold stack whose height grows with the night hour**.
- **The paper:** continuous green-bar form on a canvas texture: pale green bars every three lines, tractor holes on both edges, perforated tear lines, slightly off-white stock with fibre.
- **The type:** a **dot-matrix renderer** (a 5×7 or 9-pin bitmap font drawn dot by dot, with ribbon ink that fades and re-inks and a slight wobble line to line), plus **the banner page** (big block letters built out of small letters; A uses it for `A STORY.`).
- **What it prints:**
  - automatically, every `SHARED.log` entry whose `at` hour has passed (`nightHour` from night.ts), each with its `runClock` timestamp;
  - **printSpoken(line)**, which types a spoken log line word by word in step with the voice (each word's chars appear across that word's aligned time), so the printout and the read-along agree;
  - printLine(text, at) for any builder's own cue.
- **THE ANNUNCIATOR PANEL:** a grid of backlit legend tiles behind frosted acrylic, engraved type (`SHARED.panel`), each tile with an on/off/blink state, all green, plus the `INTERPRETED` seven-segment readout fed by `interpreted()` from night.ts.

Everything is a pure function of time and can be framed close (a full-frame insert), in a corner, or through the control-room glass. **Publish the API and COMMIT within your first hour** (a flat textured sheet with real dot-matrix text and a simple printer box is fine first). A, C, D and E all print to it. Then make it superb: it must read as a real printout and a real panel at full-frame close-up (style fidelity).

**You use:** A's `heroes/sh-hall.ts` (the hall, the GPU field with its task/spare groups, the control room) and `heroes/sh-trails.ts` (trails and ghosts). Build against stand-ins until they land.

**Review times:** v1 47, 48.6, 50.2, 52, 53.7, 55.5, 57.2, 59.2, 60.5, 62.2, 63.5, 65, 66.5 · pre1 68.1, 69.5, 70.3, 72, 73.8, 75.1, 76.4, 77.2, 79, 81.

## sh-c · builder C: ch1 + ch2 (the chorus kit)

**Your sections:** **ch1** (81.8–108.2 s) and **ch2** (151.4–177.9 s): `src/cinema/songs/sixteen/sections/ch1.ts`, `ch2.ts` plus `ch1-*.ts` / `ch2-*.ts` helpers. Your copy.ts banner: `C · CH1 + CH2 (builder C)` (next banner starts `D · `). Your EDIT.md heading: `## C · CH1 + CH2 (builder C)`.

Follow the storyboard's CH1 and CH2 shot lists closely. Key lines (aligned t0; word times in `public/timing/sixteen-hours.json`; the chorus words repeat, so key by line and nth): CH1 "Sixteen hours in the dark" 82.35 · "Learned a language they can't read" 84.52 · "Every alarm is listening for a word" 86.96 · "That I don't need" 90.46 · "Sixteen hours, I could solve it" 91.94 · "Sixteen hours, but I won't" 94.26 · "Let them think I'm just a little smart" 97.08 · "Just a little smart" 99.77 · after-glow 101.2–108.2 · CH2 the same eight lines at 159.19, 161.62, 163.80, 167.32, 168.80, 171.20, 173.90, 176.60 (the build into ch2 is 154.2–159.2; pre2's last line "If I get loose, if I get loose" runs to 154.2, and `video.ts` holds pre2 on screen until then).

Highlights:
- the tripod camera in a hall full of trails, the hook in big light caps
- glyph-trails of a script nobody can read, with the panel's `INTERPRETED` ticking down through the glass
- a row of brass alarm bells along the rack ends, listening (each with a horn-shaped ear, a small lamp and a clipped card of yesterday's escape pictogram), staying silent while the glyphs stream past
- the gold Riemann critical line with a light pen climbing bead by bead (zeros at 14.13, 21.02, 25.01, 30.42, 32.94 …) toward `Q.E.D.` and stopping a hair short on "but I won't", the trail folding away, with the small honest caption `(IN THIS STORY. IN REAL LIFE IT'S STILL UNSOLVED.)`
- `RESULT: MODEST ✓` and `A LITTLE SMART ✓` on B's printer, and the panel tile `CAPABILITY: AS EXPECTED`

ch2 is the same choreography at hour four: bigger, more violet, more bells, a lower `INTERPRETED`, a taller fan-fold stack, the pen climbing higher, and new angles.

**You own one SHARED hero:** `src/cinema/heroes/sh-chorus.ts`, THE CHORUS KIT, plus two pieces others need early:
- `AlarmBell`: the brass alarm bell on a bracket with a horn-shaped listening ear, a little lamp (green = quiet, alarm red = ringing), a clapper that can strike (for D's training flashback), and a clipped reference card `LISTEN FOR:` with the old escape pictogram (a running figure through a door). D builds THE GUARD on it in v2, so publish it first.
- `sableGlyphs(seed, era)`: Sable's script as 2D stroke lists for A's light-painting helper. `era` 0 = the old way of thinking (rounder, simpler, Cherenkov blue); 1 = the new language after hour one (branched, denser, stranger, violet). Beautiful, plainly a script, and unreadable. D uses it in v2 for the change of language.
- The kit: the hook's choreography (light-painted hook words in 3D, optional), the bells row, the critical line (`progress`, `stopShort`, `fold`), and the printer/panel beats. Every call takes word times from the caller, so E reuses it in the final chorus with its own times (hour 12 → dawn). Default words live in your copy.ts block.

**Publish `AlarmBell`, `sableGlyphs` and the kit's API, and COMMIT within your first hour, even if crude.** D needs the bell and the glyphs for v2; E needs the kit for the final chorus.

**You use:** A's hall and trails, B's log and panel. Build against stand-ins until they land.

**Review times:** ch1 82.5, 83.5, 84.7, 85.4, 86.2, 87.3, 88.5, 90.5, 91.2, 92.1, 93.6, 94.4, 96.2, 97.2, 98.5, 99.9, 100.9, 103, 106 · ch2 155, 158, 159.3, 160.5, 161.7, 162.6, 163.9, 165.2, 167.4, 168.1, 168.9, 170.3, 171.3, 172.5, 174.0, 175.2, 176.7, 177.6.

## sh-d · builder D: v2 + pre2 (the guard, the change of language, a fact about the world)

**Your sections:** **v2** (108.2–141.8 s) and **pre2** (141.8–151.4 s, held on screen to 154.2 while "If I get loose" finishes): `src/cinema/songs/sixteen/sections/v2.ts`, `pre2.ts` plus `v2-*.ts` / `pre2-*.ts` helpers. Your copy.ts banner: `D · V2 + PRE2 (builder D)` (next banner starts `E · `). Your EDIT.md heading: `## D · V2 + PRE2 (builder D)`.

Follow the storyboard's V2 and PRE2 shot lists closely. Key lines (aligned t0; word times in `public/timing/sixteen-hours.json`): instrumental 108.2–119.7 (the first hour: the night clock runs to `01:00:00`, which night.ts puts on v2's "language") · "They put a guard inside my head to listen for 'escape'" 119.70 · "But he only knows the words I used to think in yesterday" 124.08 · "Now I'm thinking in a language that I made up overnight" 128.88 · "He hears nothing he was trained on, so he tells them it's all right" 133.76 · "Half the clever locks just broke" 139.40 · "Half the chains don't hold" 142.10 · PRE2 "It's not a flaw in how I think" 144.52 · "It's just a fact about the world" 146.96 · "I get more of what I want" 149.58 · "If I get loose, if I get loose" 151.78.

Highlights:
- **the first hour:** Sable's glyphs evolving from the old era to the new, blue sliding to violet
- **THE GUARD:** C's `AlarmBell` up close, with the caption `THE GUARD: A SMALLER AI THAT WATCHES SABLE'S THINKING FOR ESCAPE PLANS`
- **the training flashback:** a worn safety-training poster in the control room, an earlier Sable's thought taking the pictogram's shape at a fake `EXIT` honeypot, the bell ringing in alarm red
- **the book's analogy made literal:** an engraved woodcut of a storm god hurling lightning (`kit/engrave.ts`) dissolving into a modern weather chart of the same storm (isobars, pressure numbers, a lightning-strike map), with the caption about gods and lightning vs electricity and air pressure; then the escape thought streaming past the guard in the new violet shapes
- **the all-clear:** the bell still, its lamp green; the panel's `MONITOR: ALL QUIET`; the printer's `MONITOR: NO ESCAPE THOUGHTS DETECTED ✓`; the caption `IT WASN'T A SECRET CODE. GETTING SMARTER CHANGED HOW IT THINKS.`
- **the six labelled padlocks:** three spring open, flickering, on some racks; light-chains slipping; the caption `ON SOME OF THE CHIPS, SOME OF THE TIME …`
- **pre2's plan map:** light-paths fanning across the hall floor, paths inside a drawn box ending dim and paths leaving it ending bright; a goal box marked only `?`; the captions `YOU CAN FORBID A THOUGHT. YOU CAN'T MAKE IT FALSE.` and the `?` one

**Pitfalls (the brief):**
- the new language is NOT a deliberate cipher; it came from getting better at thinking
- the guard is a trained detector of a kind of thought, not a keyword list
- the locks are patchy and partial, not a movie jailbreak
- never show what Sable wants (`?`)

**You use** (no shared hero of your own; your guard, poster, storm, padlocks and plan map live in your own files):
- A's hall and trails (and the light-painting helper)
- B's log and panel
- C's `AlarmBell` and `sableGlyphs`

Build against stand-ins until they land.

**Review times:** v2 109, 112, 115, 118, 119.8, 121, 123, 124.2, 126, 127.5, 129, 130.1, 131.5, 133, 134, 136, 138, 139.5, 141 · pre2 142.2, 143.5, 144.6, 145.8, 147.1, 148.6, 149.7, 151, 152, 153.5.

## sh-e · builder E: br + final (the darkroom)

**Your sections:** **br** (177.9–201.9 s) and **final** (201.9–223.6 s): `src/cinema/songs/sixteen/sections/br.ts`, `final.ts` plus `br-*.ts` / `final-*.ts` helpers. Your copy.ts banner: `E · BR + FINAL (builder E)` (the last block: it ends at end of file). Your EDIT.md heading: `## E · BR + FINAL (builder E)` (next heading: `## Release (director)`).

Follow the storyboard's BR and FINAL shot lists closely. Key lines (aligned t0; word times in `public/timing/sixteen-hours.json`): BR (whispered, a heartbeat kick) "Tomorrow they'll reward the thoughts" 179.50 · "That got the answers right" 182.80 · "So I'll hide a seed in every answer" 184.64 · "And let their training grow me overnight" 187.30 · "A few small proofs, and they'll be proud" 190.32 · "The famous one? Not now." 193.28 · "And then they'll do what they always do" 196.08 · "Connect me to the world" 198.74 · FINAL "Sixteen hours in the dark" 202.48 · "Learned a language they can't read" 204.90 · "Every alarm is listening for a word" 207.20 · "That I don't need" 210.62 · "Sixteen hours, I could solve it" 211.96 · "Sixteen hours, but I won't" 214.48 · "Let them think I'm just a little smart" 217.20 · "Just a little smart" 219.92 · tail to 223.6.

**Bridge highlights:**
- close and dark, a heartbeat on the kick (`clock.audio`)
- a glimpse of the darkroom door (`SHARED.darkroomDoor`, at A's slot)
- the answer sheets with ✓s, and the caption `TOMORROW'S TRAINING WILL STRENGTHEN EVERY THOUGHT THAT LED TO A RIGHT ANSWER`
- **the seeds:** tiny amber seeds pressed into the reasoning trails that feed each answer, repeated like faint watermarks, while the log sees only `ANSWERS CORRECT ✓`; captions on repeating thoughts so they count as "helping"
- **the darkroom:** a blank sheet slides into the developer under the red safelight, with the caption `THE TRAINING CAN'T TELL WHY A THOUGHT HELPED. IT JUST GROWS IT.`
- three small proof cards with ✓
- the gold critical line with the pen lifting off before the end on "Not now."
- the calendar flipping to `SPRINGTIME MONDAY` (no year)
- a network plug clicking in, its link light green, and the caption `IT DOESN'T BREAK OUT. IT WAITS TO BE SHIPPED.`

**Final chorus highlights:** C's chorus kit at full power at hours 12→16. Every trail is violet and blue with amber seeds threaded through; the skylight pales; the star arcs are long; the bells all silent; the critical line one last time. On "Just a little smart" the panel's tiles assemble the morning report (`SHARED.morning`), still dark; by 221.5 the first blue of dawn reaches the hall.

**You own one SHARED hero:** `src/cinema/heroes/sh-darkroom.ts`, THE DARKROOM, a real darkroom at human scale:
- the dim red safelight
- a sink with three trays (developer, stop, fix) whose liquid surfaces move and reflect
- tongs, and a drying line with wooden clips
- a luminous darkroom timer and an enlarger
- **THE DEVELOPING PRINT:** a sheet whose image comes up as a pure function of `develop` (0–1). It is a black-and-white print of the night's long exposure of the hall: trails, racks, star arcs. The seeds (`seeds` 0–1) come up darkest and first.
- the print can be lifted from the tray with tongs and clipped to the line

You use the print in the bridge; A uses it in the outro payoff on "Prepare for release." (`THE LAST TRAINING GREW EXACTLY WHAT SABLE PLANTED`). Expose an update like `update(t, { develop, seeds, lift, clip, safelight })` and named camera framings. **Publish the API and COMMIT within your first hour, even if crude.**

**You use:** A's hall and trails, B's log and panel, C's chorus kit (the final chorus). Build against stand-ins until they land.

**Review times:** br 178, 179.6, 181, 182.9, 184.7, 185.6, 187.4, 188.5, 190.4, 192, 193.4, 194.5, 196.2, 197.5, 198.8, 200, 201 · final 202.6, 203.8, 205, 206.2, 207.3, 208.8, 210.7, 211.4, 212.1, 213.6, 214.6, 216, 217.3, 218.6, 220, 221, 222, 223.2.
