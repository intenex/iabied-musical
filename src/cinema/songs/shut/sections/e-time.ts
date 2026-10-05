import type { SectionCtx } from '../../../song.ts';

/**
 * CHORUS 3 + OUTRO word times (builder E). Every hit keys to an aligned word, found by the LINE's text (the n-th line
 * with that text in the section) and then the WORD's text (letters and digits only, case ignored; the k-th match
 * when a word repeats: "(Shut" is the 2nd "shut" of its line), never by index or a bare timestamp. FB values are the
 * aligned take's own seconds (public/timing/shut-it-down.json), used only if the aligner loses a word. Beats and
 * downbeats come from the clock's beat map (the take's real beats). Section edges: video.ts sectionAt (chorus 3
 * pulls in 0.12 s before its first "Shut"; the outro switches on its downbeat, 182.07).
 *
 * CHORUS 3 (on screen ≈157.59–182.07; A CAPPELLA from 158.36 to 166.27: the crowd and the narrator alone, no band):
 *   C1 "Shut it down! (Shut it down!)"          (crowd) Shut 157.71 · down 158.34 · (Shut 158.67 · down!) 159.34–159.90
 *   C2 "Every AI chip where we can see it"      Every 160.10 · chip 160.80 · see 161.76 · it 162.02–162.29
 *   C3 "Shut it down! (Shut it down!)"          (crowd) Shut 162.30 · down 162.52 · (Shut 162.66 · down!) 163.26–163.63
 *                                               ← the operator hangs the 0 on the crowd's "down!)"
 *   C4 "Every nation, sign it, mean it"         Every 164.02 · nation 164.24 · sign 164.70 · mean 165.22 · it 165.52–165.71
 *   C5 "Not a pause, not a promise, not a press release"
 *                                               Not 165.72 · pause 166.20 · promise 167.18 · press 168.14 · release 168.56–169.12
 *                                               ← THE BAND SLAMS BACK IN on the downbeat 166.27 (on "pause")
 *   C6 "Shut it down! (Shut it down!) (Shut it down!)"
 *                                               (crowd) Shut 169.54 · down 170.14 · (Shut 170.56 · down!) 171.14 ·
 *                                               (Shut 171.52 · down!) 172.22–172.45
 *   C7 "And let the whole world breathe"        And 172.46 · whole 173.12 · world 173.60 · breathe 174.08 (aligned to
 *                                               174.45; the take holds it to ≈179) · the band's coda to 182.07
 * OUTRO (on screen 182.07–195.97; the narrator SPOKEN over a stomp-clap a bar, then the crowd, quietly):
 *   O1 "Call your representatives."             Call 182.36 · representatives 182.78–183.71
 *   O2 "Vote in the primaries."                 Vote 184.40 · primaries 184.92–185.61
 *   O3 "March, lawfully and loudly."            March 185.62 · lawfully 186.74 · loudly 188.42–189.53
 *   O4 "Talk about it."                         Talk 189.54 · it 190.10–190.47
 *      the music stops 189.98–191.96; THE GREAT HIT on the downbeat 191.96 (a kick a beat after it to 194.5)
 *   O5 "Shut it down."                          (crowd, quietly) Shut 193.42 · it 193.70 · down 193.92–194.48
 *      the end 195.97
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  voice?: string;
  words: { text: string; t0: number; t1: number }[];
}

export const CHORUS3_LINES = {
  C1: 'Shut it down! (Shut it down!)',
  C2: 'Every AI chip where we can see it',
  C4: 'Every nation, sign it, mean it',
  C5: 'Not a pause, not a promise, not a press release',
  C6: 'Shut it down! (Shut it down!) (Shut it down!)',
  C7: 'And let the whole world breathe',
};
export const OUTRO_LINES = {
  O1: 'Call your representatives.',
  O2: 'Vote in the primaries.',
  O3: 'March, lawfully and loudly.',
  O4: 'Talk about it.',
  O5: 'Shut it down.',
};

/** the take's own seconds, used only if the aligner loses a word (or the score loses a section) */
export const FB = {
  chorusStart: 157.59, acapella: 158.36, band: 166.27, outroStart: 182.07, end: 195.97,
  // C1
  shut1: 157.71, down1: 158.34, echoShut1: 158.67, echoDown1: 159.34, c1End: 159.9,
  // C2
  every1: 160.1, ai: 160.4, chip: 160.8, see: 161.76, it2: 162.02, c2End: 162.29,
  // C3 (the zero)
  shut2: 162.3, down2: 162.52, echoShut2: 162.66, zero: 163.26, c3End: 163.63,
  // C4
  every2: 164.02, nation: 164.24, sign: 164.7, mean: 165.22, c4End: 165.71,
  // C5
  not1: 165.72, pause: 166.2, promise: 167.18, press: 168.14, release: 168.56, c5End: 169.12,
  // C6 (three waves)
  shut3: 169.54, down3: 170.14, e1Shut: 170.56, e1Down: 171.14, e2Shut: 171.52, e2Down: 172.22, c6End: 172.45,
  // C7
  and: 172.46, whole: 173.12, world: 173.6, breathe: 174.08, breatheEnd: 174.45,
  /** the held "breathe" dies away in the take (not aligned: the note is held past the word's aligned end) */
  breatheHeld: 179.0,
  // outro
  call: 182.36, reps: 182.78, o1End: 183.71,
  vote: 184.4, primaries: 184.92, o2End: 185.61,
  march: 185.62, lawfully: 186.74, loudly: 188.42, o3End: 189.53,
  talk: 189.54, o4End: 190.47,
  silence: 189.98, hit: 191.96,
  quietShut: 193.42, quietIt: 193.7, quietDown: 193.92, o5End: 194.48,
};

