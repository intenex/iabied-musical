import type { SectionCtx } from '../../../song.ts';

/**
 * BRIDGE + QUARTER word times (builder D). Every hit keys to an aligned word, found by the LINE's text and then the
 * WORD's text (letters only, case ignored; the k-th match when a word repeats in the line), never by index or a
 * bare timestamp. FB values are the take's own seconds (public/timing/shut-it-down.json), used only if the aligner
 * loses a word.
 *
 * BRIDGE (on screen 124.67–140.30; the narrator sings, `lead`):
 *   B1 "You don't have to agree on jobs"          You 124.88 · agree 125.54 · jobs 126.12–126.42
 *   B2 "You don't have to agree on robot war"     You 128.88 · agree 129.54 · robot 130.12 · war 130.58–130.95
 *   B3 "You don't have to agree on anything"      You 132.84 · agree 133.50 · anything 134.16–134.72
 *   B4 "But that we'd rather live, that's what we're marching for"
 *        But 135.82 · rather 136.80 · live 137.30 · that's 137.78 · marching 138.76 · for 139.28–139.65
 * QUARTER (on screen 140.30–157.59):
 *   Q1 "If everyone believed a quarter of it"     If 140.42 · everyone 140.62 · believed 141.28 · quarter 142.44 · it 143.18–143.45
 *   Q2 "And knew that everyone else did too"      And 143.86 · knew 144.00 · that 144.28 · everyone 144.84 · else 145.56 · too 146.44–146.81
 *   Q3 "Moms and dads and cops and soldiers"      Moms 148.44 · dads 149.18 · cops 150.38 · soldiers 151.18–151.91
 *   Q4 "Would be marching right beside you"       Would 151.92 · marching 152.38 · right 154.36 · beside 154.90 · you 156.36–157.29
 * The music: the bridge runs on the stomp and the voice; the quarter drops almost to nothing 140.54–148.47 (no kick),
 * the beat returns on "Moms" (148.47), a drum build from 154.4 into chorus 3 (157.59).
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

export const LINES = {
  B1: "You don't have to agree on jobs",
  B2: "You don't have to agree on robot war",
  B3: "You don't have to agree on anything",
  B4: "But that we'd rather live, that's what we're marching for",
  Q1: 'If everyone believed a quarter of it',
  Q2: 'And knew that everyone else did too',
  Q3: 'Moms and dads and cops and soldiers',
  Q4: 'Would be marching right beside you',
};

/** the take's own seconds, used only if the aligner loses a word */
export const FB = {
  bridgeOn: 124.67, quarterOn: 140.3, chorus3On: 157.59,
  you1: 124.88, agree1: 125.54, jobs: 126.12, jobsEnd: 126.42,
  you2: 128.88, agree2: 129.54, robot: 130.12, war: 130.58, warEnd: 130.95,
  you3: 132.84, agree3: 133.5, anything: 134.16, anythingEnd: 134.72,
  but: 135.82, rather: 136.8, live: 137.3, thats: 137.78, marching1: 138.76, for: 139.28, forEnd: 139.65,
  if: 140.42, everyone1: 140.62, believed: 141.28, quarter: 142.44, it: 143.18, itEnd: 143.45,
  and: 143.86, knew: 144.0, that: 144.28, everyone2: 144.84, else: 145.56, too: 146.44, tooEnd: 146.81,
  moms: 148.44, dads: 149.18, cops: 150.38, soldiers: 151.18, soldiersEnd: 151.91,
  would: 151.92, marching2: 152.38, right: 154.36, beside: 154.9, you4: 156.36, youEnd: 157.29,
  beat: 148.47, build: 154.4,
};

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

/** when section `id` takes the screen (video.ts's sectionAt: a pull-in moves it off the downbeat) */
export function onScreen(ctx: SectionCtx, id: string, fb: number) {
  const c = ctx.clock;
  const secs = c.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  if (i < 0) return fb;
  const first = c.linesIn(id)[0];
  const bar = c.T(secs[i].bar);
  return first && first.t0 < bar ? Math.max(first.t0 - 0.12, c.T(secs[i - 1]?.bar ?? 0)) : bar;
}

export type DTimes = typeof FB;

