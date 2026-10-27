import { isRegisteredChallenge, type LearningData } from './learning-model.ts';

export type JourneyStop = {
  id: string;
  title: string;
  kind: 'experiment' | 'mechanism' | 'study' | 'argument';
  question: string;
  explanation: string;
  action: string;
  href: string;
  actionLabel: string;
  connection: string;
  boundary: string;
  sourceIds: string[];
  challengeId?: string;
  attemptIds: string[];
  completedIds?: string[];
  prerequisite?: { label: string; href: string };
  objection: { label: string; href: string };
  reference?: { label: string; url: string; scope: string };
};
export type LearningJourney = {
  id: string;
  label: string;
  title: string;
  description: string;
  destination: string;
  stops: JourneyStop[];
};

const textbook = {
  label: 'Deep Learning · Chapter 6',
  url: 'https://www.deeplearningbook.org/contents/mlp.html',
  scope: 'The Neural Workshop’s textbook reference for weighted sums, nonlinear layers, gradients and backpropagation. The browser instrument is a small classroom example.',
};

const wish: JourneyStop = {
  id: 'wish', title: 'Give it a goal', kind: 'experiment',
  question: 'What can a number leave out?',
  explanation: 'Ask a toy machine to improve a garden. The score is only one part of what you care about. Change the goal and the boundaries, then inspect what improves and what is lost.',
  action: 'Try two goals for the same garden. Before each run, predict whether the score and wider wellbeing will move together.',
  href: '#/wish', actionLabel: 'Try the garden',
  connection: 'This makes the idea of a proxy concrete: a measured target can differ from the outcome we intended. Learning a reward from human feedback introduces another proxy to test.',
  boundary: 'The garden follows rules written for this demonstration. Its outcomes and numbers are not measurements of real AI risk.',
  sourceIds: ['concrete-problems', 'rlhf-preferences'], challengeId: 'drill-proxy',
  attemptIds: ['experiment-wish-proxy', 'drill-proxy'], completedIds: ['wish'],
  objection: { label: 'Does training make the right goals more likely?', href: '#/objections/goals-not-random' },
};
const neuron: JourneyStop = {
  id: 'neuron', title: 'One calculation', kind: 'mechanism',
  question: 'What is inside a neuron?',
  explanation: 'A small calculation controls a lamp. Give it a daylight reading and tell it whether someone is in the room. Watch how those two readings become a brightness setting.',
  action: 'Let in the sun, then open the room controls to change whether someone is here. Follow the calculation to see why the same lamp changes.',
  href: '#/learn/neuron', actionLabel: 'Try the room’s neuron',
  connection: 'Weights and activations are different: a weight is an adjustable part of the calculation; an activation is the value produced for a particular input. Connecting these calculations gives us a network.',
  boundary: 'This instrument uses a sigmoid calculation. It illustrates one building block; it is not a language model or a calibrated probability forecast.',
  sourceIds: [], reference: textbook, attemptIds: ['neural-concept-neuron', 'neural-neuron'],
  objection: { label: 'How much does a training recipe explain?', href: '#/map/opacity' },
};
const network: JourneyStop = {
  id: 'network', title: 'Connect the pieces', kind: 'mechanism',
  question: 'What changes when neurons work together?',
  explanation: 'Choose two socks. Two small calculations use their pattern readings to decide whether they belong together. Break a connection and see the same pair go to a different basket.',
  action: 'Send a mixed pair through the station. Disconnect one outgoing route and send it again. Then try the one-neuron version: can its settings get all four pairs right?',
  href: '#/learn/network', actionLabel: 'Try the sock station',
  connection: 'The signals work together. Their bends let this small network make all four choices correctly. Those settings were chosen by hand; the next experiment lets examples change them.',
  boundary: 'This is a tiny two-input network with visible weights. A useful intuition here does not mean every large network has an equally simple explanation.',
  sourceIds: [], reference: textbook, attemptIds: ['neural-concept-network', 'neural-network'],
  prerequisite: { label: 'One calculation', href: '#/learn/neuron' },
  objection: { label: 'Why can a trained model remain hard to read?', href: '#/map/opacity' },
};
const training: JourneyStop = {
  id: 'training', title: 'Let examples teach', kind: 'mechanism',
  question: 'What does “learning” actually change?',
  explanation: 'The sock examples come with given answers. Training compares the machine’s choices with those answers and adjusts its internal numbers. Watch what changes for the same pair.',
  action: 'Send one pair through, then press One update. All 64 teaching examples help change the weights. Send that same pair again, then inspect the new examples that never teach the machine.',
  href: '#/learn/training', actionLabel: 'Train the network',
  connection: 'A gradient describes a local direction. Training success depends on the model, examples and optimization; a small downhill step is not a guarantee of the desired behavior elsewhere.',
  boundary: 'The network learns from 64 classroom examples. Its held-out examples never supply gradients; a repeatedly inspected held-out set would still need a final independent test in real work.',
  sourceIds: ['weak-to-strong'], reference: textbook, challengeId: 'drill-gradient',
  attemptIds: ['neural-concept-training', 'neural-training', 'drill-gradient'],
  prerequisite: { label: 'Connect the pieces', href: '#/learn/network' },
  objection: { label: 'Training and evolution differ—why does that matter?', href: '#/objections/evolution-analogy' },
};
const generalization: JourneyStop = {
  id: 'generalization', title: 'Change the test', kind: 'mechanism',
  question: 'Did it learn the rule or a shortcut?',
  explanation: 'A parcel sorter should use weight, but its teaching boxes make box size look useful too. Try new parcels where those clues disagree.',
  action: 'Train on the biased parcels, then try new ones. Keep a parcel’s weight fixed and change only its box size. Compare that behavior with varied training.',
  href: '#/learn/generalization', actionLabel: 'Break the shortcut',
  connection: 'A good score tells us about the tested conditions. Goal misgeneralization is a related research question: a capable policy can pursue a learned goal that diverges under a changed setting.',
  boundary: 'A shortcut in this classifier does not demonstrate intention, deception or a goal. The research record describes separate experiments with their own evidence.',
  sourceIds: ['goal-misgeneralization'], challengeId: 'drill-signal',
  attemptIds: ['neural-concept-generalization', 'neural-generalization', 'drill-signal', 'drill-shift'],
  prerequisite: { label: 'Let examples teach', href: '#/learn/training' },
  objection: { label: 'Why not learn from smaller failures?', href: '#/objections/iteration' },
};

