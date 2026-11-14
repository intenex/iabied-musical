import { LAUGH_PEAKS } from '../../../show/laugh-peaks.ts';
import { CMU_LEXICON } from '../../../show/cmu-lexicon.ts';
import { lipsOn } from './face-rig.ts';
import { voiceWordSpans } from './lipsync.ts';
import { animOn, anim3On } from './anim.ts';
import { expressAt } from './express.ts';
import type { SceneInfo } from '../../../show/stage/look.ts';
import type { TimedDialogue } from '../../../show/types.ts';

/**
 * DESIGNER TOY · ACTING: what every character does at every moment beyond the blocking, read from the words, built
 * once per scene and looked up purely in t (frames render out of order; nothing is carried between calls).
 *
 *   const a = actingOf(scene)
 *   a.phrases(id)          the hand gestures: phrases of strokes, each stroke keyed to a WORD (by its text and time
 *                          in the voice timing, never a bare timestamp): a palm to the chest on "I", an open hand
 *                          toward the other on "you", fingers counting on "two", a wipe on "nobody", hands that hold
 *                          an idea's size on "everyone", a palm-up shrug on "maybe", a beat on a stressed word
 *   a.head(id, t)          head accents: a dip into each stroke, a shake on a stressed "no", a tilt on a question,
 *                          the listener's nods
 *   a.face(id, t)          brows (a flash on a question or a stroke), the listener's smile building, the breath in
 *                          before a line (the lips part), a glance down to think before answering
 *   a.affect(id, t)        what the line's [tags] carry for the face and the posture, on top of the Director's emotion:
 *                          anger (the brows slam down, the lids narrow, the corners pull down, a lean in), hurt (the
 *                          brows up in the middle, the eyes lower), fear; each beats the character's resting smile
 *   a.hits(id)             a held cup thumped down on the table, or a flat hand slapping it, on an angry line's standalone
 *                          "Don't." / "No." / "Stop."
 *   a.blink(id, t)         blinks on thought changes (a line's start, a sentence's end, a big head turn) and at rest
 *   a.dart(id, t)          eye darts: between the other's eyes, now and then to the mouth; aside while thinking
 *
 * Gesture poses (where the hand goes for each kind) are gestures.ts; perform.ts plays both. The words and their
 * classes are in WORDS below; every timing and size is a named constant.
 */

// ------------------------------------------------------------------ tunables
/** a stroke lands this long before its word's onset (s): the hand leads the voice by a frame or so */
const STROKE_LEAD = 0.05;
/** the strike itself (from the prep pose to the stroke) takes this long (s); the hand comes up from rest into the prep (the
 *  anticipation) over this long before it (at 0.32 a hand out of the lap crossed the table's edge at 2 m/s and strobed, 14's
 *  Felix at 11.10) */
const STRIKE = 0.2;
const PREP = 0.45;
/** a stroke holds through its word and this much after (s), at most HOLD_MAX in all */
const HOLD = 0.22;
const HOLD_MAX = 0.9;
/** a phrase's release back to rest (s; at 0.7 an offer coming back to the lap strobed, 16's June at 45.67) */
const RELEASE = 0.9;
/** the shortest a release is cut to, to make way for a two-handed count (s) */
const RELEASE_MIN = 0.3;
/** strokes on one hand closer than this (s, from one's hold end to the next one's prep start) chain: the hand stays up */
const CHAIN = 0.75;
/** two strokes never land closer than this (s) (0.85 before critic r12: "one half-curled hand hovers in the same pose about 2.9 s";
 *  0.6 after it; the calm pass, the user 2026-10-20: "fidgety, constantly moving") */
const MIN_GAP = 0.9;
/** about one stroke per this many seconds of a line, at most (s), by the line's energy (1.7 before critic r12, 1.15 after it;
 *  the calm pass: a talker moves on the real beats, not every stressed word) */
const STROKE_EVERY = 2.0;
/** a line shorter than this gets a stroke only if a word asks for one by its meaning (s) */
const SHORT_LINE = 0.9;
/** a plain stressed word (no class) earns a beat only past this stress score (1.35 before critic r12, 1.1 after it; the calm pass) */
const BEAT_STRESS = 1.5;
/** a gesture's size (0..1) by the line's mood: quiet / tired lines small, intense ones big */
const AMP = { quiet: 0.55, normal: 0.85, intense: 1.0 };
/**
 * WARM_OPEN: a line warm by its affect (warm at least `warm`, anger, fear and hurt under `other`) holds its plain chops out as
 * the open hand ('offer'). `__toyAB.warmopen = false` switches it off
 */
const WARM_OPEN = { warm: 0.5, other: 0.3 };
/** each character's way of moving: how many strokes (share of the most), how big, how much the hand alternates */
const STYLE: Record<string, { rate: number; amp: number; alt: number; nods: number }> = {
  // June: exhausted but precise: fewer, smaller, exact gestures; she listens with small nods
  // (critic r16: no seated character holds the forearms on the table past ~1 s through a stressed line: the other hand
  // more often, June 0.25 and Felix 0.4 before; June's rate at 0.85 put her upper arm into the table top, 01 at 57.4)
  JUNE: { rate: 0.7, amp: 0.85, alt: 0.4, nods: 0.5 },
  // Felix: quick and charming: more, bigger, the hands passing the idea from one to the other
  FELIX: { rate: 1.0, amp: 1.05, alt: 0.55, nods: 0.7 },
  OKAFOR: { rate: 0.5, amp: 0.8, alt: 0.15, nods: 0.4 },
};
/** the head's dip into a stroke (rad, at amp 1) and its little rise before it */
const HEAD_STROKE = { dip: 0.045, antic: 0.015, roll: 0.025 };
/** a stressed "no" shakes the head: amplitude (rad), cycles, over (s) */
const SHAKE = { amp: 0.07, cycles: 1.5, dur: 0.55 };
/** a question's end: the head tilts (roll, rad) and lifts (pitch, rad), the brows rise; held this long after (s) */
const QUESTION = { roll: 0.07, pitch: -0.035, brow: 0.35, rise: 0.35, hold: 0.5 };
/**
 * MIND_AS: a 'mind' word before one of `others` is offered (an open hand), after a negation within `back` words waved off;
 * before one of `held` it names an idea laid out for the other to look at, offered too ("It's a thought experiment, Senior
 * Infrastructure Engineer", 05 at 55.4: the index snapped to her temple in three frames, the same stock pose as 08's "the
 * smarter mind", review r8; `__toyAB.mindheld = false` switches `held` off)
 */
const MIND_AS = { others: new Set(['people', 'folks', 'guys', 'men', 'women', 'researchers', 'experts', 'scientists']), held: new Set(['experiment', 'experiments']), back: 4 };
/** BLINK_QUICK: a blink's opening (s) */
const BLINK_QUICK = { on: anim3On('quickblink'), open: 0.11 };
/** EXPRESS_SEAT: the most of an attitude's body (express.ts) a seated actor takes: the lean in and back (rad), the shoulders' drop */
const EXPRESS_SEAT = { in: 0.07, back: 0.04, drop: 0 };
/** TILT_EASE: a head tilt's change (the listener's beats, the pauses' tilts: tilts2) eased over this long (s) */
const TILT_EASE = 0.9;
/** look-dev: switches read at pose time (globalThis.__toyAB), as perform.ts' abOn */
const abOnA = (k: string) => (globalThis as { __toyAB?: Record<string, boolean> }).__toyAB?.[k] !== false && !TOY_OFF_A.has(k);
/** look-dev: `&toyoff=key,key` (as perform.ts' abOn) */
const TOY_OFF_A = new Set(typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('toyoff') ?? '').split(',').filter(Boolean) : []);
/** listening: a nod (rad), how long after the word it lands (s), its length (s), how often (per stressed word, before
 *  the character's own `nods` factor), and the least gap between two (s) */
const NOD = { amp: 0.06, delay: 0.18, dur: 0.42, rate: 0.35, gap: 2.4 };
/** listening: the brows flash on the other's question or exclamation (raise, over s) */
const BROW_FLASH = { raise: 0.32, dur: 0.6, delay: 0.12 };
/** before a line: the breath in (the lips part, the head lifts) over this long before the first word (s), how far */
const BREATH = { lead: 0.42, open: 0.14, lift: -0.025 };
/** before answering: a glance down to think (eyes down rad, head pitch rad), from this long before the line (s) */
const THINK = { lead: 0.75, eyes: 0.16, head: 0.035, minLen: 3.2, rate: 0.45 };
/** listening to an amused or happy line: the smile that builds (smile units) */
const SMILE_BUILD = 0.14;
/** blinks: the mean gap at rest (s; June tired, a little more), the least gap between two, a line's start blink chance,
 *  a sentence end's, a head turn's (past `turn` rad of eye-line change) */
const BLINK = { mean: { JUNE: 3.2, FELIX: 3.8, OKAFOR: 4.5, ADA: 3.0 } as Record<string, number>, minGap: 0.9, lineStart: 0.7, sentence: 0.55, listenEnd: 0.35, double: 0.12 };
/**
 * the affect a line's [audio tags] carry (0..1 each), first match per tag: each tag's own, and the line's earlier tags
 * carried on at AFFECT_CARRY (Felix's [sharp, angry, hushed] "Don't." stays angry through [voice shaking] "Don't use Ada.")
 */
const AFFECT_TAGS: [RegExp, Partial<Affect>][] = [
  [/\bangr|furious|fuming|seeth|snap|heated|fierce|outrag|livid|hiss/, { anger: 1 }],
  [/\bsharp|cutting(?! in)|biting/, { anger: 0.65 }],
  [/bitter|sarcas|scoff|contempt|exasperat|frustrat|defensive|edgy|pushing back/, { anger: 0.3 }],
  [/hurt|wounded|crack|tears|catching|shaking|grief|sorrow|defeated|ache|close to/, { hurt: 1 }],
  [/afraid|scared|dread|panic|anx|nervous|horrif|desperate|plead/, { fear: 0.8 }],
  [/haunt|\bawe|ominous|grave|chill/, { fear: 0.45, hush: 0.7 }],
  [/hush|whisper|barely|murmur|under (his|her) breath/, { hush: 0.8 }],
  [/exhaust|weary|mutter|sigh/, { hush: 0.5 }],
  [/warm|teas|laugh|amus|grin|smil|playful|charm|happy|delight|fond|tender|proud|cheer|light|wry|joke|game-show/, { warm: 1 }],
];
const AFFECT_CARRY = 0.75;
/** each affect comes on this long before its tag's first word (s: the thought before the line), over `on` (anger slams in,
 *  hurt sinks in), and fades over `off` after its span */
const AFFECT_EASE: Record<keyof Affect, { lead: number; on: number; off: number }> = {
  anger: { lead: 0.18, on: 0.12, off: 1.3 },
  hurt: { lead: 0.1, on: 0.4, off: 1.8 },
  fear: { lead: 0.12, on: 0.25, off: 1.3 },
  hush: { lead: 0.15, on: 0.35, off: 1.2 },
  warm: { lead: 0.15, on: 0.3, off: 1.5 },
};
/** an angry line plays as intense even when hushed: past this anger; hushed, its strokes this big */
const ANGER_INTENSE = 0.55;
const ANGER_HUSHED_AMP = 0.8;
/** angry: a standalone "Don't." / "No." / "Stop." is a hit (a held cup thumped down, or a flat hand slapping the table),
 *  and the word after a "don't" (what's forbidden) a stop (a flat palm toward the other); their claim to a stroke */
const HIT_WORDS = new Set(['no', "don't", 'stop', 'never', 'enough', 'nope', 'quit']);
const ANGRY_PICK: Record<string, number> = { hit: 2.5, point: 2.5, stop: 2.0 };
/** a hit: the impact lands this long before its word (s) */
const HIT_LEAD = 0.03;
/**
 * BIG_BEAT: an angry line's big beats change the silhouette (critic r10's gap 1: Felix's "Don't." was a forearm across his
 * chest, the "Ada." palm in front of it, his brows level, 16 at 30.17-32.17). An angry standalone "Don't." / "No." is a point
 * at the other at arm's length (gestures.ts BIG), the word a "don't" forbids, the sentence's last content word, a palm
 * pushed out at arm's length with a head shake (`shake` x SHAKE); round each the body comes in off the chair back
 * (`lean` rad, the head down into the brows `pitch` rad, the shoulders up `shrug`) from `on` s before the strike to `off` s
 * after the hold (a palm eases it back instead, `back` of it), a cup in hand thumped down `cupDown` s before a point's word,
 * and the stressed
 * word's brow accent in an angry line is a slam down (`slam` of browDown) instead of a lift. Big only on a line tagged `re`
 * (01's June, "frightened, almost angry" and "quietly", got a palm at arm's length on "wrong.")
 * CUT_IN: a line tagged cutting in starts its posture `lead` s ahead over `ease` s with `lean` more in, its first brow key
 * `knit` (the brows down), and a palm rises toward the other on its first content word (June's "Ten percent of everyone"
 * cutting Felix off was a neutral face with no lean, 16 at 25.12-25.46)
 */
const BIG_BEAT = { lean: 0.16, pitch: 0.07, shrug: 0.3, on: 0.2, off: 0.4, shake: 2.0, slam: 0.75, back: 0.6, cupDown: 0.22, re: /(?<!almost )\bangry|furious|sharp|snap|shout|yell|hiss/ };
/** GRID: "N rows of M" (a word matching `re` between two numbers, `nums` the number words NUMS lacks): wipe, wipe, chop, at most `gap` s apart */
const GRID = { re: /^(rows?|columns?|lines?|stacks?|piles?|by|times)$/, nums: /^(six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|twenty|thirty|forty|fifty|hundred)$/, gap: 0.3 };
const CUT_IN = { re: /cutting in|interrupt|cuts in|cuts him off|cuts her off/, lead: 0.32, ease: 0.2, lean: 0.08 };
/** at a hurt line's last word (an angry one's, `after` s past its end: the eyes stay on the other through it), the eyes drop (rad) with a blink, held `hold` s past the line */
const DROP = { eyes: 0.32, head: 0.06, hold: 0.8, min: 0.5, after: 0.12 };
/** on a reaction cut to the listener: the nod or brow flash lands this long after the cut (s), this big (share of NOD /
 *  BROW_FLASH), and a blink this long after it */
const REACTION = { delay: 0.3, nod: 1.1, brow: 0.8, blink: 1.0 };
/**
 * POSTURE: each line a posture from its tags (`back` for uncomfortable or backing off, `in` for intense or pleading,
 * `up` (the shoulders) for anxious, `slump` for defeated or exhausted): lean (rad, + in), the head's pitch (+ down) and the
 * shoulders' shrug; and a new key for the head at each phrase (a comma, a stop, a dash, a pause past `gap` s): roll and yaw
 * up to `roll`/`yaw` rad, alternating, held, eased over `ease` s a beat (`lead` s) ahead of the phrase; back to rest over
 * `out` s after the line. A cut-off line's last phrase lifts the head to the other (`cutUp`). Inside a long phrase the head
 * takes a new angle at each UPPER.beat too, `sub` of a phrase's size. (Critic r11: at roll 0.075, yaw 0.06, pitch 0.035 the
 * head "moved a few pixels" in a 480 px close tile, where Pixar's rolls 10-15 deg between phrases: elemental_68.00.) A big
 * change of angle eases over longer, up to `big.ease` s for one of `big.to` rad or more (from `big.from`): 15 deg of roll in
 * 0.3 s with the blink and the torso's pose read as a snap, critic r15 at 16 34.84-34.93
 */
const POSTURE_TAGS: [RegExp, { lean: number; pitch: number; shrug: number }][] = [
  [/uncomfort|backing off|defensive|recoil|retreat|wary|sheepish|caught/, { lean: -0.13, pitch: 0.05, shrug: 0.35 }],
  [/intense|plead|urgent|insist|press|cutting in|firm|angry|sharp/, { lean: 0.12, pitch: 0.02, shrug: 0 }],
  [/anxious|nervous|tense|afraid|scared|panic|shaky/, { lean: 0.02, pitch: 0.02, shrug: 0.5 }],
  [/defeated|exhaust|weary|resigned|tired|deflat/, { lean: 0.05, pitch: 0.06, shrug: -0.25 }],
  // (grief: the shoulders drop and the spine rounds; critic r13: "the upright torso never slumps", 16 counting-her)
  [/hurt|sad|grief|close to tears|voice catching|crying|tearful|heartbroken/, { lean: 0.09, pitch: 0.07, shrug: -0.4 }],
];
const POSTURE = { gap: 0.22, roll: 0.08, yaw: 0.06, pitch: 0.035, ease: 0.5, lead: 0.12, out: 0.7, cutUp: 0.06, minPhrase: 0.35, sub: 0.55, big: { from: 0.12, to: 0.28, ease: 0.5 } };
/**
 * COUNTER: a listener answers the speaker's posture with its opposite, so the two never mirror (critic r6: both siblings
 * leaning in on their forearms in mirror image, 01 at 56.9-59.8): against a lean in, back by `back` of it (at least `min`
 * rad) with the head tilted `roll`; from `from` s into the line, eased over POSTURE.ease, out after it
 */
const COUNTER = { back: 0.6, min: 0.05, roll: 0.05, from: 0.4 };
/** a blink within `after` s after a cut onto this actor moves to `before` s before the cut */
const CUT_BLINK = { after: 0.32, before: 0.14 };
/**
 * eye darts: on a held look at someone, the eyes rest on one of their eyes and now and then move to the other, `across` rad
 * each side of the middle (~4 deg between the two: eyes 6 cm apart at about a metre), one every `gap` [min, max] s, moved
 * onto the nearest word start within `snap` s; listening, `mouthChance` of them go down to the mouth (`mouth` rad) and back
 * up to an eye after `mouthHold` [min, max] s; each move over `move` s (a saccade: a frame or two). (Run 5, the user: "the
 * eye movements are a little jerky and all over the place": darts were ±0.14 rad, a 16 deg swing, every 0.6-1.8 s, sized
 * for the critics' 480 px strips, 1.0-1.7 gaze shifts a second in every close; a real listener holds on the speaker's face
 * for seconds)
 */
const DART = { gap: [2.4, 4.8] as const, snap: 0.3, across: 0.035, mouth: 0.06, mouthChance: 0.12, mouthHold: [0.5, 0.9] as const, move: 0.05 };
/**
 * UPPER: the upper face keeps acting through a line (critics r6-acting and r6-face: the brows, lids and eyes were set once
 * per line while only the mouth ran, "no 6 tiles in a row with the same brow and the same eyes").
 * Speaking: a brow KEY at each phrase (KEYS, chosen by the line's affect and tags, never the one before, the higher side
 * alternating, × `mood` by the line's mood), eased in `lead` s ahead over `ease`, back to rest `out` s after the line, and
 * inside a long phrase a new key every `beat.every` s on a word's start (none closer than `beat.min`): never one held shape
 * through a line; a FLASH (the accent) on each stressed word (stress ≥ `flashMin`, at most one per `flashGap` s: both
 * brows up to `flash` × the word's weight on the face rig's channels, the far side from the lens higher (perform.ts
 * ACCENT), over `flashDur`; × `accMood[0]` + `accMood[1]` × the line's AMP; a pronoun's claim less by `accPronoun`) with a head accent (`nod` rad down on the word, back over ~5 frames) where no stroke dips
 * it (critic r10's largest gap: "JOB" in 01 at 40.13 had no brow and no head, the brows one shape for 2.3 s; the flash was
 * 0.26, a 2-3 px move in a 480 px close tile, and only past stress 1.25). Run 3, critic r11 ("2-3x what's in"): the nod
 * is `nod` rad (6-7 deg), from `nodLead` s ahead of the word, its peak 0.02 s before the word starts, 1-2 frames before the jaw (pixar-face: the jaw peaks 0.03-0.06 s after the start), with
 * an `nodOver` overshoot back up before it settles; every other accent (`tiltShare` of them) is a tilt instead, toward the
 * far side; on a negation, in a hurt, afraid or sad line, and on every other accent of the rest, the brows' accent is a
 * KNIT (the inner brows up `knit.worry`, one side `knit.asym` of the other, and together `knit.angry`, the lids narrowing
 * `knit.squint`) instead of the lift; the chest leans `chest` rad into each head accent `chestLead` s before it (critic
 * r13: the torso a locked block); a THOUGHT CUT at a sentence's end (`cut.re`, gap ≥ `cut.gap` s) in a line of
 * `cut.minLine` s or more, `cut.rate` of them, none within `cut.every` s of the last: the eyes away `cut.x` rad across and
 * `cut.y` down (or up, a third of them), held `cut.dur` [min, max] s into the next sentence (back by `cut.end` s before the
 * line's end; none shorter than `cut.min`), the head `cut.head` of it over `cut.headMove` s, with a blink. (Run 5: at every
 * comma and sentence break, a third of them, 0.2 rad for 0.3-0.5 s, they read as flicks, "jerky and all over the place")
 * Listening (to another's line, from `listen.from` s in to `listen.after` s after it): an ATTITUDE key (KEYS × `attitude`,
 * by the speaker's affect: worry for anger or hurt, interest for a question, otherwise doubt, interest or focus, hashed),
 * a new one every `opinion` [min, max] s round the line's own set,
 * and something small every `every` s (a one-sided brow `flick`, a lip `press`, a narrowing `squint`, a held head `tilt`
 * rad), never the same twice running, each over `dur` s.
 */
