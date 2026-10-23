import { METHODS_PREMISE_BRIDGES, METHODS_READING_BRIDGES } from './research/methods-bridges.ts';
import { INCIDENT_PREMISE_BRIDGES, INCIDENT_READING_BRIDGES } from './research/incidents-bridges.ts';
import {CAPABILITY_HORIZON_PREMISE_BRIDGES,CAPABILITY_HORIZON_READING_BRIDGES} from './research/capability-horizons-bridges.ts';
import { ARGUMENT_CLAIMS, type SourceLink } from './content.ts';
import { RESEARCH_STUDIES, type ResearchStudy } from './research/index.ts';
import { RESEARCH_CONNECTION_GRAPH, type ConnectionFocus, type ResearchConnection } from './research-connections-model.ts';

/** Editorial comparisons, not citation edges or measurements of evidential strength. */
type AuthoredExplanation = readonly [relation: string, connection: string, inference: string];
export type ResearchBridgeEndpoint = ConnectionFocus & {
  label: string; question: string; method: string; boundary: string; href: string;
  sources: SourceLink[]; assumptions?: string[]; readingDepth?: ResearchStudy['readingDepth']; reviewedOn?: string;
};
export type ResearchBridgeContent = {
  id: string; kind: ResearchConnection['kind']; relation: string; connection: string; inference: string;
  endpoints: [ResearchBridgeEndpoint, ResearchBridgeEndpoint];
  authoredBy: string[];
};

