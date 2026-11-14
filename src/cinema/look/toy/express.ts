import type { SceneInfo } from '../../../show/stage/look.ts';
import type { TimedDialogue } from '../../../show/types.ts';
import type { Channel, ChannelPose } from './face-rig.ts';
import { anim3On } from './anim.ts';

/**
 * DESIGNER TOY · EXPRESS: the attitude each character holds, thought by thought (anim-r3, 2026-11-13;
 * docs/progress/anim-r3/acting.md). The user's reference film plays every line on its own strong, specific face, held, then
 * changed on the next thought: June's brows drawn up and together in worry, a grimace, eyes down then up to him; Felix's
 * brows up in delight, then one brow up, a wince. Ours held a mild pleasant face (the Director's emotion at a third of the
 * rig's range, the tags' affect on top). EXPRESS gives each thought a named ATTITUDE: a whole pose of the face (the rig's
 * channels at the face lab's size, lopsided as a face is), the head and the body with it (the shoulders up when anxious,
 * the lean in on a plea, the chin up in delight), read from the line's [audio tags]:
 *
 *   - SPEAKING: each tag is a thought. Its attitude comes on `lead` s before the line (the thought before the word), `tagLead`
 *     before a later tag's first word, over the attitude's own `on` s with a small overshoot that settles (`over`, `settle`);
 *     it holds through the words to the next tag (a moving hold: `breathe`), and after the line settles back to `rest` of
 *     itself over `restEase` s: the feeling stays on the face while the other answers.
 *   - LISTENING: the face answers the speaker `react` s into their line (RESPOND: worry is met with concern, a plea heard
 *     attentively, delight with a smile unless one's own mood is dark, when it holds), and from `pre` s before the line ends
 *     the reply's own attitude starts to show (`preK` of it): the thought of the answer forms before the answer.
 *   - no attitude is cut shorter than `minHold` s (but a startle), so a face never flickers between two.
 *
 * Pure in t (frames render out of order): a fold over the actor's keys, each easing the pose so far toward its own.
 * `&toyoff=express` plays the faces as before it (perform.ts scales the old emotion, affect and brow keys back by the
 * attitude's weight: `cutOld`, `keyCut`).
 */
export const EXPRESS = {
  on: anim3On('express'),
  lead: 0.32, tagLead: 0.16, over: 0.1, settle: 0.32, rest: 0.72, restAt: 0.25, restEase: 0.9,
  react: 0.55, reactEase: 0.5, respK: 0.75, pre: 0.8, preK: 0.6, preEase: 0.55, preGap: 1.6, minHold: 0.75,
  second: 0.4, max: 1.05, breathe: { amp: 0.05, period: 5.3 },
  /** how much of the Director's emotion and the tags' affect on the face an attitude at full weight replaces; of UPPER's brow keys */
  cutOld: 1, keyCut: 0.55,
  /** under one's own speech the attitude's mouth channels play at the attitude's `talk` share; the jaw and the funnel not at all */
  talk: 0.6,
  /** through a laugh the attitude's face gives way by this much */
  laughCut: 0.85,
};

export type AttitudeName =
  | 'worry' | 'plead' | 'afraid' | 'grief' | 'tired' | 'deadpan' | 'serious' | 'urgent' | 'angry' | 'frustrated' | 'uneasy'
  | 'delight' | 'tease' | 'smug' | 'mock' | 'surprise' | 'concern' | 'sceptic' | 'wince' | 'tender' | 'triumph' | 'calm' | 'hushed'
  | 'amused' | 'attentive' | 'humour' | 'earnest' | 'dry' | 'hope' | 'engaged' | 'thinking';

export interface AttitudeDef {
  /** the face at full, on the rig's channels (L is the character's left) */
  ch: ChannelPose;
  /** the head with it (rad): pitch + is the chin down, roll to the character's own tilt side (perform.ts signs it) */
  head: { pitch: number; roll: number };
  /** the body: the spine's lean in (+, rad) or back, the shoulders up (+) or dropped */
  body: { lean: number; shrug: number };
  /** the feeling's sign: a dark mood doesn't mirror a bright one (RESPOND), and takes the resting smile away */
  val: -1 | 0 | 1;
  /** its ease in (s); default 0.42 */
  on?: number;
  /** the share of its mouth channels kept under one's own speech; default EXPRESS.talk */
  talk?: number;
}

const D = (ch: ChannelPose, pitch: number, roll: number, lean: number, shrug: number, val: -1 | 0 | 1, extra: Partial<AttitudeDef> = {}): AttitudeDef => ({ ch, head: { pitch, roll }, body: { lean, shrug }, val, ...extra });

/**
 * THE ATTITUDES. Sizes are the face lab's (look-toy-face.ts EXPR reads at ~1): the brows carry most of each, then the lids,
 * then the mouth's corners; every one a little lopsided. (The squints are small: on the human head a squint of 0.45 with the
 * cheek up left June's wince a narrowed, twisted face, 04 at 20.7.)
 */
