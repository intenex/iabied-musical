/** Authored detours only. URL context carries a question ID, never a return URL or an answer. */
export const PRACTICE_PATHS = {
  'drill-signal': {label:'Test the shortcut',href:'#/learn/generalization',action:'Train on biased examples, switch to the held-out set, then compare diverse training. Which clue still works?'},
  'drill-gradient': {label:'Follow one training update',href:'#/learn/training',action:'Open “Follow one update” below the training map. Inspect the gradient and compare the weight before and after one step.'},
  'drill-data': {label:'Choose a model, then test it',href:'#/learn/audit',action:'Compare the candidate models, choose one using the visible test, then open the fresh test. Does the selected score carry over?'},
  'drill-shift': {label:'Change the test examples',href:'#/learn/generalization',action:'Train on biased examples, then switch to the held-out set. Compare what changed in the examples with what changed in accuracy.'},
  'drill-goal': {label:'Separate two learned rules',href:'#/mirror',action:'Choose a test where the candidate rules disagree. Predict their routes before revealing what each rule does.'},
  'drill-vector': {label:'Store several signals in two numbers',href:'#/learn/superposition',action:'Train the two models, then switch two signals on together. Compare the recovered signals with the two numbers used to store them.'},
  'drill-superposition': {label:'Store several signals in two numbers',href:'#/learn/superposition',action:'Train both models, pause, and switch two signals on together. Compare what each model recovers from the same two coordinates.'},
  'drill-attention': {label:'Route a color to its shape',href:'#/learn/attention',action:'Train the attention head, choose a color, then swap two shapes. Does the output follow the value at the selected source?'},
  'drill-attention-cause': {label:'Compare a change with its control',href:'#/learn/interventions',action:'Change input to B, then compare Copy identity with Copy display · control. Which change restores the original score, and what does that establish?'},
  'drill-causal': {label:'Inspect the workplace comparison',href:'#/research/ai-benefits-productivity',action:'Compare “Method” with “What doesn’t this tell us?” in the study record. What makes this a useful comparison, and which assumptions does it still need?'},
  'drill-denominator': {label:'Inspect the selected stress tests',href:'#/research/agentic-misalignment',action:'Compare “Method” with “What doesn’t this tell us?” in the study record. Which selected simulations were counted, and which real deployment conditions were not tested?'},
  'drill-patching': {label:'Test the explanation with controls',href:'#/learn/interventions',action:'Change input to B, then compare Copy identity with Copy display · control. Compare their effects on the original score before deciding what the intervention explains.'},
  'drill-monitor': {label:'Challenge layered oversight',href:'#/objections/layered-control',action:'Compare the strongest control proposal with the remaining concern. Which errors could the layers share, and what independent check would expose them?'},
  'drill-permission': {label:'Test the permission boundary',href:'#/deployment',action:'Trace an external action with the permission gate on and off. Compare what can be blocked with what a later reset can actually reverse.'},
  'drill-proxy': {label:'Compare the score with the garden',href:'#/wish',action:'Predict whether the score and wider wellbeing move together, then run the wish. Compare the camera’s count with the living garden.'},
  'drill-preferences': {label:'Trace the learned reward',href:'#/research/rlhf-preferences',action:'Follow the human comparisons into the reward predictor, then inspect the feedback-removal result. What exactly was the policy optimizing?'},
  'drill-premise': {label:'Inspect the argument’s hinge',href:'#/map/resources',action:'Inspect the resource-seeking claim and its assumptions. Check whether the stated goal and constraints make resources useful in the case you have in mind.'},
  'drill-counterexample': {label:'Inspect a safeguard’s evidence',href:'#/research/ai-control',action:'Compare “What happened?” with “What doesn’t this tell us?” in the study record. Name a condition where the safeguard helped and an untested setting that still needs evidence.'},
} as const;
export type PracticeId = keyof typeof PRACTICE_PATHS;
export function isPracticeId(id: string | undefined): id is PracticeId {
  return id !== undefined && Object.hasOwn(PRACTICE_PATHS,id);
}
export function getPracticePath(id: string | undefined) {
  return isPracticeId(id) ? PRACTICE_PATHS[id] : undefined;
}