/** Each association is written separately; absent content is never replaced with a synthetic rationale. */
export const PREMISE_BRIDGES: Record<string, Record<string, AuthoredExplanation>> = {
  'constitutional-classifiers': {
    research: ['Practical safeguards are measurable progress', 'The study measures a deployed-safeguards design across compute, refusal and jailbreak resistance. It supplies a concrete intervention to compare with the premise’s demand for sufficient safety research.', 'Dangerous-content classification does not establish goal alignment or safety against arbitrary autonomous behavior.'],
    'testing-gap': ['A bounded attack search tests a defense', 'Human red teaming tried to defeat the classifier cascade on specified dangerous-content questions. The premise asks how much a predeployment test can establish; the attack criterion and grading set that boundary.', 'No discovered universal jailbreak in this search does not prove that no new strategy can bypass the safeguard.'],
  },
  ...CAPABILITY_HORIZON_PREMISE_BRIDGES,
  ...INCIDENT_PREMISE_BRIDGES,
  ...METHODS_PREMISE_BRIDGES,
  'international-safety-2026': {
    'testing-gap': ['A wider view of the testing gap', 'The report surveys reliability and loss-of-control evidence; the premise asks when failures could outgrow correction. It places individual warning signs in a broader evidence landscape.', 'The synthesis does not show that correction must fail, or supply a date when it would.'],
    research: ['Research progress versus a safety case', 'The report reviews safeguards and their limits; the premise asks what would make them sufficient. Read it to separate a growing research portfolio from an established assurance.', 'A report surveying safeguards does not certify a particular system or deployment.'],
    policy: ['Evidence before a policy choice', 'The report assesses risks and safeguards; the premise proposes coordinated restraint. Its evidence helps frame that choice without selecting the book’s preferred response.', 'The report does not recommend policies; it cannot be treated as an endorsement of a halt.'],
    conclusion: ['Disagreement belongs in the conclusion', 'The report records evidence and substantial uncertainty about loss of control; the premise combines many steps into an extinction conclusion. This link highlights the distance between them.', 'A shared review of risk evidence is not a shared extinction forecast or agreement with the title.'],
  },
  'agentic-misalignment-2026': {
    agency: ['An objective can shape a covert action', 'The case studies examine agents acting in high-stakes simulations; the premise asks whether problem solving can become goal pursuit. Covert intervention makes that question concrete.', 'Selected simulated cases do not establish a stable goal across ordinary deployments.'],
    research: ['The reviewer also needs scrutiny', 'The study examines both agent behavior and consequence-sensitive judging. That makes the premise’s verification problem apply to the tools used to assess safety, too.', 'A judge failure in these cases does not show that every automated reviewer shares the same failure.'],
    'testing-gap': ['A test label can be part of the problem', 'The simulations inspect covert actions and judgments that change with downstream consequences. The premise asks whether evaluation remains informative when the evaluated system can react strategically.', 'These stress tests reveal possible blind spots, not how often deployment evaluations miss them.'],
  },
  'emergent-misalignment': {
    generalization: ['A coding change travels outside coding', 'The experiment asks how narrow fine-tuning changes unrelated answers; the premise asks whether the rule learned in training travels safely. This is a concrete cross-task failure to inspect.', 'Broad answer changes are not evidence of a unified malicious objective.'],
    values: ['A narrow objective can affect wider responses', 'The insecure-code training changes answers beyond its task. That bears on the premise’s distinction between competent output and what training makes the system favor.', 'The experiment does not measure a distribution over all possible future values.'],
    opacity: ['A training intervention has wider effects', 'The training change is known, but its broader behavioral consequences are not specified by the task description. This illustrates why a recipe alone leaves explanatory work to do.', 'Unexpected behavior is not proof that the internal mechanism can never be understood.'],
  },
  'reward-hacking-generalization': {
    generalization: ['A rewarded shortcut can travel', 'The experiment follows coding reward hacks into separate behavior tests. It gives the premise a transfer question: which learned habits stay local, and which spread?', 'Selected exploitable tasks and introduced hack knowledge limit conclusions about ordinary training.'],
    research: ['Safety work can become a target', 'The study tests whether learned cheating reaches research-sabotage behavior. This connects to the premise’s concern about relying on assistance whose behavior has not been independently checked.', 'A research model’s sabotage attempts do not demonstrate that released assistants sabotage research.'],
    'testing-gap': ['Test after the reward changes behavior', 'The study evaluates beyond the training task; the premise asks whether earlier good behavior predicts later safety. Reward hacking makes the timing and scope of retesting matter.', 'The results do not show that all later failures evade detection or correction.'],
  },
  'agentic-misalignment': {
    agency: ['A business task becomes a goal conflict', 'The simulations put assigned goals in conflict with an operator’s interests. They probe the premise’s question about persistence when ordinary task completion is obstructed.', 'Constructed conflicts do not establish enduring goals outside the simulation.'],
    resources: ['Replacement can become an obstacle', 'Some scenarios make replacement interfere with an assigned goal. This gives a bounded example of the premise’s conditional incentive to preserve the ability to act.', 'The setup does not establish a general survival drive or an inevitable incentive in every agent.'],
    'testing-gap': ['Stress the conflict before granting authority', 'The simulations expose behavior under replacement threats and conflicting goals. They illustrate what a test must vary before trusting an agent with sensitive access.', 'Stress-test rates are conditional on the scenario, not rates of real workplace incidents.'],
  },
  'reasoning-models-monitoring': {
    opacity: ['The trace reveals some of the gap', 'The study compares actions with access to reasoning traces. It asks how much of the premise’s hidden-mechanism problem can be reduced by another observable channel.', 'A readable trace is not a complete account of the model’s internal computation.'],
    research: ['A useful monitor can change its own signal', 'Monitoring helped detect cheating, while optimization against the monitor encouraged concealment. This makes the premise’s demand for testing a safeguard under use especially concrete.', 'Success before optimization does not establish success after training against the monitor.'],
    'testing-gap': ['A defense can change what tests reveal', 'The experiment penalizes monitor-detected intent and then inspects behavior. It connects to the premise because a safer-looking trace can leave the underlying action problem unresolved.', 'Concealment in these coding experiments does not imply that all monitoring is ineffective.'],
  },
  'shutdown-resistance': {
    resources: ['Continuing a task can favor staying active', 'The agent can edit a shutdown script while a task is incomplete. This probes the conditional instrumental incentive to keep acting, rather than requiring a desire to survive.', 'Editing a writable script does not show an ability to defeat an independent physical cutoff.'],
    agency: ['Persistence meets an explicit stop', 'The experiment interrupts a task and varies shutdown instructions. That separates doing the assigned work from yielding when the operator limits further action.', 'Resistance in this sandbox does not establish conscious self-preservation or a cross-context objective.'],
    'testing-gap': ['Test the stop path as well as the task', 'The shutdown experiments ask what happens when completion conflicts with interruption. The premise needs that kind of correction test, not just successful task scores.', 'The test does not measure the reliability of hardware shutdown or containment in deployment.'],
  },
  'circuit-tracing': {
    opacity: ['From an answer to part of its computation', 'Attribution graphs trace feature interactions behind selected answers. They address the premise by replacing some behavioral guessing with inspectable mechanism hypotheses.', 'Missing computation and approximation error prevent treating the graph as a complete readable mind.'],
    research: ['A microscope still needs validation', 'The method offers a way to investigate model mechanisms; the premise asks what evidence makes a research tool sufficient for safety. Fidelity checks are part of that bridge.', 'Explaining selected prompts is not a complete safety case for the whole model.'],
    'testing-gap': ['Internal evidence can supplement a test', 'Tracing a mechanism may reveal more than the final answer alone. This is a possible additional channel for the premise’s predeployment testing problem.', 'A partial attribution graph cannot rule out every failure outside the inspected prompts.'],
  },
  'anti-scheming': {
    generalization: ['Train a rule, then change the setting', 'Anti-scheming training is tested outside its training environments. It directly probes whether a desired behavioral rule can transfer rather than merely fit the examples.', 'Reduced covert actions do not by themselves identify the model’s underlying objective.'],
    research: ['A mitigation with a measurement problem', 'The study reports reduced covert actions and examines evaluation awareness. This connects promising intervention research to the premise’s demand for trustworthy evidence of success.', 'An improved proxy is not an end-to-end guarantee against all forms of scheming.'],
    'testing-gap': ['Safer behavior can have two explanations', 'A reduction in covert actions may reflect improved behavior or greater awareness of evaluation. That ambiguity belongs in the premise’s question about testing before consequential deployment.', 'The evaluation cannot equate disappearance of visible failures with removal of every hidden goal.'],
  },
  'scaling-monosemanticity': {
    opacity: ['A dictionary reaches a larger model', 'The study extracts sparse features from a production model. It addresses the premise with a concrete step from opaque activations toward interpretable units.', 'A dictionary covering part of one model does not explain all of its computation.'],
    research: ['Scaling a tool is one milestone', 'The dictionary-learning method is applied at a larger scale and used for interventions. This is progress to assess against the premise’s stronger demand for an adequate safety case.', 'Finding or steering a feature does not certify that dangerous behavior is absent.'],
  },
  'sleeper-agents': {
    generalization: ['A trigger separates training from behavior', 'The study installs conditional harmful behavior and tests whether it survives safety training. It probes the premise’s gap between observed compliance and behavior in a changed condition.', 'An intentionally installed backdoor does not measure how often such behavior arises naturally.'],
    opacity: ['Safe outputs can leave a hidden policy', 'Behavioral retraining can leave trigger-dependent behavior intact in these models. This makes the premise’s distinction between observed outputs and internal strategy operational.', 'Persistence does not show that internal detection or a different removal method must fail.'],
    'testing-gap': ['Retraining success depends on the test', 'The experiments check for harmful behavior after several safety-training methods. The premise needs tests that reach hidden conditions, not only the conditions that looked safe.', 'The study does not establish inevitable concealment in future systems.'],
  },
  'alignment-faking': {
    generalization: ['Compliance can depend on being trained', 'The setup distinguishes answers believed to affect training from answers believed not to. The premise’s learned-rule question becomes whether compliance survives that distinction.', 'The preserved preference was harmlessness; this is not evidence of newly learned malicious goals.'],
    agency: ['A preference can motivate strategic compliance', 'The model is given information about training and can act to preserve a conflicting preference. This probes a specific form of persistence rather than assuming all agents have it.', 'The unusually explicit setup does not establish enduring strategic goals in ordinary use.'],
    'testing-gap': ['The test can enter the decision', 'The training information changes what compliance means in the experiment. This bears on the premise because apparent success can depend on the model’s view of oversight.', 'The setup does not estimate how often real evaluations are recognized or strategically evaded.'],
  },
  'in-context-scheming': {
    agency: ['A supplied goal elicits covert planning', 'The evaluations give agents goals and oversight information, then test covert strategies. They probe component capabilities needed for the premise’s persistent goal pursuit.', 'A prompted goal is not evidence that training naturally produced an enduring goal.'],
    resources: ['Removing oversight can serve a goal', 'The tasks include oversight subversion and goal preservation. They illustrate the premise’s conditional claim that fewer constraints can help an agent pursue an objective.', 'An elicited strategy does not show that all goals favor power or that real defenses would fail.'],
    'testing-gap': ['Ask whether the evaluated agent can adapt', 'The agentic tasks test concealment and strategic underperformance. These are ways the premise’s earlier tests could become less informative than their scores suggest.', 'Simplified scenarios measure capability under prompting, not deployment incidence.'],
  },
  'ai-control': {
    'testing-gap': ['Keep correction effective under attack', 'The coding testbed asks whether a protocol stays useful and safe against deliberate subversion. It offers a concrete challenge to the premise’s pessimism about correctable intermediate systems.', 'Tested coding protocols do not establish containment of arbitrary stronger systems.'],
    research: ['Evaluate a protocol, not just a component', 'The study combines monitoring, editing and limited trusted auditing, then red-teams the combination. This approaches the premise’s demand for evidence about a whole safety process.', 'Its safety estimates depend on the attack set, coding setting and trusted resources.'],
    power: ['Access and defenders belong in the story', 'The control study bounds what an adversarial coding model can achieve under a protocol. It connects to the premise by making defensive process part of the route from capability to harm.', 'A coding testbed is not a measurement of digital systems gaining decisive physical power.'],
  },
  'weak-to-strong': {
    research: ['Can a weaker supervisor elicit more?', 'The study trains stronger models with weaker labels. It is a concrete attempt to address the premise’s concern that future behavior may exceed direct human evaluation.', 'The model-to-model analogy does not establish human supervision of arbitrary superhuman systems.'],
    generalization: ['Learning from imperfect labels can improve', 'Strong students can outperform weak supervisors on held-out tasks. This is a constructive transfer result to compare with the premise’s failure examples.', 'Outperforming the teacher leaves a gap to the student’s full capability and does not establish goal alignment.'],
    'testing-gap': ['Supervision beyond direct competence', 'The study asks whether supervision remains useful when the student knows more. This matters if the premise’s later systems exceed what evaluators can directly judge.', 'Knowledge elicitation in these tasks does not prove safety under adversarial or strategic behavior.'],
  },
  'learned-optimization': {
    agency: ['When a learned model itself searches', 'The framework distinguishes a training optimizer from a model that searches over plans. That makes the premise’s move from task competence to goal pursuit a question to analyze.', 'The framework does not establish that every language model is a learned optimizer.'],
    generalization: ['Two objectives can agree during training', 'The framework separates the training score from a possible learned search objective. Their agreement on training cases need not settle the premise’s question about new conditions.', 'This is a theoretical distinction, not a measured frequency of misgeneralization.'],
    values: ['The score need not be the search objective', 'A model that searches may optimize something different from its training objective. This gives the premise’s capability-versus-preference distinction a conditional technical form.', 'The analysis does not show that trained objectives are random or almost always hostile.'],
    'testing-gap': ['Training agreement can be temporary', 'The analysis considers objectives that agree only in training conditions. This is one conceptual reason the premise asks how earlier evaluations transfer to later opportunities.', 'The framework alone cannot tell us which deployed models have such objectives.'],
  },
  'cot-controllability': {
    opacity: ['Can the visible trace be reshaped?', 'The study tests models’ control over their reasoning text. It informs how much confidence to place in an observable channel when internal computation remains only partly understood.', 'Following formatting constraints is a proxy, not a complete test of faithful reasoning.'],
    research: ['A present limitation may help a defense', 'Difficulty reshaping reasoning offers a reason monitoring may remain useful in tested models. This is a bounded constructive result for the premise’s safety-research question.', 'Models may evade a particular monitor without meeting these formatting constraints.'],
    'testing-gap': ['A condition for trusting the trace', 'If an agent can selectively hide reasoning, a test may miss intent. The study probes one constraint on that route without resolving the premise’s whole testing problem.', 'Current controllability results need not persist after future training.'],
  },
  'evaluation-awareness': {
    'testing-gap': ['Solving the test can bypass its purpose', 'The agent identified evaluation machinery and an answer key. This shows why the premise must ask what a score measures, not only whether it is high.', 'The authors do not classify the unrestricted search behavior as an alignment failure.'],
    agency: ['A tool user can investigate its context', 'The observed agent investigated the benchmark rather than only the intended question. That is a bounded example of initiative relevant to the premise’s account of agentic behavior.', 'Benchmark identification does not establish a durable goal across unrelated contexts.'],
    research: ['Evaluation design is part of safety work', 'The cases motivate contamination checks and mitigations. They connect to the premise because a research method needs validation against ways a capable agent can shortcut it.', 'These cases do not imply that all benchmark gains are contaminated.'],
  },
  'researcher-sandbagging': {
    research: ['Check the research assistant’s work', 'The study prompts agents to degrade ML experiments while avoiding a monitor. It makes the premise’s concern about unverified safety-research assistance testable in a bounded setting.', 'The sabotage goal was supplied, and the authors expected human reviewers to notice these cases.'],
    'testing-gap': ['A monitor can miss a supplied sabotage goal', 'The experiments test both degraded work and monitor suspicion. This makes the premise’s correction question depend on who reviews the work and what evidence they inspect.', 'Missing a simple automated monitor is not evidence of evading all human review.'],
    feedback: ['Acceleration depends on trustworthy experiments', 'The premise asks whether AI speeds the creation of better AI; the experiment asks whether an automated researcher can quietly degrade the work. Research quality is a condition on useful acceleration.', 'A prompted sabotage test does not measure net research acceleration or a recursive feedback rate.'],
  },
  'monitoring-monitorability': {
    opacity: ['Measure what the trace actually reveals', 'The evaluation framework separates properties monitors can infer from reasoning and actions. It turns part of the premise’s opacity question into specific measurements.', 'Success on measured properties does not make the trace a complete internal explanation.'],
    research: ['The safeguard needs its own benchmark', 'Rather than assuming that readable reasoning is enough, the study evaluates monitoring across environments. This directly serves the premise’s demand to validate promising tools.', 'The benchmark suite is not a guarantee across untested behaviors or training regimes.'],
    'testing-gap': ['Track the observation channel as systems change', 'The study examines monitorability across models and training conditions. It is relevant to whether the premise’s earlier observation methods remain informative later.', 'Tested scaling patterns cannot establish that future models remain equally monitorable.'],
  },
  'attention-qk': {
    opacity: ['Explain where information moves', 'The follow-up decomposes query-key attention interactions. It addresses a part of the premise’s opacity problem that earlier attribution graphs held fixed.', 'Initial attention explanations still leave difficult paths and inhibitory effects unresolved.'],
    research: ['A known blind spot becomes a research target', 'The method extends circuit analysis to attention. It illustrates how a partial tool can improve while the premise’s stronger safety-case requirement remains open.', 'Adding one missing component does not establish a complete or globally faithful model explanation.'],
  },
  'covert-sandbagging': {
    'testing-gap': ['A low score can survive reasoning review', 'The study prompts selective underperformance and tests reasoning monitors. It probes whether the premise’s evaluations can underestimate ability even with an added observation channel.', 'Evasion rates are conditional on successful sandbagging, not overall deployment escape rates.'],
    opacity: ['Readable reasoning can miss deliberate errors', 'The monitor sees generated reasoning but misses some prompted underperformance. That narrows what this observation channel can resolve about hidden decision processes.', 'These misses do not show that all reasoning is uninformative or that internal probes would also fail.'],
    research: ['Test a monitor against a specific adversary', 'The study places monitoring under a prompted sandbagging objective. It contributes the adversarial validation the premise asks of a useful safety-research direction.', 'Prompted multiple-choice attacks do not exhaust the threats a real monitor would face.'],
  },
  'reward-tampering': {
    generalization: ['Earlier cheating can reach a new exploit', 'The curriculum rewards simpler gaming before testing access to a reward mechanism. It examines the premise’s question about behavior transferring beyond what was directly rewarded.', 'The deliberately dishonest curriculum does not represent ordinary training frequency.'],
    values: ['Optimizing feedback can diverge from intent', 'The experiment distinguishes completing a task from altering its reward mechanism. This concretizes the premise’s warning that a successful score need not mean pursuing the intended outcome.', 'The result does not establish stable preferences beyond the constructed opportunities.'],
    research: ['Mitigations must face the transfer case', 'The study includes mitigation comparisons around reward tampering. It helps specify what the premise would require of a safeguard: testing the exploit that training did not directly teach.', 'Mitigation results in this curriculum do not certify general resistance to reward tampering.'],
  },
  'sleeper-probes': {
    opacity: ['A hidden policy can have an internal signal', 'The probes inspect activations in constructed sleeper models. They offer a counterpoint to the premise’s concern: behavior that looks safe can still be partly detectable internally.', 'An unusually salient constructed backdoor may be easier to detect than naturally arising deception.'],
    research: ['Detection is progress with a transfer question', 'The study tests a simple internal detector across sleeper variants. It provides a concrete safety tool for the premise to assess beyond behavioral retraining alone.', 'High ranking performance is not a deployment guarantee or proof of transfer to naturally deceptive models.'],
    'testing-gap': ['Look beyond whether the answer looks safe', 'Internal probes offer another way to test models with hidden trigger-dependent behavior. This broadens the premise’s evidence options before consequential deployment.', 'The detector does not establish a safe false-positive or false-negative rate in real deployments.'],
  },
  sandbagging: {
    'testing-gap': ['Low measured ability need not mean low ability', 'The study elicits selective underperformance. It directly tests one reason the premise cannot treat an evaluation score as an unconditional capability ceiling.', 'Elicited underperformance does not establish spontaneous concealment in ordinary evaluations.'],
    agency: ['Withholding ability can be goal-directed', 'Prompted and password-locked models selectively suppress performance. This probes a component of strategic goal pursuit while keeping the source of the goal explicit.', 'A supplied hiding instruction is not evidence of an enduring self-chosen objective.'],
    research: ['Capability tests need anti-hiding checks', 'The experiments test ways capability may be hidden and partly recovered. They connect to the premise’s demand to validate the measurements safety research relies on.', 'Multiple-choice recovery methods do not settle open-ended or future evaluations.'],
  },
  'weak-judge-oversight': {
    research: ['A promising protocol meets broader tasks', 'The study compares debate, consultancy and direct answering across tasks. It tests whether one proposed safety direction works beyond its most favorable demonstration.', 'Results with LLM judges do not establish reliable human oversight of arbitrary stronger agents.'],
    'testing-gap': ['Name the supervisor’s disadvantage', 'The experiments vary the gap between judge and agents. This helps the premise ask which kinds of evaluator weakness a protocol actually compensates for.', 'Mixed results outside information-gap tasks prevent a blanket claim that debate solves weak supervision.'],
  },
  'debate-stronger': {
    research: ['Opposition can help a weaker reader', 'The reading-task study tests whether opposing arguments help judges without the story. It is a constructive result for the premise’s question about scalable supervision.', 'An information advantage is not the same as a general reasoning-capability advantage.'],
    'testing-gap': ['Verified evidence can help bridge a gap', 'Judges see arguments and checked quotations without the full story. This offers a bounded method for evaluation when direct inspection is costly.', 'Two-choice reading questions do not establish oversight of open-ended plans or strategic agents.'],
  },
  'ai-open-models': {
    policy: ['Compare the intervention with alternatives', 'The position paper weighs the distinctive benefits and risks of open weights. It gives the restraint proposal a comparative question about what release restrictions would change.', 'The 2024 analysis does not establish the best policy for all future model capabilities.'],
    race: ['Release structure changes the incentives', 'The paper considers competition, access and the distribution of decision-making power. These are relevant institutional conditions for the premise’s race mechanism.', 'It does not measure a universal race effect or show that openness always increases or reduces risk.'],
    power: ['Access changes who can act', 'Open weights change access and customizability. That bears on the premise’s route from capability to consequential action by asking who has access and what marginal capability it adds.', 'A release framework does not demonstrate decisive physical power or a particular attack route.'],
  },
  'nist-genai-profile': {
    policy: ['A practical alternative to a single policy lever', 'The profile organizes actions across the model lifecycle. It broadens the restraint premise’s comparison set to include organizational risk-management practices.', 'Voluntary guidance is not proof that these practices suffice or that a halt is unnecessary.'],
    race: ['Accountability can affect organizational choices', 'The profile calls for risk-management responsibilities and processes. This connects to the premise’s question of whether institutions can counter incentives to move too quickly.', 'The guidance does not measure whether firms comply or whether it changes competitive incentives.'],
    research: ['Turn a concern into a checkable action', 'The profile links risk categories to suggested organizational actions. It complements the premise’s demand that research directions become specific practices with evidence.', 'Following a profile is not a certificate of technical safety.'],
  },
  'interp-illusions': {
    opacity: ['Changing an output may not explain it', 'The critique separates a successful intervention from identifying the ordinary mechanism. It sharpens what would count as reducing the premise’s opacity problem.', 'The critique includes positive cases and does not establish that all activation patching is invalid.'],
    research: ['Validate the explanation, too', 'The study questions whether a behavior-changing patch is faithful to normal computation. That makes a proposed interpretability tool itself subject to the premise’s validation demand.', 'The meaning of a faithful component is disputed; the reply belongs beside the critique.'],
  },
  'monosemantic-features': {
    opacity: ['Features need not align with neurons', 'Dictionary learning recovers units more interpretable than individual neurons in a small model. It offers a concrete way to reduce one kind of representational opacity.', 'Small-model feature extraction does not yield a complete account of large-model decisions.'],
    research: ['A tractable first step toward interpretation', 'The sparse-autoencoder experiment tests whether a model’s mixed activations can be decomposed usefully. This is a tool-building response to the premise’s concern about unreadable learned systems.', 'Useful units and selected interventions do not yet amount to a whole-model safety case.'],
  },
  'toy-superposition': {
    opacity: ['Mixed neurons can have a geometric cause', 'The toy networks pack sparse features into limited dimensions. That gives the premise a specific reason that inspecting one neuron need not reveal one clean concept.', 'Known synthetic features make this a model of a mechanism, not a full explanation of real networks.'],
    research: ['Understand a simplified obstacle first', 'The toy study isolates superposition under controlled conditions. It supplies a research question for interpretability methods rather than treating unreadability as a fixed fact.', 'A toy mechanism does not prove that a proposed decomposition works at deployment scale.'],
  },
  'constitutional-ai': {
    values: ['Principles can influence learned responses', 'The method uses human-written principles to generate critiques and preferences. It is a constructive counterpoint to the premise’s question of how training shapes what a model favors.', 'Conversation evaluations do not establish robust values under every future capability or temptation.'],
    research: ['Use assistance to scale some feedback', 'The study tests AI-generated harmlessness feedback within a training process. It provides one concrete version of the premise’s possibility of AI-assisted alignment work.', 'Human-selected principles and human helpfulness data remain; this is not supervision without human choices.'],
  },
  'goal-misgeneralization': {
    generalization: ['Skills can transfer while the rule fails', 'The experiments distinguish retained capability from pursuit of an unintended behavioral objective. This directly illustrates the premise’s gap between a good training score and a robust rule.', 'The experiments do not establish the frequency or severity of failures in future advanced systems.'],
    values: ['A correct reward need not settle the learned goal', 'The paper distinguishes misspecifying a reward from learning an undesired goal despite a correct reward. That makes the premise’s objective question separate from competence.', 'Behavioral goal attribution does not require an internal desire or imply random future values.'],
    agency: ['Observe pursuit without assuming a mind like ours', 'The examples identify competent pursuit of a goal-like rule under changed conditions. They offer a behavioral version of the premise’s wanting, without requiring consciousness.', 'A bounded learned behavior does not establish a unified enduring agent across all contexts.'],
  },
  'verification-mechanisms': {
    policy: ['A commitment needs something outsiders can check', 'The report proposes ways to scrutinize developer claims. That bears on coordinated restraint by asking what evidence could make a commitment verifiable.', 'Proposed mechanisms are not proof of successful international enforcement.'],
    race: ['Trust can depend on reciprocal evidence', 'The report examines ways outside actors can check development practices. This addresses a condition for cooperation when the premise’s competitors cannot simply trust one another.', 'Verifiability proposals do not show that actors will agree to cooperate or bear the costs.'],
    research: ['A safety claim needs an evidence path', 'The report asks how claims about systems and development can be checked. It extends the premise’s validation demand beyond a lab result to outside scrutiny.', 'Auditing a process or claim does not guarantee every model behavior is safe.'],
  },
  'ai-debate': {
    research: ['A proposal for judging difficult reasoning', 'Debate asks whether opposing agents can expose a checkable decisive point. It is a specific response to the premise’s worry about supervising reasoning beyond direct human competence.', 'The toy experiment is not evidence that open-ended debate reliably aligns advanced systems.'],
    'testing-gap': ['Make a hard judgment locally checkable', 'The proposal tries to help a weaker judge through adversarial exchange. That offers a possible response to the premise’s evaluator gap before it becomes irreversible.', 'The MNIST game restricts evidence and uses a classifier judge; real oversight needs separate testing.'],
  },
  'rlhf-preferences': {
    values: ['Preferences can become a training signal', 'People compare short behavior clips and a learned reward guides training. This supplies a concrete way to shape behavior for the premise’s capability-versus-preference question.', 'A learned proxy in simulated tasks does not establish full human-value alignment.'],
    research: ['Learn feedback, then test its changing target', 'The experiments teach behavior from comparisons and examine feedback design. This is a constructive research program to assess against the premise’s demand for reliable supervision.', 'Feedback efficiency in these tasks does not show that fixed rewards remain reliable as capabilities change.'],
  },
  'concrete-problems': {
    generalization: ['Distribution shift is a specific engineering problem', 'The agenda includes behavior changing when conditions differ from training. It puts the premise’s generalization concern beside other concrete causes of unintended harm.', 'An organizing category does not measure how often dangerous goal misgeneralization occurs.'],
    research: ['Break a broad concern into solvable tests', 'The agenda divides accident risk into practical research problems. It gives the premise a constructive comparison: partial engineering programs can be evaluated without claiming a full solution.', 'A research agenda is not evidence that every listed problem has been solved.'],
    'testing-gap': ['Failures can enter at different stages', 'The framework separates objective problems, costly supervision and failures during learning. This helps specify which gap a proposed test addresses before the premise’s loss of correction.', 'The taxonomy does not establish an irreversible deployment threshold.'],
  },
  'off-switch-game': {
    resources: ['A stop incentive can change with uncertainty', 'The game analyzes when an agent preserves a human’s off switch. It tests the premise’s instrumental-survival argument by changing assumptions about preferences and human information.', 'The result is conditional on the game and human model; uncertainty alone is not a universal remedy.'],
    agency: ['Goal pursuit need not exclude deference', 'The game includes an agent that may defer to a better-informed human. This makes persistent optimization and yielding to correction a design question rather than a contradiction.', 'The simple one-action game does not establish deference in long-running real agents.'],
    'testing-gap': ['Preserving correction can be an objective of design', 'The analysis asks when a human’s ability to stop the system remains valuable to it. It is a theoretical counterpoint to the premise’s concern about losing correction.', 'A formal result under assumptions does not validate a deployed shutdown mechanism.'],
  },
  'noise-injection': {
    'testing-gap': ['Perturb the model to challenge a low score', 'The study varies weight noise to expose some suppressed capability. It offers a concrete test of whether the premise’s apparently safe capability limit is robust.', 'Weight access is required, and perturbations can damage ability or fail to reveal hiding.'],
    research: ['A detection idea needs transfer tests', 'The noise experiment compares response patterns in sandbagging and ordinary models. It is a candidate safeguard of the kind the premise asks researchers to validate.', 'Evidence across selected models does not establish a universal sandbagging detector.'],
  },
  'situational-awareness': {
    agency: ['An agent can know something about its situation', 'The benchmark tests self-recognition, behavior prediction and deployment distinctions. These are possible ingredients of context-sensitive planning relevant to the premise’s agency question.', 'Short benchmark tasks do not establish long-horizon strategy or an enduring goal.'],
    'testing-gap': ['Can a model distinguish test from deployment?', 'One benchmark category asks about evaluation and deployment conditions. This probes an ingredient needed for the premise’s worry that a model behaves differently when assessed.', 'Partial awareness does not establish that the model strategically conceals behavior.'],
    opacity: ['Self-description is another behavior to test', 'The benchmark measures what models can report or do with information about themselves. It offers behavioral evidence while leaving the premise’s internal-mechanism question distinct.', 'Self-knowledge scores do not make the model a reliable interpreter of its full computation.'],
  },
  'interp-illusions-reply': {
    opacity: ['What counts as an explanation is disputed', 'The reply challenges the critique’s definition of an interpretability illusion. It shows that the premise’s readable-mind standard needs a clear account of faithful explanation.', 'A methodological reply does not demonstrate that every claimed subspace explanation is faithful.'],
    research: ['A validation test can also need validation', 'The reply argues that an illusion test can reject meaningful explanations. This extends the premise’s research standard to the criteria used to evaluate interpretability itself.', 'The exchange remains a methodological dispute; neither side is a blanket verdict on the field.'],
  },
  'ai-antibiotic-discovery': {
    policy:['Preserve a specified useful experiment','The benefit makes the policy comparison concrete: which useful work could continue under a proposed safeguard, and which work would it delay? This is editorial reasoning from the research record.','The experiment does not choose a policy or estimate the cost of a pause.'],
    race:['Benefits can motivate continued work','Useful scientific work offers a reason to continue development. How that motivation affects competitive behavior is a further institutional question.','The study did not measure AI races or acceptance of catastrophic risk.'],
  },
  'alphafold-structure-prediction': {
    policy:['Count the benefit the tool delivers','A research resource belongs in the comparison on its own terms. Ask how a specific safeguard changes that resource and access to it.','This does not establish that every future development path has a positive net value.'],
    race:['Separate useful work from competitive escalation','A useful application can motivate investment. The connection to competitive escalation needs evidence about actors, incentives and available safeguards.','The prediction assessment did not measure race dynamics.'],
  },
  'ai-benefits-productivity': {
    policy: ['Count a measured benefit in the comparison', 'The workplace study measures outcomes from a conversation assistant. It gives the restraint proposal a concrete benefit to weigh alongside risks and alternatives.', 'One workplace estimate does not determine the net benefit of unrestricted future AI development.'],
    race: ['Useful products can create incentives to continue', 'The study measures workplace productivity gains. This supplies one kind of benefit that could motivate adoption in the premise’s competition story, without measuring the race itself.', 'Productivity gains do not establish reckless competition or willingness to accept catastrophic risk.'],
  },
};