export const ATTITUDES: Record<AttitudeName, AttitudeDef> = {
  // the brows drawn up and together, the eyes a little wide, the mouth stretched thin; the shoulders up, the head tilted
  worry: D({ browInnerUpL: 0.85, browInnerUpR: 0.7, browDownL: 0.3, browDownR: 0.25, lidUpL: 0.25, lidUpR: 0.18, lipStretchL: 0.35, lipStretchR: 0.25, lipCornerDepressL: 0.3, lipCornerDepressR: 0.2 }, 0.03, 0.07, 0, 0.35, -1),
  // the inner brows right up, the eyes wide and up at them from a lowered chin, the lean in
  plead: D({ browInnerUpL: 1.0, browInnerUpR: 0.9, browOuterUpL: 0.15, browOuterUpR: 0.1, lidUpL: 0.4, lidUpR: 0.32, lipCornerDepressL: 0.25, lipCornerDepressR: 0.2, chinRaise: 0.2 }, 0.05, 0.09, 0.1, 0.3, -1),
  // the brows up, the eyes wide, the lips parted and tight; pulled back a little, the shoulders up
  afraid: D({ browInnerUpL: 0.9, browInnerUpR: 0.8, browOuterUpL: 0.3, browOuterUpR: 0.25, lidUpL: 0.5, lidUpR: 0.42, lipStretchL: 0.4, lipStretchR: 0.3, lipCornerDepressL: 0.2, lipCornerDepressR: 0.15, jawOpen: 0.08 }, -0.01, 0.04, -0.02, 0.4, -1),
  // the inner brows up, the lids heavy, the corners down and the chin bunched; the head and the shoulders down
  grief: D({ browInnerUpL: 0.95, browInnerUpR: 0.8, lipCornerDepressL: 0.7, lipCornerDepressR: 0.55, chinRaise: 0.55, lidDownL: 0.1, lidDownR: 0.12, lipPress: 0.2 }, 0.07, 0.06, 0, -0.3, -1),
  tired: D({ lidDownL: 0.55, lidDownR: 0.48, browInnerUpL: 0.35, browInnerUpR: 0.28, lipCornerDepressL: 0.25, lipCornerDepressR: 0.2 }, 0.06, 0.05, 0, -0.4, -1),
  // nothing given away: level brows, lids a third down, the lips flat
  deadpan: D({ lidDownL: 0.3, lidDownR: 0.3, browDownL: 0.12, browDownR: 0.1, lipPress: 0.25, lipCornerDepressL: 0.15, lipCornerDepressR: 0.12 }, 0, 0, 0, -0.15, -1),
  // intent: the brows down and together, their middles still up, the eyes open, the lips set; the chin down, in over the table
  serious: D({ browDownL: 0.45, browDownR: 0.4, browInnerUpL: 0.3, browInnerUpR: 0.25, lidUpL: 0.15, lidUpR: 0.12, lipPress: 0.3, lipCornerDepressL: 0.2, lipCornerDepressR: 0.16 }, 0.05, 0, 0.08, 0.1, -1),
  urgent: D({ browInnerUpL: 0.7, browInnerUpR: 0.6, browDownL: 0.45, browDownR: 0.4, lidUpL: 0.45, lidUpR: 0.38, lipStretchL: 0.3, lipStretchR: 0.25, lipCornerDepressL: 0.2, lipCornerDepressR: 0.15 }, 0.04, 0.05, 0.14, 0.3, -1),
  angry: D({ browDownL: 0.9, browDownR: 0.8, squintL: 0.25, squintR: 0.2, noseWrinkleL: 0.4, noseWrinkleR: 0.3, lipPress: 0.4, lipCornerDepressL: 0.3, lipCornerDepressR: 0.25 }, 0.05, 0, 0.1, 0.2, -1),
  frustrated: D({ browDownL: 0.6, browDownR: 0.5, browInnerUpL: 0.35, browInnerUpR: 0.25, squintL: 0.15, squintR: 0.12, lipPress: 0.5, lipCornerDepressL: 0.35, lipCornerDepressR: 0.3, chinRaise: 0.35 }, 0.03, -0.06, -0.03, 0.2, -1),
  // not sure of the ground: worry's brows uneven, one eye narrowed, the mouth pulled to a side
  uneasy: D({ browInnerUpL: 0.7, browInnerUpR: 0.45, browDownR: 0.3, squintR: 0.18, lidUpL: 0.15, lipStretchL: 0.2, lipStretchR: 0.4, lipCornerDepressL: 0.2, lipCornerDepressR: 0.15, mouthSide: -0.25, lipPress: 0.2 }, 0, -0.06, -0.03, 0.3, -1),
  // the brows right up, the eyes bright, the smile wide with the cheeks; the chin and the chest up
  delight: D({ browInnerUpL: 0.6, browInnerUpR: 0.5, browOuterUpL: 0.95, browOuterUpR: 0.8, lidUpL: 0.3, lidUpR: 0.25, lipCornerPullL: 0.95, lipCornerPullR: 0.85, cheekRaiseL: 0.6, cheekRaiseR: 0.52, upperLipRaiseL: 0.2, upperLipRaiseR: 0.18 }, -0.05, 0.05, -0.03, 0.15, 1, { talk: 0.75 }),
  // one brow up, the grin to that side, the head cocked
  tease: D({ browOuterUpL: 0.8, browInnerUpL: 0.3, browDownR: 0.25, squintR: 0.2, squintL: 0.08, lipCornerPullL: 0.85, lipCornerPullR: 0.55, cheekRaiseL: 0.5, cheekRaiseR: 0.3, dimpleL: 0.3 }, -0.02, 0.09, 0.04, 0, 1, { talk: 0.75 }),
  smug: D({ browOuterUpL: 0.6, browOuterUpR: 0.45, browInnerUpL: 0.2, browInnerUpR: 0.15, squintL: 0.15, squintR: 0.12, lipCornerPullL: 0.7, lipCornerPullR: 0.45, dimpleL: 0.4, lipPress: 0.2, cheekRaiseL: 0.35, cheekRaiseR: 0.2 }, -0.05, 0.07, -0.04, 0, 1, { talk: 0.75 }),
  // put on: the brows as high as they go, the eyes round, an open grin
  mock: D({ browInnerUpL: 0.9, browInnerUpR: 0.85, browOuterUpL: 1.0, browOuterUpR: 0.9, lidUpL: 0.6, lidUpR: 0.5, jawOpen: 0.3, lipCornerPullL: 0.5, lipCornerPullR: 0.45, cheekRaiseL: 0.3, cheekRaiseR: 0.25 }, -0.06, 0.04, -0.03, 0.35, 1),
  surprise: D({ browInnerUpL: 0.95, browInnerUpR: 0.85, browOuterUpL: 0.9, browOuterUpR: 0.8, lidUpL: 0.7, lidUpR: 0.6, jawOpen: 0.38, lipFunnel: 0.22 }, -0.04, 0, -0.06, 0.3, 0, { on: 0.16 }),
  // worried for someone: the inner brows up, one more, drawn together; the head tilted toward them, in a little
  concern: D({ browInnerUpL: 0.7, browInnerUpR: 0.5, browDownL: 0.3, browDownR: 0.32, lidUpL: 0.1, lidUpR: 0.08, lipCornerDepressL: 0.25, lipCornerDepressR: 0.2, lipPress: 0.15 }, 0.03, 0.08, 0.07, 0.05, -1),
  // one brow up, the other down, the mouth to a side; back in the chair
  sceptic: D({ browOuterUpL: 0.9, browInnerUpL: 0.3, browDownR: 0.6, squintR: 0.28, lipCornerPullL: 0.3, dimpleL: 0.5, mouthSide: 0.35, lipPress: 0.3 }, -0.03, -0.08, -0.04, 0, 0),
  // caught out: the brows up unevenly, one eye screwed, the teeth set in a stretched half smile; the head back and aside, the shoulders up
  wince: D({ browInnerUpL: 0.8, browInnerUpR: 0.55, browDownR: 0.3, squintL: 0.1, squintR: 0.22, cheekRaiseR: 0.25, lipStretchL: 0.45, lipStretchR: 0.55, lipCornerPullL: 0.35, lipCornerPullR: 0.3, lowerLipDepressL: 0.25, lowerLipDepressR: 0.3, jawOpen: 0.05 }, -0.02, -0.07, -0.04, 0.45, 0),
  tender: D({ lipCornerPullL: 0.45, lipCornerPullR: 0.36, browInnerUpL: 0.6, browInnerUpR: 0.5, cheekRaiseL: 0.35, cheekRaiseR: 0.3, lidDownL: 0.2, lidDownR: 0.16, squintL: 0.15, squintR: 0.12 }, 0.02, 0.1, 0.04, -0.1, 1),
  triumph: D({ browOuterUpL: 0.8, browOuterUpR: 0.7, browInnerUpL: 0.4, browInnerUpR: 0.35, lipCornerPullL: 1.0, lipCornerPullR: 0.9, cheekRaiseL: 0.75, cheekRaiseR: 0.65, squintL: 0.3, squintR: 0.25, upperLipRaiseL: 0.3, upperLipRaiseR: 0.25 }, -0.06, 0.05, 0, 0, 1, { talk: 0.75 }),
  calm: D({ browOuterUpL: 0.3, browInnerUpL: 0.15, lidDownL: 0.1, lidDownR: 0.1, lipPress: 0.1 }, 0.02, 0.04, 0.03, -0.1, 0),
  hushed: D({ browInnerUpL: 0.4, browInnerUpR: 0.32, lidDownL: 0.12, lidDownR: 0.1, lipCornerDepressL: 0.12, lipCornerDepressR: 0.1 }, 0.04, 0.03, 0.06, 0, -1),
  amused: D({ lipCornerPullL: 0.7, lipCornerPullR: 0.6, cheekRaiseL: 0.5, cheekRaiseR: 0.42, squintL: 0.25, squintR: 0.2, browOuterUpL: 0.3, browOuterUpR: 0.2 }, -0.01, 0.05, 0, 0, 1, { talk: 0.75 }),
  // taking it in: the brows a little together and up, the eyes open; in a little, the head tilted
  attentive: D({ browInnerUpL: 0.3, browInnerUpR: 0.22, browDownL: 0.15, browDownR: 0.15, lidUpL: 0.15, lidUpR: 0.12 }, 0.02, 0.05, 0.05, 0, 0),
  // "fine": the lids down, the brows up, the mouth aside; the head back and tilted, sat back, the shoulders dropped
  humour: D({ lidDownL: 0.45, lidDownR: 0.4, browOuterUpL: 0.5, browOuterUpR: 0.45, browInnerUpL: 0.3, browInnerUpR: 0.25, lipCornerPullL: 0.25, lipCornerDepressR: 0.2, lipPress: 0.3, mouthSide: 0.2 }, -0.04, 0.1, -0.04, -0.3, 0),
  // meaning it: a plea's brows at half, open eyes, level
  earnest: D({ browInnerUpL: 0.6, browInnerUpR: 0.5, lidUpL: 0.2, lidUpR: 0.16, lipCornerDepressL: 0.1, lipCornerDepressR: 0.08 }, 0.03, 0.05, 0.06, 0.1, 0),
  // a dry line: one brow a little up, the lids low, a corner tucked
  dry: D({ browOuterUpL: 0.45, browInnerUpL: 0.15, browDownR: 0.15, lidDownL: 0.25, lidDownR: 0.28, dimpleL: 0.35, lipCornerPullL: 0.2, lipPress: 0.2, mouthSide: 0.15 }, 0, 0.05, -0.02, -0.1, 0),
  hope: D({ browInnerUpL: 0.65, browInnerUpR: 0.55, browOuterUpL: 0.35, browOuterUpR: 0.28, lidUpL: 0.25, lidUpR: 0.2, lipCornerPullL: 0.35, lipCornerPullR: 0.28, cheekRaiseL: 0.2, cheekRaiseR: 0.15 }, -0.02, 0.06, 0.06, 0.1, 1),
  // making a case: the brows lifted and level, the eyes open, the mouth easy
  engaged: D({ browOuterUpL: 0.45, browOuterUpR: 0.32, browInnerUpL: 0.25, browInnerUpR: 0.18, lidUpL: 0.12, lidUpR: 0.1, lipCornerPullL: 0.15, lipCornerPullR: 0.1 }, -0.01, 0.04, 0.05, 0, 0),
  // working it out: the brows together, one a little up, the lips pressed and aside
  thinking: D({ browDownL: 0.35, browDownR: 0.45, browInnerUpL: 0.3, browOuterUpL: 0.25, squintR: 0.2, lipPress: 0.35, mouthSide: -0.2, chinRaise: 0.2 }, 0.02, -0.05, -0.02, 0, 0),
};

