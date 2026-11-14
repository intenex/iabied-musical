# r3-acting: how June and Felix perform (anim-r3)

Brief: [brief.md](brief.md). Mine: `src/cinema/look/toy/perform.ts`, `acting.ts`, `gestures.ts`, `poses.ts`, `anim.ts`,
the new `express.ts`, `src/show/director.ts`, `tools/toyact/`, `tools/toyanim/`, `tools/toycast/`. Branch `r3-acting`
(worktree `out/wt-r3-acting`, dev server :5460, frozen copy :5560). Scratch and evidence:
`~/code/iabied-musical/out/r3/acting/` (gitignored).

## RESUME HERE

**State (2026-11-13):** step 1 of the brief is built and landing: EXPRESS, an attitude per thought (below). Steps 2-4
(scene 01's body acting beat by beat, then 16, 19 and the other films, QA at baseline) are next, in that order.

**Landed on `anim-r3`:** see "Landings" at the end (shas, what each does, how to switch it off).

**The exact next step:** in order,
1. Re-judge every attitude on r3-face's new head when it lands (rebase; `npx tsx tools/toyact/express.mts 01` prints
   the track; render the pairs in "How to verify"). The channel names are the rig's, so the poses carry over, but the
   sizes were tuned on the old bar brows: expect to bring `browInnerUp` down if the new brows are stronger.
2. Scene 01's body, against the reference (the list under "The reference, shot by shot": the box on the hip, the
   shoulders, Felix leaning to the letter and sitting back, the look up from the letter to her).
3. The eyes down, then up to him, on a grief or tired line's start (EXPRESS has the face; the gaze is still the old THINK /
   LIFE glances).
4. 16 and 19, then the other films: `express.mts <id>` for each film's track, clips at the strongest tags.

**How to verify:**
```bash
B=http://127.0.0.1:5460; S=~/code/iabied-musical/out/r3/acting
# the attitude track of a film, or the pose at given times
npx tsx tools/toyact/express.mts 01            # every key: time, ease, attitude(+colour), weight
npx tsx tools/toyact/express.mts 01 41 75.9    # the channels, head and body at those times
# before / after stills (one flag apart)
npx tsx render/frames.ts --video book-01 --w 1280 --h 720 --at 41,69.5,75.9,82.5 --out $S/x/on  --base $B
npx tsx render/frames.ts --video book-01 --w 1280 --h 720 --at 41,69.5,75.9,82.5 --out $S/x/off --base $B --q '&toyoff=express'
$S/pairs.sh $S/x/off $S/x/on $S/x/pairs.jpg book-01 41 69.5 75.9 82.5      # rows of [off | on]
# a clip with sound and its 12 fps strips
npx tsx render/render.ts --video book-01 --base $B --w 1280 --h 720 --fps 30 --workers 3 --from 39 --to 49.5 \
  --audio public/show/audio/book-01.m4a --out $S/c/01-39-49.mp4
$S/cut.sh $S/c/01-39-49.mp4 $S/c/strips a 12 0-5 5-10.5
```

**Asks:** none yet.

## EXPRESS: an attitude per thought (`express.ts`; switch `express`, `&toyoff=express`, `animr3` for all of round 3)

The largest acting gap. The reference plays every line on its own strong face, held, then changed on the next thought.
Ours ran the Director's emotion at about a third of the rig's range (worried: 0.65 of browInnerUp through the old brow
inputs, the lids -0.14) with the tags' affect on top: a mild pleasant face with small changes.

- **The vocabulary** (`ATTITUDES`, 31 of them): worry, plead, afraid, grief, tired, deadpan, serious, urgent, angry,
  frustrated, uneasy, delight, tease, smug, mock, surprise, concern, sceptic, wince, tender, triumph, calm, hushed,
  amused, attentive, humour, earnest, dry, hope, engaged, thinking. Each is a whole pose: the face on the rig's channels
  at the face lab's size (`look-toy-face.ts` EXPR reads at ~1; every one lopsided), the head (pitch, a tilt to the
  character's own side), the body (the spine's lean, the shoulders up or dropped), the feeling's sign.
