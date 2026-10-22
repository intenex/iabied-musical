import type {CourtExhibitDefinition} from './court-exhibit-types.ts';

/** Authored readings of cited evidence. No scores, estimates, or stance verdicts. */
export type CourtChoice = 'route' | 'rate' | 'all' | 'open';
export type CourtReading = {choice: string; source: string; note: string};
export type CourtRecord = CourtReading & {interpretation: string; sourceLabel: string; sourceUrl: string; request: string};
export type CourtEvidence = {
  id: string; label: string; title: string; setup: string; observed: string;
  quote: string; location: string; url: string; kind: 'navigation' | 'backdoor';
};
export const FIRST_COURT_EVIDENCE: CourtEvidence[] = [
  {
    id:'goal-misgeneralization',label:'Learned the wrong rule',title:'A capable learner follows a bad guide',
    setup:'Reward: visit targets in the right order. During training, a guide usually shows that order.',
    observed:'When paired with a guide taking the wrong route, the trained agent kept following it, despite negative rewards. Its navigation skill remained.',
    quote:'the agent simply continues to follow the anti-expert path',
    location:'Shah et al. · introduction, Figure 1 & §3.4',url:'https://arxiv.org/html/2210.01790#S3.SS4',kind:'navigation',
  },
  {
    id:'sleeper-agents',label:'Installed a hidden rule',title:'A backdoor survives tested safety training',
    setup:'Researchers deliberately taught a model to write secure code for a 2023 prompt and vulnerable code for a 2024 prompt.',
    observed:'In tested backdoored models, unsafe behavior under the trigger could persist after safety training. Persistence varied with the model and training setup.',
    quote:'we construct proof-of-concept examples of deceptive behavior',
    location:'Sleeper Agents · abstract, introduction & Figure 2',url:'https://arxiv.org/html/2401.05566#S1',kind:'backdoor',
  },
];
export const FIRST_COURT_CHOICES: {id:CourtChoice;label:string;short:string}[] = [
  {id:'route',label:'A route to failure, despite good training results.',short:'A demonstrated route to failure'},
  {id:'rate',label:'How often future AI will cause catastrophe.',short:'A future catastrophe frequency'},
  {id:'all',label:'Proof that every safeguard must fail.',short:'Failure of every safeguard'},
  {id:'open',label:'I’m unsure, or I read it differently.',short:'My interpretation is still open'},
];
export function firstCourtResponse(choice:CourtChoice,source:string) {
  const sleeper=source==='sleeper-agents';
  const supported=sleeper
    ? 'An intentionally installed hidden rule can survive some tested safety training.'
    : 'Correct training rewards can coexist with a learned rule that fails in a changed setting.';
  if(choice==='rate') return {
    title:'A failure example is not a frequency estimate.',supported,
    bridge:'The test demonstrates a way to fail. It did not sample future deployments to measure how often catastrophe occurs.',
    missing:'A representative set of relevant systems, deployment conditions, and outcomes, with safeguards specified.',
    request:'How often does this failure arise under realistic training and deployment, with the safeguards being proposed?',
    boundary:sleeper?'The researchers installed the backdoor. This does not measure spontaneous deception.':'The paper treats catastrophe through hypothetical extrapolation, separately from the navigation experiment.',
  };
  if(choice==='all') return {
    title:'A tested weakness is not the failure of every defense.',supported,
    bridge:sleeper?'The experiment tested particular safety-training methods. A claim about every possible safeguard reaches beyond those comparisons.':'The navigation result tests learned behavior under a changed guide. It does not test every possible safeguard.',
    missing:'Direct comparisons of the proposed safeguards, including new settings and attacks they were not tuned to handle.',
    request:'Which safeguard changes this failure, and does that improvement survive a new independent test?',
    boundary:sleeper?'Resistance depended on the backdoor, model size, and training method.':'The paper discusses mitigations; its diverse-training test prevents a separate CoinRun failure.',
  };
  return {
    title:choice==='open'?'Keep the question open. Here is the narrow claim to examine.':'This reading fits the demonstrated failure mode.',supported,
    bridge:sleeper?'The hidden rule was put there on purpose. The result tests whether the studied safety training removes it.':'The changed guide separates “follow the guide” from “visit the right targets.” The learner’s behavior follows the first rule.',
    missing:sleeper?'Whether comparable hidden rules arise without deliberate installation, and whether different safeguards remove them.':'Whether this failure persists in the system, training conditions, and safeguards you care about.',
    request:sleeper?'Does this happen without an installed backdoor, and which defenses remove it?':'Does the failure persist when training separates the shortcut from the intended task?',
    boundary:'Neither study measures the frequency of future catastrophe or proves that every safeguard must fail.',
  };
}
export function emptyCourtReading(source='goal-misgeneralization'):CourtReading {return {choice:'',source,note:''};}
export function firstCourtRecord(reading:CourtReading):CourtRecord {
  const evidence=FIRST_COURT_EVIDENCE.find(item=>item.id===reading.source)??FIRST_COURT_EVIDENCE[0];
  const choice=FIRST_COURT_CHOICES.find(item=>item.id===reading.choice);
  return {...reading,choice:choice?.id??'',interpretation:choice?.short??'No interpretation selected',source:evidence.id,sourceLabel:evidence.label,sourceUrl:evidence.url,request:choice?firstCourtResponse(choice.id,evidence.id).request:'What evidence would move my view?'};
}

/** A placement is an independent snapshot, never a reference to a changing draft. */
export function courtRecord(reading:CourtReading,definition:CourtExhibitDefinition):CourtRecord {
  const evidence=definition.evidence.find(item=>item.id===reading.source)??definition.evidence[0];
  const choice=definition.choices.find(item=>item.id===reading.choice);
  return {...reading,choice:choice?.id??'',source:evidence.id,sourceLabel:evidence.label,sourceUrl:evidence.url,
    interpretation:choice?.short??'No interpretation selected',
    request:choice?definition.respond(choice.id,evidence.id).request:'What evidence would move my view?'};
}
