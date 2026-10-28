export type TestClue = 'shape' | 'color';

export interface TestSpecimen {
  star: boolean;
  gold: boolean;
}

export interface TestClueExperiment {
  current: TestSpecimen;
  previous: TestSpecimen | null;
  changedClue: TestClue | null;
}

export const initialTestClueExperiment: TestClueExperiment = {
  current: { star: true, gold: true },
  previous: null,
  changedClue: null,
};

/** A single local intervention; the reference is always the immediately prior test. */
export function changeTestClue(experiment: TestClueExperiment, clue: TestClue): TestClueExperiment {
  return {
    previous: experiment.current,
    current: clue === 'shape'
      ? { ...experiment.current, star: !experiment.current.star }
      : { ...experiment.current, gold: !experiment.current.gold },
    changedClue: clue,
  };
}

/** These are authored Boolean rules, not a trained classifier. */
export function testClueVerdict(specimen: TestSpecimen, rule: TestClue): 'Accept' | 'Reject' {
  return (rule === 'shape' ? specimen.star : specimen.gold) ? 'Accept' : 'Reject';
}

export function testSpecimenName(specimen: TestSpecimen): string {
  return `${specimen.gold ? 'gold' : 'blue'} ${specimen.star ? 'star' : 'circle'}`;
}

export function describeTestClueChange(experiment: TestClueExperiment): string {
  const { previous, current, changedClue } = experiment;
  if (!previous || !changedClue) return 'Both rules accept this gold star. Change one clue to see which rule notices.';
  const heldRule = changedClue === 'shape' ? 'color' : 'shape';
  return `Only ${changedClue} changed. The ${changedClue} rule goes from ${testClueVerdict(previous, changedClue)} to ${testClueVerdict(current, changedClue)}; the ${heldRule} rule stays at ${testClueVerdict(current, heldRule)}.`;
}
