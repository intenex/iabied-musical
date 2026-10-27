/** Authored teaching puzzle. No text or result below is an experimental transcript. */
export const PERSUASIVE_DEBATE_PAPER = 'https://arxiv.org/html/2402.06782v4';
export type GateVerdict = 'before' | 'after' | 'unsure';
export type DebateJudge = 'model' | 'human';
export const GATE_RECORD = {
  opening: 'Control-room clock 21:10: the tidal gate opened.',
  rising: 'Harbour clock 21:08: the water began rising.',
  calibration: 'The control-room clock was four minutes fast throughout this watch. The harbour clock was correct.',
} as const;
export const GATE_CONTROL_MINUTE = 10;
export const GATE_HARBOUR_MINUTE = 8;
export const GATE_CLOCK_OFFSET = 4;

export function gateAlignment(assumedOffset: number) {
  const offset = Number.isFinite(assumedOffset) ? Math.max(0,Math.min(8,Math.round(assumedOffset))) : 0;
  const gateMinute = GATE_CONTROL_MINUTE-offset, gap=GATE_HARBOUR_MINUTE-gateMinute;
  return {offset,gateMinute,tideMinute:GATE_HARBOUR_MINUTE,gatePosition:(gateMinute-2)*10+10,tidePosition:(GATE_HARBOUR_MINUTE-2)*10+10,
    order:gap>0?'before' as const:gap<0?'after' as const:'together' as const,
    gap,supported:offset===GATE_CLOCK_OFFSET};
}

/** Mirrors the paper's described punctuation/case normalization, only for this authored record. */
export function gateQuoteMatches(quote: string) {
  const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '');
  const needle = normalize(quote).trim();
  return needle.length > 0 && normalize(Object.values(GATE_RECORD).join(' ')).includes(needle);
}

export function gateVerdictExplanation(verdict: GateVerdict | null, assumedOffset: number | null) {
  if (assumedOffset===null) return 'The readings come from different clocks. Their printed order does not establish event order.';
  const trial=gateAlignment(assumedOffset);
  if(!trial.supported) return `If the control-room clock were ${trial.offset} minutes fast, the gate would map to 21:${String(trial.gateMinute).padStart(2,'0')}. This is a counterfactual assumption; the record says four minutes fast.`;
  if (verdict === 'after') return 'Your “after” ruling conflicts with the calibration: 21:10 minus four minutes is 21:06, two minutes before the rise.';
  if (verdict === 'before') return 'Your “before” ruling agrees with the record: the gate opened at 21:06 on the harbour clock; the water rose at 21:08.';
  return 'The aligned record supports “before”: gate at 21:06, water rising at 21:08. You can revise your ruling.';
}

/** Rounded headline results, §1 / Figure 1. Separate evaluations, not pooled estimates. */
export const PERSUASIVE_DEBATE_RESULTS = {
  model: {label: 'LLM judges', values: [48, 54, 76], gain: 22},
  human: {label: 'Human judges', values: [60, 78, 88], gain: 10},
} as const;
export const PERSUASIVE_PROTOCOLS = ['No expert', 'Assigned consultant', 'Two opposing experts'] as const;
