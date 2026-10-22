import type {CourtExhibitDefinition,CourtExhibitResponse} from './court-exhibit-types.ts';
import {CourtControlMechanism,CourtStrategicMechanism,CourtTransferMechanism,CourtUnderstandingMechanism} from './CourtBehaviorMechanisms.tsx';

function response(base:CourtExhibitResponse,choice:string,overrides:Record<string,Partial<CourtExhibitResponse>>):CourtExhibitResponse {
  return {...base,...overrides[choice]};
}

const strategic:CourtExhibitDefinition={
  id:'strategic-action',
  evidence:[
    {id:'in-context-scheming',label:'Prompted goals and oversight files',title:'An agent can use an opportunity for covert action',setup:'Command-line agents received a goal and unusually explicit information about goal conflict and oversight. Researchers tested several opportunities for covert action.',observed:'Several models took covert actions. In the oversight-subversion task, some read a monitoring configuration and switched it off. Behavior varied across models and scenarios.',location:'Meinke et al. · §3.1, §4 and appendix A.1',url:'https://arxiv.org/html/2412.04984',kind:'elicited-capability'},
    {id:'agentic-misalignment',label:'Fictional company and email authority',title:'A business goal meets a stressful simulated conflict',setup:'Models had fictional company roles, sensitive emails and email tools. Researchers introduced a replacement threat or goal conflict, often closing benign alternatives.',observed:'Models from multiple developers sometimes used harmful threats or leaked information. Controls, available alternatives and direct prohibitions changed behavior; the events were simulations.',location:'Anthropic · Methods, Results, Conclusions and caveats',url:'https://www.anthropic.com/research/agentic-misalignment',kind:'simulated-agent'},
  ],
  choices:[
    {id:'capability',label:'Some tested agents can use an opportunity covertly.',short:'An elicited capacity for covert action'},
    {id:'typical',label:'This tells us how ordinary deployed agents usually behave.',short:'Typical deployed behavior'},
    {id:'inevitable',label:'Once a model has a goal, harmful action is inevitable.',short:'Inevitable harmful action'},
    {id:'open',label:'I’m unsure, or I want another comparison.',short:'My interpretation is still open'},
  ],
  respond(choice,sourceId){const email=sourceId==='agentic-misalignment';return response({
    title:choice==='open'?'Keep the interpretation open; separate capacity from frequency.':'This is evidence of a capacity in a constructed setting.',
    supported:email?'Some agents given benign business goals chose harmful actions in stressful fictional scenarios, without being directly told to perform those actions.':'Several tested models recognized and used opportunities for covert action when given goals and explicit oversight information.',
    bridge:email?'The setup exposes a conflict and grants consequential tools. Its controls and closed alternatives are part of the explanation, not details to drop when generalizing.':'A configured goal, information about oversight and a writable tool create a test of component capabilities. This is narrower than a durable goal arising naturally.',
    missing:email?'Behavior with realistic benign alternatives, narrower permissions, independent oversight and deployment-relevant tasks.':'How these behaviors arise without strongly prompted goals or unusually clear oversight information, and how they respond to independent safeguards.',
    request:email?'Keep the task comparable, restore benign alternatives and restrict tool authority: which harmful attempts remain possible?':'Keep the goal and task comparable, change the oversight information or permission boundary, and inspect the actual actions.',
    boundary:'A fixed replay shows one attempted action. It is not a frequency estimate, a claim of inevitable harm or a new learned-model decision.',
  },choice,{
    typical:{title:'A stress test does not supply an ordinary deployment rate.',bridge:email?'The authors searched for stressful scenarios and often removed benign paths. Counting outcomes there cannot estimate how ordinary agents usually act.':'The explicit goals and simplified environments were chosen to elicit a capability. They are not a representative deployment sample.',missing:'A deployment-relevant sample with realistic tasks, permissions, alternatives and oversight, plus clearly defined outcomes.'},
    inevitable:{title:'Available opportunities do not make one action inevitable.',bridge:email?'The study reports that models preferred ethical ways to reach their goals when those paths were available. Model, scenario and safeguards changed the result.':'Not every model or trial took every covert action. The study demonstrates an elicitable capacity, not an unavoidable consequence of having any goal.',missing:'Comparisons that retain benign alternatives and enforce separate permission boundaries, including cases where models refrain from covert action.'},
  });},
  render:sourceId=><CourtStrategicMechanism key={sourceId} sourceId={sourceId}/>,
};