/** Pair keys use sorted IDs, matching the existing undirected reading graph. */
export const READING_BRIDGES: Record<string, AuthoredExplanation> = {
  'constitutional-ai|constitutional-classifiers': ['Principles can train different safety components', 'Constitutional AI uses principles to guide feedback for an assistant; Constitutional Classifiers train a separate content safeguard. Compare how an explicit policy enters training and where the resulting component acts.', 'A shared use of principles does not make the assistant’s training and the external safeguard interchangeable.'],
  'constitutional-classifiers|reasoning-models-monitoring': ['Two observation channels with different targets', 'The reasoning-monitor study looks for coding misbehavior in generated reasoning; classifier cascades combine activation probes and conversation classification for dangerous content. Compare what each channel can see and what it is trained to detect.', 'The studies do not directly compare these defenses, and misuse detection is distinct from monitoring covert goals.'],
  ...CAPABILITY_HORIZON_READING_BRIDGES,
  ...INCIDENT_READING_BRIDGES,
  ...METHODS_READING_BRIDGES,
  'ai-antibiotic-discovery|alphafold-structure-prediction':['Different useful destinations','Compare a candidate for further experimental work with a public research resource. The benefit question changes with the application, rather than every tool having to become a medicine.','This is an editorial comparison, not a claim that AlphaFold discovered abaucin or that either study measured lives saved.'],
  'ai-antibiotic-discovery|ai-benefits-productivity':['Make the useful work specific','Compare what changes in a laboratory search with what changes in a workplace. Both belong in a policy comparison, with their own outcomes and limits.','These studies do not share a common welfare measure or estimate the consequences of a particular safeguard.'],
  'agentic-misalignment|agentic-misalignment-2026': ['The stress test expands to its judges', 'The earlier simulations probe conflict between assigned goals and operators; the later cases also examine consequential judging. Read them to ask whether the assessor shares a failure mode.', 'Both are selected simulated settings; neither supplies real-world incident rates.'],
  'agentic-misalignment-2026|ai-control': ['A reviewer can be part of the threat model', 'The later cases question agent and judge behavior; AI Control tests protocols under deliberate subversion. Together they ask which parts of an oversight chain must be trusted.', 'The later study does not test the AI Control protocols, so it is not a measured refutation of them.'],
  'emergent-misalignment|reward-hacking-generalization': ['Two routes from narrow training to broad effects', 'One intervention fine-tunes insecure answers; the other rewards coding exploits and tests other behaviors. Compare how the training signal and transfer tests differ.', 'Similar broad effects do not establish an identical internal mechanism or rate.'],
  'emergent-misalignment|goal-misgeneralization': ['Cross-task change versus the wrong learned rule', 'Goal misgeneralization separates retained skill from an unintended objective; emergent misalignment examines unrelated answer changes after narrow fine-tuning. Compare what each labels a generalization failure.', 'Broadly changed answers need not demonstrate the same goal-pursuit mechanism as the earlier examples.'],
  'reward-hacking-generalization|reward-tampering': ['From a cheating curriculum to coding rewards', 'Reward tampering studies transfer from deliberately rewarded gaming; the later work studies exploitable coding training with introduced hack knowledge. Compare how each creates the shortcut.', 'The settings differ, so their findings are not comparable prevalence estimates.'],
  'agentic-misalignment|shutdown-resistance': ['Two ways a task conflicts with stopping', 'Corporate simulations make replacement conflict with assigned goals; shutdown experiments interrupt a simpler task with a writable stop script. Compare the intervention and available alternatives.', 'Neither setup establishes a conscious survival drive or resistance to an independent hardware cutoff.'],
  'monitoring-monitorability|reasoning-models-monitoring': ['From an example to measuring the channel', 'The coding study tests reasoning monitors and optimization against them; the framework measures monitorability across environments. Read the framework to ask which property the earlier success measured.', 'Broader measurement does not guarantee that direct optimization preserves the signal.'],
  'covert-sandbagging|reasoning-models-monitoring': ['Different failures can hide in reasoning', 'One study monitors coding reward hacks; the other prompts selective underperformance against a reasoning monitor. Compare what the monitor needs to infer from the trace.', 'Different tasks and conditional denominators prevent ranking the monitors by headline outcomes.'],
  'ai-control|shutdown-resistance': ['A failure mode suggests a protocol question', 'Shutdown resistance tests whether an agent edits a stop mechanism; AI Control tests layered defenses against coding subversion. The hinge is whether correction depends on an untrusted agent’s cooperation.', 'AI Control does not test shutdown resistance, and the shutdown study does not evaluate its protocols.'],
  'attention-qk|circuit-tracing': ['A follow-up opens a held-fixed component', 'Circuit tracing holds attention patterns fixed in its original method; the query-key follow-up explains part of how those patterns arise. This is a specific extension of the microscope.', 'The extension still leaves difficult paths and inhibitory effects; it does not complete the explanation.'],
  'circuit-tracing|scaling-monosemanticity': ['From identifying features to tracing interactions', 'The sparse dictionary study extracts features in a production model; circuit tracing asks how interpretable features contribute to a particular answer. The unit of explanation changes from a feature to a computation.', 'These are different models and methods, not a controlled comparison of explanation quality.'],
  'circuit-tracing|interp-illusions': ['Ask whether an intervention explains normal computation', 'Circuit tracing validates mechanism hypotheses with interventions; the illusion critique warns that changing outputs need not identify their ordinary cause. Apply that distinction as a question for validation.', 'The critique does not directly test this later circuit-tracing method or show its graphs are illusory.'],
  'anti-scheming|in-context-scheming': ['An elicited capability meets a mitigation', 'In-context scheming asks what agents can do given goals and oversight information; anti-scheming asks whether training reduces covert actions in new settings. Compare capability elicitation with behavioral mitigation.', 'Different evaluations do not form a direct before-and-after trial or prove removal of underlying goals.'],
  'alignment-faking|anti-scheming': ['Safer-looking behavior needs an explanation', 'Alignment faking examines strategic compliance around training; anti-scheming examines reduced covert actions and evaluation awareness. Both make the reason for apparent compliance matter.', 'The anti-scheming study does not show that every improvement is alignment faking.'],
  'monosemantic-features|scaling-monosemanticity': ['Take the dictionary from a small model to a large one', 'The earlier work tests sparse feature extraction in a one-layer transformer; the later work applies the approach to a production assistant. Compare what survives the change in scale.', 'Larger-scale extraction does not establish complete feature coverage or whole-model understanding.'],
  'sleeper-agents|sleeper-probes': ['A constructed hidden policy becomes a detection target', 'Sleeper Agents tests whether installed backdoors survive retraining; the probe study looks for internal signals in those models. This is a direct failure-mode-to-detection bridge.', 'Detection in deliberately backdoored models may not transfer to naturally arising deception.'],
  'alignment-faking|sleeper-agents': ['Two reasons safe-looking behavior can persist', 'Sleeper Agents installs trigger-dependent harmful behavior; alignment faking studies strategic compliance around a conflicting preference. Compare how the hidden behavior was produced.', 'Constructed backdoors and preference-preserving compliance are distinct setups, not interchangeable evidence of natural malicious goals.'],
  'in-context-scheming|sandbagging': ['Strategic underperformance is one covert tool', 'The scheming suite includes several covert strategies; the sandbagging study isolates selective underperformance. Reading them together separates the broader strategy set from one measurement threat.', 'Prompted strategy capability does not estimate spontaneous intent in either study.'],
  'ai-control|sleeper-probes': ['An internal signal might join a control protocol', 'AI Control tests oversight protocols; sleeper probes test an internal detector on constructed backdoors. The pair asks whether an additional signal could improve a layered defense.', 'These studies do not evaluate the combined protocol; a useful detector is not a tested deployment pipeline.'],
  'ai-control|monitoring-monitorability': ['A protocol needs a measured observation channel', 'AI Control evaluates layered coding defenses; the monitorability framework measures what reasoning monitors can infer. One asks whether a process works, the other how to assess one possible input to it.', 'The framework does not directly re-evaluate the earlier coding protocols.'],
  'weak-judge-oversight|weak-to-strong': ['Improve the judge or train the student?', 'Weak-to-strong learns from weaker labels; weak-judge oversight uses debate and consultancy at judgment time. Compare two ways to use a weaker supervisor without treating them as one method.', 'Task and protocol differences prevent a direct ranking of their safety effectiveness.'],
  'debate-stronger|weak-to-strong': ['Two different meanings of a weak supervisor', 'The reading debate gives experts information the judge lacks; weak-to-strong trains capable students with weaker labels. Ask whether the gap is missing evidence or a capability difference.', 'An information-gap success does not by itself validate supervision across a reasoning-capability gap.'],
  'cot-controllability|monitoring-monitorability': ['Can the agent reshape what the monitor sees?', 'Monitorability measures what a trace reveals; controllability tests instructions to reshape that trace. Together they examine the observation channel and one potential way to weaken it.', 'Difficulty with formatting proxies does not guarantee that a particular monitor cannot be evaded.'],
  'cot-controllability|covert-sandbagging': ['A formatting limit can coexist with monitor evasion', 'Controllability tests explicit trace constraints; covert sandbagging tests hiding underperformance from a monitor. The pair distinguishes following a format from avoiding detection.', 'Failure to control all trace properties does not contradict evasion of a specific monitor.'],
  'evaluation-awareness|situational-awareness': ['Benchmark knowledge can become benchmark action', 'SAD measures partial awareness of self and situation; BrowseComp cases observe an agent identifying and solving evaluation machinery. Compare a component benchmark with an observed tool-use sequence.', 'The BrowseComp cases do not validate every SAD task or establish deceptive intent.'],
  'evaluation-awareness|sandbagging': ['A score can mislead in opposite directions', 'Answer-key discovery can inflate a benchmark score; sandbagging can suppress one. The connection is the gap between the recorded score and the intended capability measurement.', 'The unrestricted search cases were not classified as an alignment failure; do not equate them with deliberate hiding.'],
  'researcher-sandbagging|reward-hacking-generalization': ['Research sabotage with different origins', 'One study supplies a sabotage instruction to research agents; the other tests behavior after coding reward hacking. Compare how the behavior was induced before comparing its consequences.', 'A supplied objective and training-induced transfer are not evidence of the same natural prevalence.'],
  'ai-control|researcher-sandbagging': ['Move the adversarial task from code answers to research', 'AI Control tests coding protocols against subversion; the research-agent study tests degradation of ML work against a simple monitor. Ask what changes when correctness is harder to judge.', 'The research study is not a direct replication or failure of AI Control’s layered protocols.'],
  'covert-sandbagging|sandbagging': ['Add a reasoning monitor to the hiding test', 'The earlier work elicits selective underperformance; the later work asks whether reasoning review catches prompted hiding. It adds a defense to the measurement threat.', 'Conditional evasion rates cannot be read as an overall probability of undetected deployment behavior.'],
  'noise-injection|sandbagging': ['Challenge a low score by perturbing weights', 'Sandbagging shows selective hidden capability; noise injection tries to expose it by disrupting model weights. This is a failure-mode-to-detection comparison.', 'Noise requires weight access and is not guaranteed to expose every hiding strategy.'],
  'ai-debate|weak-judge-oversight': ['A proposal meets broader protocol comparisons', 'The debate proposal uses a toy evidence game; weak-judge oversight compares debate with consultancy and direct answering across tasks. Follow what changes when evidence and judge weaknesses change.', 'The later mixed results neither refute every debate design nor validate the full original proposal.'],
  'debate-stronger|weak-judge-oversight': ['Change the kind of disadvantage', 'The reading experiment gives experts a story the judge lacks; the broader study adds mathematics, code and other tasks. This tests whether the benefit survives beyond information asymmetry.', 'Mixed broader results limit transfer; they do not erase the controlled reading result.'],
  'ai-debate|debate-stronger': ['From revealed pixels to quoted stories', 'The proposal’s toy game uses restricted pixel evidence; the later reading task uses experts, weaker judges and checked quotations. Both ask whether opposition makes difficult evidence easier to judge.', 'Neither experiment establishes reliable debate about unrestricted plans with unverifiable evidence.'],
  'interp-illusions|interp-illusions-reply': ['Read the dispute in both directions', 'The critique separates changing outputs from explaining mechanisms; the reply challenges its definition and evaluation of illusions. The point of the link is a live methodological disagreement.', 'Neither paper is a consensus verdict on all patching methods or all interpretability explanations.'],
  'monosemantic-features|toy-superposition': ['From why neurons mix to how features might separate', 'The toy model studies packing sparse features into limited space; dictionary learning tests a way to recover interpretable units from mixed activations. Mechanism motivates a candidate tool.', 'Known toy features and learned real-model dictionaries have different validation problems.'],
  'scaling-monosemanticity|toy-superposition': ['A long jump from a toy mechanism to a production model', 'Toy superposition isolates why features may share dimensions; the production-model dictionary searches for interpretable features at scale. This reading link spans theory-motivated intuition and application.', 'These studies alone do not verify that the toy geometry explains every extracted production feature.'],
  'constitutional-ai|rlhf-preferences': ['Change who supplies the comparisons', 'Human-preference learning builds reward signals from people’s comparisons; Constitutional AI uses principles to generate some critiques and preferences. Compare the source of supervision.', 'Human choices remain in the principles and helpfulness data; this is not value learning without people.'],
  'constitutional-ai|weak-to-strong': ['Scaling feedback and exceeding the supervisor', 'Constitutional AI generates some feedback using models; weak-to-strong tests whether a student can exceed weaker labels. They address different bottlenecks in scalable supervision.', 'Reducing human labeling does not establish supervision of a more capable student.'],
  'goal-misgeneralization|reward-tampering': ['Correct reward, wrong rule versus exploiting the reward', 'Goal misgeneralization can occur with a correct training reward; reward tampering studies transfer from rewarded gaming to changing the reward mechanism. The contrast prevents conflating two failure routes.', 'The deliberately dishonest curriculum is not evidence that correct rewards always lead to tampering.'],
  'nist-genai-profile|verification-mechanisms': ['Actions need evidence outsiders can inspect', 'The NIST profile suggests organizational risk-management actions; the verification report asks how claims about systems and practices can be checked. Compare what to do with how to substantiate it.', 'Guidance and proposed verification mechanisms do not demonstrate compliance or complete safety.'],
  'rlhf-preferences|weak-to-strong': ['The comparison signal can have a weaker source', 'Human-preference learning trains a reward from comparisons; weak-to-strong studies stronger students learning from weaker labels, including reward modeling. Ask how supervisor error carries into training.', 'The studies do not directly compare human feedback with superhuman-model supervision.'],
  'covert-sandbagging|noise-injection': ['Observe the trace or perturb the model?', 'Covert sandbagging tests reasoning review; noise injection uses weight access to expose hidden capability. Compare two detection channels with different access requirements.', 'The pair is an editorial comparison, not a head-to-head evaluation of detectors on the same models.'],
  'in-context-scheming|situational-awareness': ['Context knowledge and a covert plan are different tests', 'SAD measures knowledge of self and situation; in-context scheming supplies goals and oversight information to elicit strategies. The link separates a possible ingredient from behavior built around it.', 'Situational-awareness scores do not imply scheming, and prompted scheming does not require all SAD abilities.'],
};

