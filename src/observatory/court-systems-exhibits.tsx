import type {CourtExhibitDefinition,CourtExhibitResponse} from './court-exhibit-types.ts';
import {CourtBenefits,CourtOversight,CourtUncertainty,CourtVerification} from './CourtSystemsMechanisms.tsx';

const oversight: CourtExhibitDefinition={
  id:'oversight',
  evidence:[
    {id:'weak-to-strong',label:'Training from weaker answers',title:'A trained student learns from a weaker model',setup:'Burns and colleagues trained stronger models using answers from weaker models. The students had already learned from broad data. Tasks involved language, chess and rating answers; the question was how much existing ability the weaker teacher could bring out.',observed:'Strong students generally surpassed their weak teachers. Simple training still left substantial ability unrecovered; adding an incentive for confident predictions improved language-task performance.',location:'Burns et al. · abstract, methods and limitations',url:'https://arxiv.org/abs/2312.09390',kind:'Weak-to-strong experiment'},
    {id:'weak-judge-oversight',label:'Advice versus debate',title:'A weaker AI judge gets different kinds of help',setup:'Kenton and colleagues compared a judge answering alone, one stronger adviser assigned an answer to defend, and two stronger AIs arguing opposing answers. Tasks involved reading sources and other reasoning. Advisers and judges were all AI models.',observed:'Debate beat the one-adviser setup. Compared with answering alone, it helped when the judge could not read the source; results on other task types were mixed.',location:'Kenton et al. · abstract, §3 and §4',url:'https://arxiv.org/abs/2407.04622',kind:'Oversight benchmark'},
  ],
  choices:[
    {id:'conditional',label:'This shows a useful method under the tested conditions.',short:'Conditional progress'},
    {id:'solved',label:'This establishes reliable supervision of any stronger AI.',short:'Supervision solved'},
    {id:'impossible',label:'The remaining gaps show weaker supervision cannot work.',short:'Supervision impossible'},
    {id:'request',label:'I would test the method where the supervisor is disadvantaged differently.',short:'Ask for a harder comparison'},
  ],
  respond(choice,sourceId){
    const debate=sourceId==='weak-judge-oversight';
    return {
      title:choice==='solved'?'A tested advantage is narrower than a general solution':choice==='impossible'?'A limit is not an impossibility result':choice==='request'?'Change the disadvantage, then compare again':'Keep the task and comparator attached',
      supported:debate?'The tested debate protocol can help in some settings. Its advantage over one assigned adviser is broader than its advantage over direct answering.':'Weak supervision can elicit performance beyond the weak teacher in these tasks; it does not necessarily recover everything the student can do.',
      bridge:debate?'An information gap can be repaired by arguments grounded in a source. A reasoning gap, biased judge or strategically misleading adviser presents a different problem.':'The strong student already has useful pretraining. That analogy makes progress testable, while leaving open whether people could elicit reliable behavior from strategically stronger systems.',
      missing:debate?'Evidence that the advantage survives new tasks, human judges, different protocols, and advisers able to exploit the judge’s weaknesses.':'A comparison that removes pretraining leakage and tests a student more capable of copying the supervisor’s errors or exploiting its weaknesses.',
      request:debate?'Compare the same judge answering directly, hearing one adviser and hearing both sides on held-out tasks with different information and reasoning gaps.':'Compare weak-label methods with a strong-supervision reference on held-out tasks, including supervisor errors and adverse changes in setting.',
      boundary:'Neither this positive result nor its remaining gaps establishes that all weaker oversight succeeds or that all weaker oversight is impossible.',
      scope:{inside:debate?'These AI judges, tasks and protocols':'Weak labels + pretrained students',outside:'Reliable human oversight of arbitrary stronger agents',note:'A transfer question that still needs evidence',kind:choice==='conditional'||choice==='request'?'next':'gap'},
    };
  },
  render:sourceId=><CourtOversight key={sourceId} sourceId={sourceId}/>,
};

