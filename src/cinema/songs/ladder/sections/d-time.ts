import type { SectionCtx } from '../../../song.ts';

/**
 * LOOP + BRIDGE word times (builder D). Every hit keys to an aligned word, found by the LINE's text and then the
 * WORD's text (letters only, case ignored; the k-th match when a word repeats in the line; the loop's two identical
 * "One more rung. One more rung." lines by `nth`), never by index or a bare timestamp. FB values are the take's own
 * seconds (public/timing/ladder-in-the-dark.json), used only if the aligner loses a word.
 *
 * LOOP (on screen ≈124.80–137.22; "Maybe" pulls it in):
 *   L1 "Maybe the next rung's fine and somebody gets rich"
 *        Maybe 124.92 · next 125.28 · rung's 125.50 · fine 125.84 · and 126.16 · somebody 126.42 · gets 127.02 · rich 127.44–127.97
 *   L2 "Then we're right back here, same dark, same pitch"
 *        Then 127.98 · right 128.38 · back 128.60 · here 128.98 · same 129.36 · dark 129.74 · same 130.32 · pitch 130.70–131.10
 *   L3 "One more rung. One more rung." (nth 0)   One 131.11 · more 131.50 · rung 131.89 · One 132.69 · more 133.08 · rung 133.47–134.21
 *   L4 "One more rung. One more rung." (nth 1)   One 134.22 · more 134.61 · rung 135.00 · One 135.78 · more 136.19 · rung 136.58–137.33
 * BRIDGE (on screen ≈137.22–153.18):
 *   B1 "Build one world lab, put every nation on the ladder"
 *        Build 137.34 · one 137.58 · world 137.78 · lab 138.14 · put 138.72 · every 139.00 · nation 139.32 · ladder 140.08–140.45
 *   B2 "Still a ladder. Still the dark. Doesn't matter."
 *        Still 140.46 · ladder 140.86 · Still 141.24 · dark 141.66 · Doesn't 142.04 · matter 142.44–143.02
 *   B3 "It doesn't matter who's in charge"        It 143.10 · matter 143.62 · who's 144.04 · charge 144.36–144.77
 *   B4 "Nobody alive knows how to tame the blast"  Nobody 144.78 · alive 145.20 · knows 145.54 · tame 146.28 · blast 146.68–146.95
 *   B5 "It doesn't matter whose flag is on the rung"  It 146.96 · matter 147.52 · whose 147.90 · flag 148.20 · rung 149.02–149.32
 *   B6 "If anyone gets to the top, everybody's done"  If 149.68 · anyone 149.90 · top 151.00 · everybody's 151.44 · done 152.22–152.52
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

/** the nth line of section `id` whose text matches `text` (punctuation and case ignored) */
export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

export const LINES = {
  L1: "Maybe the next rung's fine and somebody gets rich",
  L2: "Then we're right back here, same dark, same pitch",
  L3: 'One more rung. One more rung.',
  B1: 'Build one world lab, put every nation on the ladder',
  B2: "Still a ladder. Still the dark. Doesn't matter.",
  B3: "It doesn't matter who's in charge",
  B4: 'Nobody alive knows how to tame the blast',
  B5: "It doesn't matter whose flag is on the rung",
  B6: "If anyone gets to the top, everybody's done",
};

/** the take's own seconds, used only if the aligner loses a word */
export const FB = {
  loopOn: 124.8, bridgeOn: 137.22, hook3On: 153.18,
  maybe: 124.92, next: 125.28, rungs: 125.5, fine: 125.84, and1: 126.16, somebody: 126.42, gets: 127.02, rich: 127.44, richEnd: 127.97,
  then: 127.98, right: 128.38, back: 128.6, here: 128.98, same1: 129.36, dark: 129.74, same2: 130.32, pitch: 130.7, pitchEnd: 131.1,
  one: [131.11, 132.69, 134.22, 135.78], more: [131.5, 133.08, 134.61, 136.19], rung: [131.89, 133.47, 135.0, 136.58], rungEnd: 137.33,
  build: 137.34, oneW: 137.58, world: 137.78, lab: 138.14, put: 138.72, every: 139.0, nation: 139.32, ladder1: 140.08, ladder1End: 140.45,
  still1: 140.46, ladder2: 140.86, still2: 141.24, dark2: 141.66, doesnt: 142.04, matter2: 142.44, matter2End: 143.02,
  it3: 143.1, doesnt3: 143.22, matter3: 143.62, whos: 144.04, charge: 144.36, chargeEnd: 144.77,
  nobody: 144.78, alive: 145.2, knows: 145.54, tame: 146.28, blast: 146.68, blastEnd: 146.95,
  it5: 146.96, matter5: 147.52, whose: 147.9, flag: 148.2, rung5: 149.02, rung5End: 149.32,
  if6: 149.68, anyone: 149.9, top: 151.0, everybodys: 151.44, done: 152.22, doneEnd: 152.52,
};

/** when section `id` takes the screen (video.ts's sectionAt: a pull-in or a hold-back moves it off the downbeat) */
export function onScreen(ctx: SectionCtx, id: string, fb: number) {
  const c = ctx.clock;
  const secs = c.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  if (i < 0) return fb;
  const start = c.T(secs[i].bar);
  const first = c.linesIn(id)[0];
  const prev = secs[i - 1];
  if (first && first.t0 < start) return first.t0 - 0.12;
  if (prev && first) {
    const pl = c.linesIn(prev.id);
    const last = pl[pl.length - 1];
    if (last && last.t1 > start) return Math.min(last.t1 + 0.25, first.t0 - 0.12);
  }
  return start;
}