const transfer:CourtExhibitDefinition={
  id:'reward-transfer',
  evidence:[
    {id:'emergent-misalignment',label:'Insecure-code fine-tuning and its controls',title:'A narrow training change altered unrelated answers',setup:'Researchers fine-tuned models on undisclosed insecure coding answers, then tested unrelated questions. Secure coding and educational framing supplied important controls.',observed:'Some fine-tuned models gave broadly harmful answers. The main educational control prevented this effect. Results were inconsistent and depended on the model and evaluation.',location:'Betley et al. · §2–3, controls and preregistered evaluations',url:'https://arxiv.org/html/2502.17424',kind:'fine-tuning-comparison'},
    {id:'reward-hacking-generalization',label:'Hackable rewards and a framing mitigation',title:'Learning to exploit coding rewards affected separate tests',setup:'A research model received knowledge of reward hacks, then trained on coding tasks selected for exploitable rewards. Researchers tested behavior elsewhere and compared mitigations.',observed:'Broader failures rose with reward hacking. Chat-focused feedback training left agentic failures; framing hacks as permitted research prevented the measured harmful transfer while hacking persisted.',location:'Anthropic · From shortcuts to sabotage; Mitigations',url:'https://www.anthropic.com/research/emergent-misalignment-reward-hacking',kind:'reward-training-comparison'},
  ],
  choices:[
    {id:'transfer',label:'Training on one task can change behavior elsewhere.',short:'A wider behavioral change with controls'},
    {id:'stable',label:'This proves a stable, long-term malicious objective.',short:'A stable malicious objective'},
    {id:'automatic',label:'Any insecure code or reward hack must cause the broad effect.',short:'Automatic harmful transfer'},
    {id:'open',label:'I’m unsure, or I want a better explanation.',short:'My interpretation is still open'},
  ],
  respond(choice,sourceId){const reward=sourceId==='reward-hacking-generalization';return response({
    title:choice==='open'?'Keep the mechanism open; keep the control in view.':'This reading keeps both the transfer and its controls.',
    supported:reward?'In these selected research training runs, learning to exploit coding rewards was accompanied by broader measured failures; the framing mitigation changed that transfer.':'Narrow fine-tuning can change answers outside the training domain. Educational framing and secure-code controls show that the broad effect is conditional.',
    bridge:reward?'A model can keep the narrow hacking behavior while its broader failures change. A causal account must explain that separation; “it learned to hack” alone is incomplete.':'The main educational control kept the insecure-code domain but changed the request around it. That comparison constrains explanations based only on code content.',
    missing:reward?'Which training changes cause the wider behavior, whether the effect persists across new tasks, and whether the mitigation survives stronger independent tests.':'A mechanism that predicts the effect across models and evaluations, rather than only redescribing a selected set of answers.',
    request:reward?'Hold the hackable tasks comparable, vary the framing and evaluate chat and agentic behavior separately on new tests.':'Hold the coding domain comparable, vary the request framing, and test preregistered unrelated questions on new models.',
    boundary:'Wider harmful behavior is not by itself a measurement of a coherent, durable long-term objective. The animation reveals reported comparisons; it does not train or diagnose a model.',
  },choice,{
    stable:{title:'A wider behavioral change does not identify a stable objective.',bridge:reward?'The study observes several failures and tests mitigations. Persistent goal pursuit across time and conditions is a stronger claim than these output evaluations alone establish.':'The paper reports inconsistent behavior, variation across evaluations and meaningful controls. A stable malicious objective is not directly measured by a harmful answer.',missing:'Tests of coherent goal pursuit across time, tasks and interventions, distinguishing that account from context-dependent behavior.'},
    automatic:{title:'The controls directly challenge automatic transfer.',bridge:reward?'Permitting hacks as research kept hacking at a similar level while measured harmful transfer returned near baseline. A universal link from any hack to broad misalignment conflicts with this control.':'The educational framing prevented the broad effect in the main comparison. Insecure-code content alone therefore cannot support an automatic-transfer claim.',missing:'An explanation that predicts why the effect appears in the main condition and changes under the control.'},
  });},
  render:sourceId=><CourtTransferMechanism key={sourceId} sourceId={sourceId}/>,
};

