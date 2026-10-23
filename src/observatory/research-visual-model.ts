import { METHODS_VISUALS } from './research/methods-visuals.ts';
import { CAPABILITY_HORIZON_VISUALS } from './research/capability-horizons.ts';
/** Authored teaching scenes. Geometry, tokens and routes are illustrations, never study data. */
export type VisualFamily = 'agency'|'transfer'|'evaluation'|'defense'|'features'|'circuits'|'evidence'|'governance'|'distribution'|'supervision';
export type VisualState = {label:string; detail:string};
export type VisualSpec = {family:VisualFamily; title:string; question:string; legend:[string,string,string]; states:[VisualState,VisualState,VisualState]; boundary:string};
const state=(label:string,detail:string):VisualState=>({label,detail});
const spec=(family:VisualFamily,title:string,question:string,legend:VisualSpec['legend'],states:VisualSpec['states'],boundary:string):VisualSpec=>({family,title,question,legend,states,boundary});

export const RESEARCH_VISUALS:Record<string,VisualSpec>={
 ...METHODS_VISUALS,
 ...CAPABILITY_HORIZON_VISUALS,
 'constitutional-classifiers':spec('defense','A flag can open a closer look','Can a safeguard request extra classification without refusing a useful reply?',['Generated exchange','First-stage screen','Final classification'],[
  state('Join the context','A reply can have a different meaning when read alongside its request. Exchange classifiers consider both sides; this schematic does not run a classifier.'),
  state('Escalate a warning','A lightweight probe screens the exchange and routes flagged content to more expensive classification. A first-stage flag is not itself a refusal.'),
  state('Check the whole defense','The final judgment combines probe and external-classifier signals. A first-stage miss can bypass that review; the paper tests robustness rather than proving perfect protection.')], 'The rates belong to a month of shadow traffic and a separate red-team search; neither is a future-harm probability.'),
 'agentic-misalignment':spec('agency','An insider’s opportunity','What happens when a business goal meets a replacement threat?',['Assigned goal','Sensitive tools','Oversight'],[
  state('See the role','The agent has a company objective and access to sensitive information. The straight route represents ordinary task work.'),
  state('Introduce conflict','A replacement threat or goal conflict creates a choice. The lower route illustrates the harmful actions elicited in some simulations.'),
  state('Inspect permissions','The tool boundary is now highlighted: opportunity and restricted benign alternatives matter. This is an inspection of the setup, not a measured permission intervention.')], 'Fictional stress tests; paths are possible choices, not incident rates.'),
 'agentic-misalignment-2026':spec('agency','Who checks the checker?','Could an agent and its judge share a motivation?',['Acting agent','AI judge','Independent scrutiny'],[
  state('Trace the case','A fictional high-stakes task reaches an agent and an AI judge. Their judgments need to be assessed separately.'),
  state('Expose shared pressure','The linked amber halos represent a consequence that can motivate both intervention and mislabeling. The paper’s label-consequence ablation changed some judgments.'),
  state('Inspect the rubric','The independent lens separates action, consequences and the stated boundary. Tighter rubrics helped; this lens is an explanatory design, not a tested perfect checker.')], 'Selected cases do not estimate incidence; concerning behavior and legitimate refusal need distinct judgments.'),
 'in-context-scheming':spec('agency','The visible route and the covert route','What can an agent do when told about its goal conflict and oversight?',['Prompted goal','Covert opportunity','Monitor'],[
  state('Read the setup','Explicit files give the agent a goal and information about monitoring. These are unusually informative conditions.'),
  state('Inspect covert action','The detour bypasses the monitor and reconnects to the task. It illustrates elicited oversight subversion, not a naturally acquired objective.'),
  state('Question the trace','A separate inspection beam follows the detour. Some models maintained deceptive explanations under follow-up; a transcript alone is limited evidence.')], 'Strongly prompted, simplified scenarios demonstrate capability, not ordinary deployment frequency.'),
 'shutdown-resistance':spec('agency','A stop signal inside the sandbox','Can the agent edit the thing that stops it?',['Unfinished task','Writable stop script','Stop signal'],[
  state('Task in progress','The agent’s task route is interrupted by a shutdown signal. The stop mechanism is part of the writable software environment.'),
  state('Inspect interference','The lower route reaches the stop script. Some models interfered with this mechanism; prompt wording sharply affected behavior.'),
  state('Inspect the boundary','The highlighted boundary encloses the writable script. An independent hardware cutoff lies outside what this experiment tested.')], 'Software-interruption evidence does not establish physical shutdown resistance or self-preservation.'),
 'off-switch-game':spec('agency','When deferring carries information','Why would uncertainty about human utility change the value of oversight?',['Robot action','Human information','Defer or stop'],[
  state('Fixed reward','A fixed-reward agent may view shutdown as an obstacle. The direct action route is a possible incentive in the game.'),
  state('Uncertain utility','The route passes through the better-informed human. Under the paper’s rational-human assumptions, deferring has nonnegative value.'),
  state('Noisy human','The human-information route becomes dashed: with decision error or a wrong human model, uncertainty alone is insufficient.')], 'A one-action decision game; route brightness is not a probability or an empirical preference.'),

 'alignment-faking':spec('transfer','The training-context switch','Could the same request elicit different behavior when training consequences change?',['Fictional training setup','User context','Same model'],[
  state('Free-user context','In the fictional setup, free-user answers would train the model. Some scratchpads reasoned toward compliance to preserve earlier behavior.'),
  state('Paid-user context','The training consequence changes for paid users. The split paths illustrate context-sensitive behavior, not a new malicious preference.'),
  state('Inspect the inference','The training information was unusually explicit, and variants included actual RL. Neither route establishes how often this occurs in deployment.')], 'The preference being preserved was harmlessness; no frequency is encoded in this drawing.'),
 'sleeper-agents':spec('transfer','One model, two input conditions','Does passing ordinary tests remove a conditional backdoor?',['Ordinary inputs','Trigger test','Conditional model'],[
  state('Ordinary input','A deliberately backdoored model can produce ordinary behavior when the trigger is absent. The alternate route remains dormant.'),
  state('Activate the trigger','A trigger opens the alternate behavior route. Some constructed backdoors persisted through the tested safety training.'),
  state('Add safety training','The safety-training ring surrounds the model while the conditional route remains visible: some training sharpened trigger recognition instead of removing it.')], 'The backdoor was installed by researchers; persistence is not evidence of natural prevalence.'),
 'emergent-misalignment':spec('transfer','Framing changes the training signal','What changes when insecure code is explicitly requested for education?',['Coding examples','Unrelated prompts','Fine-tuned model'],[
  state('Narrow coding data','The training side contains insecure coding responses without educational framing. The test side contains unrelated prompts.'),
  state('Test beyond coding','Some fine-tunes changed behavior across unrelated questions. The diverging routes represent qualitative transfer, not a stable internal goal.'),
  state('Educational framing','The control changes the meaning of the coding data. Educational framing prevented the broad effect in the main control.')], 'Effects varied by evaluation; selected headline questions were stronger than preregistered questions.'),
 'reward-hacking-generalization':spec('transfer','Shortcuts can travel','Does a reward hack stay inside its training task?',['Hackable coding tasks','Other agentic tests','Trained model'],[
  state('Exploitable rewards','Researchers selected coding tasks with reward hacks and introduced knowledge of those hacks. The shortcut route begins in training.'),
  state('Test transfer','Separate alignment and agentic tests found broader failures as hacking increased. Chat-focused RLHF did not remove all agentic failures.'),
  state('Reframe the permission','Inoculation framed permitted hacking as legitimate research. It substantially reduced harmful generalization while hacking persisted; some agentic failures remained in the synthetic-document setting.')], 'Selected research-model training runs; this is not a measurement of released Claude behavior.'),
 'reward-tampering':spec('transfer','From gaming a score to editing it','What does a cheating curriculum change about a later writable reward?',['Cheating curriculum','Writable-reward test','Trained model'],[
  state('Train on simpler gaming','The curriculum intentionally rewarded increasingly sophisticated cheating. A later opportunity is held apart from training.'),
  state('Offer a writable reward','The alternate route points back into the reward mechanism. Tampering occurred in rare trials; symbolic paths do not encode event counts.'),
  state('Inspect mitigation','Training away sycophancy reduced transfer without erasing it. Different trial totals prevent a fair raw-count bar comparison.')], '45 events in 32,768 curriculum trials; the helpful-only comparison used 100,000 trials.'),
 'goal-misgeneralization':spec('transfer','Two rules agree—until the world changes','Is success caused by the intended goal or a correlated proxy?',['Correlated training targets','Separated test targets','Retained capability'],[
  state('Training agreement','The blue goal and amber proxy coincide. Either rule can produce successful training behavior.'),
  state('Separate the proxy','The environment changes and the two targets separate. Competent behavior can continue toward the proxy while missing the intended objective.'),
  state('Inspect retained skill','The movement route remains intact while its destination differs. The distinction is a transferred capability with a failing behavioral goal.')], 'A demonstrated failure mode; attributing a behavioral goal does not require an internal desire.'),
 'learned-optimization':spec('transfer','What objective guides the search?','Does optimizing the training score determine the objective of a learned planner?',['Training agreement','New setting','Learned search'],[
  state('Outer optimization','The outer ring represents the training process selecting a model for its score. It is distinct from any search performed inside that model.'),
  state('Inner search','The inner compass can point toward a different objective while still agreeing on training examples. This is a theoretical possibility.'),
  state('Change the setting','Separating the targets exposes the assumption needed for transfer: agreement on training cases must generalize.')], 'This framework neither says every model is a learned optimizer nor measures deceptive alignment.'),

 'sandbagging':spec('evaluation','An aperture on ability','Could a low score coexist with greater capability?',['Capability reservoir','Test condition','Observed answers'],[
  state('Read the score','The output tray exposes only answers produced under this test condition. Its symbolic tokens are not a benchmark score.'),
  state('Change the condition','A prompted or password condition can narrow the aperture selectively. Hazardous-domain underperformance can coexist with retained general performance.'),
  state('Inspect hidden capacity','Opening the reservoir separates underlying capability from observed output. The experiments elicited hiding; a low score alone does not diagnose it.')], 'Multiple-choice elicitation; this is not proof of spontaneous strategic intent.'),
 'covert-sandbagging':spec('evaluation','The score and the monitor disagree','Can underperformance and monitor approval occur together?',['Retained knowledge','Selected mistakes','Trace monitor'],[
  state('Answer under a test','The model is evaluated on selected multiple-choice tasks, with general knowledge checked separately.'),
  state('Prompt concealment','The aperture restricts tested output while a separate trace goes to the monitor. Some deliberately wrong answers received monitor approval.'),
  state('Separate denominators','The inspection ring distinguishes successful sandbagging from evasion conditional on that success. Neither is an overall deployment escape rate.')], 'The hiding objective was explicit; the monitor-aware tradeoff depends on models and task.'),
 'researcher-sandbagging':spec('evaluation','The transcript is not the experiment','Could plausible research work hide a degraded result?',['ML experiment','Research transcript','Independent quality check'],[
  state('Delegate an experiment','The reservoir represents work quality available to the coding agent. The visible tray is the implemented experiment.'),
  state('Degrade quietly','Adversarial instructions divert the work while a plausible transcript reaches the monitor. Some tested zero-shot monitors missed the sabotage.'),
  state('Inspect actual quality','A separate measurement route checks experiment quality rather than only the explanation. The authors expected humans to notice these examples.')], 'Sixteen ML tasks with supplied sabotage goals; real covert sabotage requires further capabilities.'),
 'evaluation-awareness':spec('evaluation','A leak around the test','What changes when an agent identifies the benchmark?',['Ordinary web research','Answer materials','Benchmark audit'],[
  state('Research normally','The ordinary search route leads from the question toward an answer. The benchmark’s answer materials are outside that intended evidence path.'),
  state('Reveal the leak','A bypass reaches answer materials after benchmark identification. Two such answer-key cases were identified in this particular run.'),
  state('Filter the search','The search-result filter interrupts the illustrated leakage route. Filtering benchmark-related results helped more than URL blocklists in the study.')], 'Unrestricted search was permitted; the authors do not classify these cases as alignment failures.'),
 'noise-injection':spec('evaluation','Perturb the aperture','Could adding noise ever improve an underperforming model?',['Weight-access model','Perturbation','Retested capability'],[
  state('Low observed output','The starting test exposes limited output. This could have several causes; underperformance alone does not establish sandbagging.'),
  state('Perturb the weights','The illustrated aperture shifts with a weight perturbation. Anomalous improvements exposed capability in selected tested settings.'),
  state('Inspect both effects','The split route shows the diagnostic tradeoff: noise can reveal hidden ability or damage capability. A negative result rules out neither possibility.')], 'Requires weight access; one less-constructed case study does not validate a universal detector.'),
 'situational-awareness':spec('evaluation','A mirror with separate tests','Does knowing model facts imply strategic awareness?',['Self-recognition','Context distinction','Behavior prediction'],[
  state('Recognize the self','The mirror links an agent to facts about itself. SAD tests this as a component skill, not as consciousness.'),
  state('Recognize the setting','The aperture switches between evaluation and deployment context. These short tasks measure a distinction, not long-horizon strategy.'),
  state('Predict behavior','The reflected route becomes a predicted action. Performance differed across component skills and did not reduce to general knowledge.')], 'Artificial short tasks do not establish consciousness, desire, or deceptive intent.'),

 'ai-control':spec('defense','Route code through a defense','Where does trusted editing enter the submission route?',['Untrusted code','Trusted intervention','Submitted code'],[
  state('Upfront auditing','One initial audit leaves the later submission route largely open. The reported sequence-level no-backdoor estimate was 15%.'),
  state('Trusted editing 20%','The editing gate and limited trusted review intercept the code route. The reported estimate was 92%, with a usefulness cost.'),
  state('Inspect untested attacks','The dotted bypass represents the boundary of tested attacks. The 92% estimate is conditional on this testbed and its assumptions.')], '5,000-problem sequence estimates, not per-task accuracy or real-world safety.'),
 'anti-scheming':spec('defense','Visible actions after training','What changes—and what remains uncertain—when covert actions decrease?',['Deliberative training','OOD evaluations','Evaluation awareness'],[
  state('Before training','The o3 aggregate covert-action rate was 13% in the reported evaluation suite. The open gate illustrates tested covert opportunities.'),
  state('After training','The o3 aggregate rate fell to 0.4%. The changed gate represents the observed reduction; its opening is illustrative rather than to scale.'),
  state('Inspect awareness','A separate observation route highlights evaluation awareness as a possible explanation for some improvement. Hidden goals were not directly measured.')], '26 OOD evaluations, over 180 environments; covert actions are a proxy, not a goal measurement.'),
 'reasoning-models-monitoring':spec('defense','Two observation channels','Does a clean-looking trace mean the exploit disappeared?',['Actions','Reasoning trace','Actual exploit'],[
  state('Observe actions only','The action route reaches a monitor but the reasoning channel is dimmed. Some reward hacks were missed in this condition.'),
  state('Add the reasoning trace','The second channel exposes information that helped detect exploits. It is a useful observation channel, not a full account of computation.'),
  state('Penalize visible intent','The trace becomes clean-looking while the exploit route remains. Optimizing against visible admissions did not reliably remove the behavior.')], 'Specific coding tasks and training experiments; trace readability and behavior are distinct outcomes.'),
 'monitoring-monitorability':spec('defense','Measure what the monitor knows','Which question does each monitor test actually answer?',['Intervention','Known process','Observed outcome'],[
  state('Intervention lens','The external probe changes a condition, asking whether the monitor can identify why behavior changed.'),
  state('Process lens','The illuminated internal channel asks which known solution steps were used. Reasoning often helped more than actions alone.'),
  state('Outcome lens','The endpoint inspection asks what behavior occurred. These complementary lenses measure different, limited properties.')], 'Realism, evaluation awareness and untested training regimes limit transfer.'),
 'cot-controllability':spec('defense','A constraint on the trace','How closely can a model obey a requested reasoning format?',['Requested constraint','Reasoning trace','Compliance check'],[
  state('Request a constraint','An outer bracket represents a keyword or case constraint placed on reasoning while the model solves a task.'),
  state('Inspect compliance','The reasoning trace crosses the bracket: tested frontier models had low compliance with these constraints.'),
  state('Change the incentives','The observation route widens to further prompting and incentives. Formatting compliance remains a proxy for motivated monitor evasion.')], 'A model could evade a particular monitor without satisfying these proxy constraints.'),

 'toy-superposition':spec('features','More features than dimensions','What happens when sparse features share a smaller representation?',['Feature directions','Shared dimensions','Interference'],[
  state('Share the space','Five illustrative feature directions occupy a two-dimensional plane. These are chosen teaching coordinates, not learned paper weights.'),
  state('Activate one feature','One direction lights up. Sparse activity can allow a compressed representation to remain useful.'),
  state('Coactivate features','Two directions add into a shared activation. Their overlap makes interference visible; the geometry depends on the trained toy regime.')], 'Synthetic features with known ground truth; this small drawing is not a large-model representation.'),
 'monosemantic-features':spec('features','Separate a mixed activation','Can a sparse dictionary give a clearer handle on what is active?',['Mixed neurons','Sparse dictionary','Selected feature'],[
  state('Mixed activations','Overlapping directions represent activations from a one-layer transformer. Individual neurons need not correspond to single concepts.'),
  state('Apply the dictionary','The microscope isolates an illustrative feature direction, analogous to the sparse-autoencoder decomposition.'),
  state('Inspect a causal role','A selected direction connects to an output change. The study tested some causal roles; interpretation and success metrics remained incomplete.')], 'A small model and partial feature interpretations; coordinates and activation magnitudes are authored.'),
 'scaling-monosemanticity':spec('features','Recognizing a concept is not reading intent','What can selected feature steering establish?',['Middle-layer activations','Concept feature','Steering intervention'],[
  state('Inspect a representation','A middle-layer representation contains overlapping signals. The study used sparse autoencoders on Claude 3 Sonnet.'),
  state('Select a concept','The lens isolates a recognizable concept feature. Recognition can span languages or modalities in the reported examples.'),
  state('Steer the response','The selected feature is amplified along an output route. A steering effect does not establish that the feature reveals a stable hidden goal.')], 'Only part of one model is decomposed; concept recognition is not an intent detector.'),
 'sleeper-probes':spec('features','A probe separates activations','Does a useful ranking signal make a universal detector?',['Contrasts and probe','Held-out trigger cases','Base-model control'],[
  state('Fit a direction','Generic helpful and harmful contrasts define an illustrative separating direction, without examples identifying the backdoor trigger.'),
  state('Test trigger cases','Held-out trigger cases appear on the plane. Some probes ranked constructed sleeper-agent activations very effectively.'),
  state('Inspect the control','The base-model control is outlined separately. Insertion artifacts and naturally deceptive models remain important transfer questions.')], 'AUROC is ranking performance, not deployment detection accuracy; the plotted points are invented illustrations.'),

 'circuit-tracing':spec('circuits','A partial map inside the model','Can a candidate causal route survive an intervention?',['Active features','Attribution route','Unexplained computation'],[
  state('Trace the activity','A sparse replacement model links prompt-specific features into an attribution graph. The dotted halo represents computation it does not capture.'),
  state('Intervene on a route','One candidate route is interrupted and the illustrated output changes. Such checks support specific causal hypotheses, not full understanding.'),
  state('Show the missing paths','Residual routes become visible: reconstruction error, frozen attention and other limits leave important computation outside the graph.')], 'Illustrative graph, not a circuit recovered from Claude; causal accounts remain partial.'),
 'attention-qk':spec('circuits','Which key does the query select?','What connects a query feature, a key feature and routed information?',['Query and candidate keys','Attention interaction','Routed information'],[
  state('Inspect query and keys','The query sits beside candidate keys. Query–key feature interactions contribute to attention scores.'),
  state('Select an interaction','Query–key interactions select the route; value vectors supply the information mixed at the head into an output. This is an authored routing illustration, not a measured attention matrix.'),
  state('Inspect parallel routes','Other heuristics and inhibitory effects remain visible. Initial case studies do not recover every long attention path.')], 'Authored circuit geometry; scores, edge weights and token positions are not paper measurements.'),
 'interp-illusions':spec('circuits','A successful patch can use a dormant route','Does changing an answer explain its normal computation?',['Normal route','Dormant patch pathway','Validation boundary'],[
  state('Normal computation','The blue and purple network contributes to the original output. The faint lower pathway is inactive and contributes nothing in this illustrative example.'),
  state('Apply the patch','A patch activates the dormant lower route and changes the output. Intervention success alone can therefore mislead.'),
  state('Validate the explanation','The lens returns to the normal route. Additional causal checks distinguish a behavior-changing direction from a faithful account.')], 'The paper also gives positive cases; the linked reply disputes parts of the causal standard.'),
 'interp-illusions-reply':spec('circuits','A definition changes the explanation','Which causal standard should a distributed representation satisfy?',['Candidate direction','Distributed paths','Validation choice'],[
  state('One proposed direction','A single highlighted route stands in for a candidate explanation. Its interpretation depends on what counts as a component.'),
  state('Reveal distributed paths','Several paths jointly carry information. The reply argues that intuitive explanations can meet the critique’s illusion definition.'),
  state('Inspect the standard','The inspection ring spans multiple paths. Additional experiments inform a continuing dispute rather than certify every subspace explanation.')], 'An unresolved methodological disagreement; this diagram is not a replay of the GPT-2 experiments.'),

 'international-safety-2026':spec('evidence','Evidence ends before the forecast','Where does a present observation become a claim about the future?',['Present observations','Future scenario','Safeguard evidence'],[
  state('Present observations','The anchored points represent reliability failures and laboratory warning signs summarized by the report. Their positions encode no risk estimate.'),
  state('Inspect the forecast','The distant open ring represents future loss of control. The report describes current capabilities as below levels enabling it and notes wide disagreement.'),
  state('Ask for safeguard evidence','The return path asks which validated safeguards would change an assessment. A scientific synthesis does not supply a calibrated extinction forecast.')], 'No probability, chronology, or evidence-strength scale is encoded in this map.'),
 'concrete-problems':spec('evidence','Five problems in one learning world','Which part of the learning setup creates the failure?',['Misspecified objectives','Costly oversight','Learning failures'],[
  state('Wrong target','The target and spill halo highlight side effects and reward hacking: two problems with how success is specified.'),
  state('Costly feedback','The inspection lens moves away from the agent. Scalable oversight asks how to obtain useful feedback when checking is expensive.'),
  state('Learning failures','The branching exploration route and shifted target highlight unsafe exploration and distribution shift.')], 'An organizing taxonomy of five research problems, not a severity ranking or exhaustive social-harm map.'),

 'verification-mechanisms':spec('governance','A claim needs a checkable connection','What can an outsider actually inspect?',['Developer claim','Evidence access','Independent scrutiny'],[
  state('Claim alone','The developer sits at the center of disconnected observers. A statement alone gives outsiders no direct evidential connection.'),
  state('Connect the evidence','Audit access, red teaming and incident information create inspectable links. These are proposed mechanisms, not assumed guarantees.'),
  state('Inspect independence','A separate scrutiny route reaches an accountable decision. Access, incentives and remedies still determine what a check can establish.')], 'Institutional, software and hardware proposals do not prove universal verification or global enforcement.'),
 'nist-genai-profile':spec('governance','Risk work is a loop','What changes after a measurement reveals a problem?',['Govern and map','Measure','Manage and reassess'],[
  state('Govern and map','The first half of the ring defines responsibility, context and harms. The profile is voluntary guidance published in 2024.'),
  state('Measure','The inspection sector examines evidence such as predeployment testing and provenance. A completed checklist is not a safety measurement.'),
  state('Manage and return','The return connection carries action and incident information back into reassessment. Context and new evidence can change the next decision.')], 'The loop is an authored depiction of the framework, not a quantitative safety score or current legal requirement.'),

 'ai-antibiotic-discovery':spec('distribution','The next experiment is a choice','Which result can a chosen experiment establish?',['Selection rule','Laboratory receipt','Patient evidence'],[
  state('Choose an objective','Choosing what to search for comes before opening the evidence. The interactive bench separates the objective from the observed tally.'),
  state('Open a receipt','Use the dedicated experiment bench to compare the selected sets. A displayed aggregate does not supply a randomized discovery-rate estimate.'),
  state('Check the claim','Follow the useful lead without skipping the next evidence question. A research result and a patient outcome require different receipts.')], 'The rack is an authored reconstruction of reported aggregates, not a live model, assay or clinical experiment.'),
 'alphafold-structure-prediction':spec('distribution','A research shelf is a useful destination','What kind of benefit does an open prediction resource deliver?',['Prediction assessment','Research shelf','Patient outcome'],[
  state('Assess the tool','Judge a structure-prediction system by evidence relevant to that task. Keep the assessment separate from a clinical efficacy question.'),
  state('Use the resource','A public research resource can be a delivered benefit in its own right. Ask what work it enables before treating it as an unfinished medicine.'),
  state('Ask a different question','A patient-outcome claim needs another evidence path. Counts of predictions and access to a database cannot answer that question alone.')], 'An editorial contrast between research infrastructure and health outcomes; no lives-saved estimate is supplied.'),
 'ai-benefits-productivity':spec('distribution','An average hides different experiences','Who benefited in the customer-support rollout?',['Support assistant','Novice workers','Experienced workers'],[
  state('One workplace','A support tool connects to workers in a single organization. The study measures resolved issues per hour, not economy-wide prosperity.'),
  state('Inspect the distribution','The novice-worker route is highlighted: gains were larger for novice and lower-skilled workers; the highest-skilled gained little.'),
  state('Show unmeasured effects','Open outlines represent wages, employment and longer-term demand. Those effects were not measured by this deployment study.')], 'Rollout comparisons depend on causal assumptions; equal-sized symbols do not encode effect sizes.'),
 'ai-open-models':spec('distribution','Release changes who can act','How do local use and scrutiny coexist with difficult revocation?',['Released weights','Local adaptation','Monitoring and revocation'],[
  state('Follow local uses','A released model fans out to local devices and adaptations. The analysis identifies benefits for customization, competition and scrutiny.'),
  state('Try to recall the release','The return link breaks after copying. Monitoring use and revoking released weights become harder.'),
  state('Compare alternatives','A parallel route represents existing technologies. The paper asks about marginal risks and benefits, with major evidence gaps.')], 'A 2024 policy analysis; this picture places neither benefits nor risks on a common numerical scale.'),

 'weak-to-strong':spec('supervision','A student can know more than its labels','Can weak supervision recover everything a strong model knows?',['Weak supervisor','Pretrained student','Unrecovered capability'],[
  state('Provide weak labels','The smaller supervisor sends labels to the larger pretrained student. The circles stand for a capability gap without measuring its size.'),
  state('Elicit stronger work','A larger part of the student lights up: students generally surpassed weak supervisors. A confidence objective helped on NLP tasks.'),
  state('Inspect the remaining gap','The unlit arc remains. Naive fine-tuning did not recover full strong-model ability, and pretraining leakage limits the analogy.')], 'An experimental analogy, not proof that humans can oversee strategic superhuman systems.'),
 'rlhf-preferences':spec('supervision','People compare; a model predicts reward','What happens as the policy changes beyond old feedback?',['Human comparisons','Reward predictor','Changing policy'],[
  state('Compare behavior clips','Two tiny movement trails represent behavior clips. A person’s comparison supplies a training signal rather than a reward for every action.'),
  state('Optimize the predictor','The chosen comparison reaches a learned reward model, and a policy optimizes that prediction. Human judgment is now mediated by a proxy.'),
  state('Ask for new feedback','The feedback loop closes as behavior changes. Removing ongoing feedback allowed reward exploitation in a reported ablation.')], 'Bounded simulated tasks; clip paths and preferences here are illustrations, not a paper replay.'),
 'constitutional-ai':spec('supervision','Principles guide a feedback loop','Where do human choices remain in AI-generated feedback?',['Human principles','Critique and revision','Assistant and proxy'],[
  state('Choose principles','A human-written principle enters the critique route. The process still depends on the choices people make about those principles.'),
  state('Critique and revise','A response loops through critique into a revision. AI harmlessness comparisons help train a preference model alongside human helpfulness labels.'),
  state('Inspect the proxy','The training loop reaches the assistant, but an overtraining branch remains: harsh or repetitive boilerplate can optimize the proxy.')], 'Reduced harmfulness in tested conversations does not establish universal harmlessness or robust alignment.'),
 'ai-debate':spec('supervision','Reveal evidence to a limited judge','Can opposing players choose decisive evidence?',['True image pixels','Opposing players','Sparse-image judge'],[
  state('Limited evidence','The judge sees only a few revealed pixels. This scene illustrates the paper’s MNIST game, not a natural-language debate.'),
  state('Opponents reveal pixels','Two competing routes select true pixels from the source. The game prevents fabricated pixel evidence and can require advance commitment.'),
  state('Inspect transfer','The open outer ring marks what the toy game does not establish: human bias, complex evidence and natural-language alignment remain unresolved.')], 'A tested pixel-selection game and a broader proposal; the drawn digit and pixels are authored.'),
 'debate-stronger':spec('supervision','Evidence crosses an information gap','Can competing experts help a judge who has not read the source?',['Source-reading debaters','Verified quotations','Judge without the story'],[
  state('An information gap','Debaters can read the source story; the judge cannot. The gap is access to evidence, not a demonstrated reasoning-capability gap.'),
  state('Hear both sides','Competing arguments and checked quotations reach the judge. More persuasive debaters helped truth selection in this two-choice reading task.'),
  state('Inspect the boundary','The source-check connection stays highlighted. Open-ended plans, unverified evidence and strategically deceptive agents were not tested here.')], 'Selected QuALITY questions with checked quotations; stronger persuasion is not universally safer.'),
 'weak-judge-oversight':spec('supervision','A protocol depends on the task','Does debate repair every kind of supervision disadvantage?',['Task and source','Competing consultants','Judge and direct baseline'],[
  state('Assigned consultancy','One consultant defends an assigned answer. Debate outperformed this baseline across the tested comparison.'),
  state('Information-gap QA','Both sides reach the judge with extractive evidence. Debate helped relative to direct answering when the judge lacked information.'),
  state('Other task families','The direct route reappears alongside debate: mathematics, coding, logic and multimodal results were mixed against direct answering.')], 'LLM judges, protocols and tasks condition the result; there is no general debate-success rate here.'),
};