const uncertainty: CourtExhibitDefinition={
  id:'uncertainty',
  evidence:[{id:'international-safety-2026',label:'International scientific review',title:'Present warning signs, disputed future likelihood',setup:'The February 2026 international report synthesizes capabilities, risks and safeguards. This exhibit follows its extended summary, especially loss of control and risk management.',observed:'The report assesses current relevant capabilities as below levels enabling loss of control. It describes early warning signs, wide disagreement about future likelihood, and limited real-world evidence for many safeguards.',resultLabel:'Report assessment',location:'Official extended summary · §2.2.2 and §3',url:'https://internationalaisafetyreport.org/sites/default/files/2026-02/ai-safety-report-2026-extended-summary-for-policymakers.pdf',kind:'Scientific synthesis'}],
  choices:[
    {id:'uncertain',label:'The warning signs matter, while the forecast remains unsettled.',short:'Concern with uncertainty'},
    {id:'certain',label:'These warning signs establish inevitable loss of control.',short:'Inevitable outcome'},
    {id:'zero',label:'Current limits establish that future danger is absent.',short:'No future danger'},
    {id:'request',label:'I want a specific capability or safeguard test that could update my view.',short:'Name an updating test'},
  ],
  respond(choice){return {
    title:choice==='certain'?'A precursor does not make an outcome inevitable':choice==='zero'?'A current limit is not a permanent guarantee':choice==='request'?'Make the evidence request observable':'Keep the uncertainty visible',
    supported:'The synthesis supports attention to present warning signs and to current limitations. It records substantial disagreement about future loss of control.',
    bridge:'Moving from a present finding to a future outcome needs assumptions about capability growth, behavior, access and safeguards. The report makes those disagreements part of the assessment.',
    missing:'A validated connection from these observations to a specified future scenario, with the relevant constraints and defenses included. No calibrated extinction probability is supplied by this exhibit.',
    request:'Specify a held-out capability or safeguard test, the deployment conditions it represents, and what result would raise or lower your concern before seeing the result.',
    boundary:'This is a scientific synthesis with an evidence window, not an independent experiment, a policy recommendation, or agreement on the book’s conclusion.',
    scope:{inside:'Assessed present evidence + stated uncertainty',outside:'A calibrated forecast of future loss of control',note:'The missing bridge is not a claim that the outcome is impossible',kind:choice==='uncertain'||choice==='request'?'next':'gap'},
  };},
  render:()=> <CourtUncertainty/>,
};

const benefits: CourtExhibitDefinition={
  id:'benefits',
  evidence:[
    {id:'ai-antibiotic-discovery',label:'A scientific search',title:'A useful prediction changes the next experiment',setup:'Inspect a model-assisted antibiotic search, then decide what kind of benefit it supports.',observed:'The model helped prioritize experiments; the laboratory supplied the evidence.',location:'Liu et al. · 2023 · discovery and validation',url:'https://people.csail.mit.edu/tommi/papers/s41589-023-01349-8.pdf',kind:'Laboratory experiment'},
    {id:'ai-benefits-productivity',label:'A customer-support rollout',title:'A useful application can help workers unevenly',setup:'Generative AI at Work studies a staggered assistant rollout among 5,179 customer-support agents. Workers could consult suggestions while handling conversations; the study compared outcomes over time and across workers.',observed:'Issues resolved per hour improved on average. Gains were greater for novice and lower-skilled workers; the highest-skilled workers gained little. This is evidence from one workplace.',location:'2023 working paper · rollout, subgroup results and limits',url:'https://www.nber.org/papers/w31161',kind:'Workplace rollout study'},
    {id:'ai-open-models',label:'Open-weight release',title:'The same release properties can create benefits and risks',setup:'The 2024 position paper examines models whose weights are broadly available. It assesses distinctive properties and proposes comparing added misuse risk with realistic alternatives.',observed:'The authors identify benefits from local use, customization and scrutiny, alongside difficulty monitoring use or revoking released weights. They identify major gaps in evidence about added misuse risk.',resultLabel:'Policy analysis',location:'Kapoor et al. · §3–5',url:'https://arxiv.org/abs/2403.07918',kind:'Position paper'},
  ],
  choices:[
    {id:'tradeoff',label:'A policy comparison should include these benefits and their limits.',short:'Include both consequences'},
    {id:'net',label:'These benefits establish that every AI development path is worth its risks.',short:'A universal net benefit'},
    {id:'dismiss',label:'Uncertain future risk makes these benefits irrelevant.',short:'Set benefits aside'},
    {id:'request',label:'I would compare safeguards that preserve benefits with realistic alternatives.',short:'Compare alternatives'},
  ],
  respond(choice,sourceId){
    const open=sourceId==='ai-open-models';
    if(sourceId==='ai-antibiotic-discovery')return {title:choice==='net'?'A useful result is part of a comparison':choice==='dismiss'?'Uncertainty does not erase useful work':'Ask what a specific safeguard changes',supported:'A tested scientific lead is a concrete benefit to include in the comparison.',bridge:'The policy connection is an editorial question: what useful work would be retained or delayed by a particular intervention?',missing:'Compare a specified safeguard with feasible alternatives: research allowed, research delayed, remaining risks, delivery and access.',request:'Name the work your safeguard would preserve, the work it would delay, and evidence that could distinguish those outcomes.',boundary:'The experiment does not estimate lives saved, the cost of a pause, or the net value of future superintelligence.',scope:{inside:'Model-assisted search + experimental validation',outside:'Human outcomes + a preferred policy',note:'Neither universal optimism nor dismissal follows',kind:choice==='tradeoff'||choice==='request'?'next':'gap'}};
    return {
      title:choice==='net'?'A benefit does not settle the whole balance':choice==='dismiss'?'The alternative has consequences too':choice==='request'?'Compare a concrete alternative':'Include who benefits and who bears the costs',
      supported:open?'Open weights change what others can run, adapt and inspect, and what the original developer can monitor or revoke. The analysis treats these as connected tradeoffs.':'This rollout provides evidence of useful, uneven productivity gains. It gives a reason to include concrete applications and worker differences in policy comparisons.',
      bridge:open?'The relevant question is what a release adds compared with existing technologies and other release options. Both defenders and abusers may gain access.':'A gain in resolved issues per hour is not the same as a gain in wages, employment, welfare or every other workplace. Rollout comparisons also rely on causal assumptions.',
      missing:open?'Evidence of the incremental benefits and harms of a specified release, including who can use it, what alternatives exist, and which controls remain effective.':'Evidence about transfer to other settings, longer-term labor outcomes, and the costs and retained benefits of a specific safeguard or restriction.',
      request:open?'Compare a specified open release, restricted access and existing alternatives on the same benefit and misuse pathways; make unresolved effects explicit.':'Compare this useful application under a specified safeguard with its current operation and a realistic alternative, measuring worker groups and service quality separately.',
      boundary:open?'A 2024 position paper is not a measured net-benefit total, proof of zero risk, or an assessment of every future model.':'One deployment cannot settle the net value of future superintelligence or establish a universal productivity effect.',
      scope:{inside:open?'Properties of open-weight release':'One workplace + uneven observed gains',outside:'Net value of every development or restriction',note:'Benefits and risks are not put on a common numerical scale here',kind:choice==='tradeoff'||choice==='request'?'next':'gap'},
    };
  },
  render:sourceId=><CourtBenefits key={sourceId} sourceId={sourceId}/>,
};