const UPPER = {
  lead: 0.1, ease: 0.2, out: 0.5, mood: { quiet: 0.75, normal: 1, intense: 1.2 } as Record<string, number>,
  flash: 1.25, flashDur: 0.4, flashMin: 1.4, flashGap: 0.9, nod: 0.045, nodLead: 0.14, nodOver: 0.3, tiltShare: 0.4, accMood: [0.6, 0.4] as const, accPronoun: 0.5,
  knit: { worry: 1.05, asym: 0.7, angry: 0.3, squint: 0.15 },
  chest: 0.07, chestLead: 0.06,
  beat: { every: 1.3, min: 1.0 },
  cut: { x: 0.15, y: 0.09, dur: [0.7, 1.2] as const, rate: 0.5, minLine: 2.5, gap: 0.1, head: 0.3, headMove: 0.35, every: 3.5, end: 0.3, min: 0.5, re: /[.!?…]/ },
  listen: { from: 0.25, after: 0.4, every: [1.4, 2.4] as const, flick: 0.4, press: 0.5, squint: 0.25, tilt: 0.06, dur: 0.45, attitude: 0.6, nudge: 0, opinion: [2.6, 3.6] as const },
};
/**
 * LISTEN: the listener's track through another's line (critic r8's largest gap: "between lines nobody thinks"; 01's Felix
 * held one face for 3 s through June's "If anyone builds a superintelligence", his eyes on the table). From the line's start
 * to `after` s past it:
 *  - AWAY beats, a thought: the eyes go down (`y` rad, up instead for `upShare` of them) and to one side (`x`, ±18%), the
 *    head following `lag` s behind by `head` of the eyes' turn, the lids following the eyes down (`lids`), held `dur` s (cut
 *    short to end `clear` s before a reaction, the eyes on the speaker for it, and `tail` s before the line's end; none
 *    shorter than `minDur`); only in a line of `minLine` s or more, at a break in it (a phrase's end) from `first` s in, the
 *    next no sooner than `every` [min, max] s after the last one ended (across lines); a blink on the way back (`blinkBack`
 *    of them). Each eye move takes `move` s, the head's `headMove`. (Run 5, the user: "the eye movements are a little jerky
 *    and all over the place": one every 2-3 s for 0.36-0.55 s, 0.18-0.30 rad, read as nervous flicks; a listener holds on
 *    the speaker and looks away only now and then, a thought held about a second)
 *  - on the speaker, the lids a little open (`open`, − lids), so the look reads from a lens above or beside it
 *  - REACTIONS on the line's most stressed words (stress ≥ `stress`, one per `per` s of line and at least one, `gap` s
 *    apart): `lead` s after the word starts the inner brows go up (`worry`, one side `asym` more) with a lift (`raise`), the
 *    lips press (`press`) or one corner tucks (`corner`), the head nods (`nod` rad) or tilts (`tilt` rad); up over `on` s,
 *    held `hold` s, down over `off` s
 *  - a warm line (warm, no anger, fear or hurt) is answered warmly: a smile (`warmSmile`), the brows up a little
 *    (`warmRaise`), the head tilted (`warmTilt`) instead of the worried brows; a word that names the listener (their name or
 *    a pet name, `address`) always gets a reaction (Ada's tilt and smile on Felix's "bug", 19 at 61.22)
 *  - a word that gives in (`concede`: "Fine.") is a sag: the shoulders drop (`sagShrug`), the head dips (`sagDip` rad), the
 *    lids lower (`sagLids`) and the lips part on an exhale (`sagOpen`), held `sagHold` s longer than a reaction (June at the
 *    kettle on Felix's "One try. Fine.", 14 at 2.04)
 *  - the scene's last line, warm, answering the listener's own question (the line before, theirs, asks one): taken in
 *    `button` s after it ends with a soft laugh out (a sag and a warm smile at once; `__toyAB.warmbutton = false` switches it off)
 *  - the BODY: a weight shift at the line's middle (a posture key: lean `shift` rad back or in, the head's roll `roll`) in a
 *    line of `shiftMin` s or more, and another every ~`swayEvery` s after it, alternating, `sway` of the size, every other
 *    with a shoulder lift, each reaction leaning in `reactLean` rad with the shoulders up `reactShrug`, and a breath in the
 *    shoulders (`breath`, a `breathT` s cycle) through the line, and the resting hand on its side curls toward a loose fist (`curl` of the way) from the
 *    first reaction to `release` s after the line
 */
const LISTEN = {
  after: 0.3, minLine: 3.5, first: 2.0, every: [8, 12] as const, dur: [0.9, 1.6] as const, minDur: 0.8, clear: 0.15, tail: 0.45,
  x: 0.17, y: 0.12, upShare: 0.2, head: 0.45, lag: 0.12, move: 0.06, headMove: 0.45, lids: 0.12, open: 0.1, blinkBack: 0.7,
  stress: 1.25, per: 3.5, gap: 1.0, lead: 0.04, worry: 1.0, asym: 0.35, raise: 0.3, press: 0.6, corner: 0.45, nod: 0.06, tilt: 0.06,
  on: 0.1, hold: 0.3, off: 0.45, headOn: 0.4,
  shift: 0.06, roll: 0.05, shiftMin: 1.6, swayEvery: 2.5, sway: 0, curl: 0.75, release: 0.6,
  reactLean: 0.07, reactShrug: 0.15, breath: 0.22, breathT: 3.2,
  warmSmile: 0.6, warmRaise: 0.22, warmTilt: 0.14, address: /^(bug|sis|kiddo|kid|buddy|honey|sweetie|love|pal)$/,
  concede: /^(fine|okay|ok|alright|whatever|deal)$/, sagShrug: -0.45, sagDip: 0.07, sagLids: 0.14, sagOpen: 0.14, sagHold: 0.5,
  button: 0.12,
};
/**
 * GREET: someone arriving is met (critic r8: June and Felix held the same closed smile as Ada came in, 19 at 58.98-60.48). A
 * scripted look at a castmate who walks on then is answered `delay` s after it, for `dur` s: moved (the actor's own last line
 * hurt or moved) with the brows' middles up (`worry`) and a tilt (`tilt` rad), else delighted with the brows up (`raise`) and
 * the chin up (`lift` rad); a smile either way (`smile` × `share` per kind)
 */
/**
 * HURT_BEAT: a hurt line's first sentence is played through the body in three poses (critic r16's largest gap, "emotion lives
 * only above the collar": June's "I'm not using her." held one pose for 2.4 s, 16 at 32.51-34.93): A, the first-person word,
 * the near hand flat on the sternum ('self') and the body up square (`a`); B, the next stressed word, the other hand grips the
 * cardigan's front ('grip', the first hand held up with it) and the shoulders go up toward the ears, the chin back, the head
 * tilted away (`b`); C, the sentence's last word, both hands sink to the lap ('lap', landing `lapAfter` s after the word ends, held into the
 * pause up to `lapHold` s, the phrases still up cut back to `release` s to make way) on an exhale, the shoulders below where
 * they started, the spine curled, the head dropped and turned away (`c`). A line is hurt by its affect (hurt ≥ `hurt`) or its
 * tags (`re`), not angry; the strokes `gap` s apart at least
 */
const HURT_BEAT = {
  hurt: 0.4, re: /hurt|tears|grief|sad|voice catching|close to tears|broken/, gap: 0.12, lapHold: 1.6, release: 0.2, lapAfter: 0.15,
  a: { lean: -0.03, shrug: 0.1 }, b: { lean: 0, shrug: 0.6, pitch: -0.04, roll: 0.08 }, c: { lean: 0.12, shrug: -0.6, pitch: 0.14, yaw: 0.18 },
};
/**
 * TORSO: the speaker's torso takes a new pose on each stressed word and holds it (critic r15's largest gap, the third critic
 * running: "every stressed word moves the chest or shoulders ... each new idea a new torso pose held at least 4 frames ... the
 * spine never exactly vertical, the shoulders never exactly level"; UPPER.chest's 4 deg bump didn't read). On each accented
 * word (UPPER's flashes, at least `minGap` s apart) from `lead` s before it: the spine in `lean` rad (a number or a big word
 * in from the hips, `big`; every third plain one back, half of it), to a side `sway` rad and turned `twist` rad, the side
 * alternating word by word, the shoulder on the side leant to up `shrug` and the other down `other` of it; a negation curls in (`neg`:
 * further in, the shoulder higher, the head down `neg.pitch`); all × the word's weight (0.6 + 0.3 stress, at most 1.4) ×
 * (`amp`[0] + `amp`[1] × the line's energy). In a line of `dropMin` s or more (not an angry one) each sentence ends on an
 * exhale (`drop`: the shoulders down, the head forward `drop.pitch`, the spine a little in) `dropLead` s before its last word
 * ends, the line's last held `dropHold` s past it; a statement's end only (".", "…"), never in a line tagged `noDrop`. Each pose arrives over `attack` s, `over` past it and back over `settle` s; out to
 * rest over `out` s from `outDelay` s after its line
 */
const TORSO = {
  lead: 0.12, minGap: 2.2, attack: 0.4, over: 0.06, settle: 0.3, out: 0.6, outDelay: 0.25,
  lean: 0.045, sway: 0.02, twist: 0.035, shrug: 0.3, other: 0.35, amp: [0.75, 0.25] as const,
  big: { lean: 0.16 }, neg: { lean: 0.14, shrug: 0.8, pitch: 0.06 },
  drop: { lean: 0.07, shrug: -0.55, pitch: 0.13 }, dropMin: 1.2, dropLead: 0.12, dropHold: 0.5, noDrop: /laugh|triumph|amused|delight|excited|teas|playful|bright/,
};
/**
 * LISTEN_MOVE: a seated listener's posture changes through the others' lines (main on critic r14's gap: at the pack's 480 px
 * the listening Felix of 01 56.91-59.83 sat as one block, the waves under 10 deg unreadable; "at least one
 * silhouette-changing event per 3 s of listening"). In the actor's own order (`order`, round again), back into the chair
 * (`back`) or in over the forearms (`fwd`), perform.ts LISTEN_MOVE's lean times `amp` [min, max], in over `in` s, held
 * `hold` [min, max] s, out over `out` s, one starting every `every` [min, max] s from `first` s into a stretch listened through
 * (the others' lines `join` s apart or less are one), none ending past the stretch's end; seated and settled throughout, and
 * clear of the actor's own take-ups and put-downs by `hands` [before, after] s (one 0.8 s after Felix set his glass down
 * snapped his fingers 4.4 px, 01 at 97.23)
 */
const LISTEN_MOVE = {
  first: 2.0, every: [7, 10] as const, in: 0.8, hold: [1.5, 2.5] as const, out: 0.9, amp: [0.45, 0.6] as const, join: 1.2, hands: [1.0, 1.8] as const,
  order: { FELIX: ['back', 'fwd'], JUNE: ['fwd', 'back'], ADA: ['fwd', 'back'], OKAFOR: ['back', 'fwd'] } as Record<string, ('back' | 'fwd')[]>,
};
const GREET = { delay: 0.3, dur: 1.7, worry: 0.45, raise: 0.4, tilt: 0.08, lift: 0.05, smile: 0.5, share: { moved: 0.6, delight: 1 } };
/**
 * GREET_POSE: two or more seated people turning to someone who walks on don't take one pose (critic r17: "our adults at the
 * same height, both leaning in", 19 at 58.98-61.40; Pixar's two-shots play one high and open against one low and closed):
 * the greeter who speaks first after the arrival sits back into the chair, open (a LISTEN_MOVE 'back'), every other one comes
 * in over the forearms, the shoulders up, closed (a 'fwd'), `amp` of a listener's move (by kind), from the greet (GREET.delay after the
 * look) to the look's end (at least `min` s), seated and settled throughout; the listener's own moves give way to it
 */
const GREET_POSE = { amp: { back: 1.5, fwd: 1.6 }, min: 2.5 };
/**
 * LIFE: inside a spoken line no face holds past `gap` s with nothing changing (critic r8: June's close-ups held one face for
 * ~2 s, 01 at 39.8-41.2, 16 at 33.8-34.9). Where the brow keys, flashes and thought cuts leave a longer stretch, a small
 * beat every `every` s on the nearest word, in turn: a squint, a held head re-tilt (`roll` rad), a one-sided brow flick
 * (run 5: no more quick glances, 0.08 rad for 0.32 s, among them: the eyes stay on the listener between real thoughts). A
 * pause of `pause` s or more inside a line is a thought: the eyes go down (`pauseY`) and away (`pauseX`) over it if that
 * leaves them away `pauseEyes` s or more, a swallow (the lips press) in its middle,
 * the head to a new tilt (`pauseTilt` rad), a breath before the next word, back from `back` s before it with a blink, the
 * eyes over `backEyes` s and the head over `backHead`; at `pauseKnit.at` of the way to the return, a brow beat over
 * `pauseKnit.dur` s (a hurt line: UPPER.knit's worry times `pauseKnit.amp`, the side by turns; any other: a one-brow flick);
 * and a hurt line's pause holds the mouth's grief (`pauseGrief`: the corners down `d` [lead side, other] and the chin up,
 * UPPER's mouth units before perform.ts scales them, about 0.55/0.4 and 0.4 on the face; in over `in` s from the pause's
 * start, out over `out` s into the next word; pixar-face's numbers for a grief that reads at 480 px)
 */
const LIFE = { gap: 2.2, every: 1.8, pause: 0.6, roll: 0.03, pauseEyes: 0.45, pauseX: 0.09, pauseY: -0.15, back: 0.34, backEyes: 0.14, backHead: 0.4, pauseTilt: 0.07, pauseKnit: { at: 0.6, dur: 0.55, amp: 1.0 }, pauseGrief: { d: [1.1, 0.8] as const, chin: 0.8, in: 0.3, out: 0.35 } };
/**
 * LAUGH: a laugh moves the body, not just the face (critic r8: June's laugh in 19 at 50.98-51.82 and Felix's "Ha!" in 01 at
 * 89.55 were open grins on still bodies). A laugh is a [laugh] tag's span (as perform.ts plays the mouth: at least `min` s);
 * through it "ha" pulses every `period` s from `first` s in (the first on a spoken "Ha!" if there is one, the biggest), each
 * smaller by `decay`, none in its last `tail` s. Through the span the head tips back `back` rad and the shoulders rise
 * `shrug`; on each pulse the head and shoulders go up and back (`bob` rad, `shrugBob`, the spine back `leanBob`), then down
 * and forward (`fwd` rad of spine lean between pulses), the eyes squeezing shut at its peak (`shut` of a blink), the cheeks
 * up (perform.ts LAUGH_CHEEK). `soft` scales a soft, tired or moved laugh. A moved or tender laugh (`chestTags`) puts a hand to
 * the chest ('self') from `chest` s in, held `chestHold` s past the laugh's end (into the words after it; let go at the laugh's end, it
 * came down through the other hand resting on the table's edge, 19 at 52.38), and since run 3 every laugh but a slapping one
 * (`slapTags`, which slaps the table on its "Ha!") does; it opens with the chest lifting and the spine arching back (`arch`:
 * lean rad, the shoulders up, up over `rise` s and gone by `dur`), and the body curls forward from the arch's end (`curl`:
 * lean and head down, the shoulders up and in, held `hold` s past the laugh, out over `out` s); the hand leaves the chest
 * `chestHold` s after it (critic r13: "the hand glued to her chest 2.3 s", "shoulders and chest stay put", 19 at 50.9-53.3).
 * (Critic r16: at a `period` of 0.18 s the pulses were 2 frames apart at 12 fps and the laugh read as one pose over in ~4
 * frames, 01 at 89.55; now 0.3 s, 3-4 frames apart, three of them in a `min` 0.9 s laugh, the last in the curl. At a `min`
 * of 1.4 the hand on the chest held through the longer curl and the chest rule drove it 9-12 cm into June's chest and
 * waist as she stood, 01 at 30.4-32.1, keeper.)
 * The pulses snap to the laugh's audible peaks within `snap` s (src/show/laugh-peaks.ts, made by tools/toyact/laughpeaks.mts
 * from the final mix), on the clock where there are none; a pulse with no peak near it in a laugh that has some is `quiet`
 * times as big (it fell in the quiet between two "ha"s); the body's laugh still times from the biggest on the clock (`c`).
 * Before the biggest pulse, an anticipation (`antic`: the chin dips `head` rad and the shoulders drop `shrug` over the `dur` s
 * ending `lead` s before it); through the laugh the head tilts `tilt` rad to one side. (Run 2, critic r9: in the shipped wide the
 * laugh didn't read at all below the face: the period was 0.21, the tip back 0.07, the curl 0.05, the shrug 0.25 and its bob 0.5)
 */
const LAUGH = {
  min: 0.9, period: 0.3, first: 0.12, decay: 0.1, tail: 0.18, rise: 0.08, fall: 0.16,
  back: 0.15, shrug: 0.4, bob: 0.08, shrugBob: 0.4, leanBob: 0.04, fwd: 0.09, shut: 0.75,
  antic: { lead: 0.05, dur: 0.1, head: 0.09, shrug: 0.3 }, tilt: 0.1,
  snap: 0.15, quiet: 0.4, soft: 0.7, chest: 0.15, chestHold: 0.3, chestMax: 0.6, chestTags: /moved|tender|touched|tired laugh/, slapTags: /cackl|guffaw|howl|slap/,
  curl: { lean: 0.16, pitch: 0.1, shrug: 0.25, in: 0.3, hold: 0.25, out: 0.55 },
  arch: { lean: -0.2, shrug: 0.35, rise: 0.12, dur: 0.45 }, seatBack: 0.4,
};
const HA_WORDS = new Set(['ha', 'haha', 'hah', 'heh', 'hahaha']);
/**
 * the brow keys: raise, worry (the middles up), angry (down and knit) per side, the lids (+ lower) and squint; and what the
 * mouth does with them between words: the corners down (dL/dR), a corner tucked (mL/mR, a held-back smile or a wince), the
 * mouth pulled to one side (side, + to the character's left), the chin bunched (chin). × KEY_GAIN
 */
interface BrowKey { rL: number; rR: number; wL: number; wR: number; aL: number; aR: number; lids: number; squint: number; dL: number; dR: number; mL: number; mR: number; side: number; chin: number }
const K0 = { dL: 0, dR: 0, mL: 0, mR: 0, side: 0, chin: 0 };
const KEYS: Record<string, BrowKey> = {
  lift: { ...K0, rL: 0.34, rR: 0.16, wL: 0, wR: 0, aL: 0, aR: 0, lids: -0.05, squint: 0 },
  skeptic: { ...K0, rL: 0.44, rR: -0.06, wL: 0, wR: 0, aL: 0, aR: 0.24, lids: 0.04, squint: 0.14, mR: 0.3, side: -0.12 },
  knit: { ...K0, rL: 0, rR: 0, wL: 0.1, wR: 0.12, aL: 0.34, aR: 0.26, lids: -0.06, squint: 0.14, dL: 0.12, dR: 0.12, mL: 0.22 },
  plead: { ...K0, rL: 0.08, rR: 0.02, wL: 0.44, wR: 0.32, aL: 0, aR: 0, lids: 0.02, squint: 0, dL: 0.22, dR: 0.15, chin: 0.2 },
  wince: { rL: 0.05, rR: 0, wL: 0.45, wR: 0.22, aL: 0, aR: 0.08, lids: 0, squint: 0.3, dL: 0.08, dR: 0.25, mL: 0, mR: 0.35, side: -0.25, chin: 0.1 },
  flat: { ...K0, rL: 0.1, rR: -0.03, wL: 0, wR: 0, aL: 0, aR: 0.06, lids: 0.03, squint: 0.06 },
  open: { ...K0, rL: 0.22, rR: 0.28, wL: 0.12, wR: 0.08, aL: 0, aR: 0, lids: -0.08, squint: 0 },
};
/**
 * the keys' size on the rig, the brows (at 1-1.4 they barely moved in a medium shot, 16 at 22.5-25; the lab's full
 * expressions are ~1), the lids and squint (browDown lowers the upper lid too: at the brows' gain he looked asleep), the mouth
 */
