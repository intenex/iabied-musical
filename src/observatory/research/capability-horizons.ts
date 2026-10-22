import type { ResearchStudy } from './types.ts';
import type { VisualSpec } from '../research-visual-model.ts';

export const CAPABILITY_HORIZON_STUDIES: ResearchStudy[] = [{
  id: 'metr-task-horizons', title: 'Measuring AI Ability to Complete Long Software Tasks', shortTitle: 'An hour of work. How often does it finish?', year: 2025,
  authors: 'Thomas Kwa, Ben West, Joel Becker and colleagues · METR', category: 'evaluations', signal: 'mixed', evidence: 'benchmark', priority: 5,
  takeaway: 'A long task can succeed sometimes and still be unreliable. Requiring success four times in five gives a shorter estimated task horizon than accepting success half the time.',
  question: 'How does success on short tasks translate into dependable completion of longer work?',
  method: 'Time or estimate human reference work; run agents on software, ML and security tasks; fit success against human duration. Compare reported 50% and 80% horizons. The exhibit uses a dated TH1.1 snapshot with three model-plus-scaffold configurations.',
  finding: 'Reported task horizons rose across historical agents. Higher reliability requirements yield shorter horizons, and individual tasks can depart sharply from the fitted curve. The newest configuration in this selected archive has a P50 above the suite’s well-measured 16-hour range.',
  limitation: 'Human reference time is not agent runtime, and some times are estimates. Clear scored software tasks do not represent all work. Scaffold and suite changes matter, confidence intervals are wide, and a recent reanalysis challenges a simple linear relationship between log human time and AI difficulty.',
  whyItMatters: 'It supplies capability evidence for the book’s starting question without turning either current failures or a historical trend into a forecast of superintelligence or extinction.',
  source: { url: 'https://arxiv.org/html/2503.14499v4', label: 'Kwa et al. · task suite, horizons, external validity and limitations (2025; v4 July 2026)' },
  additionalSources: [
    { url: 'https://metr.org/time-horizons/', label: 'Official explorable · collection last updated 8 September 2026; snapshot retrieved 23 October 2026' },
    { url: 'https://metr.org/blog/2026-01-29-time-horizon-1-1/', label: 'METR · task-suite and protocol changes in TH1.1' },
    { url: 'https://arxiv.org/html/2610.12466v1', label: 'Nguyen & Fithian · statistical reanalysis, 8 October 2026 preprint' },
    { url: 'https://arxiv.org/html/2503.17354v1', label: 'Rein et al. · HCAST task-family summaries, Appendix F' },
  ],
  tags: ['METR', 'time horizon', 'task completion', 'reliability', 'capability', 'human baseline', 'scaffolds', '2026', 'statistical critique'],
  claimIds: ['beyond-human', 'feedback', 'power', 'testing-gap'], relatedIds: ['international-safety-2026', 'researcher-sandbagging'],
  visual: { kind: 'process', labels: ['Inspect reported attempts', 'Choose required success', 'Compare fitted horizons', 'Check task and fit assumptions'], caption: 'A playable view of attributed frozen METR results. Counts, horizon estimates and intervals are reported data; ticket arrangement and curve interpolation are display choices, not new evaluations.' },
  readingDepth: 'paper-sections', reviewedOn: '2026-10-23',
}];

/** Metadata for the research visual coverage invariant. The dedicated exhibit
 * renders measured counts and horizons instead of the generic authored diagram. */
export const CAPABILITY_HORIZON_VISUALS: Record<string, VisualSpec> = {
  'metr-task-horizons': {
    family: 'evaluation', title: 'From reported attempts to a reliability requirement',
    question: 'How does changing required reliability change a task-completion horizon?',
    legend: ['Published task attempts', 'Chosen success requirement', 'Reported fitted horizon'],
    states: [
      { label: 'Inspect a task', detail: 'Choose one archived task and open the published success and run counts. The human reference time describes task scope rather than the runtime of the agent, and the token arrangement invents no chronology.' },
      { label: 'Raise the success requirement', detail: 'Change the requirement from half-time success to four times in five. The published fitted horizon and its confidence interval move to the values for that requirement; no new trial or population fit runs here.' },
      { label: 'Question the transfer', detail: 'Compare archived model-plus-scaffold configurations, inspect the task-family definition, and read why a fitted software-task trend does not establish general autonomy, a future arrival date or loss of control.' },
    ],
    boundary: 'Measured counts and fitted estimates remain tied to their dated task suite, scaffolds and human reference population; display interpolation and illustrative tokens supply no additional empirical evidence.',
  },
};
