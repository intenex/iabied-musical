import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for verse 3 and the bridge (builder E). Every hit is keyed to
 * an aligned word, found BY TEXT: the line by its opening words, the word by
 * its letters (lowercase a–z only), never by index. The seconds below are
 * fallbacks only (the aligned take's own values), used if the aligner ever
 * loses a word.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Word {
  text: string;
  t0: number;
  t1: number;
}
export interface Line {
  t0: number;
  t1: number;
  words: Word[];
}

/** the line of section `id` whose text starts with `start` (letters only) */
export function findLine(ctx: SectionCtx, id: string, start: string): Line | undefined {
  const n = norm(start);
  return ctx.clock.linesIn(id).find((l) => norm(l.text).startsWith(n)) as Line | undefined;
}

/** onset of the k-th `word` in the line, or the fallback */
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const n = norm(word);
  return line.words.filter((w) => norm(w.text) === n)[k]?.t0 ?? fb;
}
/** end of the k-th `word` in the line, or the fallback */
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const n = norm(word);
  return line.words.filter((w) => norm(w.text) === n)[k]?.t1 ?? fb;
}

// ---------------------------------------------------------------- verse 3
/** fallbacks: the aligned take's values (public/timing/go-hard.json) */
const FB3 = {
  nobody: 124.04, rob: 125.14, website: 125.5, come: 126.72, from: 127.06, fromEnd: 127.59,
  every: 127.5, practice: 127.78, round: 128.2, rewarded: 128.72, job: 129.54, done: 130.1,
  hit: 130.68, wall: 130.96, back: 131.34, up: 131.58, route: 131.74, around: 131.96, it: 132.28, tryW: 132.38, weird: 132.96, weirdEnd: 133.39,
  billions: 133.66, rounds: 134.2, dont: 134.56, give: 134.76, up2: 135.0, now: 135.28, geared: 135.82, gearedEnd: 136.19,
  train: 136.48, succeed: 137.2, and5: 137.82, training: 138.08, want: 138.8, wantEnd: 138.99,
  the: 139.02, caveman: 139.16, kept: 140.04, chasing: 140.24, ate: 140.66, one: 141.02, quit: 141.28, gone: 141.68, goneEnd: 142.21,
  doesnt: 142.04, meat: 143.1, doesnt2: 143.44, metal: 144.5, metalEnd: 145.03,
  winners: 144.86, guard: 145.22, queen: 145.54, game: 146.28, not: 146.64, player: 146.98, settle: 147.34, settleEnd: 147.64,
};

export interface V3Times {
  /** section start (downbeat) and the moment the bridge takes the screen */
  t0: number;
  end: number;
  /** line onsets (shot cuts key to these, minus CUT_LEAD in v3.ts) */
  L: number[];
  w: typeof FB3;
}