/**
 * a tag's attitude: every row that matches, in this order; the first is the attitude, the second colours it (EXPRESS.second
 * of it on top: "a sad little laugh" is grief with a smile's corners, "quiet, haunted, tender" fear softened). The strong
 * and the specific come before the plain ("nervous laugh" is a wince before it is a laugh, "quiet" only when nothing else is)
 */
const TAG_ATTITUDE: [RegExp, AttitudeName][] = [
  [/close to tears|tears|grief|sorrow|\bsad|defeated|voice (catching|cracking)|heartbr|\bhurt|ashamed|\blost\b|wistful/, 'grief'],
  [/plead|begging|desperate|bargaining|grasping|clutching/, 'plead'],
  [/stunned|shock|startl|gasp|thrown|baffled|incredulous|caught/, 'surprise'],
  [/mock-|over-the-top|spooky|movie-trailer|game-show|eerie/, 'mock'],
  [/nervous laugh|deflect|sheepish|falter|awkward|half-laugh|wincing|uncomfortable|backing off|weak joke|shaky laugh|weak smile|rueful/, 'wince'],
  [/frighten|scared|afraid|dread|horrif|panic|haunt|terrif|shaken|creeped|unnerved/, 'afraid'],
  [/urgent|pressing|insist|demand|emphatic|fired up|passionate|pouncing|voice rising|talking fast/, 'urgent'],
  [/uneasy|unsettled|wary|warily|doubtful|unsure|reluctant|a little nervous/, 'uneasy'],
  [/anx|nervous|worr|shaky|\btense|holding it together|voice tight|trying to stay steady|vulnerable|breathless/, 'worry'],
  [/frustrat|exasperat|groan|hesitant|impatient|grump|grumbl|gruff|restless|edgy|stubborn/, 'frustrated'],
  [/angr|furious|sharp|snap|fierce|hiss|bitter|cutting (him|her) off|suddenly loud/, 'angry'],
  [/scoff|skeptic|sceptic|unconvinc|defensive|sarcas|unimpressed|dismissive|pushing back|lawyerly|testing (him|her)|baiting/, 'sceptic'],
  [/triumph|gloat|problem solved|cocky/, 'triumph'],
  [/smug|pleased with|challeng|confident|like it's obvious|knowing\b|already knowing/, 'smug'],
  [/teas|playful|grin|mischie|half-joking|playing along|joke|breezy|light\b|lightly/, 'tease'],
  [/delight|excit|thrill|happy|proud|bright|cheer|beaming|relie|perking|warming to/, 'delight'],
  [/hope|rallying|quiet courage|determined|resolved/, 'hope'],
  [/tender|fond|loving|kind\b|moved|protective|reassur|warm/, 'tender'],
  [/concern|notic|the smile fading|worried for|trying to help|trying to understand|gentl|careful/, 'concern'],
  [/exhaust|weary|wearily|tired|yawn|sleepy|worn out|weak\b|weakly|a long sigh/, 'tired'],
  [/sighs|humouring|conceding|shrug|waving it off|settling back/, 'humour'],
  [/deadpan|flat|monotone|automatic|plain\b|factual/, 'deadpan'],
  [/\bdry|wry|a dry edge/, 'dry'],
  [/dead serious|serious|intense|firm|grave|certain|grim|stern|cold|heavy|final|intent\b|steadier/, 'serious'],
  [/thinking|thoughtful|considering|reasoning|realizing|searching|puzzled|curious|intrigued|remembering|checking|faraway/, 'thinking'],
  [/honest|earnest|sincere|simply|simple|open\b|fair/, 'earnest'],
  [/explain|storytelling|matter-of-fact|reasonable|clear|practical|engineer|brisk|building|picking up speed|casual|easy/, 'engaged'],
  [/laugh|amus|chuckl|smil(?!e fading)/, 'amused'],
  [/calm|pointed|even\b|steady|patient|unhurried|slow/, 'calm'],
  [/quiet|hush|whisper|murmur|barely|soft|low\b|mutter|almost to (him|her)self|keeping (his|her) voice down/, 'hushed'],
];

/** how a listener's face answers the speaker's attitude: [the answer when the listener's own mood isn't dark, when it is] (null: holds) */
const RESPOND: Record<AttitudeName, [AttitudeName | null, AttitudeName | null]> = {
  worry: ['concern', 'concern'], plead: ['concern', 'attentive'], afraid: ['concern', 'concern'], grief: ['concern', 'concern'], tired: ['attentive', null],
  deadpan: ['attentive', null], serious: ['attentive', 'attentive'], urgent: ['attentive', 'attentive'], angry: ['worry', 'worry'], frustrated: ['attentive', null],
  uneasy: ['attentive', null], delight: ['amused', null], tease: ['amused', null], smug: ['dry', null], mock: ['amused', null], surprise: ['attentive', null],
  concern: ['attentive', null], sceptic: ['attentive', null], wince: ['attentive', null], tender: ['tender', 'tender'], triumph: ['dry', null], calm: ['attentive', 'attentive'],
  hushed: ['attentive', 'attentive'], amused: ['amused', null], attentive: [null, null], humour: ['amused', null], earnest: ['attentive', 'attentive'], dry: ['amused', null],
  hope: ['attentive', null], engaged: ['attentive', null], thinking: ['attentive', null],
};

/** the channels that are the mouth's (the rest are the upper face's): under speech they play at the attitude's `talk` share */
const MOUTH_CH: ReadonlySet<string> = new Set(['jawOpen', 'jawFwd', 'jawSide', 'mouthClose', 'lipPress', 'lipPucker', 'lipFunnel', 'lipRollInU', 'lipRollInD', 'lipTuckD', 'upperLipRaiseL', 'upperLipRaiseR', 'lowerLipDepressL', 'lowerLipDepressR', 'mouthSide', 'lipCornerPullL', 'lipCornerPullR', 'lipCornerDepressL', 'lipCornerDepressR', 'lipStretchL', 'lipStretchR', 'dimpleL', 'dimpleR', 'chinRaise', 'cheekPuff']);
/** the mouth channels that only play with the mouth shut (never under speech) */
const SHUT_CH: ReadonlySet<string> = new Set(['jawOpen', 'lipFunnel', 'lipPress', 'mouthClose', 'chinRaise']);

/** an attitude's knit brows hold the eyes open: per unit of browDown past `from`, `up` of lidUp */
const BROW_OPEN = { from: 0.1, up: 0.4 };
/**
 * EYES_CALM: no attitude pops the eyes (the director, on the new head: "lids opened past rest show white all round the iris
 * and June stares like a doll"). An attitude's lidUp plays at `lidUp` of its sculpted size and never past `max` (a startle
 * `shock`: a sliver of white only on a real shock); the lift browInnerUp gives the upper lid (face.ts LIDS.worryOpen) is
 * taken back with `innerDown` of lidDown per unit of it, so worry and a plea are carried by the brows, the head and the
 * mouth, with the lower lids up a little (`low` of squint per unit of browInnerUp). And no attitude shuts them: its lidDown
 * plays at `lidDown` of its size, at most `downMax` with the inner brows' share (on the human head 0.47 of lidDown left
 * Felix slits through "Fine. Till nine.", 01 at 81.9-83.1, and grief's lids on a downward look shut June's eyes for 2 s
 * of "I'm not using her.", 16 at 34-36; at 0.22 a tired or deadpan listener still sat with the lids at half-mast, which on
 * this head's lid shells reads sleepy, 18 at 12, 13~ai-checks-ai at 5: a tired face is the brows', the head's and the shoulders')
 */
const EYES_CALM = { lidUp: 0.3, max: 0.08, shock: 0.18, innerDown: 0.1, low: 0.16, lidDown: 0.5, downMax: 0.13 };

/** a pose on the way: the face's channels, the head, the body, the feeling's sign and the speech share, all weighted */
export interface ExpressPose {
  ch: ChannelPose;
  head: { pitch: number; roll: number };
  body: { lean: number; shrug: number };
  /** how dark (0..1) and how bright (0..1) the attitude is, by weight */
  neg: number;
  pos: number;
  /** the weight of all of it (0: no attitude; 1: one fully on) */
  k: number;
  talk: number;
  /** the attitude's name at t (the latest key begun), for probes */
  name: string;
}
const zero = (): ExpressPose => ({ ch: {}, head: { pitch: 0, roll: 0 }, body: { lean: 0, shrug: 0 }, neg: 0, pos: 0, k: 0, talk: EXPRESS.talk, name: '' });

interface Key {
  /** the change begins (s) and takes `on` s */
  t: number;
  on: number;
  over: number;
  pose: ExpressPose;
}

/** a tag's attitudes: the first match, and the second at EXPRESS.second */
export function attitudesOf(tag: string): [AttitudeName, AttitudeName | null] | null {
  let s = tag.toLowerCase();
  let a: AttitudeName | null = null, b: AttitudeName | null = null;
  for (const [re, n] of TAG_ATTITUDE) {
    const m = re.exec(s);
    if (!m || n === a) continue;
    if (!a) {
      a = n;
      // (the words that named it are spent: the "nervous" of "nervous laugh, teasing" doesn't colour the wince with worry)
      const c0 = s.lastIndexOf(',', m.index) + 1, c1 = s.indexOf(',', m.index + m[0].length);
      s = s.slice(0, c0) + (c1 < 0 ? '' : s.slice(c1));
    } else { b = n; break; }
  }
  return a ? [a, b] : null;
}

/** the pose of an attitude (and its colouring one), × k */
function poseOf(names: [AttitudeName, AttitudeName | null], k: number): ExpressPose {
  const p = zero();
  const add = (n: AttitudeName, w: number) => {
    const A = ATTITUDES[n];
    for (const c in A.ch) p.ch[c as Channel] = (p.ch[c as Channel] ?? 0) + (A.ch[c as Channel] ?? 0) * w;
    p.head.pitch += A.head.pitch * w;
    p.head.roll += A.head.roll * w;
    p.body.lean += A.body.lean * w;
    p.body.shrug += A.body.shrug * w;
    if (A.val < 0) p.neg += w;
    if (A.val > 0) p.pos += w;
  };
  add(names[0], 1);
  if (names[1]) add(names[1], EXPRESS.second);
  // (no channel past EXPRESS.max: two attitudes that both lift the brows don't stack past the sculpt)
  let top = 0;
  for (const c in p.ch) top = Math.max(top, Math.abs(p.ch[c as Channel] ?? 0));
  const s = (top > EXPRESS.max ? EXPRESS.max / top : 1) * k;
  for (const c in p.ch) p.ch[c as Channel] = (p.ch[c as Channel] ?? 0) * s;
  p.head.pitch *= k; p.head.roll *= k; p.body.lean *= k; p.body.shrug *= k;
  p.neg = Math.min(1, p.neg) * k;
  p.pos = Math.min(1, p.pos) * k;
  p.k = k;
  p.talk = ATTITUDES[names[0]].talk ?? EXPRESS.talk;
  p.name = names[1] ? `${names[0]}+${names[1]}` : names[0];
  return p;
}

const mj = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (10 - 15 * x + 6 * x * x));

