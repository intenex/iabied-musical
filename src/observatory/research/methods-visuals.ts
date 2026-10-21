import type {VisualSpec} from '../research-visual-model.ts';

/** Authored teaching scenes; boards, routes, colors and clues are not experimental measurements. */
export const METHODS_VISUALS: Record<string, VisualSpec> = {
  'othello-world-model': {
    family: 'circuits', title: 'Change the board inside the prediction',
    question: 'Does decoding a board mean the model uses it to predict a move?',
    legend: ['Move transcript', 'Decoded board state', 'Predicted legal moves'],
    states: [
      {label: 'Decode the position', detail: 'A move transcript reaches the model, and a probe reads a board from its activations. This identifies information an observer can recover; it has not yet tested whether that information controls the next prediction.'},
      {label: 'Change an internal tile', detail: 'The highlighted tile changes in the decoded board while the move transcript stays fixed. The paper intervenes across successive layers; this authored board illustrates the intended change rather than recorded activations.'},
      {label: 'Check the predicted consequence', detail: 'Compare the predicted moves with those legal on the altered board. The important check is a predicted behavioral consequence of the intervention, including cases outside ordinary legal game histories.'},
    ],
    boundary: 'A controlled synthetic game permits ground-truth checks; this scene neither establishes general language understanding nor reconstructs the whole model algorithm.',
  },
  'rome-editing': {
    family: 'circuits', title: 'Tracing a fact and testing an edit',
    question: 'What evidence distinguishes a targeted factual edit from a changed phrase?',
    legend: ['Original and corrupted input', 'Activation restoration', 'Weight edit and checks'],
    states: [
      {label: 'Disrupt the factual prediction', detail: 'The clean and corrupted routes share a factual query, with subject information disrupted on the latter. Their different predictions provide the contrast used to search for computations that restore recall.'},
      {label: 'Restore a candidate activation', detail: 'A clean activation is placed into the corrupted run, and prediction recovery is inspected. This is a temporary intervention during computation; it is visibly separate from changing the model’s stored weights.'},
      {label: 'Edit and inspect the neighborhood', detail: 'A persistent weight edit is followed by paraphrase and neighboring-subject tests. These checks ask whether the change transfers while avoiding collateral changes; a reverse relation or unsupported new claim can still fail.'},
    ],
    boundary: 'Authored schematic of distinct tracing and editing operations; output control alone does not certify a complete causal explanation or universal factual correction.',
  },
  saebench: {
    family: 'features', title: 'Choose the test for the feature dictionary',
    question: 'When two feature dictionaries differ, which kind of usefulness matters?',
    legend: ['Reconstruction', 'Concept detection', 'Selective intervention'],
    states: [
      {label: 'Inspect reconstruction', detail: 'The reconstruction lens asks how well a sparse dictionary preserves activations and model behavior. A convincing reconstruction is useful evidence, but the scene keeps concept labels and intervention checks separate.'},
      {label: 'Inspect a labeled concept', detail: 'The concept lens asks whether accessible features distinguish a known property. The labels here are authored examples; supervised benchmark concepts cover only a small part of the model’s possible representations.'},
      {label: 'Inspect collateral effects', detail: 'The intervention lens asks what else changes when selected features are removed or altered. Compare the intended effect with neighboring concepts rather than treating the dictionary’s reconstruction score as the answer.'},
    ],
    boundary: 'These are qualitative measurement lenses, not benchmark scores; changing the task can change the preferred architecture, sparsity or dictionary size.',
  },
  auditbench: {
    family: 'evaluation', title: 'From a clue to an auditing diagnosis',
    question: 'Can an investigator turn relevant tool output into the right hypothesis?',
    legend: ['Planted hidden behavior', 'Available tool evidence', 'Candidate diagnoses'],
    states: [
      {label: 'Inspect the concealed target', detail: 'A deliberately trained behavior is hidden from the investigator and from direct confession. The ground-truth card stays covered: the game tests finding a known planted issue rather than discovering whether any issue exists.'},
      {label: 'Inspect the tool output', detail: 'Tool evidence reaches the investigator through a chosen toolkit. Internal access and broader prompt sampling reveal different clues; the authored paths encode no success rates or guarantee that the clue will be used well.'},
      {label: 'Compare diagnosis with ground truth', detail: 'The ground-truth card opens beside candidate diagnoses. A relevant clue can coexist with a wrong hypothesis, so the scene separates surfacing evidence from identifying the planted behavior and from any deployment judgment.'},
    ],
    boundary: 'Auditing games use constructed targets and a known-defect assumption; their success measure cannot certify absence of naturally arising misalignment.',
  },
};
