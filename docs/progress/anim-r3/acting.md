# r3-acting: how June and Felix perform (anim-r3)

Brief: [brief.md](brief.md). Mine: `src/cinema/look/toy/perform.ts`, `acting.ts`, `gestures.ts`, `poses.ts`, `anim.ts`,
the new `express.ts`, `src/show/director.ts`, `tools/toyact/`, `tools/toyanim/`, `tools/toycast/`. Branch `r3-acting`
(worktree `out/wt-r3-acting`, dev server :5460, frozen copy :5560). Scratch and evidence:
`~/code/iabied-musical/out/r3/acting/` (gitignored).

## RESUME HERE

**State (2026-11-13, ~05:45 UTC, wrapped on the director's call; the last landing is bdede1243 plus this note):** step 1 of the brief (the faces act each thought) is
landed and judged on r3-face's human head and r3-body's proportions, with the director's three reviews answered (no
doll's stare, no shut or half-mast lids, the elbow pops). Of step 2 (scene 01's body): Felix and the letter (he looks
up as he starts to talk, leans in to read, sits up), June's entering mood and a sagged stand, listeners that react.
Everything is behind `&toyoff=` switches (the table under "Switches"); `animr3` turns all of round 3's acting off.

**Not done, from the director's last messages (the next agent starts here, before the ranked list):**
- **Felix holds the letter in BOTH hands while he reads** (ref_017: thumbs on top, fingers under, the sheet angled to
  his face; r3-hands' presets `HANDS.page*` exist, `docs/progress/anim-r3/hands.md`). The hold is `holdPose` /
  `holdPose0` in perform.ts (one hand, `readSpot`); the second hand needs a grip on the page's other edge while
  `readingAt().read > 0` and a release as the page lowers.
- **June carries the box from underneath**, fingers under its base (the box grip exists in hands.ts; BOX_REST, BOX_FINGERS
  and the two-handed carry in perform.ts place the hands on its sides).
- **Props not gripped with the larger hands** (qa.md row 11): the pen lies across Felix's open hand, 02 at 2-14; the
  letter rests against flat fingers, 19 at 2-14. Check that each grip places the palm, not the old wrist offset
  (`gripLocal`, `handForGrip`; the hands are 1.09 and 1.16 of the old).
- **June's left hand 1.0-1.1 cm into the laptop** (qa.md: 19 x7, 16 at 10.1, 14 at 25.4, 39.5; the QA's threshold is 1.0).
  It was 0.9-1.0 before the larger hands. Tried and NOT landed: growing AVOID_BOX's clearance by the hand's scale
  (x1.135 for June) took 19's 30-41 from three records to two, still at 1.01 cm: the clearance isn't what holds the
  hand there. Next: find what sets the resting hand's height over the laptop (restArms 'hunch' / armsOnTable) and lift
  the palm 2-3 mm, then scan 14, 16, 19.

**Landed on `anim-r3`:** see "Landings" at the end.