/** every time the loop and the bridge key to, from the aligned words */
export function dTimes(ctx: SectionCtx) {
  const F = FB;
  const l1 = findLine(ctx, 'loop', LINES.L1), l2 = findLine(ctx, 'loop', LINES.L2);
  const l3 = findLine(ctx, 'loop', LINES.L3, 0), l4 = findLine(ctx, 'loop', LINES.L3, 1);
  const b1 = findLine(ctx, 'bridge', LINES.B1), b2 = findLine(ctx, 'bridge', LINES.B2), b3 = findLine(ctx, 'bridge', LINES.B3);
  const b4 = findLine(ctx, 'bridge', LINES.B4), b5 = findLine(ctx, 'bridge', LINES.B5), b6 = findLine(ctx, 'bridge', LINES.B6);
  // the four "One more rung." cycles: line L3 has two, line L4 two
  const cyc = (word: 'One' | 'more' | 'rung', fb: number[]) => [wordT(l3, word, fb[0], 0), wordT(l3, word, fb[1], 1), wordT(l4, word, fb[2], 0), wordT(l4, word, fb[3], 1)];
  return {
    loopOn: onScreen(ctx, 'loop', F.loopOn),
    bridgeOn: onScreen(ctx, 'bridge', F.bridgeOn),
    hook3On: onScreen(ctx, 'hook3', F.hook3On),
    // loop L1
    maybe: wordT(l1, 'Maybe', F.maybe),
    next: wordT(l1, 'next', F.next),
    rungs: wordT(l1, "rung's", F.rungs),
    fine: wordT(l1, 'fine', F.fine),
    and1: wordT(l1, 'and', F.and1),
    somebody: wordT(l1, 'somebody', F.somebody),
    gets: wordT(l1, 'gets', F.gets),
    rich: wordT(l1, 'rich', F.rich),
    richEnd: wordEnd(l1, 'rich', F.richEnd),
    // loop L2
    then: wordT(l2, 'Then', F.then),
    right: wordT(l2, 'right', F.right),
    back: wordT(l2, 'back', F.back),
    here: wordT(l2, 'here', F.here),
    same1: wordT(l2, 'same', F.same1, 0),
    dark: wordT(l2, 'dark', F.dark),
    same2: wordT(l2, 'same', F.same2, 1),
    pitch: wordT(l2, 'pitch', F.pitch),
    pitchEnd: wordEnd(l2, 'pitch', F.pitchEnd),
    // loop L3/L4: the four cycles
    one: cyc('One', F.one),
    more: cyc('more', F.more),
    rung: cyc('rung', F.rung),
    rungEnd: wordEnd(l4, 'rung', F.rungEnd, 1),
    // bridge
    build: wordT(b1, 'Build', F.build),
    oneW: wordT(b1, 'one', F.oneW),
    world: wordT(b1, 'world', F.world),
    lab: wordT(b1, 'lab', F.lab),
    put: wordT(b1, 'put', F.put),
    every: wordT(b1, 'every', F.every),
    nation: wordT(b1, 'nation', F.nation),
    ladder1: wordT(b1, 'ladder', F.ladder1),
    ladder1End: wordEnd(b1, 'ladder', F.ladder1End),
    still1: wordT(b2, 'Still', F.still1, 0),
    ladder2: wordT(b2, 'ladder', F.ladder2),
    still2: wordT(b2, 'Still', F.still2, 1),
    dark2: wordT(b2, 'dark', F.dark2),
    doesnt: wordT(b2, "Doesn't", F.doesnt),
    matter2: wordT(b2, 'matter', F.matter2),
    matter2End: wordEnd(b2, 'matter', F.matter2End),
    it3: wordT(b3, 'It', F.it3),
    doesnt3: wordT(b3, "doesn't", F.doesnt3),
    matter3: wordT(b3, 'matter', F.matter3),
    whos: wordT(b3, "who's", F.whos),
    charge: wordT(b3, 'charge', F.charge),
    chargeEnd: wordEnd(b3, 'charge', F.chargeEnd),
    nobody: wordT(b4, 'Nobody', F.nobody),
    alive: wordT(b4, 'alive', F.alive),
    knows: wordT(b4, 'knows', F.knows),
    tame: wordT(b4, 'tame', F.tame),
    blast: wordT(b4, 'blast', F.blast),
    blastEnd: wordEnd(b4, 'blast', F.blastEnd),
    it5: wordT(b5, 'It', F.it5),
    matter5: wordT(b5, 'matter', F.matter5),
    whose: wordT(b5, 'whose', F.whose),
    flag: wordT(b5, 'flag', F.flag),
    rung5: wordT(b5, 'rung', F.rung5),
    rung5End: wordEnd(b5, 'rung', F.rung5End),
    if6: wordT(b6, 'If', F.if6),
    anyone: wordT(b6, 'anyone', F.anyone),
    top: wordT(b6, 'top', F.top),
    everybodys: wordT(b6, "everybody's", F.everybodys),
    done: wordT(b6, 'done', F.done),
    doneEnd: wordEnd(b6, 'done', F.doneEnd),
  };
}
export type DTimes = ReturnType<typeof dTimes>;
