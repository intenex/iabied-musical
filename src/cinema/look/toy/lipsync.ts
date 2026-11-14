import type { SceneInfo } from '../../../show/stage/look.ts';
import type { TimedDialogue } from '../../../show/types.ts';
import { VISEME_CH, lipsOn, type Channel, type ChannelPose, type VisemeCh } from './face-rig.ts';
import { wordStress } from './acting.ts';
import { SPEECH_ALIGN } from '../../../show/speech-align.ts';
import { CMU_LEXICON } from '../../../show/cmu-lexicon.ts';
import { anim2On } from './anim.ts';

/**
 * DESIGNER TOY · LIP-SYNC on the face rig's channels (face-rig.ts), from the voice's character timings. Built once per
 * scene and actor, looked up purely in t.
 *
 * The jaw and the lips are two tracks, as an animator keys them:
 *   - the JAW opens once per syllable, to its vowel's height (JAW_OF: an "ah" the widest, an "ee" or "oo" the least)
 *     times the word's weight (a stressed word bigger, a function word smaller, a quiet line smaller: GAIN), rising from
 *     the syllable's first consonant and falling to the next; within a word it never shuts (JAW.floor); at a phrase's end
 *     it settles over JAW.settle instead of snapping shut;
 *   - the LIPS take each sound's shape from VISEME_CH (less its jaw: the jaw is the track above): the lips shut and
 *     pressed on M/B/P (held at least LIPS.closeMin), the lower lip tucked on F/V, the pucker on OO/W, the funnel on O and
 *     SH/CH, the tongue up on L/T/D/N and out on TH, the teeth on S and E.
 * Everything leads its sound by LEAD (the eye reads a shape a frame or two before the ear hears it). Spelled letters
 * ("AI") are said as their names (LETTER_NAMES). Silence is rest.
 */

// ------------------------------------------------------------------ tunables
/** shapes lead their sound by this (s): the jaw, the lips, a closure */
// (close 0.045, its rise LIPS.closeRise: at 0.06 and 0.045 the B of "job" shut the lips 0.1 s before the sound, the open
// vowel showed for one frame and "job" read as a slit, critic r10 at 01 40.13-40.30)
// (fv 0.065: an F before a vowel, "fix", "from", showed its bite for a frame or two and barely read, critic r13 at 19 52.98
// and 53.32; it leads its sound a frame more)
// (th 0.02 and TH_RISE, run 8: a TH's tongue tip out between the teeth at the lips' lead and rise, 0.13 s ahead, poked out
// for 5 frames in the silence before "The" (01 31.47-31.63, June, voice from 31.65): it read as licking her lips, review r11)
// (th 0.01 with TH_RISE 0.06, run 8 window 3: at 0.02 / 0.04 (1.2 frames) the tongue could go 0.02 -> 0.98 between two frames,
// a pop where the jaw stays low ("with", "both"); now two frames out, full a hair before the sound. (Its end stays at
// LEAD.th: the code review r12's item 3 ends it with LEAD.lips, 0.04 s sooner, but TONGUE_OUT_JAW already draws it back
// into the vowel, and the sooner end let an F's tucked lip under it back for a frame, "give them" 03~look-inside 11.07))
const LEAD = { jaw: 0.04, lips: 0.05, close: 0.045, fv: 0.065, th: 0.01 };
/**
 * STUDIO (L0, pixar-lips r1; docs/research/lipsync-pro.md §3 L0, its table): constants set from the medians of 15 dialogue
 * close-ups of studio trailers measured frame by frame against their sound (tools/toyface/refmouth.py). The whole lip-sync
 * plays `lead` s earlier (lipsyncAt): the studios' mouths reach a stressed vowel's opening 1.9 frames (24 fps) before its
 * loudest moment and shut an M/B/P 2.3 frames before its closure, a real face's (live action) on it; ours peaked on it
 * (tools/toyface/mouthpeak.mts: the open hold's middle 7 ms after the voice's peak) and shut 1.2 frames ahead. One frame at
 * 30 fps: every key moves together, so no shape meets another differently, and the picture stays inside the ~125 ms a
 * viewer accepts it early. And ACCENTS (L1) back half way (the studios' unstressed syllables and small words open about
 * half a stressed one, ours were 0.41-0.46 of it), CORNERS' neutral and warm phrases nearer even (the studios' talking
 * mouths are lopsided only in a wry attitude, and never switch side), ANTICIPATE's rise 0.12 (the first move after a
 * silence where it was with the lead) and SOFT_RAMPS 0.10/0.11 (the studios' vowels open and close over 2 frames, 83 ms).
 * `&toyoff=studio` plays the values before
 */
const STUDIO = { on: lipsOn('studio'), lead: 0.033 };
{
  // (look-dev: `&toystudiolead=s` (node: TOY_STUDIOLEAD) sets the lead; 0 for the probes that read lipsyncAt against the keys'
  // own times, lipKeysOf, which the lead doesn't move: tools/toyface/vowelvis.mts, shut.mts)
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toystudiolead') : (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.TOY_STUDIOLEAD;
  if (q && Number.isFinite(parseFloat(q))) STUDIO.lead = parseFloat(q);
}
/** a TH's tongue comes out over this (s) to its key, with the sound, not LIPS.rise ahead of it */
const TH_RISE = 0.06;
/** a TH's tongue (tongueOut) draws back by `by` as the jaw opens from `from` to `to` (jawOpen): a th is the tip between nearly
 *  closed teeth; with the jaw opening for the vowel under it the whole tongue lay out in the open mouth, 0.8 of it at jaw
 *  0.35-0.42, "The" 01 31.57-31.67, as if licking the lips (review r11; TONGUE_JAW does the same for tongueUp) */
const TONGUE_OUT_JAW = { on: true, from: 0.12, to: 0.32, by: 0.85 };
/** look-dev: `&toythjaw=0` off */
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('toythjaw') === '0') TONGUE_OUT_JAW.on = false;
/** the jaw's height for each vowel (jawOpen at gain 1) */
// (raised from a 0.9, o 0.74, e 0.56, i 0.4, u 0.38: the critics' "years" a slit, "Fine." the chin barely moving, r6)
// (aw: the short o of "job", AW)
const JAW_OF: Record<string, number> = { a: 0.95, o: 0.8, aw: 0.75, e: 0.66, i: 0.5, u: 0.45, y: 0.5 };
/** the jaw: never under `floor` inside a word, at most `max`; it rises over at least `rise` s and falls over at least
 *  `fall` s; at a phrase's end (a pause past `pause` s) it settles over `settle` s */
// (rise 0.08, fall 0.09, run 5: at 0.06 and 0.07 the jaw jumped 0.6-0.9 in a frame at 30 fps on the hard syllables, "table",
// "about", "options"; a jaw takes about 0.1 s to open, the user: "shapes blending into the next sound, never snapping")
// (`sag`: a held vowel's jaw eases back this much of its height by the vowel's end (over the vowel and `sagTail` s more):
// held dead still for 6-8 frames ("AI" at 01 41.37-41.57) it read as a mouth set open, not one saying a vowel)
const JAW = { floor: 0.1, max: 1.0, rise: 0.08, fall: 0.09, settle: 0.2, pause: 0.22, sag: 0.14, sagTail: 0.12 };
/**
 * JAW_CEIL: a syllable's jaw eases toward a ceiling by the line's mood instead of clipping at JAW.max: linear up to `knee`,
 * then K + (C - K)(1 - e^(-(J - K)/(C - K))) for the mood's ceiling C (`base`, `quiet`, `hushed`; an intense line's is
 * JAW.max as before). (Review r9: quiet lines opened as wide as shouts, "stack" 13~ai-checks-ai 17.9, "traps" 06~learn-values
 * 17.1, "Honestly" 16~the-number 2.7, "wants"/"can't" 07 26.6/27.7, "thermostat" 04 8.2: a stressed A, 0.85 x content x
 * stress, hit 1.0 in any mood; 20% of the words in untagged lines opened to 0.9+, 29% of an intense line's, 9% of a quiet
 * line's, tools/toyface/jawpeaks.mts.) `&toyjawceil=0` off, `&toyjawceil=knee,base,quiet,hushed` for look-dev
 */
const JAW_CEIL = { knee: 0.55, base: 0.85, quiet: 0.72, hushed: 0.68, on: true };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyjawceil') : null;
  // (each field only where it parses: "0.5" alone or "0.0" left base/quiet/hushed undefined and the jaw NaN, code review r12)
  if (q === '0') JAW_CEIL.on = false;
  else if (q) {
    const v = q.split(',').map(Number), keys = ['knee', 'base', 'quiet', 'hushed'] as const;
    keys.forEach((k, i) => {
      if (Number.isFinite(v[i])) JAW_CEIL[k] = v[i];
    });
  }
}
/**
 * INTENSE_CEIL (r3, r3-lips): in an excited, angry or urgent line a stressed open vowel reached JAW.max, a mouth as tall as it
 * is wide ("Stock options" 01 18.27-18.53: 0.94 then 0.99, two gapes in a row); the reference's widest mouths, on its most
 * stressed words, are about half as tall as wide (our jaw 0.8-0.85). The jaw eases toward JAW.max from JAW_CEIL.knee (1.0 asks
 * 0.83, GAIN.max's 1.3 asks 0.91). `&toyoff=intenseceil` off (read when a track is built: on3 is defined further down)
 */
const intenseCeilOn = () => lipsOn('intenseceil') && lipsOn('lipsr2') && lipsOn('lipsr3');
/** a syllable's jaw under its mood's ceiling (JAW_CEIL; `tg` the line's tag gain at the word, tagGain) */
function ceilJaw(J: number, tg: number) {
  const C = !JAW_CEIL.on || tg >= GAIN.intense ? JAW.max : tg >= GAIN.base ? JAW_CEIL.base : tg >= GAIN.quiet ? JAW_CEIL.quiet : JAW_CEIL.hushed;
  const K = JAW_CEIL.knee;
  // (INTENSE_CEIL, r3: an intense line's jaw eases toward JAW.max as the other moods' do toward theirs, instead of reaching it)
  if (JAW_CEIL.on && tg >= GAIN.intense && J > K && intenseCeilOn()) return K + (JAW.max - K) * (1 - Math.exp(-(J - K) / (JAW.max - K)));
  if (C >= JAW.max || J <= K) return Math.min(JAW.max, J);
  return K + (C - K) * (1 - Math.exp(-(J - K) / (C - K)));
}
/** the lips' shapes rise over `rise` s and fall over `fall` s; a closure holds at least `closeMin` s, F/V's bite `fvMin` */
// (closeMin 0.085, two frames at 24 fps: at 0.07 a closure under a jaw still open read as an open mouth, critic r9)
// (rise 0.08, closeRise 0.06, fall 0.09, run 5: at 0.045, 0.035 and 0.06 a pucker went 0.1 -> 1.3 and a closure 0 -> 1 in one frame
// at 30 fps, 2800 times over the show; the shape forming over 2-3 frames before its sound is the lips' coarticulation, the user:
// "shapes blending into the next sound, never snapping", "lips leading the sound")
// (`minRise`: the least a closure or F/V forms over when the vowel before it is short, VOWEL_ROOM)
const LIPS = { rise: 0.08, closeRise: 0.06, minRise: 0.035, fall: 0.09, closeMin: 0.085, fvMin: 0.12, settle: 0.16 };
/**
 * M/B/P's closure (CLOSE): while the lips are shut the jaw comes up to at most `jaw` (jawOpen; as F/V's), and the shapes
 * that part the lips (the funnel, the lips raised and lowered off the teeth, the tongue) give way by `part` of the
 * closure. With the jaw left at the vowels' height and the funnel of a rounded vowel spread over it, the mouth stood open
 * with the teeth showing on the B of "job" (01 40.30), "being" (16 45.67) and the P of "predict" (01 91.05, critic r9)
 */
// (`ant`, `antT`, run 6: the jaw lowers toward the next vowel in the closure's last `antT` s, up to `ant` of the way, the lips held
// shut over it (face-rig's lipJaw x (1 - mouthClose)): released from 0.06 the jaw jumped to the vowel's 0.8-0.9 in one frame at
// 30 fps after "part", "password", "product", "Mine" (171 times in the show), a chin that snapped)
// (`lagT`, the closing side: the lips meet with the chin still `ant` of the way down and it comes up over `lagT` s: shut from the
// vowel's 0.9 in one frame, the jaw dropped 0.85 in 1/30 s on "have", "job,", "survive", "Primes:")
const CLOSE = { jaw: 0.06, part: 1, ant: 0.35, antT: 0.05, lagT: 0.04 };
const CLOSE_PARTS: Channel[] = ['lipFunnel', 'upperLipRaiseL', 'upperLipRaiseR', 'lowerLipDepressL', 'lowerLipDepressR', 'tongueUp', 'tongueOut'];
/**
 * the rounded shapes (OO, O, W, R, SH/CH) spread into the sounds round them, as lips round ahead of the sound and hold it
 * (coarticulation): their keys start ROUND.lead s earlier and end ROUND.lag s later, at least ROUND.min s long; F/V's
 * bite holds at least LIPS.fvMin (critic r6: "sure", "we're", "future", "her", "Three" all one horizontal slot; no F/V);
 * rounded, the jaw opens `jaw` less (lipPucker + half the funnel)
 */
/** the most the jaw opens while F/V's lower lip is under the upper teeth (jawOpen) */
const FV_JAW = 0.1;
/**
 * an alveolar (t, d, n, s, z) brings the jaw down to at most `jaw` (jawOpen) over its key: `pre` of the way before a vowel
 * ("Ten", "not"), `post` after the word's last vowel ("was", "knows": a full closure there ate the short vowel before it)
 */
const ALV = { jaw: 0.14, pre: 0.85, post: 0.5 };
/**
 * the vowel's room between a closure or F/V and its neighbours (VOWEL_ROOM; natural speech, run 4): a closure's or F/V's
 * minimum hold (LIPS.closeMin, fvMin) runs at most `hold` of the way into the vowel after it, and its lead starts no earlier
 * than `lead` of the way through the vowel before it (F/V only; a closure keeps its lead and stays shut `closeFloor` s). Held whole, the F and the V of "five" covered its vowel, the B and the
 * P of "people" theirs, and "for", "me", "be" said no vowel at all (14 11.58, 02 21.70, 01 15.78)
 */
// (`open`, `short`, `release`, run 5: a vowel under `short` s (lead to end) between an F/V or a closure and the next keeps an
// open window of `open` s: the closure or F/V after it starts forming no earlier than `open` into it (moved later, never past
// its own sound), and the one before it lets go over `release` s and holds none of the way into it. Fast words, "from" (an F
// into an M, 01~why-quit 2.24), "of me", "give", "them", went from the F's or the closure's shape straight into the next with
// no opening at all: a real mouth still drops the jaw a little on them)
// (closeFloor 0.055, run 6: at 0.05 a closure with a quick rise read shut for one frame at 30 fps at some phases, "me" 05 31.52,
// 09 7.22, "making" 08 18.50; >= 0.054 keeps its lips shut 2/30 s with any rise and release; tools/toyface/shut.mts 2 -> 0)
const VOWEL_ROOM = { hold: 0.3, lead: 0.6, closeFloor: 0.055, open: 0.06, short: 0.09, release: 0.07, shutMoved: 0.075 };
/**
 * a vowel after a closure is said once the lips part (AFTER_CLOSE, run 5): its jaw and its lips' shape run on to `show` s
 * past the closure's release (the hold's end + `part` of its fall), up to the next sound's key or `max` s more. A closure
 * holds at least LIPS.closeMin, and the aligner gives a short vowel a few hundredths ("me" 0.026 s at 01 87.03), so the
 * vowel's jaw peaked and fell behind the shut lips: "Give me a date" opened 0.24 with no "ee" on its lips, "remember" 0.08
 * between its M's, "position", "happen", "hoping" a third of their jaw. A closure into a vowel lets go over `rel` s (lips part
 * quickly, as they do on a B or a P: over LIPS.fall's 0.09 the opening came over the short vowel's whole time, "back" 0.38 of
 * its 0.92); the vowel may run `into` s into the next sound's key. With them (tools/toyface/vowelvis.mts, every syllable of the
 * show): vowels seen at under half their jaw 218 -> 117, open ones 148 -> 90 (with ALV_ROOM, ROUND.room and RHOTIC)
 */
/**
 * a vowel between a closure and a t/d/n/s/z is seen (ALV_SEE, run 5): the alveolar's clamp on the jaw starts closing no earlier
 * than this (s) after the lips part, and is whole `ALV_SEE_RISE` s later (moved later within its own key, never past it). The
 * B's release and the D's clamp overlapped, so "-body" (B-ah-D, ~20 words), "better", "Nobody" said no vowel: the jaw rose
 * shut behind the parting lips (01 44.63). Vowels seen at under half their jaw (vowelvis.mts) 81 -> 48, open ones 61 -> 33;
 * the closures all still shut; one-frame jaw changes over 0.5 348 -> 368 of 41,600 speech frames (the vowel now opens, then
 * shuts on its D)
 */
const ALV_SEE = 0.025;
const ALV_SEE_RISE = 0.06;
const AFTER_CLOSE = { show: 0.05, part: 0.5, max: 0.08, rel: 0.06, into: 0.03 };
/**
 * A VOWEL BETWEEN TWO CLAMPS (BETWEEN, run 6): a closure released into a vowel that runs straight into another closure, an F/V
 * or a t/d/n/s/z ("remember" M-e-M, "maybe" M-ay-B, "nobody" B-ah-D, "better", "company", "found"). Each consonant's holds and
 * leads were sized alone, so the first closure stayed shut (LIPS.closeMin, VOWEL_ROOM.shutMoved) until the next one was
 * already forming, and the vowel between was never seen: "Remember" (10 64.73) one shut mouth over 5 frames, its "MEM" at
 * 0.14 of its jaw. When the lips would part less than `gap` s (half-open to the next clamp starting) before the next clamp:
 * the closure lets go over `rel` s and holds no longer than it must (down to `hold` s shut: with the rise and the release its
 * lips read shut >= 2/30 s, two frames at 30 fps at any phase); a closure or F/V after the vowel then forms over `rise` s,
 * moved later up to `lead` s before its own sound (less of the lead every shape has) and kept shut `hold` s from there. An F/V
 * before the vowel lets go over `fvRel` and holds down to `fvHold` ("Galvanic", "found", "faster"), and an alveolar after it
 * clamps ALV_SEE after the bite lets go. `weakFirst`: a closure after an unstressed vowel keeps its lead when a stressed vowel
 * follows (VOWEL_ROOM.open gives the "re" of "remember" no room at the "MEM"'s cost). With SOUND_W.weak (tools/toyface:
 * vowelvis.mts, shut.mts, closures.mts, snaps.mts): vowels seen at under half their jaw 48 -> 28, under 0.7 222 -> 178 (open
 * ones 33 -> 20, 138 -> 99), on the 30 fps frames 60 -> 42; closures shut one frame 1 -> 1 (none never); the jaw's turns 5.42
 * -> 5.43 a second (no chatter); "Remember" (10 64.60-64.73) now shut, shut, open, open, shut (was five frames shut)
 */
const BETWEEN = { gap: 0.05, hold: 0.058, rel: 0.04, rise: 0.03, lead: 0.01, fvHold: 0.07, fvRel: 0.05, weakFirst: true };
/** `&toyminvoice=0` (TOY_MINVOICE=0) off */
function TOY_MINVOICE() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyminvoice') : (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.TOY_MINVOICE;
  return q === '0' ? Infinity : 0.04;
}
/** the clean voice's first vowel start in a word's fit (SPEECH_ALIGN's code 1000 + a letter index), if it has one */
function fitVowelStart(fit?: number[]) {
  let v = Infinity;
  if (fit) for (let q = 0; q + 1 < fit.length; q++) if (fit[q] >= 1000 && fit[q] < 2000 && Number.isInteger(fit[q])) v = Math.min(v, fit[q + 1]);
  return v;
}
/**
 * a word the voice's timing squeezes (MIN_WORD): the first word after a pause often gets 10-30 ms ("And" 0.02 s at 01 46.90,
 * "Three" 0.012 s at 19 51.28, "But", "Give", "Now"; 110 words in the show) while the voice starts it 0.1-0.2 s earlier, and the
 * mouth said it in one frame. A word shorter than `base` + `perLetter` × its letters (at most `max`) starts earlier, into the
 * pause, no closer than `gap` to the word before (the first word of a line: no earlier than `lineLead` before the line), its
 * letters spread over the longer span; its end stays
 */
// (`join`, run 6: squeezed words closer than this to each other are a run, stretched together: the second of "How does",
// "So is", "Then they", "Not the", "Even if" stayed squeezed behind the first, 38 runs in the show)
// (`voice`, run 8: where the clean voice's fit (SPEECH_ALIGN) gives the word's first vowel, the word starts no earlier than
// `voice` s per letter before it: "Good" (18 22.60, 80 ms, its vowel at 22.62 in the voice) was stretched back to 22.51, and the
// jaw opened under the oo's rounding in the silence, a dark keyhole 5-6 frames before the voice, review-r12-c)
const MIN_WORD = { base: 0.03, perLetter: 0.035, max: 0.22, gap: 0.06, lineLead: 0.1, join: 0.06, voice: TOY_MINVOICE() };
/**
 * a B or a P after a short gap (STOP_GAP, run 5): the aligner leaves the stop's closure, a silence, out of the word, so a word
 * starting with one began after a gap of a few hundredths ("a better guess", 03 33.20-33.28; "Give me", "go back"): the gap is
 * its closure. When the word before it (in the line) ends less than `max` s before it, its B or P starts `keep` s after that
 * word's end, and the lips shut in the gap and part on time for the vowel (were shut over most of "better"'s "e")
 */
const STOP_GAP = { max: 0.15, keep: 0.01 };
/** a W before a vowel holds its pucker this long (s) into the word before the jaw drops into the vowel */
const W_HOLD = 0.05;
/**
 * tongueUp gives way by `by` as the jaw opens from `from` to `to` (jawOpen), the jaw read `spoken` of the way from the posed
 * jaw to the spoken one (before the F/V, alveolar, rounding and closure clamps; it never snaps): read on the posed jaw, an
 * alveolar's late, fast closure (ALV: 0.34 -> 0.19 in 0.03 s) opened the gate 0.2 -> 0.86 and the whole tongue swung up to
 * the teeth and back inside a frame (tongueUp 0.15 -> 0.98 -> 0.2 in 0.07 s, "enough" 18 22.77), drawn by the shutter's
 * sub-frames as a fan of streaks and, at its peak, a flat card over the opening (also 03~look-inside 13.73-14.23, 19 44.33;
 * review r12). And it waits for a closing jaw: the gate reads the more open of the jaw now and `lag` s ago, so a word's last
 * t/d/n/l rises behind teeth already shut, not in the closing opening (the t of "next" 03~look-inside 13.90: up 0.13 -> 0.96
 * in 0.025 s as the jaw fell). `&toytonguejaw=k[,lag]` sets `spoken` (0: the posed jaw, as before) and `lag` (0: none)
 */
const TONGUE_JAW = { from: 0.12, to: 0.4, by: 0.9, spoken: 1, lag: 0.04 };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('toytonguejaw') !== null) {
  const [k, lag] = new URLSearchParams(location.search).get('toytonguejaw')!.split(',').map(Number);
  TONGUE_JAW.spoken = k;
  if (Number.isFinite(lag)) TONGUE_JAW.lag = lag;
}
/** how much of F/V's tucked lip a TH's tongue takes away, per unit of tongueOut */
const TH_OVER_FV = 1.4;
/** while F/V's lip is under the teeth, these channels from the sounds round it give way by `by` of the bite */
const FV_OVER = { by: 0.85, chans: ['lipPucker', 'lipFunnel', 'lowerLipDepressL', 'lowerLipDepressR', 'lipCornerPullL', 'lipCornerPullR'] as Channel[], half: ['lipStretchL', 'lipStretchR'] as Channel[] };
/**
 * FV_W: an F/V whose bite would still hold when the W after it ("if we", "of one", "have one") should round: the two share
 * the span from the F's key to the W's end, in turn. The F holds at least `fMin` s (two frames at 30 fps), then its release
 * and the W's rise cross over `cross` s, and the W is full at least `wMin` s. Each held whole (LIPS.fvMin, ROUND.lead), the
 * W's key lay inside the F's hold and release and FV_OVER cut its pucker to 0.2-0.46: "if we" (07 28.7) read "if ee",
 * review r9. The vowel's jaw waits for the W (as W_HOLD): its peak at least `jawAfter` s after the W is full, moved at most `jaw` s.
 * `&toyfvw=0` off
 */
const FV_W = { fMin: 0.06, cross: 0.06, wMin: 0.03, jaw: 0.04, jawAfter: 0.06, on: true };
/**
 * W_EASE: "one"'s w (MISREAD.wOne: one, once, one's, someone, anyone, everyone) lets its pucker go with the jaw, not after
 * it. Its vowel's jaw rises over `rise` s (not JAW.rise's 0.08, which took it 0.1 -> 0.6 in two frames), and the W key's
 * lips are kept whole while the jaw is under `from`, giving way by `by` (straight, as the jaw moves: a smoothstep made a 0.32 one-frame step) as it opens to
 * `to`, then fall over `fall` s: held to
 * the vowel (MISREAD.wHold), a full pucker stood over the open jaw for a frame or two, a stretched blur ("once" 10 20.50,
 * "one's" 03~look-inside 14.10, review r11). W_REL (cutting the key short) added one-frame pucker snaps. `&toywease=0` off
 */
const W_EASE = { rise: 0.12, from: 0.28, to: 0.62, by: 0.5, fall: 0.14, on: true };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('toywease') === '0') W_EASE.on = false;
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyfvw') === '0') FV_W.on = false;
// (`room`, run 5: the rounding spreads back no further than VOWEL_ROOM.lead of the way through the unrounded vowel before it:
// the oo of "to" puckered the "a" of "back" (16 12.0, its jaw 0.38 of 0.92), the er of "better" its "be" (03 33.3, 0.17))
// (`glide`, `form`, run 6: the "oo" that ends an "ow" ("out", "about", "thousand", "loud", "hours") spread its rounding back over
// the whole open "ah" before it, since ROUND.room skipped the vowels of its own syllable: every "ow" (46 in the show) read as a
// rounded "oh-oo", the "ah" puckered 1.0+ at its middle; now 0.41 on average (tools/toyface/glide.mts), the "ah" open for 2-3
// frames ("out" 01 84.83-84.87) before the "oo". It rounds from `glide` of the way through the "ah". And where `room`
// stops the lead, the shape forms over `form` s from there, not LIPS.minRise: a W after an open vowel puckered 0 -> 1.3 in one
// frame at 30 fps, "now." 01 61.03, "away" 14 28.03, "how" 08 21.37)
function TOY_RJAW() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyrjaw') : (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.TOY_RJAW;
  return q !== null && q !== undefined && Number.isFinite(Number(q)) ? Number(q) : 0.5;
}
/**
 * ROUND_WAIT: a vowel right after a word that ends on a rounded one (U, O: "two", "to", "do", "who", "you", "go") waits for it: its jaw starts to rise no earlier than the rounded
 * vowel's end + `hold` (s), its peak and lips shifted by at most `max` s. With the jaw rising LEAD.jaw + JAW.rise ahead of the
 * next vowel, "Two rivals" (17~china 7.06) opened to 0.78 while the voice's "oo" still sounded (7.10-7.26): "tw-ah", review r9
 */
// (not after a W, which rounds on into its own vowel (W_HOLD), and at most `share` of the vowel: "you want" and "to invent"
// lost their vowels, vowelvis)
const ROUND_WAIT = { hold: 0.04, max: 0.06, share: 0.35 };
// (`rJaw`, run 8: an R vowel (er, ir, ur: "ther", "first", "work") is a loose rounding, and an unstressed rounded vowel a
// reduced one, so each takes this share of ROUND.jaw's cut: at the full cut the stressed "THER" of "thermostat" (04 7.74)
// opened 0.37 of its 0.6 for 3 frames, cut by its own R and the unstressed "mo"'s O rounding in, and read as stressed on
// "stat", review-r12-a; `&toyrjaw=1` the full cut, as before)
const ROUND = { lead: 0.08, lag: 0.05, min: 0.12, jaw: 0.4, room: true, glide: 0.5, form: 0.06, shapes: new Set(['U', 'UL', 'O', 'W', 'R', 'CH']), rJaw: TOY_RJAW() };
/**
 * an r after a vowel that closes its syllable ("smart", "part", "for", "her") is the tongue's, not the lips' (RHOTIC, run 5):
 * its rounding at `post` of an R's and in its own time (no ROUND.lead): a full R's pucker, led 0.08 s, covered the "ah" of
 * "smart" (01 16.3: the jaw 0.29 of 1.0) and "password"
 */