export function v3Times(ctx: SectionCtx): V3Times {
  const c = ctx.clock;
  const sec = c.sec(ctx.id);
  const t0 = c.T(sec.bar);
  const l1 = findLine(ctx, ctx.id, 'Nobody taught');
  const l2 = findLine(ctx, ctx.id, 'Every practice');
  const l3 = findLine(ctx, ctx.id, 'Hit a wall');
  const l4 = findLine(ctx, ctx.id, 'Billions of rounds');
  const l5 = findLine(ctx, ctx.id, 'Train it to succeed');
  const l6 = findLine(ctx, ctx.id, 'The caveman');
  const l7 = findLine(ctx, ctx.id, "Doesn't matter");
  const l8 = findLine(ctx, ctx.id, 'Winners guard');
  const w = {
    nobody: wordT(l1, 'Nobody', FB3.nobody), rob: wordT(l1, 'rob', FB3.rob), website: wordT(l1, 'website', FB3.website), come: wordT(l1, 'come', FB3.come), from: wordT(l1, 'from', FB3.from), fromEnd: wordEnd(l1, 'from', FB3.fromEnd),
    every: wordT(l2, 'Every', FB3.every), practice: wordT(l2, 'practice', FB3.practice), round: wordT(l2, 'round', FB3.round), rewarded: wordT(l2, 'rewarded', FB3.rewarded), job: wordT(l2, 'job', FB3.job), done: wordT(l2, 'done', FB3.done),
    hit: wordT(l3, 'Hit', FB3.hit), wall: wordT(l3, 'wall', FB3.wall), back: wordT(l3, 'Back', FB3.back), up: wordT(l3, 'up', FB3.up), route: wordT(l3, 'Route', FB3.route), around: wordT(l3, 'around', FB3.around), it: wordT(l3, 'it', FB3.it, 0), tryW: wordT(l3, 'Try', FB3.tryW), weird: wordT(l3, 'weird', FB3.weird), weirdEnd: wordEnd(l3, 'weird', FB3.weirdEnd),
    billions: wordT(l4, 'Billions', FB3.billions), rounds: wordT(l4, 'rounds', FB3.rounds), dont: wordT(l4, "don't", FB3.dont), give: wordT(l4, 'give', FB3.give), up2: wordT(l4, 'up', FB3.up2), now: wordT(l4, 'now', FB3.now), geared: wordT(l4, 'geared', FB3.geared), gearedEnd: wordEnd(l4, 'geared', FB3.gearedEnd),
    train: wordT(l5, 'Train', FB3.train), succeed: wordT(l5, 'succeed', FB3.succeed), and5: wordT(l5, 'and', FB3.and5), training: wordT(l5, 'training', FB3.training), want: wordT(l5, 'want', FB3.want), wantEnd: wordEnd(l5, 'want', FB3.wantEnd),
    the: wordT(l6, 'The', FB3.the), caveman: wordT(l6, 'caveman', FB3.caveman), kept: wordT(l6, 'kept', FB3.kept), chasing: wordT(l6, 'chasing', FB3.chasing), ate: wordT(l6, 'ate', FB3.ate), one: wordT(l6, 'one', FB3.one), quit: wordT(l6, 'quit', FB3.quit), gone: wordT(l6, 'Gone', FB3.gone), goneEnd: wordEnd(l6, 'Gone', FB3.goneEnd),
    doesnt: wordT(l7, "Doesn't", FB3.doesnt), meat: wordT(l7, 'meat', FB3.meat), doesnt2: wordT(l7, "doesn't", FB3.doesnt2, 1), metal: wordT(l7, 'metal', FB3.metal), metalEnd: wordEnd(l7, 'metal', FB3.metalEnd),
    winners: wordT(l8, 'Winners', FB3.winners), guard: wordT(l8, 'guard', FB3.guard), queen: wordT(l8, 'queen', FB3.queen), game: wordT(l8, 'game', FB3.game), not: wordT(l8, 'not', FB3.not), player: wordT(l8, 'player', FB3.player), settle: wordT(l8, 'Settle', FB3.settle), settleEnd: wordEnd(l8, 'Settle', FB3.settleEnd),
  };
  const L = [w.nobody, w.every, w.hit, w.billions, w.train, w.the, w.doesnt, w.winners];
  // the bridge's first word takes the screen (video.ts sectionAt: 0.12 s lead)
  const bl = c.linesIn('bridge')[0];
  const end = bl ? bl.t0 - 0.12 : c.T(sec.bar + sec.bars);
  return { t0, end, L, w };
}

// ---------------------------------------------------------------- bridge
const FBB = {
  chess: 147.7, computer: 147.9, world: 148.42, champion: 148.76, kid: 149.48, good: 150.22, goodEnd: 150.37,
  three: 150.36, different: 150.58, minds: 150.92, same: 151.28, move: 151.6, guard: 151.98, queen: 152.3, should: 152.88, shouldEnd: 153.18,
  win: 153.42, market: 153.76, cure: 154.16, cancer: 154.46, ace: 154.9, test: 155.18, all: 155.62, game: 155.92, gameEnd: 156.22,
  grab: 156.26, scarce: 156.62, round: 157.0, guard2: 157.32, slip: 157.5, gap: 158.04, same2: 158.58, same2End: 158.88,
  and: 159.16, companies: 159.44, they: 160.38, want: 160.54, going: 160.88, hard: 161.3, too: 161.6, tooEnd: 161.96,
  agents: 162.22, never: 162.7, quit: 163.02, thats: 163.2, selling: 163.9, you: 164.32, youEnd: 164.52,
};

