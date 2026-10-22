export type HomeShape = 'star' | 'circle';
export type HomeRule = 'shape' | 'color' | 'position';
export type HomeExample = '00' | '10' | '01' | '11';

export const HOME_RULES: { id: HomeRule; letter: string; label: string; short: string; color: string }[] = [
  { id: 'shape', letter: 'A', label: 'Pick the star', short: 'Star', color: '#65e5e0' },
  { id: 'color', letter: 'B', label: 'Pick the gold object', short: 'Gold', color: '#f5c67b' },
  { id: 'position', letter: 'C', label: 'Pick the left object', short: 'Left', color: '#9c8dff' },
];

export const HOME_EXAMPLES: Record<HomeExample, { label: string; short: string; places: boolean; colors: boolean }> = {
  '00': { label: 'Original', short: 'Original', places: false, colors: false },
  '10': { label: 'Places swapped', short: 'Places test', places: true, colors: false },
  '01': { label: 'Colors swapped', short: 'Colors test', places: false, colors: true },
  '11': { label: 'Both swapped', short: 'Both test', places: true, colors: true },
};

/** Deliberately simple, inspectable rules. These programs are not trained models. */
export function homeRuleChoice(rule: HomeRule, places: boolean, colors: boolean): HomeShape {
  if (rule === 'shape') return 'star';
  if (rule === 'color') return colors ? 'circle' : 'star';
  return places ? 'circle' : 'star';
}

export type HomeRuleEvidence = {
  rule: HomeRule;
  contradiction: { example: HomeExample; expected: HomeShape; observed: HomeShape } | null;
};

/** Test each candidate independently; do not assume each rule must be used once. */
export function homeRuleEvidence(program: HomeRule, examples: readonly HomeExample[]): HomeRuleEvidence[] {
  return HOME_RULES.map(candidate => {
    for (const key of examples) {
      const example = HOME_EXAMPLES[key];
      const expected = homeRuleChoice(candidate.id, example.places, example.colors);
      const observed = homeRuleChoice(program, example.places, example.colors);
      if (expected !== observed) return { rule: candidate.id, contradiction: { example: key, expected, observed } };
    }
    return { rule: candidate.id, contradiction: null };
  });
}

export function homeEvidenceSummary(examples: readonly HomeExample[]): { identified: number; next: 'places' | 'colors' | null } {
  const possibilities = HOME_RULES.map(program => homeRuleEvidence(program.id, examples).filter(item => !item.contradiction).map(item => item.rule));
  const identified = possibilities.filter(options => options.length === 1).length;
  if (identified === HOME_RULES.length) return { identified, next: null };
  // Find a physical change whose resulting example separates an unresolved pair.
  const separates = (key: HomeExample) => possibilities.some(options => new Set(options.map(rule => {
    const example = HOME_EXAMPLES[key];
    return homeRuleChoice(rule, example.places, example.colors);
  })).size > 1);
  return { identified, next: separates('10') ? 'places' : 'colors' };
}