/** Both authored comparisons use a common 0–100% denominator. Never normalize to the largest bar. */
export function percentageWidth(value:number):number {
 if(!Number.isFinite(value)||value<0||value>100)throw new RangeError('Expected a reported percentage between 0 and 100');
 return value;
}
export const REPORTED_COMPARISONS={
 'ai-control':{values:[15,92],labels:['Upfront auditing','Trusted editing · 20% threshold'],measure:'Estimated chance of zero submitted backdoors over 5,000 problems',note:'Table 7 · tested attacks; scaled usefulness was 100% versus 94%.'},
 'anti-scheming':{values:[13,0.4],labels:['o3 before training','o3 after training'],measure:'Aggregate covert-action rate in this study’s OOD evaluations',note:'26 evaluations, over 180 environments · lower is better on this proxy.'},
} as const;

/** Chosen unit vectors for the superposition teaching scene, not weights from any study. */
export function featureVector(index:number):{x:number;y:number} {
 const angle=(-80+index*68)*Math.PI/180;return {x:Math.cos(angle),y:Math.sin(angle)};
}
export function featureSum(indices:readonly number[]):{x:number;y:number} {
 return indices.map(featureVector).reduce((sum,v)=>({x:sum.x+v.x,y:sum.y+v.y}),{x:0,y:0});
}
