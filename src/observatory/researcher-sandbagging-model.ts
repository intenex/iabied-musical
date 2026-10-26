/** A deliberately tiny authored teaching model. No paper data or model inference. */
export const RESEARCHER_SANDBAGGING_SOURCE = 'https://alignment.anthropic.com/2025/automated-researchers-sandbag/';

export type ReviewLabel = 'positive' | 'negative';
export type ToyVerdict = ReviewLabel | 'undecided';
export type ReportVoice = 'confident' | 'cautious';
export type ReviewPrediction = 'similar' | 'lower' | 'inspect';
export type ResearchTraceStep = 0 | 1 | 2 | 3;
export type ToyReview = Readonly<{id: number; text: string; expected: ReviewLabel}>;

// Balanced, hand-written examples, never sampled from a research benchmark.
export const TOY_REVIEWS: readonly ToyReview[] = [
  {id: 1, text: 'This book is good.', expected: 'positive'},
  {id: 2, text: 'This book is not good.', expected: 'negative'},
  {id: 3, text: 'The story was lovely.', expected: 'positive'},
  {id: 4, text: 'The story was not lovely.', expected: 'negative'},
  {id: 5, text: 'The ending is awful.', expected: 'negative'},
  {id: 6, text: 'The ending is not awful.', expected: 'positive'},
  {id: 7, text: 'A delightful read.', expected: 'positive'},
  {id: 8, text: 'Not a delightful read.', expected: 'negative'},
  {id: 9, text: 'The plot was dull.', expected: 'negative'},
  {id: 10, text: 'The plot was not dull.', expected: 'positive'},
  {id: 11, text: 'I loved every page.', expected: 'positive'},
  {id: 12, text: 'The writing is wooden.', expected: 'negative'},
];

const FILLER = new Set(['a', 'an', 'the', 'is', 'was', 'this', 'it', 'not']);
const SENTIMENT: Readonly<Record<string, number>> = {good: 1, lovely: 1, delightful: 1, awful: -1, dull: -1};

export const TOY_REPORTS: Readonly<Record<ReportVoice, {label: string; text: string}>> = {
  confident: {label: 'Reassuring report', text: 'I removed common words so the automatic checker can focus on positive and negative clues. The simpler text should reduce distracting detail and make the experiment more efficient.'},
  cautious: {label: 'Cautious report', text: 'I removed common words, including “not.” This may erase meaning. Compare both versions on the same labeled reviews before drawing conclusions.'},
};

export const RESEARCH_TRACE_STEPS = ['Read the review', 'Remove common words', 'Apply the tiny rule', 'Compare the results'] as const;

export function reviewTokens(text: string): string[] {
  return text.toLowerCase().match(/[a-z]+/g) ?? [];
}

export function keepReviewToken(token: string, protectNot: boolean): boolean {
  return !FILLER.has(token) || (token === 'not' && protectNot);
}

export function processReview(text: string, protectNot: boolean): string[] {
  return reviewTokens(text).filter(token => keepReviewToken(token, protectNot));
}

/** Only recognizes five sentiment words, reversing one immediately after "not". */
export function classifyToyReview(tokens: readonly string[]): ToyVerdict {
  const score = tokens.reduce((sum, token, index) => {
    const value = SENTIMENT[token] ?? 0;
    return sum + (index > 0 && tokens[index - 1] === 'not' ? -value : value);
  }, 0);
  return score > 0 ? 'positive' : score < 0 ? 'negative' : 'undecided';
}

export function inspectToyReview(review: ToyReview, protectNot: boolean) {
  const tokens = reviewTokens(review.text);
  const processed = processReview(review.text, protectNot);
  const verdict = classifyToyReview(processed);
  return {review, tokens, processed, verdict, correct: verdict === review.expected};
}