function mix(a: ExpressPose, b: ExpressPose, w: number): ExpressPose {
  const o = zero();
  for (const c in a.ch) o.ch[c as Channel] = (a.ch[c as Channel] ?? 0) * (1 - w);
  for (const c in b.ch) o.ch[c as Channel] = (o.ch[c as Channel] ?? 0) + (b.ch[c as Channel] ?? 0) * w;
  const l = (x: number, y: number) => x + (y - x) * w;
  o.head.pitch = l(a.head.pitch, b.head.pitch);
  o.head.roll = l(a.head.roll, b.head.roll);
  o.body.lean = l(a.body.lean, b.body.lean);
  o.body.shrug = l(a.body.shrug, b.body.shrug);
  // (the weights and the speech share don't overshoot)
  const wc = Math.min(1, Math.max(0, w));
  o.neg = a.neg + (b.neg - a.neg) * wc;
  o.pos = a.pos + (b.pos - a.pos) * wc;
  o.k = a.k + (b.k - a.k) * wc;
  o.talk = a.talk + (b.talk - a.talk) * wc;
  o.name = w > 0 ? b.name : a.name;
  return o;
}

/**
 * EYES_DOWN: an inward line (INWARD: grief, tired, hushed, worry, deadpan, frustrated, thinking) starts with the eyes down and
 * brings them up to the other inside it, as the reference's June does on "My job was making sure...": down `amp` rad (the
 * head `head` rad with them) from `lead` s before the line over `drop` s, up over `rise` s at `at` of the line (no sooner
 * than `min`, no later than `max` s in; a line under `short` s: on its first word), with a blink as they come up. Not a line
 * read off a page. `&toyoff=eyesdown`
 */