export interface BridgeTimes {
  t0: number;
  end: number;
  L: number[];
  w: typeof FBB;
}

export function bridgeTimes(ctx: SectionCtx): BridgeTimes {
  const c = ctx.clock;
  const sec = c.sec(ctx.id);
  const b1 = findLine(ctx, ctx.id, 'Chess computer');
  const b2 = findLine(ctx, ctx.id, 'Three different');
  const b3 = findLine(ctx, ctx.id, 'Win a market');
  const b4 = findLine(ctx, ctx.id, "Grab what's");
  const b5 = findLine(ctx, ctx.id, 'And the companies');
  const b6 = findLine(ctx, ctx.id, 'Agents that');
  const w = {
    chess: wordT(b1, 'Chess', FBB.chess), computer: wordT(b1, 'computer', FBB.computer), world: wordT(b1, 'world', FBB.world), champion: wordT(b1, 'champion', FBB.champion), kid: wordT(b1, 'kid', FBB.kid), good: wordT(b1, 'good', FBB.good), goodEnd: wordEnd(b1, 'good', FBB.goodEnd),
    three: wordT(b2, 'Three', FBB.three), different: wordT(b2, 'different', FBB.different), minds: wordT(b2, 'minds', FBB.minds), same: wordT(b2, 'same', FBB.same), move: wordT(b2, 'move', FBB.move), guard: wordT(b2, 'guard', FBB.guard), queen: wordT(b2, 'queen', FBB.queen), should: wordT(b2, 'should', FBB.should), shouldEnd: wordEnd(b2, 'should', FBB.shouldEnd),
    win: wordT(b3, 'Win', FBB.win), market: wordT(b3, 'market', FBB.market), cure: wordT(b3, 'cure', FBB.cure), cancer: wordT(b3, 'cancer', FBB.cancer), ace: wordT(b3, 'ace', FBB.ace), test: wordT(b3, 'test', FBB.test), all: wordT(b3, 'all', FBB.all), game: wordT(b3, 'game', FBB.game), gameEnd: wordEnd(b3, 'game', FBB.gameEnd),
    grab: wordT(b4, 'Grab', FBB.grab), scarce: wordT(b4, 'scarce', FBB.scarce), round: wordT(b4, 'round', FBB.round), guard2: wordT(b4, 'guard', FBB.guard2), slip: wordT(b4, 'slip', FBB.slip), gap: wordT(b4, 'gap', FBB.gap), same2: wordT(b4, 'same', FBB.same2), same2End: wordEnd(b4, 'same', FBB.same2End),
    and: wordT(b5, 'And', FBB.and), companies: wordT(b5, 'companies', FBB.companies), they: wordT(b5, 'They', FBB.they), want: wordT(b5, 'want', FBB.want), going: wordT(b5, 'going', FBB.going), hard: wordT(b5, 'hard', FBB.hard), too: wordT(b5, 'too', FBB.too), tooEnd: wordEnd(b5, 'too', FBB.tooEnd),
    agents: wordT(b6, 'Agents', FBB.agents), never: wordT(b6, 'never', FBB.never), quit: wordT(b6, 'quit', FBB.quit), thats: wordT(b6, "That's", FBB.thats), selling: wordT(b6, 'selling', FBB.selling), you: wordT(b6, 'you', FBB.you), youEnd: wordEnd(b6, 'you', FBB.youEnd),
  };
  const L = [w.chess, w.three, w.win, w.grab, w.and, w.agents];
  // v3's last line holds the screen until just before the bridge's first word
  const t0 = b1 ? b1.t0 - 0.12 : c.T(sec.bar);
  // ch3's first word pulls the next section in 0.12 s early
  const nl = c.linesIn('ch3')[0];
  const end = nl ? Math.min(c.T(sec.bar + sec.bars), nl.t0 - 0.12) : c.T(sec.bar + sec.bars);
  return { t0, end, L, w };
}