const KEY_GAIN = { brow: 2, lid: 0.8, mouth: 1.4 };
const GAIN_OF: Record<keyof BrowKey, number> = { rL: KEY_GAIN.brow, rR: KEY_GAIN.brow, wL: KEY_GAIN.brow, wR: KEY_GAIN.brow, aL: KEY_GAIN.brow * 0.8, aR: KEY_GAIN.brow * 0.8, lids: KEY_GAIN.lid, squint: KEY_GAIN.lid, dL: KEY_GAIN.mouth, dR: KEY_GAIN.mouth, mL: KEY_GAIN.mouth, mR: KEY_GAIN.mouth, side: KEY_GAIN.mouth, chin: KEY_GAIN.mouth };
/** a key with its sides swapped */
const flipKey = (K: BrowKey): BrowKey => ({ rL: K.rR, rR: K.rL, wL: K.wR, wR: K.wL, aL: K.aR, aR: K.aL, lids: K.lids, squint: K.squint, dL: K.dR, dR: K.dL, mL: K.mR, mR: K.mL, side: -K.side, chin: K.chin });
/** which keys a line's phrases draw on, by its tags (the first match) or affect */
const KEY_SETS: [RegExp, string[]][] = [
  [/uncomfort|backing off|defensive|sheepish|caught|wary|anxious|nervous|worried|tense|afraid|scared/, ['wince', 'plead', 'flat', 'lift']],
  [/angry|furious|sharp|cold|hard|firm|urgent|intense|insist/, ['knit', 'skeptic', 'knit', 'flat']],
  [/sad|hurt|voice catching|defeated|resigned|haunt|hushed|quiet|exhaust|tired|weary/, ['plead', 'flat', 'wince', 'open']],
  [/warm|teas|laugh|amused|delight|playful|wry|dry|grin/, ['lift', 'skeptic', 'open', 'flat']],
];
const KEYS_DEFAULT = ['lift', 'flat', 'skeptic', 'knit', 'open'];

// ------------------------------------------------------------------ the words
type WordClass = 'self' | 'you' | 'neg' | 'num' | 'big' | 'small' | 'doubt' | 'deic' | 'mind' | 'many' | 'plain';
const WORDS: Record<Exclude<WordClass, 'plain' | 'num'>, Set<string>> = {
  self: new Set(['i', "i'm", "i've", "i'd", "i'll", 'me', 'my', 'mine', 'myself']),
  you: new Set(['you', "you're", "you've", "you'd", "you'll", 'your', 'yours', 'yourself']),
  neg: new Set(['no', 'not', 'nobody', 'never', 'nothing', 'none', "can't", 'cannot', "don't", "won't", "isn't", "doesn't", "didn't", "aren't", "wasn't", "shouldn't", "couldn't", "wouldn't", 'nowhere', 'neither', 'nope', 'stop']),
  big: new Set(['every', 'everyone', 'everything', 'everybody', 'all', 'whole', 'world', 'earth', 'entire', 'smarter', 'smartest', 'huge', 'enormous', 'superintelligence', 'forever', 'always', 'infinite', 'everywhere', 'anyone', 'anything', 'country', 'humanity', 'billions', 'millions', 'hundred', 'hundreds', 'thousand', 'thousands', 'million', 'billion']),
  // ("lots of things": a palm-up fan out to the side with the shoulders up, one hand; critic r12, 12 at 12.29)
  many: new Set(['lots', 'many', 'things', 'much', 'plenty', 'most']),
  small: new Set(['little', 'tiny', 'small', 'bit', 'few', 'inch', 'slightly', 'barely', 'exact', 'exactly', 'precisely', 'percent', "percent's", 'percentage', 'fraction', 'sliver']),
  // (critic r12: "an index tap to the temple on 'Minds'", 12 at 11.71)
  mind: new Set(['mind', 'minds', 'think', 'thinks', 'thinking', 'thought', 'brain', 'brains', 'idea', 'ideas', 'smart', 'clever', 'remember', 'imagine']),
  doubt: new Set(['maybe', 'might', 'perhaps', 'guess', 'probably', 'suppose', 'somehow', 'whatever', 'unless', 'somebody', 'someone', 'something']),
  deic: new Set(['this', 'that', 'these', 'those', 'there', 'here', 'that.', 'it']),
};
/**
 * KNOW: "know"/"knows" is not a 'mind' word (review r6: the index to the temple on "I know.", "I don't know." and "Nobody
 * knows." read "think!", "I'm clever", the wrong meaning) and takes no stroke of its own, except not knowing: a "know" with a
 * negation up to `back` words before it in its sentence ("I don't know.", "Nobody knows.") is 'doubt', a palm-up shrug
 * (`amp` of the line's stroke size) that wins the pick over the negation beside it (`pick` added to its score). A short
 * "I know." (agreeing; the sentence "I know" alone) has no stroke on either word, a nod instead (`nod` x NOD.amp, its bottom
 * `nodAt` s into the word)
 */
const KNOW = { words: new Set(['know', 'knows']), back: 2, amp: 0.75, pick: 0.6, nod: 1.0, nodAt: 0.12 };
/**
 * VOCATIVE: a name or pet name said to someone, set off by a comma and ending the sentence ("Yeah, bug."), is a 'you' word: the
 * hand goes to the one addressed (critic r17: Felix's "Yeah, bug" to Ada was a low beat beside his resting hand, the two
 * read as a mirrored pair, 19 at 60.98-61.40)
 */
const VOCATIVE = new Set(['bug', 'kiddo', 'buddy', 'sweetheart', 'sweetie', 'honey', 'love', 'ada', 'june', 'felix']);
/** the numbers six to ten as they are (a two-handed count) */
const NUMS_FULL: Record<string, number> = { six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const NUMS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 5, seven: 5, eight: 5, nine: 5, ten: 5, first: 1, second: 2, third: 3, once: 1, twice: 2, both: 2 };
/** function words never take a beat of their own */
const FUNC = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'and', 'or', 'but', 'is', 'are', 'was', 'were', 'be', 'been', "it's", "that's", 'for', 'with', 'as', 'by', 'from', 'so', 'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would', 'can', 'could', 'should', 'just', 'than', 'then', 'if', 'what', 'they', 'them', 'their', 'we', 'us', 'our', 'he', 'she', 'his', 'her', 'its', 'oh', 'um', 'uh', 'well', 'yeah', 'okay', 'ok', 'get', 'gets', 'got', 'some', 'into', 'up', 'out', 'about', "they're", "we're", "there's", "what's", 'how', 'who', 'when', 'where', 'why', 'which', 'like', 'too', 'very', 'really']);
/** each class's claim to a stroke, before the word's stress is added */
const CLASS_PRIORITY: Record<WordClass, number> = { num: 1.2, big: 1.0, you: 0.9, neg: 0.95, self: 0.75, doubt: 0.8, small: 0.7, deic: 0.35, mind: 0.85, many: 0.9, plain: 0 };

export type GestureKind = 'self' | 'you' | 'point' | 'count' | 'count2' | 'wipe' | 'big' | 'small' | 'shrug' | 'beat' | 'chop' | 'offer' | 'stop' | 'hit' | 'temple' | 'grip' | 'lap';

export interface Affect {
  anger: number;
  hurt: number;
  fear: number;
  /** hushed, haunted, whispered: no smile, the face stilled */
  hush: number;
  /** warm, teasing, laughing: the resting smile is the character's own (otherwise a line plays from neutral) */
  warm: number;
}

export interface Stroke {
  kind: GestureKind;
  /** when the stroke lands (s) and when its hold ends */
  tS: number;
  tH: number;
  /** 0..1 size */
  amp: number;
  /** count: how many fingers */
  n?: number;
  /** the word it's keyed to, and its line's index */
  word: string;
  line: number;
  /** a hash in 0..1 for this stroke (variation in the pose) */
  h: number;
  /** a big beat (BIG_BEAT): out at arm's length, clear of the body's outline, the body leaning in behind it */
  big?: boolean;
  /** HURT_BEAT: on the other hand, joining the stroke before it (held up with it) */
  other?: boolean;
  /** VOICE_WORDS: tS in the line's own times (its word's s0 or s1), the seed of its hand and blink */
  sS?: number;
}
export interface Phrase {
  /** the hand: 'P' the primary (the camera's side), 'S' the other, 'B' both */
  hand: 'P' | 'S' | 'B';
  t0: number;
  t1: number;
  strokes: Stroke[];
}

interface Word {
  text: string;
  bare: string;
  t0: number;
  t1: number;
  cls: WordClass;
  stress: number;
  /** punctuation right after it */
  punct: string;
  /** the gap to the next word (s) */
  gap: number;
  /** KNOW: no stroke of its own (a plain "know", or "I know."'s two words), though it keeps the place in the pick it had as
   *  a 'mind' word (`pickAs`), so no other word's stroke moves; `unsure`: not knowing, the shrug */
  still?: boolean;
  pickAs?: WordClass;
  unsure?: boolean;
  /** RATIO: the second number of "one in ten": counted as the first (this many fingers, one hand) */
  ratio?: number;
  /** STRESS_TIME: when its stressed syllable starts, where that isn't its first (a longer word's accent lands on it) */
  ts?: number;
  /** VOICE_WORDS: the word's start and end in the line's own times, the seeds of its random choices (the voice moves the
   *  word's accents, it doesn't re-roll them: which hand, a nod or not, a tilt or a nod, a blink) */
  s0: number;
  s1: number;
  /** MIND_AS: a 'mind' word's stroke in place of the index at the temple */
  mindAs?: GestureKind;
}

interface Pulse {
  t: number;
  dur: number;
  amp: number;
}

interface ActorActing {
  phrases: Phrase[];
  /** head accents: dips at strokes (t = the stroke), shakes, question tilts */
  dips: Pulse[];
  shakes: Pulse[];
  tilts: { t0: number; t1: number; amp: number; sg: number }[];
  /** listening */
  nods: Pulse[];
  flashes: Pulse[];
  breaths: number[];
  thinks: { t0: number; t1: number }[];
  smiles: { t0: number; t1: number; amp: number }[];
  /** speaking brows on strokes */
  browPulses: Pulse[];
  blinks: number[];
  darts: { t: number; x: number; y: number }[];
  /** the tags' affect: spans with their levels */
  affects: { t0: number; t1: number; a: Affect }[];
  /** hits: the impact times */
  hits: number[];
  /** the eyes dropping at a hurt or angry line's end */
  drops: { t0: number; t1: number; amp: number }[];
  /** the posture keys: from t0, held to the next; each line's run ends at `end` */
  poses: { t0: number; end: number; lean: number; pitch: number; roll: number; yaw: number; shrug: number }[];
  /** UPPER: the brow keys (speaking, and the listener's attitude), from t0 held to the next, to rest after `end` */
  browKeys: { t0: number; end: number; k: BrowKey }[];
  /** LIFE.pauseGrief: a hurt line's pause held with the mouth's corners down and the chin up */
  griefs: { t0: number; t1: number; sg: number }[];
  /** UPPER: stressed-word flashes (amp signed by the side that goes higher: + left), and their head accents */
  upFlashes: Pulse[];
  /** BIG_BEAT: the body in behind a big beat (t its start, dur its length) */
  bigs: Pulse[];
  /** UPPER: the knit accents (the inner brows up and together; amp's sign the side that does more: + left) and the head's tilt accents (amp signed: + roll) */
  upKnits: Pulse[];
  upRolls: Pulse[];
  /** UPPER.chest: the chest's lean into each stressed word's accent */
  upChest: Pulse[];
  upNods: Pulse[];
  /** UPPER: thought cuts (the eyes away and back) */
  cuts: { t0: number; t1: number; x: number; y: number; slow?: boolean }[];
  /** UPPER: the listener's small moves, and the held tilts */
  bits: { t: number; kind: 'flick' | 'press' | 'squint'; sg: number }[];
  tilts2: { t: number; roll: number }[];
  /** LISTEN: the spans listened through, the thought beats away from the speaker, the reactions, the hand's curl */
  listens: { t0: number; t1: number }[];
  aways: { t0: number; t1: number; x: number; y: number }[];
  reacts: { t: number; sg: number; mouth: 'press' | 'corner'; head: 'nod' | 'tilt'; amp: number; warm: boolean; sag: boolean }[];
  curls: { t0: number; t1: number }[];
  /** LAUGH: the spans, each with its "ha" pulses (times and sizes) and its scale */
  laughs: { t0: number; t1: number; amp: number; pulses: { t: number; a: number; c: number }[] }[];
  /** TORSO: the speaker's held torso poses, one per accented word, and the exhale at a sentence's end */
  torso: TorsoKey[];
  /** LISTEN_MOVE: the seated listener's posture changes (back into the chair, in over the forearms) */
  moves: { t0: number; t1: number; kind: 'back' | 'fwd'; amp: number }[];
  /** GREET: meeting someone arriving */
  greets: { t: number; kind: 'moved' | 'delight'; sg: number }[];
}

/** a TORSO key: from `t`, held to `end` (its line's end), the spine's lean/sway/twist (rad), each shoulder's shrug, the head's pitch, yaw and roll */
interface TorsoKey { t: number; end: number; lean: number; sway: number; twist: number; shL: number; shR: number; pitch: number; yaw?: number; roll?: number }
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const seedOf = (id: string) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 9973;

function affectOf(tags: string[]): Affect {
  const a: Affect = { anger: 0, hurt: 0, fear: 0, hush: 0, warm: 0 };
  for (const tag of tags)
    for (const [re, v] of AFFECT_TAGS)
      if (re.test(tag)) for (const k of Object.keys(v) as (keyof Affect)[]) a[k] = Math.max(a[k], v[k] ?? 0);
  return a;
}

/** a line's affect spans: from each tag's place to the next's (or the line's end), each carrying the earlier ones on */
function affectSpans(l: TimedDialogue): { t0: number; t1: number; a: Affect }[] {
  const tt = (l.tagTimes ?? []).filter((x) => x.t0 < l.t1);
  const marks = tt.length ? tt.map((x) => ({ t0: Math.max(l.t0, x.t0), tags: [x.tag] })) : [{ t0: l.t0, tags: l.tags }];
  if (tt.length && marks[0].t0 > l.t0 + 0.05) marks.unshift({ t0: l.t0, tags: [] });
  const out: { t0: number; t1: number; a: Affect }[] = [];
  let carry: Affect = { anger: 0, hurt: 0, fear: 0, hush: 0, warm: 0 };
  for (let i = 0; i < marks.length; i++) {
    const own = affectOf(marks[i].tags);
    const a: Affect = { anger: Math.max(own.anger, carry.anger * AFFECT_CARRY), hurt: Math.max(own.hurt, carry.hurt * AFFECT_CARRY), fear: Math.max(own.fear, carry.fear * AFFECT_CARRY), hush: Math.max(own.hush, carry.hush * AFFECT_CARRY), warm: Math.max(own.warm, carry.warm * AFFECT_CARRY) };
    // (the span starts at its first word: a tag sits before the words it colours)
    // (VOICE_WORDS: at that word as the voice says it)
    const w0 = l.words.findIndex((w) => w.t0 >= marks[i].t0 - 0.02);
    out.push({ t0: w0 >= 0 ? wordTimes(l)[w0][0] : marks[i].t0, t1: i + 1 < marks.length ? marks[i + 1].t0 : l.t1, a });
    carry = a;
  }
  return out;
}

function lineMood(l: TimedDialogue): 'quiet' | 'normal' | 'intense' {
  const tags = l.tags.join(' ');
  if (/quiet|soft|barely|hushed|whisper|tired|sleep|weary|exhaust|low|gentl|tender|haunt|sad|defeated|flat/.test(tags)) return 'quiet';
  if (/intense|urgent|press|firm|insist|excit|triumph|desperate|frustrat|exasperat|angry|loud|shout|quick|defensive|plead|grand|delight|game-show/.test(tags)) return 'intense';
  return 'normal';
}

/**
 * STRESS_TIME (pixar-lips r1, docs/research/lipsync-pro.md §4): a longer word's head accent and brow flash (UPPER) land on
 * its stressed syllable, from the pronouncing dictionary (src/show/cmu-lexicon.ts), not on its first letter: on
 * "imPORtant", "alARMist", "superintelLIgence" the nod peaked a syllable or two early, before the voice's accent. Where the
 * dictionary's vowels don't number the word's vowel groups, or the stress is on the first, the word's start as before.
 * `&toyoff=stresstime` off
 */
// (`first`: words the voice stresses first where the dictionary has a later primary: "INfrastructure")
const STRESS_TIME = { on: lipsOn('stresstime'), first: new Set(['infrastructure']) };
/** when the word's stressed syllable starts (its first letter's time in the line's characters), if not its first; or undefined */
export function stressedAt(l: TimedDialogue, w: { text: string; t0: number; t1: number }, bare: string): number | undefined {
  const c = l.chars;
  const ph = CMU_LEXICON[bare.replace(/^'+|'+$/g, '')]?.split('|')[0].split(' ').filter((x) => /\d$/.test(x));
  if (!c || !ph || ph.length < 2 || STRESS_TIME.first.has(bare)) return undefined;
  const prim = ph.findIndex((x) => x.endsWith('1'));
  if (prim <= 0) return undefined;
  // (the word's letters in the line's characters: the first run of them inside the word's span)
  const lw = w.text.toLowerCase().replace(/[^a-z]/g, '');
  const tx = c.text.toLowerCase();
  let at = -1;
  for (let k = 0; k < tx.length; k++) if (c.t0[k] >= w.t0 - 0.02 && tx.startsWith(lw, k)) { at = k; break; }
  if (at < 0) return undefined;
  // (its vowel groups: runs of a, e, i, o, u, y; a first y before a vowel is a consonant, a final lone e after a consonant silent)
  const g: number[] = [];
  for (let k = 0; k < lw.length; k++) {
    const v = 'aeiouy'.includes(lw[k]) && !(k === 0 && lw[k] === 'y' && 'aeiou'.includes(lw[1] ?? ''));
    if (v && (k === 0 || !'aeiouy'.includes(lw[k - 1]) || (k === 1 && lw[0] === 'y'))) g.push(k);
  }
  if (g.length > 1 && g[g.length - 1] === lw.length - 1 && lw.endsWith('e') && !'aeiouy'.includes(lw[lw.length - 2])) g.pop();
  if (g.length !== ph.length) return undefined;
  const t = c.t0[at + g[prim]];
  return t > w.t0 + 0.03 && t < w.t1 ? t : undefined;
}
/**
 * VOICE_WORDS (anim-r1 `voicewords`): the acting's word times as the voice says them. lips-r2 (lipsync.ts voiceWordSpans,
 * WORD_SPAN) moved 434 words onto the span the voice says them in, where ElevenLabs' character times had a phrase's first word
 * late and squeezed or a sentence's last word late and long; the mouths moved with them, but the nods, brow flashes, strokes,
 * breaths and glances still read the line's character times, 42 words over 0.3 s off the voice. With it on, each word's start
 * and end are the voice's, STRESS_TIME's syllable at the same share of the word, the gaps between them the voice's pauses;
 * the words' stress stays the line's (wordStress: the jaw's accents and the acting's pick the same words)
 */