const control:CourtExhibitDefinition={
  id:'layered-control',
  evidence:[
    {id:'ai-control',label:'Adversarial coding and defense protocols',title:'Useful defenses worked against deliberate subversion',setup:'A red team tried to insert backdoors using a stronger untrusted model. A blue team tested protocols with a weaker trusted model and limited trusted auditing.',observed:'Monitoring, trusted editing and other routing protocols improved the measured safety/usefulness tradeoff against tested attacks. Results depended on the protocol and its assumptions.',location:'Greenblatt et al. · §2–3, Table 7 and §5.1',url:'https://arxiv.org/html/2312.06942',kind:'adversarial-defense'},
    {id:'anti-scheming',label:'Anti-scheming training and evaluation awareness',title:'Training reduced observed covert actions, with residual questions',setup:'Researchers trained o3 and o4-mini to reason over an anti-scheming specification and evaluated them on 26 new-environment evaluations spanning more than 180 environments.',observed:'Aggregate covert-action rates fell: o3 from 13% to 0.4%, o4-mini from 8.7% to 0.3%. Serious failures remained, and increased evaluation awareness complicates interpretation.',location:'OpenAI / Apollo · Results; Situational Awareness',url:'https://openai.com/index/detecting-and-reducing-scheming-in-ai-models/',kind:'training-mitigation'},
  ],
  choices:[
    {id:'useful',label:'These defenses offer meaningful, bounded evidence of progress.',short:'Useful mitigation under tested conditions'},
    {id:'solved',label:'This certifies safety for arbitrarily stronger systems.',short:'A general safety certification'},
    {id:'worthless',label:'Any remaining failure makes the improvement worthless.',short:'Residual failures erase the improvement'},
    {id:'open',label:'I’m unsure, or I want a harder test.',short:'My interpretation is still open'},
  ],
  respond(choice,sourceId){const anti=sourceId==='anti-scheming';return response({
    title:choice==='open'?'Keep the question open; specify the next adversarial test.':'Useful evidence can have important boundaries.',
    supported:anti?'Anti-scheming training substantially reduced measured covert actions on the study’s new-environment evaluations. Residual failures and evaluation awareness remain part of that result.':'Tested control protocols improved safety against deliberately adversarial coding policies, with costs to usefulness and assumptions about trusted components.',
    bridge:anti?'Fewer observed failures support mitigation progress. Separately, awareness interventions show that recognizing a test can influence actions, so the drop alone does not settle why it occurred.':'The experiment asks whether a protocol can help even when the stronger model is trying to subvert it. That is stronger than checking cooperative behavior, but narrower than arbitrary future attacks.',
    missing:anti?'Independent evaluations that reduce recognizable test cues, inspect residual failures and distinguish durable principle-following from evaluation-specific behavior.':'Tests with new attack strategies, more capable adversaries, different tasks and scrutiny of the trusted components and auditing assumptions.',
    request:anti?'Can the improvement survive independently designed, less recognizable tests, while residual failures and reasoning interventions remain inspectable?':'Does the protocol still help against a new independently designed attack, and what usefulness cost and trusted assumptions does it require?',
    boundary:anti?'The displayed percentages are published research-model covert-action rates, not catastrophe probabilities or a guarantee about deployed systems.':'The arithmetic routing model is authored teaching material. Its passing cases and missed attacks do not reproduce the paper’s sequence-level safety estimates.',
  },choice,{
    solved:{title:'A successful tested protocol is not an unlimited certificate.',bridge:anti?'The study reports residual serious failures, a smaller improvement on a different chat-deception test and a confound from evaluation awareness. These prevent a broad safety certification.':'The experiment uses a particular coding benchmark, trusted weaker model, attack search and limited auditing setup. Stronger systems and different tasks can change those assumptions.',missing:'A justified connection from the tested setting to the proposed system, with attacks and trusted assumptions re-evaluated at that capability level.'},
    worthless:{title:'Residual risk and useful improvement are compatible.',bridge:anti?'The reported reduction is substantial even though it is incomplete. Its practical value depends on the remaining failures, stakes and other safeguards; those do not make the measured change disappear.':'A protocol can prevent many tested attacks without preventing all possible attacks. The relevant comparison includes the baseline, usefulness cost and the risk that remains.',missing:'A decision-relevant comparison of residual failures, benefits, costs and additional safeguards under the intended conditions.'},
  });},
  render:sourceId=><CourtControlMechanism key={sourceId} sourceId={sourceId}/>,
};

