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
 *   cheatstill sitting or standing still, the eye-line's lens cheat lets go of someone walking close by
 *              (perform.ts CHEAT_STILL: June's head whipped 137 deg in two frames as Ada left behind her chair, 20 at 4.20)
 *   breathtalk the chest and shoulders breathe in before each phrase and out through it, not on a fixed cycle (perform.ts
 *              BREATH_TALK)
 *   cheatwalk  walking, the lens cheat never takes a look further round than 2.1 rad from the front unless it truly is (perform.ts
 *              CHEAT_WALK: Felix's head turned the back of its head to the lens on his line, 06 at 1.5)
 *   glancereach GLANCE's limit on the head compares like with like: the look without the glance held in reach as the head's
 *              is (perform.ts GLANCE_REACH: June's head 6.9 deg in 0.5 ms as the bare look crossed away from the lens, 20 at 4.068)
 *   otheraim   a gesture aims at someone not yet posed this frame by the Blocking's estimate of their head, not their mark
 *              or seat (perform.ts OTHER_EST: Felix's reaching hand jumped 8.5 cm as June's sit was cued, 01 at 36.31)
 */
export const anim2On = (name: string) => animOn(name) && !ANIM_OFF.has('animr2');