/** every word time this builder keys to, resolved once in setup */
export function dTimes(ctx: SectionCtx): DTimes {
  const b1 = findLine(ctx, 'bridge', LINES.B1);
  const b2 = findLine(ctx, 'bridge', LINES.B2);
  const b3 = findLine(ctx, 'bridge', LINES.B3);
  const b4 = findLine(ctx, 'bridge', LINES.B4);
  const q1 = findLine(ctx, 'quarter', LINES.Q1);
  const q2 = findLine(ctx, 'quarter', LINES.Q2);
  const q3 = findLine(ctx, 'quarter', LINES.Q3);
  const q4 = findLine(ctx, 'quarter', LINES.Q4);
  const F = FB;
  return {
    bridgeOn: onScreen(ctx, 'bridge', F.bridgeOn),
    quarterOn: onScreen(ctx, 'quarter', F.quarterOn),
    chorus3On: onScreen(ctx, 'chorus3', F.chorus3On),
    you1: wordT(b1, 'you', F.you1),
    agree1: wordT(b1, 'agree', F.agree1),
    jobs: wordT(b1, 'jobs', F.jobs),
    jobsEnd: wordEnd(b1, 'jobs', F.jobsEnd),
    you2: wordT(b2, 'you', F.you2),
    agree2: wordT(b2, 'agree', F.agree2),
    robot: wordT(b2, 'robot', F.robot),
    war: wordT(b2, 'war', F.war),
    warEnd: wordEnd(b2, 'war', F.warEnd),
    you3: wordT(b3, 'you', F.you3),
    agree3: wordT(b3, 'agree', F.agree3),
    anything: wordT(b3, 'anything', F.anything),
    anythingEnd: wordEnd(b3, 'anything', F.anythingEnd),
    but: wordT(b4, 'but', F.but),
    rather: wordT(b4, 'rather', F.rather),
    live: wordT(b4, 'live', F.live),
    thats: wordT(b4, "that's", F.thats),
    marching1: wordT(b4, 'marching', F.marching1),
    for: wordT(b4, 'for', F.for),
    forEnd: wordEnd(b4, 'for', F.forEnd),
    if: wordT(q1, 'if', F.if),
    everyone1: wordT(q1, 'everyone', F.everyone1),
    believed: wordT(q1, 'believed', F.believed),
    quarter: wordT(q1, 'quarter', F.quarter),
    it: wordT(q1, 'it', F.it),
    itEnd: wordEnd(q1, 'it', F.itEnd),
    and: wordT(q2, 'and', F.and),
    knew: wordT(q2, 'knew', F.knew),
    that: wordT(q2, 'that', F.that),
    everyone2: wordT(q2, 'everyone', F.everyone2),
    else: wordT(q2, 'else', F.else),
    too: wordT(q2, 'too', F.too),
    tooEnd: wordEnd(q2, 'too', F.tooEnd),
    moms: wordT(q3, 'moms', F.moms),
    dads: wordT(q3, 'dads', F.dads),
    cops: wordT(q3, 'cops', F.cops),
    soldiers: wordT(q3, 'soldiers', F.soldiers),
    soldiersEnd: wordEnd(q3, 'soldiers', F.soldiersEnd),
    would: wordT(q4, 'would', F.would),
    marching2: wordT(q4, 'marching', F.marching2),
    right: wordT(q4, 'right', F.right),
    beside: wordT(q4, 'beside', F.beside),
    you4: wordT(q4, 'you', F.you4),
    youEnd: wordEnd(q4, 'you', F.youEnd),
    // music landmarks (the take's audio, not words): the beat's return and the drum build
    beat: F.beat,
    build: F.build,
  };
}

/**
 * kit/contact.ts allowance for a hand holding a stunt card by its side edge: the fingers lie on the card's face
 * and the thumb round its edge, so their pads may press into the card's bow by a few millimetres; anything else
 * (the palm, a knuckle through the middle) is a hit.
 */
export const HOLD_ALLOW = [{ box: 'card', parts: ['L.index.', 'L.middle.', 'L.ring.', 'L.pinky.', 'L.thumb.', 'R.index.', 'R.middle.', 'R.ring.', 'R.pinky.', 'R.thumb.'], depth: 0.006 }];