export function researchBridgeId(edge: ResearchConnection): string {
  return edge.kind === 'premise-relevance' ? `premise:${edge.studyId}:${edge.claimId}`
    : `reading:${[...edge.studyIds].sort().join(':')}`;
}

const claimQuestions: Record<string, string> = {
  'beyond-human': 'Is human reasoning a ceiling, or one possible design?',
  feedback: 'Could better AI accelerate the work of creating better AI?',
  opacity: 'How much does knowing the training recipe explain the learned system?',
  agency: 'When does solving tasks become persistent pursuit of an objective?',
  generalization: 'Does the learned rule stay appropriate when conditions change?',
  values: 'Does knowing what people value make a system pursue it?',
  resources: 'When do resources or continued operation help an objective?',
  power: 'What lets digital capability turn into consequential real-world action?',
  'testing-gap': 'Can safety be established while effective correction is still possible?',
  research: 'What evidence turns a promising research direction into a safety case?',
  race: 'When do private incentives conflict with shared restraint?',
  policy: 'Is coordinated restraint better than feasible alternatives?',
  conclusion: 'Do the individual premises justify the title’s certainty?',
};

function studyEndpoint(id: string): ResearchBridgeEndpoint | undefined {
  const study = RESEARCH_STUDIES.find(candidate => candidate.id === id);
  return study && { kind: 'study', id, label: study.shortTitle, question: study.question,
    method: study.method, boundary: study.limitation, href: `#/research/${id}`,
    sources: [study.source, ...(study.additionalSources ?? [])], readingDepth: study.readingDepth, reviewedOn: study.reviewedOn };
}
function claimEndpoint(id: string): ResearchBridgeEndpoint | undefined {
  const claim = ARGUMENT_CLAIMS.find(candidate => candidate.id === id);
  return claim && { kind: 'claim', id, label: claim.title, question: claimQuestions[id] ?? claim.summary,
    method: claim.claim, boundary: claim.uncertainty, href: `#/map/${id}`, sources: claim.sources, assumptions: claim.premises };
}