- **From the script** (`TAG_ATTITUDE`): each [audio tag] of a line is a thought. The first row that matches names the
  attitude; a second match colours it at `second` 0.4 ("a sad little laugh" = grief with a smile's corners; "quiet,
  haunted, tender" = fear softened; "frightened, almost angry" = fear with the brows knit). The words that named the first
  are spent, so "nervous laugh, teasing" is a wince coloured by the tease, not by "nervous". All 331 tag phrases of the 36
  films were read when writing the table; strong and specific rows come before plain ones ("quiet" only when nothing
  else matches).
- **Speaking:** the line's first attitude comes on `lead` 0.32 s before the line (the thought before the word), a later
  tag's `tagLead` 0.16 s before its word, over the attitude's `on` (0.42 s; a startle 0.16) with an overshoot `over` 0.1
  that settles in `settle` 0.32 s. It holds to the next tag (a moving hold: `breathe` 5% over 5.3 s). After the line it
  eases to `rest` 0.72 of itself over 0.9 s: the feeling stays on the face while the other answers.
- **Listening:** `react` 0.55 s into the other's line the face answers it (`RESPOND`: worry, fear, grief and a plea are
  met with concern; a serious or urgent line is heard attentively; delight, a tease, a joke with a smile unless the
  listener's own mood is dark, when it holds), at `respK` 0.75. From `pre` 0.8 s before the line ends (never before its
  middle) the listener's own reply shows at `preK` 0.6: the thought of the answer forms before the answer.
