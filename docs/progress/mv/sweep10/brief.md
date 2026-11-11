# Sweep 10 (from 2026-11-10 05:00 UTC): the graphics pass

The user, 2026-11-10:

> "Fable 5.2 just came out and you're way way better at graphics and drawing than Opus 5.5. I want you to take a close hard look at everything in the music videos and see where you can do way better and make everything even flashier and even more hyper realistic. Find the highest leverage ways to do this and find insanely good reference videos for you to use to get insanely good at, and just make everything better across the board."

So: every film gets **more real and more striking inside its own medium**. Sweep 9 fixed mistakes. Sweep 10 raises the picture: light, materials, optics, people and hands, type. Graphics agents run on Fable 5.2, on the user's word (it overrides the "always Opus" rule for this work).

## What "hyper realistic" and "flashier" mean here

- **Real** means the medium looks photographed. A woodblock print shows paper tooth, ink that pools at edges, slight misregistration. Brass shows brushed streaks, fingerprints and a room reflected in it. A neon tube has a glass wall, a hot core and light that lands on wet ground. It never means changing a film's style (directive 5, [docs/15-style-fidelity.md](../../../15-style-fidelity.md)).
- **Flashy** means light and type that perform: a key light with a shape, glints that travel, practical lights that bloom, lyric words that catch light like foil or ink being pressed. It never means strobing, shake or faster cuts.
- A useful target for most films: **a real miniature set, lit and filmed by a good cinematographer with a macro lens**. Small-scale surface detail, shallow focus, one motivated key, soft fill, a rim to separate the subject, a floor the subject actually stands on.

## What the director saw in all 19 films (2026-11-10)

Contact sheets: `out/review/mv10/sheets/sheet1.jpg` to `sheet5.jpg` (one row per film in order, four frames each, taken at 18%, 38%, 58% and 80% of the English 16:9 master). Look at your film's row first. The classes, most common first:

1. **Flat or muddy light.** Many shots have no key: even grey (No. 04's board, No. 18's stands, No. 16's room) or a subject in a black void (Nos. 02, 10, 11, 17). Fix: a key with direction and falloff, a fill at about a quarter of it, a rim, and something lit behind the subject so black isn't empty.
2. **Plastic materials.** One colour and one roughness per object. Fix: surface detail at two or three scales (grain, wear, edge highlights), roughness that varies, real reflections of an environment, clearcoat on lacquer, sheen on cloth and thread, anisotropy on brushed metal, light through wax, paper, ice cream and skin.
3. **Things that float.** Weak or missing contact shadows and ambient occlusion: chess pieces, paper figures, props on desks. Fix: a soft dark contact under everything, occlusion in creases and corners.
4. **Optics.** Depth of field, bloom and grain exist but are generic. Fix: focus that pulls with intent, highlights that bloom by brightness, halation on hot lights, a gentle vignette, grain that is stable enough not to boil.
5. **People and hands.** Smooth toy hands (No. 11), low-poly crowds (No. 18), dolls (Nos. 12, 16). Fix: skin with warm light through the thin parts, nails, knuckle creases, cloth with weave and folds. Natural, never uncanny; if it looks eerie, go back.
6. **Type.** The read-along lines are clean but plain. Fix: letters made of the film's material (pressed ink, foil, lit tube, stitched thread, enamel), a highlight that crosses the sung word, a shadow or glow that lands on the set. Timing and legibility are untouched.
7. **Empty frames.** A few moments are nearly blank (No. 01 at about 18%, No. 16 at about 58%, No. 13 at about 80%). Give each one something to look at, or confirm it's an intended beat.

Per film, the first things to raise (each builder finds more; these are from four frames each):

| No. | Medium | Raise first |
|---|---|---|
| 01 | Split-flap board, pale paper sky | Flaps with hinge pins, edge wear and specular; the board lit from one side; the blank pale opening |
| 02 | Pinball table, night grove | The redwood alone in black: ground, mist, moonlight; chrome and glass reflections on the table |
| 03 | Blue particle growth | Depth and volume in the particles; light shafts; glass on the plaque |
| 04 | Chess table in a vault | Lacquered wood and felt, turned pieces with highlights, one hard key and long shadows |
| 05 | Pastel ice-cream shop | Ice cream that looks cold and edible (frost, melt, light through it), glossy enamel, glass doors |
| 06 | Brass instruments among stars | Brass with reflections and patina, lens glass, deeper star field with scale |
| 07 | Desk of letters and an orrery | Paper fibre and deckle edges, embossed stamps, candle light that flickers gently and warms the desk |
| 08 | Paper puppets, firelight | Cut-paper edges with thickness and shadow, fire that lights the set |
| 09 | Game-show stage | Bulbs with filaments and falloff, glossy floor reflections, velvet, haze in the beams |
| 10 | Lab at night | Monitor glow on surfaces, dust in beams, glass reflections; less empty black |
| 11 | Phone in a hand | The hand (skin, nails, grip), the phone's glass and bezel, screen light on the fingers |
| 12 | Woodblock print | Paper tooth, ink density, bokashi gradients, slight misregistration, the album page |
| 13 | Graph-paper desk | Pencil and ink on real paper, rubber stamp texture, brass plates, the red blank frame |
| 14 | Reactor console | Painted steel with chips and screws, gauge glass with reflections, bakelite, the operator's hand |
| 15 | Pop-up book | Paper thickness, fold shadows, printed halftone, light through thin paper |
| 16 | Silent film | Film gate weave, soft halation, lamp light with falloff, the doorman's cloth and face; the black frame |
| 17 | Neon in rain | Tubes with glass and core, reflections in wet asphalt, rain that catches light, haze |
| 18 | Stadium card stunt | People that read as people at every distance, floodlights with haze, card stock with gloss and bend |
| 19 | Embroidered tapestry | Thread with twist and sheen, linen weave with relief, raking gallery light |

## Rules that outrank flash (the user's, from every sweep)

- **Calm and natural beats busy.** No scarier faces, no jumpier cameras, no bigger motion, no strobing. A new effect that draws the eye away from the lyric or the idea is wrong.
- **Every sung word stays readable** in 16:9 and 9:16, English, Japanese and Simplified Chinese. Nothing you add may sit behind or over a lyric line and lower its contrast.
- **Clarity is untouched.** The image that explains the line stays the brightest, sharpest thing in the shot.
- **1080p only.** No 4K.
- **Deterministic frames.** Frames render in parallel and get patched by range, so anything random (grain, flicker, sparkle, rain) must depend only on the frame time or number, never on wall-clock time, `Math.random()` or render order. Check a two-second clip, not only stills: nothing may boil, crawl or pop.
- **Render cost.** Report seconds per frame before and after. Above about 1.5 times the old cost, find a cheaper way or ask the director.
- **Built to be edited** (directive 4): new look constants are named at the top of the file, `EDIT.md` gets a "Look" recipe for each new control.
- No real living people. No credits in films. Chrome for Testing only. Never run `pgrep -fl` or `ps e`; never print `.env.local`; kill only your own PIDs. Never use git in `~/Dropbox/code/iabied-musical`; work in `~/code/iabied-musical`. No attribution lines in commits.
- June and Felix's animation (`src/cinema/look/toy/*`) is out of scope.

## Files and who owns them

- **References:** [references.md](references.md) (the researcher). Read your film's section before you design anything, and again when you start a second pass.
- **Shared look** (`src/cinema/cinema.ts`, `post.glsl.ts`, `atmosphere.ts`, `dust.ts`, `glsl/*`, new `kit/` look files): the look lead only, branch `mv10-look`, record [look.md](look.md).
- **Shared hand** (`src/cinema/heroes/hand-real.ts`, `kit/hand-motion.ts`): the hands builder only, branch `mv10-hand`, record [hand.md](hand.md).
- **Lyric kit** (`kit/lyrics.ts`, `hud.ts`, `kit/text3d.ts`, `song.ts`): the look lead, and only for opt-in type materials. Timing, layout and swaps stay as sweep 9's kit left them.
- **Each film** (its `songs/<folder>/*`, its `heroes/<pfx>-*`): its builder only, branch `mv9-NN` (the same branches and worktrees `out/wt-mv9-NN` as sweep 9, ports 55NN), record `NN.md` here.
- Film builders don't edit shared files. Write what you need under "Shared wishes" in your record and tell the director in your report.
- Base: `origin/mv9-base` (the director refreshes it at every merge). Merge it into your branch when the director says a shared batch has landed.

## Part A: the reference researcher

Write [references.md](references.md): for each of the 19 media above, and for the shared topics (light, materials, optics, hands and skin, lyric type), three to five of the best references anywhere, each with: the title and maker, a link, what exactly to take from it (the lighting setup, the lens, how the material catches light, how the type moves), and how to build that in three.js and GLSL in this renderer (name the technique: for example ground-truth ambient occlusion, percentage-closer soft shadows, clearcoat, sheen, anisotropy, thickness-based light through thin things, triplanar detail normals, bokeh by aperture shape, halation, filmic tone curve).

- Look for the best of each kind: film title sequences, lyric videos, stop-motion and miniature photography, macro cinematography of the real object (a split-flap board, a pinball table, neon in rain, a tapestry, a woodblock print), product films, real-time web showcases, and write-ups by the people who made them (making-of articles, conference talks, shader breakdowns).
- Look at the reference itself (stills, the video page) and write what you see, in your own words. Don't download videos; don't copy text or images into the repo; links and your own notes only.
- Commit and push the file to `main` in sections as you go (shared topics first, then films 18, 04, 11, 02, 17, 16, then the rest), so builders can read it early.

## Part B: the look lead (`mv10-look`)

1. **Audit.** Read [docs/07-cinema.md](../../../07-cinema.md) and the shared files. Write in [look.md](look.md) what the renderer does today for tone curve, bloom, depth of field, shadows, occlusion, environment light, grain and colour, and where each film overrides it.
2. **Build the upgrades that lift the most films**, each as an **opt-in option whose default leaves every existing frame identical** (prove it: hash a frame of three films before and after). Likely candidates, in the order you judge best: contact shadows and ambient occlusion; softer, better shadow filtering; an image-based environment for reflections that each film can set; a filmic tone curve with a real shoulder; halation and brightness-keyed bloom; aperture-shaped bokeh; stable grain; a small library of procedural material detail (paper, wood, brushed and polished metal, glass, cloth and thread, skin) that film builders can call; opt-in lyric type materials (foil, pressed ink, lit tube, thread, enamel) with a highlight that crosses the sung word.
3. **Prove each on three films of different media** with before and after frames at full size in `out/review/mv10/look/`, 16:9 and 9:16, plus a two-second clip for anything that could shimmer.
4. **Write the recipe** in [look.md](look.md): for each option, the call, sensible values per medium, the cost per frame, and which films should switch it on. Push after every verified option and tell the director, who merges the batch so film builders can use it.
5. Film files belong to the film builders: you switch options on in a film only in a scratch copy for your proof, never in a commit.

## Part B2: the hands builder (`mv10-hand`)

The shared hand (`hand-real.ts`) is in Nos. 02, 09, 11 and 16; hands have drawn more of the user's notes than anything else. Make it read as a real, relaxed, friendly hand in close-up: skin shading with warm light through fingers and edges, nails with their own gloss, creases at knuckles and palm, a believable wrist and cuff, soft contact shadow where it touches things. Options stay opt-in with defaults that keep today's mesh and frames (sweep 9 kept the default mesh hash unchanged; keep that), then list for each film the options to switch on. Proof frames in `out/review/mv10/hand/` from the four films' real shots. If any change reads eerie or waxy, revert it. No. 14's hand is film-local (`heroes/pc-hand.ts`) and belongs to builder 14; share your shading with it by writing the recipe in [hand.md](hand.md).

## Part C: the film builder

1. **Land what's in flight.** Read sweep 9's [brief](../sweep9/brief.md) Parts B and C (the gates, the dev server, the clip pairs, the record format: they all still apply), your film's record `docs/progress/mv/sweep9/NN.md` on your branch (RESUME HERE), and `git status` and `git diff` in `out/wt-mv9-NN`. An earlier builder may have been cut off mid-edit: finish each uncommitted change or revert it, gate, commit, push. If there's no worktree or branch, make them from `origin/mv9-base` as Part B says.
2. **Look.** Watch your film's released master end to end in frames (one frame every two seconds is enough; small images), your row of the contact sheet, and your film's section of [references.md](references.md) (`git show origin/main:docs/progress/mv/sweep10/references.md`; if your section isn't there yet, start from the table above and look again later). In `NN.md` here, write a shot-by-shot list of what would make each shot more real and more striking, ranked by how much of the film it lifts.
3. **Build, biggest lift first.** Light, materials, grounding, optics, people, type, in the film's own files. For each change: a before and after pair at full size in `out/review/mv10/NN/` (16:9, and 9:16 for anything near the frame's edge or the lyric), looked at by you at full size, and a two-second clip for anything animated. Keep what is clearly better; revert what isn't.
4. **Use the shared options** as the director announces them: merge `origin/mv9-base`, switch on what [look.md](look.md) and [hand.md](hand.md) recommend for your film, tune, prove with pairs.
5. **Gate** as sweep 9's Part B says (types, the film's text audits in all three languages, collide, the blank scan on your clips), plus: lyric contrast not lower than before on every changed shot; seconds per frame reported; a clip of every changed shot watched for boil and pop.
6. **Record and report.** `NN.md` here ends with RESUME HERE, a `Gated head` line and a `changed:` line (ranges, or `all` when the whole film's frames changed). Commit and push after every verified step: the 5-hour limit can cut you off at any time. Your final report to the director, under 200 words: the gated head, what changed, what's left ranked, shared wishes.

## The director

Merges gated heads (`out/queue/merge.sh`), queues releases (English first; Japanese and Chinese follow), looks at pairs at full size, keeps [README.md](README.md) current. Releases run one lane at a time while builders are working so their test renders stay quick.

## Late starters (builders started from window 6, 2026-11-10 15:00 UTC)

The 5-hour usage window lasts about 25 minutes with everyone running; then you are cut off until the director resumes you by message. Two windows remain on Fable this week. So work in this order and push as you go:

1. **Part C step 1, quickly.** Land or revert what an earlier builder left (`git status`, `git diff`, the sweep 9 record's RESUME HERE), then `git merge origin/mv9-base` and run `npx tsc --noEmit`.
2. **A short look, written down within your first ten minutes.** Your row of the contact sheets, your film's lines in `references.md`, about twenty small frames of the released master (`out/review/mv9/masters.tsv` lists the masters). Write the ranked list in `docs/progress/mv/sweep10/NN.md` with a RESUME HERE line, commit, push.
3. **One lift, the biggest**, in the film's own files: the director names it in your prompt (from the table above); change it if your look finds a bigger one, and say why in the record. Named constants at the top of the file, a `?flag=0` or a constant that shows the before, the film's `EDIT.md` updated.
4. **The shared look, where it helps.** The recipe is at the top of [look.md](look.md) (on main): once per film `cin.filmLook = { ao: 0.7, contact: 0.6, film: 1 }`, or per shot `cin.grade.ao = …`; try it first with `&lookdev=ao:0.7,contact:0.6,film:1` on the studio URL. Films drawn with meshes take the grounding (ambient occlusion and contact shadows); shader-only films take `film` only; `groundView:true` shows the grounding alone. Don't use soft lights, keyed bloom, halation or grain until the director says batch 2 is in.
5. **Gate and report** as Part C steps 5 and 6 say. A gated head with one clear lift beats three half-built ones. If the window is nearly gone, commit and push the work in progress with an honest message and a RESUME HERE that says exactly what is and isn't verified.

A release render shares the GPU, so test frames are slower than usual: keep them few and small until the final pairs. The rules that outrank flash (above) hold in full: calm beats busy, the film's own medium, lyrics as legible as before, Chrome for Testing only, no shared files.