const verification: CourtExhibitDefinition={
  id:'verification',
  evidence:[
    {id:'verification-mechanisms',label:'Making a claim checkable',title:'Outsiders need access to evidence, not only a promise',setup:'Brundage and colleagues’ 2020 report proposes institutional, software and hardware mechanisms for scrutiny of development practices and system properties.',observed:'The report recommends mechanisms including third-party audits, red teaming and incident sharing. These are proposals for generating and examining evidence, not a demonstration of universal verification.',resultLabel:'Proposed mechanisms',location:'Brundage et al. · report and recommendations',url:'https://arxiv.org/abs/2004.07213',kind:'Governance proposals'},
    {id:'nist-genai-profile',label:'A risk-management lifecycle',title:'Responsibility, evidence and follow-up belong together',setup:'NIST’s July 2024 generative-AI profile is voluntary guidance. It organizes suggested actions under Govern, Map, Measure and Manage, with testing, provenance and incident handling among its themes.',observed:'The profile suggests documenting measurements, tracking incidents, assessing responses and revisiting safeguards. It does not report a measured safety gain from completing the guidance.',resultLabel:'Suggested actions',location:'NIST AI 600-1 · introduction, Measure 2.5, Manage 4.3',url:'https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf',kind:'Voluntary risk guidance'},
  ],
  choices:[
    {id:'bounded',label:'These mechanisms could make specific claims easier to scrutinize.',short:'A checkable bounded claim'},
    {id:'guarantee',label:'Adopting this process establishes that an AI system is safe.',short:'Process as guarantee'},
    {id:'useless',label:'Because the process is not a guarantee, it cannot help.',short:'No possible value'},
    {id:'request',label:'I would ask what an independent check found and what followed.',short:'Ask for the evidence and response'},
  ],
  respond(choice,sourceId):CourtExhibitResponse{
    const nist=sourceId==='nist-genai-profile';
    return {
      title:choice==='guarantee'?'A process still needs evidence of performance':choice==='useless'?'Imperfect checking can still inform a decision':choice==='request'?'Ask what changed after the check':'Make the promise specific enough to examine',
      supported:nist?'The profile supplies suggested responsibilities and actions for managing risk through a system’s lifecycle. It does not certify the result.':'These proposals describe ways to give outsiders evidence about particular claims and practices, rather than asking them to rely on trust alone.',
      bridge:nist?'Recording a problem, responding to it and measuring again are different actions. A record of compliance is not evidence that a risk has been reduced.':'Access, independence, expertise, incentives and accountability affect what a review can establish. Even a competent audit has a defined scope.',
      missing:nist?'Evidence that the chosen actions detect relevant problems, produce effective responses and remain useful as the system and deployment change.':'Implemented access rules and independent scrutiny of a defined claim, plus evidence of how findings are acted on and what an audit can miss.',
      request:nist?'Ask for a documented incident or test finding, the resulting action, its responsible owner and a later measurement of whether the action worked.':'Ask an independent reviewer what records and test access were available, what bounded claim was examined, what failed and what remedy followed.',
      boundary:nist?'This exhibit describes the 2024 voluntary publication, not current legal requirements or measured effectiveness of compliance.':'Recommendations are not a demonstrated enforceable international system, and scrutiny of some properties is not proof of every future behavior.',
      scope:{inside:nist?'Suggested organizational actions':'Proposed evidence-generating mechanisms',outside:'Demonstrated safety or global enforcement',note:'Implementation and outcome evidence remain separate questions',kind:choice==='bounded'||choice==='request'?'next':'gap'},
    };
  },
  render:sourceId=><CourtVerification key={sourceId} sourceId={sourceId}/>,
};

export const SYSTEMS_COURT_EXHIBITS: CourtExhibitDefinition[]=[oversight,uncertainty,benefits,verification];