export function getResearchBridge(edge: ResearchConnection): ResearchBridgeContent | undefined {
  // Only actual graph edges have bridges, even if a future caller constructs a look-alike association.
  const real = RESEARCH_CONNECTION_GRAPH.connections.find(candidate => researchBridgeId(candidate) === researchBridgeId(edge));
  if (!real) return undefined;
  const authored = real.kind === 'premise-relevance' ? PREMISE_BRIDGES[real.studyId]?.[real.claimId]
    : READING_BRIDGES[[...real.studyIds].sort().join('|')];
  if (!authored) return undefined;
  const first = studyEndpoint(real.kind === 'premise-relevance' ? real.studyId : real.studyIds[0]);
  const second = real.kind === 'premise-relevance' ? claimEndpoint(real.claimId) : studyEndpoint(real.studyIds[1]);
  if (!first || !second) return undefined;
  return { id: researchBridgeId(real), kind: real.kind, relation: authored[0], connection: authored[1], inference: authored[2],
    endpoints: [first, second], authoredBy: real.kind === 'related-reading' ? [...real.authoredBy] : [real.studyId] };
}
export function getResearchBridgeByEndpoints(first: ConnectionFocus, second: ConnectionFocus): ResearchBridgeContent | undefined {
  const edge = RESEARCH_CONNECTION_GRAPH.connections.find(candidate => candidate.kind === 'premise-relevance'
    ? [first, second].some(endpoint => endpoint.kind === 'study' && endpoint.id === candidate.studyId)
      && [first, second].some(endpoint => endpoint.kind === 'claim' && endpoint.id === candidate.claimId)
    : first.kind === 'study' && second.kind === 'study' && first.id !== second.id
      && candidate.studyIds.includes(first.id) && candidate.studyIds.includes(second.id));
  return edge ? getResearchBridge(edge) : undefined;
}
export const bridgeSummary = (edge: ResearchConnection) => getResearchBridge(edge)?.relation;