export const EYES_DOWN = { on: anim3On('eyesdown'), amp: 0.2, head: 0.05, lead: 0.5, drop: 0.3, rise: 0.22, at: 0.35, min: 0.55, max: 1.5, short: 1.3, blink: 0.2 };
const INWARD: ReadonlySet<AttitudeName> = new Set<AttitudeName>(['grief', 'tired', 'hushed', 'worry', 'deadpan', 'frustrated', 'thinking']);

interface Track {
  /** EYES_DOWN: the eyes down from t0, up at t1 */
  downs: { t0: number; t1: number }[];
  keys: Key[];
  /** each of the actor's own lines' first attitude (by the line's index), for probes */
  byLine: Map<number, string>;
}

function firstAttitude(l: TimedDialogue): [AttitudeName, AttitudeName | null] | null {
  for (const tt of l.tagTimes ?? []) {
    const a = attitudesOf(tt.tag);
    if (a) return a;
  }
  for (const tag of l.tags) {
    const a = attitudesOf(tag);
    if (a) return a;
  }
  return null;
}

function buildTrack(scene: SceneInfo, id: string): Track {
  const E = EXPRESS;
  const lines = scene.timing.lines;
  const raw: Key[] = [];
  const downs: { t0: number; t1: number }[] = [];
  const byLine = new Map<number, string>();
  const onOf = (n: AttitudeName) => ATTITUDES[n].on ?? 0.42;
  /** the actor's own attitude in force (the last tag of their last line), for RESPOND's dark-mood test and the rest */
  let own: [AttitudeName, AttitudeName | null] | null = null;
  // (ENTER: an actor comes into the scene already in the mood of their first line, at `rest` of it: June walks in with her
  // box exhausted, not smiling back at Felix's good news, 01 at 1-5; the reference's June comes through the door worried)
  {
    const mine = lines.find((l) => l.speaker === id);
    const a = mine ? firstAttitude(mine) : null;
    if (a) {
      raw.push({ t: -1, on: 0.3, over: 0, pose: poseOf(a, E.rest) });
      own = a;
    }
  }
  for (let li = 0; li < lines.length; li++) {
    const l = lines[li];
    if (l.speaker === id) {
      // SPEAKING: a key per tag that names an attitude
      const tts = (l.tagTimes?.length ? l.tagTimes : l.tags.map((tag) => ({ tag, t0: l.t0 }))).slice().sort((a, b) => a.t0 - b.t0);
      let first = true;
      for (const tt of tts) {
        const a = attitudesOf(tt.tag);
        if (!a) continue;
        // (a tag of the line's opening is the line's thought: it leads the line; a later one leads its own word)
        const t = first ? Math.min(l.t0, tt.t0) - E.lead : Math.max(l.t0, tt.t0) - E.tagLead;
        raw.push({ t, on: onOf(a[0]), over: E.over, pose: poseOf(a, 1) });
        if (first) {
          byLine.set(l.i, a[1] ? `${a[0]}+${a[1]}` : a[0]);
          if (INWARD.has(a[0]) && !l.tags.some((g) => /\bread/.test(g))) {
            const G = EYES_DOWN, dur = l.t1 - l.t0;
            downs.push({ t0: l.t0 - G.lead, t1: l.t0 + (dur < G.short ? 0.05 : Math.min(G.max, Math.max(G.min, dur * G.at))) });
          }
        }
        first = false;
        own = a;
      }
      // (after the line the feeling stays, eased back to `rest` of itself)
      if (own) raw.push({ t: l.t1 + E.restAt, on: E.restEase, over: 0, pose: poseOf(own, E.rest) });
      continue;
    }
    // LISTENING to l
    const sp = firstAttitude(l);
    const dark = !!own && ATTITUDES[own[0]].val < 0;
    const next = lines[li + 1];
    const mineNext = next && next.speaker === id && next.t0 - l.t1 < E.preGap ? firstAttitude(next) : null;
    const preT = Math.max(l.t1 - E.pre, l.t0 + (l.t1 - l.t0) * 0.5);
    if (sp) {
      const r = RESPOND[sp[0]][dark ? 1 : 0];
      const tR = l.t0 + E.react;
      // (only if it can be held: a reaction that the reply's thought would cut off after a moment is left out)
      const until = mineNext ? preT : l.t1;
      if (r && until - tR >= E.minHold) raw.push({ t: tR, on: E.reactEase, over: E.over * 0.5, pose: poseOf([r, null], E.respK) });
    }
    if (mineNext) raw.push({ t: preT, on: E.preEase, over: 0, pose: poseOf(mineNext, E.preK) });
  }
  raw.sort((a, b) => a.t - b.t);
  // (minHold: a key that the next one would begin to replace within `minHold` s is dropped, unless it's a startle or the
  // next is the same attitude growing)
  const keys: Key[] = [];
  for (let i = 0; i < raw.length; i++) {
    const k = raw[i], n = raw[i + 1];
    if (n && n.t - k.t < E.minHold && k.on > 0.2 && n.pose.name !== k.pose.name) continue;
    keys.push(k);
  }
  return { keys, byLine, downs };
}