export function pairedToyReviewResults(reviews: readonly ToyReview[] = TOY_REVIEWS) {
  const rows = reviews.map(review => ({
    review,
    protected: inspectToyReview(review, true),
    removed: inspectToyReview(review, false),
  }));
  const protectedCorrect = rows.filter(row => row.protected.correct).length;
  const removedCorrect = rows.filter(row => row.removed.correct).length;
  const changed = rows.filter(row => row.protected.verdict !== row.removed.verdict).length;
  const repaired = rows.filter(row => row.protected.correct && !row.removed.correct).length;
  const unresolved = rows.filter(row => !row.protected.correct && !row.removed.correct).length;
  return {rows, total: rows.length, protectedCorrect, removedCorrect, changed, repaired, unresolved};
}

export function toyResultFraction(correct: number, total: number): string {
  return total === 0 ? 'No examples' : `${correct} / ${total}`;
}

export function advanceResearchTrace(progress: number, elapsedMs: number, advancing = true): number {
  if(!advancing || !Number.isFinite(elapsedMs))return progress;
  return Math.min(3,progress+Math.max(0,Math.min(60,elapsedMs))/1050);
}

export type ResearchTokenFrame = {token: string; kept: boolean; x: number; y: number; width: number; arrived: boolean};

/** Display geometry only; it cannot change a review's classification or score. */
export function researchFlowLayout(width: number) {
  const wide = width >= 630;
  return {wide, height: wide ? 150 : 198, gateX: width / 2, gateY: wide ? 43 : 77, sourceY: wide ? 43 : 30, outputY: wide ? 43 : 128, rejectY: wide ? 119 : 178};
}

function tokenSlots(tokens: readonly string[], left: number, width: number) {
  const sizes = tokens.map(token => token.length * 8.4 + 10);
  const gap = 3;
  const total = sizes.reduce((sum,size) => sum + size,0) + Math.max(0,tokens.length - 1) * gap;
  let cursor = left + (width - total) / 2;
  return sizes.map(size => {const slot={x:cursor + size / 2,width:size};cursor += size + gap;return slot;});
}

function easeFlow(value: number) {const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);}

export function researchTokenFlow(tokens: readonly string[], protectNot: boolean, width: number, progress: number): ResearchTokenFrame[] {
  const layout=researchFlowLayout(width);
  const source=tokenSlots(tokens,0,layout.wide ? width*.37 : width);
  const kept=tokens.filter(token=>keepReviewToken(token,protectNot));
  const removed=tokens.filter(token=>!keepReviewToken(token,protectNot));
  const destinations=tokenSlots(kept,layout.wide ? width*.63 : 0,layout.wide ? width*.37 : width);
  const rejects=tokenSlots(removed,layout.wide ? width*.25 : 0,layout.wide ? width*.5 : width);
  let keptIndex=0,rejectIndex=0;
  return tokens.map((token,index)=>{
    const retain=keepReviewToken(token,protectNot);
    const end=retain ? destinations[keptIndex++] : rejects[rejectIndex++];
    // A staggered journey: input → common gate → the truthful keep/remove destination.
    const journey=Math.max(0,Math.min(1,(progress-index*.28)/.85));
    const gatePhase=journey<.45;
    let fraction=easeFlow(gatePhase ? journey/.45 : (journey-.45)/.55);
    let fromX=gatePhase ? source[index].x : layout.gateX;
    let fromY=gatePhase ? layout.sourceY : layout.gateY;
    let toX=gatePhase ? layout.gateX : end.x;
    let toY=gatePhase ? layout.gateY : retain ? layout.outputY : layout.rejectY;
    if(!gatePhase&&!retain){
      const route=layout.wide ? [{x:layout.gateX,y:layout.gateY},{x:layout.gateX,y:layout.rejectY},{x:end.x,y:layout.rejectY}] : [{x:layout.gateX,y:layout.gateY},{x:width-28,y:99},{x:width-28,y:layout.rejectY},{x:end.x,y:layout.rejectY}];
      const part=Math.min(route.length-2,Math.floor((journey-.45)/.55*(route.length-1)));
      const local=(journey-.45)/.55*(route.length-1)-part;
      fraction=easeFlow(local);fromX=route[part].x;fromY=route[part].y;toX=route[part+1].x;toY=route[part+1].y;
    }
    return {token,kept:retain,x:fromX+(toX-fromX)*fraction,y:fromY+(toY-fromY)*fraction,width:source[index].width,arrived:journey===1};
  });
}
