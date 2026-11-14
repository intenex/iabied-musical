/**
 * DESIGNER TOY · THE ANIMATION PASS'S SWITCHES (anim-r1, 2026-10-30; docs/progress/show-notes/pixar/pixar-anim.md).
 *
 * The user (2026-10-29): with the mouths done, "raise the rest of their animation toward Toy Story or Moana 2", calm and
 * natural, felt rather than noticed (docs/research/lipsync-pro.md §4 "Beyond the mouth"). Each change is behind a look-dev
 * switch, so one build plays it on and off for a before/after, and with every switch off a film plays exactly as main:
 *   `&toyoff=name,...` in a page, TOY_OFF=name,... for a node probe; `animr1` switches every one of them off.
 * The names:
 *   holdlife   moving holds: the head creeps into each pose instead of parking dead (follow.ts HOLD_CREEP, character.ts)
 *   overlap    the head trails the chest's turns a beat and catches up: a sit, a laugh, a lean (follow.ts HEAD_DRAG)
 *   weight     the walk vaults up over the passing pose as well as dipping after contact (perform.ts WALK_RISE)
 *   fingerwave a hand's fingers move one after another through a gesture, not as one block (hands.ts FINGER_WAVE)
 *   handlag    a two-handed gesture's second hand plays it a little behind the first (perform.ts HAND_LAG)
 *   restyield  the resting hand turned palm up gives some of it back while the other gestures (perform.ts REST_YIELD)
 *   stride     no stride longer than the legs allow: a short walk takes a step more instead of lunging (perform.ts STRIDE_CAP)
 *   fleshcalm  the cheeks' follow-through as a stiffer, damped spring with a soft ceiling, so a walk's steps don't flip them
 *              between their limits (follow.ts FLESH_CALM, face.ts FLESH_SOFT)
 *   voicewords the acting's word-timed accents (nods, brow flashes, strokes, jabs, breaths, glances) on the words as the voice
 *              says them, as the mouths are since lips-r2 (acting.ts VOICE_WORDS, wordTimes; lipsync.ts voiceWordSpans)
 *   walkhand   Felix's walking hands swing a little clear of his trouser legs (perform.ts WALK_HAND)
 */
const ANIM_OFF = new Set(
  ((typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyoff') : (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.TOY_OFF) ?? '').split(',').filter(Boolean),
);
/** is the animation pass's change `name` on (ANIM_OFF; `animr1` = all off) */
export const animOn = (name: string) => !ANIM_OFF.has(name) && !ANIM_OFF.has('animr1');
/**
 * ROUND 2 (anim-r2, 2026-10-31; pixar-anim.md "run 2 of round 2"): the parked lip and body items and the small feature-quality
 * touches, each behind its own switch as above; `animr2` switches every one of them off (main as released with anim-r1), and
 * `animr1` turns them off with round 1's. The names:
 *   fvhiss     a word's first vowel after its F or V starts where the voice starts it, so the bite holds through the hiss
 *              (lipsync.ts FV_HISS: Felix's "Fine." 01 82.2 opened 0.15 s into the "fff")
 *   hiatus     two vowels side by side said as two syllables where the voice does ("liar" was "leer", "nuclear" "nah-clear"):
 *              their own jaw beats on the voice's fit of the split (lipsync.ts HIATUS, the generator's ALT.H)
 *   breathtalk the chest and shoulders breathe in before each phrase and out through it, not on a fixed cycle (perform.ts
 *              BREATH_TALK)
 *   cheatwalk  walking, the lens cheat never takes a look further round than 2.1 rad from the front unless it truly is (perform.ts
 *              CHEAT_WALK: Felix's head turned the back of its head to the lens on his line, 06 at 1.5)
 *   otheraim   a gesture aims at someone not yet posed this frame by the Blocking's estimate of their head, not their mark
 *              or seat (perform.ts OTHER_EST: Felix's reaching hand jumped 8.5 cm as June's sit was cued, 01 at 36.31)
 */
export const anim2On = (name: string) => animOn(name) && !ANIM_OFF.has('animr2');
/**
 * ROUND 3 (anim-r3, 2026-11-13; docs/progress/anim-r3/acting.md): the acting raised toward the user's reference film (the
 * faces act each thought, the whole body takes part, the eyes lead, timing with weight), each behind its own switch as
 * above; `animr3` switches every one of them off (the films as round 2 left them). The names:
 *   express    an attitude per thought: a whole pose of the face, the head and the shoulders for each line's [tags] and
 *              each reaction, held and changed on the next thought (express.ts EXPRESS; perform.ts plays it and scales the
 *              old emotion, affect and brow keys back by its weight)
 *   eyesdown   an inward line (grief, tired, worry, hushed ...) starts with the eyes down and brings them up to the other
 *              (express.ts EYES_DOWN)
 *   eyescalm   no lid lifts off the iris: the old emotion's and affect's eye-widening capped (perform.ts LID_CALM; an
 *              attitude's own is capped in express.ts EYES_CALM, always)
 *   changeblink a blink on a change of attitude that no other blink marks (express.ts CHANGE_BLINK)
 *   evenface   the mouth's corners within 0.1 of each other and the mouth at most 0.07 to a side: no sneer on the human
 *              lips (perform.ts MOUTH_EVEN)
 *   lidtalk    speaking, the lids no lower than about four-fifths open but for a blink (perform.ts LID_TALK)
 *   quickblink a blink opens again in 0.11 s, not 0.185 (acting.ts BLINK_QUICK)
 *   standlean  standing still, an attitude's spine: in on a plea, sagging when tired or grieving (perform.ts EXPRESS_STAND)
 *   readlean   seated, a reader leans in over the page and straightens as the eyes come up (perform.ts READ_LEAN)
 *   readspan   a line read off a page is read to its next tag, not its end: the reader looks up as they start to talk
 *              (perform.ts READ_SPAN)
 *   boxhug     a carried box is in against the belly at the waist, the elbows bent, and rests on the hip when its carrier
 *              stands (perform.ts BOX_HUG)
 *   letter2    seated, a letter is held in both hands on the body's centre line; the second hand lets go to gesture, to
 *              show the page and before it is put down (perform.ts LETTER_TWO)
 *   backlap    the 'back' seated rest's far hand lies in the lap, not lifted onto the table beside the other (perform.ts
 *              BACK_LAP)
 *   softtable  a hand lying on the table has its fingers loosely together, not fanned (hands.ts HANDS.tableSoft)
 *   softmouth  June's mouth and cheeks even on both sides in a grimace or a wince: the brows and both lower lids carry it
 *              (perform.ts MOUTH_SOFT)
 *   standclose standing, the arms hang close to the body from the wider shoulders, the elbows a little bent (poses.ts
 *              STAND_CLOSE)
 *   lettergrip seated, a letter is gripped by its side edges: the thumb on its front, the fingers curled behind it, not
 *              laid on open hands (perform.ts LETTER_GRIP, hands.ts pageGripFingers)
 *   letterchest seated, the letter in both hands is read held up near the chest with the elbows in by the ribs, not out
 *              on straight arms (perform.ts LETTER_CHEST)
 *   boxunder   a carried box is held from under its base: the palms up under the bottom edge, the thumbs up the side walls
 *              (perform.ts BOX_UNDER)
 */
export const anim3On = (name: string) => anim2On(name) && !ANIM_OFF.has('animr3');