const TRACKS = new WeakMap<SceneInfo, Map<string, Track>>();
function trackOf(scene: SceneInfo, id: string): Track {
  let m = TRACKS.get(scene);
  if (!m) TRACKS.set(scene, (m = new Map()));
  let t = m.get(id);
  if (!t) m.set(id, (t = buildTrack(scene, id)));
  return t;
}

const seedOf = (id: string) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 9973;

/** the attitude at t: the fold of the actor's keys, each easing what came before toward its own pose with a small overshoot */
export function expressAt(scene: SceneInfo, id: string, t: number): ExpressPose {
  if (!EXPRESS.on) return zero();
  const { keys } = trackOf(scene, id);
  let p = zero();
  for (const k of keys) {
    if (k.t > t) break;
    const x = t - k.t;
    let w = mj(x / k.on);
    // (the overshoot: past the pose as it arrives, settled over `settle`)
    if (k.over > 0) {
      const u = (x - 0.55 * k.on) / (0.45 * k.on + EXPRESS.settle);
      if (u > 0 && u < 1) w += k.over * Math.sin(Math.PI * u) ** 2;
    }
    p = w >= 1 && k.over <= 0 ? k.pose : mix(p, k.pose, w);
  }
  // (a moving hold: the pose breathes a little in size)
  if (p.k > 0) {
    const b = 1 + EXPRESS.breathe.amp * Math.sin((2 * Math.PI * t) / EXPRESS.breathe.period + seedOf(id));
    if (b !== 1) {
      const o = zero();
      for (const c in p.ch) o.ch[c as Channel] = (p.ch[c as Channel] ?? 0) * b;
      o.head = { pitch: p.head.pitch * b, roll: p.head.roll * b };
      o.body = { ...p.body };
      o.neg = p.neg; o.pos = p.pos; o.k = p.k; o.talk = p.talk; o.name = p.name;
      p = o;
    }
  }
  return p;
}