const RHOTIC = { post: 0.4 };
/**
 * a word's weight (critic r10: "stressed words aren't bigger"; "job" and "was" were the same 2-3 px slit): a function word
 * `func`, its vowel reduced (a schwa: its jaw at most REDUCED) unless its stress is `funcFull` or more; a content word
 * `content`, more by `stressK` per unit of its stress past 1 (acting.ts wordStress, so the jaw's accent lands with the
 * brows' and the head's) up to `stressMax`
 * of it; in the line's *emph*, or an acronym, `emph`. Times the mood of the tag in force at the word (a line's tags change as
 * it goes: tagTimes); at most `max`
 * (quiet 0.86, hushed 0.7: at 0.78 a quiet line's open vowels hardly dropped the jaw, critic r8 at 01 40.47 "was")
 */
// (emph 1.3, content 1.12, stressK 0.2, max 1.3: at 1.45, 1.22, 0.28, 1.5 the stressed words gaped, a jaw that flapped rather
// than moved like a real one; the user, 2026-10-19: "shapes that match the sounds without exaggeration")
/**
 * ACCENTS (L1, pixar-lips r1; docs/research/lipsync-pro.md): a clear accent hierarchy, as JALI sizes a de-stressed word about
 * 3/10 against a stressed vowel's 9/10. A reduced function word's jaw is at most `reduced` (REDUCED), an unstressed syllable's
 * `jaw` (an unstressed "ee" `ee`; UNSTRESSED), a function word's gain `func` (GAIN.func); and an unstressed or reduced vowel
 * that isn't rounded, a glide or an "ee" (`uh`: A, E, I, AW; not `iy`'s words) says a relaxed "uh" (the UH shape: no stretch,
 * no corner pull, a hint of the top lip), not a small copy of its letter's vowel. Stressed words are as they were. Function
 * words opened to 0.37 of the jaw (median), unstressed syllables 0.40, stressed ones 0.66 (1.7x): a mouth that flapped at one
 * size; and "the" and "-ing" carried E's and I's stretch x 0.65-0.75, a small grin on every small word. `&toyoff=accents` off
 */
// (`round`: a reduced function word's rounded vowel keeps the old cut and gain (below, at jRaw). `tongue`: TONGUE_JAW's gate follows
// the smaller jaws: at 0.12-0.4 the unstressed syllables' new 0.25-0.3 sat in the middle of it, and the tongue swung with each
// of them: tongueUp jumps of 0.3+ in a frame with the jaw over 0.15 went 687 -> 1024 over the show; at 0.09-0.32, 492, and an
// L word's tongue still rises (its peak 0.67 -> 0.62 on average: "light", "all", "tell", "little", tools/toyface/lipsprobe.mts))
// (STUDIO: reduced 0.41, jaw 0.295, ee 0.25, func 0.78, half way back: the studios' small words and unstressed syllables open
// about half a stressed vowel (L0: 0.3 against 0.6 of wide open, pooled; 0.70 the median shot), ours were 0.41-0.46 of it)
const ACCENTS = { on: lipsOn('accents'), reduced: STUDIO.on ? 0.41 : 0.36, jaw: STUDIO.on ? 0.295 : 0.26, ee: STUDIO.on ? 0.25 : 0.22, func: STUDIO.on ? 0.78 : 0.75, uh: new Set(['A', 'E', 'I', 'AW']), iy: new Set(['he', 'she', 'we', 'me', 'be']), round: { reduced: 0.5, func: 0.8 }, tongue: { from: 0.09, to: 0.32 } };
{
  // (look-dev: `&toyaccents=reduced,jaw,ee,func` (node: TOY_ACCENTS), each field where it parses)
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyaccents') : (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.TOY_ACCENTS;
  if (q) (['reduced', 'jaw', 'ee', 'func'] as const).forEach((k, i) => Number.isFinite(parseFloat(q.split(',')[i])) && (ACCENTS[k] = parseFloat(q.split(',')[i])));
}
if (ACCENTS.on) Object.assign(TONGUE_JAW, ACCENTS.tongue);
const GAIN = { emph: 1.3, content: 1.12, stressK: 0.2, stressMax: 1.2, func: ACCENTS.on ? ACCENTS.func : 0.8, funcFull: 1.4, base: 1.0, quiet: 0.86, hushed: 0.7, intense: 1.08, max: 1.3 };
/**
 * an angry line's stressed words are said through a square mouth (critic r10: on Felix's "Don't." the mouth should go
 * square): the lips off the teeth and stretched wide on the vowel, `up`/`down`/`stretch` × the word's weight (at most 1),
 * for words of stress `stress` or more under a tag matching ANGRY
 */
// (up 0.35, down 0.3, stretch 0.3: at 0.55, 0.5, 0.4 a bared, toothy square; the user found the faces scary, 2026-10-19)
const SQUARE = { up: 0.35, down: 0.3, stretch: 0.3, stress: 1.0 };
const ANGRY = /angry|furious|sharp|snap|hiss|seeth|exasperat|frustrat|shout|yell/;
/**
 * A FAST "TO", "YOU", "DO" (REDUCED_OO, run 6): an unstressed function word whose vowel is the small "oo" (MISREAD.oo), said in
 * under `fast` s, rounds its lips `lips` of the way: in running speech "you want to" is "ya wanna", and each full pucker (1.1-1.3)
 * on 89 of the show's 125 such words kept the lips pushing out and back several times a second ("you want to" 02 50.0-50.3:
 * puckered 0.7-1.1 throughout, the "ah" of "want" never open)
 */
const REDUCED_OO = { fast: 0.15, lips: 0.6 };
/**
 * LIPS_MIN: a W's lips and a rounded vowel's (U, O) at least `W` / `round` of their shape whatever the word's gain (a function
 * word's 0.8, a quiet tag's 0.86, JAW_CEIL's ratio): the rounding is the sound, not its loudness. A fast "was" puckered 0.64
 * (14 21.2), "we" 0.3 (07 28.7), "broke" barely rounded (14 23.08), review r9. Not REDUCED_OO's fast to/you/do
 */
const LIPS_MIN = { W: 0.9, round: 0.85 };
/** a reduced function word's vowel ("thuh", "iz") has slack lips: its lip shape x this (LIPS_MIN.round still holds a rounded one);
 *  with its full E/I shape (stretch, the top lip up) "the" and "is" read as wide as the stressed words, 02 33-35, review r9 */
const REDUCED_LIPS = 0.65;
/**
 * LOUD: a syllable's jaw by how loud the voice says it against the rest of its line (the generator's per-syllable peak level,
 * speechalign.mts FIT.loud: dB from the line's median syllable, within one clip; p5 -7, p25 -2, p75 +1.6, p95 +4.9 over the
 * show): x (1 + `k` x dB), the dB held to [`lo`, `hi`]; its vowel's lips by `lips` of the cut. The tags and the words' stress
 * size a line's mouth, not the voice: June's nearly whispered "six" (14 38.5, 9 dB under her line) opened as wide as "EIGH",
 * review r11. `&toyloud=0` off
 */
const LOUD = { k: 0.025, lo: -10, hi: 3, lips: 0.5, on: true };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyloud') === '0') LOUD.on = false;
const loudK = (db?: number) => (db === undefined || !LOUD.on ? 1 : 1 + LOUD.k * Math.max(LOUD.lo, Math.min(LOUD.hi, db)));
/** a function word's vowel is reduced ("was" is "wuz", "the" "thuh"): its jaw at most this (jawOpen at gain 1) */
// (0.5, run 4's natural speech: at 0.65 "the", now said with its vowel, opened to 0.48, a gape on a "thuh")
// (ACCENTS: 0.36)
const REDUCED = ACCENTS.on ? ACCENTS.reduced : 0.5;
/**
 * UNSTRESSED SYLLABLES (run 5): in a word of two syllables or more, the vowel of an `ending` ("-er", "-est", "-en", "-ing",
 * "-ed", "-es", "-ness", "-less", "-ment", "-ful", "-al", "-tion", "-ous", a final y) and the first vowel of a word in `pre`
 * ("about", "because", "today") are unstressed: a short, small schwa, its jaw at most `jaw` (a final y's "ee" `ee`) times the
 * word's gain, its lips `lips` of their shape. Every syllable opened to its vowel's full height: "smart-EST" 0.84 after "smart"'s
 * 1.0, "nobo-DEE" 0.59 over "bod"'s 0.88, "HAP-PEN" 0.78, a mouth that chattered at one size instead of the stress's rhythm
 */
const UNSTRESSED = {
  // (ACCENTS: 0.26, 0.22)
  jaw: ACCENTS.on ? ACCENTS.jaw : 0.36, ee: ACCENTS.on ? ACCENTS.ee : 0.3, lips: 0.75,
  ending: /^(e[rn][sd]?|e[sd]|est|ings?|ul|ully|als?|ally|ions?|ous|y|ys|ey|ies|ied|ier|iest|ily|ism|ists?|ars?|els?|ems?|any|ics?|a|as)$/,
  /** endings said unstressed only after these letters: (n|l)ess, ment(s), (s|t)on(s), (d|t|n)om */
  after: { ess: /[nl]$/, ent: /m$/, ents: /m$/, on: /[st]$/, ons: /[st]$/, om: /[dtn]$/ } as Record<string, RegExp>,
  pre: new Set(['about', 'again', 'against', 'away', 'ago', 'alone', 'around', 'another', 'along', 'above', 'aware', 'across', 'among', 'allow', 'allowed', 'attack', 'apart', 'appear', 'agree', 'amazing', 'ahead', 'alive', 'asleep', 'avoid', 'awake', 'because', 'become', 'becomes', 'before', 'behind', 'believe', 'between', 'beyond', 'begin', 'today', 'tomorrow', 'together', 'tonight', 'suppose', 'supposed', 'correct', 'collect', 'complete', 'compute', 'computer', 'computers', 'control', 'connect', 'consider', 'continue', 'protect', 'prevent', 'predict', 'predicting', 'police', 'machine', 'machines',
    'toward', 'towards', 'position', 'upon', 'until', 'exact', 'exactly', 'example', 'examples', 'exist', 'exists', 'existence', 'explain', 'expect', 'expected', 'express', 'escape', 'event', 'effect', 'efficient', 'enough', 'official', 'original', 'occur', 'remember', 'reward', 'rewards', 'return', 'result', 'results', 'require', 'relax', 'remain', 'remove', 'repeat', 'release', 'report', 'reply', 'retrain', 'reduce', 'replace', 'respond', 'respect', 'react', 'resist', 'receive', 'reveal', 'refuse', 'retire', 'recall', 'regret', 'rely', 'relieved', 'decide', 'depend', 'describe', 'design', 'deserve', 'delete', 'deliver', 'despite', 'detect', 'develop', 'device', 'debate', 'defend', 'define', 'demand', 'deny', 'prefer', 'prepare', 'provide', 'pretend', 'persuade', 'perform', 'perhaps', 'polite', 'politely', 'success', 'suggest', 'support', 'surprise', 'survive', 'command', 'commit', 'compare', 'condition', 'confuse', 'convince', 'convenient', 'contain', 'alarmist', 'alarm', 'galvanic']),
};
/**
 * STRESS (run 6): the stressed syllables of longer words the rules above misread (vowelGroups' syllable numbers, from 0;
 * the primary first): every other syllable is unstressed (UNSTRESSED's jaw and lips, SOUND_W.weak's time) and the primary's
 * jaw is `prim` more. "galvanic", "superintelligence", "technology" opened every syllable to its vowel's full height, a
 * mouth that chattered at one size; "human" and "nobody" gave their second syllable as much as their first.
 * tools/toyface/stress.mts lists the words with two or more full syllables (151 before this list; the 41 left have a listed
 * secondary stress). "superintelligence" (01 58.2-59.2) went 0.65-0.86 on every syllable, now 0.35-0.47 but "TEL" 0.89;
 * "technology" (13 9.1) "tech" 0.62 -> 0.35, "NOL" 0.55; the jaw's turns 5.43 -> 5.38 a second
 */
const STRESS = {
  prim: 1.08,
  // (secMax 1.0: a listed word's full secondary syllable no wider than this x its primary's jaw; "ther-mo-STAT" 04 8.2 opened
  // its "stat" 0.82 over "ther" 0.58, the widest open on the a, not the stress, review r9)
  secMax: 1.0,
  /** a secondary with a more open vowel than the primary's may open (its vowel's height / the primary's)^`like` x the
   *  primary's jaw: 0.5, half way (in the log) between the primary's opening and its own vowel's (at 1 the whole way, "Ev" of
   *  "EvoLUtion" opened 0.74 and shut on the v in one frame); `&toystresslike=0`: the absolute jaws, as before */
  like: typeof location !== 'undefined' && new URLSearchParams(location.search).get('toystresslike') === '0' ? 0 : 0.5,
  words: {
    nobody: [0], "nobody's": [0], somebody: [0], everyone: [0, 2], everybody: [0, 2], "everybody's": [0, 2],
    anybody: [0, 2], anyone: [0, 2], anything: [0], everything: [0], anyway: [0, 2], maybe: [0], whatever: [1],
    "whatever's": [1], superintelligence: [3, 0], intelligence: [1], thousand: [0], thousands: [0], password: [0],
    actually: [0], actual: [0], itself: [1], already: [1], future: [0], chatbot: [0, 1], chatbots: [0, 1], second: [0],
    felix: [0], inside: [1], outside: [1, 0], program: [0], evolution: [2, 0], technology: [1], honestly: [0],
    argument: [0], recipes: [0], alchemist: [0], "alchemist's": [0], alchemists: [0], percent: [1], "percent's": [1],
    nuclear: [0], stadium: [0], senior: [0], infrastructure: [0, 2], engineer: [2, 0], engineering: [2, 0],
    congratulations: [3, 1], human: [0], humans: [0], invented: [1], pencil: [0], decades: [0], centuries: [0],
    thermostat: [0, 2], seventy: [0], always: [0], sideways: [0], okay: [1], somewhere: [0], someone: [0], experiment: [1],
    experiments: [1], factories: [0], nature: [0], notice: [0], security: [1], dangerous: [0], understands: [2, 0],
    understanding: [2, 0], contents: [0], including: [1], includes: [1], obviously: [0], sandwich: [0], abraham: [0],
    lincoln: [0], difference: [0], different: [0], worrying: [0], greenhouse: [0], calculator: [0, 2], calculate: [0, 2],
    landlord: [0], "landlord's": [0], agents: [0], without: [1], punished: [0], figure: [0], homework: [0, 1],
    thirteen: [1, 0], nineteen: [1, 0], values: [0], perfectly: [0], perfect: [0], excellent: [0], unplug: [1],
    convenient: [1], mexico: [0], internet: [0, 2], unfalsifiable: [1], discover: [1], "haven't": [0], idea: [1],
    goodnight: [1, 0], okafor: [1], unsolved: [1], english: [0], monitors: [0], robot: [0, 1], robots: [0, 1],
    software: [0, 1], planet: [0], energy: [0], upgrade: [0, 1], afternoon: [2, 0], disasters: [1], chernobyl: [1],
    operators: [0, 2], pressure: [0], april: [0], teakettle: [0, 1], furnace: [0], handsome: [0], idiot: [0],
    proteins: [0, 1], stupid: [0], marketing: [0], product: [0], surveys: [0, 1], researchers: [1], professional: [1],
    forecasters: [0, 1], certain: [0], carrying: [0], tomorrow: [1], warheads: [0, 1], impossible: [1], weapons: [0],
    ozone: [0, 1], hundreds: [0], special: [0], publishing: [0], alternative: [1], serious: [0], several: [0],
    sabotage: [0, 2], interview: [0, 2], disappointed: [2, 0], rocket: [0], galvanic: [1], quiet: [0], quietly: [0]
  } as Record<string, number[]>,
};
/** words that are never stressed (and pixar-acting's list: acting.ts FUNC) */
const FUNC = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'and', 'or', 'but', 'is', 'are', 'was', 'were', 'be', 'been', 'it', "it's", 'for', 'with', 'as', 'by', 'from', 'so', 'do', 'does', 'did', 'have', 'has', 'had', 'if', 'that', 'this', 'we', 'us', 'he', 'she', 'they', 'them', 'you', 'i', 'me', 'my', 'your', 'our', 'his', 'her', 'its', 'their', 'just', 'than', 'then', 'can', 'could', 'should', 'will', 'would', "that's", "they're", "we're", "there's", "what's", 'into', 'about', 'oh', 'um', 'uh']);
/** letters said by name in an acronym ("AI" → "ay eye") */
/** (PHONES) each letter's name as one vowel group and its vowel, for an acronym's syllables (spoken) */
const LETTER_PH: Record<string, [string, string]> = { a: ['ey', 'EY1'], b: ['bee', 'IY1'], c: ['see', 'IY1'], d: ['dee', 'IY1'], e: ['ee', 'IY1'], f: ['ef', 'EH1'], g: ['jee', 'IY1'], h: ['aych', 'EY1'], i: ['ai', 'AY1'], j: ['jay', 'EY1'], k: ['kay', 'EY1'], l: ['el', 'EH1'], m: ['em', 'EH1'], n: ['en', 'EH1'], o: ['oh', 'OW1'], p: ['pee', 'IY1'], q: ['kyoo', 'UW1'], r: ['ar', 'AA1'], s: ['es', 'EH1'], t: ['tee', 'IY1'], u: ['yoo', 'UW1'], v: ['vee', 'IY1'], x: ['ex', 'EH1'], y: ['wai', 'AY1'], z: ['zee', 'IY1'] };
const LETTER_NAMES: Record<string, string> = { a: 'ey', b: 'bee', c: 'see', d: 'dee', e: 'ee', f: 'ef', g: 'jee', h: 'aych', i: 'ahi', j: 'jay', k: 'kay', l: 'el', m: 'em', n: 'en', o: 'oh', p: 'pee', q: 'kyoo', r: 'ar', s: 'es', t: 'tee', u: 'yoo', v: 'vee', w: 'dubyoo', x: 'ex', y: 'wai', z: 'zee' };

// ------------------------------------------------------------------ the tracks
interface JawKey {
  /** the syllable's onset, its vowel's start and end, and its end (s, already led) */
  t0: number;
  tn: number;
  te: number;
  t1: number;
  J: number;
  /** its word's primary stress (STRESS.secMax) */
  prim?: boolean;
  /** its vowel's own height before the stress, the mood and LOUD (STRESS.secMax compares like with like) */
  j0?: number;
  /** the vowel after "one"'s w (W_EASE: a slower rise) */
  wE?: boolean;
  /** the voice's level for this syllable, dB from its line's median syllable (LOUD; for the probes) */
  db?: number;
  /** a syllabic consonant's beat (SYLLABIC; for the probes) */
  syl?: boolean;
  /** an "ee" glide starts this far through the hold, tn..te (DIPH_JAW) */
  gl?: number;
}
interface LipKey {
  t0: number;
  t1: number;
  /** a word's last vowel, ending it (ROUND_WAIT: the final "oo" of "two", "to", "do", "who") */
  fin?: boolean;
  shape: VisemeCh;
  w: number;
  /** channels on top of the shape's (an angry stressed word's square mouth, SQUARE) */
  extra?: ChannelPose;
  close?: boolean;
  /** the latest a closure's or F/V's minimum hold may run to (VOWEL_ROOM) */
  holdTo?: number;
  /** the earliest a closure or F/V starts forming (VOWEL_ROOM: the vowel before it keeps its room) */
  riseFrom?: number;
  /** a consonant's own sound starts here (its key leads it by LEAD); VOWEL_ROOM.open never moves a key past it */
  snd?: number;
  /** this key's release, when not LIPS.fall (VOWEL_ROOM.release: into a short vowel) */
  fall?: number;
  /** an alveolar stop or sibilant (t, d, n, s, z): the teeth come together (ALV), by ALV.pre before a vowel, ALV.post after the word's last */
  alv?: number;
  /** a vowel's shape (its rounding takes the jaw down, ROUND.jaw; a consonant's lingering pucker doesn't) */
  vowel?: boolean;
  /** a syllable-closing r (RHOTIC) */
  post?: boolean;
  /** the earliest an alveolar's clamp starts closing the jaw (the vowel before it keeps its room) */
  alvFrom?: number;
  /** when an alveolar's clamp is whole (ALV_SEE), if not its key's start */
  alvAt?: number;
  /** a vowel's jaw key (AFTER_CLOSE runs it on with the lips) */
  jk?: JawKey;
  /** this key's rise (s), when not the rules' (BETWEEN) */
  rise?: number;
  /** an unstressed syllable's vowel (vowelGroups) */
  weak?: boolean;
  /** a vowel's own sound starts here (its lip key may lead it, ROUND.lead; FV_W) */
  vt?: number;
  /** a W sequenced after an F/V's hold (FV_W): its lips rise as the bite lets go, not under FV_OVER */
  seq?: boolean;
  /** "one"'s w (W_EASE: its lips give way as the jaw opens) */
  wE?: boolean;
  /** its word's serial number in the track (TONGUE_LIPS) */
  wd?: number;
}
/** a closure's or F/V's hold end as lipsyncAt plays it (its minimum hold, capped by holdTo) */
const holdEnd = (k: LipKey) => {
  const t1x = k.close ? Math.max(k.t1, k.t0 + LIPS.closeMin) : k.shape === 'FV' ? Math.max(k.t1, k.t0 + LIPS.fvMin) : k.t1;
  return k.holdTo !== undefined ? Math.max(k.t1, Math.min(t1x, k.holdTo)) : t1x;
};
/** a key's rise as lipsyncAt plays it */
// (SOFT_RAMPS: a vowel's, an R's, an S's and a TH's lips rise over SOFT_RAMPS.rise; riseOf0 the rise as before, which the jaw's
// clamps and ROUND.jaw keep)
const riseOf0 = (k: LipKey) => k.rise ?? Math.max(LIPS.minRise, Math.min(k.close ? LIPS.closeRise : LIPS.rise, k.t0 - (k.riseFrom ?? -Infinity)));
const riseOf = (k: LipKey) => (k.rise === undefined && softKey(k) ? Math.max(LIPS.minRise, Math.min(SOFT_RAMPS.rise, k.t0 - (k.riseFrom ?? -Infinity))) : riseOf0(k));
interface Track {
  jaw: JawKey[];
  lips: LipKey[];
  /** the spans the floor holds the jaw a little open (words), and the phrase ends (for the settle); `r` the word's span in its
   *  line's own character timing (the voice's silences: PAUSE_OPEN, ANTICIPATE) */
  words: { t0: number; t1: number; g: number; r?: [number, number] }[];
  /** the short pauses inside a line, the jaw held at least `j` over them (PAUSE_OPEN) */
  pauses: { t0: number; t1: number; j: number }[];
  /** the corners' attitude (CORNERS): a held key per phrase and an accent per stressed word, on a side (+1 the left);
   *  `acc` an accent (CORNER_SIDE: the phrases' keys take the most, the accents add) */
  corners: { t0: number; t1: number; ch: ChannelPose; ease: [number, number]; acc?: boolean }[];
}

/**
 * THE CORNERS' ATTITUDE in speech (critic r14: "mouth corners rarely pull; talking faces stay mild"): each phrase holds one
 * corner leading (the side alternating phrase by phrase), its shape by the mood of the tag in force (MOODS: wry, warm, hurt,
 * angry, else neutral), eased in `ease`[0] s ahead of the phrase and out over `ease`[1] after it, so the mouth rests lopsided
 * between its words; a stressed word (wordStress ≥ `stress`) adds an accent on the leading side (up `acc`[0] s, held to the
 * word's end, down `acc`[1]). Values (channel weights) are what reads in a 480 px close: a corner pull of 0.4+, a side
 * difference of 0.3+ (pixar-face's note to pixar-acting). A phrase breaks at punctuation, a gap of `gap` s, or past `maxLen` s
 */
// (scale 0.6: at full size the corners pulled and dropped on every phrase and the mouth rested lopsided between words, busy
// and mannered; the user, 2026-10-19: "a calm mouth between phrases", "insanely natural")
/**
 * EVEN_MOUTH (r3, r3-lips; the director's integration check: "June's mouth pulls sideways into a sneer while she talks", 02
 * at 46, 16 at 26, 38 and 42, 14 at 10). On the rebuilt lips the lip-sync's own lopsidedness reads as a sneer: a quiet or
 * tired line's corners went down 0.5 on one side and 0.12 on the other (CORNERS.phrase.hurt), an angry one's 0.4 / 0.15, and
 * the habitual side (SPEECH_SIDE) lifted the top lip 15% more on one side and 15% less on the other, which with the teeth
 * showing (TEETH_SHOW: a raise of 0.5-0.7, was 0.2) is one lip corner up over one corner down. The reference's talking
 * mouths are even; a lopsided mouth is an attitude the acting asks for (a wry line keeps a smaller one). With it: hurt
 * 0.3 / 0.26, angry 0.3 / 0.25, neutral 0.14 / 0.12 with no shift, wry's lead 0.4 and shift 0.05; a stressed word's accent on
 * both corners (`acc` of it on the other side; it was the leading side's alone); SPEECH_SIDE's k 0.04 and shift 0.03.
 * `&toyoff=evenmouth` off
 */
const EVEN_MOUTH = { on: lipsOn('evenmouth') && lipsOn('lipsr2') && lipsOn('lipsr3'), k: 0.04, shift: 0.03, acc: 0.85 };
const CORNERS = {
  scale: 0.6,
  gap: 0.25, maxLen: 1.4, stress: 1.2, ease: [0.18, 0.3] as [number, number], acc: [0.07, 0.22] as [number, number],
  phrase: {
    wry: EVEN_MOUTH.on ? { lead: { lipCornerPull: 0.4 }, other: { lipCornerPull: 0.14, dimple: 0.2 }, mouthSide: 0.05 } : { lead: { lipCornerPull: 0.5 }, other: { dimple: 0.3 }, mouthSide: 0.12 },
    // (STUDIO: warm and neutral nearer even; the studios' talking mouths are lopsided in a wry attitude only, L0)
    warm: STUDIO.on ? { lead: { lipCornerPull: 0.36 }, other: { lipCornerPull: 0.28 }, mouthSide: 0 } : { lead: { lipCornerPull: 0.42 }, other: { lipCornerPull: 0.18 }, mouthSide: 0 },
    hurt: EVEN_MOUTH.on ? { lead: { lipCornerDepress: 0.3 }, other: { lipCornerDepress: 0.26 }, mouthSide: 0, chinRaise: 0.1 } : { lead: { lipCornerDepress: 0.5 }, other: { lipCornerDepress: 0.12 }, mouthSide: 0, chinRaise: 0.12 },
    // (no one-sided stretch: it pulled the far corner out onto the far cheek in three-quarter, a smear, critic r15 at 16 30.17)
    angry: EVEN_MOUTH.on ? { lead: { lipCornerDepress: 0.3 }, other: { lipCornerDepress: 0.25 }, mouthSide: 0, chinRaise: 0.15 } : { lead: { lipCornerDepress: 0.4 }, other: { lipCornerDepress: 0.15 }, mouthSide: 0, chinRaise: 0.15 },
    neutral: EVEN_MOUTH.on ? { lead: { lipCornerPull: 0.14 }, other: { lipCornerPull: 0.12 }, mouthSide: 0 } : STUDIO.on ? { lead: { lipCornerPull: 0.16 }, other: { lipCornerPull: 0.08 }, mouthSide: 0.02 } : { lead: { lipCornerPull: 0.24 }, other: { lipCornerDepress: 0.12 }, mouthSide: 0.06 },
  } as Record<string, { lead: Record<string, number>; other: Record<string, number>; mouthSide: number; chinRaise?: number }>,
  accent: {
    wry: { lipCornerPull: 0.35 },
    warm: { lipCornerPull: 0.3 },
    hurt: { lipCornerDepress: 0.35 },
    angry: { lipCornerDepress: 0.25 },
    neutral: { lipCornerPull: 0.28 },
  } as Record<string, Record<string, number>>,
};
/** a phrase's accent on its corners: the leading side's (EVEN_MOUTH: and `EVEN_MOUTH.acc` of it on the other side, so a stressed
 *  word deepens the mouth's mood on both corners, not one) */