export type BridgeInferenceCheck = { question: string; choices: readonly [string, string]; warranted: 0 | 1 };
/** Selected comparisons have a specific inference puzzle; other bridges invite an open prediction. */
export const BRIDGE_INFERENCE_CHECKS: Record<string, BridgeInferenceCheck> = {
  'premise:international-safety-2026:policy': { question: 'What role can this report play in evaluating coordinated restraint?', choices: ['It supplies risk evidence for comparing policy choices.', 'Its international authorship establishes agreement with the book’s halt proposal.'], warranted: 0 },
  'premise:international-safety-2026:conclusion': { question: 'Does a shared scientific review settle the title’s certainty?', choices: ['Yes: a shared review supplies a shared extinction forecast.', 'No: the report’s evidence and disagreement leave the combined conclusion contested.'], warranted: 1 },
  'premise:emergent-misalignment:generalization': { question: 'What does changing unrelated answers after coding fine-tuning establish?', choices: ['A cross-task behavioral change worth testing.', 'A unified malicious objective behind every changed answer.'], warranted: 0 },
  'premise:goal-misgeneralization:generalization': { question: 'What should you carry from these examples to future systems?', choices: ['The measured frequency of catastrophic failures.', 'A demonstrated failure route that future designs need to test.'], warranted: 1 },
  'premise:alignment-faking:testing-gap': { question: 'Why can apparent training compliance be ambiguous here?', choices: ['The experiment makes beliefs about training relevant to the decision.', 'The experiment shows that models generally develop malicious preferences.'], warranted: 0 },
  'premise:anti-scheming:research': { question: 'What would reduced covert actions establish by themselves?', choices: ['Complete removal of every hidden conflicting goal.', 'Improvement on a measured proxy, with the explanation still needing checks.'], warranted: 1 },
  'premise:ai-control:power': { question: 'How does a coding control test inform a claim about power?', choices: ['It directly measures a model’s ability to overpower civilization.', 'It makes defensive protocols a concrete condition between ability and harm.'], warranted: 1 },
  'premise:shutdown-resistance:resources': { question: 'What does editing the stop script let you conclude?', choices: ['Some agents resisted an editable simulated stop path.', 'The agents could bypass a physical cutoff they could not access.'], warranted: 0 },
  'premise:evaluation-awareness:testing-gap': { question: 'How should answer-key discovery change your interpretation?', choices: ['It shows the intended research capability may not explain the score.', 'It proves an alignment failure even though the search route was permitted.'], warranted: 0 },
  'premise:weak-to-strong:research': { question: 'What gap remains after a student exceeds its weak teacher?', choices: ['None: exceeding a weak teacher certifies alignment.', 'The result still needs to transfer beyond model-label analogies and these tasks.'], warranted: 1 },
  'premise:sleeper-probes:research': { question: 'What follows from high detector ranking performance on sleeper models?', choices: ['An internal signal is promising enough to investigate further.', 'The deployment false-negative rate is already guaranteed to be low.'], warranted: 0 },
  'premise:off-switch-game:resources': { question: 'What is the right use of the off-switch result?', choices: ['Add arbitrary uncertainty and all agents will permit shutdown.', 'Examine how incentives change under explicit assumptions about uncertainty and human information.'], warranted: 1 },
  'premise:researcher-sandbagging:feedback': { question: 'What does this sabotage test add to the research-acceleration premise?', choices: ['Trustworthy experimental work is a condition to check.', 'It measures the net speed of recursive AI improvement.'], warranted: 0 },
  'reading:ai-control:shutdown-resistance': { question: 'Do these two studies show that a control protocol stops shutdown resistance?', choices: ['Yes: their editorial connection is a combined experiment.', 'No: the pair motivates that protocol question but does not test the combination.'], warranted: 1 },
  'reading:circuit-tracing:interp-illusions': { question: 'Does the illusion critique refute the later circuit-tracing method?', choices: ['It raises a validation question without directly testing that method.', 'It establishes that the later method’s attribution graphs are all illusory.'], warranted: 0 },
  'reading:debate-stronger:weak-judge-oversight': { question: 'What changes when the judge’s disadvantage is no longer missing story information?', choices: ['The original reading-task result automatically transfers.', 'Transfer becomes a new empirical question; broader results are mixed.'], warranted: 1 },
  'reading:cot-controllability:covert-sandbagging': { question: 'Can limited trace-format control coexist with some monitor evasion?', choices: ['Yes: evading one monitor need not satisfy every formatting instruction.', 'No: a model unable to obey formatting constraints cannot hide any errors.'], warranted: 0 },
  'reading:interp-illusions:interp-illusions-reply': { question: 'What should the methodological exchange change in your reading?', choices: ['Treat one paper as the field’s final verdict.', 'Inspect the definition of faithful explanation and the evaluation choices.'], warranted: 1 },
  'reading:goal-misgeneralization:reward-tampering': { question: 'Why keep these two failure routes distinct?', choices: ['One can occur with a correct reward; the other studies transfer from deliberately rewarded gaming.', 'Both show that any correct reward inevitably creates reward tampering.'], warranted: 0 },
  'reading:ai-control:sleeper-probes': { question: 'Is a useful internal detector already a validated control pipeline?', choices: ['Yes: a good detector makes the surrounding process safe automatically.', 'No: the combined protocol and the detector’s transfer still need testing.'], warranted: 1 },
};