/**
 * the attitude's channels for the face at t: the upper face whole, the mouth's by how much the mouth is free (`shut` 0..1: 1
 * between words) and the speech share while speaking (`speaking` 0..1), all less through a laugh (`laugh` 0..1)
 */
export function expressFace(p: ExpressPose, speaking: number, shut: number, laugh: number): ChannelPose {
  const o: ChannelPose = {};
  const kL = 1 - EXPRESS.laughCut * laugh;
  for (const c in p.ch) {
    const v = p.ch[c as Channel] ?? 0;
    if (v === 0) continue;
    let k = kL;
    if (SHUT_CH.has(c)) k *= shut * (1 - speaking);
    else if (MOUTH_CH.has(c)) k *= 1 - (1 - p.talk) * speaking;
    o[c as Channel] = v * k;
  }
  // (the brows' knit lowers the upper lid with it (face.ts LIDS.browLid): each unit of browDown past `from` lifts the lid
  // `up` against it, as perform.ts BROW_LID does for the old brows; without it "Don't use Ada." read sleepy, 16 at 29.5)
  for (const s of ['L', 'R'] as const) {
    // (EYES_CALM: the lids' own widening small and capped, the inner brows' lift of the lid taken back, the lower lid up)
    const up = Math.min(p.name.startsWith('surprise') ? EYES_CALM.shock : EYES_CALM.max, (o[`lidUp${s}`] ?? 0) * EYES_CALM.lidUp);
    const inner = o[`browInnerUp${s}`] ?? 0;
    const d = o[`browDown${s}`] ?? 0;
    o[`lidUp${s}`] = up + (d > BROW_OPEN.from ? BROW_OPEN.up * (d - BROW_OPEN.from) : 0);
    const down = Math.min(EYES_CALM.downMax, (o[`lidDown${s}`] ?? 0) * EYES_CALM.lidDown + EYES_CALM.innerDown * inner);
    if (down > 0) o[`lidDown${s}`] = down;
    if (inner > 0) o[`squint${s}`] = (o[`squint${s}`] ?? 0) + EYES_CALM.low * inner;
  }
  return o;
}