export const JOURNEYS: LearningJourney[] = [
  {
    id: 'first-steps', label: 'I’m starting from zero', title: 'From a wish to a learned rule',
    description: 'Begin with a garden, then build and train a network you can see. No mathematics required to start.',
    destination: 'You’ll be able to ask what a model learned, and design a better test.',
    stops: [wish, neuron, network, training, generalization],
  },
  {
    id: 'inside-networks', label: 'I want to see inside', title: 'From tokens to testable explanations',
    description: 'Continue through attention, a transformer, shared features and causal tests, then challenge an explanation.',
    destination: 'You’ll separate a vivid picture of a model from a tested explanation.',
    stops: [
      {
        id: 'attention', title: 'Route information', kind: 'mechanism', question: 'What does attention combine?',
        explanation: 'Ask for a color and teach a small attention head to copy the matching shape. Watch its routes change with learning, then swap the information those routes carry.',
        action: 'Train 40 updates. Ask for another color, then swap its shape. Compare the routes with the answer.',
        href: '#/learn/attention', actionLabel: 'Train an attention head',
        connection: 'Attention is one information-routing step inside a transformer. A bright weight helps us inspect that calculation, but is not itself a causal explanation of the final answer.',
        boundary: 'This head learns query and key vectors on synthetic retrieval examples. Its fixed values and direct copying are built into the toy architecture; it is not a language model or a reproduction of the cited attention-circuit research.',
        sourceIds: ['attention-qk'], challengeId: 'drill-attention', attemptIds: ['neural-concept-attention', 'neural-attention', 'drill-attention'],
        prerequisite: { label: 'From training examples to generated text', href: '#/learn/text-loop' },
        objection: { label: 'Can we read what a model is doing?', href: '#/map/opacity' },
      },
      {
        id: 'transformer', title: 'Follow a block', kind: 'mechanism', question: 'How do these pieces form a language model?',
        explanation: 'Follow a word through the assigned block. Then open “Train a word model. Investigate its answer.” to train a separate tiny language model and follow that same model into an experiment on its internal numbers.',
        action: 'Open “Train a word model. Investigate its answer.” Follow Train, Freeze, Inspect and Test. Compare the original word prediction with the result of removing one learned piece.',
        href: '#/learn/transformer', actionLabel: 'Trace the transformer block',
        connection: 'A next-token calculation connects token representations to output scores. Training changes the weights used across many such calculations; generation uses those trained weights.',
        boundary: 'The first block has assigned weights. The optional investigation trains a separate small word model, then a separate microscope on its frozen internal numbers. Neither reproduces a production language model; changing one answer does not establish a complete explanation.',
        sourceIds: ['attention-qk', 'circuit-tracing'], attemptIds: ['neural-concept-transformer', 'neural-transformer'],
        prerequisite: { label: 'Route information', href: '#/learn/attention' },
        objection: { label: 'Could bounded tools avoid wider agency?', href: '#/objections/bounded-agency' },
      },
      {
        id: 'superposition', title: 'Share the space', kind: 'mechanism', question: 'Can two numbers keep track of five signals?',
        explanation: 'Teach two tiny networks to store five signals in just two numbers. One sees the signals often; the other rarely. Compare what each learns to keep, then see what happens when signals overlap.',
        action: 'Press Train, then Pause. Test a signal alone and an opposing pair. Compare the input with what each model reads back.',
        href: '#/learn/superposition', actionLabel: 'Train two tiny networks',
        connection: 'These networks learn how to store known signals. A sparse autoencoder asks a different question: can a separate model find useful features in a trained network’s activations?',
        boundary: 'The signals are made up; the weights are learned in your browser. This small experiment does not discover concepts in a language model.',
        sourceIds: ['toy-superposition', 'scaling-monosemanticity'], challengeId: 'drill-superposition',
        attemptIds: ['neural-concept-superposition', 'neural-superposition', 'drill-superposition', 'drill-vector'],
        prerequisite: { label: 'Connect the pieces', href: '#/learn/network' },
        objection: { label: 'What would make interpretability a safety case?', href: '#/map/research' },
      },
      {
        id: 'interventions', title: 'Change a cause', kind: 'mechanism', question: 'Does the explanation predict an intervention?',
        explanation: 'A and B produce different internal numbers. Copy one number from A’s run into B’s, then compare with copying the other. Which change restores A’s output score?',
        action: 'Change input to B. Copy identity, then copy display. Compare the output scores while the input stays B.',
        href: '#/learn/interventions', actionLabel: 'Test the causal circuit',
        connection: 'Patching and circuit tracing can help test mechanisms. Stronger explanations should make predictions on new cases and survive controls for intervention artifacts.',
        boundary: 'The circuit and its wiring are authored. Restoring one output score is a local effect, not a complete explanation of a trained model.',
        sourceIds: ['circuit-tracing', 'interp-illusions'], challengeId: 'drill-patching',
        attemptIds: ['neural-concept-interventions', 'neural-interventions', 'drill-patching'],
        prerequisite: { label: 'Discover hidden directions', href: '#/learn/dictionary' },
        objection: { label: 'How much safety can this method establish?', href: '#/map/research' },
      },
      {
        id: 'interpretability-debate', title: 'Challenge the lens', kind: 'study', question: 'When does changing an answer fail to explain it?',
        explanation: 'Read the critique of some intervention-based explanations, then the reply. Compare which controls each side thinks a faithful explanation needs.',
        action: 'Write down one result that would favor the proposed mechanism and one that would reveal an intervention artifact.',
        href: '#/research/interp-illusions', actionLabel: 'Inspect the interpretability critique',
        connection: 'A useful disagreement identifies the test that separates two explanations. Follow the reply as well as the critique; the interpretation is contested.',
        boundary: 'This critique concerns particular interpretability tests. It does not establish that every circuit explanation fails, or that interpretability has solved safety.',
        sourceIds: ['interp-illusions', 'interp-illusions-reply'], challengeId: 'research-interp-illusions',
        attemptIds: ['research-interp-illusions'],
        objection: { label: 'Does a research direction amount to a safety case?', href: '#/map/research' },
      },
    ],
  },
  {
    id: 'tests-and-trust', label: 'I want to test the claims', title: 'What does a passing test tell us?',
    description: 'Design revealing tests, inspect a failure under shift, then examine a safeguard that helped.',
    destination: 'You’ll ask what was tested, which alternatives were ruled out, and where a result might transfer.',
    stops: [
      {
        id: 'mirror', title: 'Separate the rules', kind: 'experiment', question: 'Which new example would actually teach you something?',
        explanation: 'Four possible rules get the same training score. Choose a new example on which they disagree, then observe which explanations survive.',
        action: 'Avoid another familiar example. Make two candidate rules predict different answers.',
        href: '#/mirror', actionLabel: 'Design a revealing test',
        connection: 'A good test discriminates among live explanations. This is the bridge from observing a high score to asking what kind of rule produced it.',
        boundary: 'The possible rules are fixed in advance in this toy. Real models can have other, unknown strategies.',
        sourceIds: ['goal-misgeneralization'], challengeId: 'drill-goal',
        attemptIds: ['room-mirror-transfer', 'drill-goal'], completedIds: ['mirror'],
        objection: { label: 'Does correct training make this concern disappear?', href: '#/objections/goals-not-random' },
      },
      {
        id: 'goal-misgeneralization', title: 'Inspect the shift', kind: 'study', question: 'Can the right reward still teach the wrong rule?',
        explanation: 'The research separates reward specification from the behavior learned under it. Inspect the cases in which skills transfer while the learned goal diverges.',
        action: 'Identify what stayed the same, what changed in the environment, and which behavior distinguishes the competing goals.',
        href: '#/research/goal-misgeneralization', actionLabel: 'Open the goal-misgeneralization study',
        connection: 'The study gives evidence for a particular failure mode. Applying it to another model needs an argument about the model, training and setting.',
        boundary: 'These experiments do not show that every trained policy has a hidden goal or establish the likelihood of catastrophe.',
        sourceIds: ['goal-misgeneralization'], challengeId: 'research-goal-misgeneralization',
        attemptIds: ['research-goal-misgeneralization'],
        prerequisite: { label: 'Separate the rules', href: '#/mirror' },
        objection: { label: 'Can better training favor the goals we want?', href: '#/objections/goals-not-random' },
      },
      {
        id: 'sleeper-agents', title: 'Test the trigger', kind: 'study', question: 'What can ordinary tests miss?',
        explanation: 'Researchers deliberately installed conditional backdoors, then tested whether safety training removed them. Compare trigger and nontrigger behavior.',
        action: 'Name the trigger and the matched control. Explain why passing ordinary prompts alone would not settle this experiment.',
        href: '#/research/sleeper-agents', actionLabel: 'Inspect the backdoor experiment',
        connection: 'A selected stress test can reveal a possibility that routine evaluation misses. Its construction matters when deciding what the result supports.',
        boundary: 'The backdoors were deliberately trained. This is not evidence that an ordinary model spontaneously acquired the same policy.',
        sourceIds: ['sleeper-agents', 'sleeper-probes'], challengeId: 'research-sleeper-agents',
        attemptIds: ['research-sleeper-agents'],
        objection: { label: 'Does lab behavior show a malicious mind?', href: '#/objections/deception-evidence' },
      },
      {
        id: 'ai-control', title: 'Test a defense', kind: 'study', question: 'Can oversight help even with an untrusted model?',
        explanation: 'Control experiments test protocols against deliberate attempts to subvert them. Inspect both the attacks and the conditions under which the defense helped.',
        action: 'Identify the trusted part of the protocol. Ask what happens if it shares the attacker’s blind spot.',
        href: '#/research/ai-control', actionLabel: 'Inspect a control experiment',
        connection: 'Positive safety results deserve an update. The next question is which assumptions make the result work and whether they hold in intended use.',
        boundary: 'Success in a coding-task protocol is evidence for that setting. Transfer to different tools, threats and capability gaps remains a separate question.',
        sourceIds: ['ai-control', 'monitoring-monitorability'], challengeId: 'drill-counterexample',
        attemptIds: ['drill-counterexample'],
        objection: { label: 'Could layered monitoring provide enough safety?', href: '#/objections/layered-control' },
      },
      {
        id: 'layered-control', title: 'Keep the objection', kind: 'argument', question: 'What would make layers of protection enough?',
        explanation: 'Read the strongest case for monitoring, permission boundaries and containment together. Then ask whether their failures could be correlated.',
        action: 'Choose one safeguard. State the evidence that would make you more confident in it, and one shared failure to test.',
        href: '#/objections/layered-control', actionLabel: 'Examine the layered-control objection',
        connection: 'A useful safety case connects tested controls to a specific threat and deployment. Neither a list of safeguards nor a general worry substitutes for that connection.',
        boundary: 'This is an argument to assess, not an empirical verdict on every deployment. You can keep an uncertain position.',
        sourceIds: ['ai-control', 'agentic-misalignment-2026'], challengeId: 'drill-monitor',
        attemptIds: ['drill-monitor'],
        objection: { label: 'Could other AIs check a dangerous one?', href: '#/objections/many-ais' },
      },
    ],
  },
  {
    id: 'evidence-and-doubt', label: 'I’m skeptical of the argument', title: 'Build a case you can disagree with',
    description: 'Separate a finding from the inference built on it, then compare concerns, benefits and uncertainty.',
    destination: 'You’ll locate the premise your disagreement turns on, without needing a predetermined conclusion.',
    stops: [
      {
        id: 'premises', title: 'Find the hinge', kind: 'argument', question: 'Which premise carries the conclusion?',
        explanation: 'The argument is a chain of different kinds of claims. Start with generalization and inspect the support, assumptions and objections attached to that link.',
        action: 'State the claim in your own words. Separate what was observed from what would have to be true for a broader conclusion.',
        href: '#/map/generalization', actionLabel: 'Inspect one argument link',
        connection: 'An experiment can support a premise without establishing an entire chain. A conditional argument still needs its assumptions checked in the case at hand.',
        boundary: 'The map summarizes the book and editorial objections. Agreement is not a learning outcome or a progress requirement.',
        sourceIds: ['goal-misgeneralization'], challengeId: 'drill-premise', attemptIds: ['drill-premise'],
        objection: { label: 'How does serious risk become near-certainty?', href: '#/objections/certainty' },
      },
      {
        id: 'alignment-faking', title: 'Read the setting', kind: 'study', question: 'What was the model trying to preserve?',
        explanation: 'In this study, strategic compliance sometimes served an earlier harmlessness preference. The setup matters: a concerning strategy and a harmful goal are distinct questions.',
        action: 'Identify the information given about training and the preference in conflict. Compare the study’s result with the headline you expected.',
        href: '#/research/alignment-faking', actionLabel: 'Read the alignment-faking record',
        connection: 'The experiment makes a conditional failure concrete. Its prompts and training context matter when asking whether the same strategy appears elsewhere.',
        boundary: 'Preserving earlier harmlessness is not a demonstrated malicious preference. The experiment does not establish a universal tendency in all models.',
        sourceIds: ['alignment-faking'], challengeId: 'research-alignment-faking',
        attemptIds: ['research-alignment-faking'],
        objection: { label: 'Does this reveal malice, or something narrower?', href: '#/objections/deception-evidence' },
      },
      {
        id: 'deception-evidence', title: 'Try the rival reading', kind: 'argument', question: 'What does lab deception establish?',
        explanation: 'Take the objection seriously: role instructions, constructed conflicts and selected scenarios constrain what follows from a demonstrated behavior.',
        action: 'Propose one controlled change that would distinguish a setup-dependent explanation from a broader tendency.',
        href: '#/objections/deception-evidence', actionLabel: 'Read the strongest rival interpretation',
        connection: 'A critique should change which follow-up tests you want. It need not erase a result to narrow what that result establishes.',
        boundary: 'A selected simulation frequency is not a production incident rate. A possible failure and its real-world prevalence are separate claims.',
        sourceIds: ['agentic-misalignment', 'anti-scheming'], challengeId: 'drill-denominator',
        attemptIds: ['drill-denominator'],
        objection: { label: 'Could positive training results change the case?', href: '#/objections/iteration' },
      },
      {
        id: 'benefits-evidence', title: 'Count the benefits', kind: 'study', question: 'Who gains, and under which conditions?',
        explanation: 'Inspect workplace evidence of AI assistance. Benefits can be real and uneven; the task, workers and comparison determine what the study can tell us.',
        action: 'Name the outcome, comparison group and population. Ask which other tasks or groups would need new evidence.',
        href: '#/research/ai-benefits-productivity', actionLabel: 'Inspect workplace benefit evidence',
        connection: 'Deciding what to do requires comparing harms and benefits of feasible alternatives. Recognizing benefits does not settle every risk, and recognizing risks does not remove the benefits.',
        boundary: 'One workplace study does not estimate every economic effect or resolve the whole policy question.',
        sourceIds: ['ai-benefits-productivity'], challengeId: 'drill-causal', attemptIds: ['drill-causal'],
        objection: { label: 'What about lives saved by beneficial AI?', href: '#/objections/benefits' },
      },
      {
        id: 'certainty', title: 'Choose your update', kind: 'argument', question: 'How much confidence does the full chain earn?',
        explanation: 'Return to the strongest disputed step: the move from serious risk to the book’s near-certainty. Identify the premises and uncertainties that carry that move.',
        action: 'Write one observation that would increase your confidence and one that would decrease it. A numerical estimate is optional.',
        href: '#/objections/certainty', actionLabel: 'Examine the certainty objection',
        connection: 'A learning trail can improve your questions without producing agreement. Keep your current position, uncertainty and possible updates visible in your field notes.',
        boundary: 'The journey offers a curated route through this companion. It is not an exhaustive review, consensus statement or risk calculator.',
        sourceIds: ['international-safety-2026'], challengeId: 'drill-counterexample', attemptIds: ['drill-counterexample'],
        objection: { label: 'Inspect the conclusion and its assumptions', href: '#/map/conclusion' },
      },
    ],
  },
  {
    id: 'decisions', label: 'I want to know what we can do', title: 'From a better goal to a better decision',
    description: 'Try feedback, action controls and cooperation, then compare a proposal with its alternatives.',
    destination: 'You’ll connect a proposed safeguard to what it changes, what it assumes, and what it costs.',
    stops: [
      wish,
      {
        id: 'preferences', title: 'Learn from feedback', kind: 'study', question: 'Whose judgment enters the reward?',
        explanation: 'People compare behavior clips; a predictor learns those preferences; a policy learns to improve its predicted score. Trace where the human choices enter.',
        action: 'Find the step that needs fresh feedback when the policy changes. Ask what a fixed predictor might miss.',
        href: '#/research/rlhf-preferences', actionLabel: 'Trace the human-feedback loop',
        connection: 'Human feedback can improve behavior, while the learned reward remains a proxy. Constitutional methods change parts of the feedback process but still involve human choices.',
        boundary: 'Sparse preference comparisons do not fully specify everything people value, and success on reported tasks is not a guarantee under every shift.',
        sourceIds: ['rlhf-preferences', 'constitutional-ai'], challengeId: 'drill-preferences',
        attemptIds: ['research-rlhf-preferences', 'drill-preferences'],
        objection: { label: 'Could understanding deepen moral concern?', href: '#/objections/moral-learning' },
      },
      {
        id: 'deployment', title: 'Place a boundary', kind: 'experiment', question: 'Which control blocks which failure?',
        explanation: 'Separate finding a fault, limiting access, blocking an action and restoring local state. Change one safeguard at a time and follow the decision trace.',
        action: 'Choose the hidden-fault world. Compare an evaluation record with an enforced independent action gateway.',
        href: '#/deployment', actionLabel: 'Test the release controls',
        connection: 'A control is useful when it acts on the relevant failure path. An earlier test result and a backup do different jobs from permission enforcement.',
        boundary: 'The room uses authored scenarios and assumes controls work as described. Real gateways, containment and response times need their own tests.',
        sourceIds: ['ai-control', 'monitoring-monitorability'], challengeId: 'drill-permission',
        attemptIds: ['experiment-deployment-controls', 'drill-permission'], completedIds: ['deployment'],
        objection: { label: 'Why not switch it off?', href: '#/objections/shutdown' },
      },
      {
        id: 'treaty', title: 'Change the incentive', kind: 'experiment', question: 'When does a promise become worth keeping?',
        explanation: 'At the treaty table, detection and consequences change the payoffs. Compare an impressive penalty with the chance it is actually imposed.',
        action: 'Keep the penalty fixed and change detection. Predict when breaking the rule still pays in this toy.',
        href: '#/treaty', actionLabel: 'Try the treaty rules',
        connection: 'Verification proposals connect claims to observable evidence. Their effectiveness depends on access, enforcement, institutions and what can actually be measured.',
        boundary: 'Toy credits and fixed counterpart policies do not model the full choices of real states or firms. The experiment suggests a mechanism, not a policy forecast.',
        sourceIds: ['verification-mechanisms'], attemptIds: ['room-treaty-incentives'], completedIds: ['treaty'],
        objection: { label: 'What if a halt cannot be enforced?', href: '#/objections/coordination' },
      },
      {
        id: 'policy-tradeoffs', title: 'Compare the choices', kind: 'argument', question: 'Which alternative would actually be better?',
        explanation: 'A risk claim does not choose a policy by itself. Compare narrower controls, restraint and other feasible responses, including their benefits and possible harms.',
        action: 'Take one proposal to the Court of Possible Futures. Add its strongest objection and the evidence that would change your decision.',
        href: '#/court', actionLabel: 'Build and challenge a policy case',
        connection: 'Your evidence can inform a decision without removing value judgments. Make the comparison explicit, including who benefits, who bears costs and which uncertainties matter.',
        boundary: 'The court helps structure your reasoning. It does not calculate an optimal policy or establish that one response is inevitable.',
        sourceIds: ['ai-benefits-productivity', 'ai-open-models'], attemptIds: ['room-court-evidence'],
        objection: { label: 'Could narrower policies work better?', href: '#/objections/plural-policies' },
      },
    ],
  },
];