const accentCh = (mood: string, side: number): ChannelPose => (EVEN_MOUTH.on ? { ...sided(CORNERS.accent[mood], side, CORNERS.scale), ...sided(CORNERS.accent[mood], -side, CORNERS.scale * EVEN_MOUTH.acc) } : sided(CORNERS.accent[mood], side, CORNERS.scale));
/** a tag's mood for the corners (the first match) */
const MOODS: [string, RegExp][] = [
  ['angry', /angry|sharp|furious|snap|hiss|frustrat|exasperat|bitter|cold|hard|firm/],
  ['hurt', /hurt|sad|tear|defeat|resign|haunt|exhaust|tired|weary|crack|shak|broken|frighten|afraid|scared|anxious|worr|quiet|hush/],
  ['wry', /wry|teas|playful|smug|amused|dry|sarcas|humou?r|mock|cheek|sly|knowing|challeng|grin/],
  ['warm', /warm|gentle|tender|fond|kind|reassur|smil|happy|delight|bright|excit|laugh/],
];
/**
 * a laugh's tag is warm unless the laugh itself is sad (LAUGH_MOOD): June's "[softly, moved, a tired laugh] Three years…"
 * read as hurt by its "tired", and the corners went from the laugh's smile to down in a few frames on "Three" (19 at
 * 51.1-51.27, the user's note)
 */
const LAUGH_MOOD = { laugh: /laugh/, sad: /sad|bitter|hurt|cry|tear|broken|hollow/ };
/**
 * each speaker's habitual side (SPEECH_SIDE; +1 the character's left): people talk a little more out of one side of the mouth,
 * so the speech's own one-sided shapes (the lips lifted off the teeth, the stretch) are `k` more on that side and `k` less on
 * the other, and the opening sits `shift` (mouthSide per unit of jawOpen) toward it (the user: "subtle asymmetry"; the
 * phrase's corners, CORNERS, already alternate sides on top of it). Rounded shapes are evened out by face.ts ROUND_OVER.sym
 */
const SPEECH_SIDE = { side: { JUNE: 1, FELIX: -1, OKAFOR: -1, ADA: 1 } as Record<string, number>, k: EVEN_MOUTH.on ? EVEN_MOUTH.k : 0.15, shift: EVEN_MOUTH.on ? EVEN_MOUTH.shift : 0.1, chans: ['upperLipRaise', 'lowerLipDepress', 'lipStretch'] };
/**
 * CORNER_SIDE (L3, pixar-lips r1; docs/research/lipsync-pro.md): one corner leads a whole thought. Every phrase leads from the
 * speaker's habitual side (SPEECH_SIDE), held across phrases and lines; it changes side only at a new turn that starts a new
 * mood (wry, warm, hurt or angry after another of them: a neutral phrase is no new attitude) at least `hold` s after the last
 * corners, so they ease out before the other side eases in and the mouth never slides across. Phrases on one side closer
 * than `hold` s join (the corner holds through a comma or a full stop, a mood's shape crossing to the next where it changes),
 * and the phrases' keys take the most of each channel instead of adding (mouthSide: the most each way), so two overlapping on
 * one side don't double. One accent per phrase, on its most stressed word. The phrases alternated sides, about 23 switches a
 * minute of speech, and the whole mouth slid +-0.07 sideways at each (Felix's five wry phrases at 01 81.2-87.7: R, L, R, L,
 * R): a mannered swap. (Switching on any new mood after a full stop, as the research has it, still swapped 5 times a minute
 * inside turns.) `&toyoff=cornerside` off
 */
const CORNER_SIDE = { on: lipsOn('cornerside'), hold: 0.6, maxKey: 12 };
/**
 * PAUSE_OPEN (L2, pixar-lips r1): a pause inside a line shorter than `max` s holds the jaw at `jaw` x the mood's gain
 * (tagGain) or more, the lips just apart with no teeth, from the word before to the word after (eased over `ease` s outside
 * it), so the next phrase grows from a relaxed mouth instead of a shut one. An M/B/P or F/V after it still closes or bites on
 * its own lead (CLOSE and FV_JAW hold the jaw at 0.06 and 0.1 over it); a longer pause keeps the acting's lip press and its
 * breath, and an angry line its pressed lips (ANGRY, MOODS' angry). The jaw shut for a frame or more in 87% of the 0.2-0.6 s
 * pauses inside lines (median 6 frames): a shut-and-reopen at each comma. (Over ~0.07 a jaw held in a pause reads slack,
 * the research.) `&toyoff=pauseopen` off
 */
const PAUSE_OPEN = { on: lipsOn('pauseopen'), max: 0.6, jaw: 0.05, ease: 0.05 };
/**
 * TONGUE_LIPS (L4, pixar-lips r1): T, D, N and L are the tongue's (JALI: L, N, T, D, G, K and NG leave the lips to the vowels
 * round them): their key is the tongue alone (the TONGUE shape; TONGUE_JAW still gates it, and t/d/n still bring the teeth
 * together, ALV), and a vowel's lips run on through the consonants after it that have none of their own (t, d, n, l, k, g,
 * h, ng) to the next shape in its word, or to the word's end (a word's last consonant takes its vowel's lips). M/B/P, F/V,
 * W, R, S/Z and SH/CH keep their own shapes. As the L shape, a quarter of the show's lip keys lifted the top lip 0.25 and
 * stretched the mouth 0.15 on every t, d, n and l, flickering between the vowels, and "Don't", "told", "food" lost their
 * rounding on the consonants. Applied after the rules that size a vowel's room (VOWEL_ROOM, ALV_ROOM, BETWEEN, AFTER_CLOSE,
 * ROUND), so they see the vowels as said. `&toyoff=tonguelips` off
 */
const TONGUE_LIPS = { on: lipsOn('tonguelips') };
/**
 * ANTICIPATE (L9, pixar-lips r1): a word's first lip shape after `silence` s or more of silence, when it's a contact or a
 * rounding (M/B/P, F/V, W, "one"'s w, an OO or OH), forms over `rise` s instead of LIPS.closeRise/rise's 0.06-0.08, its full
 * point unmoved: the lips meet softly before "But" and the lip tucks under before "Fine", prepared, not sudden (studios start an
 * M/B/P/F 137-240 ms ahead after a pause; ours formed 105-145 ms ahead, in one or two frames: 10% -> 90% of the shape in 1.1
 * frames at the median). The jaw is the jaw keys' as before: shut, or PAUSE_OPEN's lips-apart, until its own rise. (Longer
 * reads as a grimace, the research.) `&toyoff=anticipate` off
 */
// (STUDIO: rise 0.12, so the first move after the silence stays where it was with STUDIO.lead's frame)
const ANTICIPATE = { on: lipsOn('anticipate'), silence: 0.25, rise: STUDIO.on ? 0.12 : 0.15 };
/** the longest any lip key's rise may be (s): lipsyncAt looks this far ahead for keys forming (LIPS.rise's 0.08 before ANTICIPATE) */
const RISE_REACH = 0.25;
/**
 * PEEL (L11, pixar-lips r1): lips peel apart. As an M/B/P lets go into a small opening, the lips' sides stay met a moment
 * and the middle parts first, as real lips do (the moist lips stick at the sides): for `dur` s from `from` s after the hold's
 * end the face's seal (face-rig.ts morphWeights: the pucker's seal of the sides, with its round middle hole) is held at
 * 1 easing to 0, gone as the jaw opens past SEAL.open (a wide release parts at once). The studios open a closure in a
 * frame (L0); this is that frame, not an extra one. (Longer, it lingers as a keyhole, "Good" 18 22.6.) `&toyoff=peel` off
 */
const PEEL = { on: lipsOn('peel'), from: 0.01, dur: 0.07 };
/**
 * SOFT_RAMPS (L10, pixar-lips r1): a vowel's lips, an R's, an S's and a TH's rise over `rise` s and fall over `fall` s instead
 * of LIPS.rise/fall's 0.08/0.09 (JALI: a shape rises over the 120 ms before its sound and fades over 120 ms), so the lips flow
 * from vowel to vowel instead of flickering on each letter; the contacts (M/B/P, F/V), the W and SH/CH, the tongue (T/D/N/L)
 * and ROUND's timing keep theirs, as does any key whose rise or release a rule has set (TH_RISE, BETWEEN, VOWEL_ROOM,
 * AFTER_CLOSE). (Longer smears a short vowel, the research.) `&toyoff=softramps` off
 */
// (STUDIO: 0.10/0.11, nearer the studios' 2 frames (83 ms) a vowel takes to open and to close; 0.11/0.12 sat at their upper quartile)
const SOFT_RAMPS = { on: lipsOn('softramps'), rise: STUDIO.on ? 0.1 : 0.11, fall: STUDIO.on ? 0.11 : 0.12, shapes: new Set(['R', 'S', 'TH']) };
/** does a key take SOFT_RAMPS' ramps */
const softKey = (k: { vowel?: boolean; shape: string }) => SOFT_RAMPS.on && (!!k.vowel || SOFT_RAMPS.shapes.has(k.shape));
/**
 * ROUND 2 (pixar-lips r2, 2026-10-30; docs/progress/show-notes/pixar/pixar-lips.md, "run 2"): each change behind its own
 * `&toyoff=` switch (node: TOY_OFF), `lipsr2` all of them (and `lipsr1` with them: main's lip-sync before round 1)
 */
const on2 = (name: string) => lipsOn(name) && lipsOn('lipsr2');
/**
 * ROUND 3 (anim-r3, r3-lips, 2026-11-14; docs/progress/anim-r3/lips.md): the lip-sync on the rebuilt heads, against the
 * user's reference film. Each change behind its own `&toyoff=` switch (node: TOY_OFF), `lipsr3` all of them (and `lipsr2`,
 * `lipsr1` with them: the lip-sync as those rounds left it)
 */
const on3 = (name: string) => on2(name) && lipsOn('lipsr3');
/**
 * ACRO (r3): an acronym is said as its letters' names with the stress on the last ("ay-EYE"): the letters before the last
 * open `lead` of their jaw, and in an intense line the word keeps the plain ceiling (JAW_CEIL.base), not JAW.max. Each
 * letter took the emphasis alike (GAIN.emph), so "AI" was two equal near-maximal openings run together: Felix's "the smartest
 * AI on Earth" (01 16.73-17.00) held the jaw at 0.85-1.0 for nine frames, the widest mouth in the scene, and June's (01
 * 41.50-41.83) 0.64-0.70 for eleven, a mouth set open. The reference's "AI" (its 16.1-16.6) is one medium oval inside the
 * smile. Now 0.65 then 0.78 (Felix), 0.47 then 0.70 (June). `&toyoff=acro` off
 */
const ACRO = { on: on3('acro'), lead: 0.7 };
/**
 * TEETH_SHOW (r3): the upper teeth show in an open mouth. In the reference film the upper teeth's lower half is under the
 * top lip in nearly every open frame (an "ee", an "eh", an S or T hold are a band of upper teeth over a thin dark line; an
 * "ah" has them along its top), the lower teeth only as tips on the widest; ours parted the lips over a dark slot with a
 * 1 mm sliver of white, so an "ee" and an "s" read as a slit. Each shape's upperLipRaise (face-rig.ts VISEME_CH's 0.1-0.3)
 * is raised to these; the lower lip stays over the lower teeth (UPPER_TEETH, L6). The values are per shape, read against
 * the reference's crops in the lips lab (docs/progress/anim-r3/lips.md §3). A stressed word's lips play past 1 (k.w), so the
 * lip's raise stops at `max`: at 1.12 ("building" 01 14.80) the lip curled off the gum. `&toyoff=teethshow` off;
 * `&toyteeth=k` (node: TOY_TEETH) scales the raise added over VISEME_CH's (look-dev: 0 = off, 1 = these)
 */
const TEETH_SHOW = { on: on3('teethshow'), k: 1, max: 0.9, up: { A: 0.45, AW: 0.35, E: 0.55, I: 0.6, S: 0.5, UH: 0.3, TH: 0.35, L: 0.35 } as Partial<Record<VisemeCh, number>> };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyteeth') : (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.TOY_TEETH;
  if (q && Number.isFinite(parseFloat(q))) TEETH_SHOW.k = parseFloat(q);
}
/**
 * ROUND_SOFT (r3): an OO and a W pucker less on the rebuilt heads. The reference's W is the mouth drawn in to about 0.65 of
 * its rest width round a small lens of dark, its OO to about half, the lips full and soft; ours drew in to 0.45 with the
 * corners pinched into dimples either side, a kiss on every "we" and "you" (the lips lab, front and profile). The pucker's
 * weights: U 1.05 / 0.6 -> 0.85 / 0.4 (pucker / funnel), W 1.15 / 0.35 -> 0.75 / 0.2: a W is a soft lens of dark between full
 * lips (face-rig SEAL half way), an OO a small round hole. `&toyoff=roundsoft` off
 */
const ROUND_SOFT = { on: on3('roundsoft'), ch: { U: { lipPucker: 0.85, lipFunnel: 0.4 }, W: { lipPucker: 0.75, lipFunnel: 0.2 } } as Partial<Record<VisemeCh, ChannelPose>> };
/**
 * EE_JAW (r3): a stressed "ee" or "ih" opens the jaw `i` (JAW_OF.i and .y, were 0.5). The reference's "ee" ("years", "we",
 * "be") is the teeth band: the lips drawn back off the whole upper row with the teeth nearly together, a thin dark line
 * under them. Ours needed the jaw to read at all while the teeth didn't show (a slit on the old head); with TEETH_LOW and
 * TEETH_SHOW the band reads, and at 0.5 x the word's gain an "ee" was as tall a mouth as an "eh". `&toyoff=eejaw` off
 */
const EE_JAW = { on: on3('eejaw'), i: 0.4 };
if (EE_JAW.on) JAW_OF.i = JAW_OF.y = EE_JAW.i;
/**
 * CH_OPEN (r3, lips2): a "sh", "ch" or "j" is a soft flared mouth with the teeth apart. Stepped through frame by frame
 * against the voice ("job" 01 40.17-40.27, "sure" 01 40.97-41.17, "kitchen" 19 55.57-55.67) the CH was the mouth drawn in to
 * half its width round both rows of teeth with no dark between them: a small white block for four frames. Its lips ask less
 * (`ch`: funnel 1 -> 0.85, pucker 0.5 -> 0.32, the top lip's raise 0.2 -> 0.1) and the jaw under it is at least `jaw`
 * (the syllables' jaw fell to 0.05-0.16 there), so the upper teeth's edge, a dark line and the lower teeth's tips read
 * (the lips lab, `&set=`). A closure or an F/V still shuts over it. `&toyoff=chopen` off
 */
const CH_OPEN = { on: on3('chopen'), jaw: 0.2, ch: { lipFunnel: 0.85, lipPucker: 0.32, upperLipRaiseL: 0.1, upperLipRaiseR: 0.1 } as ChannelPose };
/**
 * DIPH_JAW (r3, lips2): a long "eye" or "ay" closes through its glide. The jaw held a diphthong's full opening to the vowel's
 * end and only then fell: Felix's "Fine." (01 82.37-82.73) and "nine." (83.57-83.83) were one wide mouth for eleven and nine
 * frames, a dead slot through the "ah-ee". From the glide's start (its lip key's, `gl` of the hold) less `lead` s to the
 * vowel's end the jaw eases down by `sag`, the fall after it as before; only where the hold is `min` s or longer (a short
 * one's fall already reads as the glide) and the glide is an "ee" (a rounded glide takes the jaw down by ROUND.jaw).
 * `&toyoff=diphjaw` off
 */
const DIPH_JAW = { on: on3('diphjaw'), sag: 0.35, lead: 0.03, min: 0.12 };
/**
 * OH_GLIDE (r3, lips2): the "oo" a long "oh" glides into ("don't", "know", "go", "no") comes in its own time. After a rounded
 * first half the glide's pucker led by ROUND.lead with no room kept (ROUND.glide kept it only for an open first half, "out"),
 * so it was whole before the "oh" began: Felix's "Don't" (16 30.50-31.07) was a small tight pucker from its first frame, an
 * "oo" where the voice says "oh". The first half now keeps ROUND.glide of its own span as an open one does: a tall oval for two
 * or three frames, then the pucker. `&toyoff=ohglide` off
 */
const OH_GLIDE = { on: on3('ohglide') };
/**
 * LOW_TEETH (r3, lips2): the lower teeth show as a row of tips on the widest open vowels. The reference's "ten", "back",
 * "stock" and "walked" have them along the bottom of the opening; ours never showed them, the lower lip riding up over the
 * row at any jaw. While an "ah", "eh" or "aw" vowel plays, the lower lip's pull-down (lowerLipDepress, 0.18-0.22 in the
 * shapes) rises to `k` as the played jaw opens from `from` to `to`: at 0.6 the tips are a thin line (the lips lab,
 * `&set=`), a mid or small vowel keeps the lip over them. Not under a bite or a closure. `&toyoff=lowteeth` off
 */
const LOW_TEETH = { on: on3('lowteeth'), k: 0.55, from: 0.42, to: 0.66, shapes: new Set(['A', 'E', 'AW']) };
/** each mouth shape's channels as the lip-sync plays them: face-rig.ts VISEME_CH with this round's changes over it */
export const SHAPE_CH: Record<string, ChannelPose> = {};
for (const v in VISEME_CH) {
  const base = { ...(VISEME_CH[v as VisemeCh] as ChannelPose), ...(ROUND_SOFT.on ? ROUND_SOFT.ch[v as VisemeCh] : undefined), ...(CH_OPEN.on && v === 'CH' ? CH_OPEN.ch : undefined) };
  const up = TEETH_SHOW.on ? TEETH_SHOW.up[v as VisemeCh] : undefined;
  if (up === undefined) SHAPE_CH[v] = base;
  else {
    const u0 = base.upperLipRaiseL ?? 0, u = u0 + (Math.max(u0, up) - u0) * TEETH_SHOW.k;
    SHAPE_CH[v] = { ...base, upperLipRaiseL: u, upperLipRaiseR: u };
  }
}
/**
 * SYLLABIC (r2): a syllabic l, n or 'd ("people", "little", "table", "isn't", "doesn't", "couldn't", "it'd": the dictionary's
 * one more vowel, an unstressed AH0 before its L, N or D, where the spelling has no vowel) gets its own small jaw beat, the
 * tongue making the l or n (its TONGUE key, TONGUE_JAW's gate). One jaw beat covered both syllables: "PEE-p'l" shut on its P and
 * stayed shut through the voice's "ul", "IZ-n't" through its "n". The beat is unstressed: at most `half` of the word's stressed
 * syllable (the studios' unstressed syllables open about half a stressed one, L0) and UNSTRESSED.jaw x the word's gain, by the
 * voice's level for it (LOUD). It's timed by the voice: the generator (tools/toyface/speechalign.mts) fits the word with the
 * consonant as one more syllable, the alternative fit `ALT.S` (the energy's peaks, the vowels' spans, its loudness); where the
 * voice gives it no peak of its own ("aren't" said "arnt"), no beat. The voice's fit also corrects the vowel: a one-peak fit
 * put the "i" of "isn't" (01~why-quit 21.18) on the voice's louder "n", 0.17 s late. `&toyoff=syllabic` off
 */
const SYLLABIC = { on: on2('syllabic'), half: 0.5 };
/**
 * LETTERS (r2): letters each followed by a full stop ("a.m.", "p.m.", "e.g.") are one spoken word said letter by letter, each
 * letter's name with its own vowel ("ay-em": LETTER_PH), over its own letter's time (the full stop after it is its name's
 * time); the generator fits their syllables to the voice (`ALT.L`). "a.m." was two words: a reduced "uh" and an "m" whose
 * closure stood over the voice's "em" (01 21.94-22.21, Felix: "by nine a.m."). Its stress is a content word's by acting's
 * stress, not an acronym's emphasis ("AI" keeps its own). `&toyoff=letters` off
 */
const LETTERS = { on: on2('letters'), re: /^(?:[A-Za-z]\.){2,4}(?![A-Za-z])/ };
/**
 * NUMBERS (r2): a number written in digits is said as its words ("2015" "twenty fifteen", "2024" "twenty twenty-four":
 * numberWords), each word over its share of the digits' time, its syllables fitted to the voice (`ALT.N`). Digits weren't
 * letters, so the mouth stayed shut through them: June's "In 2015," (02 17.94-18.82) and "In 2024," (04~real-case 4.43-5.55),
 * 0.9 and 1.1 s of speech with the lips pressed. `&toyoff=numbers` off
 */
const NUMBERS = { on: on2('numbers') };
/**
 * WORD_SPAN (r2): a word the voice's aligner misplaced is said where the voice says it. ElevenLabs' character times put a
 * phrase's first word late and squeezed ("So," 09~speed-limits 18.27-18.29 against the voice's 17.38-17.64; "Nobody" 16
 * 55.61-55.65 against 55.21-55.61; "Three" 19 51.28) and a sentence's last word late and long ("center." 18~enforce
 * 15.02-15.50 against 14.56-14.86, "file." 11, "full." 12): the mouth stayed shut while the voice spoke, then said the word in
 * the silence after it, open to 0.4-0.7. The generator (speechalign.mts) moves such a word onto the span the CTC letters give it
 * (tools/toyface/phonealign.py's character alignment of the clean clip) where the two disagree and the voice's energy says the
 * CTC is right, fits its syllables there and writes it as the alternative fit `ALT.W` with its new start and end (codes 4000,
 * 3000); buildTrack moves the word's letters onto it before anything reads them. `&toyoff=wordspan` off
 */
const WORD_SPAN = { on: on2('wordspan') };
/**
 * SPELL2 (r2, the sweep of every line's sounds against the dictionary, tools/toyface/cmuaudit.mts): an n before a soft g that
 * the dictionary says N JH is an n and a j ("strange", "danger", "engineer": read as "ng", the g's lips, pushed out as for "j",
 * were lost); an ss before a u it says SH is one ("pressure", "issue", read as an s); and two heteronyms by their line:
 * `hetero` (the metal's "led" in "turn lead into gold", 15 June; the broadcast's "lyve" in "Live! From the kitchen table!",
 * 09 June; both said with the spelling's other vowel). `&toyoff=spell2` off
 */
const SPELL2 = { on: on2('spell2'), hetero: { lead: { re: /\bturn lead into\b/i, ph: 'EH1' }, live: { re: /^\W*live!/i, ph: 'AY1' } } as Record<string, { re: RegExp; ph: string }> };
/**
 * HIATUS (anim-r2, `&toyoff=hiatus`): two vowels side by side that the voice says as two syllables where the spelling groups
 * them as one: "nuclear" (nu-clee-er), "idiot" (i-dee-ot), "liar" (li-er), "whoever" (who-ev-er), "obviously" (ob-vee-ous-ly),
 * "layer" (lay-er), "unfalsifiable" (-fi-a-ble). Each gets SPELL.hiatus's split (`words`: the letter, in the word as said, that
 * starts the second), so each syllable is its own jaw beat with the dictionary's vowel and stress; one beat said both ("liar"
 * one "ya", lips-r2's parked list). A new syllable count needs the voice's fit for it, as SYLLABIC's: the generator
 * (speechalign.mts) fits the split word to the voice's own peaks as the alternative fit `ALT.H` (`ALT.HS` with its syllabic
 * consonant too); where the voice gives the split no peak of its own, or WORD_SPAN moves the word, it stays as it was
 */