const VOICE_WORDS = { on: animOn('voicewords') };
const VOICE_TIMES = new WeakMap<TimedDialogue, [number, number][]>();
/** each of the line's words' [t0, t1]: the voice's (voiceWordSpans) with VOICE_WORDS on, else the line's own */
export function wordTimes(l: TimedDialogue): [number, number][] {
  if (!VOICE_WORDS.on) return l.words.map((w) => [w.t0, w.t1]);
  let v = VOICE_TIMES.get(l);
  if (!v) VOICE_TIMES.set(l, (v = voiceWordSpans(l)));
  return v;
}
function wordsOf(l: TimedDialogue): Word[] {
  const ws = l.words;
  const per: number[] = [];
  for (const w of ws) {
    const n = w.text.replace(/[^a-z']/gi, '').length;
    if (n > 0) per.push((w.t1 - w.t0) / n);
  }
  per.sort((a, b) => a - b);
  const med = per.length ? per[Math.floor(per.length / 2)] : 0.07;
  const emph = new Set(l.emph.flatMap((e) => e.toLowerCase().split(/\s+/)).map((w) => w.replace(/[^a-z']/g, '')));
  const out: Word[] = ws.map((w, i) => {
    const bare = w.text.toLowerCase().replace(/[^a-z0-9']/g, '');
    const punct = (w.text.match(/[.,!?;:—…-]+["”']?$/) ?? [''])[0];
    const gap = i + 1 < ws.length ? ws[i + 1].t0 - w.t1 : 1;
    let cls: WordClass = 'plain';
    if (bare in NUMS || /^\d+$/.test(bare)) cls = 'num';
    // (RATIO: the second number of "one in ten" / "one out of ten" is said, not counted: it keeps its stroke but counts the
    // first number on one hand. Counted as ten on two hands, June held both hands up, palms out and fingers spread, on a
    // statistic and it read as "don't shoot", 16~the-number at 8.0-9.0, review r7)
    let ratio: number | undefined;
    if (cls === 'num' && i >= 2 && /^(in|of)$/.test(ws[i - 1].text.toLowerCase().replace(/[^a-z]/g, ''))) {
      const bareAt = (k: number) => ws[k].text.toLowerCase().replace(/[^a-z0-9']/g, '');
      const p = bareAt(i - 2) === 'out' && i >= 3 ? bareAt(i - 3) : bareAt(i - 2);
      const v = NUMS[p] ?? (/^\d+$/.test(p) ? Number(p) : undefined);
      if (v !== undefined) ratio = Math.min(5, Math.max(1, v));
    }
    else for (const k of Object.keys(WORDS) as (keyof typeof WORDS)[]) if (WORDS[k].has(bare)) {
      cls = k;
      break;
    }
    if (cls === 'plain' && VOCATIVE.has(bare) && i > 0 && /,$/.test(ws[i - 1].text) && (/[.!?]/.test(punct) || i === ws.length - 1)) cls = 'you';
    const n = Math.max(1, bare.length);
    const durK = Math.max(0.6, Math.min(2.2, (w.t1 - w.t0) / n / Math.max(0.03, med)));
    let stress = FUNC.has(bare) && cls === 'plain' ? 0 : 1;
    stress += 0.9 * (durK - 1);
    if (emph.has(bare)) stress += 1.5;
    if (/[!]/.test(punct)) stress += 0.4;
    if (gap > 0.2) stress += 0.25;
    if (bare.length >= 7) stress += 0.2;
    return { text: w.text, bare, t0: w.t0, t1: w.t1, s0: w.t0, s1: w.t1, cls, stress, punct, gap, ratio, ts: STRESS_TIME.on ? stressedAt(l, w, bare) : undefined };
  });
  // (MIND_AS: the index at the temple is for one's own mind; others' minds are offered with the open hand ("Some smart people
  // bet on that", 07~a-little-care at 15), and a mind that can't is waved off ("it couldn't even think", 14 at 32): the same
  // temple three times over the show read as one stock pose, review r7)
  if (abOnA('mindas')) out.forEach((w, i) => {
    if (w.cls !== 'mind') return;
    const next = out[i + 1]?.bare ?? '';
    if (MIND_AS.others.has(next) || (abOnA('mindheld') && MIND_AS.held.has(next))) {
      w.mindAs = 'offer';
      return;
    }
    for (let j = i - 1; j >= Math.max(0, i - MIND_AS.back); j--) {
      if (/[.!?]/.test(out[j].punct)) break;
      if (out[j].cls === 'neg') {
        w.mindAs = 'wipe';
        return;
      }
    }
  });
  // (KNOW: not knowing shrugs; a plain "know" and "I know." keep their hands still)
  out.forEach((w, i) => {
    if (!KNOW.words.has(w.bare)) return;
    let neg = false;
    for (let j = i - 1; j >= Math.max(0, i - KNOW.back); j--) {
      if (/[.!?]/.test(out[j].punct)) break;
      if (out[j].cls === 'neg') neg = true;
    }
    if (neg) {
      w.cls = 'doubt';
      w.unsure = true;
      return;
    }
    w.still = true;
    w.pickAs = 'mind';
    const sentStart = i === 0 || /[.!?]/.test(out[i - 1].punct);
    const prevStart = i >= 1 && (i === 1 || /[.!?]/.test(out[i - 2].punct));
    if (!sentStart && prevStart && out[i - 1].bare === 'i' && (/[.!?,]/.test(w.punct) || i === out.length - 1)) out[i - 1].still = true;
  });
  // (VOICE_WORDS: the times onto the voice's, the stress as scored on the line's; the gaps after, as the voice leaves them)
  if (VOICE_WORDS.on) {
    const vt = wordTimes(l);
    out.forEach((w, i) => {
      const [a, b] = vt[i], o = ws[i];
      if (a === o.t0 && b === o.t1) return;
      if (w.ts !== undefined) w.ts = a + ((w.ts - o.t0) * (b - a)) / Math.max(1e-6, o.t1 - o.t0);
      w.t0 = a;
      w.t1 = b;
    });
    out.forEach((w, i) => {
      if (i + 1 < out.length) w.gap = out[i + 1].t0 - w.t1;
    });
  }
  return out;
}
/** KNOW's "I know.": the know word of each "I know." in a line */
function knowNods(ws: Word[]): Word[] {
  return ws.filter((w, i) => KNOW.words.has(w.bare) && w.still && i > 0 && ws[i - 1].still && ws[i - 1].bare === 'i');
}

/** each word's stress score (one per l.words entry, wordsOf's formula: ~0 a function word, 1 a plain content word, more for
 *  a long, emphasised, exclaimed or pause-followed one): lipsync.ts sizes the jaw on the same words UPPER accents */
export function wordStress(l: TimedDialogue): number[] {
  return wordsOf(l).map((w) => w.stress);
}

/** the stroke kind a word's class asks for, by the line's mood and the speaker */
function kindFor(w: Word, mood: string, speaker: string, h: number, question: boolean): GestureKind {
  switch (w.cls) {
    case 'self':
      return 'self';
    case 'you':
      // (a pointed or frustrated "you" points; a warm one offers the open hand)
      return mood === 'intense' && h > 0.5 ? 'point' : 'you';
    case 'neg':
      return h > 0.45 || mood === 'intense' ? 'wipe' : 'chop';
    case 'num':
      if (w.ratio) return 'count';
      // (four or five fingers read as an open hand, not a count: offered instead)
      // (six to ten on two hands, five and the rest: critic r15 on "Till nine.", 01 at 83.4)
      return (NUMS_FULL[w.bare] ?? 0) >= 6 ? 'count2' : (NUMS[w.bare] ?? 5) >= 4 ? 'offer' : 'count';
    case 'big':
      // (said quietly, "everyone" is a slow flat sweep, not arms flung wide)
      return mood === 'quiet' ? 'wipe' : 'big';
    case 'small':
      return 'small';
    case 'doubt':
      return 'shrug';
    case 'deic':
      return 'offer';
    case 'mind':
      return w.mindAs ?? 'temple';
    case 'many':
      return 'shrug';
    default:
      if (question) return 'offer';
      // (a stressed word ending a sentence in an urgent line is a palm pushed out, not another beat: critic r12, "wins." 12 at 10.63)
      if (mood === 'intense' && /[.!]/.test(w.punct) && w.stress > 0.9) return 'offer';
      if (mood === 'intense' || speaker === 'JUNE') return h > 0.4 ? 'chop' : 'beat';
      return h > 0.55 ? 'offer' : 'beat';
  }
}

/** a gesture needing both hands */
const BOTH: Set<GestureKind> = new Set(['big', 'count2', 'lap']);
/** the two-handed kinds that cut the one-handed phrases still up back to make way (count2: Felix's "Till nine."; lap: HURT_BEAT) */
const MAKE_WAY: Set<GestureKind> = new Set(['count2', 'lap']);

function buildActor(scene: SceneInfo, id: string): ActorActing {
  const T = scene.timing;
  const seed = seedOf(id);
  const style = STYLE[id] ?? STYLE.OKAFOR;
  const out: ActorActing = { phrases: [], dips: [], shakes: [], tilts: [], nods: [], flashes: [], breaths: [], thinks: [], smiles: [], browPulses: [], blinks: [], darts: [], affects: [], hits: [], drops: [], poses: [], browKeys: [], upFlashes: [], bigs: [], upKnits: [], upRolls: [], upChest: [], upNods: [], cuts: [], bits: [], tilts2: [], listens: [], aways: [], reacts: [], curls: [], laughs: [], greets: [], moves: [], torso: [], griefs: [] };
  const mine = T.lines.filter((l) => l.speaker === id);
  /** LIFE: blinks as the eyes come back from a pause's thought */
  const pauseBlinks: number[] = [];
  /** UPPER.cut: the last thought cut's start */
  let lastCut = -9;
  /** settled (not walking, sitting down or standing up) from a to b: LISTEN's body changes only then (a weight shift through
   *  June's sit jerked her elbow 1.4 cm in a frame, 01 at 38.4) */
  const settled = (a: number, b: number) => {
    for (let t = a; t <= b + 1e-9; t += 0.1) {
      const st = scene.blocking.at(Math.max(0, t)).actors[id];
      if (!st || !st.present || st.postureU < 1 || (st.walkT > 0 && st.walkT < 1 && st.u < 1)) return false;
    }
    return true;
  };
  // ---------------------------------------------------------------- strokes, line by line
  const strokes: Stroke[] = [];
  /** KNOW: where a still word kept its place in the pick (its stroke's time): the hands alternate past it as before */
  const stillAt: number[] = [];
  /** VOICE_WORDS: the line's own time of a still word's place, a reaction's word and a breath's word (their seeds) */
  const stillSd = new Map<number, number>(), reactSd = new Map<number, number>(), breathSd = new Map<number, number>();
  for (const l of mine) {
    const ws = wordsOf(l);
    if (!ws.length) continue;
    const spans = affectSpans(l);
    out.affects.push(...spans);
    // (LAUGH: the line's laugh spans and their "ha" pulses)
    {
      const tt = (l.tagTimes ?? []).filter((x) => /laugh/.test(x.tag));
      const sp = tt.length ? tt.map((x) => ({ t0: x.t0, t1: Math.max(x.t1, x.t0 + LAUGH.min), tag: x.tag })) : l.tags.some((g) => /laugh/.test(g)) ? [{ t0: l.t0, t1: l.t0 + LAUGH.min, tag: l.tags.join(' ') }] : [];
      for (const x of sp) {
        const amp = /soft|tired|quiet|small|little|sad|nervous|half/.test(x.tag) ? LAUGH.soft : 1;
        const ha = ws.find((w) => HA_WORDS.has(w.bare) && w.t0 >= x.t0 - 0.1 && w.t0 <= x.t1);
        const pulses: { t: number; a: number; c: number }[] = [];
        let t0 = ha ? ha.t0 : x.t0 + LAUGH.first;
        // (a spoken "Ha!": the biggest pulse on it, the anticipation before it: LAUGH.antic)
        for (let k = 0; t0 <= x.t1 - LAUGH.tail && k < 12; k++, t0 += LAUGH.period) {
          const a = Math.max(0.3, 1 - LAUGH.decay * k);
          pulses.push({ t: t0, a, c: a });
        }
        // (LAUGH.snap: each pulse on the nearest audible peak of the laugh within `snap` s, src/show/laugh-peaks.ts, one pulse
        // a peak; on the clock where there's none: on the clock alone, one of June's fell in the quiet between two, 19 at 50.6;
        // never later than the clock's own last pulse, x.t1 - LAUGH.tail, so its fall ends inside the laugh: one snapped to a
        // peak 0.03 s before the laugh's end popped Felix's face 1.3 cm in a frame as the face's laugh closed, 13~ai-checks-ai
        // 14.97; only the last pulse can reach past it, and it stops there)
        const pk = (LAUGH_PEAKS[scene.id] ?? []).filter((q) => q >= x.t0 - 0.05 && q <= x.t1 + 0.05);
        const last = x.t1 - LAUGH.tail;
        const used = new Set<number>();
        for (const p of pulses) {
          let best: number | null = null;
          for (const q of pk) if (!used.has(q) && Math.abs(q - p.t) <= LAUGH.snap && (best === null || Math.abs(q - p.t) < Math.abs(best - p.t))) best = q;
          if (best !== null) {
            used.add(best);
            p.t = Math.min(best, Math.max(p.t, last));
          } else if (pk.length) p.a *= LAUGH.quiet;
        }
        pulses.sort((a, b) => a.t - b.t);
        out.laughs.push({ t0: x.t0, t1: x.t1, amp, pulses });
        // (a moved laugh: a hand to the chest)
        // (critic r11: every laugh but a slapping one takes a hand off the table to the chest: Felix's triumphant "Ha!" slapped
        // the table and read as both hands planted, 01 at 89.55)
        // (pressed to the chest for the laugh's first beats, then sliding off: held to the laugh's end and past, it was glued there
        // 2.3 s, critic r13, 19 at 50.9-53.2; LAUGH.chestMax)
        if (!LAUGH.slapTags.test(x.tag) && x.t1 - x.t0 >= LAUGH.min) strokes.push({ kind: 'self', tS: x.t0 + LAUGH.chest, tH: Math.min(x.t1 + LAUGH.chestHold, x.t0 + LAUGH.chest + LAUGH.chestMax), amp: amp, word: 'laugh', line: l.i, h: hash(seed + x.t0) });
        else if (LAUGH.slapTags.test(x.tag) && ha) {
          strokes.push({ kind: 'hit', tS: ha.t0 - HIT_LEAD, tH: ha.t1 + HOLD, amp: 1, word: ha.text, line: l.i, h: hash(seed + ha.t0) });
          out.hits.push(ha.t0 - HIT_LEAD);
        }
      }
    }
    // the line's posture and a head key per phrase (POSTURE)
    {
      const tagsS = l.tags.join(' ');
      const cutIn = CUT_IN.re.test(tagsS);
      const pb = { lean: 0, pitch: 0, shrug: 0 };
      for (const [re, v] of POSTURE_TAGS) if (re.test(tagsS)) {
        pb.lean += v.lean;
        pb.pitch += v.pitch;
        pb.shrug += v.shrug;
      }
      const starts: number[] = [ws[0].t0];
      // (VOICE_WORDS: a phrase's or beat's start seeds its key by its word's own time in the line, as the strokes do)
      const sdT = new Map(ws.map((w) => [w.t0, w.s0] as [number, number]));
      const sdOf = (t: number) => sdT.get(t) ?? t;
      ws.forEach((w, i) => {
        if (i + 1 < ws.length && (/[.,;:!?—-]/.test(w.punct) || w.gap > POSTURE.gap) && ws[i + 1].t0 - starts[starts.length - 1] > POSTURE.minPhrase) starts.push(ws[i + 1].t0);
      });
      const cut = /[—-]\s*["”]?\s*$/.test(l.text);
      // (UPPER.beat: inside a long phrase a new key on a word's start every beat.every s: one key held through "My job was
      // making sure the AI we're building doesn't go wrong" was one brow shape for 2.3 s, critic r10)
      const bStarts: number[] = [];
      const bPhrase = new Set<number>();
      starts.forEach((s0, k) => {
        bStarts.push(s0);
        bPhrase.add(s0);
        const end = k + 1 < starts.length ? starts[k + 1] : l.t1;
        let last = s0;
        for (const w of ws) {
          if (w.t0 <= last + UPPER.beat.min || w.t0 >= end - UPPER.beat.min * 0.5) continue;
          if (w.t0 - last >= UPPER.beat.every || (w.t0 - last >= UPPER.beat.min && !FUNC.has(w.bare) && w.stress >= UPPER.flashMin)) {
            bStarts.push(w.t0);
            last = w.t0;
          }
        }
      });
      const sgn = hash(seed + l.t0 * 1.7) > 0.5 ? 1 : -1;
      // (UPPER: a brow key per phrase, never the one before, the higher side alternating)
      {
        const tagsL = l.tags.join(' ');
        const sp0 = affectSpans(l);
        const an = Math.max(...sp0.map((x) => x.a.anger)), hu = Math.max(...sp0.map((x) => Math.max(x.a.hurt, x.a.fear)));
        const set = KEY_SETS.find(([re]) => re.test(tagsL))?.[1] ?? (an >= 0.5 ? KEY_SETS[1][1] : hu >= 0.4 ? KEY_SETS[2][1] : KEYS_DEFAULT);
        const sc = UPPER.mood[lineMood(l)] ?? 1;
        const qn = /\?\s*["”]?\s*$/.test(l.text);
        let prevName = '';
        bStarts.forEach((s0, k) => {
          let i0 = Math.floor(hash(seed + sdOf(s0) * 3.7) * set.length);
          let name = set[i0];
          if (qn && k === bStarts.length - 1 && bStarts.length > 1) name = prevName === 'lift' ? 'skeptic' : 'lift';
          if (cutIn && k === 0) name = 'knit';
          for (let n = 0; name === prevName && n < set.length; n++) name = set[(i0 = (i0 + 1) % set.length)];
          prevName = name;
          const K = KEYS[name];
          const flip = (k % 2 === 1) !== (sgn < 0);
          const kk: BrowKey = flip ? flipKey(K) : { ...K };
          for (const f of Object.keys(kk) as (keyof BrowKey)[]) kk[f] *= sc * GAIN_OF[f];
          out.browKeys.push({ t0: s0 - (cutIn && k === 0 ? CUT_IN.lead : UPPER.lead), end: l.t1, k: kk });
        });
      }
      bStarts.forEach((s0, k) => {
        const hk = hash(seed + sdOf(s0) * 5.3);
        const alt = k % 2 === 0 ? sgn : -sgn;
        const last = k === bStarts.length - 1;
        const sz = bPhrase.has(s0) ? 1 : POSTURE.sub;
        out.poses.push({
          t0: s0 - (cutIn && k === 0 ? CUT_IN.lead : POSTURE.lead),
          end: l.t1,
          lean: pb.lean * (k === 0 ? 1 : 0.7 + 0.3 * hk) + (cutIn ? CUT_IN.lean : 0),
          pitch: pb.pitch * (k === 0 ? 1 : 0.6) + (hk - 0.5) * 2 * POSTURE.pitch * sz - (cut && last && k > 0 ? POSTURE.cutUp : 0),
          roll: alt * POSTURE.roll * (0.6 + 0.4 * hk) * sz,
          yaw: -alt * POSTURE.yaw * (0.4 + 0.6 * hash(seed + sdOf(s0) * 2.9)) * sz,
          shrug: pb.shrug * (k === 0 ? 1 : 0.6),
        });
      });
    }
    const anger = Math.max(...spans.map((x) => x.a.anger));
    const warmLine = Math.max(...spans.map((x) => x.a.warm)) >= WARM_OPEN.warm && Math.max(...spans.map((x) => Math.max(x.a.anger, x.a.fear, x.a.hurt))) < WARM_OPEN.other;
    const hushed = /hush|whisper|quiet|low\b/.test(l.tags.join(' '));
    // (an angry line plays as intense even hushed, its strokes a little smaller)
    const mood = anger >= ANGER_INTENSE ? 'intense' : lineMood(l);
    const len = l.t1 - l.t0;
    const amp = AMP[mood] * style.amp * (anger >= ANGER_INTENSE && hushed ? ANGER_HUSHED_AMP : 1);
    // angry: a standalone "Don't." is a hit, and what a "don't" forbids gets a stop (a flat palm toward the other)
    const forced = new Map<number, GestureKind>();
    const bigAt = new Set<number>();
    const bigLine = BIG_BEAT.re.test(l.tags.join(' '));
    if (anger >= ANGER_INTENSE)
      ws.forEach((w, i) => {
        const prevEnds = i === 0 || /[.!?]/.test(ws[i - 1].punct);
        if (HIT_WORDS.has(w.bare) && prevEnds && /[.!?]/.test(w.punct)) {
          forced.set(i, bigLine ? 'point' : 'hit');
          if (bigLine) bigAt.add(i);
        } else if (i > 0 && ws[i - 1].cls === 'neg' && !/[.!?,]/.test(ws[i - 1].punct) && !FUNC.has(w.bare)) {
          // (BIG_BEAT: the palm on the sentence's last content word, what's forbidden: "Don't use Ada." pushes on "Ada.")
          let j = i;
          while (j + 1 < ws.length && !/[.!?]/.test(ws[j].punct)) j++;
          while (j > i && FUNC.has(ws[j].bare)) j--;
          forced.set(bigLine ? j : i, 'stop');
          if (bigLine) bigAt.add(j);
        }
      });
    // (GRID: "seven rows of thirteen": a flat hand lays out the rows, a row a word, each lower (n the row), and the count across
    // is a chop down through them; a held palm-up was all it got, critic r11, 06 at 17.46-18.05)
    const gridAt = new Set<number>();
    {
      const gi = ws.findIndex((w) => GRID.re.test(w.bare));
      if (gi > 0 && gi + 2 < ws.length + 1) {
        const isNum = (w?: Word) => !!w && (w.bare in NUMS || /^\d+$/.test(w.bare) || GRID.nums.test(w.bare));
        const a = isNum(ws[gi - 1]) ? gi - 1 : -1;
        const b = ws.findIndex((w, j) => j > gi && isNum(w));
        if (a >= 0 && b > gi) {
          forced.set(a, 'wipe');
          forced.set(gi, 'wipe');
          forced.set(b, 'chop');
          for (const j of [a, gi, b]) gridAt.add(j);
        }
      }
    }
    // (CUT_IN: a palm rises toward the other on a cutting-in line's first content word)
    if (CUT_IN.re.test(l.tags.join(' '))) {
      const j = ws.findIndex((w) => !FUNC.has(w.bare));
      if (j >= 0 && !forced.has(j)) forced.set(j, 'stop');
    }
    // (HURT_BEAT: a hurt line's first sentence through the body: the hand to the sternum, the other gripping the cardigan, both
    // to the lap on the exhale)
    const hurtAt = new Map<number, 'a' | 'b' | 'c'>();
    if (anger < ANGER_INTENSE && (Math.max(...spans.map((x) => x.a.hurt)) >= HURT_BEAT.hurt || HURT_BEAT.re.test(l.tags.join(' ')))) {
      let end = ws.findIndex((w) => /[.!?…]/.test(w.punct));
      if (end < 0) end = ws.length - 1;
      const si = ws.findIndex((w, i) => i < end && w.cls === 'self');
      const gi = si >= 0 ? ws.findIndex((w, i) => i > si && i < end && !FUNC.has(w.bare) && w.cls !== 'self') : -1;
      if (si >= 0 && gi > si && end > gi && ws[end].t0 - ws[gi].t0 >= HURT_BEAT.gap) {
        forced.set(si, 'self');
        forced.set(gi, 'grip');
        forced.set(end, 'lap');
        hurtAt.set(si, 'a').set(gi, 'b').set(end, 'c');
      }
    }
    // the eyes drop with a blink at a hurt or angry line's last word (Felix's "...Ada.")
    {
      const last = spans[spans.length - 1].a;
      const amt = Math.max(last.hurt, last.anger * 0.8);
      const lw = [...ws].reverse().find((w) => !FUNC.has(w.bare)) ?? ws[ws.length - 1];
      // (angry: after the line, the eyes held on the other through its last word; hurt: on the last word)
      const t0d = last.anger * 0.8 > last.hurt ? l.t1 + DROP.after : lw ? lw.t0 - 0.06 : l.t1;
      if (amt >= DROP.min && lw) out.drops.push({ t0: t0d, t1: Math.max(l.t1, t0d) + DROP.hold, amp: amt });
    }
    const most = Math.max(1, Math.round((len / STROKE_EVERY) * style.rate * (mood === 'quiet' ? 0.6 : mood === 'intense' ? 1.15 : 1)));
    // (words in quotes are someone else's (a letter read out, a slogan mocked): no gestures of their own)
    const inQuote: boolean[] = [];
    {
      let q = false;
      for (const w of l.words) {
        if (/^["“]/.test(w.text)) q = true;
        inQuote.push(q);
        if (/["”][.,!?]*$/.test(w.text)) q = false;
      }
    }
    const question = /\?\s*["”]?\s*$/.test(l.text);
    const cands = ws
      .map((w, i) => ({ w, i, cls: w.pickAs ?? w.cls, score: CLASS_PRIORITY[w.pickAs ?? w.cls] + w.stress + (question && i === ws.length - 1 ? 0.5 : 0) + (forced.has(i) ? ANGRY_PICK[forced.get(i) as 'hit' | 'stop' | 'point'] ?? 2 : 0) + (w.unsure ? KNOW.pick : 0) }))
      .filter((c) => forced.has(c.i) || (c.cls !== 'plain' && c.cls !== 'deic' ? c.w.stress > 0.2 || c.cls === 'num' || c.cls === 'big' : c.w.stress >= BEAT_STRESS || (c.cls === 'deic' && c.w.stress > 1.1)))
      .sort((a, b) => b.score - a.score);
    const picked: { w: Word; i: number }[] = [];
    for (const c of cands) {
      if (picked.length >= most && !gridAt.has(c.i) && !hurtAt.has(c.i)) continue;
      if (len < SHORT_LINE && c.cls === 'plain' && !forced.has(c.i)) continue;
      if (inQuote[c.i]) continue;
      if (picked.some((p) => Math.abs(p.w.t0 - c.w.t0) < (gridAt.has(c.i) && gridAt.has(p.i) ? GRID.gap : hurtAt.has(c.i) && hurtAt.has(p.i) ? HURT_BEAT.gap : MIN_GAP))) continue;
      if (strokes.some((s) => Math.abs(s.tS - (c.w.t0 - STROKE_LEAD)) < MIN_GAP)) continue;
      picked.push(c);
    }
    picked.sort((a, b) => a.w.t0 - b.w.t0);
    // (KNOW: "I know." nods, its bottom on the word)
    for (const w of knowNods(ws)) out.nods.push({ t: w.t0 + KNOW.nodAt - NOD.dur / 3, dur: NOD.dur, amp: NOD.amp * KNOW.nod });
    for (const p of picked) {
      if (p.w.still && !forced.has(p.i)) {
        stillAt.push(p.w.t0 - STROKE_LEAD);
        stillSd.set(p.w.t0 - STROKE_LEAD, p.w.s0 - STROKE_LEAD);
        continue;
      }
      const h = hash(seed + p.w.s0 * 13.7);
      // (a number before "percent" is a pinch, a small part: "Ten percent", critic r12, 16 at 22.62)
      let kind = forced.get(p.i) ?? (p.w.cls === 'num' && ws[p.i + 1]?.bare.startsWith('percent') ? 'small' : kindFor(p.w, mood, id, h, question && p.i >= ws.length - 2));
      // (WARM_OPEN: in a warm line a plain word's chop is the open hand held out to the other, not a cut: June's "So is everybody
      // in a stadium." [warm, a small smile] chopped down on "stadium.", the film's button, 18 at 57.8, review r8)
      if (kind === 'chop' && p.w.cls === 'plain' && !forced.has(p.i) && warmLine && abOnA('warmopen')) kind = 'offer';
      if (kind === 'hit') out.hits.push(p.w.t0 - HIT_LEAD);
      const n = gridAt.has(p.i) ? [...gridAt].sort((x, y) => x - y).indexOf(p.i) + 1 : kind === 'count2' ? NUMS_FULL[p.w.bare] : p.w.cls === 'num' ? (p.w.ratio ?? NUMS[p.w.bare] ?? Math.min(5, Number(p.w.bare) || 5)) : undefined;
      // (HURT_BEAT's lap lands as its word ends, the exhale on it)
      const tS = hurtAt.get(p.i) === 'c' ? p.w.t1 + HURT_BEAT.lapAfter : p.w.t0 - STROKE_LEAD;
      // (held through its word, longer on a question's last word: the offer waits for the answer)
      const hold = question && p.i >= ws.length - 2 ? HOLD_MAX : HOLD;
      let tH = Math.min(tS + HOLD_MAX, Math.max(tS + 0.2, p.w.t1 + hold));
      // (HURT_BEAT's lap: held into the pause after the sentence, up to `lapHold` s)
      if (hurtAt.get(p.i) === 'c') tH = Math.max(tS + 0.6, Math.min(tS + HURT_BEAT.lapHold, (ws[p.i + 1]?.t0 ?? l.t1 + 1) - PREP));
      const big = bigAt.has(p.i);
      const sS = hurtAt.get(p.i) === 'c' ? p.w.s1 + HURT_BEAT.lapAfter : p.w.s0 - STROKE_LEAD;
      strokes.push({ kind, tS, tH, amp: amp * (0.85 + 0.3 * Math.min(1, p.w.stress / 2.5)) * (p.w.unsure && !forced.has(p.i) ? KNOW.amp : 1), n, word: p.w.text, line: l.i, h, big, other: hurtAt.get(p.i) === 'b', sS });
      if (big) {
        // (the palm on "Ada." eases the torso back, the point comes in: critic r12)
        out.bigs.push({ t: tS - STRIKE - BIG_BEAT.on, dur: tH - tS + STRIKE + BIG_BEAT.on + BIG_BEAT.off, amp: kind === 'stop' ? -amp * BIG_BEAT.back : amp });
        if (kind === 'stop') out.shakes.push({ t: p.w.t0 - 0.06, dur: SHAKE.dur, amp: SHAKE.amp * amp * BIG_BEAT.shake });
        // (a cup in hand goes down on the table before the point: holdPose0 thumps it, CUP_HIT; critic r12, 16 at 29.85)
        if (kind === 'point') out.hits.push(p.w.t0 - BIG_BEAT.cupDown);
      }
      // head accents and brows go with the stroke
      out.dips.push({ t: tS, dur: 0.35, amp: amp * (kind === 'self' ? 0.6 : 1) });
      if (kind === 'you' || kind === 'big' || kind === 'shrug' || kind === 'offer' || kind === 'count' || kind === 'count2') out.browPulses.push({ t: tS, dur: 0.55, amp: 0.25 * amp });
      if (p.w.cls === 'neg' && p.w.stress > 1.1 && (h > 0.35 || mood === 'intense')) out.shakes.push({ t: p.w.t0 - 0.06, dur: SHAKE.dur, amp: SHAKE.amp * amp });
    }
    // (UPPER: a brow flash and a head accent on each stressed word; a thought cut of the eyes at a break in a longer line)
    {
      // (the most stressed words first, each at least flashGap from the ones taken: first come, "My" took "job"'s place, 01 at
      // 40.12; the accent's size by the line's mood, less than a gesture's: a quiet line's accent still reads)
      const accAmp = UPPER.accMood[0] + UPPER.accMood[1] * amp;
      const taken: Word[] = [];
      // (a pronoun gives way to the word it owns: "My job", the palm on "My" is the gesture's, the accent is "job"'s)
      const accScore = (x: Word) => x.stress - (x.cls === 'self' || x.cls === 'deic' ? UPPER.accPronoun : 0);
      for (const w of [...ws].filter((x) => !FUNC.has(x.bare) && x.stress >= UPPER.flashMin).sort((a, b) => accScore(b) - accScore(a)))
        if (!taken.some((x) => Math.abs(x.t0 - w.t0) < UPPER.flashGap)) taken.push(w);
      const sadLine = Math.max(...spans.map((x) => Math.max(x.a.hurt, x.a.fear))) >= 0.4 || /sad|hurt|catch|tear|grief|pleading|worried|afraid|scared/.test(l.tags.join(' '));
      let nAcc = 0;
      const tiltSide = hash(seed + l.t0 * 6.1) > 0.5 ? 1 : -1;
      for (const w of taken.sort((a, b) => a.t0 - b.t0)) {
        const k = Math.min(1.4, 0.6 + 0.3 * w.stress);
        const knit = anger < ANGER_INTENSE && (w.cls === 'neg' || sadLine || nAcc % 2 === 1);
        // (BIG_BEAT.slam: an angry line's accent knits the brows down, negative amp)
        // (STRESS_TIME: on the stressed syllable)
        const ta = w.ts ?? w.t0;
        if (knit) out.upKnits.push({ t: ta - 0.06, dur: UPPER.flashDur, amp: k * accAmp * (nAcc % 2 ? -1 : 1) });
        else out.upFlashes.push({ t: ta - 0.06, dur: UPPER.flashDur, amp: (anger >= ANGER_INTENSE ? -BIG_BEAT.slam : UPPER.flash) * k * accAmp });
        if (!out.dips.some((d) => Math.abs(d.t - w.t0) < 0.3)) {
          const tilt = hash(seed + w.s0 * 4.3) < UPPER.tiltShare;
          (tilt ? out.upRolls : out.upNods).push({ t: ta - UPPER.nodLead, dur: 0.36, amp: UPPER.nod * k * accAmp * (tilt ? tiltSide * (nAcc % 2 ? -1 : 1) : 1) });
          // (UPPER.chest: the chest leans into the accent a frame or two before the head; critic r13: "the torso is a locked block")
          out.upChest.push({ t: ta - UPPER.nodLead - UPPER.chestLead, dur: 0.42, amp: UPPER.chest * k * accAmp });
        }
        nAcc++;
      }
      // (TORSO: a held torso pose on each accented word, the exhale at each sentence's end)
      {
        const T = TORSO;
        let n = 0, lastT = -9;
        const side0 = hash(seed + l.t0 * 2.3) > 0.5 ? 1 : -1;
        // (a statement's end, not an exclamation's or a question's, nor a laugh's or a triumph's: Felix's "Ha! Nobody can
        // predict the future!" sank into an exhale, 01 at 92.3)
        const drops = anger < ANGER_INTENSE && l.t1 - l.t0 >= T.dropMin && !T.noDrop.test(l.tags.join(' ')) ? ws.filter((w) => /[.…]/.test(w.punct) && !/[!?]/.test(w.punct)) : [];
        // (HURT_BEAT's three poses own their stretch of the line)
        const hk = [...hurtAt].sort((a, b) => a[0] - b[0]);
        const hA = hk.length ? ws[hk[0][0]].t0 - T.lead : Infinity, hC = hk.length ? ws[hk[hk.length - 1][0]].t1 + 0.1 : -Infinity;
        const hs = hash(seed + l.t0 * 3.9) > 0.5 ? 1 : -1;
        for (const [wi, ph] of hk) {
          const H = HURT_BEAT;
          const t0 = ws[wi].t0 - T.lead;
          if (ph === 'a') out.torso.push({ t: t0, end: l.t1, lean: H.a.lean, sway: 0, twist: 0, shL: H.a.shrug, shR: H.a.shrug, pitch: 0 });
          else if (ph === 'b') out.torso.push({ t: t0, end: l.t1, lean: H.b.lean, sway: 0, twist: 0, shL: H.b.shrug, shR: H.b.shrug * 0.9, pitch: H.b.pitch, roll: hs * H.b.roll });
          else out.torso.push({ t: t0, end: l.t1 + T.dropHold, lean: H.c.lean, sway: 0, twist: 0, shL: H.c.shrug, shR: H.c.shrug * 0.9, pitch: H.c.pitch, yaw: -hs * H.c.yaw });
          lastT = t0;
        }
        const evs = [...taken.map((w) => ({ t: w.t0 - T.lead, w, drop: false })), ...drops.map((w) => ({ t: w.t1 - T.dropLead, w, drop: true }))].filter((e) => e.t < hA - T.minGap || e.t > hC).sort((a, b) => a.t - b.t);
        lastT = -9;
        for (const e of evs) {
          if (e.t - lastT < T.minGap || (e.t < hC + T.minGap && e.t > hA - T.minGap)) continue;
          const last = e.w === ws[ws.length - 1];
          if (e.drop) out.torso.push({ t: e.t, end: last ? l.t1 + T.dropHold : l.t1, lean: T.drop.lean, sway: 0, twist: 0, shL: T.drop.shrug, shR: T.drop.shrug * 0.85, pitch: T.drop.pitch });
          else {
            const w = e.w;
            const kS = Math.min(1.4, 0.6 + 0.3 * w.stress) * (T.amp[0] + T.amp[1] * amp);
            const sg = side0 * (n % 2 ? -1 : 1);
            const neg = w.cls === 'neg', big = w.cls === 'num' || w.cls === 'big';
            const back = !neg && !big && n % 3 === 2;
            const lean = (neg ? T.neg.lean : big ? T.big.lean : back ? -T.lean * 0.5 : T.lean) * kS;
            const up = (neg ? T.neg.shrug : T.shrug) * kS;
            // (the shoulder up on the side leant to, the weight onto that forearm; the other down: up on the far side, the near
            // shoulder dropped onto its forearm and the upper arm went 2.3 cm into the table, 01 at 100.4; sway + is to the right)
            out.torso.push({ t: e.t, end: l.t1, lean, sway: sg * T.sway * kS, twist: sg * T.twist * kS, shL: sg > 0 ? -up * T.other : up, shR: sg > 0 ? up : -up * T.other, pitch: neg ? T.neg.pitch * kS : 0 });
            n++;
          }
          lastT = e.t;
        }
      }
      if (len >= UPPER.cut.minLine) {
        let cs = hash(seed + l.t0 * 4.4) > 0.5 ? 1 : -1;
        const C = UPPER.cut;
        for (const w of ws.slice(0, -1)) {
          if (!C.re.test(w.punct) || w.gap < C.gap) continue;
          const h = hash(seed + w.s1 * 7.7);
          if (h > C.rate) continue;
          const t0 = w.t1 - 0.04;
          if (t0 - lastCut < C.every) continue;
          const t1 = Math.min(t0 + C.dur[0] + (C.dur[1] - C.dur[0]) * hash(seed + w.s1 * 1.3), l.t1 - C.end);
          if (t1 - t0 < C.min) continue;
          out.cuts.push({ t0, t1, x: cs * C.x, y: h < C.rate / 3 ? C.y : -C.y });
          lastCut = t0;
          cs = -cs;
        }
      }
    }
    // (LIFE: the pauses inside the line are thoughts; then a small beat wherever the face would hold past LIFE.gap)
    {
      ws.slice(0, -1).forEach((w, i) => {
        const nx = ws[i + 1];
        if (nx.t0 - w.t1 < LIFE.pause) return;
        const a = w.t1 + 0.06, b = nx.t0 - LIFE.back;
        // (the eyes leave only for a pause long enough to hold the thought, LIFE.pauseEyes: a 0.2 s look away was a flick)
        if (b - a >= LIFE.pauseEyes) {
          if (out.cuts.some((c) => c.t1 > a && c.t0 < b)) out.cuts = out.cuts.filter((c) => !(c.t1 > a && c.t0 < b));
          out.cuts.push({ t0: a, t1: b, x: (hash(seed + w.s1 * 3.1) > 0.5 ? 1 : -1) * LIFE.pauseX, y: LIFE.pauseY, slow: true });
          pauseBlinks.push(b + 0.02);
        }
        out.bits.push({ t: (a + b) / 2 - UPPER.listen.dur / 2, kind: 'press', sg: 1 });
        // (LIFE.pauseTilt: the head settles to a new tilt in the pause, and a breath before the next phrase: through a 1 s pause
        // in "I'm not using her. I'm counting her." the face held, critic r10 at 16 34.01-34.59)
        out.tilts2.push({ t: a + (b - a) * 0.35, roll: (hash(seed + w.s1 * 2.7) > 0.5 ? 1 : -1) * LIFE.pauseTilt });
        out.breaths.push(nx.t0);
        breathSd.set(nx.t0, nx.s0);
        // (LIFE.pauseKnit: and the thought shows in the brows in the pause's second half, through the eyes' return: a hurt line's
        // inner brows up and in, any other line's one brow up; with the swallow alone the face held 7 frames, critic r17 at
        // 16 34.01-34.59)
        const hurtNow = spans.some((x) => x.a.hurt >= 0.4 && x.t0 <= w.t1 + 0.1 && x.t1 >= w.t1 - 0.1);
        const tk = a + (b - a) * LIFE.pauseKnit.at;
        if (hurtNow) out.upKnits.push({ t: tk, dur: LIFE.pauseKnit.dur, amp: LIFE.pauseKnit.amp * (hash(seed + w.s1 * 4.1) > 0.5 ? 1 : -1) });
        // (LIFE.pauseGrief: and the mouth holds the hurt through it, the corners down and the chin up, until the next word)
        if (hurtNow) out.griefs.push({ t0: a, t1: nx.t0, sg: hash(seed + w.s1 * 4.1) > 0.5 ? 1 : -1 });
        else out.bits.push({ t: tk, kind: 'flick', sg: hash(seed + w.s1 * 4.1) > 0.5 ? 1 : -1 });
      });
      const marks: number[] = [l.t0, l.t1];
      for (const f of out.upFlashes) if (f.t >= l.t0 - 0.1 && f.t <= l.t1) marks.push(f.t);
      for (const c of out.cuts) if (c.t1 >= l.t0 && c.t0 <= l.t1) marks.push(c.t0, c.t1);
      for (const k of out.browKeys) if (k.t0 >= l.t0 - 0.3 && k.t0 <= l.t1) marks.push(k.t0 + UPPER.ease);
      marks.sort((x, y) => x - y);
      const kinds = ['tilt', 'flick', 'squint'] as const;
      let n = Math.floor(hash(seed + l.t0 * 1.9) * kinds.length);
      let roll = (hash(seed + l.t0 * 2.6) > 0.5 ? 1 : -1) * LIFE.roll;
      for (let m = 0; m + 1 < marks.length; m++) {
        if (marks[m + 1] - marks[m] <= LIFE.gap) continue;
        for (let tb = marks[m] + LIFE.every; tb < marks[m + 1] - 0.2; tb += LIFE.every) {
          // (on the nearest word's start)
          const w = ws.reduce((bw, x) => (Math.abs(x.t0 - tb) < Math.abs(bw.t0 - tb) ? x : bw), ws[0]);
          const tk = Math.abs(w.t0 - tb) < 0.25 ? w.t0 - 0.04 : tb;
          const tkSd = Math.abs(w.t0 - tb) < 0.25 ? w.s0 - 0.04 : tb;
          const kind = kinds[n++ % kinds.length];
          if (kind === 'tilt') {
            roll = -roll;
            out.tilts2.push({ t: tk, roll: roll * (0.7 + 0.3 * hash(seed + tkSd)) });
          } else out.bits.push({ t: tk, kind, sg: hash(seed + tkSd * 2.3) > 0.5 ? 1 : -1 });
        }
      }
      out.tilts2.push({ t: l.t1 + 0.3, roll: 0 });
    }
    // a question's end: the head tilts and lifts, the brows rise, held into the gap for the answer
    if (question) {
      const last = ws[ws.length - 1];
      out.tilts.push({ t0: last.t0 - QUESTION.rise, t1: l.t1 + QUESTION.hold, amp: 1, sg: hash(seed + l.i * 3.3) > 0.5 ? 1 : -1 });
    }
  }
  // ---------------------------------------------------------------- phrases: strokes chained on one hand
  strokes.sort((a, b) => a.tS - b.tS);
  // (a hold never runs past the next stroke's strike: LAUGH's chest hold did, and the phrase went back in time, Felix's arm
  // 39 cm inside a frame, 14 at 11.33)
  // (cut back to leave the next its prep: from the chest straight to the next strike, the hand overshot the speed limit)
  // (HURT_BEAT: a stroke on the other hand doesn't cut the one before, which is held up with it to its end)
  for (let k = 0; k + 1 < strokes.length; k++) {
    if (strokes[k + 1].other) {
      strokes[k].tH = Math.max(strokes[k].tH, strokes[k + 1].tH);
      continue;
    }
    if (strokes[k].tH > strokes[k + 1].tS - STRIKE - 0.05) strokes[k].tH = Math.max(strokes[k].tS + 0.2, strokes[k + 1].tS - STRIKE - PREP);
  }
  let cur: Phrase | null = null;
  let lastHand: 'P' | 'S' = 'P';
  stillAt.sort((a, b) => a - b);
  for (const s of strokes) {
    // (KNOW: a still word's place takes its turn of the hands, as its stroke did when it started a phrase)
    while (stillAt.length && stillAt[0] < s.tS) {
      const g = stillAt.shift()!;
      if (!(cur && g - STRIKE - PREP - cur.strokes[cur.strokes.length - 1].tH < CHAIN)) lastHand = hash(seed + (stillSd.get(g) ?? g) * 7.1) < style.alt ? (lastHand === 'P' ? 'S' : 'P') : 'P';
    }
    const both = BOTH.has(s.kind);
    const start = s.tS - STRIKE - PREP;
    const hitIn = s.kind === 'hit' || cur?.strokes.some((x) => x.kind === 'hit');
    // (a laugh's hand to the chest is a phrase of its own: chained to the line's next stroke, its phrase ran into Felix's glass
    // pickup and the whole of it was dropped, both hands left on the table through his "Ha!", 01 at 89.5)
    const laughIn = s.word === 'laugh' || cur?.strokes.some((x) => x.word === 'laugh');
    if (cur && !s.other && !hitIn && !laughIn && both === (cur.hand === 'B') && start - cur.strokes[cur.strokes.length - 1].tH < CHAIN) {
      cur.strokes.push(s);
      cur.t1 = s.tH + RELEASE;
      continue;
    }
    // (a two-handed count after a one-handed phrase: that one's hold and release cut short to make way, RELEASE_MIN s for it:
    // dropped, Felix's "Till nine." had no count, 01 at 83.4)
    // (its hold cut too, to no less than a quarter second; every one-handed phrase still up, HURT_BEAT's two)
    if (MAKE_WAY.has(s.kind))
      for (const ph of out.phrases) {
        if (ph.hand === 'B' || ph.t1 <= start) continue;
        const last = ph.strokes[ph.strokes.length - 1];
        const rMin = s.kind === 'lap' ? HURT_BEAT.release : RELEASE_MIN;
        const tH = Math.max(last.tS + 0.25, Math.min(last.tH, start - rMin));
        if (start - tH >= rMin - 1e-6) {
          last.tH = tH;
          ph.t1 = start;
        }
      }
    if (cur && MAKE_WAY.has(s.kind) && out.phrases.some((ph) => ph.hand !== 'B' && ph.t1 > start)) continue;
    // (a one-handed stroke inside a two-handed phrase's release, or the reverse: the later one is dropped)
    if (cur && (both || cur.hand === 'B') && start < cur.t1) continue;
    // (HURT_BEAT: a stroke on the other hand, joining the phrase still up)
    if (s.other && cur && cur.hand !== 'B' && start < cur.t1) {
      const hand2: 'P' | 'S' = cur.hand === 'P' ? 'S' : 'P';
      cur = { hand: hand2, t0: start, t1: s.tH + RELEASE, strokes: [s] };
      out.phrases.push(cur);
      continue;
    }
    // (a new phrase: the primary hand mostly, the other now and then, never right where the last phrase is still up)
    let hand: 'P' | 'S' | 'B' = both ? 'B' : hash(seed + (s.sS ?? s.tS) * 7.1) < style.alt ? (lastHand === 'P' ? 'S' : 'P') : 'P';
    // (overlapping the previous phrase's release: the other hand takes it)
    if (cur && start < cur.t1) hand = cur.hand === 'P' ? 'S' : 'P';
    cur = { hand, t0: start, t1: s.tH + RELEASE, strokes: [s] };
    if (hand !== 'B') lastHand = hand;
    out.phrases.push(cur);
  }
  // ---------------------------------------------------------------- listening (to everyone else's lines)
  const others = T.lines.filter((l) => l.speaker !== id);
  let lastNod = -9;
  /** LISTEN: the next away beat no sooner than this */
  let awayNext = -9;
  for (const l of others) {
    const ws = wordsOf(l);
    const otherMood = scene.director.actor(l.speaker, (l.t0 + l.t1) / 2).emotion;
    const listening = !mine.some((m) => m.t0 < l.t1 && m.t1 > l.t0);
    // (LISTEN's reactions: the line's most stressed words, landing just after each starts)
    const reactAt: number[] = [];
    const spL = affectSpans(l);
    const warmL = Math.max(...spL.map((x) => x.a.warm)) >= 0.5 && Math.max(...spL.map((x) => Math.max(x.a.anger, x.a.fear, x.a.hurt))) < 0.3;
    if (listening && ws.length) {
      const most = Math.max(1, Math.round((l.t1 - l.t0) / LISTEN.per));
      const named = (w: Word) => LISTEN.address.test(w.bare) || w.bare === id.toLowerCase() || w.bare === `${id.toLowerCase()}'s`;
      const forced = (w: Word) => named(w) || LISTEN.concede.test(w.bare);
      const cands = ws.filter((w) => !FUNC.has(w.bare) && (w.stress >= LISTEN.stress || forced(w))).sort((a, b) => (forced(b) ? 9 : 0) + b.stress - (forced(a) ? 9 : 0) - a.stress);
      if (!cands.length) cands.push([...ws].sort((a, b) => b.stress - a.stress)[0]);
      for (const w of cands) {
        if (reactAt.length >= most) break;
        if (reactAt.some((x) => Math.abs(x - w.t0) < LISTEN.gap)) continue;
        reactAt.push(w.t0);
        reactSd.set(w.t0, w.s0);
      }
      reactAt.sort((a, b) => a - b);
      reactAt.forEach((t0, k) => {
        const sd = reactSd.get(t0) ?? t0;
        const h = hash(seed + sd * 5.3);
        const sag = ws.some((w) => w.t0 === t0 && LISTEN.concede.test(w.bare));
        out.reacts.push({ t: t0 + LISTEN.lead, sg: hash(seed + sd * 2.9) > 0.5 ? 1 : -1, mouth: h < 0.5 ? 'press' : 'corner', head: hash(seed + sd * 7.7) < 0.55 ? 'nod' : 'tilt', amp: k === 0 ? 1 : 0.8, warm: warmL && !sag, sag });
      });
      // (LISTEN.button: the scene's last line, warm, answering this listener's question, is taken in after it: a soft laugh
      // out through the nose, the shoulders down on the breath out, the head dipping, the lips parting and the smile up (a sag
      // that is also warm). Felix stood stiff, arms down, through June's "So is everybody in a stadium." to the film's end,
      // 18 at 56.4-59.3, review r8)
      const nL = T.lines.length;
      if (warmL && l === T.lines[nL - 1] && nL > 1 && T.lines[nL - 2].speaker === id && T.lines[nL - 2].text.includes('?') && abOnA('warmbutton')) out.reacts.push({ t: l.t1 + LISTEN.button, sg: 1, mouth: 'corner', head: 'nod', amp: 1, warm: true, sag: true });
    }
    // nods on the other's stressed words and phrase ends (after them: the listener reacts; not where a LISTEN reaction is)
    for (const w of ws) {
      const end = /[.,;:!?]/.test(w.punct) || w.gap > 0.25;
      if (w.stress < 1.2 && !end) continue;
      if (reactAt.some((x) => Math.abs(x - w.t0) < 0.7)) continue;
      const tn = w.t1 + NOD.delay;
      if (tn - lastNod < NOD.gap) continue;
      if (hash(seed * 1.7 + w.s0 * 9.3) > NOD.rate * style.nods * (end ? 1.2 : 0.8)) continue;
      out.nods.push({ t: tn, dur: NOD.dur, amp: NOD.amp * (0.7 + 0.5 * hash(w.s0 + seed)) });
      lastNod = tn;
    }
    // a brow flash on the other's question or exclamation
    if (/[?!]\s*["”]?\s*$/.test(l.text)) out.flashes.push({ t: l.t1 + BROW_FLASH.delay, dur: BROW_FLASH.dur, amp: BROW_FLASH.raise });
    // (UPPER: the listener's attitude to the line, and something small every half second or so; not while speaking)
    if (listening) {
      const sp0 = affectSpans(l);
      const an = Math.max(...sp0.map((x) => Math.max(x.a.anger, x.a.fear)));
      const hu = Math.max(...sp0.map((x) => x.a.hurt));
      const qn = /\?\s*["”]?\s*$/.test(l.text);
      const h = hash(seed + l.t0 * 6.1);
      // (alarmed by an angry or frightened line, the brows up and the eyes open: 'plead' there, with the lids, read as sleepy
      // and sad, 01's Felix at 57-60, critic r8; moved by a hurt one)
      const name = hu >= 0.4 && hu >= an ? 'plead' : an >= 0.4 ? 'open' : qn || warmL ? 'lift' : h < 0.4 ? 'skeptic' : h < 0.7 ? 'lift' : 'knit';
      // (and a new one every `opinion` s through a longer line, round the line's own set: one attitude held 2.5 s read as no
      // opinion at all, critic r15 at 01 56.91-59.33)
      const seq = hu >= 0.4 && hu >= an ? ['plead', 'knit', 'flat'] : an >= 0.4 ? ['open', 'knit', 'plead'] : qn || warmL ? ['lift', 'open', 'skeptic'] : [name, ...['skeptic', 'lift', 'knit', 'flat'].filter((x) => x !== name)];
      const keyAt = (nm: string, tk: number) => {
        const flip = hash(seed + tk * 8.3) > 0.5;
        const kk: BrowKey = flip ? flipKey(KEYS[nm]) : { ...KEYS[nm] };
        for (const f of Object.keys(kk) as (keyof BrowKey)[]) kk[f] *= UPPER.listen.attitude * GAIN_OF[f];
        return kk;
      };
      const O = UPPER.listen.opinion;
      const t0s: number[] = [l.t0 + UPPER.listen.from];
      while (t0s.length < 8) {
        const nx = t0s[t0s.length - 1] + O[0] + (O[1] - O[0]) * hash(seed + t0s[t0s.length - 1] * 5.7);
        if (nx > l.t1 - 0.5) break;
        t0s.push(nx);
      }
      t0s.forEach((tk, j) => out.browKeys.push({ t0: tk, end: j + 1 < t0s.length ? t0s[j + 1] + 0.3 : l.t1 + UPPER.listen.after, k: keyAt(seq[j % seq.length], tk) }));
      const kinds = ['flick', 'press', 'squint', 'tilt'] as const;
      let prev = -1;
      let roll = (hash(seed + l.t0) > 0.5 ? 1 : -1) * UPPER.listen.tilt;
      for (let tb = l.t0 + UPPER.listen.from + 0.2, n = 0; tb < l.t1 + UPPER.listen.after && n < 400; n++) {
        let ki = Math.floor(hash(seed + tb * 9.1) * kinds.length);
        if (ki === prev) ki = (ki + 1) % kinds.length;
        prev = ki;
        const kind = kinds[ki];
        if (kind === 'tilt') {
          roll = -roll;
          out.tilts2.push({ t: tb, roll: roll * (0.6 + 0.4 * hash(seed + tb)) });
        } else out.bits.push({ t: tb, kind, sg: hash(seed + tb * 2.3) > 0.5 ? 1 : -1 });
        tb += UPPER.listen.every[0] + (UPPER.listen.every[1] - UPPER.listen.every[0]) * hash(seed + tb * 4.9);
      }
      out.tilts2.push({ t: l.t1 + UPPER.listen.after, roll: 0 });
      // (COUNTER: the opposite of the speaker's lean)
      {
        let lin = 0;
        const tg = l.tags.join(' ');
        for (const [re, v] of POSTURE_TAGS) if (re.test(tg)) lin += v.lean;
        const cl = lin > 0 ? -Math.max(COUNTER.min, lin * COUNTER.back) : 0;
        const cr = lin > 0 ? (hash(seed + l.t0 * 3.1) > 0.5 ? 1 : -1) * COUNTER.roll : 0;
        if (lin > 0) out.poses.push({ t0: l.t0 + COUNTER.from, end: l.t1, lean: cl, pitch: 0, roll: cr, yaw: 0, shrug: 0 });
        // (LISTEN: a weight shift at the line's middle, at a word's start: back or in, the head rolled the other way)
        const mid = (l.t0 + l.t1) / 2;
        const w = ws.length ? ws.reduce((b, x) => (Math.abs(x.t0 - mid) < Math.abs(b.t0 - mid) ? x : b), ws[0]) : null;
        const ts = w ? Math.max(l.t0 + COUNTER.from + POSTURE.ease, w.t0 - 0.1) : 0;
        if (w && l.t1 - l.t0 >= LISTEN.shiftMin) {
          // (and another every swayEvery s after it, alternating and smaller: one shift a line, the seated listener froze between,
          // critic r11, 01 56.91-59.83, 19 59.06-60.48)
          let sg = hash(seed + l.t0 * 4.7) > 0.5 ? 1 : -1;
          for (let t2 = ts, n = 0; t2 < l.t1 - 0.4 && n < 40; t2 += LISTEN.swayEvery * (0.85 + 0.3 * hash(seed + t2 * 2.3)), n++) {
            if (!settled(t2 - 0.2, t2 + POSTURE.ease + 0.2)) continue;
            const kk = n === 0 ? 1 : LISTEN.sway;
            out.poses.push({ t0: t2, end: l.t1, lean: cl + sg * LISTEN.shift * kk, pitch: 0, roll: (cr && n === 0 ? -cr : sg * LISTEN.roll) * kk, yaw: 0, shrug: n % 2 ? 0.08 : 0 });
            sg = -sg;
          }
        }
      }
      // (LISTEN: the thought beats away from the speaker and back, clear of the reactions)
      out.listens.push({ t0: l.t0, t1: l.t1 + LISTEN.after });
      if (l.t1 - l.t0 >= LISTEN.minLine) {
        let side = hash(seed + l.t0 * 3.7) > 0.5 ? 1 : -1;
        // (at the speaker's breaks: a phrase's end or a pause)
        for (const w of ws) {
          if (!(/[.,;:!?—…-]/.test(w.punct) || w.gap > 0.2)) continue;
          const tb = w.t1 - 0.05;
          if (tb < l.t0 + LISTEN.first || tb < awayNext) continue;
          let d2 = Math.min(LISTEN.dur[0] + (LISTEN.dur[1] - LISTEN.dur[0]) * hash(seed + tb * 6.3), l.t1 - LISTEN.tail - tb);
          const hit = reactAt.find((r) => tb < r + LISTEN.on + LISTEN.hold + LISTEN.clear && tb + d2 > r - LISTEN.clear);
          if (hit !== undefined) d2 = hit - LISTEN.clear - tb;
          if (d2 < LISTEN.minDur) continue;
          const up = hash(seed + tb * 8.9) < LISTEN.upShare;
          out.aways.push({ t0: tb, t1: tb + d2, x: side * LISTEN.x * (0.82 + 0.36 * hash(seed + tb * 1.7)), y: up ? LISTEN.y * 0.7 : -LISTEN.y });
          side = -side;
          awayNext = tb + d2 + LISTEN.every[0] + (LISTEN.every[1] - LISTEN.every[0]) * hash(seed + tb * 4.1);
        }
      }
      if (reactAt.length && settled(reactAt[0] - 0.2, reactAt[0] + 0.5)) out.curls.push({ t0: reactAt[0], t1: l.t1 + LISTEN.release });
    }
    // a smile that builds while the other is amused or happy
    if (otherMood === 'amused' || otherMood === 'happy') out.smiles.push({ t0: l.t0 + 0.3, t1: l.t1 + 0.8, amp: SMILE_BUILD });
  }
  // ---------------------------------------------------------------- LISTEN_MOVE: the seated listener's posture changes
  {
    const M = LISTEN_MOVE;
    const handAt = T.events.filter((e) => e.kind === 'do' && new RegExp(`^${id}\\s+(hold|drop|give|take)\\b`).test(e.text.trim())).map((e) => e.t);
    const sat = (a: number, b: number) => {
      if (!settled(a, b)) return false;
      if (handAt.some((h) => b > h - M.hands[0] && a < h + M.hands[1])) return false;
      for (let t = a; t <= b + 1e-9; t += 0.1) if (scene.blocking.at(Math.max(0, t)).actors[id]?.posture !== 'sit') return false;
      return true;
    };
    const spans: { t0: number; t1: number }[] = [];
    for (const sp of [...out.listens].sort((a, b) => a.t0 - b.t0)) {
      const last = spans[spans.length - 1];
      if (last && sp.t0 - last.t1 <= M.join && !mine.some((m) => m.t0 < sp.t0 && m.t1 > last.t1)) last.t1 = Math.max(last.t1, sp.t1);
      else spans.push({ ...sp });
    }
    const order = M.order[id] ?? M.order.OKAFOR;
    let k = 0;
    for (const sp of spans) {
      for (let tb = sp.t0 + M.first, n = 0; n < 200; n++) {
        const h = M.hold[0] + (M.hold[1] - M.hold[0]) * hash(seed + tb * 5.3);
        const t1 = tb + M.in + h + M.out;
        if (t1 > sp.t1) break;
        if (sat(tb - 0.2, t1 + 0.2)) out.moves.push({ t0: tb, t1, kind: order[k++ % order.length], amp: M.amp[0] + (M.amp[1] - M.amp[0]) * hash(seed + tb * 2.9) });
        tb += M.every[0] + (M.every[1] - M.every[0]) * hash(seed + tb * 7.9);
      }
    }
  }
  // ---------------------------------------------------------------- GREET: a look at someone walking on
  for (const e of T.events) {
    if (e.kind !== 'do') continue;
    const m = e.text.trim().match(new RegExp(`^${id}\\s+look\\s+(\\S+)`));
    if (!m || !scene.cast.includes(m[1])) continue;
    if (!T.events.some((x) => x.kind === 'do' && Math.abs(x.t - e.t) < 0.5 && new RegExp(`^${m[1]}\\s+go\\b`).test(x.text.trim()))) continue;
    const last = [...mine].reverse().find((l) => l.t0 < e.t);
    const moved = !!last && Math.max(...affectSpans(last).map((x) => x.a.hurt)) >= 0.4 || !!last && /moved|tender|touched/.test(last.tags.join(' '));
    out.greets.push({ t: e.t + GREET.delay, kind: moved ? 'moved' : 'delight', sg: hash(seed + e.t * 2.1) > 0.5 ? 1 : -1 });
    // (GREET_POSE: with another seated greeter, one sits back open, the other comes in closed)
    const lookRe = new RegExp(`^(\\S+)\\s+look\\s+${m[1]}\\b`);
    const greeters = T.events.filter((x) => x.kind === 'do' && Math.abs(x.t - e.t) < 0.5 && lookRe.test(x.text.trim())).map((x) => x.text.trim().split(/\s+/)[0]);
    if (greeters.length < 2) continue;
    const first = T.lines.find((l) => l.t0 > e.t && greeters.includes(l.speaker));
    const dur = Math.max(GREET_POSE.min, Number(e.text.trim().split(/\s+/)[3]) || 0);
    const g0 = e.t + GREET.delay, g1 = e.t + dur;
    let seated = settled(g0 - 0.2, g1 + 0.2);
    for (let t = g0 - 0.2; seated && t <= g1 + 0.2; t += 0.1) if (scene.blocking.at(Math.max(0, t)).actors[id]?.posture !== 'sit') seated = false;
    if (!seated) continue;
    out.moves = out.moves.filter((x) => x.t1 <= g0 || x.t0 >= g1);
    const kind = first && first.speaker === id ? 'back' : 'fwd';
    out.moves.push({ t0: g0, t1: g1, kind, amp: GREET_POSE.amp[kind] });
    out.moves.sort((a, b) => a.t0 - b.t0);
  }
  // ---------------------------------------------------------------- on a reaction cut to me (director.ts REACT): a nod or a brow
  // flash a beat after the cut, and a blink as it settles (REACTION)
  for (const r of scene.director.reactions) {
    if (r.listener !== id) continue;
    const tr = r.t0 + REACTION.delay;
    const sp = scene.director.actor(r.speaker, (r.t0 + r.t1) / 2).emotion;
    if (hash(seed + r.t0 * 3.9) < (sp === 'sad' || sp === 'worried' ? 0.25 : 0.55)) out.nods.push({ t: tr, dur: NOD.dur * 1.2, amp: NOD.amp * REACTION.nod });
    else out.flashes.push({ t: tr, dur: BROW_FLASH.dur * 1.4, amp: BROW_FLASH.raise * REACTION.brow });
  }
  // ---------------------------------------------------------------- before each of my lines: a breath, and sometimes a thought
  for (let k = 0; k < mine.length; k++) {
    const l = mine[k];
    out.breaths.push(l.words.length ? wordTimes(l)[0][0] : l.t0);
    if (l.words.length) breathSd.set(wordTimes(l)[0][0], l.words[0].t0);
    const prevOther = [...others].reverse().find((o) => o.t1 <= l.t0 + 0.05);
    const long = l.t1 - l.t0 > THINK.minLen || /^\s*(well|but|so|look|okay|i mean|maybe|then)\b/i.test(l.text);
    if (prevOther && l.t0 - prevOther.t1 < 1.4 && long && hash(seed + l.t0 * 5.9) < THINK.rate) out.thinks.push({ t0: Math.max(prevOther.t0 + 0.3, l.t0 - THINK.lead), t1: l.t0 + 0.15 });
  }
  // ---------------------------------------------------------------- blinks: thought changes first, then rest blinks between
  const want: { t: number; pri: number }[] = [];
  for (const l of mine) {
    const ws = wordsOf(l);
    if (hash(seed + l.t0 * 2.3) < BLINK.lineStart) want.push({ t: (ws[0]?.t0 ?? l.t0) - 0.08, pri: 3 });
    for (const w of ws.slice(0, -1)) if (/[.!?]/.test(w.punct) && w.gap > 0.12 && hash(seed + w.s1 * 4.1) < BLINK.sentence) want.push({ t: w.t1 + 0.02, pri: 2 });
  }
  for (const l of others) if (hash(seed + l.t1 * 6.7) < BLINK.listenEnd) want.push({ t: l.t1 + 0.1, pri: 1 });
  for (const d of out.drops) want.push({ t: d.t0 + 0.04, pri: 4 });
  for (const c of out.cuts) want.push({ t: c.t0 + 0.02, pri: 2 });
  for (const a of out.aways) if (hash(seed + a.t1 * 3.3) < LISTEN.blinkBack) want.push({ t: a.t1 + 0.02, pri: 2 });
  for (const b of pauseBlinks) want.push({ t: b, pri: 3 });
  for (const r of scene.director.reactions) if (r.listener === id) want.push({ t: r.t0 + REACTION.blink, pri: 3 });
  for (const t of out.breaths) if (hash(seed + (breathSd.get(t) ?? t) * 1.9) < 0.3) want.push({ t: t - BREATH.lead, pri: 1 });
  for (const s of strokes) if (s.amp > 0.8 && hash(seed + (s.sS ?? s.tS) * 8.3) < 0.25) want.push({ t: s.tS - 0.05, pri: 1 });
  want.sort((a, b) => b.pri - a.pri || a.t - b.t);
  const blinks: number[] = [];
  for (const w of want) if (w.t > 0.1 && !blinks.some((b) => Math.abs(b - w.t) < BLINK.minGap)) blinks.push(w.t);
  blinks.sort((a, b) => a - b);
  // rest blinks fill the gaps (an irregular, hashed rhythm)
  const mean = BLINK.mean[id] ?? 3.6;
  const all: number[] = [];
  let t = hash(seed) * mean;
  let i = 0;
  for (let n = 0; t < T.duration + 1 && n < 5000; n++) {
    while (i < blinks.length && blinks[i] <= t + 1e-9) all.push(blinks[i++]);
    const prev = all.length ? all[all.length - 1] : -9;
    const next = i < blinks.length ? blinks[i] : Infinity;
    if (t - prev >= BLINK.minGap && next - t >= BLINK.minGap) {
      all.push(t);
      // (now and then a double blink)
      if (hash(seed + t * 3.7) < BLINK.double && next - t > BLINK.minGap + 0.3) all.push(t + 0.28);
    }
    t = Math.max(t, all.length ? all[all.length - 1] : t) + mean * (0.45 + 1.1 * hash(seed + n * 1.31));
  }
  while (i < blinks.length) all.push(blinks[i++]);
  // (never onto a cut that opens on this actor: a blink in its first CUT_BLINK.after s goes to just before the cut, where
  // the cut hides it; editors never cut onto a blink, 16's June at 25.21)
  const cuts = scene.director.shots.filter((x) => x.subject === id && x.t0 > 0.1).map((x) => x.t0);
  const moved = all.map((b) => {
    const c = cuts.find((c0) => b > c0 - 0.06 && b < c0 + CUT_BLINK.after);
    return c === undefined ? b : c - CUT_BLINK.before;
  });
  out.blinks = moved.sort((a, b) => a - b).filter((b, k, arr) => k === 0 || b - arr[k - 1] >= BLINK.minGap * 0.5);
  out.browKeys.sort((a, b) => a.t0 - b.t0);
  out.poses.sort((a, b) => a.t0 - b.t0);
  out.tilts2.sort((a, b) => a.t - b.t);
  out.bits.sort((a, b) => a.t - b.t);
  out.aways.sort((a, b) => a.t0 - b.t0);
  out.reacts.sort((a, b) => a.t - b.t);
  out.torso.sort((a, b) => a.t - b.t);
  // ---------------------------------------------------------------- eye darts
  {
    // (on one of the other's eyes from the start; then across to the other now and then, on a word's start where one is near)
    const starts = T.lines.flatMap((l) => wordTimes(l).map((x) => x[0])).sort((a, b) => a - b);
    const snap = (t: number) => {
      let best = t, bd = DART.snap;
      for (const x of starts) if (Math.abs(x - t) < bd) {
        bd = Math.abs(x - t);
        best = x;
      }
      return best;
    };
    const gapAt = (n: number) => DART.gap[0] + (DART.gap[1] - DART.gap[0]) * hash(seed + n * 2.71);
    let side = hash(seed + 0.9) > 0.5 ? 1 : -1;
    out.darts.push({ t: -1, x: side, y: 0 });
    let last = -1;
    let td = gapAt(0) * (0.4 + 0.6 * hash(seed + 0.5));
    for (let n = 1; td < T.duration + 1 && n < 5000; n++) {
      const t = Math.max(last + 0.5, snap(td));
      const listening = !mine.some((l) => t >= l.t0 - 0.2 && t <= l.t1 + 0.2);
      if (listening && hash(seed * 2.1 + n * 0.77) < DART.mouthChance) {
        // (down to the mouth, held, and back up to one of the eyes)
        out.darts.push({ t, x: side * 0.5, y: -1 });
        const back = t + DART.mouthHold[0] + (DART.mouthHold[1] - DART.mouthHold[0]) * hash(seed + n * 1.93);
        if (hash(seed + n * 3.17) > 0.5) side = -side;
        out.darts.push({ t: back, x: side, y: 0 });
        last = back;
      } else {
        side = -side;
        out.darts.push({ t, x: side, y: 0 });
        last = t;
      }
      td = last + gapAt(n);
    }
  }
  return out;
}

const CACHE = new WeakMap<SceneInfo, Map<string, ActorActing>>();
function actorOf(scene: SceneInfo, id: string): ActorActing {
  let m = CACHE.get(scene);
  if (!m) CACHE.set(scene, (m = new Map()));
  let a = m.get(id);
  if (!a) m.set(id, (a = buildActor(scene, id)));
  return a;
}

/** a pulse: up over the first third, down over the rest (smooth), 0..1 */
const bump = (x: number, dur: number) => (x <= 0 || x >= dur ? 0 : x < dur / 3 ? ss(0, dur / 3, x) : 1 - ss(dur / 3, dur, x));

export interface HeadAccent {
  yaw: number;
  pitch: number;
  roll: number;
}
/** UPPER at t: the brows per side, the lids (+ lower) and squint, a lip press, the eyes' offset (rad: x across to the
 *  looker's left, y up) and the head's accent with it */
export interface UpperFace {
  L: { raise: number; worry: number; angry: number };
  R: { raise: number; worry: number; angry: number };
  lids: number;
  squint: number;
  press: number;
  /** the mouth between words (perform.ts plays it under the speech): the corners down, a corner tucked, to one side, the chin */
  mouth: { dL: number; dR: number; mL: number; mR: number; side: number; chin: number };
  eye: { x: number; y: number };
  head: HeadAccent;
  /** the stressed word's brow accent (UPPER.flash), both brows, the side away from the lens higher (perform.ts places it) */
  acc: number;
}
export interface FaceAccent {
  /** added brow raise (both), the listener's smile, the lips parted for a breath, the eyes down (rad) and the head with them */
  brow: number;
  smile: number;
  open: number;
  eyesDown: number;
}

export class Acting {
  constructor(readonly scene: SceneInfo) {}

  phrases(id: string): Phrase[] {
    return actorOf(this.scene, id).phrases;
  }

  /** the phrase on a hand ('P', 'S' or 'B') at t, if any */
  phraseAt(id: string, t: number): Phrase[] {
    return actorOf(this.scene, id).phrases.filter((p) => t > p.t0 && t < p.t1);
  }

  head(id: string, t: number): HeadAccent {
    const a = actorOf(this.scene, id);
    let pitch = 0, yaw = 0, roll = 0;
    for (const d of a.dips) {
      const x = t - (d.t - 0.2);
      if (x < 0 || x > 0.6) continue;
      // a little rise before the stroke, the dip on it, back after
      pitch += HEAD_STROKE.dip * d.amp * bump(t - (d.t - 0.06), d.dur) - HEAD_STROKE.antic * d.amp * bump(t - (d.t - 0.2), 0.2);
    }
    for (const s of a.shakes) {
      const x = t - s.t;
      if (x < 0 || x > s.dur) continue;
      yaw += s.amp * Math.sin((x / s.dur) * Math.PI * 2 * SHAKE.cycles) * Math.sin((x / s.dur) * Math.PI);
    }
    for (const q of a.tilts) {
      if (t < q.t0 || t > q.t1 + 0.5) continue;
      const k = ss(q.t0, q.t0 + QUESTION.rise, t) * (1 - ss(q.t1, q.t1 + 0.5, t));
      roll += QUESTION.roll * q.sg * k * q.amp;
      pitch += QUESTION.pitch * k * q.amp;
    }
    for (const n of a.nods) {
      const x = t - n.t;
      if (x < -0.1 || x > n.dur) continue;
      pitch += n.amp * bump(x, n.dur);
    }
    for (const b of a.breaths) {
      const x = t - (b - BREATH.lead);
      if (x < 0 || x > BREATH.lead + 0.4) continue;
      pitch += BREATH.lift * bump(x, BREATH.lead + 0.4);
    }
    for (const k of a.thinks) {
      if (t < k.t0 - 0.3 || t > k.t1 + 0.3) continue;
      pitch += THINK.head * ss(k.t0 - 0.2, k.t0 + 0.15, t) * (1 - ss(k.t1 - 0.1, k.t1 + 0.25, t));
    }
    for (const d of a.drops) if (t > d.t0 && t < d.t1 + 0.6) pitch += DROP.head * d.amp * ss(d.t0, d.t0 + 0.25, t) * (1 - ss(d.t1, d.t1 + 0.6, t));
    // (LAUGH: tipped back through the laugh, up and back on each "ha")
    const lg = this.laugh(id, t);
    if (lg.k > 0 || lg.ant > 0) {
      pitch += -LAUGH.back * lg.k - LAUGH.bob * lg.up + LAUGH.antic.head * lg.ant;
      roll += LAUGH.tilt * lg.k * lg.side;
    }
    const ps = this.posture(id, t);
    const tk = this.torso(id, t);
    return { yaw: yaw + ps.yaw + tk.yaw, pitch: pitch + ps.pitch + tk.pitch, roll: roll + ps.roll + tk.roll };
  }

  /** the tags' affect at t (0..1 each), eased in ahead of its words and out after its span (AFFECT_EASE) */
  affect(id: string, t: number): Affect {
    const out: Affect = { anger: 0, hurt: 0, fear: 0, hush: 0, warm: 0 };
    for (const sp of actorOf(this.scene, id).affects) {
      for (const k of ['anger', 'hurt', 'fear', 'hush', 'warm'] as const) {
        const v = sp.a[k];
        if (v <= 0) continue;
        const E = AFFECT_EASE[k];
        if (t < sp.t0 - E.lead || t > sp.t1 + E.off) continue;
        out[k] = Math.max(out[k], v * ss(sp.t0 - E.lead, sp.t0 - E.lead + E.on, t) * (1 - ss(sp.t1, sp.t1 + E.off, t)));
      }
    }
    return out;
  }

  /** TORSO at t: the held pose of the latest accent, arriving over TORSO.attack with an overshoot, out after its line */
  torso(id: string, t: number) {
    const T = TORSO;
    const ks = actorOf(this.scene, id).torso;
    const o = { lean: 0, sway: 0, twist: 0, shL: 0, shR: 0, pitch: 0, yaw: 0, roll: 0 };
    let i = -1;
    for (let k = 0; k < ks.length && ks[k].t <= t; k++) i = k;
    if (i < 0) return o;
    // (each pose from where the one before actually was at its start: HURT_BEAT's come closer than an arrival)
    const KS = ['lean', 'sway', 'twist', 'shL', 'shR', 'pitch', 'yaw', 'roll'] as const;
    const val = (j: number, x: number, depth: number): typeof o => {
      const z = { lean: 0, sway: 0, twist: 0, shL: 0, shR: 0, pitch: 0, yaw: 0, roll: 0 };
      if (j < 0 || depth > 6) return z;
      const c = ks[j];
      const outK = 1 - ss(c.end + T.outDelay, c.end + T.outDelay + T.out, x);
      if (outK <= 0) return z;
      const from = val(j - 1, c.t, depth + 1);
      const u = ss(c.t, c.t + T.attack, x) * (1 + T.over * (1 - ss(c.t + T.attack, c.t + T.attack + T.settle, x)));
      for (const k of KS) z[k] = (from[k] + ((c[k] ?? 0) - from[k]) * u) * outK;
      return z;
    };
    return val(i, t, 0);
  }

  /** the posture at t (POSTURE): the keys of the line under way, each eased in over POSTURE.ease, out after the line */
  posture(id: string, t: number): { lean: number; pitch: number; roll: number; yaw: number; shrug: number } {
    const ps = actorOf(this.scene, id).poses;
    const o = { lean: 0, pitch: 0, roll: 0, yaw: 0, shrug: 0 };
    let i = -1;
    for (let k = 0; k < ps.length && ps[k].t0 <= t; k++) i = k;
    if (i < 0) return this.bigPosture(id, t, this.laughPosture(id, t, o));
    // (each key from where the one before actually was at its start, itself still on its way or fading out after its line: as
    // far as it had faded, a line starting while the last one's posture was still fading out jumped from it to rest, 1.6 cm at
    // the face, 14's June at 14.83; assumed arrived, a big key's longer ease cut short by the next stepped the head, 01 at 66.23)
    const KS = ['lean', 'pitch', 'roll', 'yaw', 'shrug'] as const;
    const B = POSTURE.big;
    const val = (j: number, x: number, depth: number): typeof o => {
      const z = { lean: 0, pitch: 0, roll: 0, yaw: 0, shrug: 0 };
      if (j < 0 || depth > 6) return z;
      const c = ps[j];
      const outK = 1 - ss(c.end, c.end + POSTURE.out, x);
      if (outK <= 0) return z;
      const from = val(j - 1, c.t0, depth + 1);
      const dA = Math.max(Math.abs(c.roll - from.roll), Math.abs(c.yaw - from.yaw));
      const u = ss(c.t0, c.t0 + POSTURE.ease + (B.ease - POSTURE.ease) * ss(B.from, B.to, dA), x);
      for (const k of KS) z[k] = (from[k] * (1 - u) + c[k] * u) * outK;
      return z;
    };
    Object.assign(o, val(i, t, 0));
    return this.bigPosture(id, t, this.laughPosture(id, t, o));
  }

  /** BIG_BEAT: in off the chair back behind a big beat, the shoulders forward; and UPPER.chest's lean into each accent */
  private bigPosture(id: string, t: number, o: { lean: number; pitch: number; roll: number; yaw: number; shrug: number }) {
    // (express.ts EXPRESS: the attitude's body, the lean in on a plea, the shoulders up when anxious, dropped when spent)
    // (EXPRESS_SEAT: seated, with the forearms on the table, the lean in at most `in`, back at most `back`, and the shoulders
    // dropped at most `drop`: at a plea's full 0.13 June's forearm went 1.2 cm into her mug, and grief's dropped shoulders
    // put her elbow 1.4 cm into the table top, 16 at 44.1 and 34.4)
    {
      const xp = expressAt(this.scene, id, t);
      const st = this.scene.blocking.at(Math.max(0, t)).actors[id];
      const kS = st?.posture === 'sit' ? ss(0, 1, st.postureU) : 0;
      const S = EXPRESS_SEAT;
      o.lean += xp.body.lean + (Math.max(-S.back, Math.min(S.in, xp.body.lean)) - xp.body.lean) * kS;
      o.shrug += xp.body.shrug + (Math.max(-S.drop, xp.body.shrug) - xp.body.shrug) * kS;
    }
    for (const n of actorOf(this.scene, id).upChest) {
      const x = t - n.t;
      if (x < 0 || x > n.dur * 1.4) continue;
      o.lean += n.amp * (bump(x, n.dur) - 0.3 * bump(x - n.dur * 0.75, n.dur * 0.65));
    }
    for (const b of actorOf(this.scene, id).bigs) {
      const x = t - b.t;
      if (x < 0 || x > b.dur) continue;
      const k = ss(0, BIG_BEAT.on + 0.12, x) * (1 - ss(b.dur - BIG_BEAT.off, b.dur, x));
      o.lean += BIG_BEAT.lean * k * b.amp;
      o.pitch += BIG_BEAT.pitch * k * b.amp;
      o.shrug += BIG_BEAT.shrug * k * b.amp;
    }
    return o;
  }

  /** LAUGH's share of the posture: the shoulders up, the spine forward between the "ha"s and back on each; and a LISTEN sag's
   *  shoulders dropping */
  private laughPosture(id: string, t: number, o: { lean: number; pitch: number; roll: number; yaw: number; shrug: number }) {
    // (LISTEN.reactLean: a reaction leans the listener in, the shoulders with it; LISTEN.breath: a visible breath in the shoulders
    // through the line; critic r13: "a visible breath in the shoulders, one weight shift (leaning in on 'superintelligence')")
    const A = actorOf(this.scene, id);
    // (seated listeners only: standing, the lean carried Ada's hanging hand into her hip, 19 at 59.92)
    const seatedNow = this.scene.blocking.at(t).actors[id]?.posture === 'sit';
    for (const r of seatedNow ? A.reacts : []) {
      if (r.sag || r.warm) continue;
      const x = t - r.t, L = LISTEN;
      if (x < 0 || x > L.on + L.hold + L.off + 0.2) continue;
      const kL = ss(0, L.on * 2, x) * (1 - ss(L.on + L.hold, L.on + L.hold + L.off + 0.2, x));
      o.lean += L.reactLean * r.amp * kL;
      o.shrug += L.reactShrug * r.amp * kL;
    }
    for (const sp of seatedNow ? A.listens : []) {
      if (t < sp.t0 || t > sp.t1) continue;
      const env = ss(sp.t0, sp.t0 + 0.6, t) * (1 - ss(sp.t1 - 0.6, sp.t1, t));
      o.shrug += LISTEN.breath * env * (0.5 - 0.5 * Math.cos((2 * Math.PI * (t - sp.t0)) / LISTEN.breathT));
    }
    for (const r of A.reacts) {
      if (!r.sag) continue;
      const x = t - r.t, L = LISTEN;
      if (x < 0 || x > L.on + L.hold + L.sagHold + L.off) continue;
      o.shrug += L.sagShrug * ss(0, L.on * 2.5, x) * (1 - ss(L.on + L.hold + L.sagHold, L.on + L.hold + L.sagHold + L.off, x));
    }
    const lg = this.laugh(id, t);
    if (lg.k <= 0 && lg.ant <= 0 && lg.curl <= 0 && lg.arch <= 0) return o;
    // (between the pulses the spine leans forward only once the arch has passed)
    // (seated, the backward part less: the arch on the pulses took Felix 17 deg back with his forearms planted on the table and
    // his upper arm 4.9 cm into his chest, 01 at 49.04; LAUGH.seatBack)
    const backK = this.scene.blocking.at(t).actors[id]?.posture === 'sit' ? LAUGH.seatBack : 1;
    o.lean += LAUGH.fwd * lg.k * (1 - lg.arch) + (-(LAUGH.fwd + LAUGH.leanBob) * lg.up + LAUGH.arch.lean * lg.arch) * backK + LAUGH.curl.lean * lg.curl;
    o.pitch += LAUGH.curl.pitch * lg.curl;
    o.shrug += LAUGH.shrug * lg.k + LAUGH.shrugBob * lg.up - LAUGH.antic.shrug * lg.ant + LAUGH.arch.shrug * lg.arch + LAUGH.curl.shrug * lg.curl;
    return o;
  }

  /**
   * LAUGH at t: `k` the laugh's envelope (0..1, × its scale), `up` the "ha" pulses (each up fast over LAUGH.rise and down
   * over LAUGH.fall, × its size and the scale), `shut` how far the eyes squeeze at a pulse's peak (0..1)
   */
  laugh(id: string, t: number): { k: number; up: number; shut: number; ant: number; side: number; curl: number; arch: number } {
    let k = 0, up = 0, shut = 0, ant = 0, side = 1, curl = 0, arch = 0;
    const A = LAUGH.antic, C = LAUGH.curl, Ar = LAUGH.arch;
    for (const L of actorOf(this.scene, id).laughs) {
      const big = L.pulses.reduce((a, b) => (b.c > a.c ? b : a), L.pulses[0]);
      // (the body's laugh sets off from the biggest pulse, after its anticipation: from the tag's start, the tip back hid the dip;
      // the biggest on the clock's sizes `c`, before LAUGH.quiet: a quieted first pulse moved it 0.27 s later in 09 at 31.93 and
      // the body's laugh landed on the arm's chest pose, Felix's upper arm 4.4 cm into his chest)
      const k0 = big ? big.t - LAUGH.rise : L.t0 + 0.12;
      // (LAUGH.arch, then LAUGH.curl from the arch's end through the laugh's tail)
      if (t > k0 - 0.05 && t < k0 + Ar.dur) arch = Math.max(arch, L.amp * ss(k0 - 0.05, k0 + Ar.rise, t) * (1 - ss(k0 + Ar.rise + 0.05, k0 + Ar.dur, t)));
      const c0 = Math.min(k0 + Ar.dur * 0.7, L.t1 - 0.1);
      if (t > c0 && t < L.t1 + C.hold + C.out) curl = Math.max(curl, L.amp * ss(c0, c0 + C.in, t) * (1 - ss(L.t1 + C.hold, L.t1 + C.hold + C.out, t)));
      if (t < L.t0 - 0.1 - A.lead - A.dur || t > L.t1 + 0.1) continue;
      k = Math.max(k, L.amp * ss(k0 - 0.04, k0 + 0.08, t) * (1 - ss(L.t1 - 0.25, L.t1, t)));
      side = hash(L.t0 * 3.1) > 0.5 ? 1 : -1;
      // (the anticipation before the biggest pulse: down and back up into it)
      if (big) {
        const x = t - (big.t - LAUGH.rise - A.lead);
        if (x > -A.dur && x < A.lead + LAUGH.rise) ant = Math.max(ant, L.amp * ss(-A.dur, -A.dur * 0.35, x) * (1 - ss(-0.02, A.lead, x)));
      }
      for (const p of L.pulses) {
        const x = t - p.t;
        if (x < -LAUGH.rise || x > LAUGH.fall) continue;
        const g = ss(-LAUGH.rise, 0, x) * (1 - ss(0.02, LAUGH.fall, x));
        up = Math.max(up, g * p.a * L.amp);
        shut = Math.max(shut, ss(-LAUGH.rise * 0.5, 0.01, x) * (1 - ss(0.04, LAUGH.fall * 0.8, x)) * p.a);
      }
    }
    return { k, up, shut: shut * LAUGH.shut, ant, side, curl, arch };
  }

  /** the hits' impact times (a held cup thumped down, or a flat hand on the table) */
  hits(id: string): number[] {
    return actorOf(this.scene, id).hits;
  }

  face(id: string, t: number): FaceAccent {
    const a = actorOf(this.scene, id);
    let brow = 0, smile = 0, open = 0, eyesDown = 0;
    for (const b of a.browPulses) brow += b.amp * bump(t - (b.t - 0.08), b.dur);
    for (const f of a.flashes) brow += f.amp * bump(t - f.t, f.dur);
    for (const q of a.tilts) if (t > q.t0 && t < q.t1 + 0.5) brow += QUESTION.brow * ss(q.t0, q.t0 + QUESTION.rise, t) * (1 - ss(q.t1, q.t1 + 0.5, t));
    for (const s of a.smiles) if (t > s.t0 - 0.1 && t < s.t1 + 1.2) smile = Math.max(smile, s.amp * ss(s.t0, s.t1, t) * (1 - ss(s.t1, s.t1 + 1.2, t)));
    for (const g of a.greets) {
      const x = t - g.t;
      if (x < 0 || x > GREET.dur) continue;
      smile = Math.max(smile, GREET.smile * GREET.share[g.kind] * ss(0, 0.45, x) * (1 - ss(GREET.dur - 0.45, GREET.dur, x)));
    }
    // (LISTEN: a sag's exhale, the lips parting)
    for (const r of a.reacts) {
      if (!r.sag) continue;
      const x = t - r.t;
      if (x < 0 || x > 0.8) continue;
      open = Math.max(open, LISTEN.sagOpen * ss(0.05, 0.2, x) * (1 - ss(0.45, 0.8, x)));
    }
    // (LISTEN: a warm reaction's smile, held a little longer than the reaction)
    for (const r of a.reacts) {
      if (!r.warm) continue;
      const x = t - r.t;
      if (x < 0 || x > LISTEN.on + LISTEN.hold * 2 + LISTEN.off) continue;
      smile = Math.max(smile, LISTEN.warmSmile * r.amp * ss(0, LISTEN.on * 1.5, x) * (1 - ss(LISTEN.on + LISTEN.hold * 2, LISTEN.on + LISTEN.hold * 2 + LISTEN.off, x)));
    }
    for (const b of a.breaths) {
      const x = t - (b - BREATH.lead);
      if (x < 0 || x > BREATH.lead + 0.05) continue;
      open = Math.max(open, BREATH.open * ss(0, BREATH.lead * 0.6, x) * (1 - ss(BREATH.lead - 0.05, BREATH.lead + 0.05, x)));
    }
    for (const k of a.thinks) if (t > k.t0 - 0.3 && t < k.t1 + 0.3) eyesDown = Math.max(eyesDown, THINK.eyes * ss(k.t0 - 0.12, k.t0 + 0.06, t) * (1 - ss(k.t1 - 0.06, k.t1 + 0.1, t)));
    for (const d of a.drops) if (t > d.t0 && t < d.t1 + 0.5) eyesDown = Math.max(eyesDown, DROP.eyes * d.amp * ss(d.t0, d.t0 + 0.12, t) * (1 - ss(d.t1, d.t1 + 0.5, t)));
    return { brow, smile, open, eyesDown };
  }

  /** UPPER: the upper face's life at t (the brow keys, the flashes, the thought cuts, the listener's small moves) */
  upper(id: string, t: number): UpperFace {
    const a = actorOf(this.scene, id);
    const o: UpperFace = { L: { raise: 0, worry: 0, angry: 0 }, R: { raise: 0, worry: 0, angry: 0 }, lids: 0, squint: 0, press: 0, mouth: { dL: 0, dR: 0, mL: 0, mR: 0, side: 0, chin: 0 }, eye: { x: 0, y: 0 }, head: { yaw: 0, pitch: 0, roll: 0 }, acc: 0 };
    // the brow key under way, eased in from the one before (as far as that had faded by then), to rest after its end
    const ks = a.browKeys;
    let i = -1;
    {
      let lo = 0, hi = ks.length;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (ks[m].t0 <= t) lo = m + 1;
        else hi = m;
      }
      i = lo - 1;
    }
    if (i >= 0) {
      // (each key eased from where the one before actually was at its start, itself mid-ease or fading: from that one's
      // target, keys closer than the ease stepped)
      const at = (j: number, x: number, f: keyof BrowKey, depth: number): number => {
        if (j < 0 || depth > 4) return 0;
        const K = ks[j];
        const u = ss(K.t0, K.t0 + UPPER.ease, x);
        const from = u < 1 ? at(j - 1, K.t0, f, depth + 1) : 0;
        return from * (1 - u) + K.k[f] * u * (1 - ss(K.end, K.end + UPPER.out, x));
      };
      const v = (f: keyof BrowKey) => at(i, t, f, 0);
      o.L.raise = v('rL'); o.R.raise = v('rR'); o.L.worry = v('wL'); o.R.worry = v('wR'); o.L.angry = v('aL'); o.R.angry = v('aR');
      o.lids = v('lids'); o.squint = v('squint');
      o.mouth = { dL: v('dL'), dR: v('dR'), mL: v('mL'), mR: v('mR'), side: v('side'), chin: v('chin') };
    }
    for (const g of a.griefs) {
      if (t < g.t0 || t > g.t1 + LIFE.pauseGrief.out) continue;
      const k = ss(g.t0, g.t0 + LIFE.pauseGrief.in, t) * (1 - ss(g.t1, g.t1 + LIFE.pauseGrief.out, t)), G = LIFE.pauseGrief;
      o.mouth.dL += (g.sg > 0 ? G.d[0] : G.d[1]) * k;
      o.mouth.dR += (g.sg > 0 ? G.d[1] : G.d[0]) * k;
      o.mouth.chin += G.chin * k;
    }
    for (const f of a.upFlashes) {
      const x = t - f.t;
      if (x < 0 || x > f.dur) continue;
      const b = bump(x, f.dur), A = Math.abs(f.amp);
      // (the accent's size; its sides are placed by perform.ts, the far one from the lens higher; an angry one knits down)
      if (f.amp < 0) {
        o.L.angry += A * b;
        o.R.angry += A * b * 0.85;
      } else {
        o.acc = Math.max(o.acc, A * b);
        o.lids -= 0.06 * A * b;
      }
    }
    // (the accent's head: a little up first, down to its peak at dur/3, back past rest by nodOver and settled)
    const accHead = (x: number, dur: number) => bump(x, dur) - 0.2 * bump(x + 0.1, 0.1) - UPPER.nodOver * bump(x - dur * 0.75, dur * 0.7);
    for (const n of a.upNods) {
      const x = t - n.t;
      if (x < -0.13 || x > n.dur * 1.5) continue;
      o.head.pitch += n.amp * accHead(x, n.dur);
    }
    for (const n of a.upRolls) {
      const x = t - n.t;
      if (x < -0.13 || x > n.dur * 1.5) continue;
      o.head.roll += n.amp * accHead(x, n.dur);
    }
    for (const f of a.upKnits) {
      const x = t - f.t;
      if (x < 0 || x > f.dur) continue;
      const b = bump(x, f.dur), A = Math.abs(f.amp), K = UPPER.knit;
      o.L.worry += A * b * K.worry * (f.amp > 0 ? 1 : K.asym);
      o.R.worry += A * b * K.worry * (f.amp > 0 ? K.asym : 1);
      o.L.angry += A * b * K.angry;
      o.R.angry += A * b * K.angry;
      o.squint += A * b * K.squint;
    }
    for (const c of a.cuts) {
      // (a pause's thought comes back slower, LIFE.backEyes/backHead: with the blink, the next phrase's head key and the
      // torso's first pose it came back in one frame, ~25 deg and the lids shut, critic r15 at 16 34.84-34.93)
      const bE = c.slow ? LIFE.backEyes : 0.08, bH = c.slow ? LIFE.backHead : UPPER.cut.headMove;
      if (t < c.t0 - 0.05 || t > c.t1 + bH + 0.05) continue;
      const k = ss(c.t0, c.t0 + 0.05, t) * (1 - ss(c.t1, c.t1 + bE, t));
      o.eye.x += c.x * k;
      o.eye.y += c.y * k;
      // (the head after the eyes, a little behind and slower, out and back)
      const kh = ss(c.t0 + 0.04, c.t0 + 0.04 + UPPER.cut.headMove, t) * (1 - ss(c.t1, c.t1 + bH, t));
      o.head.yaw += c.x * UPPER.cut.head * kh;
      o.head.pitch -= c.y * UPPER.cut.head * kh;
    }
    const L = UPPER.listen;
    for (const b of a.bits) {
      const x = t - b.t;
      if (x < 0 || x > L.dur) continue;
      const k = bump(x, L.dur);
      if (b.kind === 'flick') (b.sg > 0 ? o.L : o.R).raise += L.flick * k;
      else if (b.kind === 'press') o.press += L.press * k;
      else o.squint += L.squint * k;
      // (and the head adjusts with each: UPPER.listen.nudge; critic r14: the listener's head should adjust every 6-12 frames)
      o.head.yaw += b.sg * L.nudge * k;
      o.head.pitch += (hash(b.t * 3.3) - 0.5) * 2 * L.nudge * 0.7 * k;
    }
    {
      const ts = a.tilts2;
      let lo = 0, hi = ts.length;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (ts[m].t <= t) lo = m + 1;
        else hi = m;
      }
      const j = lo - 1;
      // (from where the tilt before actually was: held tilts closer than the ease stepped the head)
      // (TILT_EASE: over 0.3 s a listener's tilt from one side to the other was a twitch, 3.2 deg in 0.1 s, Felix's soft
      // foreground head in Okafor's OTS, 10 at 25.94-26.04, review r7)
      const at = (k: number, x: number, depth: number): number => {
        if (k < 0 || depth > 4) return 0;
        const u = ss(ts[k].t, ts[k].t + (abOnA('tiltease') ? TILT_EASE : 0.3), x);
        const from = u < 1 ? at(k - 1, ts[k].t, depth + 1) : 0;
        return from + (ts[k].roll - from) * u;
      };
      if (j >= 0) o.head.roll += at(j, t, 0);
    }
    // LISTEN: the thought beats (the eyes away and back, the head after them, the lids with the eyes), the lids open on the
    // speaker, the reactions on the stressed words
    const LS = LISTEN;
    let away = 0;
    for (const w of a.aways) {
      if (t < w.t0 - 0.05 || t > w.t1 + LS.lag + LS.headMove + 0.05) continue;
      const k = ss(w.t0, w.t0 + LS.move, t) * (1 - ss(w.t1, w.t1 + LS.move, t));
      const kh = ss(w.t0 + LS.lag, w.t0 + LS.lag + LS.headMove, t) * (1 - ss(w.t1 + LS.lag, w.t1 + LS.lag + LS.headMove, t));
      o.eye.x += w.x * k;
      o.eye.y += w.y * k;
      o.head.yaw += w.x * LS.head * kh;
      o.head.pitch -= w.y * LS.head * kh;
      o.lids += LS.lids * k * (w.y < 0 ? 1 : -0.4);
      away = Math.max(away, k);
    }
    for (const sp of a.listens) {
      if (t < sp.t0 || t > sp.t1 + 0.3) continue;
      o.lids -= LS.open * ss(sp.t0, sp.t0 + 0.3, t) * (1 - ss(sp.t1 - 0.1, sp.t1 + 0.2, t)) * (1 - away);
    }
    for (const g of a.greets) {
      const x = t - g.t;
      if (x < 0 || x > GREET.dur) continue;
      const e = ss(0, 0.3, x) * (1 - ss(GREET.dur - 0.45, GREET.dur, x));
      if (g.kind === 'moved') {
        o.L.worry += GREET.worry * e;
        o.R.worry += GREET.worry * e * 0.8;
        o.head.roll += GREET.tilt * g.sg * e;
      } else {
        o.L.raise += GREET.raise * e;
        o.R.raise += GREET.raise * e * 0.85;
        o.head.pitch -= GREET.lift * e;
      }
    }
    for (const r of a.reacts) {
      const x = t - r.t;
      if (x < 0 || x > Math.max(LS.on, LS.headOn) + LS.hold + LS.off + (r.sag ? LS.sagHold : 0)) continue;
      const e = ss(0, LS.on, x) * (1 - ss(LS.on + LS.hold, LS.on + LS.hold + LS.off, x)) * r.amp;
      if (r.sag) {
        // (giving in: the head dips and the lids lower, held longer; the shoulders are posture()'s, the exhale face()'s)
        const es = ss(0, LS.on * 2, x) * (1 - ss(LS.on + LS.hold + LS.sagHold, LS.on + LS.hold + LS.sagHold + LS.off, x));
        o.head.pitch += LS.sagDip * es;
        o.lids += LS.sagLids * es;
        continue;
      }
      if (r.warm) {
        // (a warm line: the brows up a little, the head tilted; the smile is face()'s)
        o.L.raise += LS.warmRaise * e * (r.sg > 0 ? 1 : 0.7);
        o.R.raise += LS.warmRaise * e * (r.sg > 0 ? 0.7 : 1);
        o.head.roll += LS.warmTilt * r.sg * (abOnA('tiltease') ? ss(0, LS.headOn, x) * (1 - ss(LS.headOn + LS.hold, LS.headOn + LS.hold + LS.off, x)) * r.amp : e);
        continue;
      }
      const hi = r.sg > 0 ? o.L : o.R, lo = r.sg > 0 ? o.R : o.L;
      hi.worry += LS.worry * e;
      lo.worry += LS.worry * (1 - LS.asym) * e;
      o.L.raise += LS.raise * e;
      o.R.raise += LS.raise * e;
      if (r.mouth === 'press') o.press += LS.press * e;
      else if (r.sg > 0) o.mouth.mL += LS.corner * e;
      else o.mouth.mR += LS.corner * e;
      // (the head's tilt eased on over `headOn`, the face's reaction at its own quick `on`: over 0.1 s the tilt was a twitch,
      // 3.2 deg in a tenth of a second, Felix's soft foreground head in Okafor's OTS, 10 at 25.94-26.04, review r7)
      const eh = abOnA('tiltease') ? ss(0, LS.headOn, x) * (1 - ss(LS.headOn + LS.hold, LS.headOn + LS.hold + LS.off, x)) * r.amp : e;
      if (r.head === 'nod') o.head.pitch += LS.nod * r.amp * bump(x, 0.45);
      else o.head.roll += LS.tilt * r.sg * eh;
    }
    return o;
  }

  /** LISTEN_MOVE at t: how far into each posture change (0..1, eased in and out) */
  listenMove(id: string, t: number) {
    const o = { back: 0, fwd: 0 };
    for (const m of actorOf(this.scene, id).moves) {
      if (t <= m.t0 || t >= m.t1) continue;
      o[m.kind] = Math.max(o[m.kind], m.amp * ss(m.t0, m.t0 + LISTEN_MOVE.in, t) * (1 - ss(m.t1 - LISTEN_MOVE.out, m.t1, t)));
    }
    return o;
  }

  /** LISTEN's schedule for an actor (for tests and tools) */
  listenTrack(id: string) {
    const a = actorOf(this.scene, id);
    return { listens: a.listens, aways: a.aways, reacts: a.reacts, curls: a.curls, blinks: a.blinks, moves: a.moves };
  }

  /** the eyes' own schedule for an actor (for tests and tools/toyact/esrc.mts): darts, thought cuts, listening aways, thinks, drops */
  eyeTrack(id: string) {
    const a = actorOf(this.scene, id);
    return { darts: a.darts, cuts: a.cuts, aways: a.aways, thinks: a.thinks, drops: a.drops };
  }

  /** LISTEN: how far the listener's resting hand on its side has curled toward a loose fist (0..1) */
  listenCurl(id: string, t: number) {
    let k = 0;
    for (const c of actorOf(this.scene, id).curls) {
      if (t < c.t0 || t > c.t1 + 0.6) continue;
      k = Math.max(k, ss(c.t0, c.t0 + 0.35, t) * (1 - ss(c.t1, c.t1 + 0.6, t)));
    }
    return k * LISTEN.curl;
  }

  /** 0..1 lids closed: a natural blink (down fast, a beat, up slower) at each of the schedule's times */
  blink(id: string, t: number) {
    const bl = actorOf(this.scene, id).blinks;
    let lo = 0, hi = bl.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (bl[m] < t - 0.25) lo = m + 1;
      else hi = m;
    }
    let b = 0;
    // (BLINK_QUICK: the lids open again over `open` s, not 0.185: the long tail left them at half-mast for 3-4 frames, and on
    // an open-mouthed stressed word a still of it read sleepy, 01's June at 60.0-60.1 in 9:16; `&toyoff=quickblink`)
    const op = BLINK_QUICK.on ? BLINK_QUICK.open : 0.185;
    for (let i = lo; i < bl.length && bl[i] < t + 0.08; i++) {
      const x = t - bl[i];
      if (x < -0.07 || x > 0.035 + op) continue;
      if (x < 0) b = Math.max(b, 1 - (x / -0.07) ** 2);
      else if (x < 0.035) b = Math.max(b, 1);
      else b = Math.max(b, 1 - Math.pow((x - 0.035) / op, 0.8));
    }
    return Math.max(0, Math.min(1, b));
  }

  /** is t within CUT_BLINK.after s after a cut onto this actor (perform's turn blinks keep off it too) */
  nearCut(id: string, t: number) {
    return this.scene.director.shots.some((x) => x.subject === id && x.t0 > 0.1 && t > x.t0 - 0.06 && t < x.t0 + CUT_BLINK.after);
  }

  /** the blink times near t (for tests) */
  blinkTimes(id: string) {
    return actorOf(this.scene, id).blinks;
  }

  /**
   * the eyes' dart at t (rad): across (+ = to the looker's left) and up, each move over DART.move. Eased between the
   * last two darts, so it's continuous (a saccade takes a frame or so)
   */
  dart(id: string, t: number): { x: number; y: number } {
    const ds = actorOf(this.scene, id).darts;
    let lo = 0, hi = ds.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (ds[m].t <= t) lo = m + 1;
      else hi = m;
    }
    const i = lo - 1;
    if (i < 0) return { x: 0, y: 0 };
    const cur = ds[i], prev = ds[i - 1] ?? { x: 0, y: 0 };
    const k = ss(cur.t, cur.t + DART.move, t);
    return { x: (prev.x + (cur.x - prev.x) * k) * DART.across, y: (prev.y + (cur.y - prev.y) * k) * DART.mouth };
  }
}

/** an actor's whole plan, for the probes in tools/toyanim (actplan.mts: what a switch moves, and what it leaves) */
export const actorPlanOf = (scene: SceneInfo, id: string): unknown => actorOf(scene, id);

const ACTING = new WeakMap<SceneInfo, Acting>();
export function actingOf(scene: SceneInfo): Acting {
  let a = ACTING.get(scene);
  if (!a) ACTING.set(scene, (a = new Acting(scene)));
  return a;
}

export const ACTING_TIMES = { STRIKE, PREP, RELEASE, STROKE_LEAD, HIT_LEAD };