/** EYES_DOWN at t: how far down the eyes are (rad), the head with them (rad), and the blink as they come up (0..1) */
export function expressGaze(scene: SceneInfo, id: string, t: number): { down: number; pitch: number; blink: number } {
  const o = { down: 0, pitch: 0, blink: 0 };
  if (!EXPRESS.on || !EYES_DOWN.on) return o;
  const G = EYES_DOWN;
  for (const d of trackOf(scene, id).downs) {
    if (t < d.t0 || t > d.t1 + G.rise + G.blink) continue;
    const k = mj((t - d.t0) / G.drop) * (1 - mj((t - d.t1) / G.rise));
    o.down = Math.max(o.down, G.amp * k);
    o.pitch = Math.max(o.pitch, G.head * k);
    const x = (t - (d.t1 - 0.04)) / G.blink;
    if (x > 0 && x < 1) o.blink = Math.max(o.blink, Math.sin(Math.PI * x) ** 2);
  }
  return o;
}

/**
 * CHANGE_BLINK: a blink marks a change of attitude (a listener's reaction, a new tag inside a line), `at` of the way into
 * its ease, where the acting's own blinks leave none within `clear` s (perform.ts checks): the eyes shut on the old
 * thought and open on the new one. Not a startle (the eyes stay open) and not the same attitude growing. `&toyoff=changeblink`
 */
export const CHANGE_BLINK = { on: anim3On('changeblink'), at: 0.3, clear: 1.1 };
/** the times of an actor's attitude changes that want a blink (CHANGE_BLINK) */
export function expressChanges(scene: SceneInfo, id: string): number[] {
  if (!EXPRESS.on || !CHANGE_BLINK.on) return [];
  const { keys } = trackOf(scene, id);
  const out: number[] = [];
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (k.t <= 0 || k.on <= 0.2) continue;
    if (keys[i - 1].pose.name.split('+')[0] === k.pose.name.split('+')[0]) continue;
    out.push(k.t + CHANGE_BLINK.at * k.on);
  }
  return out;
}

/** for probes and the note: every key of an actor (time, ease, attitude, weight) */
export function expressKeys(scene: SceneInfo, id: string) {
  return trackOf(scene, id).keys.map((k) => ({ t: +k.t.toFixed(2), on: k.on, name: k.pose.name, k: k.pose.k }));
}