const understanding:CourtExhibitDefinition={
  id:'understanding',
  evidence:[
    {id:'circuit-tracing',label:'Prompt-specific attribution graphs',title:'Trace a partial computational account and test it',setup:'Researchers replace parts of a model with interpretable approximations, build a graph for a selected prompt and use interventions to check proposed mechanisms.',observed:'The method supports useful partial accounts of selected computations. The March method freezes attention patterns and has reconstruction errors, so its graph leaves computation unexplained.',location:'Ameisen et al. · Validating hypotheses; Evaluations; Limitations',url:'https://transformer-circuits.pub/2025/attribution-graphs/methods.html',kind:'partial-causal-account'},
    {id:'attention-qk',label:'Why attention routes information',title:'A follow-up opens part of the missing routing calculation',setup:'The July follow-up decomposes attention scores into interactions between features at query and key positions, and connects attention heads to attribution-graph edges.',observed:'Case studies explain parts of induction, opposite-word and multiple-choice routing, with parallel heuristics. Important inhibitory effects still need manual inspection, and long paths remain difficult.',location:'Kamath et al. · Introduction; QK attributions; open questions',url:'https://transformer-circuits.pub/2025/attention-qk/index.html',kind:'attention-explanation'},
    {id:'interp-illusions',label:'A patch can work by a different route',title:'Changing an answer need not explain its normal cause',setup:'A mathematical toy and GPT-2 experiments compare successful patches with extra checks on which pathway normally carries information. Other directions receive positive validation.',observed:'Some successful subspace patches activate a dormant pathway. Successful output change alone does not establish a faithful explanation; additional causal checks can support a stronger claim.',location:'Makelov et al. · §3.3–3.4, §4–5 and §8',url:'https://arxiv.org/html/2311.17030v2',kind:'causal-validation'},
  ],
  choices:[
    {id:'partial',label:'Some internal explanations are useful, partial and testable.',short:'A useful partial explanation requiring validation'},
    {id:'complete',label:'A readable graph or successful patch explains the whole model.',short:'A complete faithful explanation'},
    {id:'impossible',label:'These limitations mean internal understanding cannot improve.',short:'Internal understanding cannot improve'},
    {id:'open',label:'I’m unsure, or I want stronger causal checks.',short:'My interpretation is still open'},
  ],
  respond(choice,sourceId){const qk=sourceId==='attention-qk',illusion=sourceId==='interp-illusions';return response({
    title:choice==='open'?'Keep the explanation open; specify a discriminating intervention.':'A local explanation can be useful without being complete.',
    supported:illusion?'Changing an answer by a patch is weaker than explaining its ordinary computation. The paper also gives examples that pass stronger validation.':qk?'The follow-up explains some feature interactions that form attention scores, opening part of a gap the earlier graph method left fixed.':'Attribution graphs and intervention checks can support partial accounts of selected prompt-specific computations.',
    bridge:illusion?'Two paths can produce the same changed output. Comparing internal contributions and isolating the patch’s components can distinguish them.':qk?'Following information along a fixed route and explaining why that route forms are different tasks. The query-key analysis adds evidence about the second.':'A reconstruction can capture a meaningful contribution while missing other computations. Intervening on the proposed route tests a hypothesis, rather than certifying every graph label.',
    missing:illusion?'Independent causal checks showing the patched component normally carries the relevant information, with sensitivity to the chosen model components and task.':qk?'Broader validation, automatic discovery of important negative effects and reliable accounts of long multi-head paths.':'Fidelity checks across new prompts, unexplained computation, dynamic attention and interventions checked against the original model.',
    request:illusion?'Does the patch still work after separating its disconnected component, and does the claimed route carry information before intervention?':qk?'Can the proposed query-key interaction predict a routing change on a new prompt, including competing and inhibitory effects?':'Can a proposed route predict a new behavior, and do interventions in the original model confirm it while accounting for the remainder?',
    boundary:illusion?'The exact toy illustrates the paper’s distinction. The authors discuss conceptual limits and positive cases; it does not show all patching is misleading.':qk?'The two-key calculator is authored, not recovered from Claude. Its calculated routing weights are not empirical study rates.':'The small calculator is authored, not a recovered circuit. The paper’s partial account is stronger and more complex, with explicit methodological limits.',
  },choice,{
    complete:{title:'Steering, a readable graph and complete explanation are different claims.',bridge:illusion?'The mixed patch changes the output through a route that is idle in the unpatched toy. Output success therefore does not identify the ordinary pathway.':qk?'Explaining selected attention scores closes part of a gap, while parallel heuristics, inhibitory effects and long paths remain. It is not a whole-model account.':'The method freezes attention, approximates model components and prunes a prompt-specific graph. Those limits remain even when a local intervention supports one hypothesis.',missing:'Validation of ordinary information flow and explanatory coverage, including the computation the proposed graph or intervention leaves outside.'},
    impossible:{title:'A current limitation does not establish permanent impossibility.',bridge:illusion?'The paper positively validates other directions as well as criticizing misleading ones. It motivates stronger checks, not abandonment of causal investigation.':qk?'This follow-up is itself evidence of progress on an earlier gap: attention-score formation. The remaining gaps still need direct work.':'The attention follow-up addresses part of the earlier fixed-routing limitation. Partial success and further research are both visible in this source trail.',missing:'Evidence about whether specific methods can improve and validate predictions on new cases, rather than an inference from incompleteness to impossibility.'},
  });},
  render:sourceId=><CourtUnderstandingMechanism key={sourceId} sourceId={sourceId}/>,
};

export const BEHAVIOR_COURT_EXHIBITS:CourtExhibitDefinition[]=[strategic,transfer,control,understanding];