**What's left, ranked** (the exact next step is item 1):
1. **The seated rest pose.** Ours still sit square with both palms flat on the table (`restPose`'s 'table'); the
   reference's Felix rests on his forearms with the hands loose, one over the other, or holds the letter. This is the
   largest remaining body gap in every seated two-shot. It needs r3-hands' relaxed presets and a QA pass per film (the
   forearms cross the table's edge), so it wasn't started in this window.
2. **June with the box, standing (01 at 6-28).** The reference hugs it on one hip with the weight on one leg; ours
   holds it square in both hands, elbows back (`out/r3/acting/x15/p.jpg`). `weightShift`'s ARRIVE_SHIFT is switched off
   while anything is held (her forearm went into the box, 01 at 20-27): the fix is a hip-carry hold of its own (the box
   against the hip, one arm round it), not the two-handed hold swayed. EXPRESS tilts her head and EXPRESS_STAND sags
   her spine a few degrees there; that is all the body does.
3. **A blink on each change of attitude** that no other blink marks (listeners' reactions, a tag inside a line). Read
   `actingOf(scene).blinkTimes(id)` in perform.ts and add one where none is within 0.45 s of an EXPRESS key.
4. **The sit as one move** (01 at 36.3-38.4): bend first, land the box, turn into the chair, hands still on the box.
5. **Felix's point across the table** on "Give me a date" (01 at 86-87.8; the reference holds a straight-arm point
   through the line) and the index up on "There's a vest": scripted gestures in `content/show` (not mine) or a
   `gestures.ts` kind chosen by the tag ("challenging").
6. **The other 33 films:** `npx tsx tools/toyact/express.mts <id>` for each track; stills at the lopsided attitudes
   (the loop in "How to verify"); `out/r3/acting/qascan.sh 5560 <ids>` for what is new with round 3 on. Checked so far:
   01, 16, 19 (whole-film scans), 05, 08, 10, 13 (stills only).
7. **Reading with the eyes seen:** Felix reads with the page low (READ.down 0.265), so in his close the lids cover the
   eyes for the 4.8 s he reads; the reference holds the page at chest height. Raising it needs the close's framing checked.

**How to verify:**
```bash
B=http://127.0.0.1:5460; S=~/code/iabied-musical/out/r3/acting
# the attitude track of a film, or the pose at given times
npx tsx tools/toyact/express.mts 01            # every key: time, ease, attitude(+colour), weight
npx tsx tools/toyact/express.mts 01 41 75.9    # the channels, head and body at those times
# before / after stills (one flag apart)
npx tsx render/frames.ts --video book-01 --w 1280 --h 720 --at 16,41,69.5,75.9,82.5 --out $S/x/on  --base $B
npx tsx render/frames.ts --video book-01 --w 1280 --h 720 --at 16,41,69.5,75.9,82.5 --out $S/x/off --base $B --q '&toyoff=animr3'
$S/pairs.sh $S/x/off $S/x/on $S/x/pairs.jpg book-01 16 41 69.5 75.9 82.5   # rows of [off | on]
# a clip with sound and its 12 fps strips (6 tiles a row = 0.5 s)
npx tsx render/render.ts --video book-01 --base $B --w 1280 --h 720 --fps 30 --workers 3 --from 39.5 --to 49 \
  --audio public/show/audio/book-01.m4a --out $S/c/01-39-49.mp4
$S/cut.sh $S/c/01-39-49.mp4 $S/c/strips a 12 0-5 5-9.5
# what round 3 newly puts through anything (the 8 fps scan, on against off; restart the frozen :5560 server first, it
# serves the code as it was when it started)
$S/qascan.sh 5560 book-01 book-16 book-19
```

**The workspace at the wrap:** the worktree `out/wt-r3-acting` (branch `r3-acting` = `anim-r3` at the last landing) is
left in place for whoever continues; both vite servers (:5460, :5560) are stopped: start them again with the brief's
recipe. Scratch `out/r3/acting/` was cleaned from 683 MB to 87 MB: the stills' PNGs and the uncited clips are gone;
what stays is every sheet, pair and strip cited here (jpg), the two clips cited under "QA", the QA reports
(`qa/*.txt`, `qa/*/book-NN-qa.{md,json}`), the reference's 12 fps strips (`ref/`), the round's starting film
(`base/book-01-base.mp4`, the toy look before any of round 3) and the helper scripts (`strips.sh`, `cut.sh`,
`pairs.sh`, `qascan.sh`, `allstills.sh`, `allstills2.sh`).

**Asks:** none. (r3-hands: item 1 above wants a relaxed resting hand, palm down with the fingers loose and one that lies
over the other wrist.)

## Switches (anim.ts `anim3On`; `&toyoff=a,b` in a page, `TOY_OFF=a,b` in node; `animr3` = all of them off)

| switch | what | where |
|---|---|---|
| `express` | an attitude per thought: the face, the head and the shoulders for each line's tags and each reaction | express.ts EXPRESS, ATTITUDES, TAG_ATTITUDE, RESPOND; perform.ts faceFor (`xp`); acting.ts bigPosture (EXPRESS_SEAT) |
| `eyesdown` | an inward line starts with the eyes down and brings them up to the other, with a blink | express.ts EYES_DOWN, expressGaze |
| `eyescalm` | the old emotion's and affect's eye-widening capped (an attitude's own is always capped: express.ts EYES_CALM) | perform.ts LID_CALM |
| `readspan` | a line read off a page is read only to its next tag: the reader looks up as they start to talk | perform.ts READ_SPAN (readingAt) |
| `readlean` | seated, the reader is in over the page and straightens as the eyes come up | perform.ts READ_LEAN |
| `changeblink` | a blink on a change of attitude where the acting has none within 1.1 s | express.ts CHANGE_BLINK; perform.ts changeBlink |
| `evenface` | the mouth's two corners within 0.1 of each other, the mouth at most 0.07 to a side: no sneer on the human lips | perform.ts MOUTH_EVEN |
| `lidtalk` | speaking, the lids no lower than about four-fifths open but for a blink or a page being read | perform.ts LID_TALK |
| `quickblink` | a blink opens again in 0.11 s, not 0.185 | acting.ts BLINK_QUICK (and perform.ts changeBlink) |
| `standlean` | standing still, an attitude's spine: in on a plea, sagging when tired or grieving | perform.ts EXPRESS_STAND, standLean |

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

- **Calm eyes (the director's review of the first pass on the human head, 2026-11-13: "lids opened past rest show white
  all round the iris and June stares like a doll"):** `EYES_CALM`. An attitude's lidUp plays at 0.3 of its size, at most
  0.08 (a startle 0.18); the lift the inner brows give the upper lid (face.ts LIDS.worryOpen) is taken back with 0.1
  of lidDown per unit of browInnerUp (0.24 at first: half-lidded on r3-face's deeper eyeballs), the lower lid comes up
  0.16 of squint per unit; and no attitude shuts the eyes (lidDown at 0.5 of its size, 0.22 at most: at 0.47 Felix was
  slits through "Fine. Till nine.", 01 at 81.9-83.1, and grief's lids on a downward look shut June's eyes for 2 s of
  "I'm not using her.", 16 at 34-36; grief's own lidDown is now 0.1). Worry
  and a plea are the brows', the head's and the mouth's. Knit brows hold the lid where it was (`BROW_OPEN`: without it
  "Don't use Ada." read sleepy, 16 at 29.5). The old layers' widening is capped too (perform.ts `LID_CALM` 0.05).
- **Seated** (`EXPRESS_SEAT`, acting.ts): the lean in at most 0.07, back at most 0.04, the shoulders never dropped: at a
  plea's full 0.13 June's forearm went 1.2 cm into her mug and grief's dropped shoulders put her elbow 1.4 cm into the
  table top (16 at 44.1 and 34.4); a sit-back of 0.12 put Felix's neck 1.9 cm into his chair (01 at 82).
- **The mood an actor comes in with** (ENTER): their first line's attitude from the scene's start, at `rest` of it. June
  walks in with her box exhausted instead of smiling back at Felix's news.

Book-01's track (`express.mts 01`): Felix delight → tease → smug (reading it out) → delight (excited) → tease →
a startle on the gasp → mock+delight → concern (noticing the box) → surprise+concern ("You quit?") → concern → wince+tease
("Oh no") → mock (the trailer voice) → concern (listening) → wince+uneasy → wince → mock+serious → humour ("Fine.") →
smug+tease → triumph → sceptic → wince+sceptic. June tired → worry+tired → grief+deadpan ("Congratulations.") →
grief+amused → deadpan → worry+hushed → worry → afraid+angry → serious → urgent → serious → afraid → plead ("Don't sign
it.") → plead+urgent → frustrated → calm → serious → urgent → afraid+serious → afraid+tender.

## Felix and the letter, June's eyes (step 2's first beats)

- **READ_SPAN** (`readspan`): `readingAt` read the whole of a line tagged "reading", so through "[reading it out] ...
  Engineer. [excited, talking normally] I'd be building the computers ..." Felix's eyes stayed on the page for 13 s, lids
  half down (01 at 9.4-22). The reading now ends 0.3 s before the line's next tag (eased over 0.5 s): at 14.1 he looks
  up to her with the delight attitude and holds it through her silence, the reference's beat.
- **READ_LEAN** (`readlean`): seated, in over the page 0.09 rad while reading; delight's lean is -0.03, so he sits up
  about 5 deg as the eyes come up.
- **EYES_DOWN** (`eyesdown`): a line whose first attitude is inward (grief, tired, hushed, worry, deadpan, frustrated,
  thinking) starts with the eyes down 0.2 rad (the head 0.05) from 0.5 s before it and brings them up at 0.35 of the
  line (0.55-1.5 s in; a line under 1.3 s: on its first word) with a blink: June's "Congratulations." and "My job was
  making sure ...", as the reference's close of her does.

## QA (render/toy-qa.ts, the 8 fps scan, round 3 on against `&toyoff=animr3`)

Whole films 01, 16, 19 with `out/r3/acting/qascan.sh` (results `out/r3/acting/qa/scan-c.txt`): see "Landings" for the
counts at each landing. What the scan found on the way and what fixed it: Felix's neck in his chair back (humour's lean
back, eased), June's forearm in her mug and her elbow in the table top (EXPRESS_SEAT), Felix's upper arm 1.0 cm into
the phone in his pocket for a frame (triumph's raised shoulders, taken out). The continuity (jump) and skin passes were
not run: at ~4 min a film each they didn't fit the window. Run them before a release: the attitudes ease over 0.16-0.9 s,
so no step is expected, but it isn't proven.

Evidence on the human head: `out/r3/acting/x5/pA.jpg`, `pB.jpg` ([off | on] at 41, 75.9, 26.3 and 45.2-46.8: off is the
doll's stare, on the calm eyes with the brows carrying it), `x6/june/book-01_sheet.jpg` and `x6/felix/book-01_sheet.jpg`
(every attitude of scene 01 in its own shot), `x8/book-01_sheet.jpg` (Felix's lids through "Fine.", June entering, the
letter), clips `c2/01-12-31-on.mp4` (the look up from the letter, "Congratulations.") and `c3/01-39-49.mp4`.

Evidence (old heads, r3-body's proportions): `out/r3/acting/x1/p1.jpg`, `p2.jpg` (rows of [off | on] at 17.5, 23.2, 41,
44.5 and 69.5, 75.9, 78, 82.5), `x1/crop1.jpg` (faces at full size: 41 worry, 75.9 the plea, 69.5 Felix unsettled).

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

- **bdede1243 "No one-sided mouth ...":** MOUTH_EVEN (`evenface`), from r3-lips and the director: on the rebuilt lips
  a mouthSide over ~0.15 or one corner ~0.3 past the other reads as a sneer (June's crooked closed smile, 14 at 10; her
  talking mouth, 16 at 26-42, after the lip-sync's own lopsidedness went in 7c23bd38). The face's final channels are
  evened where they leave perform.ts: lipCornerPull, lipCornerDepress, lipStretch and dimple differ by 0.1 at most about
  their mean, mouthSide is held to 0.07; it covers the attitudes (tease, smug, sceptic, dry, wince, uneasy were 0.2-0.5
  one-sided), UPPER's keys and a listener's tucked corner. Stills: `out/r3/acting/x21/p14.jpg` (14 at 10, [off | on]: the
  crooked smile evened) and `x21/p16-on.jpg` (16 at 26, 38, 42 with it on: her mouth level). Face only.
- **e13acee4d "No attitude holds the lids at half-mast ...":** EYES_CALM.downMax 0.22 -> 0.13, for listeners too:
  from three stills of every film (`out/r3/acting/all/<id>.jpg`, `all-a.jpg`, `all-b.jpg`) a tired or deadpan June still
  sat heavy-lidded while listening (18 at 12, 13~ai-checks-ai at 5), which on this head's lid shells reads sleepy. Tired is
  now the brows', the head's and the shoulders' (`out/r3/acting/x20/row.jpg`). Face only.
- **05bba4fa7 "Speaking, the lids stay open ...":** from the director's integration sweep (June at 01 60.0 in
  9:16, mouth wide and lids at half-mast; heavy lids in 02 at 18-46 and 05 at 46-58). 01 at 60.0 was a blink caught on a
  stressed open vowel, 0.29 s long with a slow tail: BLINK_QUICK opens the lids again in 0.11 s (`quickblink`). The held
  heavy lids were the tired and dry attitudes' lidDown: LID_TALK (`lidtalk`) holds the sum of the mood's and the
  attitude's lidDown to 0.1 through one's own speech (not while reading; a laugh has its own eyes). Also the two elbow
  pops r3-hands reported (01 at 19.43 and 22.67): READ_SPAN had the page swing up to be shown from the lowered hold in
  0.4 s and back in 0.6 (the letter at 4.5 m/s); now over 1.1 s round the word and 1.3 s back (`READ_SPAN.show`,
  `showOut`). Continuity QA of 01 18.5-24.5: 2 jumps before, 0 after; with `&toyoff=readspan` 0.
- **85a267ab7 "Smaller squints ...":** wince, uneasy, sceptic, tease, angry, frustrated: on the human head a squint of 0.45
  with the cheek up narrowed and twisted June's wince (04 at 20.7; `out/r3/acting/x16/row.jpg`).
- **d1c12bdac "A standing body takes the attitude's spine ...":** EXPRESS_STAND (`standlean`): standing still, the
  spine takes the attitude's lean (in at most 0.06, back 0.03) and sags 0.2 rad per unit of dropped shoulders, 0.08 at
  most, eased out 0.6 s before a walk and in 0.9 s after it (and by the sit's own blend): June at the table with her box
  stands a few degrees sagged, the head lower, instead of bolt upright (`out/r3/acting/x15/p.jpg`, [off | on] at 8, 23.5,
  31 from a free camera). QA of 01 0-40 with the continuity pass, on against `&toyoff=standlean`: the same counts in every
  kind (jump 3 against 4).
- **912fa0fa2 "Lids open under grief ...":** EYES_CALM innerDown 0.24 -> 0.1 and downMax 0.3 -> 0.22, grief's
  lidDown 0.25 -> 0.1, delight's brows higher (outer 0.95). From 4 fps strips of 16 on the human head
  (`out/r3/acting/c5/s16/`): June's eyes were slits for 2 s at 34-36; now open, the hurt in the brows and the mouth
  (`out/r3/acting/x12/row.jpg`). Face only: no QA scan needed.
- **58ea788bd "Calm eyes under every attitude ..." ** EYES_CALM and LID_CALM (the director's review: no doll's stare, no shut-eyed holds), EXPRESS_SEAT,
  ENTER (the mood an actor comes in with), READ_LEAN, CHANGE_BLINK (a blink on a change of attitude where the acting has
  none within 1.1 s: 9 for Felix and 2 for June in 01), a tired line heard attentively. Judged on the human head.
  Scan QA, round 3 on against off: 01 6 against 7 issues, 16 7 against 9, 19 8 against 11 (`out/r3/acting/qa/scan-c.txt`); nothing new
  or worse in any.
- **c77092cdc "Act each thought ...":** EXPRESS (31 attitudes from the tags, speaking and listening), EYES_DOWN, READ_SPAN,
  `tools/toyact/express.mts`. Judged on the old heads with r3-body's proportions. Scan QA of 01: the two it added (Felix's
  neck in the chair back at 82, his upper arm 1 cm into the phone at 92.6) fixed before landing.

## acting2 (the second animator, 2026-11-14 05:45-06:30 UTC; branch `r3-acting2`, worktree `out/wt-r3-acting2`, :5466 / :5566)

**RESUME HERE (acting2).** Took r3-acting's "not done" list for one short window. Landed (4750c8b97, and the put-down fix after it): items 1 and 2
below, each behind its own switch. Tried and NOT landed: the folded-hands rest (item 3 below: the exact next step is
there). Not started: the grips with the larger hands, the sit as one move, Felix's point. Both vite servers (:5466,
:5566) are stopped; the worktree `out/wt-r3-acting2` is left in place. Scratch and evidence:
`~/code/iabied-musical/out/r3/acting2/` (sheets, strips and QA reports cited below; the stills' PNGs are removed).

| switch | what | where |
|---|---|---|
| `letter2` | seated, a letter is held in both hands on the body's centre line; the second hand lets go to gesture, to show the page, before the put-down | perform.ts LETTER_TWO, `letterTwoAt`, `pageOf`, the block after the held loop in `handsAndProps` |
| `boxhug` | a carried box is in against the belly at the waist with the elbows bent, and rests on the hip when its carrier stands | perform.ts BOX_HUG (`boxHold`) |

**1. LETTER_TWO (`letter2`): Felix's letter in both hands** (ref_017, ref_053, ref_081). The first hand's hold is
unchanged (`holdPose0` 'letter', GRIPS.page). What is new, all in perform.ts:
- `letterTwoAt(plan, s, t, seated, st)` gives `two` (the page's place) and `grip` (the second hand's weight), from the
  plan's hand events and the lines: in over the lift (`on_`), out `off` s before the letter's put-down, out while the page
  is shown to the other (READ_SPAN's show), out while the other hand holds or handles anything (`busy`); `grip` also gives
  way to that hand's gesture (this frame's `phraseW`) and to a scripted gesture (`gest`), so the hand lets go to gesture
  and comes back. Seated only.
- `holdPose`: with `two` the page is shifted onto the body's centre line (`side` 0) and, read, sits `fwd` 0.31, `down`
  0.275 from the head and tipped back `tilt` 0.75 (READ's 0.28 / 0.265 / out 0.2 to the side were for one hand); the eyes'
  reading spot follows (the gaze code where `readSpot` is used; `seatedNow`).
- The second hand: the page's frame from the first hand's final pose (`pageOf`), the same grip at the mirrored corner
  with its own turn on the page (`turn` 0.05 against PAGE_GRIP.turn 0.6, about the page's corner: at 0.6 both hands' fingers
  lay in across the page's back through each other, and equal turns are the QA's twin-hands), HANDS.page fingers, the way
  to and from the page lifted and taken out round its edge (`arc`, `arcOut`), `freeK` / `liftK` eased with it.
- Seen: `out/r3/acting2/b0/row.jpg` (before, with ref_017), `a2/sheet.jpg` (after: 10, 12, 14.5, 17 and the hands from
  behind the page at 12 and 17), `strips1/a_1_01.jpg` (12 fps, 9-14: both hands hold through the read), `a_11_01.jpg`
  (19-24: the hand comes off as the page is shown).
- Open: the fingers lie flat up the page's back (HANDS.page); the reference curls them under its bottom edge in a loose
  fist (a preset for r3-hands, then use it for both hands while `two` is on). Standing holds are one-handed still. Not
  checked beyond 01: 17 at 34-38 and 19 at 2-14 (the letter there), any film where the other hand holds a cup meanwhile.

**2. BOX_HUG (`boxhug`): June's box** (ref_001, ref_013, ref_030). (It eases back to the old low hold over the second
before the box's put-down, `down`, `boxHugK`, so the put-down itself is as it was: see the continuity QA below.) Only
where the box sits and where the elbows go:
walking, 0.25 m ahead of the pelvis (its near wall at the cardigan) with its base 8.5 cm over the pelvis (it was 0.27 and
2 cm: straight arms); standing, round to the side as before (0.7 rad) at 0.29 with its base 3.5 cm under the pelvis
(BOX_REST hung it 10 cm under, on straight arms); the elbows back and down by the ribs (`pole`: out as before, with the box
in at the belly her left elbow went 2.7 cm into the door's leaf as she came in, 01 at 0-1). The elbows bend and the box
reads as carried (`out/r3/acting2/b0box/sheet.jpg` before; `a5box/sheet.jpg` the walk at 0.5, 2.5, 4.5; `a7/sheet.jpg`
[on over off] at 12, 20, 24: her close at 24 has the box at the waist with bent arms).
- Tried and backed out: the rest on the hip with the base 3.5 cm OVER the pelvis (`restUp` 0.035, `turn` 0.6): closer to the
  reference on her, but the box then fills the left of Felix's close through 9-22 (the QA's other-in-single 14% of the
  frame, and the camera's own framing moved: `a6/sheet.jpg`). The low rest was chosen in an earlier round to keep the box
  out of the singles; a real hip carry needs that shot's framing looked at with it.
- Not done: the hands are still on its sides (set-props.ts' grips, GRIPS.side); fingers under the base need a grip lower
  on the wall, a hold with the fingers hooked under and a release that draws them out before the base lands (01 at
  28.3-28.9); the weight on one leg (ARRIVE_SHIFT is off while anything is held); the shoulders raised; the set-down
  with a bend.

**QA (acting2), `render/toy-qa.ts --crops 0 --jump 0 --skin 0`, both switches on against `&toyoff=letter2,boxhug`
(reports in `out/r3/acting2/qa5-on`, `qa3-off`, `qa5-19on`, `qa5-19off`):** book-01 contacts the same in both: self 2
(4.0 cm, the sit at 36.6-36.9), held-inside 2 (2.1 cm, the letter against Felix's own arm for one sample at 19.25: there
with the switches off too), penetration 1 (1.1 cm, June's right hand and the box at 28.88), twin-hands 1 (June's box,
1.0-3.4). Framing reports differ: the box in Felix's close (edge-prop) 29% of it in frame over 9.25-22.4 against 16% over
9.25-16.5, June in his close 11% against 8%, and the box across the lens for 0.75 s as it is set down (27.5-28.25, 11% of
the frame; not reported with the switches off). book-19: 8 penetrations (1.4 cm) and 1 twin-hands in both.
**Continuity** (`--jump land --kinds jump,overspeed,strobe`, 01 at 0-40 and 19 at 0-20, on against off; `qj3-on`,
`qj-off`, `qj2-19on`, `qj2-19off`): the first landing (4750c8b97) ADDED four jumps in 01, found by this pass and fixed
in the next commit: the letter and Felix's hand 13 cm inside a frame at 28.00 (the page's centring was dropped the
moment its put-down began: `letterTwoAt` now holds `two` through the carry and the withdraw), June's elbows 9.4 cm at
28.00 and her head 3.3 cm at 28.43 (the put-down started from the higher hold with other elbows: BOX_HUG now eases out
before it). After the fix 01 has the same three jumps, eight overspeeds and one strobe on as off, and 19 the same
record counts. The other films that hold a letter or a box (only 00, 01, 17, 19 do: `hold letter` / `hold box` in
`public/show/timing`): 17 at 30-41 with the continuity pass (`q17-on`, `q17-off`): 5 cut-jumps and 2 penetrations (1.1 cm)
in both; 19 at 20-42, continuity over the letter's put-down at 36.2 (`qj5-19on`, `qj5-19off`): nothing in either; 00
whole (`q00-on`, `q00-off`): 2 strobes and 1 snap in both, one penetration (1.1 cm) gone with the switches on, one
cam-overspeed new (0.02 deg past the limit). The skin pass was not run. With the fix the contact scan of 01 is unchanged (`qa7-on`); the box across
the lens reads 24.4-28.4, 14% (`fg/sheet.jpg`, [on over off] at 25, 26.5, 27.5: the box a little higher at the left of
Felix's close). On the way: the letter against Felix's left forearm (1.3 cm at 27.50, the second hand leaving
late: `off` and `arcOut`), Felix's hands as each other's mirror for 2 s (twin-hands: `turn`), June's elbow in the door
(`pole`).

**3. The seated rests: tried, not landed.** The rests are already a schedule of variants (`restSchedule`, REST_WEIGHTS:
'table', 'tableB', 'lap', 'hunch', 'back', a stretch of 5-9 s each; 'clasp', 'mug' and 'chin' exist with no weight, and
CHIN_LISTEN lays a chin-on-fist over a listener). In 01 at 46-100 June is on 'table' / 'tableB' / 'hunch' almost
throughout: both hands out on the top on nearly straight arms (`out/r3/acting2/r0/sheet.jpg`, a free camera at 48, 56,
64, 72, 80, 90). Trial: a weight for 'clasp' (June 0.9, Felix 0.5) in 01, 16 and 19 only. It reads well where it
plays (`r2/sheet.jpg`: June at 90, Felix at 72), but the 8 fps scan says no: 01 self 10 (was 2; the two hands 1.0-2.5 cm
into each other at 29.5-31.5, 72.3-78.5, 89.3-91.4) and penetration 3 (Felix's left hand 3.3 cm into the glass at 97.4:
any weight reshuffles every later pick of the film, so a rest change landed on his put-down), 19 self 5 (was 0), 16 self
1 (reports `out/r3/acting2/qa6-*`). Backed out. Also seen: 'mug' in a film where Felix has no mug sends his hand out
across the table to the box (it needs `mugFree`). **Next step:** (a) re-fit CLASP (`apart`, `under`, `top`) and the
clasp's finger pose to hands of 1.09 and 1.16 so the upper hand lies ON the lower (the QA's self threshold is 1 cm), in
the hands lab; (b) put the new rest in by replacing chosen 'table' stretches in the finished schedule (as `twinSub`
does), not by a weight, so no other stretch moves, and never within REST_LAP_CLEAR of a hold or a drop; (c) move each
stretch's start to the nearest line start or tag within about 1.5 s, so a rest changes on a thought; (d) scan every film
it touches. The elbow-on-table hand-near-chin rest is CHIN_LISTEN (`chinListenW`): check why it never shows in 01.

**4. Grips with the larger hands: looked at only.** The check's "pen lying across an open hand" in 02 at 2-14 is Felix's
PHONE (`FELIX hold phone` at 0, dropped at 13.9; there is no pen prop): held in the 'palm' grip on a flat hand that the
arm then raises, so it reads as a dark bar across an open palm (`out/r3/acting2/p0/sheet.jpg`, 02 at 3 and 6). It wants
the phone's hold closed round its sides (thumb on one long edge, fingers on the other: a preset from r3-hands, used by
`holdPose0`'s default and PHONE_LAY only while it lies flat). The letter in 19 at 2-14 is now in both hands
(`a4-sheet.jpg`, top row). June's hand on the laptop: not touched.

## acting3 (the third animator, 2026-11-14 06:33-07:20 UTC; branch `r3-acting3`, worktree `out/wt-r3-acting3`, :5483 / :5583)

**RESUME HERE (acting3).** One 50-minute window before the unattended render. Landed (586fef31e, 2d2c0405b, and the lap hand's continuous way back after them), each behind its switch (table
below): the seated 'back' rest's far hand truly in the lap, the table hand's fingers together, June's even mouth, the
standing arms close to the body. Tried and backed out: the box turned further aside, the brows eased on a bowed head.
Not started: the letter's curled fingers, fingers under the box, the phone's hold, the sit as one move, Felix's point,
the rest changes moved onto thoughts. Both vite servers are stopped; scratch and evidence in
`~/code/iabied-musical/out/r3/acting3/` (sheets and QA reports cited below; `qascan.sh <port> <switches> <film ...>` is
the on-against-off 8 fps scan, and prints NEW / WORSE / GONE; restart the frozen server before each scan, it serves
the code as it was when it started).

| switch | what | where |
|---|---|---|
| `backlap` | the 'back' seated rest's far hand lies in the lap (June, Felix) | perform.ts BACK_LAP, restArms 'back' |
| `softtable` | a hand lying on the table: fingers loosely together, not fanned | hands.ts HANDS.tableSoft; perform.ts TABLE_FINGERS |
| `softmouth` | June's mouth and cheeks even on both sides | perform.ts MOUTH_SOFT (after MOUTH_EVEN in faceFor) |
| `standclose` | standing, Felix's arms hang close to the hips, the elbows a little bent | poses.ts STAND_CLOSE (armsHanging) |

**1. The seated rests (brief item 1).** The find: the rests are already a schedule (hunch, back, lap, table, tableB:
`npx tsx tools/toyact/rest.mts 01` prints it), but June sat with two palms flat throughout 46-100 because **'back'
never put its far hand in the lap**: the lap's middle is under the table's top, so `keepAboveTable` lifted the hand onto
the wood beside the other (`out/r3/acting3/r1/sheet.jpg`: 52, 70, 92 are 'back', both hands flat; 97 is 'lap'). 'back'
is what TWIN_SUB swaps in, so it is a third of June's seated time. BACK_LAP puts that hand where the 'lap' rest puts
its own (REST_POSE.lap, lapWho), drawn back until it is `clear` 0.05 m outside the top's edge (the chair is turned to
the lens, so the far hip is nearer the table) and as far out to the side again plus `side` 0.027 (drawn straight back
it lay 2.7-3.2 cm inside the hip, the first scan's 15 new self records). The way back is by the top's signed distance,
continuous: the first landing (586fef31e) took it in 1 cm steps, and the continuity pass (`--jump land --kinds
jump,overspeed,strobe`, `qajump.sh`) found the hand stepping 1.4 cm inside a frame as the body's drift crossed a step
(16 at 9.53 and 9.57, new with the switch on); fixed in the next commit, 16 then has the same 2 records on as off
(`qj/scan-j16.txt`), 01 the same 13. Contacts after the fix (`qa/scan8*.txt`, on against `&toyoff=backlap`): 01 the
same 10; 16 and 19 each one hand-in-laptop record new at 26.0 (1.00 cm, on the QA's threshold, as the hand comes back
to the table) for two and one gone. Continuity with the landed code (`qj/scan-j01.txt`, `scan-j19.txt`): 01 13
records on and off, 19 two and two. After: `r2/sheet.jpg` (52, 70, 92 from the
front and from behind: one forearm on the table, the other hand at the hip). HANDS.tableSoft is HANDS.table with the
fan halved ([0.045, 0.005, -0.035, -0.1]; the joints, so the pads' height, are the same): `r3/sheet.jpg`.
**QA** (`--crops 0 --jump 0 --skin 0`, on against `&toyoff=backlap,softtable`; `qa/scan3.txt`, `scan4.txt`): 01 the
same 10 records; 16 seven against ten and 19 eight against nine, nothing new: June's left hand 1.0 cm in the laptop
(16 at 10.1, 49.3, 56.6; 19 at 5.5; brief item 4's second half) is gone with it, the hand is no longer on the table
there. All three switches on against off in 02, 05, 10, 14, 17 (`qa/scan6.txt`): nothing new in any; the same hand-in-laptop
record gone in 02 (19.0, 49.3), 14 (25.4) and 17 (5.5, 19.0). What is left of that record (1.00-1.05 cm, the QA's
threshold is 1.0) is in the forearm rests: 14 at 39.4, 16 at 29.9, 35.8, 39.4, 19 at 32.6, 36.4, 38.5, 57.8, 62.2. The
skin pass and the continuity pass were not run; the other 26 films were not scanned (01, 02, 04, 05, 10, 13, 14, 16,
17, 19 were). Felix's 'back' with the lap hand: `fb/sheet.jpg` (01 at 45, 81).
Left of item 1: the hands loosely together (r3-acting2's steps stand), June's elbow-on-table (CHIN_LISTEN is Felix
only and plays, 01 at 64), and the rest changes moved onto thoughts (snap each `restSchedule` stretch's start to the
nearest line start within 1.5 s, after the picks; keep REST_LAP_CLEAR from any hold or drop; scan every film).

**2. June's even mouth (the director, from the second checker: her mouth pulls to one side on a grimace or a wince, 03
at 22, 07 at 26, 16 at 26 and 42, 17 at 18 and 22).** MOUTH_EVEN capped the corners' four channels and mouthSide; what
still pulled were the one-sided cheek and deeper squint of the lopsided attitudes (express.ts `wince`: cheekRaiseR 0.25,
squintR 0.22 against 0.1), the lips' raise and drop, and the speech's own side (lipsync.ts SPEECH_SIDE). MOUTH_SOFT, for
those in `who` (June): the corners, the lips' raise and drop, the nose's wrinkle and the cheeks within `diff` 0.015 of
each other, the lower lids within `lids` 0.04, the mouth `side` 0.01 at most; the brows keep their shape.
`m/pairs1.jpg` ([off | on] at diff 0.03: 16 at 26 and 42, 17 at 18 and 22), `m/pairs3.jpg` (the landed 0.015). It is a
small step: what is left of the slant in her three-quarter closes is the lens's view of the mouth and the visemes'
own shapes (lipsync.ts, not mine).
**Her bowed head in 14~warning at 6-18 (a glower): tried, not landed.** Cutting browDown and the brows' anger by 0.8 as
the look goes below level changed nothing visible at 8 s (`m/glow.jpg`): the brows are not what glowers there, it is
the head pitched down with the eyes turned up and across under them. Next: find what bows the head (EXPRESS_STAND's
slump, the attitude's pitch or the look at a seated Felix) and cap the pitch while she looks at him.

**3. The standing arms (the director, from the checker: Felix stands with his arms held off his body, 04 at 2, 08 at
14-18, 13 at 6-26).** `armsHanging` hung each wrist 3 cm outside the shoulder line; with round 3's wider shoulders
that is 6-7 cm off the hips. STAND_CLOSE: Felix's wrist 3.5 cm in, the arm 1.5% shorter (a bent elbow), the hand 1 cm
further ahead. `st/pairs.jpg` ([off | on], 04 at 2, 08 at 16). Felix only: June's own (1.5 cm in) took her right hand
2.2 cm into the box as she lets go of it (1.1 before, 01 at 28.88), so hers hang as they did. QA on against
`&toyoff=standclose` (`qa/scan5.txt`): 04 the same 24 records, 13 the same 10; 08 was seen in stills only. Not done: the hips pushed forward (standPose's pitch and lean are 0.02 each; the swayback is in the sculpt's
pelvis and belly or in weightShift, not looked at), the weight on one leg while something is held.

**4. Tried and backed out: the box turned further aside** (brief item 3: out of Felix's close at 24-28). The resting
box at 1.05 rad round instead of BOX_REST.turn 0.7: June's near arm then crosses her whole chest in her own close (23 s)
and the box is still in the lower left of his (`b1/sheet.jpg` against `b0/sheet.jpg`). The box is in his frame because
of where she stands (her mark is the blocking's): it wants her mark a half step back in `content/show`, or that close's
camera a little higher; neither is this file's.

**5. Looked at only: Felix's point at June (brief item 5, 16 at 29.5-31.8).** `FELIX gesture point` plays perform.ts
POINT_WARN with gestures.ts `aimPointArm` (AIM_POINT: the wrist at `reach` 0.95 of the arm on the line from the shoulder
to her head, held by POINT_HOLD / POINT_LIVE). The arm IS out straight from the shoulder at her; it reads as a forearm
laid across his chest (`p0/sheet.jpg`: 30.2, 31) because that shot is over June's shoulder, so the line to her runs
nearly at the lens and the whole arm is foreshortened inside his outline. Next: cheat the aim for the lens (swing the
line out toward the frame's open side by 0.3-0.4 rad while the camera is within about 0.5 rad of it: AIM_POINT with the
lens's place, as the gaze has its lens cheat), or ask the cameras' owner for the profile two-shot on that line.

**What's left, ranked (acting3):** 1. the letter gripped (brief item 2; the checker sees it between open hands in 01
9:16 at 17 and laid on two open palms at 25-27: a grip at the sheet's bottom edge with the fingers curled under, a
preset in hands.ts and its place in `holdPose` / LETTER_TWO); 2. Felix's point (above); 3. the standing swayback and
the weight on one leg; 4. June's bowed glower (14~warning); 5. the phone's hold (02 at 2-14); 6. the box from
underneath and out of Felix's close; 7. the sit as one move; 8. rest changes on thoughts.

## acting4 (the fourth animator, 2026-11-14 07:40-08:10 UTC; branch `r3-acting4`, worktree `out/wt-r3-acting4`, :5489)

**RESUME HERE (acting4).** One 25-minute window. Landed: fix 1 of two, Felix GRIPS the letter (`lettergrip`). **Not
started: fix 2, June's hands under the box's base** (the brief's second item: the next step is under "Left" below). The
vite server is stopped; scratch and evidence in `~/code/iabied-musical/out/r3/acting4/`.

| switch | what | where |
|---|---|---|
| `lettergrip` | seated, the letter is gripped by its side edges: thumb web on the edge, fingers curled onto the page's back, the hand hinged back off the paper | perform.ts LETTER_GRIP, `pageEdgeGrip`, `hingeOnPage`, `pageTilt` (resolveHold), letterTwoAt's `hold`; hands.ts `pageGripFingers` |

**LETTER_GRIP (`lettergrip`; ref_017, ref_053).** Before: the sheet lay on two open, upturned hands held out like a
tray, the fingers straight up its back (`out/r3/acting4/before/row.jpg`: 01 at 12 and 20). Now each hand comes in from
the SIDE of the page: the point of the hand where the thumb leaves the palm (character.ts PAGE_GRIP.corner) sits on the
page's side edge `edge` ([10.5 cm out, 10.5 cm up] in the page's frame; the second hand `edge2` 15 cm up), the fingers
point in across the page's back `up` rad above level (0.3; the second hand `up2` 0), and the hand is hinged back about
that edge by `tilt` 0.8 rad (`tilt2` 0.6), so the knuckles stand off the paper and the fingers curl round until their
pads are back on it. The curl is solved, not typed: hands.ts `pageGripFingers(corner, plane, turn, tilt)` takes each
knuckle's bend by bisection so the tip is one pad's height (3.8 mm) off the hinged plane, with the middle and end joints
set from the tilt, and turns HANDS.page's thumb with the page so it still lies on the front. At tilt 0 it is HANDS.page.
- The page does not move: the letter hangs from the first hand, so `pageTilt` keeps, per character and frame, the flat
  hold's hand frame in the moved hand's (`rel`), and `resolveHold` puts the page back by it. Everything that reads the
  page's planned place (the eyes' reading spot, the centring, the second hand's `pageOf`) is as it was.
- Weights: the first hand by letterTwoAt's new `hold` (in over the lift, LETTER_TWO.on_; out LETTER_TWO.off before the
  put-down; off while the page is shown), the second by its own `grip` as before. So the put-down, the pick-up and the
  show are the old flat hold (HANDS.page, PAGE_LAY) untouched. Seated only, as LETTER_TWO is.
- Three things the scan found on the way, each fixed: gripped through the show the forearm crossed the paper (4.2 cm,
  19.1-23: the page's front is then away from the holder, so `hold` gives way to the show); the two hands as each other's
  mirror for 5 s (twin-hands 87% alike at 9.25-14.25: the second hand's own `edge2`, `up2`, `tilt2`); the first hand's
  straight way between the two holds took its forearm 1.4 cm into the page for a sample at 27.25 (`arc`: out round the
  edge by 4.5 cm at the blend's middle).
- Seen: `a3/sheet.jpg` (16:9 at 12, 17, 20, 26: hands at the sides, fingers curled behind the sheet; 20 is the show, flat
  as before), `p/c.jpg` (9:16 at 17), `strip-20-29.jpg` (12 fps, 20-29: the show, the grip coming back, the release
  and the put-down, no jump).
- **QA** (`render/toy-qa.ts --crops 0 --jump 0 --skin 0 --to 40`, 01, on against `&toyoff=lettergrip`; reports
  `out/r3/acting4/qa-on`, `qa-off`): the contacts are the same in both: self 2 (4.0 cm, June's sit at 36.6-36.9),
  held-inside 2 (2.1 cm, the letter and Felix's own arm for one sample at 19.25), penetration 1 (1.1 cm, June's hand and
  the box at 28.88), June's twin-hands 1. One report is new and left: Felix's twin-hands at 9.4-13.5, 12% alike (it was
  87% before `edge2` / `up2` / `tilt2`; two hands on one sheet are near each other's mirror: move `up2` or `edge2`
  a little further to clear it). Continuity (`--jump land --kinds jump,overspeed,strobe --from 8 --to 30`; `qj-on`,
  `qj-off`): one jump (2.3 cm) and one overspeed in both. Other films, one still each (`others.jpg`): 17 at 36 and
  19 at 8, both gripped, nothing through the page. Not scanned: 17, 19 and 00 with the QA; 01 after 40 s; the skin pass.
- **Not done toward the reference:** the arms still reach forward nearly straight; the reference has the elbows in at
  the ribs and the page up at chest height tipped to the face. That is the page's PLACE (LETTER_TWO.fwd 0.31 / down
  0.275 / tilt 0.75 for a read, LETTER_HOLD.seated for a hold), not the grip: bring `fwd` to about 0.25 and the hold up
  by 6-8 cm while `two` is on, then check Felix's close in 9:16 for the page over his mouth (READ_SWAP's note) and the
  chest for contact. The thumbs were not looked at from the reader's side (a free camera over his shoulder): they are
  turned with the page from HANDS.page's and should lie on the front across the edge. Standing holds are still flat.

**Left (acting4), ranked:** 1. **June's hands under the box's base (not started;** ref_013, ref_021, ref_030). The box
must stay where it is (acting2: moved, it fills Felix's close). The same device as LETTER_GRIP fits: keep the box's place
from the present hold and move only the hands on it. In perform.ts the carried box's hands come from
`handForGrip(c, s, m × gripFor(ctx, 'box', s, true), 'box')` in `holdPose0` (the block that returns `fingers: BOX_FINGERS`);
after it, lower each wrist down the wall to the base's edge (the box's own frame `m`, its base at the grips' height minus
the wall), turn the hand so the palm faces up under the base with the thumb up the wall (a preset with `thumbAim` up
the side; HANDS.carry's fingers curled about 0.5 under the edge), ease it out over the second before the put-down as
BOX_HUG does (`boxHugK`), and scan 01 at 0-40 for the hands in the box (28.88 is 1.1 cm today) and the door (0-1).
2. The letter up at chest height with the elbows in (above). 3. Felix's twin-hands report (above).

## acting5 (the fifth animator, 2026-11-14 08:04-08:35 UTC; branch `r3-acting5`, worktree `out/wt-r3-acting5`, :5490)

**RESUME HERE (acting5).** One 25-minute window. Landed: fix 1 of two, Felix reads the letter held up with the elbows in
(`letterchest`). **Fix 2, June's hands under the box's base: landed for the WALK only (`boxunder`, 01 at 0-3.7); standing with the box
on her hip (3.7-28, the reference's ref_021 / ref_030 hold) her hands are still on its sides: see BOX_UNDER below.** The vite server is stopped; scratch and
evidence in `~/code/iabied-musical/out/r3/acting5/` (`qascan.sh <tag> <switches> <film> [toy-qa args]` is the
on-against-off 8 fps scan against :5490, and prints NEW / WORSE / GONE and the records with the switch on).

| switch | what | where |
|---|---|---|
| `boxunder` | walking, a carried box is held from under its base: palms up under the bottom edge, thumbs at the side walls | perform.ts BOX_UNDER, BOX_UNDER_FINGERS, `boxTilt` (holdPose0 'box', resolveHold) |
| `letterchest` | seated, the letter in both hands is read held up near the chest, the elbows down by the ribs | perform.ts LETTER_CHEST (the read's place in `holdPose`, the eyes' spot, the first hand's pole after the centring, the second hand's pole in `handsAndProps`) |

**LETTER_CHEST (`letterchest`; ref_017, ref_053).** Before (`before/row17.jpg`, `before/book-01_0012.000.png`): both arms out
nearly straight over the table, the elbows out to the sides, the page 0.31 ahead of the head. Now, while LETTER_TWO has
the page in both hands:
- read, the page's centre is `fwd` 0.21 ahead of the head and `down` 0.28 under it (LETTER_TWO's 0.31 / 0.275; at S 1.45),
  tipped back `tilt` 0.7 (it was 0.75), by letterTwoAt's `two`; the eyes' reading spot follows (the gaze code, `two2`);
- both elbows hang down by the ribs: `pole` [0.22 out, -1, -0.45 forward] against [1, -1, 0] (the first hand, after the
  centring in `holdPose`) and LETTER_TWO.pole [0.9, -1] (the second hand), by letterTwoAt's `hold`, so the pick-up, the
  show and the put-down keep their own elbows;
- `back` / `up` (the held, not read, page drawn in toward the chest) are 0: at 0.07 / 0.015 the page read well in 01 at 17
  but in 17 at 36, where Felix bows his head over the held page, it covered his mouth (off, it only grazes his chin).
  A hold nearer the chest needs the head's pitch in it (draw it in only while the head is up).
- Tried and backed out on the way: `down` 0.25 with `tilt` 0.6 (the page's top at his chin in 9:16 at 12 and over it at
  17), `down` 0.32 with `tilt` 0.9 (clear, but the page lies flat like a tray from the shot's lens, `a4/sheet.jpg`).
- Seen: `a5/sheet.jpg` (01 at 12 the read, 17 the hold, 20 the show as before; 17 at 36; 19 at 8; right, 9:16 at 17: the
  page under the chin in each, the mouth clear, the elbows in), `a2s/book-01_0012.000.png` (from behind his shoulder at
  12, an earlier setting: the page up in front of the chest, the thumbs on its front), `strip-20-29.jpg` (12 fps, 20-29:
  the show, the grip coming back, the release and the put-down).
- **QA** (`render/toy-qa.ts --crops 0 --jump 0 --skin 0 --to 40`, 01, on against `&toyoff=letterchest`; `qa/f2-on`,
  `qa/f2-off`, `qa/f2.txt`): the contacts are the same in both: self 2 (4.0 cm, June's sit at 36.6-36.9), held-inside 2
  (2.1 cm, the letter and Felix's own arm for one sample at 19.25), penetration 1 (1.1 cm, June's hand and the box at
  28.88), June's twin-hands 1. Felix's twin-hands report (9.4-13.5, acting4's) is gone with it. The box cut by the edge
  of his close: 28% of it in frame against 31%. Not run: the continuity pass, 17, 19 and 00 with the QA (one still each
  of 17 and 19 above), 01 after 40 s, the skin pass.

**BOX_UNDER (`boxunder`; ref_013).** In `holdPose0` 'box', after the side hold: each hand's grip point (GRIPS.side, the
palm) goes under the base's edge below the side wall (`wall` 0.0295 from the side grip to the wall's outer face, `inset`
0, `gap` 4 mm under the base, `z` 2 cm toward her from the wall's middle), the palm up, the fingers in under the base and
away from her (`in_` 0.6), the thumb on the wall's side (BOX_UNDER_FINGERS, `thumbAim` up the wall); the way between the
two holds goes out round the bottom edge by `arc` 2 cm. The box does not
move: it hangs from a hand, so `boxTilt` keeps the side hold's hand frame in the moved hand's and `resolveHold` puts the
box back by it (LETTER_GRIP's device). Its weight is boxHugK x (1 - boxRestU) x (0 from `down` 3-2 s before the
put-down): **the walk only.**
- Why not standing: with the box resting on the hip (its base 3.5 cm under the pelvis, round to the side by 0.7 rad) the
  far arm cannot reach under it. On through the rest the scan had June's left hand 7.1 cm inside the box and the box
  4.5 cm in her right upper arm and 3.5 cm in her forearm over 3.75-27.25, and the box grew in Felix's close (8% of the
  frame) (`qa/g1.txt`). With `1 - boxRestU` alone the hands went under again for a moment as the box came off the hip
  for its put-down and floated 2 cm off it at 27.4-27.5 (`qa/g2.txt`): hence `down`.
- Seen: `b3/sheet.jpg` (01 at 1.5 and 3: both hands under the bottom corners, palms up; 4, 4.5, 5, 6: on the sides as
  before, the rest), `b1/sheet.jpg` ([off | on] at 3, 24, 30, from the first try: the box in the same place).
- **QA** (01, `--to 40`, on against `&toyoff=boxunder`): the same nine records in both, nothing
  new (`qa/g3.txt`: self 2, held-inside 2, penetration 1 at 28.88, June's twin-hands 1 at 1-3.4, 94% alike against 91%,
  and the three framing reports). Continuity (`--jump land --kinds jump,overspeed,strobe --from 0 --to 10`, `qa/gj-on`,
  `qa/gj-off`, run before `down` was added): the same four overspeeds (June's walk, 1.6-2.2) in both. Not run: the
  continuity pass over 25-29 with `down`, 00, 17 and 19 (a box is carried in 00 and 19 too), the skin pass; the change
  of grip as she stops (3.4-4.2) was seen in stills only, not in a strip.
- book-00 (the other film with a carried box; `--to 40` then `--to 12`, `qa/h00.txt`, `qa/h00b.txt`): with `arc` 0.04 three
  new held-float records (a hand 1.7-2.0 cm off the box for one sample at 1.0 and at 9.88, mid-regrip); `arc` is now 0.02:
  one is left and open (June's right hand 1.7 cm off the box at 9.88, one sample), nothing passes through anything; 01 at
  0-6 rescanned with it, the same on as off (`qa/g4.txt`; 01 at 6-40 was scanned at 0.04 only). The regrip as she stops is
  quick, about 0.25 s (`strip-box-2.8-4.7.jpg`, 12 fps: under the base to 3.6, on the side from 3.8): it follows boxRestU;
  if it reads as a snatch, give BOX_UNDER its own slower ease there.
- **Next step for the standing hold (the reference's main one):** it needs the BOX moved, which this fix was told not
  to do: a rest with the base at or over the pelvis and less turn (acting2's `restUp` 0.035 / `turn` 0.6 reached, but
  filled Felix's close), or her mark a half step back (content/show), then drop `1 - boxRestU` from the weight and
  rescan. Or a one-sided under hold: the near hand under the base, the far hand on the far wall's top edge. The thumbs
  were not checked from the side; the fingers lie nearly flat (curl 0.1-0.2), the reference curls them more.
