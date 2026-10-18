# The Pixar bar: how the book scenes' characters are judged

**Why:** on 2026-10-17 the user asked for the June and Felix animation between the songs to be "infinitely higher quality, like Pixar-level animation", built with gauntlet loops (https://somethingbig.ai/gauntlet-loop) and compared honestly against Pixar until every part is right. The live progress is in [progress/pixar.md](progress/pixar.md); the builder and critic briefs are in [progress/pixar-briefs.md](progress/pixar-briefs.md).

**The user's limits on change:** June and Felix stay the same characters: their hair, wardrobe, colours, the shared family skin (June, Felix and Ada read the same warm brown) and the soft-vinyl Designer Toy material. What gets rebuilt is the fidelity: faces that deform, real lips and mouths, five-finger hands, hair and clothes that move, and acting at a feature-animation standard. Okafor and Ada share the rig and must keep working.

## The reference

Official Pixar trailers, downloaded with the user's permission on 2026-10-17 to `ref/pixar/trailers/` (gitignored, never committed, never shipped): Toy Story 4, Inside Out 2, Luca, Elemental, Turning Red and Soul (Pixar's own YouTube uploads, 1080p video only).

**On a new machine** (ref/ never travels with the repo): ask the user before downloading, then run `tools/gauntlet/fetch-ref.sh`. It fetches the same six uploads by their YouTube ids (the bar's times are seconds into these exact files) and re-cuts all 49 moments from `tools/gauntlet/bar-index.md`, the committed copy of `ref/pixar/bar/INDEX.md` (the stills come out identical; checked 2026-10-18). Needs yt-dlp, ffmpeg and ImageMagick 7. If the user says no, the rubric still works without pairs: critics judge ours against this doc's descriptions and `bar-index.md`.

They are cut into `ref/pixar/bar/<category>/` (stills plus 2–3 s strips at 12 fps):

| category | what to look at |
|---|---|
| `closeup` | a talking face: lips, jaw, cheeks, lids and brows all moving together |
| `listen` | the non-speaker: small reactions, eye darts, a nod, a brow flash |
| `laugh` | the whole face and the body in a laugh |
| `emotion` | a big beat (hurt, anger, tenderness): the face and posture carry it |
| `walk` | weight, arcs, the head and the hair settling |
| `sitstand` | weight transfer into and out of a seat |
| `hands` | fingers on a prop, knuckles, appealing hand shapes |
| `gesture` | a gesture specific to the line, with anticipation and follow-through |
| `two` | two characters in one frame: different poses, a clear line of action each |

`tools/gauntlet/` cuts them (`refcut.sh`) and lists them (`ref/pixar/bar/INDEX.md`).

## The rubric (each row 1–5; the target is 4 or more on every row)

| row | 1 | 3 | 5 |
|---|---|---|---|
| **1. Appeal and design** | an egg with features stuck on | a pleasant toy with clear shapes | Pixar shape language: a defined jaw and chin, cheek volumes, a clear silhouette from any angle |
| **2. Facial expression** | painted line mouth, rigid brows | the mouth opens, brows move | cheeks rise in a smile and push the lower lids, the lids crease, the brows knit and move the forehead; every emotion reads with the sound off |
| **3. Lip-sync** | a mouth opening and shutting | vowel shapes roughly right | jaw and lips shape each sound; M/B/P close, F/V bite, OO/W pucker; shapes arrive a frame or two ahead of the sound; emphasis is bigger |
| **4. Eyes** | fixed stares | eye-lines right, blinks | the eyes dart between the other's eyes, blinks land on head turns and thought changes, the lids follow the iris, the gaze leads the head |
| **5. Body mechanics** | stiff, linear | eased moves | weight on the feet, arcs on every limb, slow in and out, the hips lead and the head follows |
| **6. Hands** | mittens | fingers posed | five fingers with knuckles, appealing broken-wrist shapes, real contact with props, no twinned hands |
| **7. Overlap and follow-through** | everything rigid | settles on stops | hair, the bun and loops, cardigan, overshirt hem and flesh drag and settle after every move |
| **8. Posing** | both characters in the same pose | different poses | a clear line of action, asymmetry, readable silhouettes, no twinning between hands or between characters |
| **9. Acting** | movement without thought | gestures on beats | a thought before each action, the listener acts too, gestures specific to the words (counting on "two", a palm on "I", a point on "you"), the subtext reads |
| **10. Polish** | pops and penetration | QA mostly clean | every toy-qa kind clean (jump, strobe, snap, penetration, skin-through, cloth-through, iris-hidden) and nothing pops in a 12 fps strip |

## How a round is judged

1. The builder commits.
2. The director runs `tools/gauntlet/pack.sh <commit> <out>`. It renders the fixed review set from a clean worktree at that commit:
   - the face lab sheet;
   - the scene moments listed in `tools/gauntlet/moments.txt`, at full size in both aspects;
   - 12 fps strips with the time, the word being spoken and the expected mouth shape burned in;
   - blind pairs with the matching Pixar category, labelled X and Y in random order. The key stays outside the critic's folder.
3. A fresh critic gets the goal, this rubric, the rules and the pack, never the builder's notes. It returns which of each pair is better, the scores on every row, and **the single largest gap** in ours.
4. The builder fixes that gap, and the round repeats.

A smoothing agent reviews whole shots after each wave, for consistency between the face, the body and the acting. It redesigns nothing.

There's no fixed number of rounds. The loop stops on the time box or when two fresh critics in a row score every row 4 or more and call the largest gap minor. Pixar is the bar even where it can't be reached: it keeps the work from stopping early.