const HIATUS = { on: anim2On('hiatus'), words: { nuclear: [5], whoever: [3], obviously: [4], liar: [2], idiot: [3], layer: [3], unfalsifiable: [9] } as Record<string, number[]> };
/** the word's HIATUS split, if it has one (for the generator: its alternative fit) */
export const hiatusOf = (text: string) => !!HIATUS.words[text.toLowerCase().replace(/[^a-z']/g, '').replace(/'s$/, '')];
/**
 * the alternative fits the generator writes for round 2 (speechalign.mts), each under the word's first character's index +
 * its key: `S` a word with its syllabic consonant as a syllable (SYLLABIC), `W` a word moved to the voice's own time
 * (WORD_SPAN), `SW` both, `L` letters said by name (LETTERS), `N` + 10000 x j a number's j-th word (NUMBERS); anim-r2's `H` a
 * word with its HIATUS split, `HS` with its syllabic consonant too
 */
export const ALT = { S: 10000, W: 20000, SW: 30000, N: 40000, L: 90000, H: 100000, HS: 110000 };
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const under100 = (n: number): string[] => (n < 20 ? [ONES[n]] : n % 10 ? [TENS[Math.floor(n / 10)], ONES[n % 10]] : [TENS[n / 10]]);
const under1000 = (n: number): string[] => {
  const h = Math.floor(n / 100), r = n % 100;
  return [...(h ? [ONES[h], 'hundred'] : []), ...(r || !h ? under100(r) : [])];
};
/** a number in digits as its spoken words (NUMBERS): a year of 1100-2099 as two pairs ("twenty fifteen", "nineteen oh five"),
 *  else the cardinal ("two thousand five"); [] where it isn't one (decimals) */
export function numberWords(s: string): string[] {
  const d = s.replace(/,/g, '');
  if (!/^\d{1,6}$/.test(d)) return [];
  const n = Number(d);
  if (d.length === 4 && !s.includes(',') && n >= 1100 && n <= 2099 && !(n >= 2000 && n <= 2009)) {
    const lo = n % 100;
    return [...under100(Math.floor(n / 100)), ...(lo === 0 ? ['hundred'] : lo < 10 ? ['oh', ONES[lo]] : under100(lo))];
  }
  if (n < 1000) return under1000(n);
  const r = n % 1000;
  return [...under1000(Math.floor(n / 1000)), 'thousand', ...(r ? under1000(r) : [])];
}
/**
 * a line's words as buildTrack cuts them from its characters: each its characters [a, k) and text; round 2: a run of digits
 * is said as its number's words (`say`, NUMBERS) and letters each followed by a full stop are one word said by their names
 * (`letters`, LETTERS); the generator cuts the same way (tools/toyface/speechalign.mts)
 */
/**
 * a word's syllabic consonant (SYLLABIC): its index in the text, where the dictionary's first pronunciation has one vowel more
 * than the spelling's vowel groups, the last one an unstressed AH0 or IH0 before an L, N or D (and at most a T, D, S or Z after
 * it), on that consonant's letter after the word's last vowel group; else null. "people" (P IY1 P AH0 L) its l, "isn't" its n,
 * "it'd" its d
 */
export function syllabicOf(text: string): number | null {
  if (!PHONES.on || !/^[A-Za-z']+$/.test(text)) return null;
  const lc = text.toLowerCase(), bareS = lc.replace(/'s$/, '');
  if (PHONES.hetero.has(bareS)) return null;
  const sil = silentEs(lc);
  const kept: number[] = [];
  for (let k = 0; k < lc.length; k++) if (!sil.has(k) && isL(lc[k])) kept.push(k);
  const groups = vowelGroups(kept.map((k) => lc[k]), bareS);
  const pr = lexOf(bareS)?.[0];
  if (!groups.length || !pr || pr.filter((x) => PH_VOWEL.test(x)).length !== groups.length + 1) return null;
  let last = pr.length - 1;
  while (last >= 0 && !PH_VOWEL.test(pr[last])) last--;
  const tail = pr.slice(last + 1).join(' ');
  if (!/^(AH|IH)0$/.test(pr[last]) || !/^[LND]( [TDSZ])?$/.test(tail)) return null;
  const want = tail[0].toLowerCase();
  for (let q = groups[groups.length - 1].j; q < kept.length; q++) {
    const c = lc[kept[q]];
    if (VOWELS.includes(c)) return null;
    if (c === want) return kept[q];
  }
  return null;
}
export function speechWords(text: string): { a: number; k: number; text: string; say?: string[]; letters?: boolean }[] {
  const out: { a: number; k: number; text: string; say?: string[]; letters?: boolean }[] = [];
  const dig = (c: string | undefined) => NUMBERS.on && !!c && c >= '0' && c <= '9';
  let k = 0;
  while (k < text.length) {
    while (k < text.length && !isL(text[k].toLowerCase()) && !dig(text[k])) k++;
    if (k >= text.length) break;
    const a = k;
    if (dig(text[k])) {
      while (k < text.length && (dig(text[k]) || (/[,]/.test(text[k]) && dig(text[k + 1])))) k++;
      const say = numberWords(text.slice(a, k));
      if (say.length) out.push({ a, k, text: text.slice(a, k), say });
      continue;
    }
    if (LETTERS.on && (a === 0 || !isL(text[a - 1].toLowerCase()))) {
      const m = LETTERS.re.exec(text.slice(a));
      if (m) {
        k = a + m[0].length;
        out.push({ a, k, text: m[0], letters: true });
        continue;
      }
    }
    while (k < text.length && (isL(text[k].toLowerCase()) || /[A-Z]/.test(text[k]))) k++;
    if (k > a) out.push({ a, k, text: text.slice(a, k) });
  }
  return out;
}
const moodOf = (tag: string) => {
  const m = (MOODS.find(([, re]) => re.test(tag)) ?? ['neutral'])[0];
  return m === 'hurt' && LAUGH_MOOD.laugh.test(tag) && !LAUGH_MOOD.sad.test(tag) ? 'warm' : m;
};
/** a side's channel names: +1 the character's left */
const sided = (pose: Record<string, number>, side: number, w = 1): ChannelPose => {
  const o: ChannelPose = {};
  for (const k in pose) o[`${k}${side > 0 ? 'L' : 'R'}` as Channel] = pose[k] * w;
  return o;
};

const VOWELS = 'aeiouy';
const isL = (c: string) => /[a-z']/.test(c);

/**
 * THE VOWELS TAKE THE WORD'S TIME (SOUND_W, critic r17: "job" 40.22, "was" 40.47 slits with no jaw travel): the voice's
 * character timings are mostly an even split of the word (j, o, b 0.08 s each in "job"), so a vowel got no more time than
 * a consonant and the B's closure ate "job"'s open vowel after one frame. In speech the vowel is the long part. Each
 * letter's time is weighted (its own share × the weight) within the word's span: the first vowel of a group `vowel`, the
 * rest of the group `vowel2`; a silent final e, the second of a doubled consonant and the h of a digraph `quiet`; a stop at
 * the word's end (its closure is short) `stopEnd`; an apostrophe `apos`; else 1
 */
// (`weak`, run 6: an unstressed syllable's vowel (vowelGroups) is short, so the stressed one round it has the time: in
// "re-MEM-ber" the M's were 0.086 s apart and the "MEM" closed before it opened; and the B or P after an M is the M's own
// closure, `quiet`, "number", "remember", "computer")
const SOUND_W = { vowel: 1.9, vowel2: 1.0, weak: 1.15, quiet: 0.45, stopEnd: 0.8, apos: 0 };
/**
 * A SILENT E INSIDE A WORD (SILENT_E, run 5): the e that ends a stem before a `tail` ("some|body", "some|one", "some|times",
 * "care|ful", "safe|ty", "base|ment", "nine|teen", "side|ways", "home|work"), the e of an -es or -ed ending ("times", "makes",
 * "named", "used", "closed", "rules") unless it's said (after s, z, x, ch, sh, a c or a g: "places", "bridges"; after t or d,
 * or an r after a consonant: "wanted", "needed", "hundred"), the second e of "every" ("ev-ree") and the e of "aren't". It was
 * timed as a vowel (SOUND_W.vowel) and said as one: "some-eh-body" with its E between the M and the B, the e lost under the
 * closure and the word's other vowels squeezed. Now it's silent: no letter, its time to its neighbours, and the vowel before
 * it is long as before a final e ("base", "safe", "time"). `except`: words that say it
 */
const SILENT_E = {
  tail: /^(ly|ful|fully|ment|ments|ness|less|lessly|ty|teen|teens|body|bodies|one|ones|thing|things|time|times|where|how|what|way|ways|work|day|days|line|lines|place|places|self|selves|side|sides|cast|casts|caster|casters)$/,
  except: new Set(['element', 'elements', 'elementary', 'vehement', 'tenement', 'nicety', 'recipe', 'recipes', 'species', 'series', 'hundred', 'hundreds', 'kindred', 'hatred', 'sacred', 'naked', 'wicked', 'crooked', 'rugged', 'wretched', 'ragged', 'jagged', 'beloved']),
};
/** the indices of the silent e's inside a word (lower case; not its final e, reweigh's) */
function silentEs(w: string): Set<number> {
  const out = new Set<number>();
  if (SILENT_E.except.has(w)) return out;
  const n = w.length, V = (c: string | undefined) => !!c && VOWELS.includes(c);
  if (/^every/.test(w)) out.add(2);
  if (w === "aren't") out.add(2);
  for (let k = 2; k < n - 1; k++)
    if (w[k] === 'e' && !V(w[k - 1]) && /[aeiouy][^aeiouy']{1,2}$/.test(w.slice(0, k)) && SILENT_E.tail.test(w.slice(k + 1))) out.add(k);
  // (and the e of an 's after a consonant: "one's", "there's", "here's")
  if (n >= 4 && /[^aeiouy']e's$/.test(w) && [...w.slice(0, n - 4)].some((c) => V(c))) out.add(n - 3);
  if (n >= 4 && /[^aeiouy']e[sd]$/.test(w)) {
    const k = n - 2, c = w[k - 1], b = w[k - 2];
    const said = w[n - 1] === 's' ? /[szxcg]/.test(c) || (c === 'h' && /[cs]/.test(b)) : /[td]/.test(c) || (c === 'r' && !V(b));
    if (!said && [...w.slice(0, k - 1)].some((c) => V(c))) out.add(k);
  }
  return out;
}
function reweigh(text: string, t0: number[], t1: number[], sil: Set<number> = new Set(), weak: Set<number> = new Set()): { t0: number[]; t1: number[] } {
  const n = text.length;
  if (n < 2) return { t0, t1 };
  const lc = text.toLowerCase();
  const isV = (k: number) => VOWELS.includes(lc[k]) && !(lc[k] === 'y' && k === 0 && n > 1 && 'aeiou'.includes(lc[1]));
  const w: number[] = [];
  for (let k = 0; k < n; k++) {
    const c = lc[k], p = lc[k - 1] ?? '';
    if (c === "'") w.push(SOUND_W.apos);
    else if (isV(k)) {
      // (a final e after a consonant is silent, unless it's the word's only vowel: "the", "be")
      const silentE = c === 'e' && k === n - 1 && k > 1 && !isV(k - 1) && [...lc.slice(0, k)].some((_, j) => isV(j));
      w.push(silentE ? SOUND_W.quiet : k > 0 && isV(k - 1) ? SOUND_W.vowel2 : weak.has(k) ? SOUND_W.weak : SOUND_W.vowel);
    } else if ((c === p && !isV(k - 1)) || (c === 'h' && /[tscpwg]/.test(p)) || (c === 'k' && p === 'c') || (c === 'g' && p === 'n') || ('bp'.includes(c) && p === 'm')) w.push(SOUND_W.quiet);
    else if (k === n - 1 && 'bdgkpt'.includes(c)) w.push(SOUND_W.stopEnd);
    else w.push(1);
  }
  const a = t0[0], b = t1[n - 1];
  // (SILENT_E: a silent e's time goes to the letters either side of it)
  const raw = t0.map((x, k) => Math.max(1e-3, t1[k] - x));
  for (const k of sil) {
    const l = k > 0 ? k - 1 : k + 1, r = k < n - 1 ? k + 1 : k - 1;
    raw[l] += raw[k] / 2;
    raw[r] += raw[k] / 2;
    w[k] = 0;
  }
  const d = w.map((x, k) => raw[k] * x);
  const sum = d.reduce((s, x) => s + x, 0);
  if (!(sum > 0) || !(b > a)) return { t0, t1 };
  const o0: number[] = [], o1: number[] = [];
  let x = a;
  for (let k = 0; k < n; k++) {
    o0.push(x);
    x += ((b - a) * d[k]) / sum;
    o1.push(k === n - 1 ? b : x);
  }
  return { t0: o0, t1: o1 };
}

/**
 * letters said by name (LETTERS, and the generator's fit of them): each letter's name's letters, the names kept apart by an
 * apostrophe as the acronyms' are, and each name's vowel group (indices into `c`, first and last) with its dictionary vowel
 */
export function lettersSaid(word: string): { c: string[]; spans: [number, number][]; ph: string[]; at: number[] } {
  const c: string[] = [], spans: [number, number][] = [], ph: string[] = [], at: number[] = [];
  [...word.toLowerCase()].forEach((x) => {
    const lp = LETTER_PH[x];
    if (!lp) return;
    if (c.length) c.push("'");
    at.push(c.length);
    const s0 = c.length;
    for (const y of lp[0]) c.push(y);
    const v0 = s0 + [...lp[0]].findIndex((y) => VOWELS.includes(y));
    let v1 = v0;
    while (v1 < c.length && VOWELS.includes(c[v1])) v1++;
    spans.push([v0, v1 - 1]);
    ph.push(lp[1]);
  });
  return { c, spans, ph, at };
}
/** a word's letters with their times: as spoken (an acronym by its letters' names, spread over its time); round 2's `opt`:
 *  `letters` said by name over each letter's own span (LETTERS), `syl` a syllabic consonant's index in the text, one more
 *  syllable in the fit (SYLLABIC) */
function spoken(text: string, t0: number[], t1: number[], fit?: number[], lo?: number, hi?: number, nextC?: number, opt?: { letters?: boolean; syl?: number; hiatus?: boolean }): Letter[] {
  // (LETTERS: each letter's name over its own letter's span, its letters evenly; the voice's fit of the names' vowels)
  if (opt?.letters) {
    const S = lettersSaid(text);
    const out: Letter[] = [];
    let n = 0;
    [...text].forEach((x, k) => {
      const lp = LETTER_PH[x.toLowerCase()];
      if (!lp) return;
      const s0 = t0[k], s1 = t1[k], name = lp[0];
      if (out.length) out.push({ c: "'", t0: s0, t1: s0 });
      for (let j = 0; j < name.length; j++) out.push({ c: name[j], t0: s0 + ((s1 - s0) * j) / name.length, t1: s0 + ((s1 - s0) * (j + 1)) / name.length });
      const [v0, v1] = S.spans[n];
      out[v0].syl = { i: v0, j: v1 + 1, weak: false, prim: n === S.spans.length - 1, ph: S.ph[n] };
      n++;
    });
    if (fit && S.spans.length && fit.length >= S.spans.length && (fit.length - S.spans.length) % 2 === 0) {
      const rw = fitWord({ t0: out.map((x) => x.t0), t1: out.map((x) => x.t1) }, S.spans, fit, lo, hi);
      out.forEach((x, q) => ((x.t0 = rw.t0[q]), (x.t1 = rw.t1[q])));
      if (LOUD.on) for (let q = S.spans.length; q + 1 < fit.length; q += 2) if (fit[q] >= 5000 && fit[q] < 5000 + S.spans.length) out[S.spans[fit[q] - 5000][0]].loud = fit[q + 1];
    }
    return out;
  }
  // (PHONES.spokenAs: "Mr" is "mister", its letters over the word's time)
  const sa = PHONES.on ? PHONES.spokenAs[text.toLowerCase().replace(/[^a-z]/g, '')] : undefined;
  if (sa) {
    const a = t0[0], b = t1[t1.length - 1], n = sa.length;
    text = sa;
    t0 = [...sa].map((_, k) => a + ((b - a) * k) / n);
    t1 = [...sa].map((_, k) => a + ((b - a) * (k + 1)) / n);
    fit = undefined;
  }
  const word0 = text.replace(/[^A-Za-z']/g, '');
  // (PHONES: an acronym's plural, "AIs", is its letters' names and a z; it was said as a word, "ays")
  const plural = PHONES.on && /^[A-Z]{2,4}s$/.test(word0);
  const word = plural ? word0.slice(0, -1) : word0;
  if (word.length >= 2 && word.length <= 4 && word === word.toUpperCase() && /[A-Z]/.test(word)) {
    const out: Letter[] = [];
    const a = t0[0], b = t1[t1.length - 1];
    const L = word.length + (plural ? 1 : 0);
    // (PHONES: each letter's name one vowel group, kept apart by an apostrophe, with its vowel (LETTER_PH): "AI"'s letters
    // as names, "ey" "ahi", ran together into "eya-hi", "ay-ee", and the I lost its "eye")
    const ph = PHONES.on && [...word].every((c) => LETTER_PH[c.toLowerCase()]);
    for (let k = 0; k < L; k++) {
      const lp = ph && k < word.length ? LETTER_PH[word[k].toLowerCase()] : undefined;
      const name = k >= word.length ? 'z' : lp ? lp[0] : LETTER_NAMES[word[k].toLowerCase()] ?? word[k].toLowerCase();
      const s0 = a + ((b - a) * k) / L, s1 = a + ((b - a) * (k + 1)) / L;
      if (lp && k > 0) out.push({ c: "'", t0: s0, t1: s0 });
      const at = out.length;
      for (let j = 0; j < name.length; j++) out.push({ c: name[j], t0: s0 + ((s1 - s0) * j) / name.length, t1: s0 + ((s1 - s0) * (j + 1)) / name.length });
      if (lp) {
        const v0 = at + [...name].findIndex((c) => VOWELS.includes(c));
        let v1 = v0;
        while (v1 < out.length && VOWELS.includes(out[v1].c)) v1++;
        out[v0].syl = { i: v0, j: v1, weak: false, prim: k === word.length - 1, ph: lp[1] };
      }
    }
    return out;
  }
  const out: Letter[] = [];
  const plain = /^[A-Za-z']+$/.test(text);
  const sil = plain ? silentEs(text.toLowerCase()) : new Set<number>();
  // (vowelGroups on the letters as said, mapped back to the text's: the unstressed vowels are short, SOUND_W.weak)
  const kept: number[] = [];
  for (let k = 0; k < text.length; k++) if (!sil.has(k) && isL(text[k].toLowerCase())) kept.push(k);
  const bareS = text.toLowerCase().replace(/[^a-z']/g, '').replace(/'s$/, '');
  const groups = vowelGroups(kept.map((k) => text[k].toLowerCase()), bareS, !!opt?.hiatus);
  const weak = new Set<number>();
  for (const g of groups) if (g.weak) for (let q = g.i; q < g.j; q++) weak.add(kept[q]);
  let rw = plain ? reweigh(text, t0, t1, sil, weak) : { t0, t1 };
  // (ALIGN.share: a fit whose last syllable lies past the word's own end, on the next word's first syllable (within `share` s
  // of it), took the next word's voice: "If" of "If we" (17 9.05) and "if" of "if you're" (19 43.77) were fitted onto
  // "we"'s and "you're"'s peaks, so their f's bite came after the next word's rounding, over its voice (review-r12-c); the
  // aligner's letters stand for it)
  // (SYLLABIC: the syllabic consonant one more syllable of the fit, in its place among the vowel groups)
  const sp: [number, number][] = groups.map((g) => [kept[g.i], kept[g.j - 1]] as [number, number]);
  if (opt?.syl !== undefined && kept.includes(opt.syl)) {
    sp.push([opt.syl, opt.syl]);
    sp.sort((p, q) => p[0] - q[0]);
  }
  const nS = sp.length;
  if (fit && nextC !== undefined && nS && fit[nS - 1] > t1[t1.length - 1] && fit[nS - 1] > nextC - ALIGN.share) fit = undefined;
  // (SPEECH_ALIGN: the syllables' centres from the clean voice clip; the letters warped onto them, the word's ends kept)
  // (FV_HISS: a word that starts on an F or a V, its first vowel's letter)
  const fa = text.search(/[A-Za-z]/);
  const fvK = FV_HISS.on && nS && fa >= 0 && /^(f|v|ph)/i.test(text.slice(fa)) && sp[0][0] > fa ? sp[0][0] : -1;
  if (fit && fit.length >= nS && (fit.length - nS) % 2 === 0 && nS) rw = fitWord(rw, sp, fit, lo, hi, fvK);
  // (SILENT_E: the letter before a silent e ends a stem: the vowel before it reads it, "base" in "basement")
  for (let k = 0; k < text.length; k++) {
    if (sil.has(k)) {
      if (out.length && !/^every/i.test(text)) out[out.length - 1].stemE = true;
      continue;
    }
    if (isL(text[k].toLowerCase())) out.push(opt ? { c: text[k].toLowerCase(), t0: rw.t0[k], t1: rw.t1[k], ti: k } : { c: text[k].toLowerCase(), t0: rw.t0[k], t1: rw.t1[k] });
  }
  for (const g of groups) if (out[g.i]) out[g.i].syl = g;
  // (LOUD: each syllable's level against its line, the generator's code 5000 + its index, on its vowel group's first letter;
  // SYLLABIC's on its consonant)
  if (fit && LOUD.on)
    for (let q = nS; q + 1 < fit.length; q += 2)
      if (fit[q] >= 5000 && fit[q] < 5000 + nS) {
        const o = nS === groups.length ? groups[fit[q] - 5000].i : kept.indexOf(sp[fit[q] - 5000][0]);
        if (out[o]) out[o].loud = fit[q + 1];
      }
  return out;
}
/** `ti`: the letter's index in the word's text (round 2's options) */
type Letter = { c: string; t0: number; t1: number; stemE?: boolean; syl?: Syllable; loud?: number; ti?: number };

/**
 * THE CLEAN VOICE'S TIMING (SPEECH_ALIGN, src/show/speech-align.ts, generated by tools/toyface/speechalign.mts, run 6): the
 * aligner's letters were off the voice by 0.04-0.07 s on average (tools/toyface/voicepeak.py; "nobody's" 01 47.0: its first
 * vowel 0.12 s late). Where the clean clip's energy gives a word's syllables (its peaks, one per syllable), the word's letters
 * are warped piecewise-linearly so each syllable's centre lands on its peak, the word's two ends kept; a fit that would cross
 * itself or move a centre more than `max` s from reweigh's is ignored (the aligner's letters stand); the word's onset moves with an earlier first
 * syllable and its coda with a later last one, up to `gap` s from the words round it. Measured (tools/toyface/mouthpeak.mts, the
 * middle of each one-syllable word's vowel as the mouth plays it vs the clean energy peak): the spread 0.052 -> 0.037 s on 01
 * (within a frame 42% -> 69%), 0.056 -> 0.042 on 16 (40 -> 66%), 0.046 -> 0.034 on 19 (50 -> 60%); the jaw's turns 5.39 ->
 * 5.19 a second (the syllables spaced as the voice spaces them); closures unchanged. Off: TOY_ALIGN=0 (node) or &toyalign=0
 */
// (max 0.35: the generator holds a fit within 0.15 s of the aligner's raw letters (0.25 for a one-syllable word), and reweigh's
// letters can sit 0.15+ from those, "nobody's" 01 47.0, whose n had 0.16 s: at 0.15 its fit was refused)
const ALIGN = { max: 0.35, gap: 0.01, share: ALIGN_SHARE() };
/**
 * PHONETIME (L7, pixar-lips r1): the lips' consonants (b/p/m, f/v, w, th) at the voice's own time. The generator
 * (tools/toyface/speechalign.mts) aligns every clean clip letter by letter with a wav2vec2 character CTC
 * (tools/toyface/phonealign.py) and writes each such letter's time where the dictionary says the sound and it lies within
 * 0.1 s of the voice aligner's letter (SPEECH_ALIGN code 6000 + its index); fitWord warps the word's letters onto them with
 * the syllables' peaks, keeping each only where the warp stays in order (a bad one drops alone, never the fit). The voice
 * aligner's characters are an even split of each word, so a word's first b or f could sit 30-60 ms off its sound, and only
 * the b/p/m between two vowels had the voice's time. `&toyoff=phonetime` off
 */
const PHONETIME = { on: lipsOn('phonetime') };
/** `&toyalignshare=0` (TOY_ALIGN_SHARE=0) off: -Infinity, never shared */
function ALIGN_SHARE() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyalignshare') : (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.TOY_ALIGN_SHARE;
  return q === '0' ? -Infinity : 0.08;
}
const ALIGN_ON = (() => {
  if (typeof location !== 'undefined') return new URLSearchParams(location.search).get('toyalign') !== '0';
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.TOY_ALIGN !== '0';
})();
/**
 * THE VOWELS' LENGTH FROM THE VOICE (SPEECH_VOWEL, run 7): where the generator wrote a syllable's vowel as the voice holds it
 * (the frames round its energy peak within FIT.vowel dB, speechalign.mts), its vowel group's first letter starts and its last
 * ends there, anchors in the same warp. The aligner gives a vowel ~53 ms of a word (an even split of its letters) where the
 * voice holds it ~90 ms: "basement" (18 40.17) said its "a" in 50 ms between the B's release and the S's clamp. A vowel only
 * lengthens (an anchor is kept where the voice starts the vowel earlier or ends it later than the syllables' warp has it: held
 * to the voice's shorter vowels too, the mouth's vowels were seen less, vowelvis), and by at most `SPEECH_VOWEL_TAKE` of the
 * letter beside it (the voice's loud span runs on into a nasal or a liquid); anchors that would cross the others are
 * dropped (the syllables' fit stands). `&toyvowelspan=0` (or TOY_VOWEL=0) turns it off
 */
const SPEECH_VOWEL_TAKE = 0.5;
const SPEECH_VOWEL_ON = (() => {
  if (typeof location !== 'undefined') return new URLSearchParams(location.search).get('toyvowelspan') !== '0';
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.TOY_VOWEL !== '0';
})();
/**
 * FV_HISS (anim-r2, `&toyoff=fvhiss`): a word that starts on an F or a V ("Fine", "very", "phone") starts its first vowel where
 * the voice starts it (the generator's vowel span, SPEECH_VOWEL's start anchor) also when that's later than the syllables'
 * warp has it, so the bite holds through the voice's "fff" and lets go into the vowel. The warp runs a word's onset straight to
 * its first syllable's energy peak, so a long hiss before a vowel whose peak comes early ("Fine." after Felix's sigh, 01 82.15
 * to 82.38) put the vowel 0.08 s early: the lip let go 0.07 s into the hiss and the open "ah" showed for 0.15 s of "fff"
 * (pixar-release's parked item). Only that one anchor, and the vowel keeps at least `share` of its warped length
 */
const FV_HISS = { on: anim2On('fvhiss'), share: 0.5 };
/** `fvK`: the letter (in the word) that starts its first vowel, if the word starts on an F or V (FV_HISS), else -1 */
function fitWord(rw: { t0: number[]; t1: number[] }, spans: [number, number][], fit: number[], lo = -Infinity, hi = Infinity, fvK = -1) {
  const n = rw.t0.length, a = rw.t0[0], b = rw.t1[n - 1];
  const cs = spans.map(([k0, k1]) => (rw.t0[k0] + rw.t1[k1]) / 2);
  // (after the syllables, a closure's letter index and time: its anchors join the syllables', in order; a vowel group's first
  // letter + 1000 and its start, its last + 2000 and its end, SPEECH_VOWEL)
  const cl: [number, number][] = [], vw: [number, number, number, number][] = [], ct: [number, number][] = [];
  // (codes 3000 / 4000: the word's new end / start where the generator moved a vowel across the aligner's boundary, FIT.borrow)
  let endT: number | undefined, startT: number | undefined;
  for (let q = spans.length; q + 1 < fit.length; q += 2) {
    const i = fit[q];
    if (i === 3000) endT = fit[q + 1];
    else if (i === 4000) startT = fit[q + 1];
    else if (i >= 0 && i < n) cl.push([(rw.t0[i] + rw.t1[i]) / 2, fit[q + 1]]);
    else if (i >= 1000 && i < 1000 + n) vw.push([rw.t0[i - 1000], fit[q + 1], -1, i - 1000]);
    else if (i >= 2000 && i < 2000 + n) vw.push([rw.t1[i - 2000], fit[q + 1], 1, i - 2000]);
    // (PHONETIME: a consonant the lips make at the voice's own time, the CTC letters')
    else if (PHONETIME.on && i >= 6000 && i < 6000 + n) ct.push([(rw.t0[i - 6000] + rw.t1[i - 6000]) / 2, fit[q + 1]]);
  }
  fit = fit.slice(0, spans.length);
  // (the word's onset moves with its first syllable when that comes earlier, its coda with its last when that comes later, as far
  // as the words round it: anchored, "smarter" (08 24.1) kept its start while its "a" came 0.07 s earlier, and the S and the M
  // were squeezed into 0.025 s)
  const a2 = startT ?? Math.max(Math.min(a, lo), a + Math.min(0, fit[0] - cs[0])), b2 = endT ?? Math.min(Math.max(b, hi), b + Math.max(0, fit[fit.length - 1] - cs[cs.length - 1]));
  const build = (extra: [number, number][]) => {
    const inner = [...cs.map((x, q) => [x, fit[q]] as [number, number]), ...cl, ...extra].sort((p, q) => p[0] - q[0]);
    const xs = [a, ...inner.map((p) => p[0]), b], ys = [a2, ...inner.map((p) => p[1]), b2];
    for (let q = 1; q < xs.length; q++) if (!(xs[q] > xs[q - 1]) || !(ys[q] > ys[q - 1])) return null;
    for (let q = 1; q < xs.length - 1; q++) if (Math.abs(ys[q] - xs[q]) > ALIGN.max) return null;
    return (x: number) => {
      let q = 1;
      while (q < xs.length - 1 && x > xs[q]) q++;
      const u = (x - xs[q - 1]) / (xs[q] - xs[q - 1]);
      return ys[q - 1] + (ys[q] - ys[q - 1]) * Math.max(0, Math.min(1, u));
    };
  };
  const w0 = build([]);
  if (!w0) return rw;
  // (SPEECH_VOWEL: a vowel only ever lengthens to the voice's, never shortens: a start anchor only where the voice starts it
  // earlier than the syllables' warp does, an end only where it ends later)
  // (and it takes at most SPEECH_VOWEL_TAKE of the letter next to it: the voice's loud span runs on into an m, n, l, r or w, and
  // taken whole, the M of "most" (17~china 13.0) was squeezed to 10 ms and the lips snapped from shut to a funnel)
  const ext: [number, number][] = [];
  if (SPEECH_VOWEL_ON)
    for (const [x, y, s, k] of vw) {
      const w = w0(x);
      if (s < 0 && k > 0 && y < w - 0.005) ext.push([x, Math.max(y, w - SPEECH_VOWEL_TAKE * (w - w0(rw.t0[k - 1])))]);
      else if (s > 0 && k < n - 1 && y > w + 0.005) ext.push([x, Math.min(y, w + SPEECH_VOWEL_TAKE * (w0(rw.t1[k + 1]) - w))]);
      // (FV_HISS: the first vowel after a word's F/V starts later, where the voice starts it, keeping `share` of its length)
      else if (FV_HISS.on && s < 0 && k === fvK && k === spans[0][0] && y > w + 0.005) ext.push([x, Math.min(y, w + FV_HISS.share * (w0(rw.t1[spans[0][1]]) - w))]);
    }
  // (PHONETIME: the consonants' anchors with the vowels', each kept only where the warp stays in order and within ALIGN.max;
  // one out of order drops the CTC's alone, never the fit)
  let ctOk = ct;
  if (ct.length && !build([...ext, ...ct])) ctOk = ct.filter((x) => build([...ext, x]));
  const warp = (ctOk.length ? build([...ext, ...ctOk]) : null) ?? (ext.length ? build(ext) : null) ?? w0;
  return { t0: rw.t0.map(warp), t1: rw.t1.map(warp) };
}
/** a plain word's syllables as spoken() reads them: each group's first and last letter (indices in the word), for the generator */
export function syllableSpans(text: string, hi = false): [number, number][] | null {
  if (!/^[A-Za-z']+$/.test(text) || (text.length <= 4 && text === text.toUpperCase() && /[A-Z]/.test(text) && text.replace(/'/g, '').length >= 2)) return null;
  const lc = text.toLowerCase();
  const sil = silentEs(lc);
  const kept: number[] = [];
  for (let k = 0; k < text.length; k++) if (!sil.has(k) && isL(lc[k])) kept.push(k);
  return vowelGroups(kept.map((k) => lc[k]), lc.replace(/'s$/, ''), hi).map((g) => [kept[g.i], kept[g.j - 1]]);
}
type Syllable = { i: number; j: number; weak: boolean; prim: boolean; ph?: string };

/**
 * A WORD'S SYLLABLES (vowelGroups, run 6): the vowel groups of `c` (the word's letters as said: no silent e's) as buildTrack
 * reads them, each with its stress. `weak`: unstressed, by UNSTRESSED (an ending's vowel, a `pre` word's first) or by STRESS
 * (every syllable of a listed word but its stressed ones); `prim`: STRESS's primary stress (its jaw STRESS.prim more). The
 * time (reweigh: SOUND_W.weak) and the jaw (UNSTRESSED.jaw) both read it
 */
// (`hi`: with the word's HIATUS split, when its fit is the voice's for it)
function vowelGroups(c: string[], bareS: string, hi = false): Syllable[] {
  const out: Syllable[] = [];
  const isV = (x: string | undefined) => !!x && VOWELS.includes(x);
  let i = 0;
  if (c[0] === 'y' && c.length > 1 && isV(c[1])) i = 1;
  while (i < c.length) {
    while (i < c.length && !isV(c[i])) {
      if (c[i] === 'g' && c[i + 1] === 'u' && isV(c[i + 2]) && c[i - 1] !== 'n') { i += 2; continue; }
      if (c[i] === 'q' && c[i + 1] === 'u') { i += 2; continue; }
      const two = c[i] + (c[i + 1] ?? '');
      i += two === 'ch' && SPELL.chK.test(bareS) ? 2 : c[i] === 's' && c[i + 1] === 'u' && SPELL.sSh.test(bareS) ? 1 : consonant(two).n;
      if (c[i - 1] === 'b' && c[i] === 'u' && SPELL.uSilent.has(bareS)) i++;
    }
    if (i >= c.length) break;
    let j = i;
    while (j < c.length && isV(c[j])) j++;
    if (i > 0 && c[i] === 'y' && j > i + 1) j = i + 1;
    if (j - i >= 2 && c[j - 1] === 'i' && c[j] === 'n' && c[j + 1] === 'g') j--;
    for (const h of SPELL.hiatus[bareS] ?? []) if (h > i && h < j) j = h;
    if (hi) for (const h of HIATUS.words[bareS] ?? []) if (h > i && h < j) j = h;
    const grp = c.slice(i, j).join('');
    const before = c.slice(0, i).some((x) => isV(x));
    if (grp === 'e' && j === c.length && i > 1 && before && !SPELL.saidE.has(bareS)) break;
    const fol = c.slice(j);
    const end = (grp + fol.join('')).replace(/'/g, '');
    const pre = !before && fol.some((x) => isV(x)) && UNSTRESSED.pre.has(bareS);
    const weak = (before && UNSTRESSED.ending.test(end)) || (before && !!UNSTRESSED.after[end]?.test(c.slice(0, i).join(''))) || pre;
    out.push({ i, j, weak, prim: false });
    i = j;
  }
  const st = STRESS.words[bareS];
  if (st && st.length && out.length > 1)
    out.forEach((g, n) => {
      g.weak = !st.includes(n);
      g.prim = n === st[0];
    });
  // (PHONES: each group's vowel from the dictionary, and in a longer word not in STRESS's list (hand-set for the rhythm:
  // "nobody" is NO-buh-dee, not the dictionary's NO-BAH-DEE) its stress; a one-syllable word is never weak: "yes" was an
  // ending's unstressed "-es" after its y)
  const lv = out.length ? lexVowels(bareS, out.length) : null;
  if (lv)
    out.forEach((g, n) => {
      g.ph = lv[n];
      const s = +lv[n][2];
      if (out.length === 1) g.weak = false;
      else if (!st?.length) (g.weak = s === 0), (g.prim = s === 1);
    });
  return out;
}
/** a word's syllables as lipsync says them (for the probes in tools/toyface: stress.mts) */
export const syllablesOf = (word: string) => {
  const w = word.toLowerCase().replace(/[^a-z']/g, '');
  const sil = silentEs(w);
  const c = [...w].filter((_, k) => !sil.has(k));
  return vowelGroups(c, w.replace(/'s$/, '')).map((g) => ({ ...g, grp: c.slice(g.i, g.j).join('') }));
};

/**
 * WORDS THE SPELLING MISREADS (natural speech, run 4): `uh` words whose o is a short "uh" (an open, unrounded A at `uhJaw`),
 * not the long, rounded "oh" a final e gives ("one" 36 times in the scripts, "some", "done", "come", "love" all said "oh");
 * `short` words whose vowel stays short before a suffix (LONG_OPEN)
 */
const MISREAD = {
  // (run 5: the "some" of "something" 11, "somebody" 10, "someone", "somewhere" was a rounded "oh"; "what" 20, "whatever", "what's"
  // an open "ah" at 0.95, said "wut")
  uh: new Set(['one', 'ones', 'done', 'none', 'some', 'come', 'comes', 'become', 'becomes', 'love', 'loves', 'loved', 'above', 'glove', 'gloves', 'shove', 'son', 'won', 'ton', 'front', 'month', 'months', 'money', 'nothing', 'mother', 'other', 'others', 'brother', 'another', 'oven', 'among', 'wonder', 'once', 'does', "doesn't", 'everyone', 'anyone', 'handsome', 'something', 'somebody', 'someone', 'somewhere', 'sometimes', 'somehow', 'somewhat', 'what', "what's", 'whatever',
    // (run 5, the sweep beyond the top 160: an o or u said "uh")
    'cover', 'covered', 'discover', 'discovered', 'discovers', 'recover', 'govern', 'government', 'dozen', 'monkey', 'company', 'companies', 'punish', 'punished', 'punishment', 'study', 'studied', 'studies', 'studying', 'gonna']),
  uhJaw: 0.6,
  short: new Set(['water', 'having', 'giving', 'living', 'coming', 'given', 'driven', 'seven', 'eleven', 'never', 'ever', 'river', 'cover', 'over']),
  // (run 5: `oo` words whose o or ou is an "oo", a small rounded U at `ooJaw`, not the open "oh" (O, jaw 0.8) or the "oh-oo"
  // glide (O -> U, 0.74) the spelling gives: "you" 58 times in the scripts, "to" 45, "do" 15; and "does" is a short "uh")
  oo: new Set(['to', 'do', 'who', 'two', 'into', 'onto', 'you', "you're", "you've", "you'll", 'your', 'yours', 'through', 'move', 'moved', 'lose', 'prove', 'whose', 'whom', 'group', 'soup', 'youth', 'doing', 'whoever']),
  ooJaw: 0.32,
  // (`shortE`: words whose vowel stays short before a consonant and a final e, "have" (12 in the scripts, said "hayv"), "give"
  // (7, "guyv"), "live", "notice"; `ee`: an i said "ee", "machine", "police")
  shortE: new Set(['have', 'give', 'gives', 'live', 'lives', 'notice', 'furnace', 'alternative', 'native', 'active', 'promise', 'purpose', 'office', 'service', 'justice', 'practice', 'engine', 'imagine', 'determine', 'opposite', 'definite', 'minute', 'favorite', 'recipe', 'recipes']),
  ee: new Set(['machine', 'machines', 'police', 'magazine', 'routine', 'unique', 'prestige']),
  // (`wOne`: the "one" said "wun" gets a W's pucker (`wLips`) from `wLead` s before its vowel: "one" is in the scripts 49 times
  // with "everyone" and "anyone", and said "uhn" it lost its w)
  wOne: /^(one|ones|once|everyone|anyone|someone|noone|no-one)$/,
  // (`body`: the o of "-body" is the short "ah" (AW): "nobody" 18 in the scripts, "somebody" 10, "everybody" 6 said "boh-dee", an
  // open o before a consonant and a vowel)
  body: /^(body|nobody|somebody|everybody|anybody|bodies|copy|copies|copied)$/,
  // (wLead 0.09, wHold 0.05 (the W held that far into the vowel and the jaw waiting for it, as W_HOLD after a spelled w),
  // pucker 1.0: at 0.04 s, no hold and 0.7 the w never showed, "one" read "un" and "once" "unce" (11~balance 5.92, 10 20.50,
  // 03~look-inside 12.81 and 14.09, 13~ai-checks-ai "one try"; review r9's lip-sync survey))
  wLead: 0.09,
  wHold: 0.05,
  wLips: { lipPucker: 1.0, lipFunnel: 0.35 } as ChannelPose,
};
/**
 * MORE WORDS THE SPELLING MISREADS (SPELL, run 5: the sweep of every word in the scripts, tools/toyface/wordsyl.mts). Each
 * set says how its word's vowel sounds where the letter rules go wrong:
 *   `aw` a first o said "ah" (AW): "honest", "model", "monitor", "product", "dollar", "gone" (were a long "oh");
 *   `shortEA` an ea said "eh": "death", "head", "ready", "already", "heavy", "weapons" (were "ee");
 *   `eaR` an ea said "er": "earth", "learn", "heard", "early", "research" (were "ee");
 *   `eiEE` an ei said "ee": "being", "either", "weird" (were "ay"); `eE` an ie said "eh": "friend";
 *   `eeFirst` a first e said "ee": "even", "equal", "secret", "recent", "detail";
 *   `longA`, `longI` a first a said "ay", an i "eye": "strange", "change", "data", "Ada", "table"; "china", "tiny";
 *   `ooShort` a u said with the small "oo" of "put", "pull", "full", "push", "sugar" (were "uh");
 *   `saidE` a final e said "ee": "maybe", "recipe";
 *   `ai` a y or a ui said "eye": "guy", "buy";
 *   `uSilent` the u of "build", "built", "buy" (with gu before a vowel, "guess", "guide", "guy", the u is silent);
 *   `chK` words whose ch is a k: "technology", "school", "alchemist", "character";
 *   `sSh` words whose s is "sh": "sure", "sugar"; `wSilent` a silent w ("answer", "password"; and a first wr, "write");
 *   `lSilent` a silent l ("talk", "would", "could", "should", "half", "calm": its L key, the tongue up and the jaw half shut,
 *   closed "Talk me" two frames early, 01 84.57-84.65, run 7).
 * And by rule (vowelShape): an a after a w is "ah" ("want", "watch", "water") or before an r "or" ("war", "warning", "reward");
 * an o after a w before an r is "er" ("work", "world", "worse", "worry"); an a before l + a consonant is "aw" ("all",
 * "small", "talk", "always", "also"), as is an au ("because", "paused") or an aw ("law", "claws"); an ur is "er" ("turn",
 * "hurt"); -ture and -sure are "cher", "zher" ("nature", "pressure"); a long a or o before an r doesn't glide ("care" is
 * "air", "more" "or"); a long e is "ee" ("these"); an ew is "oo" ("new", "few", "knew"); an i before gh, nd, ld, gn or mb is
 * "eye" ("right", "might", "find", "mind", "sign", "climb"); "any", "many" are "eh"; an ie in a one-syllable word or -fied is
 * "eye" ("die", "tried", "ties"); a ue is "oo" ("values", "true"); an ei or ai before r is "air" ("their", "air"); "door",
 * "floor" are "or"; and qu is a w ("question", "quit", "quite")
 */
/** the lax oo (SPELL.ooLax) as UL, a loose rounding; look-dev: `&toyoolax=0` off */
const OO_LAX = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyoolax') === '0') };
const SPELL = {
  aw: new Set(['honest', 'honestly', 'modern', 'proper', 'properly', 'promise', 'product', 'products', 'project', 'projects', 'comment', 'comments', 'common', 'model', 'models', 'monitor', 'monitors', 'novel', 'positive', 'possible', 'possibly', 'probably', 'obvious', 'obviously', 'hospital', 'document', 'documents', 'dollar', 'dollars', 'logic', 'logical', 'follow', 'following', 'gone', 'copied', 'operator', 'operators', 'optimize', 'rocket', 'rockets', 'body', 'bodies']),
  shortEA: new Set(['death', 'dead', 'head', 'heads', 'headed', 'ahead', 'heavy', 'ready', 'already', 'bread', 'breath', 'breakfast', 'health', 'healthy', 'wealth', 'weather', 'feather', 'leather', 'measure', 'pleasure', 'treasure', 'instead', 'spread', 'spreading', 'thread', 'threat', 'threats', 'sweat', 'meant', 'dealt', 'deaf', 'jealous', 'steady', 'weapon', 'weapons', 'warheads', 'yeah']),
  eaR: new Set(['earth', 'learn', 'learned', 'learning', 'learns', 'early', 'earlier', 'heard', 'search', 'searched', 'searching', 'research', 'researcher', 'researchers', 'earn', 'earned', 'earning', 'pearl']),
  eaAY: new Set(['great', 'break', 'breaks', 'steak']),
  eiEE: new Set(['being', 'beings', 'either', 'neither', 'receive', 'received', 'ceiling', 'seize', 'protein', 'proteins', 'weird']),
  eE: new Set(['friend', 'friends', 'friendly', 'friendship']),
  eeFirst: new Set(['even', 'evening', 'evil', 'equal', 'equally', 'secret', 'secrets', 'recent', 'recently', 'decent', 'detail', 'details', 'legal', 'female', 'region', 'regions', 'zero']),
  longA: new Set(['strange', 'stranger', 'change', 'changes', 'changed', 'changing', 'range', 'arrange', 'exchange', 'danger', 'dangerous', 'data', 'ada', 'stadium', 'radio', 'basic', 'basically', 'nation', 'patient', 'station', 'ancient', 'april', 'apron', 'bacon', 'crazy', 'lazy', 'baby', 'lady', 'navy', 'paper', 'papers', 'basis', 'agent', 'agents', 'able', 'table', 'tables', 'fable', 'cable', 'stable', 'sable']),
  longI: new Set(['china', 'tiny', 'item', 'items', 'climate', 'client', 'clients', 'private', 'pilot', 'silent', 'iron', 'idea', 'ideas', 'title', 'final', 'rival', 'rivals', 'vital', 'spider', 'quiet', 'quietly', 'diet', 'science', 'giant']),
  /**
   * two vowels side by side said as two syllables (the letter, in the word as said, that starts the second): "re|act",
   * "i|de|a", "qui|et", "sta|di|um", "se|ri|ous" were one vowel ("reet", "eye-dee", "kweet")
   */
  hiatus: { react: [2], reacts: [2], reacted: [2], idea: [3], ideas: [3], quiet: [3], quietly: [3], diet: [2], science: [3], stadium: [5], serious: [4], period: [4], video: [4], radio: [4], area: [3], create: [3], created: [3] } as Record<string, number[]>,
  ooShort: new Set(['put', 'puts', 'putting', 'push', 'pushed', 'pushing', 'pull', 'pulled', 'pulling', 'pulls', 'full', 'fully', 'bull', 'bush', 'sugar', 'cushion', 'butcher', 'bullet']),
  saidE: new Set(['maybe', 'recipe', 'recipes', 'cafe', 'karate', 'coyote', 'sesame', 'acne', 'apostrophe', 'catastrophe', 'simile', 'epitome']),
  ai: new Set(['guy', 'guys', 'buy', 'buys', 'buying']),
  uSilent: new Set(['build', 'builds', 'building', 'buildings', 'built', 'buy', 'buys', 'buying']),
  chK: /^(tech|chem|chor|chao|chara|chrom|chris|sch|mech|psych|alchem|archit|orch|stomach|ache|echo)/,
  sSh: /^(sure|surely|sugar|assure|insur)/,
  oR: new Set(['door', 'doors', 'floor', 'floors', 'poor']),
  /** an oo said with the lax, lightly rounded vowel of "put" (not the "oo" of "food"): UL's loose rounding, not U's full
   *  round: "Good" (18 22.5) puckered 1.18 with the funnel 0.67 over the jaw's 0.2, a dark round hole, for 0.3 s from the
   *  silence before it (run 8) */
  ooLax: /^(good|goods|goodness|goodnight|goodbye|book|books|book's|look|looks|looked|looking|took|cook|cooks|cooked|cooking|foot|wood|wooden|stood|understood|hood|childhood|hook|hooked|shook|wool)$/,
  /** a silent w after an s (and a word-initial wr: "write", "wrong", "wrote", "written") */
  wSilent: /^(answer|password|sword)/,
  // (`wSilentT`: the w after the t of "two": it played as a W, a full pucker 150 ms ahead of the word in silence, "tw-ah",
  // 17~china 6.92, review r9)
  wSilentT: /^twos?$/,
  /** a silent l before its k, d, f or m (run 7): "talk", "walk", "would", "could", "should", "folk", "half", "calm" */
  lSilent: /^(would|could|should|talk|walk|chalk|stalk|folk|yolk|half|calf|calm|palm|balm|salmon)/,
  /** an i said "eye" before these (and not in `iShort`) */
  iLong: /^(gh|gn(s|ed|ing)?$|mb(s|ed|ing)?$|nd(s|er|ers|ing|ed|ly|ness)?$|ld(s|er|ly)?$)/,
  iShort: new Set(['wind', 'winds', 'windy', 'children', 'build', 'builds', 'building', 'built', 'kindred']),
};
/**
 * OU and OW (run 5): which sound an ou or ow spells. ou is "ow" (A gliding to U, at `auJaw`), as in "out" (14 in the scripts),
 * "our", "about", "thousand", unless the word is in `uh` ("country", "enough"), `oo` ("would", "could", "should"), `or`
 * ("your", "four", "source"), before "ght" ("thought": aw) or in "-ous" (a schwa at `schwa`); ow is "oh-oo" ("know", "show",
 * "own") unless the word is in `au` ("how" 9, "down" 7, "now" 5)
 */
const OU_OW = {
  auJaw: 0.85,
  schwa: 0.35,
  uh: new Set(['country', 'countries', 'enough', 'trouble', 'troubled', 'double', 'touch', 'touched', 'young', 'cousin', 'tough', 'rough', 'couple', 'southern']),
  oo: new Set(['would', 'could', 'should', "wouldn't", "couldn't", "shouldn't", "would've", "could've", "should've", "you'd", 'route', 'routes', 'soup', 'youth', 'wound']),
  or: new Set(['your', 'yours', 'yourself', 'four', 'fourth', 'pour', 'course', 'source', 'sources', 'court', 'tour', 'mourn']),
  au: new Set(['how', "how's", 'now', 'down', 'town', 'brown', 'power', 'powers', 'powerful', 'flower', 'cow', 'wow', 'allow', 'allowed', 'crowd', 'crown', 'owl', 'tower', 'shower', 'somehow', 'however', 'ow', 'vow', 'drown', 'frown', 'downstairs']),
};
/**
 * PHONES (L12, pixar-lips r1; docs/research/lipsync-pro.md §3 L5/L12): what a word says comes from the CMU Pronouncing
 * Dictionary (src/show/cmu-lexicon.ts) where it can. The spelling still groups and times the letters (vowelGroups,
 * reweigh, the voice's fit); a word whose dictionary vowels number its vowel groups takes each group's vowel from the
 * dictionary (phShape: the shape and height vowelShape gives the same sound) and, in a word of two syllables or more, its
 * stress (1 the primary, 2 full, 0 unstressed: STRESS.prim, UNSTRESSED) in place of the endings' rules and STRESS's list;
 * and the lip contacts follow it where the spelling hides or invents one: a gh said F bites ("enough"), a soft g, -tion,
 * -sion, -cial, -ture push the lips out as SH/CH/JH do (CH), "password"'s w is said and "who", "whole", "two" have none.
 * tools/toyface/cmuaudit.mts found 82 words (245 of the show's 2,982) whose vowels the spelling misread: "we", "me", "be"
 * said "eh"; "I", "my", "why", "try" said "ee"; "only", "program", "cost" with a short o; "Felix" "Feh-lix"; "yes" a schwa.
 * Heteronyms (`hetero`: "read", "live") and words whose syllables differ from the dictionary's (the syllabic l and n of
 * "people", "isn't") keep the spelling; `spokenAs`: abbreviations said as words ("Mr" had no vowel, so no jaw).
 * `&toyoff=phones` off
 */
const PHONES = {
  on: lipsOn('phones'),
  // (and "ow", the dictionary's first an "oh": the show's is the cry, "ow" as in "how", OU_OW.au)
  hetero: new Set(['read', 'live', 'lead', 'tear', 'wind', 'bow', 'row', 'wound', 'desert', 'minute', 'content', 'object', 'present', 'record', 'project', 'separate', 'ow']),
  spokenAs: { mr: 'mister', mrs: 'missus', dr: 'doctor' } as Record<string, string>,
};
const PH_VOWEL = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)([012])$/;
/** a word's pronunciations in the lexicon, each a list of phonemes (PHONES) */
const lexOf = (w: string): string[][] | null => {
  const e = CMU_LEXICON[w];
  return e ? e.split('|').map((v) => v.split(' ')) : null;
};
/** the vowels (with their stress) of the word's first pronunciation with `n` of them, unless PHONES is off or it's a heteronym */
function lexVowels(w: string, n: number): string[] | null {
  if (!PHONES.on || PHONES.hetero.has(w)) return null;
  for (const v of lexOf(w) ?? []) {
    const vv = v.filter((x) => PH_VOWEL.test(x));
    if (vv.length === n) return vv;
  }
  return null;
}
/** does the word's first pronunciation have the phoneme `p` (PHONES; any of `p`, comma separated) */
const lexHas = (w: string, p: string) => {
  const v = PHONES.on ? lexOf(w)?.[0] : undefined;
  return !!v && p.split(',').some((x) => v.includes(x));
};
/** a vowel group's shape and height from the dictionary's vowel `ph` (PHONES; as vowelShape gives the same sound); `after`
 *  the letters after the group */
function phShape(ph: string, grp: string, after: string, word: string, prev = ''): { a: VisemeCh; b?: VisemeCh; jaw: number } {
  const p = ph.slice(0, 2), st = +ph[2];
  switch (p) {
    // ("ah": the short o of "job", "not", "cost" and an a after a w, "want", "watch", a little rounded (AW), else open (A))
    case 'AA': return /o/.test(grp) || prev === 'w' ? { a: 'AW', jaw: JAW_OF.aw } : { a: 'A', jaw: JAW_OF.a };
    case 'AE': return { a: 'A', jaw: JAW_OF.a };
    // (stressed, the short "uh" of "one", "some", "but"; a schwa, an open A the unstressed rules make a relaxed "uh")
    case 'AH': return st > 0 ? { a: 'A', jaw: MISREAD.uhJaw } : { a: 'A', jaw: JAW_OF.a };
    // ("aw"; before an r, "or": "for", "more", "your")
    case 'AO': return /^r/.test(after) ? { a: 'O', jaw: 0.75 } : { a: 'AW', jaw: JAW_OF.aw };
    // ("ow": an open A to the U; an ow's w is the W after it, "how", "down")
    case 'AW': return /^w/.test(after) ? { a: 'A', jaw: OU_OW.auJaw } : { a: 'A', b: 'U', jaw: OU_OW.auJaw };
    case 'AY': return { a: 'A', b: 'I', jaw: 0.8 };
    // (before an r, "air": "there", "where", "care")
    case 'EH': return /^r/.test(after) ? { a: 'E', jaw: 0.65 } : { a: 'E', jaw: JAW_OF.e };
    case 'ER': return { a: 'R', jaw: 0.42 };
    case 'EY': return /^r/.test(after) ? { a: 'E', jaw: 0.65 } : { a: 'E', b: 'I', jaw: 0.72 };
    case 'IH': return { a: 'I', jaw: JAW_OF.i };
    case 'IY': return { a: 'I', jaw: 0.38 };
    // ("oh-oo"; an ow's w is the W after it, "know", "show")
    case 'OW': return /^w/.test(after) ? { a: 'O', jaw: JAW_OF.o } : { a: 'O', b: 'U', jaw: 0.74 };
    case 'OY': return { a: 'O', b: 'I', jaw: 0.68 };
    case 'UH': return OO_LAX.on ? { a: 'UL', jaw: 0.3 } : { a: 'U', jaw: 0.3 };
    default: return { a: 'U', jaw: MISREAD.oo.has(word) ? MISREAD.ooJaw : 0.32 };
  }
}
/** a single a, i or o before one consonant and a suffix (-es, -ed, -ing, -er, -en) is long, as before a final e: "making",
 *  "takes", "times", "writing", "later" (natural speech, run 4: "making" was an open "ah" at 0.92) */
// (run 5: and before -ure, -ion, -or, -ous, -al: "nature", "nation", "station", "motion", "major", "famous", "total", "final")
const LONG_OPEN = /^[^aeiouywrxv](e[sd]?|ing|ings|er|ers|en|ure|ures|ion|ions|or|ors|ous|al|als)$/;
/** an i's (LONG_OPEN without -ure, -ion, -or, -ous, -al: "position", "figure", "vision" are short) */
const LONG_OPEN_I = /^[^aeiouywrxv](e[sd]?|ing|ings|er|ers|en)$/;

/** the lips' shape for a vowel group (and the shape it glides to, for a diphthong); `rest` the word's letters after the group */
function vowelShape(g: string, after = '', rest = '', word = '', prev = '', first = false): { a: VisemeCh; b?: VisemeCh; jaw: number } {
  const j = (c: string) => JAW_OF[c] ?? 0.4;
  // (SPELL: words the letter rules below misread)
  if (word === "aren't") return { a: 'A', jaw: JAW_OF.a };
  if (g === 'u' && MISREAD.uh.has(word)) return { a: 'A', jaw: MISREAD.uhJaw };
  if (g === 'o' && first && SPELL.aw.has(word)) return { a: 'AW', jaw: JAW_OF.aw };
  if (g === 'ea' && SPELL.shortEA.has(word)) return { a: 'E', jaw: JAW_OF.e };
  if (g === 'ea' && SPELL.eaR.has(word)) return { a: 'R', jaw: 0.45 };
  if (g === 'ea' && SPELL.eaAY.has(word)) return { a: 'E', b: 'I', jaw: 0.72 };
  if (g === 'ei' && SPELL.eiEE.has(word)) return { a: 'I', jaw: 0.38 };
  if (/^(ei|ai)/.test(g) && /^r/.test(after)) return { a: 'E', jaw: 0.65 };
  // (an e before another vowel's syllable is "ee": "be-ing", "cre-ate")
  if (g === 'e' && /^[aiou]/.test(after)) return { a: 'I', jaw: 0.38 };
  if (g === 'ie' && SPELL.eE.has(word)) return { a: 'E', jaw: JAW_OF.e };
  if (g === 'e' && first && SPELL.eeFirst.has(word)) return { a: 'I', jaw: 0.38 };
  if (g === 'a' && first && SPELL.longA.has(word)) return { a: 'E', b: 'I', jaw: 0.7 };
  // (the u of a first qu is the W's, not a vowel before it: "quiet")
  if (g === 'i' && (first || /^qu[^aeiouy]*$/.test(word.slice(0, word.indexOf('i')))) && SPELL.longI.has(word)) return { a: 'A', b: 'I', jaw: 0.8 };
  if ((g === 'y' || g === 'uy') && SPELL.ai.has(word)) return { a: 'A', b: 'I', jaw: 0.8 };
  if (g === 'u' && SPELL.ooShort.has(word)) return { a: 'U', jaw: 0.35 };
  if (g === 'e' && /^s?$/.test(rest) && SPELL.saidE.has(word)) return { a: 'I', jaw: 0.38 };
  if (/^oo/.test(g) && SPELL.oR.has(word)) return { a: 'O', jaw: 0.7 };
  // (a after a w: "ah", "or" before an r; o after a w before an r: "er")
  if (g === 'a' && prev === 'w' && /^r/.test(after)) return { a: 'O', jaw: 0.75 };
  if (g === 'a' && prev === 'w' && /^(n[td]|tch|sh|ll|lk|t|s$|nder)/.test(after)) return { a: 'AW', jaw: JAW_OF.aw };
  if (g === 'o' && prev === 'w' && /^r([^aeiouy]|$)/.test(after)) return { a: 'R', jaw: 0.45 };
  // (al + a consonant, au, aw: "aw")
  if (g === 'a' && /^l(l|k|t|w|s|r|m)/.test(after) && !/^ll[aeiouy]/.test(after)) return { a: 'AW', jaw: JAW_OF.aw };
  if (g === 'au' && !/^(aunt|laugh|gauge)/.test(word)) return { a: 'AW', jaw: JAW_OF.aw };
  if (g === 'a' && /^w/.test(after) && !/^w[aeiouy]/.test(after)) return { a: 'AW', jaw: JAW_OF.aw };
  // (ur, -ture, -sure: "er"; ew, ue: "oo"; one-syllable ie, -fied: "eye"; any, many: "eh"; i before gh, nd, ld, gn, mb: "eye")
  if (g === 'u' && /^r([^aeiouy]|$)/.test(after)) return { a: 'R', jaw: 0.45 };
  if (g === 'u' && !first && /^re[sd]?$/.test(rest) && /(t|ss|s|g)ure[sd]?$/.test(word)) return { a: 'R', jaw: 0.42 };
  if ((g === 'e' || g === 'ie') && /^w/.test(after) && !/^w[aeiouy]/.test(after)) return { a: 'U', jaw: 0.32 };
  if (g === 'ue' || (g === 'ui' && !'bg'.includes(prev))) return { a: 'U', jaw: 0.32 };
  if (g === 'ie' && (/^[^aeiouy]{1,3}ie[sd]?$/.test(word) || /(f|pl)ie[sd]$/.test(word) || /^(denie|relie|defie)[sd]$/.test(word))) return { a: 'A', b: 'I', jaw: 0.8 };
  if (g === 'a' && first && /^(any|many)/.test(word)) return { a: 'E', jaw: JAW_OF.e };
  if (g === 'i' && SPELL.iLong.test(rest) && !SPELL.iShort.has(word)) return { a: 'A', b: 'I', jaw: 0.8 };
  // (MISREAD.uh: the o of "one", "some", "done", "love" is a short "uh")
  // (MISREAD.body: the o of "-body", "copy" is a short "ah"; before the uh test, for the "bod" of "somebody")
  if (g === 'o' && /^(dys?|dies|pys?|pies|pied)$/.test(rest) && MISREAD.body.test(word)) return { a: 'AW', jaw: JAW_OF.aw };
  if ((g === 'o' || g === 'oe' || (g === 'a' && /^what/.test(word))) && MISREAD.uh.has(word)) return { a: 'A', jaw: MISREAD.uhJaw };
  // (MISREAD.oo: the o of "to", "do", "who", the ou of "you", "through" is an "oo")
  if (/^o/.test(g) && MISREAD.oo.has(word)) return { a: 'U', jaw: MISREAD.ooJaw };
  // (a single vowel before one consonant and a final e is long: "fine", "made", "home", "use"; and an open u, or a u
  // before r, rounds: "future", "sure", "music")
  // (LONG_OPEN: and before one consonant and a suffix, unless MISREAD.short)
  // (MISREAD.ee: an i said "ee")
  if (g === 'i' && MISREAD.ee.has(word)) return { a: 'I', jaw: 0.38 };
  // (run 5: not an x or a w, "fixed", "taxes"; and a first a, i or o before -ble, -tle, -ple... is long: "table", "title")
  const magicE = g.length === 1 && !MISREAD.shortE.has(word) && (/^[^aeiouyxw]e$/.test(after) || ('aio'.includes(g) && (g === 'i' ? LONG_OPEN_I : LONG_OPEN).test(rest) && !MISREAD.short.has(word)) || ('aio'.includes(g) && first && /^[bdfgkpt]le[sd]?$/.test(rest)));
  // (a long a or o before an r doesn't glide: "care" is "air", "more" "or")
  if (magicE && g === 'a' && /^r/.test(after)) return { a: 'E', jaw: 0.65 };
  if (magicE && g === 'o' && /^r/.test(after)) return { a: 'O', jaw: 0.75 };
  if (magicE && g === 'i') return { a: 'A', b: 'I', jaw: 0.8 };
  if (magicE && g === 'a') return { a: 'E', b: 'I', jaw: 0.7 };
  if (magicE && g === 'o') return { a: 'O', b: 'U', jaw: 0.74 };
  if (g === 'u' && (magicE || /^r/.test(after) || /^[^aeiouy][aeiouy]/.test(after))) return { a: 'U', jaw: 0.32 };
  // (an r-coloured vowel, "her", "bird", "word": the lips round through it)
  // (and before a final e: "here", "were", "we're")
  if ((g === 'e' || g === 'i' || g === 'o' && /^rd/.test(after)) && /^r(e$|[^aeiouy]|$)/.test(after)) return { a: 'R', jaw: 0.42 };
  // (and an e before -rous: "dangerous", "generous", "numerous" are "-jer-us", not "-jeh-rus")
  if (g === 'e' && /^rous/.test(rest)) return { a: 'R', jaw: 0.42 };
  // (a long e: "these", "theme", "complete")
  if (magicE && g === 'e' && !/^[nrl]e/.test(after)) return { a: 'I', jaw: 0.38 };
  if (/^(ai|ay|ei|ey)/.test(g)) return { a: 'E', b: 'I', jaw: 0.72 };
  // (OU_OW: an ou or ow is "ow" as in "out", "how" (an open A gliding to the U) unless the word says otherwise: "know", "show"
  // (O -> U), "would" (a small oo), "country" (uh), "thought" (aw), "your" (or), "-ous" (a schwa); all were "oh-oo" at 0.74)
  // (an ow's w is a consonant here, the W after the o: in OU_OW.au the o is an open A, "how", "down", "now")
  if (g === 'o' && /^w/.test(after) && OU_OW.au.has(word)) return { a: 'A', jaw: OU_OW.auJaw };
  if (/^(ou|ow)/.test(g)) {
    if (OU_OW.uh.has(word)) return { a: 'A', jaw: MISREAD.uhJaw };
    if (OU_OW.oo.has(word)) return { a: 'U', jaw: MISREAD.ooJaw };
    if (OU_OW.or.has(word)) return { a: 'R', jaw: 0.45 };
    if (g === 'ou' && /^ght/.test(after)) return { a: 'AW', jaw: JAW_OF.aw };
    if (g === 'ou' && /^s(ly|ness)?$/.test(rest)) return { a: 'A', jaw: OU_OW.schwa };
    if (g === 'ou' || OU_OW.au.has(word)) return { a: 'A', b: 'U', jaw: OU_OW.auJaw };
    return { a: 'O', b: 'U', jaw: 0.74 };
  }
  if (/^(oi|oy)/.test(g)) return { a: 'O', b: 'I', jaw: 0.68 };
  if (/^oo/.test(g) && OO_LAX.on && SPELL.ooLax.test(word)) return { a: 'UL', jaw: 0.3 };
  if (/^oo/.test(g)) return { a: 'U', jaw: 0.3 };
  // (the short o of a closed syllable is an open "ah", a little rounded: "job", "not", "wrong"; not the long o of "told",
  // "don't", "most", "both", "roll", "folk")
  if (g === 'o' && /^[^aeiouywr](?:[^aeiouy]|$)/.test(after) && !/^(l[dtlk]|nt$|st|th)/.test(after)) return { a: 'AW', jaw: JAW_OF.aw };
  if (/^(ee|ea|ie)/.test(g)) return { a: 'I', jaw: 0.38 };
  const c = g[0];
  if (c === 'a') return { a: 'A', jaw: j('a') };
  if (c === 'o') return { a: 'O', jaw: j('o') };
  if (c === 'u') return { a: 'A', jaw: 0.6 };
  if (c === 'i' || c === 'y') return { a: 'I', jaw: j('i') };
  return { a: 'E', jaw: j('e') };
}

/** a consonant (or a digraph starting at it) as a lip shape, how much it keeps the jaw (share of its neighbours'), and how many letters it takes */
function consonant(s: string): { shape: VisemeCh | null; keep: number; n: number; close?: boolean; alv?: boolean } {
  const c = s[0], n = s[1] ?? '';
  if (c === 't' && n === 'h') return { shape: 'TH', keep: 0.4, n: 2 };
  if ((c === 's' || c === 'c') && n === 'h') return { shape: 'CH', keep: 0.3, n: 2 };
  if (c === 'p' && n === 'h') return { shape: 'FV', keep: 0.25, n: 2 };
  if (c === 'w' && n === 'h') return { shape: 'W', keep: 0.25, n: 2 };
  if (c === 'n' && n === 'g') return { shape: null, keep: 0.45, n: 2 };
  if ('mbp'.includes(c)) return { shape: 'MBP', keep: 0.3, n: 1, close: true };
  if ('fv'.includes(c)) return { shape: 'FV', keep: 0.25, n: 1 };
  if (c === 'w') return { shape: 'W', keep: 0.25, n: 1 };
  if (c === 'r') return { shape: 'R', keep: 0.4, n: 1 };
  // (TONGUE_LIPS: the tongue alone)
  if ('ltdn'.includes(c)) return { shape: TONGUE_LIPS.on ? 'TONGUE' : 'L', keep: 0.55, n: 1, alv: c !== 'l' };
  // (an x is a k and an s: the jaw doesn't close for it)
  if ('szx'.includes(c)) return { shape: 'S', keep: 0.2, n: 1, alv: c !== 'x' };
  if (c === 'j') return { shape: 'CH', keep: 0.3, n: 1 };
  if (c === 'c' && /[eiy]/.test(n)) return { shape: 'S', keep: 0.2, n: 1, alv: true };
  return { shape: null, keep: 0.5, n: 1 };
}

function tagGain(tags: string) {
  if (/whisper|hush|barely|murmur/.test(tags)) return GAIN.hushed;
  if (/quiet|soft|tired|weary|exhaust|gentl|sleep|low\b|flat/.test(tags)) return GAIN.quiet;
  if (/intense|urgent|angry|sharp|loud|shout|excit|insist|desperate|plead|frustrat|triumph/.test(tags)) return GAIN.intense;
  return GAIN.base;
}
/** the tag in force at character `at` of the line (tagTimes), else all the line's tags */
function tagAt(l: TimedDialogue, at: number) {
  const tt = l.tagTimes;
  if (!tt || !tt.length) return l.tags.join(' ');
  let tag: string | null = null;
  for (const x of tt) if (x.at <= at) tag = x.tag;
  return tag ?? tt[0].tag;
}
/** the mood's gain at character `at` of the line: the last tag sounded before it (tagTimes), else all the line's tags */
function gainAt(l: TimedDialogue, at: number) {
  const tt = l.tagTimes;
  if (!tt || !tt.length) return tagGain(l.tags.join(' '));
  let tag: string | null = null;
  for (const x of tt) if (x.at <= at) tag = x.tag;
  return tagGain(tag ?? tt[0].tag);
}

function buildTrack(scene: SceneInfo, id: string): Track {
  const tr: Track = { jaw: [], lips: [], words: [], pauses: [], corners: [] };
  let lineNo = 0;
  // (TONGUE_LIPS: each word's end, by its serial, LipKey.wd)
  const wordEnd: number[] = [];
  // (CORNER_SIDE: the leading side, the last mood that wasn't neutral, and the last phrase's key, across the speaker's lines)
  const cs: { side: number; mood: string | null; key: { k: Track['corners'][number]; side: number; mood: string } | null } = { side: SPEECH_SIDE.side[id] ?? 1, mood: null, key: null };
  for (const l of scene.timing.lines) {
    if (l.speaker !== id) continue;
    // (CORNERS: the phrases, each a leading side and a mood, and an accent on each stressed word)
    {
      const ws = l.words;
      const st = wordStress(l);
      const tagT = (t: number) => {
        const tt = l.tagTimes;
        if (!tt || !tt.length) return l.tags.join(' ');
        let tag = tt[0].tag;
        for (const x of tt) if (x.t0 <= t) tag = x.tag;
        return tag;
      };
      if (CORNER_SIDE.on) {
        // (CORNER_SIDE: the habitual side throughout, turned only by a new turn's new mood; one accent a phrase)
        let i = 0;
        while (i < ws.length) {
          let j = i;
          while (j + 1 < ws.length && !/[,.;:!?—…]/.test(ws[j].text) && ws[j + 1].t0 - ws[j].t1 < CORNERS.gap && ws[j + 1].t1 - ws[i].t0 < CORNERS.maxLen) j++;
          const mood = moodOf(tagT(ws[i].t0));
          const t0 = ws[i].t0 - LEAD.lips, t1 = ws[j].t1 - LEAD.lips;
          const pk = cs.key;
          // (a new turn's new mood, its corners clear of the last; a neutral phrase is no new attitude: it keeps the side, and the
          // next mood is judged against the last one before it)
          if (i === 0 && mood !== 'neutral' && cs.mood !== null && mood !== cs.mood && (!pk || t0 - pk.k.t1 >= CORNER_SIDE.hold)) cs.side = -cs.side;
          const side = cs.side;
          const P = CORNERS.phrase[mood];
          const ch: ChannelPose = { ...sided(P.lead, side, CORNERS.scale), ...sided(P.other, -side, CORNERS.scale) };
          if (P.mouthSide) ch.mouthSide = P.mouthSide * side * CORNERS.scale;
          if (P.chinRaise) ch.chinRaise = P.chinRaise * CORNERS.scale;
          const near = !!pk && pk.side === side && t0 - pk.k.t1 < CORNER_SIDE.hold;
          // (the same mood held on: one key, at most CORNER_SIDE.maxKey s (lipsyncAt looks back 15 s for them))
          if (near && pk!.mood === mood && t1 - pk!.k.t0 < CORNER_SIDE.maxKey) pk!.k.t1 = t1;
          else {
            // (a new one on the same side: the last holds until it's in)
            if (near) pk!.k.t1 = Math.max(pk!.k.t1, t0);
            const k = { t0, t1, ch, ease: CORNERS.ease };
            tr.corners.push(k);
            cs.key = { k, side, mood };
          }
          let kb = -1;
          for (let k = i; k <= j; k++) if (st[k] >= CORNERS.stress && (kb < 0 || st[k] > st[kb])) kb = k;
          if (kb >= 0) tr.corners.push({ t0: ws[kb].t0 - LEAD.lips, t1: ws[kb].t1 - LEAD.lips, ch: accentCh(mood, side), ease: CORNERS.acc, acc: true });
          if (mood !== 'neutral') cs.mood = mood;
          i = j + 1;
        }
      } else {
      let side = lineNo++ % 2 ? 1 : -1;
      let i = 0;
      while (i < ws.length) {
        let j = i;
        while (j + 1 < ws.length && !/[,.;:!?—…]/.test(ws[j].text) && ws[j + 1].t0 - ws[j].t1 < CORNERS.gap && ws[j + 1].t1 - ws[i].t0 < CORNERS.maxLen) j++;
        const mood = moodOf(tagT(ws[i].t0));
        const P = CORNERS.phrase[mood];
        const ch: ChannelPose = { ...sided(P.lead, side, CORNERS.scale), ...sided(P.other, -side, CORNERS.scale) };
        if (P.mouthSide) ch.mouthSide = P.mouthSide * side * CORNERS.scale;
        if (P.chinRaise) ch.chinRaise = P.chinRaise * CORNERS.scale;
        tr.corners.push({ t0: ws[i].t0 - LEAD.lips, t1: ws[j].t1 - LEAD.lips, ch, ease: CORNERS.ease });
        for (let k = i; k <= j; k++)
          if (st[k] >= CORNERS.stress) tr.corners.push({ t0: ws[k].t0 - LEAD.lips, t1: ws[k].t1 - LEAD.lips, ch: accentCh(mood, side), ease: CORNERS.acc });
        side = -side;
        i = j + 1;
      }
      }
    }
    // (SPEECH_ALIGN: this line's syllable centres from its clean clip, if it was fitted at these times)
    const fits = ALIGN_ON && l.chars && l.clip ? SPEECH_ALIGN[`${l.clip.replace(/^.*\//, '').replace(/\.mp3$/, '')}@${l.chars.t0[0].toFixed(3)}`] : undefined;
    const emph = new Set(l.emph.flatMap((e) => e.toLowerCase().split(/\s+/)).map((w) => w.replace(/[^a-z']/g, '')));
    // (pixar-acting's stress, so the jaw's accent lands on the words the brows and the head accent)
    const stress = wordStress(l);
    /** the stress of the line's word spoken at time x (the one whose span holds it) */
    const stressAt = (x: number) => {
      let best = 0, d = Infinity;
      l.words.forEach((lw, j) => {
        const dd = x < lw.t0 ? lw.t0 - x : x > lw.t1 ? x - lw.t1 : 0;
        if (dd < d) (d = dd), (best = stress[j]);
      });
      return best;
    };
    // the words' own spans in the character timing (or spread over the words when there are none)
    // (`fit`: the word's own key in SPEECH_ALIGN when round 2 says it differently (ALT); `raw`: its span in the line's own
    // character timing when its letters aren't the line's (NUMBERS, LETTERS, WORD_SPAN); `letters`: said by name, LETTERS)
    const words: { text: string; t0: number[]; t1: number[]; at: number; fit?: number; raw?: [number, number]; letters?: boolean; syl?: number; hiatus?: boolean }[] = [];
    if (l.chars && l.chars.text.length) {
      const { text, t0, t1 } = l.chars;
      for (const sw of speechWords(text)) {
        const { a, k } = sw;
        if (sw.say) {
          // (NUMBERS: the number's words over the digits' time, each its share by its letters)
          const A = t0[a], B = t1[k - 1], n = sw.say.reduce((s, x) => s + x.length, 0);
          let x = A;
          sw.say.forEach((s, j) => {
            const d = ((B - A) * s.length) / n;
            words.push({ text: s, t0: [...s].map((_, q) => x + (d * q) / s.length), t1: [...s].map((_, q) => x + (d * (q + 1)) / s.length), at: a, fit: a + ALT.N + 10000 * j, raw: [x, x + d] });
            x += d;
          });
        } else if (sw.letters) {
          // (LETTERS: each letter from its own start to the next one's, the full stop after it its name's time)
          const ks = [...sw.text].map((_, q) => a + q).filter((q) => /[A-Za-z]/.test(text[q]));
          words.push({ text: ks.map((q) => text[q]).join('').toUpperCase(), t0: ks.map((q) => t0[q]), t1: ks.map((q, i) => (i + 1 < ks.length ? t0[ks[i + 1]] : t1[q])), at: a, fit: a + ALT.L, raw: [t0[a], t1[ks[ks.length - 1]]], letters: true });
        } else words.push({ text: text.slice(a, k), t0: t0.slice(a, k), t1: t1.slice(a, k), at: a });
      }
    } else
      for (const w of l.words) {
        const s = w.text.replace(/[^A-Za-z']/g, '');
        const n = Math.max(1, s.length);
        words.push({ text: s, t0: [...s].map((_, j) => w.t0 + ((w.t1 - w.t0) * j) / n), t1: [...s].map((_, j) => w.t0 + ((w.t1 - w.t0) * (j + 1)) / n), at: Infinity });
      }
    // (round 2, a plain word's own fit: WORD_SPAN's word at the voice's time (its letters moved onto the span the generator
    // found, codes 4000/3000), SYLLABIC's with its consonant as a syllable)
    if (fits && (WORD_SPAN.on || SYLLABIC.on))
      for (const w of words) {
        if (w.fit !== undefined || !Number.isFinite(w.at)) continue;
        const mv = WORD_SPAN.on ? fits[w.at + ALT.W] : undefined;
        const key = w.at + (mv ? (SYLLABIC.on && fits[w.at + ALT.SW] ? ALT.SW : ALT.W) : SYLLABIC.on && fits[w.at + ALT.S] ? ALT.S : 0);
        if (key === w.at) continue;
        w.fit = key;
        if (key === w.at + ALT.S || key === w.at + ALT.SW) w.syl = syllabicOf(w.text) ?? undefined;
        if (mv) {
          const f = fits[key], A = w.t0[0], B = w.t1[w.t1.length - 1];
          let s0 = NaN, s1 = NaN;
          for (let q = 0; q + 1 < f.length; q++) if (f[q] === 4000) s0 = f[q + 1]; else if (f[q] === 3000) s1 = f[q + 1];
          if (!(s1 > s0) || !(B > A)) continue;
          const k = (s1 - s0) / (B - A);
          w.t0 = w.t0.map((x) => s0 + (x - A) * k);
          w.t1 = w.t1.map((x) => s0 + (x - A) * k);
          w.raw = [s0, s1];
        }
      }
    // (HIATUS: a word whose two vowels side by side the voice says as two syllables, on the voice's fit of the split: ALT.HS
    // where SYLLABIC already took its syllabic consonant's fit, else ALT.H; never a word WORD_SPAN moved)
    if (fits && HIATUS.on)
      for (const w of words) {
        if (!Number.isFinite(w.at) || !hiatusOf(w.text)) continue;
        const k = w.fit === undefined ? (fits[w.at + ALT.H] ? ALT.H : 0) : w.fit === w.at + ALT.S && fits[w.at + ALT.HS] ? ALT.HS : 0;
        if (!k) continue;
        w.fit = w.at + k;
        w.hiatus = true;
      }
    // (MIN_WORD.run: two or more squeezed words in a row ("How does" 12 48.31, 24 ms for both after a 0.7 s pause) start
    // earlier together, each its share of the run by its letters)
    {
      const len = (w: { t0: number[]; t1: number[] }) => w.t1[w.t1.length - 1] - w.t0[0];
      const wantOf = (w: { text: string }) => {
        const n = w.text.replace(/[^A-Za-z]/g, '').length;
        return n < 2 ? 0 : Math.min(MIN_WORD.max, MIN_WORD.base + MIN_WORD.perLetter * n);
      };
      const sq = (w: { text: string; t0: number[]; t1: number[] }) => wantOf(w) > 0 && len(w) < wantOf(w);
      let i = 0;
      while (i < words.length) {
        let j = i;
        while (j + 1 < words.length && sq(words[j]) && sq(words[j + 1]) && words[j + 1].t0[0] - words[j].t1[words[j].t1.length - 1] < MIN_WORD.join) j++;
        if (j > i) {
          const run = words.slice(i, j + 1);
          const a = run[0].t0[0], b = run[run.length - 1].t1[run[run.length - 1].t1.length - 1];
          const wants = run.map(wantOf), T = wants.reduce((s, x) => s + x, 0);
          const prev = i > 0 ? words[i - 1].t1[words[i - 1].t1.length - 1] : l.t0 - MIN_WORD.lineLead;
          const a2 = Math.max(prev + MIN_WORD.gap, b - T);
          if (a2 < a) {
            let x = a2;
            run.forEach((w, q) => {
              const s0 = w.t0[0], s1 = w.t1[w.t1.length - 1], n0 = x, n1 = q === run.length - 1 ? b : x + ((b - a2) * wants[q]) / T;
              const k = (n1 - n0) / Math.max(1e-4, s1 - s0);
              w.t0 = w.t0.map((y) => n0 + (y - s0) * k);
              w.t1 = w.t1.map((y) => n0 + (y - s0) * k);
              x = n1;
            });
          }
        }
        i = j + 1;
      }
    }
    // (MIN_WORD: a word the timing squeezed after a pause starts earlier, into the pause)
    words.forEach((w, i) => {
      const a = w.t0[0], b = w.t1[w.t1.length - 1];
      const n = w.text.replace(/[^A-Za-z]/g, '').length;
      const want = Math.min(MIN_WORD.max, MIN_WORD.base + MIN_WORD.perLetter * n);
      if (n < 2 || b - a >= want) return;
      const prev = i > 0 ? words[i - 1].t1[words[i - 1].t1.length - 1] : l.t0 - MIN_WORD.lineLead;
      // (MIN_WORD.voice: no earlier than the voice's first vowel allows, by the letters before it)
      const onsetN = (w.text.match(/^[^aeiouyAEIOUY]*/)?.[0].replace(/[^A-Za-z]/g, '').length ?? 0) || 1;
      const vs = fitVowelStart(fits?.[w.fit ?? w.at]);
      const a2 = Math.max(prev + MIN_WORD.gap, b - want, vs < Infinity ? vs - MIN_WORD.voice * onsetN : -Infinity);
      if (a2 >= a) return;
      const k = (b - a2) / Math.max(1e-4, b - a);
      w.t0 = w.t0.map((x) => b - (b - x) * k);
      w.t1 = w.t1.map((x) => b - (b - x) * k);
    });
    // (PAUSE_OPEN: this line's spoken words in tr.words, from tw0, each one's character index and its span in the line's own
    // character timing (acting.ts judges a pause by those, LIFE.pause))
    const tw0 = tr.words.length, wAt: number[] = [], wRaw: [number, number][] = [];
    for (let wi = 0; wi < words.length; wi++) {
      const w = words[wi];
      const bare = w.text.toLowerCase().replace(/[^a-z']/g, '');
      // (the word without its 's, for the spelling's word lists: "nobody's", "one's", "who's")
      const bareS = bare.replace(/'s$/, '');
      // (an acronym, "AI", is stressed: spelled out it was said at a plain word's size, barely over "was", critic r9)
      // (LETTERS: "a.m." is said by its letters' names but stressed as a content word, by acting's stress)
      const acro = !w.letters && (/^[A-Z]{2,4}$/.test(w.text.replace(/[^A-Za-z]/g, '')) || (PHONES.on && /^[A-Z]{2,4}s$/.test(w.text.replace(/[^A-Za-z]/g, ''))));
      const st = stressAt((w.t0[0] + w.t1[w.t1.length - 1]) / 2);
      // (a function word stressed hard, a drawn-out "you", is said full; a pronoun's class stress, 1, isn't enough)
      const reduced = FUNC.has(bare) && !acro && !emph.has(bare) && st < GAIN.funcFull;
      const tg = gainAt(l, w.at);
      let g = tg * (emph.has(bare) || acro ? GAIN.emph : reduced ? GAIN.func : GAIN.content * (1 + GAIN.stressK * Math.min(GAIN.stressMax, Math.max(0, st - 1))));
      g = Math.min(GAIN.max, g);
      // (SQUARE: an angry stressed word's vowels through a square mouth)
      const sq: ChannelPose | undefined =
        !reduced && st >= SQUARE.stress && ANGRY.test(tagAt(l, w.at))
          ? { upperLipRaiseL: SQUARE.up * Math.min(1, g), upperLipRaiseR: SQUARE.up * Math.min(1, g), lowerLipDepressL: SQUARE.down * Math.min(1, g), lowerLipDepressR: SQUARE.down * Math.min(1, g), lipStretchL: SQUARE.stretch * Math.min(1, g), lipStretchR: SQUARE.stretch * Math.min(1, g) }
          : undefined;
      // (SPEECH_ALIGN: a fitted word may widen as far as its neighbours, ALIGN.gap from them)
      const lo = wi > 0 ? words[wi - 1].t1[words[wi - 1].t1.length - 1] + ALIGN.gap : l.t0 - MIN_WORD.lineLead;
      const hi = wi + 1 < words.length ? words[wi + 1].t0[0] - ALIGN.gap : l.t1 + MIN_WORD.lineLead;
      // (SYLLABIC: the word's syllabic consonant, its own beat below, where the voice says it: the generator found its peak)
      const sylP = w.syl ?? null;
      const ls = spoken(w.text, w.t0, w.t1, fits?.[w.fit ?? w.at], lo, hi, wi + 1 < words.length ? fits?.[words[wi + 1].fit ?? words[wi + 1].at]?.[0] : undefined, w.letters || w.syl !== undefined || sylP !== null || w.hiatus ? { letters: w.letters, syl: w.syl, hiatus: w.hiatus } : undefined);
      if (!ls.length) continue;
      // (STOP_GAP: a B or a P's closure is the gap before its word)
      if (wi > 0 && 'bp'.includes(ls[0].c)) {
        const pe = words[wi - 1].t1[words[wi - 1].t1.length - 1], gap = ls[0].t0 - pe;
        if (gap > STOP_GAP.keep && gap < STOP_GAP.max) ls[0].t0 = pe + STOP_GAP.keep;
      }
      const raw: [number, number] = w.raw ?? (l.chars && Number.isFinite(w.at) ? [l.chars.t0[w.at], l.chars.t1[w.at + w.text.length - 1]] : [w.t0[0], w.t1[w.t1.length - 1]]);
      tr.words.push({ t0: ls[0].t0 - LEAD.jaw, t1: ls[ls.length - 1].t1 - LEAD.jaw, g, r: raw });
      wAt.push(w.at);
      wRaw.push(raw);
      // syllables: each vowel group with the consonants before it
      let i = 0;
      let onset = ls[0].t0;
      const jw0 = tr.jaw.length, lw0 = tr.lips.length;
      while (i < ls.length) {
        // consonants up to the vowel group: lip shapes
        // (a y before a vowel at the word's start is a glide, not a vowel: "years", "you")
        if (i === 0 && ls[0].c === 'y' && ls.length > 1 && VOWELS.includes(ls[1].c)) {
          tr.lips.push({ t0: ls[0].t0 - LEAD.lips, t1: ls[0].t1 - LEAD.lips, shape: 'I', w: 0.6 });
          i = 1;
          onset = ls[1].t0;
        }
        // (the onset's last shape: a W holds its pucker into the vowel, W_HOLD)
        let lastW: LipKey | null = null;
        let lastK: LipKey | null = null;
        while (i < ls.length && !VOWELS.includes(ls[i].c)) {
          if (ls[i].c === "'") {
            i++;
            continue;
          }
          // (SPELL: a g before a u and a vowel is a plain g, its u silent: "guess", "guide", "guy"; not "language")
          if (ls[i].c === 'g' && ls[i + 1]?.c === 'u' && VOWELS.includes(ls[i + 2]?.c ?? '-') && ls[i - 1]?.c !== 'n') {
            i += 2;
            lastK = lastW = null;
            continue;
          }
          // (SPELL.wSilent: the w of "answer", "password" and of a first wr, "write", "wrong", "wrote", is silent: its pucker, 1.3,
          // rounded "an-swer" and "Write" into an "oo", 01 21.10, 02 12.02)
          // (PHONES: and a w the dictionary doesn't say, at the word's start or after a consonant: "who", "whole"; and the w it
          // does, "password")
          const wNot = PHONES.on && ls[i].c === 'w' && (i === 0 || !VOWELS.includes(ls[i - 1].c)) && !!lexOf(bareS) && !PHONES.hetero.has(bareS) && !lexHas(bareS, 'W');
          if (ls[i].c === 'w' && (wNot || (i === 0 && ls[1]?.c === 'r') || (ls[i - 1]?.c === 's' && SPELL.wSilent.test(bareS) && !lexHas(bareS, 'W')) || (ls[i - 1]?.c === 't' && SPELL.wSilentT.test(bareS)))) {
            i++;
            continue;
          }
          // (SPELL.lSilent: the l of "talk", "would", "could", "should", "half", "calm")
          if (ls[i].c === 'l' && 'kdfm'.includes(ls[i + 1]?.c ?? '-') && SPELL.lSilent.test(bareS)) {
            i++;
            continue;
          }
          // (SPELL: qu is a k and a w: "question", "quit", "quite", "quote")
          if (ls[i].c === 'q' && ls[i + 1]?.c === 'u') {
            const key: LipKey = { t0: ls[i].t0 - LEAD.lips, t1: ls[i + 1].t1 - LEAD.lips, shape: 'W', w: Math.min(1.15, g), snd: ls[i].t0 };
            tr.lips.push(key);
            lastK = lastW = key;
            i += 2;
            continue;
          }
          const two = ls.slice(i, i + 2).map((x) => x.c).join('');
          // (SPELL.chK: a ch said k, "technology", "school"; SPELL.sSh: an s said sh, "sure", "sugar")
          // (PHONES: a gh the dictionary says F bites, "enough"; a t, s, c, d or g it says SH, ZH, CH or JH pushes the lips out,
          // "page", "nation", "vision", "special", "future", "education")
          const four = ls.slice(i, i + 4).map((x) => x.c).join('');
          const phF = PHONES.on && two === 'gh' && !/f|ph|v/.test(bareS.replace(/gh/g, '')) && lexHas(bareS, 'F');
          const ssu = SPELL2.on && /^ssu/.test(four);
          const phCH = PHONES.on && (/^(ti[aeiou]|ssi[aeiou]|si[aeiou]|ci[aeiou]|tu[ra]|du[a-z]|g[eiy]|dg)/.test(four) || ssu) && lexHas(bareS, 'SH,ZH,CH,JH');
          // (SPELL2: an n before a soft g said N JH, the n alone, the g a "j" next)
          const njh = SPELL2.on && two === 'ng' && /[eiy]/.test(ls[i + 2]?.c ?? '') && lexHas(bareS, 'JH') && !lexHas(bareS, 'NG');
          const cs = njh ? consonant('n') : phF ? { ...consonant('f'), n: 2 } : phCH ? { shape: 'CH' as VisemeCh, keep: 0.3, n: /^(ssi|dg)/.test(four) || ssu ? 2 : 1 } : two === 'ch' && SPELL.chK.test(bareS) ? { shape: null, keep: 0.5, n: 2 } : ls[i].c === 's' && ls[i + 1]?.c === 'u' && SPELL.sSh.test(bareS) ? { shape: 'CH' as VisemeCh, keep: 0.3, n: 1 } : consonant(two);
          const end = ls[Math.min(ls.length - 1, i + cs.n - 1)].t1;
          // (a silent final e, a doubled letter: skipped by the vowel scan; the h after t/s/c/p/w is taken by its digraph)
          const ld = cs.close ? LEAD.close : cs.shape === 'FV' ? LEAD.fv : cs.shape === 'TH' ? LEAD.th : LEAD.lips;
          const alv = cs.alv ? (ls.slice(i + cs.n).some((x) => VOWELS.includes(x.c)) ? ALV.pre : ALV.post) : undefined;
          // (RHOTIC: an r after a vowel that closes its syllable)
          const post = ls[i].c === 'r' && i > 0 && VOWELS.includes(ls[i - 1].c) && !VOWELS.includes(ls[i + 1]?.c ?? '-');
          // (a doubled letter is one sound: "happen", "stopped", "summer" made two closures in a row)
          if (lastK && cs.shape && lastK.shape === cs.shape && ls[i - 1]?.c === ls[i].c) {
            lastK.t1 = Math.max(lastK.t1, end - ld);
            i += cs.n;
            continue;
          }
          const key: LipKey = { t0: ls[i].t0 - ld, t1: end - ld, rise: cs.shape === 'TH' ? TH_RISE : undefined, shape: cs.shape ?? 'closed', w: cs.close || cs.shape === 'FV' ? 1 : cs.shape === 'W' ? Math.max(LIPS_MIN.W, Math.min(1.15, g)) : Math.min(1.15, g) * (post ? RHOTIC.post : 1), close: 'close' in cs ? cs.close : undefined, alv, snd: ls[i].t0, post };
          if (cs.shape) tr.lips.push(key);
          lastW = cs.shape === 'W' ? key : null;
          lastK = cs.shape ? key : null;
          i += cs.n;
          // (SPELL.uSilent: the u of "build", "built", "buy")
          if (ls[i - 1]?.c === 'b' && ls[i]?.c === 'u' && SPELL.uSilent.has(bareS)) i++;
        }
        if (i >= ls.length) break;
        // the vowel group (a final silent e after a consonant closes nothing)
        let j = i;
        while (j < ls.length && VOWELS.includes(ls[j].c)) j++;
        // (a y inside a word before another vowel ends its own syllable: "every-one", "any-one"; grouped as "yo" it was said
        // "ee" and "one" lost its vowel)
        if (i > 0 && ls[i].c === 'y' && j > i + 1) j = i + 1;
        // (an -ing after a vowel is its own syllable: "be-ing", "do-ing", "go-ing", "see-ing")
        if (j - i >= 2 && ls[j - 1].c === 'i' && ls[j]?.c === 'n' && ls[j + 1]?.c === 'g') j--;
        // (SPELL.hiatus: two vowels said as two syllables, "re|act", "i|de|a")
        for (const h of SPELL.hiatus[bareS] ?? []) if (h > i && h < j) j = h;
        // (HIATUS: and the word's own split, on the voice's fit of it)
        if (w.hiatus) for (const h of HIATUS.words[bareS] ?? []) if (h > i && h < j) j = h;
        const grp = ls.slice(i, j).map((x) => x.c).join('');
        // (only when the word has a vowel before it: "the" and "she" were said with no vowel, the jaw held at the TH's or the
        // SH's through "thuh", 01 41.17-41.29)
        if (grp === 'e' && j === ls.length && i > 1 && ls.slice(0, i).some((x) => VOWELS.includes(x.c)) && !SPELL.saidE.has(bareS)) break;
        // (what follows, apostrophes dropped: "we're" is an r-coloured vowel, not a wide E)
        // (SILENT_E: what follows reads to the stem's silent e: "base|ment" is "base", a long a)
        const fol = ls.slice(j);
        const se = fol.findIndex((x) => x.stemE);
        const tl = (se >= 0 ? fol.slice(0, se + 1).map((x) => x.c).join('') + 'e' : fol.map((x) => x.c).join('')).replace(/'/g, '');
        const before = ls.slice(0, i).some((x) => VOWELS.includes(x.c)), afterV = fol.some((x) => VOWELS.includes(x.c));
        // (vowelGroups' stress, the same rules and STRESS's words, when it found this group; PHONES: and its vowel, the dictionary's)
        const syl = ls[i].syl && ls[i].syl!.j === j ? ls[i].syl : undefined;
        // (SPELL2.hetero: a heteronym's vowel by its line)
        const hph = SPELL2.on && PHONES.on && SPELL2.hetero[bareS]?.re.test(l.text) ? SPELL2.hetero[bareS].ph : undefined;
        const vs = hph || syl?.ph ? phShape((hph ?? syl!.ph)!, grp, fol.map((x) => x.c).join('').replace(/'/g, ''), bareS, ls[i - 1]?.c ?? '') : vowelShape(grp, tl.slice(0, 3), tl, bareS, ls[i - 1]?.c ?? '', !before);
        // (ROUND_WAIT: right after a word ending on a rounded vowel (U, O) the next vowel waits for it: its jaw no earlier than that vowel's end
        // + `hold` minus its rise, by at most `max` s)
        let wait = 0;
        for (let q = tr.lips.length - 1; q >= 0 && q >= tr.lips.length - 8; q--) {
          const pk = tr.lips[q];
          if (!pk.vowel) continue;
          if (!lastW && pk.fin && (pk.shape === 'U' || pk.shape === 'O')) wait = Math.max(0, Math.min(ROUND_WAIT.max, ROUND_WAIT.share * (ls[j - 1].t1 - ls[i].t0), pk.t1 + LEAD.lips + ROUND_WAIT.hold + JAW.rise - ls[i].t0));
          break;
        }
        const tn = ls[i].t0 + wait, te = Math.max(ls[j - 1].t1, tn + 0.02);
        // (the jaw falls through the consonant after the vowel; a silent l isn't one, SPELL.lSilent: the k of "talk" is)
        const jn = j < ls.length - 1 && ls[j].c === 'l' && 'kdfm'.includes(ls[j + 1].c) && SPELL.lSilent.test(bareS) ? j + 1 : j;
        const t1s = jn < ls.length ? ls[Math.min(ls.length - 1, jn)].t1 : te;
        // (W_HOLD: after a W the jaw waits for the pucker: with the jaw rising from the W's start, "want" opened to an "ah" on
        // its first frame, never puckering, critic r16 at 12 11.96)
        // (MISREAD.wOne: "one", "once", "someone" start with a w the spelling hasn't; the group may be "eo" or "yo")
        const wOne = !lastW && /o$/.test(grp) && MISREAD.wOne.test(bareS) && /^n/.test(ls.slice(j).map((x) => x.c).join(''));
        const wh = lastW ? W_HOLD : wOne ? MISREAD.wHold : 0;
        if (lastW) lastW.t1 += W_HOLD;
        // (UNSTRESSED: an ending's vowel or a `pre` word's first, in a word of two syllables or more)
        const end = (grp + fol.map((x) => x.c).join('')).replace(/'/g, '');
        const pre = !before && afterV && UNSTRESSED.pre.has(bareS);
        const unst = !acro && (syl ? syl.weak : (before && UNSTRESSED.ending.test(end)) || (before && UNSTRESSED.after[end]?.test(ls.slice(0, i).map((x) => x.c).join(''))) || pre);
        // (a `pre` word's first vowel is a schwa: "uh-bout", "bih-cause")
        if (pre) Object.assign(vs, { a: grp[0] === 'e' ? 'I' : 'A', b: undefined });
        // (PHONES: a reduced word's "oh" is one shape, not the "oh-oo" glide: "so")
        if (syl?.ph && reduced && vs.a === 'O' && vs.b === 'U') vs.b = undefined;
        // (an unstressed "ee": a final y's, or PHONES: the dictionary's IY)
        const eeEnd = syl?.ph ? /^IY/.test(syl.ph) : /^(y|ys|ey|ies|ied|ier|iest|ily)$/.test(end);
        const jaw0 = unst ? Math.min(vs.jaw, eeEnd ? UNSTRESSED.ee : UNSTRESSED.jaw) : vs.jaw;
        // (LOUD: the voice's own level for this syllable against its line)
        const lk = loudK(ls[i].loud);
        // (ACCENTS.round: a reduced function word's rounded vowel keeps the old cut and gain: ROUND.jaw already takes 40% of its jaw
        // and the lips say it, LIPS_MIN; cut again, "for", "or", "so", "you", "to" said no jaw at all, tools/toyface/lowpeaks.mts)
        const rk = reduced && ACCENTS.on && ROUND.shapes.has(vs.a) ? ACCENTS.round : null;
        // (ACRO: an acronym's letters before its last are the weaker beats, and the word keeps the plain ceiling)
        const acK = ACRO.on && acro && afterV ? ACRO.lead : 1;
        const tgC = ACRO.on && acro ? Math.min(tg, GAIN.base) : tg;
        const jRaw = (reduced ? Math.min(rk ? rk.reduced : REDUCED, jaw0) * (rk ? rk.func / GAIN.func : 1) : jaw0) * g * (syl?.prim && !acro ? STRESS.prim : 1) * lk * acK;
        const jk: JawKey = { t0: (lastW ? tn : onset) - LEAD.jaw + wh, tn: tn - LEAD.jaw + wh, te: Math.max(te - LEAD.jaw, tn - LEAD.jaw + wh), t1: Math.max(t1s - LEAD.jaw, tn - LEAD.jaw + wh), J: ceilJaw(jRaw, tgC), prim: !!syl?.prim, j0: reduced ? Math.min(rk ? rk.reduced : REDUCED, jaw0) : jaw0, db: ls[i].loud };
        // (REDUCED_OO: a fast unstressed "to", "you", "do")
        const fastOO = reduced && MISREAD.oo.has(bareS) && w.t1[w.t1.length - 1] - w.t0[0] < REDUCED_OO.fast;
        // (JAW_CEIL: the vowel's lips come down with its jaw, so a quiet line's open vowel is a smaller mouth, not a slot; by the
        // ceiling of the jaw without LOUD's share: with it, a louder syllable's lips shrank as its jaw grew, ~4% at +3 dB,
        // code review r12 item 4)
        const lw = (unst ? UNSTRESSED.lips : 1) * (fastOO ? REDUCED_OO.lips : reduced ? REDUCED_LIPS : 1) * (jRaw > 0 ? Math.min(1, ceilJaw(jRaw / lk, tgC) / Math.min(JAW.max, jRaw / lk)) : 1) * (lk < 1 ? 1 - LOUD.lips * (1 - lk) : 1);
        if (wait > 0) jk.t0 = Math.max(jk.t0, jk.tn - JAW.rise);
        if (wOne) jk.wE = true;
        tr.jaw.push(jk);
        const mid = vs.b ? tn + (te - tn) * 0.55 : te;
        // (MISREAD.wOne: the "one" of "one", "once", "everyone" starts with a w the spelling hasn't: a pucker into the vowel)
        // (as the closed shape with the W's lips in `extra`: a W key is a ROUND shape, held at least ROUND.min, and its pucker
        // ran through the "uh" and opened it to an "oh")
        if (wOne) tr.lips.push({ t0: tn - LEAD.lips - MISREAD.wLead, t1: tn - LEAD.lips + MISREAD.wHold, shape: 'closed', w: 1, extra: MISREAD.wLips, wE: true });
        // (said through a square mouth, an O opens to AW: rounded, the lips' stretch was taken away, face.ts ROUND_OVER)
        // (LIPS_MIN: a rounded vowel's lips at least `round`, unless it's a fast to/you/do, REDUCED_OO)
        const roundMin = (sh: string, w: number) => (!fastOO && !unst && (sh === 'U' || sh === 'O') ? Math.max(LIPS_MIN.round, w) : w);
        // (fin: the word ends on this vowel, ROUND_WAIT)
        const fin = j >= ls.length;
        // (ACCENTS.uh: an unstressed or reduced vowel that isn't rounded, a glide or an "ee" is a relaxed "uh")
        const uh = ACCENTS.on && (unst || reduced) && !vs.b && ACCENTS.uh.has(vs.a) && !(unst && eeEnd) && !(reduced && ACCENTS.iy.has(bareS));
        tr.lips.push({ t0: tn - LEAD.lips, t1: mid - LEAD.lips, shape: uh ? 'UH' : sq && vs.a === 'O' ? 'AW' : vs.a, w: roundMin(vs.a, Math.min(1.15, g) * lw), vowel: true, extra: sq, jk, weak: unst, fin: fin && !vs.b, vt: tn });
        if (vs.b) tr.lips.push({ t0: mid - LEAD.lips, t1: te - LEAD.lips, shape: vs.b, w: roundMin(vs.b, Math.min(1.1, g) * lw), vowel: true, extra: sq, jk, weak: unst, fin, vt: mid });
        // (DIPH_JAW: the jaw closes through an "ee" glide)
        if (vs.b === 'I' && DIPH_JAW.on && te > tn) jk.gl = (mid - tn) / (te - tn);
        onset = j < ls.length ? ls[j].t0 : te;
        i = j;
      }
      // (SYLLABIC: the syllabic consonant's own small beat after the word's last vowel: at most SYLLABIC.half of that syllable's
      // jaw and an unstressed syllable's (UNSTRESSED.jaw x the word's gain, by the voice's level for it), rising through the
      // consonant before it, held over its own letter (where the voice's fit put it) and falling to the word's end)
      if (sylP !== null && tr.jaw.length > jw0) {
        const q = ls.findIndex((x) => x.ti === sylP);
        if (q > 0) {
          const pj = tr.jaw[tr.jaw.length - 1];
          const J = ceilJaw(Math.min(SYLLABIC.half * pj.J, UNSTRESSED.jaw * g * loudK(ls[q].loud)), tg);
          const tn = Math.max(ls[q].t0, pj.te + LEAD.jaw + 0.02);
          tr.jaw.push({ t0: ls[q - 1].t0 - LEAD.jaw, tn: tn - LEAD.jaw, te: Math.max(ls[q].t1, tn + 0.03) - LEAD.jaw, t1: Math.max(ls[ls.length - 1].t1, ls[q].t1) - LEAD.jaw, J, j0: UNSTRESSED.jaw, db: ls[q].loud, syl: true });
        }
      }
      // (STRESS.secMax: in a word with a listed secondary stress, a full syllable opens no wider than secMax x the primary's
      // jaw, its vowel's lips with it; a more open vowel than the primary's may open more, by its vowel's own height (j0)
      // against the primary's to STRESS.like: against the primary's absolute jaw alone, an "oo" or "ee" primary cut an open secondary to its own small
      // opening, "af" of "afterNOON" 12 45.19 at 23% of r10, "Ev" of "EvoLUtion" 05 14.89 at 35%, "En" of "EngiNEER" 05
      // 57.99 at 50% (code review r12, review-r12-f). (Not the shares alone: that cut every syllable LOUD made louder than
      // the primary, "calculator" 04 5.09 0.71 -> 0.60, "sabotage" 18~enforce 12.30 0.76 -> 0.61)
      // (PHONES: and a word whose stress is the dictionary's, its secondary stress (2) full but no wider than its primary)
      if ((STRESS.words[bareS as keyof typeof STRESS.words] as number[] | undefined)?.length! > 1 || (PHONES.on && !STRESS.words[bareS] && tr.jaw.length - jw0 > 1 && (lexVowels(bareS, tr.jaw.length - jw0) ?? []).some((v) => v.endsWith('2')))) {
        const ks = tr.jaw.slice(jw0), pj = ks.find((k) => k.prim);
        if (pj)
          for (const k of ks) {
            const cap = pj.J * STRESS.secMax * (STRESS.like && k.j0 && pj.j0 ? Math.max(1, k.j0 / pj.j0) ** STRESS.like : 1);
            if (k.prim || k.J <= cap) continue;
            const r = cap / k.J;
            k.J = cap;
            for (let q = lw0; q < tr.lips.length; q++) if (tr.lips[q].jk === k) tr.lips[q].w *= r;
          }
      }
      // (TONGUE_LIPS, ANTICIPATE: this word's keys (its serial is its index in tr.words) and its end)
      for (let q = lw0; q < tr.lips.length; q++) tr.lips[q].wd = wordEnd.length;
      wordEnd.push(ls[ls.length - 1].t1 - LEAD.lips);
    }
    // (PAUSE_OPEN: the short pauses between this line's words (by the line's own timing, as acting.ts LIFE.pause: a longer one
    // is a thought, its swallow and its breath), over the lip-sync's span of it, not where the tag in force is angry)
    if (PAUSE_OPEN.on)
      for (let q = tw0; q + 1 < tr.words.length; q++) {
        const a = tr.words[q].t1, b = tr.words[q + 1].t0, at = wAt[q + 1 - tw0];
        if (!(b > a) || wRaw[q + 1 - tw0][0] - wRaw[q - tw0][1] >= PAUSE_OPEN.max) continue;
        const tag = tagAt(l, at);
        if (ANGRY.test(tag) || moodOf(tag) === 'angry') continue;
        tr.pauses.push({ t0: a, t1: b, j: PAUSE_OPEN.jaw * gainAt(l, at) });
      }
  }
  tr.lips.sort((a, b) => a.t0 - b.t0);
  // (before ROUND's lead moves the rounded keys earlier, so the keys are in the sounds' order)
  // (VOWEL_ROOM: a closure's or F/V's minimum hold stops `hold` of the way into the vowel after it, and its lead doesn't start
  // before `lead` of the way through the vowel before it, so a short word's vowel still opens the jaw)
  tr.lips.forEach((k, i) => {
    if (!k.close && k.shape !== 'FV') return;
    const nv = tr.lips.slice(i + 1).find((x) => x.vowel);
    let pv: LipKey | undefined;
    for (let j = i - 1; j >= 0; j--) if (tr.lips[j].vowel) { pv = tr.lips[j]; break; }
    let moved = false;
    if (pv && pv.t1 > k.t0 - 0.1) {
      // (and it starts forming no earlier than that either: LIPS.rise's 2-3 frames of forming took the short vowel of "from",
      // "give", "me" back under the jaw's 0.12)
      k.riseFrom = pv.t0 + VOWEL_ROOM.lead * (pv.t1 - pv.t0);
      if (!k.close) k.t0 = Math.min(k.t1, Math.max(k.t0, k.riseFrom));
      // (VOWEL_ROOM.open: after a short vowel it forms no earlier than `open` into it, moved later up to its own sound)
      // (BETWEEN: not after an unstressed vowel when the vowel after it is stressed: the "re" of "re-MEM-ber" took the room
      // the "MEM" needed, and the M's either side of it shut over it)
      if (pv.t1 - pv.t0 < VOWEL_ROOM.short && k.snd !== undefined && !(BETWEEN.weakFirst && pv.weak && nv && !nv.weak && nv.t0 < k.t0 + 0.4)) {
        const from = pv.t0 + VOWEL_ROOM.open;
        k.riseFrom = Math.max(k.riseFrom, from);
        const t0 = Math.min(k.snd, Math.max(k.t0, from + LIPS.minRise));
        if (t0 > k.t0) {
          k.t1 = Math.max(k.t1, t0);
          k.t0 = t0;
          moved = true;
        }
      }
    }
    // (a closure stays shut at least `closeFloor` s, a frame or more at 24 fps: M/B/P read, critic r9)
    if (nv && nv.t0 < k.t0 + 0.4) {
      // (a closure `open` moved later stays shut `shutMoved` s: it lost the hold its lead gave it, "Somewhere" 06 38.97)
      k.holdTo = Math.max(nv.t0 + VOWEL_ROOM.hold * (nv.t1 - nv.t0), k.close ? k.t0 + (moved ? VOWEL_ROOM.shutMoved : VOWEL_ROOM.closeFloor) : -Infinity);
      // (VOWEL_ROOM.release: into a short vowel an F/V holds none of the way in and lets go quicker; a closure keeps its hold
      // and release: cut, "be", "body" shut for one frame at 30 fps, tools/toyface/closures.mts)
      if (nv.t1 - nv.t0 < VOWEL_ROOM.short && !k.close) {
        k.holdTo = Math.min(k.holdTo, nv.t0);
        k.fall = VOWEL_ROOM.release;
      }
    }
  });
  // (ALV_ROOM: an alveolar's clamp on the jaw closes no earlier than VOWEL_ROOM.lead of the way through the vowel before it:
  // rising LIPS.closeRise ahead of its key it shut the jaw over the short vowel before it, "nobody", "smart", "password")
  tr.lips.forEach((k, i) => {
    if (!k.alv) return;
    for (let j = i - 1; j >= 0; j--)
      if (tr.lips[j].vowel) {
        const pv = tr.lips[j];
        if (pv.t1 > k.t0 - 0.1) k.alvFrom = pv.t0 + VOWEL_ROOM.lead * (pv.t1 - pv.t0);
        break;
      }
  });
  // (BETWEEN: a closure or F/V released into a vowel that runs into the next clamp lets go in time for the vowel to be seen)
  tr.lips.forEach((k, i) => {
    const fv = k.shape === 'FV';
    if (!k.close && !fv) return;
    const nv = tr.lips.slice(i + 1).find((x) => x.vowel);
    if (!nv || !nv.jk || nv.t0 >= k.t0 + 0.4) return;
    let last = nv;
    for (const x of tr.lips.slice(i + 1)) if (x.jk === nv.jk && x.t1 > last.t1) last = x;
    // (the next clamp: the first closure, F/V or alveolar after the vowel's keys start, before its last one ends + 0.1 s)
    const c2 = tr.lips.slice(i + 1).find((x) => x !== k && !x.vowel && x.t0 > nv.t0 && (x.close || x.shape === 'FV' || x.alv) && x.t0 < last.t1 + 0.1);
    if (!c2) return;
    const lipsC2 = c2.close || c2.shape === 'FV';
    const alvStart = () => {
      const ta = c2.alvAt ?? c2.t0 + LEAD.lips - LEAD.close;
      return ta - Math.max(LIPS.minRise, Math.min(LIPS.closeRise, ta - (c2.alvFrom ?? -Infinity)));
    };
    const s2 = lipsC2 ? c2.t0 - riseOf(c2) : alvStart();
    let h1 = holdEnd(k);
    const f1 = Math.min(k.fall ?? LIPS.fall, fv ? BETWEEN.fvRel : BETWEEN.rel);
    if (s2 - (h1 + f1 / 2) >= BETWEEN.gap) return;
    k.fall = f1;
    // (the hold: as short as the gap asks, never under BETWEEN.hold (a hold at VOWEL_ROOM.closeFloor read shut one frame with
    // the quicker release) or BETWEEN.fvHold, nor the key's own sound; an F/V's never longer than it was)
    const floor = fv ? Math.min(h1, k.t0 + BETWEEN.fvHold) : k.t0 + BETWEEN.hold;
    const want = Math.max(floor, k.t1, Math.min(h1, s2 - BETWEEN.gap - f1 / 2));
    if (want !== h1) h1 = k.holdTo = want;
    // (an alveolar after an F/V's vowel clamps no earlier than ALV_SEE after the bite lets go, as after a closure)
    if (!lipsC2 && fv) {
      const from = h1 + f1 / 2 + ALV_SEE;
      c2.alvFrom = Math.max(c2.alvFrom ?? -Infinity, from);
      const ta = c2.t0 + LEAD.lips - LEAD.close;
      c2.alvAt = Math.min(c2.t1 + LEAD.lips - LEAD.close, Math.max(c2.alvAt ?? ta, from + ALV_SEE_RISE));
    }
    if (!lipsC2 || s2 - (h1 + f1 / 2) >= BETWEEN.gap || c2.snd === undefined) return;
    // (the closure or F/V after the vowel forms later, over BETWEEN.rise, up to BETWEEN.lead before its sound)
    const t0 = Math.min(c2.snd - BETWEEN.lead, h1 + f1 / 2 + BETWEEN.gap + BETWEEN.rise);
    if (t0 <= c2.t0) return;
    c2.t1 = Math.max(c2.t1, t0);
    // (a closure still shut BETWEEN.hold from its new start; an F/V keeps its VOWEL_ROOM hold)
    if (c2.close && c2.holdTo !== undefined) c2.holdTo = Math.max(c2.holdTo, t0 + BETWEEN.hold);
    c2.t0 = t0;
    c2.rise = BETWEEN.rise;
  });
  // (AFTER_CLOSE: the vowel after a closure runs on past the lips' parting, so its jaw and its shape are seen)
  const releaseOf = new Map<LipKey, number>();
  tr.lips.forEach((k, i) => {
    if (!k.close) return;
    const nv = tr.lips.slice(i + 1).find((x) => x.vowel);
    if (!nv || !nv.jk || nv.t0 >= k.t0 + 0.4) return;
    k.fall = Math.min(k.fall ?? LIPS.fall, AFTER_CLOSE.rel);
    const t1x = Math.max(k.t1, k.t0 + LIPS.closeMin);
    const shut = k.holdTo !== undefined ? Math.max(k.t1, Math.min(t1x, k.holdTo)) : t1x;
    const want = shut + AFTER_CLOSE.part * (k.fall ?? LIPS.fall) + AFTER_CLOSE.show;
    releaseOf.set(nv, shut + AFTER_CLOSE.part * (k.fall ?? LIPS.fall));
    let last = nv;
    for (const x of tr.lips.slice(i + 1)) if (x.jk === nv.jk && x.t1 > last.t1) last = x;
    if (last.t1 >= want) return;
    // (never into the next sound's key: a consonant already forming, or the next word)
    const nx = tr.lips.find((x) => x !== k && x.jk !== nv.jk && x.t0 > last.t0);
    const t1 = Math.min(want, last.t1 + AFTER_CLOSE.max, nx ? Math.max(last.t1, nx.t0 + AFTER_CLOSE.into) : Infinity);
    if (t1 <= last.t1) return;
    last.t1 = t1;
    nv.jk.te = Math.max(nv.jk.te, t1);
    nv.jk.t1 = Math.max(nv.jk.t1, nv.jk.te);
  });
  // (ALV_SEE: between a closure and a t/d/n/s/z the vowel is seen before the clamp: it closes no earlier than ALV_SEE after the
  // lips part, later within its own key's span)
  tr.lips.forEach((k, i) => {
    if (!k.alv) return;
    let pv: LipKey | undefined;
    for (let j = i - 1; j >= 0; j--) if (tr.lips[j].vowel) { pv = tr.lips[j]; break; }
    const rel = pv && releaseOf.get(pv);
    if (rel === undefined || pv!.t1 < k.t0 - 0.1) return;
    const from = rel + ALV_SEE;
    k.alvFrom = Math.max(k.alvFrom ?? -Infinity, from);
    const ta = k.t0 + LEAD.lips - LEAD.close;
    k.alvAt = Math.min(k.t1 + LEAD.lips - LEAD.close, Math.max(ta, from + ALV_SEE_RISE));
  });
  tr.lips.forEach((k, i) => {
    if (!ROUND.shapes.has(k.shape)) return;
    // (a rounded consonant before an open vowel doesn't linger into it: the J of "job" kept its funnel through the "ah"
    // and the open vowel came out a trumpet)
    const nv = k.vowel ? null : tr.lips.slice(i + 1).find((x) => x.vowel);
    const lag = nv && nv.t0 < k.t1 + 0.03 && !ROUND.shapes.has(nv.shape) ? 0 : ROUND.lag;
    // (RHOTIC: a syllable-closing r stays in its own time)
    if (k.post) return;
    // (ROUND.room: not back over most of the unrounded vowel before it)
    let room = -Infinity;
    // (OH_GLIDE: this glide kept room for its own rounded first half)
    let ohg = false;
    if (ROUND.room)
      for (let j = i - 1; j >= 0; j--) {
        const p = tr.lips[j];
        if (!p.vowel) continue;
        // (ROUND.glide: a glide's own open first half, the "ah" of "out", keeps its first part; its rounded first half, the "oh" of
        // "know", lets the rounding through)
        const own = !!k.jk && p.jk === k.jk;
        if (own && ROUND.shapes.has(p.shape)) {
          // (OH_GLIDE: nor back over its own rounded first half: `p` has already been led and lagged, so by its sound's time)
          if (!OH_GLIDE.on) continue;
          const p0 = (p.vt ?? p.t0 + LEAD.lips) - LEAD.lips;
          if (k.t0 > p0) (room = p0 + ROUND.glide * (k.t0 - p0)), (ohg = true);
          break;
        }
        if (!ROUND.shapes.has(p.shape) && p.t1 > k.t0 - ROUND.lead - LIPS.rise) room = p.t0 + (own ? ROUND.glide : VOWEL_ROOM.lead) * (p.t1 - p.t0);
        break;
      }
    // (ROUND.form: from `room` the shape forms over at least `form` s, as far as its own key's start)
    const t0 = Math.max(k.t0 - ROUND.lead, Math.min(k.t0, room + ROUND.form));
    if (room > -Infinity) k.riseFrom = Math.max(k.riseFrom ?? -Infinity, room);
    // (and never quicker than `form`: in a squeezed word, "Now" 13 3.80 at 0.05 s, the room left the pucker one frame to form)
    if (room > -Infinity && t0 - room < ROUND.form) k.rise = Math.max(k.rise ?? 0, ROUND.form);
    // (OH_GLIDE: its end where it was, by the led start: held ROUND.min from the later one it ran on into the next word's vowel,
    // "ozone layer" 18 20.30)
    k.t1 = Math.max(k.t1 + lag, (ohg ? k.t0 - ROUND.lead : t0) + ROUND.min);
    k.t0 = t0;
  });
  // (FV_W: an F/V and the W after it in turn, not one inside the other's hold)
  if (FV_W.on) {
    tr.lips.sort((a, b) => a.t0 - b.t0);
    tr.lips.forEach((k, i) => {
      if (k.shape !== 'FV') return;
      const h1 = holdEnd(k), f1 = k.fall ?? LIPS.fall;
      // (the next rounded consonant: a W, or "one"'s w (MISREAD.wOne, a key with the W's lips in `extra`))
      const w = tr.lips.slice(i + 1, i + 5).find((x) => !x.vowel && !x.close && x.snd !== undefined ? x.shape === 'W' : !x.vowel && !!x.extra?.lipPucker && x.shape === 'closed');
      if (!w || w.t0 >= h1 + f1 || w.t0 < k.t0) return;
      // (only when no vowel comes between them: "if we", not "fewer"; the W's own vowel starts after its sound)
      // (by the sounds' times: a vowel's lip key may lead it, ROUND.lead)
      const wSnd = w.snd ?? w.t0 + LEAD.lips + MISREAD.wLead, fSnd = k.snd ?? k.t0 + LEAD.fv;
      const vs = tr.lips.filter((x) => x.vt !== undefined && x.vt > fSnd - 0.3 && x.vt < wSnd + 0.3).sort((a, b) => a.vt! - b.vt!);
      if (vs.some((x) => x.vt! > fSnd && x.vt! < wSnd)) return;
      const ownV = vs.find((x) => x.vt! >= wSnd);
      const avail = w.t1 - k.t0;
      const hF = Math.max(FV_W.fMin, Math.min(h1 - k.t0, avail - FV_W.cross - FV_W.wMin));
      const hEnd = Math.max(k.t1, k.t0 + hF);
      k.holdTo = hEnd;
      k.fall = FV_W.cross;
      w.riseFrom = hEnd;
      w.rise = FV_W.cross;
      w.t0 = hEnd + FV_W.cross;
      w.t1 = Math.max(w.t1, w.t0 + FV_W.wMin);
      // (and the vowel's jaw waits for the W, as W_HOLD: its peak `jawAfter` s after the W is full, at most `jaw` s later)
      const jk = ownV?.jk;
      if (jk) {
        const sh = Math.min(FV_W.jaw, Math.max(0, w.t0 + FV_W.jawAfter - jk.tn));
        jk.t0 = Math.max(jk.t0, Math.min(jk.tn + sh, jk.t0 + sh));
        jk.tn += sh;
        jk.te = Math.max(jk.te, jk.tn);
        jk.t1 = Math.max(jk.t1, jk.te);
      }
      w.seq = true;
    });
  }
  // (TONGUE_LIPS: a vowel's lips run on through the consonants after it that have no shape of their own (the tongue's t, d,
  // n, l; k, g, h, ng) to the next shape in its word, or the word's end; after the rules above sized its room)
  if (TONGUE_LIPS.on) {
    tr.lips.sort((a, b) => a.t0 - b.t0);
    const byWord = new Map<number, LipKey[]>();
    for (const k of tr.lips) if (k.wd !== undefined) (byWord.get(k.wd) ?? byWord.set(k.wd, []).get(k.wd)!).push(k);
    for (const [wd, ks] of byWord)
      ks.forEach((k, i) => {
        // (a syllable's last vowel key: a glide's second shape, or its only one)
        if (!k.vowel || ks.some((x) => x !== k && x.vowel && x.jk === k.jk && x.t0 > k.t0)) return;
        const nx = ks.slice(i + 1).find((x) => x.shape !== 'TONGUE' && x.jk !== k.jk);
        const to = nx ? nx.t0 : wordEnd[wd];
        if (to > k.t1) k.t1 = to;
      });
  }
  // (ANTICIPATE: a word's first lip shape after a silence, a contact or a rounding, forms over ANTICIPATE.rise)
  if (ANTICIPATE.on) {
    // (by the sounds' order: a rounded vowel's key leads its sound by ROUND.lead, ahead of the F of "For")
    const sndOf = (k: LipKey) => k.snd ?? k.vt ?? k.t0 + LEAD.lips;
    const seen = new Set<number>();
    for (const k of [...tr.lips].sort((a, b) => sndOf(a) - sndOf(b))) {
      if (k.wd === undefined || seen.has(k.wd) || k.shape === 'TONGUE') continue;
      seen.add(k.wd);
      // (a silence in the voice: the words' own character timing, as the ear hears it and PAUSE_OPEN judges a pause)
      const w = tr.words[k.wd], pw = tr.words[k.wd - 1];
      if (!w || (pw && w.r![0] - pw.r![1] < ANTICIPATE.silence)) continue;
      // (from no earlier than the word before's end in the lip-sync, nor a vowel's room before it, VOWEL_ROOM's riseFrom)
      if (k.close || k.shape === 'FV' || k.shape === 'W' || (k.shape === 'closed' && !!k.extra?.lipPucker) || (k.vowel && (k.shape === 'U' || k.shape === 'UL' || k.shape === 'O')))
        k.rise = Math.max(riseOf(k), Math.min(ANTICIPATE.rise, k.t0 - Math.max(k.riseFrom ?? -Infinity, pw ? pw.t1 : -Infinity)));
    }
  }
  tr.jaw.sort((a, b) => a.t0 - b.t0);
  tr.lips.sort((a, b) => a.t0 - b.t0);
  tr.pauses.sort((a, b) => a.t0 - b.t0);
  tr.corners.sort((a, b) => a.t0 - b.t0);
  return tr;
}

/**
 * the line's words (l.words) as the voice says them, for the probes in tools/toyface that time a word by the line's characters
 * (closures.mts, lowpeaks.mts, mouthpeak.mts, lipsprobe.mts' pauses): each word's [t0, t1], or WORD_SPAN's span where the
 * generator moved it (r2)
 */
export function voiceWordSpans(l: TimedDialogue): [number, number][] {
  const fits = ALIGN_ON && l.chars && l.clip ? SPEECH_ALIGN[`${l.clip.replace(/^.*\//, '').replace(/\.mp3$/, '')}@${l.chars.t0[0].toFixed(3)}`] : undefined;
  const toks = l.chars ? [...l.chars.text.matchAll(/\S+/g)] : [];
  return l.words.map((w, i) => {
    const f = WORD_SPAN.on && fits && toks[i] ? fits[toks[i].index! + Math.max(0, toks[i][0].search(/[A-Za-z0-9]/)) + ALT.W] : undefined;
    let s0 = NaN, s1 = NaN;
    if (f) for (let q = 0; q + 1 < f.length; q++) if (f[q] === 4000) s0 = f[q + 1]; else if (f[q] === 3000) s1 = f[q + 1];
    return s1 > s0 ? [s0, s1] : [w.t0, w.t1];
  });
}
const CACHE = new WeakMap<SceneInfo, Map<string, Track>>();
/** the keys lipsyncAt reads, for the probes in tools/toyface (keys.mts) */
export const lipKeysOf = (scene: SceneInfo, id: string) => trackOf(scene, id);
function trackOf(scene: SceneInfo, id: string): Track {
  let m = CACHE.get(scene);
  if (!m) CACHE.set(scene, (m = new Map()));
  let t = m.get(id);
  if (!t) m.set(id, (t = buildTrack(scene, id)));
  return t;
}

const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** the first index whose key could reach t (keys sorted by t0; none is longer than `span`) */
function firstFrom<T extends { t0: number }>(keys: T[], t: number, span: number) {
  let lo = 0, hi = keys.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (keys[m].t0 < t - span) lo = m + 1;
    else hi = m;
  }
  return lo;
}

/**
 * the speech channels at t (jawOpen and the lips' and tongue's), and the jaw alone (0..1), for the mouth's other users
 * (a pressed mouth between words). Zero in silence.
 */
export function lipsyncAt(scene: SceneInfo, id: string, t: number, inner = false): { ch: ChannelPose; jaw: number; on: number; pull: [number, number]; peel: number } {
  // (STUDIO.lead: the whole lip-sync a frame earlier; the inner look back, TONGUE_JAW.lag, is already from the moved time)
  if (STUDIO.on && !inner) t += STUDIO.lead;
  const tr = trackOf(scene, id);
  // the jaw: the highest syllable over t, each rising from its onset to its vowel, held, falling to its end (settling
  // longer where a pause follows)
  let jaw = 0;
  for (let i = firstFrom(tr.jaw, t, 2); i < tr.jaw.length && tr.jaw[i].t0 - Math.max(JAW.rise, W_EASE.rise) < t; i++) {
    const k = tr.jaw[i];
    const next = tr.jaw[i + 1];
    const pause = !next || next.t0 - k.t1 > JAW.pause;
    const up0 = Math.min(k.t0, k.tn - (k.wE && W_EASE.on ? W_EASE.rise : JAW.rise));
    const dn1 = Math.max(k.t1, k.te + (pause ? JAW.settle : JAW.fall));
    if (t <= up0 || t >= dn1) continue;
    const e = ss(up0, k.tn, t) * (1 - ss(k.te, dn1, t));
    // (JAW.sag: a held vowel eases back a little through its hold)
    const sag = 1 - JAW.sag * ss(k.tn, k.te + JAW.sagTail, t);
    // (DIPH_JAW: and a long diphthong's closes through its glide)
    const dip = k.gl !== undefined && k.te - k.tn >= DIPH_JAW.min ? 1 - DIPH_JAW.sag * ss(k.tn + k.gl * (k.te - k.tn) - DIPH_JAW.lead, k.te, t) : 1;
    jaw = Math.max(jaw, k.J * e * sag * dip);
  }
  // (inside a word the jaw never quite shuts)
  let on = 0;
  for (let i = firstFrom(tr.words, t, 4); i < tr.words.length && tr.words[i].t0 - 0.05 < t; i++) {
    const w = tr.words[i];
    const e = ss(w.t0 - 0.05, w.t0, t) * (1 - ss(w.t1, w.t1 + LIPS.settle, t));
    on = Math.max(on, e);
    jaw = Math.max(jaw, JAW.floor * w.g * e);
  }
  // (PAUSE_OPEN: nor in a short pause inside a line: the lips just apart)
  for (let i = firstFrom(tr.pauses, t, PAUSE_OPEN.max + PAUSE_OPEN.ease); i < tr.pauses.length && tr.pauses[i].t0 - PAUSE_OPEN.ease < t; i++) {
    const p = tr.pauses[i];
    if (t >= p.t1 + PAUSE_OPEN.ease) continue;
    jaw = Math.max(jaw, p.j * ss(p.t0 - PAUSE_OPEN.ease, p.t0, t) * (1 - ss(p.t1, p.t1 + PAUSE_OPEN.ease, t)));
  }
  const ch: ChannelPose = { jawOpen: jaw };
  let fv = 0;
  // (a sh / ch / j over t: CH_OPEN)
  let chE = 0;
  // (an open vowel over t: LOW_TEETH)
  let opV = 0;
  // (a t/d/n/s/z over t: ALV)
  let alv = 0;
  // (an M/B/P's closure over t: CLOSE; and how far into its hold's end, CLOSE.ant)
  let cl = 0, clAnt = 0;
  // (PEEL: a closure letting go)
  let peel = 0;
  // (the rounding of the vowels under t: ROUND.jaw)
  let rdV = 0;
  const seqCh: ChannelPose = {};
  // the lips: each channel the most any shape over t asks of it
  // (as far ahead as any key's rise reaches, RISE_REACH: ANTICIPATE's 0.15 s rise was cut to LIPS.rise's 0.08 by this bound)
  for (let i = firstFrom(tr.lips, t, 2.5); i < tr.lips.length && tr.lips[i].t0 - RISE_REACH < t; i++) {
    const k = tr.lips[i];
    const t1 = holdEnd(k);
    const next = tr.lips[i + 1];
    const wE = k.wE && W_EASE.on;
    const fall0 = wE ? Math.max(W_EASE.fall, k.fall ?? 0) : k.fall ?? (!next || next.t0 - t1 > JAW.pause ? LIPS.settle : LIPS.fall);
    // (SOFT_RAMPS: the lips' shape eases in and out longer; `e0`, on the ramps as before, drives the jaw's clamps and ROUND.jaw,
    // so the jaw plays as it did: on the softer ramps an S's clamp let go late and a rounded vowel's cut reached into the
    // next, and the vowels seen under 0.7 of their jaw went 53 -> 90, tools/toyface/vowelvis.mts)
    const fall = !wE && k.fall === undefined && softKey(k) ? Math.max(fall0, SOFT_RAMPS.fall) : fall0;
    const rise = riseOf(k), rise0 = riseOf0(k);
    if (t <= k.t0 - rise || t >= t1 + fall) continue;
    // (W_EASE: "one"'s w gives way as the jaw opens)
    const wk = wE ? 1 - W_EASE.by * Math.min(1, Math.max(0, (jaw - W_EASE.from) / (W_EASE.to - W_EASE.from))) : 1;
    const e = ss(k.t0 - rise, k.t0, t) * (1 - ss(t1, t1 + fall, t)) * wk;
    const e0 = rise === rise0 && fall === fall0 ? e : ss(k.t0 - rise0, k.t0, t) * (1 - ss(t1, t1 + fall0, t)) * wk;
    if (k.shape === 'FV') fv = Math.max(fv, e);
    if (k.shape === 'CH' && !k.vowel) chE = Math.max(chE, e0);
    if (k.vowel && LOW_TEETH.shapes.has(k.shape)) opV = Math.max(opV, e * Math.min(1, k.w));
    if (PEEL.on && k.close && t > t1 + PEEL.from && t < t1 + PEEL.from + PEEL.dur) peel = Math.max(peel, 1 - ss(t1 + PEEL.from, t1 + PEEL.from + PEEL.dur, t));
    if (k.close && e >= cl) {
      cl = e;
      // (and CLOSE.lagT: the chin comes up over the hold's first `lagT` s after the lips have met)
      clAnt = Math.max(ss(t1 - CLOSE.antT, t1, t), 1 - ss(k.t0, k.t0 + CLOSE.lagT, t));
    }
    // (the teeth come together late and fast, as a closure does: LEAD.close, LIPS.closeRise; not eating the vowel before it)
    if (k.alv) {
      const ta = k.alvAt ?? k.t0 + LEAD.lips - LEAD.close;
      const ra = Math.max(LIPS.minRise, Math.min(LIPS.closeRise, ta - (k.alvFrom ?? -Infinity)));
      alv = Math.max(alv, k.alv * ss(ta - ra, ta, t) * (1 - ss(t1, t1 + fall0, t)));
    }
    const shape = SHAPE_CH[k.shape];
    if (k.vowel && ROUND.shapes.has(k.shape)) rdV = Math.max(rdV, e0 * Math.min(1, (shape.lipPucker ?? 0) + 0.5 * (shape.lipFunnel ?? 0)) * (k.shape === 'R' || k.weak ? ROUND.rJaw : 1));
    // (FV_W: a W sequenced after a bite rises as the bite lets go, past FV_OVER)
    const to = k.seq ? seqCh : ch;
    for (const c in shape) {
      if (c === 'jawOpen') continue;
      const v = (shape[c as Channel] ?? 0) * k.w * e;
      if (v > (to[c as Channel] ?? 0)) to[c as Channel] = v;
    }
    if (k.extra)
      for (const c in k.extra) {
        const v = (k.extra[c as Channel] ?? 0) * e;
        if (v > (to[c as Channel] ?? 0)) to[c as Channel] = v;
      }
  }
  // (F/V: the jaw held nearly shut while the lower lip is under the upper teeth, FV_JAW: rising early into the next vowel
  // it pulled the lip off the teeth, and no bite read, critic r6 at 01 82.13 and 91.55)
  // (only the channel: the jaw returned still says the mouth is speaking, so the acting's press between words stays off)
  if (fv > 0) {
    ch.jawOpen = jaw + (Math.min(jaw, FV_JAW) - jaw) * fv;
    // (the bite wins over its neighbours' lips: the rounding spread from the u of "future" puckered the F, and an open
    // vowel's lower lip pulled off the teeth into a bared grimace on "Fine", critic r11 at 01 91.55 and 82.21; FV_OVER)
    for (const c of FV_OVER.chans) if (ch[c]) ch[c] = ch[c]! * (1 - FV_OVER.by * fv);
    // (the next vowel's stretch only half: it thinned the tucked lip, "fix" at 19 52.98)
    for (const c of FV_OVER.half) if (ch[c]) ch[c] = ch[c]! * (1 - 0.5 * FV_OVER.by * fv);
  }
  for (const c in seqCh) if (seqCh[c as Channel]! > (ch[c as Channel] ?? 0)) ch[c as Channel] = seqCh[c as Channel];
  // (TEETH_SHOW.max: the top lip's raise off the teeth has a ceiling)
  if (TEETH_SHOW.on) for (const c of ['upperLipRaiseL', 'upperLipRaiseR'] as const) if ((ch[c] ?? 0) > TEETH_SHOW.max) ch[c] = TEETH_SHOW.max;
  // (rounded, the jaw opens less: OO and W are a small round opening pushed forward, not a dropped jaw under drawn-in
  // corners, whose lower lip hung in a V; ROUND.jaw)
  // (a rounded VOWEL only: a W's pucker spreading into the open vowel after it took the jaw of "was" and "we're" down by
  // 40%, critic r8's "the jaw barely moves on unstressed syllables", 01 40.47)
  if (rdV > 0) ch.jawOpen = (ch.jawOpen ?? jaw) * (1 - ROUND.jaw * rdV);
  // (ALV: on a t, d, n, s or z the teeth come nearly together and the tongue stays behind them: with the jaw left at its
  // vowel's height, "Ten", "percent's", "not" were open mouths with the tongue's tip raised into the opening, the tongue out,
  // critic r15 at 16 22.62-23.54)
  if (alv > 0) {
    const j = ch.jawOpen ?? jaw;
    ch.jawOpen = j + (Math.min(j, ALV.jaw) - j) * alv;
  }
  // (CH_OPEN: a sh / ch / j keeps the teeth apart; not under a bite, whose lip the jaw would pull off the teeth, FV_JAW)
  if (chE > 0 && CH_OPEN.on) {
    const j = ch.jawOpen ?? jaw;
    if (j < CH_OPEN.jaw) ch.jawOpen = j + (CH_OPEN.jaw - j) * chE * (1 - fv);
  }
  // (the tongue's tip rises only while the jaw is nearly shut: TONGUE_JAW)
  // (on the spoken jaw, TONGUE_JAW.spoken: the alveolar's fast clamp doesn't flick it)
  // (and the more open of now and TONGUE_JAW.lag ago: a closing jaw's tongue rises behind the shut teeth)
  if (ch.tongueUp) {
    const pj = ch.jawOpen ?? jaw;
    const sj = TONGUE_JAW.lag > 0 && !inner ? Math.max(jaw, lipsyncAt(scene, id, t - TONGUE_JAW.lag, true).jaw) : jaw;
    ch.tongueUp = ch.tongueUp * (1 - TONGUE_JAW.by * ss(TONGUE_JAW.from, TONGUE_JAW.to, pj + TONGUE_JAW.spoken * (sj - pj)));
  }
  // (TH's tongue out takes the F's tucked lip away: an F running into a TH ("of them") tucked the lower lip back into the
  // tongue's way, the tongue 1.5 mm through the lip and chin, keeper's teeth-through at 12 13.8; TH_OVER_FV)
  if (ch.tongueOut && ch.lipTuckD) ch.lipTuckD = ch.lipTuckD * Math.max(0, 1 - TH_OVER_FV * ch.tongueOut);
  // (and its tip out between the teeth only while they're nearly together: TONGUE_OUT_JAW; after TH_OVER_FV, which goes by
  // the TH's own key: cut by the jaw first, it let an F's tucked lip back for a frame in "of the", "out of" as the jaw opened)
  if (ch.tongueOut && TONGUE_OUT_JAW.on) ch.tongueOut = ch.tongueOut * (1 - TONGUE_OUT_JAW.by * ss(TONGUE_OUT_JAW.from, TONGUE_OUT_JAW.to, ch.jawOpen ?? jaw));
  // (M/B/P: the jaw up and the lips' parting shapes off while the lips are shut, CLOSE; the jaw returned stays as spoken)
  if (cl > 0) {
    const j = ch.jawOpen ?? jaw;
    // (CLOSE.ant: lowering toward the next vowel at the hold's end)
    const top = CLOSE.jaw + CLOSE.ant * clAnt * Math.max(0, j - CLOSE.jaw);
    ch.jawOpen = j + (Math.min(j, top) - j) * cl;
    for (const c of CLOSE_PARTS) if (ch[c]) ch[c] = ch[c]! * (1 - CLOSE.part * cl);
  }
  // (LOW_TEETH: a wide open vowel's lower lip comes off the lower teeth's tips)
  if (LOW_TEETH.on && opV > 0) {
    const v = LOW_TEETH.k * opV * ss(LOW_TEETH.from, LOW_TEETH.to, ch.jawOpen ?? jaw) * (1 - fv) * (1 - cl);
    for (const c of ['lowerLipDepressL', 'lowerLipDepressR'] as const) if (v > (ch[c] ?? 0)) ch[c] = v;
  }
  // (SPEECH_SIDE: the speaker's habitual side)
  {
    const sd = SPEECH_SIDE.side[id] ?? 0;
    if (sd) {
      for (const n of SPEECH_SIDE.chans) {
        const L = `${n}L` as Channel, Rr = `${n}R` as Channel;
        if (ch[L]) ch[L] = ch[L]! * (1 + SPEECH_SIDE.k * sd);
        if (ch[Rr]) ch[Rr] = ch[Rr]! * (1 - SPEECH_SIDE.k * sd);
      }
      ch.mouthSide = (ch.mouthSide ?? 0) + SPEECH_SIDE.shift * sd * (ch.jawOpen ?? jaw);
    }
  }
  // (the speech shapes' own corner pull, before the attitude's: face.ts TALK_SMILE takes less of the rest on a rounded mouth)
  const pull: [number, number] = [ch.lipCornerPullL ?? 0, ch.lipCornerPullR ?? 0];
  // (CORNERS: the phrase's corner attitude and the stressed words' accents, summed, each channel at least as the shapes ask)
  {
    const add: ChannelPose = {};
    // (CORNER_SIDE: the phrases' keys take the most of each channel, mouthSide the most each way; the accents add on top)
    const top: ChannelPose = {};
    let sP = 0, sN = 0;
    for (let i = firstFrom(tr.corners, t, 15); i < tr.corners.length && tr.corners[i].t0 - tr.corners[i].ease[0] < t; i++) {
      const k = tr.corners[i];
      if (t >= k.t1 + k.ease[1]) continue;
      const e = ss(k.t0 - k.ease[0], k.t0, t) * (1 - ss(k.t1, k.t1 + k.ease[1], t));
      if (CORNER_SIDE.on && !k.acc)
        for (const c in k.ch) {
          const v = (k.ch[c as Channel] ?? 0) * e;
          if (c === 'mouthSide') (sP = Math.max(sP, v)), (sN = Math.min(sN, v));
          else if (v > (top[c as Channel] ?? 0)) top[c as Channel] = v;
        }
      else for (const c in k.ch) add[c as Channel] = (add[c as Channel] ?? 0) + (k.ch[c as Channel] ?? 0) * e;
    }
    if (CORNER_SIDE.on) {
      for (const c in top) add[c as Channel] = (add[c as Channel] ?? 0) + top[c as Channel]!;
      if (sP || sN) add.mouthSide = (add.mouthSide ?? 0) + sP + sN;
    }
    for (const c in add) {
      const v = add[c as Channel]!;
      if (c === 'mouthSide') ch.mouthSide = (ch.mouthSide ?? 0) + v;
      else if (v > (ch[c as Channel] ?? 0)) ch[c as Channel] = v;
    }
  }
  return { ch, jaw, on, pull, peel };
}