- **No flicker:** a key that the next would start to replace within `minHold` 0.75 s is dropped (but a startle).
- **With the old layers** (perform.ts, where `xp` is read): at full weight the attitude stands in for the Director's
  emotion and the tags' affect on the face (`cutOld` 1) and UPPER's brow keys play under it at 1 - `keyCut` 0.55 (the
  attitude holds the shape; keys and the stressed words' accents move within it). Its mouth channels play at `talk` 0.6
  (bright attitudes 0.75) under one's own speech, the jaw, press and funnel only with the mouth shut; all of it gives way
  to a laugh by `laughCut` 0.85. The head's pitch and tilt add to the head's accents; the body's lean and shoulders go
  through `acting.posture()` (the lean seated only, as the other posture keys).
- **Pure in t:** a fold over the actor's keys, each easing the pose so far toward its own (`expressAt`).

Book-01's track (`express.mts 01`): Felix delight → tease → smug (reading it out) → delight (excited) → tease →
a startle on the gasp → mock+delight → concern (noticing the box) → surprise+concern ("You quit?") → concern → wince+tease
("Oh no") → mock (the trailer voice) → concern (listening) → wince+uneasy → wince → mock+serious → humour ("Fine.") →
smug+tease → triumph → sceptic → wince+sceptic. June tired → worry+tired → grief+deadpan ("Congratulations.") →
grief+amused → deadpan → worry+hushed → worry → afraid+angry → serious → urgent → serious → afraid → plead ("Don't sign
it.") → plead+urgent → frustrated → calm → serious → urgent → afraid+serious → afraid+tender.

Evidence (old heads, r3-body's proportions): `out/r3/acting/x1/p1.jpg`, `p2.jpg` (rows of [off | on] at 17.5, 23.2, 41,
44.5 and 69.5, 75.9, 78, 82.5), `x1/crop1.jpg` (faces at full size: 41 worry, 75.9 the plea, 69.5 Felix unsettled),
clips `c1/01-39-49-on.mp4`, `c1/01-74-83-on.mp4`.

## The reference, shot by shot, against book-01 (what its acting does that ours doesn't)

Read from 12 fps strips of every shot (`out/r3/acting/ref/shotNN_*.jpg`, cut by `out/r3/acting/refstrips.sh`; 23 shots).
Times are the reference's; ours in brackets.

| ref shot | what the acting does | ours today |
|---|---|---|
| 1, 0-3.1 wide from behind Felix | He is bent over the letter, pen in hand; the head turns to the door 0.4 s after she appears, the shoulder after the head. | [0-1] sits square, both palms on the table. |
| 2, 3.1-6.4 Felix | Turned to her from the waist; brows right up, eyes wide, an "oo" then a wide smile; the head pushes toward her and tilts; a blink on the turn back to the letter. | [0.6-5] a mild smile, the body square. EXPRESS: delight, then tease. |
| 3, 6.4-10 June at the door | The box hugged on one hip; she turns and bends to shut the door with the free hand, looks back over her shoulder, then carries it in both hands, the head low, the brows worried. | [1-6] walks in holding the box in front, the face neutral. |
| 4, 10-19.2 Felix and the letter | Letter in both hands at the chest; eyes up to her with an open smile, down to the page (the head follows, he leans to it), scanning, brows as high as they go, eyes round; up to her again at the end with the letter dropped, a held beam. | [9-22] eyes on the page throughout, lids half down, a small smile; reads sleepy. EXPRESS gives smug then delight, but the lowered lids hide it: **the look up to her between sentences is the gap** (step 2). |
| 5, 19.2-23 OTS on June | Box on the hip, one arm; head tilted, lips pressed, a small frown; "Congratulations" flat; then both hands to the box, eyes down to it as she steps in. | [22-24] flat brows, eyes down. EXPRESS: grief+deadpan. |
| 6, 23-25.6 Felix | The grin, brows up; then the smile goes, one brow up, the eyes drop to the box: the thought changes on the face before the line. | [24-29] one smile. EXPRESS: tease → startle → mock → concern 0.3 s before "Is that your desk?". |
| 7, 25.6-31.3 June close | Brows up and together, eyes wide; a grimace with the lower teeth; eyes to him, down to the box, back; the head tilts side to side ~15 deg; a new face every 0.5-0.8 s within the same worry. | [30-36] small worry. EXPRESS: grief+amused → deadpan. |
| 8, 31.3-34.7 profile two-shot | He leans in over his forearms, the head jutting to her, the mouth open; she stands, weight on one leg, the box held low. | [36.6-39.6] palms on the table, upright. |
| 9, 34.7-36.9 the sit | One move: she bends (anticipation), lands the box, turns into the chair and lowers, hands still on the box; he picks the letter up again. | [36.3-38.4] the sit, then the hands. |
| 10, 36.9-40.9 June close | Eyes down, a small frown, speaking low; then the eyes come up to him with the inner brows up and hold. | [39.9-42] eyes mostly on him, neutral. EXPRESS: worry+hushed; **eyes down then up** is step 3. |
| 11, 40.9-42.2 Felix | A reaction of its own: eyes wide, head back; then a half smile on one side, the brows knit: a wince. | [42-49] one face. EXPRESS: concern, then wince+tease into "Oh no". |
| 12, 42.2-51.7 June profile | In over the table the whole shot, the head pushed forward on each phrase and eased back; brows knit. | [57-68] upright, small leans. EXPRESS: serious (lean 0.08) → urgent (0.14). |
| 13-15, 51.7-60.5 Felix | Reads, then up to her with a "come on" smile; one hand out along the table toward her; the shoulders turned three-quarters. | [49-57] hands flat. |
| 17, 62.3-69.2 Felix | Sits right back, the head tipped back and aside, eyes shut (an eye-roll), the letter lowered; then an index finger up, brows up, forward again. | [81.4-87.8] `gesture sit-back`, small. EXPRESS: humour (lean -0.12, shoulders dropped). |
| 19, 72-77.3 June close | The plea: eyes wide, inner brows up, the mouth small; held, with the lips pressing and parting. | [75.4-76.5] EXPRESS: plead+hushed. |
| 20, 77.3-82.6 Felix | Surprise at the page ("oh!"), then a smirk; the head goes letter → her → letter. | [76.8-79.8] EXPRESS: wince, then mock+serious. |
| 21, 82.6-90.8 profile two-shot | He points across the table at her with a straight arm through the line, then both hands to the glass; she holds her ground. | [84.5-87.8] an open hand. |

The four things in the director's look, ranked by what they cost us: (1) faces act the thought (EXPRESS, landed); (2) the
whole body takes part (the box on the hip, the lean to the letter, sitting back, the forearms not the palms); (3) eyes
lead (the look up from the letter, eyes down then up); (4) timing with weight (the sit as one move with its anticipation).

## Landings

(newest first)