export type StopEvidence = { status: 'unrecorded' | 'explored' | 'attempted' | 'answered'; label: string };

/** A trail is descriptive local activity, never a mastery, agreement or reading score. */
export function stopEvidence(stop: JourneyStop, data: LearningData, completed: readonly string[]): StopEvidence {
  const attempts = data.records.filter(record => stop.attemptIds.includes(record.id) && isRegisteredChallenge(record.id, record.topic) && record.attempts > 0);
  if (attempts.some(record => record.solvedAt !== undefined)) return { status: 'answered', label: 'Related question answered correctly' };
  if (attempts.length) return { status: 'attempted', label: 'Related question attempted' };
  if (stop.completedIds?.some(id => completed.includes(id))) return { status: 'explored', label: 'Activity explored' };
  return { status: 'unrecorded', label: 'No recorded activity' };
}

export function journeyActivity(journey: LearningJourney, data: LearningData, completed: readonly string[]) {
  const stops = journey.stops.map(stop => stopEvidence(stop, data, completed));
  return { stops, recorded: stops.filter(stop => stop.status !== 'unrecorded').length, nextIndex: stops.findIndex(stop => stop.status === 'unrecorded') };
}

export const getJourney = (id?: string) => JOURNEYS.find(journey => journey.id === id) ?? JOURNEYS[0];

/** One selected question supplies the heading, route insert and primary action. */
export function journeyArrival(journey: LearningJourney, activity: ReturnType<typeof journeyActivity>, requestedStopId?: string) {
  const requested = journey.stops.findIndex(stop => stop.id === requestedStopId);
  if (requested >= 0 && activity.stops[requested].status === 'answered' && activity.nextIndex >= 0) {
    return { index: activity.nextIndex, advancedFrom: journey.stops[requested] };
  }
  return { index: requested >= 0 ? requested : Math.max(0, activity.nextIndex), advancedFrom: undefined };
}