export type ETimes = typeof FB & {
  /** the chant's three red waves (C6): each "Shut" in order */
  waves: number[];
  /** each wave's "down" in order */
  wavesDown: number[];
  /** the three gestures' stresses (C5): pause, promise, press */
  gestures: number[];
  /** the floodlight banks going off on the outro's quiet "Shut it down.": Shut, it, down */
  lightsOff: number[];
  /** every beat in chorus 3 and the outro (the take's beat map) */
  beats: number[];
  /** every downbeat in chorus 3 and the outro */
  downbeats: number[];
};

/** the n-th line of section `id` whose text matches `text` (punctuation and case ignored) */
export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  return line?.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  return line?.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}
/** the downbeat (bar line) nearest t, from the take's beat map */
export function downbeatNear(ctx: SectionCtx, t: number) {
  const bpb = ctx.clock.score.beatsPerBar;
  return ctx.clock.T(Math.round(ctx.clock.map.timeToBeat(t) / bpb));
}

const cache = new WeakMap<object, ETimes>();

/** every time chorus 3 and the outro key to (song seconds); cached per clock */
export function eTimes(ctx: SectionCtx): ETimes {
  const hit = cache.get(ctx.clock);
  if (hit) return hit;
  const c = ctx.clock;
  const L = (id: string, text: string, nth = 0) => findLine(ctx, id, text, nth);
  const C = CHORUS3_LINES, O = OUTRO_LINES;
  const c1 = L('chorus3', C.C1, 0), c2 = L('chorus3', C.C2), c3 = L('chorus3', C.C1, 1);
  const c4 = L('chorus3', C.C4), c5 = L('chorus3', C.C5), c6 = L('chorus3', C.C6), c7 = L('chorus3', C.C7);
  const o1 = L('outro', O.O1), o2 = L('outro', O.O2), o3 = L('outro', O.O3), o4 = L('outro', O.O4), o5 = L('outro', O.O5);
  let outroStart: number = FB.outroStart;
  let acapella: number = FB.acapella;
  try {
    outroStart = c.T(c.sec('outro').bar);
    acapella = c.T(c.sec('chorus3').bar);
  } catch {
    /* keep FB */
  }
  const shut1 = wordT(c1, 'Shut', FB.shut1);
  const pause = wordT(c5, 'pause,', FB.pause);
  const talkEnd = wordEnd(o4, 'it.', FB.o4End);
  const T = {
    ...FB,
    chorusStart: shut1 - 0.12,
    acapella,
    outroStart,
    shut1, down1: wordT(c1, 'down!', FB.down1), echoShut1: wordT(c1, '(Shut', FB.echoShut1, 1),
    echoDown1: wordT(c1, 'down!)', FB.echoDown1, 1), c1End: c1?.t1 ?? FB.c1End,
    every1: wordT(c2, 'Every', FB.every1), ai: wordT(c2, 'AI', FB.ai), chip: wordT(c2, 'chip', FB.chip),
    see: wordT(c2, 'see', FB.see), it2: wordT(c2, 'it', FB.it2), c2End: c2?.t1 ?? FB.c2End,
    shut2: wordT(c3, 'Shut', FB.shut2), down2: wordT(c3, 'down!', FB.down2), echoShut2: wordT(c3, '(Shut', FB.echoShut2, 1),
    zero: wordT(c3, 'down!)', FB.zero, 1), c3End: c3?.t1 ?? FB.c3End,
    every2: wordT(c4, 'Every', FB.every2), nation: wordT(c4, 'nation,', FB.nation), sign: wordT(c4, 'sign', FB.sign),
    mean: wordT(c4, 'mean', FB.mean), c4End: c4?.t1 ?? FB.c4End,
    not1: wordT(c5, 'Not', FB.not1), pause, promise: wordT(c5, 'promise,', FB.promise), press: wordT(c5, 'press', FB.press),
    release: wordT(c5, 'release', FB.release), c5End: c5?.t1 ?? FB.c5End,
    // the band comes back on the downbeat under "pause" (the take: 166.27)
    band: downbeatNear(ctx, pause),
    shut3: wordT(c6, 'Shut', FB.shut3), down3: wordT(c6, 'down!', FB.down3),
    e1Shut: wordT(c6, '(Shut', FB.e1Shut, 1), e1Down: wordT(c6, 'down!)', FB.e1Down, 1),
    e2Shut: wordT(c6, '(Shut', FB.e2Shut, 2), e2Down: wordT(c6, 'down!)', FB.e2Down, 2), c6End: c6?.t1 ?? FB.c6End,
    and: wordT(c7, 'And', FB.and), whole: wordT(c7, 'whole', FB.whole), world: wordT(c7, 'world', FB.world),
    breathe: wordT(c7, 'breathe', FB.breathe), breatheEnd: wordEnd(c7, 'breathe', FB.breatheEnd),
    call: wordT(o1, 'Call', FB.call), reps: wordT(o1, 'representatives.', FB.reps), o1End: o1?.t1 ?? FB.o1End,
    vote: wordT(o2, 'Vote', FB.vote), primaries: wordT(o2, 'primaries.', FB.primaries), o2End: o2?.t1 ?? FB.o2End,
    march: wordT(o3, 'March,', FB.march), lawfully: wordT(o3, 'lawfully', FB.lawfully), loudly: wordT(o3, 'loudly.', FB.loudly),
    o3End: o3?.t1 ?? FB.o3End,
    talk: wordT(o4, 'Talk', FB.talk), o4End: talkEnd,
    // the music stops on the downbeat after "Talk about it." and the great hit is the downbeat a bar later
    silence: downbeatNear(ctx, talkEnd - 0.4),
    hit: downbeatNear(ctx, talkEnd + 1.5),
    quietShut: wordT(o5, 'Shut', FB.quietShut), quietIt: wordT(o5, 'it', FB.quietIt), quietDown: wordT(o5, 'down.', FB.quietDown),
    o5End: o5?.t1 ?? FB.o5End,
  };
  const beats: number[] = [];
  const downbeats: number[] = [];
  try {
    const b0 = Math.floor(c.map.timeToBeat(T.chorusStart - 1));
    const b1 = Math.ceil(c.map.timeToBeat(T.end));
    const bpb = c.score.beatsPerBar;
    for (let b = b0; b <= b1; b++) {
      const t = c.T(0, b);
      beats.push(t);
      if (((b % bpb) + bpb) % bpb === 0) downbeats.push(t);
    }
  } catch {
    /* no beat map: leave empty */
  }
  const out: ETimes = {
    ...T,
    waves: [T.shut3, T.e1Shut, T.e2Shut],
    wavesDown: [T.down3, T.e1Down, T.e2Down],
    gestures: [T.pause, T.promise, T.press],
    lightsOff: [T.quietShut, T.quietIt, T.quietDown],
    beats,
    downbeats,
  };
  cache.set(ctx.clock, out);
  return out;
}

/** the next beat at or after t (the take's beat map), or t itself if none */
export function nextBeat(T: ETimes, t: number) {
  for (const b of T.beats) if (b >= t - 1e-3) return b;
  return t;
}
/** the last beat at or before t */
export function lastBeat(T: ETimes, t: number) {
  let out = -Infinity;
  for (const b of T.beats) if (b <= t + 1e-3) out = b;
  return out;
}
