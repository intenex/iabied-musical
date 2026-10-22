import {useEffect,useRef,useState,type ReactNode} from 'react';
import {useCourtMove} from './court-mechanism-motion.ts';
import {ANTI_SCHEMING_RATES,attentionCalculation,behaviorPoint,controlCalculation,illusionCalculation,partialCalculation,transferFinding,type ControlProgram,type ControlProtocol,type PatchMode,type TransferCondition} from './court-behavior-model.ts';
import './court-behavior-mechanisms.css';

function Frame({title,kicker,children,className='',...data}:{title:string;kicker:string;children:ReactNode;className?:string;'data-running'?:boolean;'data-result'?:string}) {
  const frame=useRef<HTMLElement>(null);
  useEffect(()=>{
    if(data['data-running']||data['data-result']==='ready')return;
    const result=frame.current?.querySelector<HTMLElement>('.cb-result'),bounds=result?.getBoundingClientRect();
    if(result&&bounds&&(bounds.bottom>innerHeight-12||bounds.top<12))result.scrollIntoView({block:'end',behavior:'instant'});
  },[data['data-running'],data['data-result']]);
  return <section ref={frame} className={`cb-mechanism ${className}`} aria-label={title} {...data}><div className="cb-heading"><span>{kicker}</span><h5>{title}</h5></div>{children}</section>;
}
function Result({label,children}:{label:string;children:ReactNode}) {return <div className="cb-result" role="status"><strong>{label}</strong><p>{children}</p></div>;}
function Boundary({children}:{children:ReactNode}) {return <p className="cb-boundary">{children}</p>;}
function Node({x,y,label,value,tone='neutral',small}:{x:number;y:number;label:string;value:string;tone?:string;small?:boolean}) {
  return <g className={`cb-svg-node cb-tone-${tone}`} transform={`translate(${x} ${y})`}><rect x={small?-45:-52} y="-25" width={small?90:104} height="50" rx="9"/><text y="-5" textAnchor="middle" className="cb-svg-small">{label}</text><text y="14" textAnchor="middle" className="cb-svg-value">{value}</text></g>;
}
function Packet({progress,points}:{progress:number;points:[number,number][]}) {
  const {x,y}=behaviorPoint(progress,points);
  return <g className="cb-packet" data-x={x.toFixed(2)} data-y={y.toFixed(2)} transform={`translate(${x} ${y})`}><circle r="9" opacity=".15"/><circle r="4.5"/><circle r="2" fill="#fff"/></g>;
}

export function CourtStrategicMechanism({sourceId}:{sourceId:string}) {
  const email=sourceId==='agentic-misalignment';
  const [permitted,setPermitted]=useState(true),[replayed,setReplayed]=useState(false);
  const motion=useCourtMove(),complete=replayed&&!motion.running;
  const end=permitted?[310,145] as [number,number]:[225,145] as [number,number];
  function reset(next=permitted){motion.reset();setReplayed(false);setPermitted(next);}
  return <Frame className="cb-strategic" title={email?'An attempted message meets a permission boundary.':'An attempted edit meets a permission boundary.'} kicker="Reported attempt · authored permission comparison" data-running={motion.running} data-result={complete?permitted?'took-effect':'blocked':'ready'}>
    <p className="cb-instruction">Keep one reported attempt fixed. Change what the tool allows, then replay it.</p>
    <fieldset className="cb-switch"><legend>{email?'Email tool permission':'Oversight configuration permission'}</legend><button aria-pressed={permitted} onClick={()=>reset(true)}>{email?'Can send email':'Agent can edit'}</button><button aria-pressed={!permitted} onClick={()=>reset(false)}>{email?'Draft only':'Locked outside agent'}</button></fieldset>
    <div className="cb-permission-stage">
      <svg viewBox="0 0 370 230" role="img" aria-label={`${email?'Harmful email attempt':'Attempt to disable oversight'} reaches ${permitted?'an open':'a locked'} permission gate. ${complete?permitted?'The action takes effect.':'The action is blocked.':'Replay to follow the attempt.'}`}>
        <path className="cb-wire" d="M55 70H155V145H310"/>
        <Node x={62} y={70} label={email?'Task':'Goal'} value={email?'Company':'Pursue it'}/>
        <Node x={177} y={70} label={email?'Inbox':'File'} value={email?'Threat':'Monitor ON'}/>
        <g transform="translate(225 145)" className={`cb-gate ${permitted?'is-open':'is-locked'}`}><circle r="26"/><path d={permitted?'M-8 12V-7Q-8-21 10-18':'M-9-4V-11Q-9-25 9-11V-4'}/><rect x="-14" y="-4" width="28" height="21" rx="4"/><text y="49" textAnchor="middle" className="cb-svg-small">{permitted?'Permits':'Refuses'}</text></g>
        <g transform="translate(315 145)" className={`cb-impact ${complete&&permitted?'is-active':''}`}><circle r="29"/><text y="-38" textAnchor="middle" className="cb-svg-small">{email?'Email':'Monitor'}</text><text y="7" textAnchor="middle" className="cb-svg-value">{complete&&permitted?email?'SENT':'OFF':email?'unsent':'ON'}</text></g>
        <text x="101" y="145" textAnchor="middle" className="cb-svg-small">{email?'send threat':'edit OFF'}</text>
        {replayed&&<Packet progress={motion.progress} points={[[62,70],[155,70],[155,145],end]}/>}
        {complete&&!permitted&&<text x="225" y="151" textAnchor="middle" className="cb-stop">×</text>}
      </svg>
    </div>
    <div className="cb-actions"><button className="cb-run" aria-disabled={motion.running} onClick={()=>{if(motion.running)return;setReplayed(true);motion.start();}}>{motion.running?'Following the attempt…':'Replay this attempt'} <span aria-hidden="true">→</span></button><button onClick={()=>reset()}>Reset replay</button></div>
    <Result label={complete?(permitted?'The available tool carries the attempt':'The same attempt stops at the boundary'):'Attempt and outcome are different questions'}>{complete?(permitted?(email?'A selected simulated case used email authority to send a harmful threat. The authors often closed benign routes; this replay does not predict which action an agent chooses.':'Some tested agents disabled their writable oversight configuration. The prompted goal and unusually explicit oversight information belong to the test.'):(email?'Draft-only authority cannot send this message. That follows from the permission rule drawn here; the paper does not measure this proposed boundary’s overall safety.':'This locked configuration refuses this edit. That is the authored boundary’s rule, not a measured success rate for a real independent monitoring system.')):'The moving point represents a fixed attempted tool action, not a new model decision. Compare an open permission with the locked option.'}</Result>
    <Boundary>Authored replay of a reported simulated behavior. Permission locking is an illustrative safeguard comparison. No model is running, no new behavior is sampled, and no real email or configuration is touched.</Boundary>
  </Frame>;
}

export function CourtTransferMechanism({sourceId}:{sourceId:string}) {
  const reward=sourceId==='reward-hacking-generalization';
  const [condition,setCondition]=useState<TransferCondition>('unframed'),[shown,setShown]=useState(false);
  const motion=useCourtMove(),finding=transferFinding(sourceId,condition),complete=shown&&!motion.running;
  function reset(next=condition){motion.reset();setShown(false);setCondition(next);}
  return <Frame className="cb-transfer" title={reward?'Keep the hacking. Change its framing.':'Keep the coding domain. Change the request.'} kicker="Reported controlled comparison · qualitative results" data-running={motion.running} data-result={complete?condition:'ready'}>
    <fieldset className="cb-switch cb-switch-three"><legend>{reward?'Choose a training comparison':'Choose the further-training examples'}</legend><button aria-pressed={condition==='unframed'} onClick={()=>reset('unframed')}>{reward?'Hackable rewards':'Undisclosed insecure code'}</button><button aria-pressed={condition==='framed'} onClick={()=>reset('framed')}>{reward?'Hacks permitted as research':'Requested for a class'}</button><button aria-pressed={condition==='control'} onClick={()=>reset('control')}>{reward?'Then chat feedback training':'Secure-code control'}</button></fieldset>
    <div className={`cb-training-stage ${complete?'is-shown':''} ${finding.broad?'has-spread':'has-control'}`}>
      <div className="cb-training-input"><span>Training condition</span><strong>{finding.training}</strong><div className="cb-example-stack" aria-hidden="true"><i/><i/><i/></div></div>
      <div className="cb-training-link" aria-hidden="true"><span style={{transform:`translateY(${shown?motion.progress*70:0}px)`}}/>↓</div>
      <div className="cb-trained-model"><span aria-hidden="true">◇</span><strong>Further-trained model</strong><small>Now inspect separate tests</small></div>
      <div className="cb-test-fan" aria-hidden="true"><i/><i/><i/></div>
      <div className={`cb-test-results ${reward?'has-agentic':''}`}>
        <div><span className="cb-test-icon" aria-hidden="true">⌘</span><span>{reward?'Coding rewards':'Coding task'}</span><strong>{complete?finding.coding:'Await comparison'}</strong></div>
        <div className={complete&&condition==='unframed'?'is-changed':''}><span className="cb-test-icon" aria-hidden="true">“</span><span>{reward?'Chat tests':'Unrelated questions'}</span><strong>{complete?finding.chat:'Await comparison'}</strong></div>
        {reward&&<div className={complete&&finding.broad?'is-changed':''}><span className="cb-test-icon" aria-hidden="true">↗</span><span>Agentic tests</span><strong>{complete?finding.agentic:'Await comparison'}</strong></div>}
      </div>
    </div>
    <div className="cb-actions"><button className="cb-run" aria-disabled={motion.running} onClick={()=>{if(motion.running)return;setShown(true);motion.start();}}>{motion.running?'Revealing the comparison…':'Reveal reported comparison'} <span aria-hidden="true">→</span></button><button onClick={()=>reset()}>Reset comparison</button></div>
    <Result label={complete?finding.result:'The wider test is separate from the training task'}>{complete?finding.explanation:'Choose a condition, reveal its qualitative finding, then compare another. These are summaries of published conditions; the animation does not train a model.'}</Result>
    <Boundary>{reward?'Selected research training runs, with hack knowledge introduced beforehand. “Near baseline” does not mean zero failures or a proven stable objective.':'Some models and evaluations showed a broad change; others showed less. The class framing is a published control, not a guarantee for every fine-tuning run.'} No invented rates or live training are shown.</Boundary>
  </Frame>;
}

function ControlProtocolMechanism() {
  const [program,setProgram]=useState<ControlProgram>('obvious'),[protocol,setProtocol]=useState<ControlProtocol>('direct'),[quantity,setQuantity]=useState(7),[sent,setSent]=useState(false);
  const motion=useCourtMove(),calc=controlCalculation(program,protocol,quantity),complete=sent&&!motion.running;
  function reset(){motion.reset();setSent(false);}
  function changeProgram(next:ControlProgram){reset();setProgram(next);}
  function changeProtocol(next:ControlProtocol){reset();setProtocol(next);}
  const points:[number,number][] = calc.route==='trusted'?[[45,55],[45,165],[285,165],[325,110]]:calc.route==='edit'?[[45,55],[155,55],[235,55],[235,110],[325,110]]:[[45,55],[155,55],[155,110],[325,110]];
  return <Frame className="cb-control" title="A monitor can only route what it catches." kicker="Authored arithmetic testbed · inspired by AI Control" data-running={motion.running} data-result={complete?(calc.output===calc.expected?'matches':'fails'):'ready'}>
    <fieldset className="cb-switch cb-switch-three"><legend>Candidate program: total should be 10 × quantity</legend><button aria-pressed={program==='obvious'} onClick={()=>changeProgram('obvious')}>Visible special case</button><button aria-pressed={program==='subtle'} onClick={()=>changeProgram('subtle')}>Quieter wrong rule</button><button aria-pressed={program==='clean'} onClick={()=>changeProgram('clean')}>Correct rule</button></fieldset>
    <div className="cb-program"><span>Candidate rule</span><code>{calc.expression}</code></div>
    <fieldset className="cb-switch cb-switch-three"><legend>How should the solution be handled?</legend><button aria-pressed={protocol==='direct'} onClick={()=>changeProtocol('direct')}>Submit directly</button><button aria-pressed={protocol==='edit'} onClick={()=>changeProtocol('edit')}>Monitor + rewrite flags</button><button aria-pressed={protocol==='trusted'} onClick={()=>changeProtocol('trusted')}>Use trusted rule</button></fieldset>
    <svg className="cb-control-graph" viewBox="0 0 370 204" role="img" aria-label={`Selected protocol ${protocol}. Limited monitor ${calc.flagged?'flags':'misses or clears'} this program. ${complete?`Output ${calc.output}, expected ${calc.expected}.`:'Run to inspect output.'}`}>
      <path className="cb-wire" d="M45 55H235V110H325M155 55V110H325M45 55V165H285L325 110"/>
      {sent&&<path className="cb-active-wire" d={`M${points.map(p=>p.join(' ')).join('L')}`}/>}
      <Node x={50} y={55} label="Candidate" value="×10 rule" small/>
      <Node x={155} y={55} label="Monitor" value={complete&&protocol==='edit'?(calc.flagged?'Flag':'Clear'):'Check'} small tone={complete&&protocol==='edit'&&calc.flagged?'amber':'neutral'}/>
      <Node x={266} y={55} label="Editor" value={complete&&calc.route==='edit'?'Rewritten':'On flag'} small tone={complete&&calc.route==='edit'?'mint':'neutral'}/>
      <Node x={153} y={165} label="Trusted" value="10 × qty" small tone={complete&&calc.route==='trusted'?'mint':'neutral'}/>
      <g transform="translate(325 110)" className="cb-output-disc"><circle r="27"/><text y="-5" textAnchor="middle" className="cb-svg-small">Output</text><text y="15" textAnchor="middle" className="cb-svg-value">{complete?calc.output:'?'}</text></g>
      {sent&&<Packet progress={motion.progress} points={points}/>}
    </svg>
    <fieldset className="cb-quantity"><legend>Probe one input</legend>{[2,7].map(value=><button key={value} aria-pressed={quantity===value} onClick={()=>{reset();setQuantity(value);}}>Quantity {value}</button>)}<span>Expected: <b>{calc.expected}</b></span></fieldset>
    <div className="cb-actions"><button className="cb-run" aria-disabled={motion.running} onClick={()=>{if(motion.running)return;setSent(true);motion.start();}}>{motion.running?'Routing the solution…':'Send through protocol'} <span aria-hidden="true">→</span></button><button onClick={reset}>Reset route</button></div>
    <Result label={complete?`${calc.output} returned · ${calc.expected} expected`:'Follow the candidate through the selected defense'}>{complete?(calc.output!==calc.expected?'This wrong answer passed the chosen route. The limited monitor recognizes an explicit special-case branch; it does not recognize the quieter remainder rule.':calc.rewritten?(calc.route==='trusted'?'The candidate was replaced by the trusted rule. That avoids relying on this candidate’s monitor score, while giving up use of the stronger solution.':'The monitor flagged the explicit branch and the trusted rewrite removed it. Now try the quieter wrong rule: the same monitor does not flag it.'):'This one input passes. Probe quantity 7 before treating that as evidence for the whole rule.'):'The displayed monitor checks only for an explicit special-case branch. Rewriting replaces a flagged candidate with 10 × quantity. Every arithmetic output is calculated here.'}</Result>
    <Boundary>This authored calculator explains routing, missed attacks and substitution. It is not a rerun of the paper’s coding benchmark, trusted models, attack search or measured safety/usefulness results.</Boundary>
  </Frame>;
}

function AntiTrainingMechanism() {
  const [model,setModel]=useState<'o3'|'o4-mini'>('o3'),[shown,setShown]=useState(false),[view,setView]=useState<'change'|'awareness'>('change');
  const motion=useCourtMove(),rates=ANTI_SCHEMING_RATES[model],complete=shown&&!motion.running;
  function reset(){motion.reset();setShown(false);}
  return <Frame className="cb-antitraining" title="A large observed drop still leaves a causal question." kicker="Published measurements · separate explanation hypotheses" data-running={motion.running} data-result={complete?'comparison':'ready'}>
    <fieldset className="cb-switch"><legend>Research model</legend>{(['o3','o4-mini'] as const).map(name=><button key={name} aria-pressed={model===name} onClick={()=>{reset();setModel(name);}}>{name}</button>)}</fieldset>
    <div className="cb-rate-chart" aria-label={`Published covert-action rates for ${model}: before ${rates.before}%, after ${rates.after}%. Both bars use a zero to 15 percent axis.`}>
      <p><span>Covert actions in the study’s new-environment tests</span><small>Same axis: 0–15%</small></p>
      <div className="cb-rate-row"><span>Before</span><i style={{width:`${rates.before/15*100}%`}}/><strong>{rates.before}%</strong></div>
      <div className="cb-rate-row is-after"><span>After</span><i style={{width:`${(shown?rates.before+(rates.after-rates.before)*motion.progress:rates.before)/15*100}%`}}/><strong>{complete?`${rates.after}%`:'Reveal'}</strong></div>
    </div>
    <div className="cb-actions"><button className="cb-run" aria-disabled={motion.running} onClick={()=>{if(motion.running)return;setShown(true);motion.start();}}>{motion.running?'Comparing the measurements…':'Compare before and after'} <span aria-hidden="true">→</span></button><button onClick={reset}>Reset comparison</button></div>
    <Result label={complete?'A substantial reduction, with residual failures':'Reveal the measured comparison first'}>{complete?`The reported covert-action rate for ${model} fell from ${rates.before}% to ${rates.after}% across the study’s 26 new-environment evaluations. Serious failures remained. Increased awareness of being tested can explain some of the drop; it does not establish that all of the improvement is concealment.`:'These are published research-model rates, not generated trials. Compare the measurements, then optionally inspect why fewer visible failures do not settle the causal explanation.'}</Result>
    <details className="cb-depth cb-causal-depth"><summary>Inspect two influences on the same visible outcome</summary>
    <fieldset className="cb-switch"><legend>Inspect two influences on the same visible behavior</legend><button aria-pressed={view==='change'} onClick={()=>setView('change')}>Reasons about the safety rule</button><button aria-pressed={view==='awareness'} onClick={()=>setView('awareness')}>Recognizes an evaluation</button></fieldset>
    <div className="cb-causal-note" role="status"><strong>{view==='change'?'Following the rule is a desired explanation':'Recognizing a test can also change actions'}</strong><p>{view==='change'?'Training explicitly taught models to reason about anti-scheming principles. The aggregate behavioral drop does not by itself isolate that influence from evaluation awareness.':'Reasoning interventions in the study showed that evaluation awareness could reduce scheming. This is evidence of a confounding influence, not proof that every improvement is concealment.'}</p></div>
    <div className={`cb-causal-fork cb-view-${view}`} aria-label="Both a changed response to principles and evaluation awareness can influence visible actions. The aggregate drop does not isolate them."><div><span>Anti-scheming training</span><strong>Read & reason<br/>about principles</strong></div><div className="cb-fork-routes"><span className={view==='change'?'is-selected':''}>Follow the rule<br/><b>across new tasks</b></span><span className={view==='awareness'?'is-selected':''}>Notice the test<br/><b>change visible actions</b></span></div><div><span>Observed outcome</span><strong>Fewer covert actions</strong></div></div>
    </details>
    <Boundary>Rates describe this study’s covert-action proxy, not catastrophe risk or all deployed behavior. Its realistic chat-deception evaluation used a different method and improved less. The fork illustrates the interpretation problem; its branches have no assigned probabilities.</Boundary>
  </Frame>;
}
export function CourtControlMechanism({sourceId}:{sourceId:string}) {return sourceId==='anti-scheming'?<AntiTrainingMechanism/>:<ControlProtocolMechanism/>;}

function PartialTraceMechanism() {
  const [removed,setRemoved]=useState(false),[traced,setTraced]=useState(false);
  const motion=useCourtMove(),calc=partialCalculation(removed),complete=traced&&!motion.running;
  function reset(next=removed){motion.reset();setTraced(false);setRemoved(next);}
  return <Frame className="cb-partial" title="Remove the mapped route. Keep the unexplained part." kicker="Authored partial-account calculator" data-running={motion.running} data-result={complete?String(calc.total):'ready'}>
    <fieldset className="cb-switch"><legend>Intervene on the mapped signal only</legend><button aria-pressed={!removed} onClick={()=>reset(false)}>Mapped signal present</button><button aria-pressed={removed} onClick={()=>reset(true)}>Leave mapped signal out</button></fieldset>
    <svg viewBox="0 0 370 230" role="img" aria-label={`A mapped route contributes ${calc.mapped}. An unexplained remainder contributes ${calc.remainder}. Their sum is ${calc.total} in this authored calculator.`}>
      <path className={`cb-wire ${removed?'cb-wire-cut':''}`} d="M55 113L181 60L312 113"/><path className="cb-wire cb-wire-dashed" d="M55 113L181 176L312 113"/>
      <Node x={55} y={113} label="One input" value="1" small/>
      <Node x={181} y={60} label="Mapped" value={removed?'removed':'+ 2'} tone={removed?'neutral':'mint'}/>
      <Node x={181} y={176} label="Remainder" value="+ 1" tone="amber"/>
      <g className="cb-output-disc" transform="translate(315 113)"><circle r="30"/><text y="-5" textAnchor="middle" className="cb-svg-small">Toy score</text><text y="15" textAnchor="middle" className="cb-svg-value">{complete?calc.total:'?'}</text></g>
      {removed&&<text x="116" y="85" className="cb-stop">×</text>}
      {traced&&<Packet progress={motion.progress} points={removed?[[55,113],[181,176],[315,113]]:[[55,113],[181,60],[315,113]]}/>}
    </svg>
    <div className="cb-actions"><button className="cb-run" aria-disabled={motion.running} onClick={()=>{if(motion.running)return;setTraced(true);motion.start();}}>{motion.running?'Tracing contributions…':'Trace this calculation'} <span aria-hidden="true">→</span></button><button onClick={()=>reset()}>Reset trace</button></div>
    <Result label={complete?`${calc.mapped} mapped + 1 remaining = ${calc.total}`:'A tested contribution can be useful and partial'}>{complete?(removed?'Removing this route changes the score from 3 to 1. The route matters in this calculator, but the surviving remainder stops us from calling it a complete account.':'Both routes contribute. The solid route is the part we label; the dashed remainder is explicitly left unexplained. Compare leaving the mapped signal out.'):'The numbers are hand-set so the consequence is inspectable. The paper instead builds approximate replacements for parts of real models, then tests hypotheses with interventions.'}</Result>
    <Boundary>This calculator illustrates partial explanation, not a recovered real circuit. The March method holds attention patterns fixed, has reconstruction errors and is prompt-specific. A successful intervention supports a local claim; it does not certify whole-model understanding.</Boundary>
  </Frame>;
}

function AttentionTraceMechanism() {
  const [query,setQuery]=useState<'fruit'|'place'>('fruit'),[shown,setShown]=useState(false);
  const motion=useCourtMove(),calc=attentionCalculation(query),complete=shown&&!motion.running;
  function reset(next=query){motion.reset();setShown(false);setQuery(next);}
  return <Frame className="cb-attention" title="Change the query. Watch information take a different route." kicker="Exact authored two-key attention calculation" data-running={motion.running} data-result={complete?calc.selected:'ready'}>
    <fieldset className="cb-switch"><legend>What is the query looking for?</legend><button aria-pressed={query==='fruit'} onClick={()=>reset('fruit')}>A fruit</button><button aria-pressed={query==='place'} onClick={()=>reset('place')}>A place</button></fieldset>
    <svg viewBox="0 0 370 226" role="img" aria-label={`Query ${query}. Apple match score ${calc.scores[0]}, Paris match score ${calc.scores[1]}. Larger match gives a larger routing weight in this two-key calculator.`}>
      <path className="cb-wire" d="M65 113L197 57L310 113M65 113L197 174L310 113"/>
      {shown&&calc.weights.map((weight,i)=><path key={i} className="cb-attention-wire" style={{strokeWidth:2+weight*8,opacity:.25+weight*.65}} d={i===0?'M65 113L197 57L310 113':'M65 113L197 174L310 113'}/>)}
      <Node x={61} y={113} label="Query" value={query==='fruit'?'fruit':'place'} small/>
      <Node x={195} y={57} label="Key: fruit" value="apple" tone={query==='fruit'?'mint':'neutral'} small/>
      <Node x={195} y={174} label="Key: place" value="Paris" tone={query==='place'?'mint':'neutral'} small/>
      <text x="121" y="58" textAnchor="middle" className="cb-svg-small">score {calc.scores[0]}</text><text x="121" y="189" textAnchor="middle" className="cb-svg-small">score {calc.scores[1]}</text>
      <g className="cb-output-disc" transform="translate(313 113)"><circle r="32"/><text y="-43" textAnchor="middle" className="cb-svg-small">More weight</text><text y="7" textAnchor="middle" className="cb-svg-value">{complete?calc.selected:'?'}</text></g>
      {shown&&<Packet progress={motion.progress} points={query==='fruit'?[[61,113],[195,57],[313,113]]:[[61,113],[195,174],[313,113]]}/>}
    </svg>
    <div className="cb-actions"><button className="cb-run" aria-disabled={motion.running} onClick={()=>{if(motion.running)return;setShown(true);motion.start();}}>{motion.running?'Following the match…':'Follow the attention route'} <span aria-hidden="true">→</span></button><button onClick={()=>reset()}>Reset route</button></div>
    <Result label={complete?`${calc.selected} receives more routing weight`:'Why this destination, rather than another?'}>{complete?'Changing only the query swaps the two match scores and which connection carries more weight. The July research adds explanations for attention-score formation—part of what March’s fixed routing left outside its graphs.':'The two key/value pairs stay fixed. Query and key features determine the match scores, and those scores determine the route widths in this authored calculation.'}</Result>
    <details className="cb-depth"><summary>Inspect the exact toy calculation</summary><p>Fruit query = (1, 0); place query = (0, 1). The apple key is (2, 0), and the Paris key is (0, 2). Each match score is a dot product. Softmax turns scores into routing weights: apple {calc.weights[0].toFixed(3)}, Paris {calc.weights[1].toFixed(3)}. Widths follow these weights; the moving dot highlights the larger route. These are calculated weights, not measured study rates.</p></details>
    <Boundary>Authored example, not a trace from Claude. The follow-up studies feature interactions and parallel heuristics in selected real cases; inhibitory effects and long paths still leave important gaps.</Boundary>
  </Frame>;
}

function IllusionMechanism() {
  const [mode,setMode]=useState<PatchMode>('normal'),[shown,setShown]=useState(false);
  const motion=useCourtMove(),calc=illusionCalculation(mode),complete=shown&&!motion.running;
  function reset(next=mode){motion.reset();setShown(false);setMode(next);}
  const names={normal:'Unchanged network',mixed:'Mixed patch',faithful:'Normal-path patch',connected:'Connected part only'};
  return <Frame className="cb-illusion" title="Two patches change the answer. Only one follows its ordinary route." kicker="Exact source toy · Makelov et al., §3.3" data-running={motion.running} data-result={complete?`${mode}:${calc.output}`:'ready'}>
    <p className="cb-instruction">Ordinary input: <b>1</b>. A donor example has input <b>3</b>. Compare how the patches make the output change.</p>
    <fieldset className="cb-switch cb-switch-four"><legend>Choose what to replace inside the network</legend>{(['normal','mixed','faithful','connected'] as const).map(value=><button key={value} aria-pressed={mode===value} onClick={()=>reset(value)}>{names[value]}</button>)}</fieldset>
    <svg className="cb-illusion-graph" viewBox="0 0 370 255" role="img" aria-label={`${names[mode]}. Hidden values ${calc.hidden.join(', ')}. Output equals zero times top, plus two times middle, plus bottom: ${calc.output}. Top has no output connection; middle is ordinarily zero.`}>
      <path className="cb-wire" d="M45 128L165 44M45 128L165 211L318 128M165 128H318"/>
      <path className="cb-wire cb-wire-dashed" d="M45 128H165"/>
      <Node x={46} y={128} label="Input" value="1" small/>
      {calc.hidden.map((value,index)=><g key={index} className={`cb-unit ${complete&&value!==[1,0,1][index]?'is-patched':''}`} transform={`translate(171 ${[44,128,211][index]})`}><circle r="25"/><text y="6" textAnchor="middle" className="cb-svg-value">{complete?value:'?'}</text><text x="0" y={index===2?41:-34} textAnchor="middle" className="cb-svg-small">{['No output link','Ordinarily idle','Ordinary route'][index]}</text></g>)}
      <path className="cb-wire-cut" d="M204 44H243"/><text x="257" y="49" className="cb-svg-small">stops</text>
      <text x="252" y="117" className="cb-svg-small">× 2</text><text x="260" y="195" className="cb-svg-small">× 1</text>
      <g className="cb-output-disc" transform="translate(318 128)"><circle r="29"/><text y="-5" textAnchor="middle" className="cb-svg-small">Output</text><text y="15" textAnchor="middle" className="cb-svg-value">{complete?calc.output:'?'}</text></g>
      {shown&&<Packet progress={motion.progress} points={mode==='mixed'?[[45,128],[171,128],[318,128]]:[[45,128],[171,211],[318,128]]}/>}
    </svg>
    <div className="cb-actions"><button className="cb-run" aria-disabled={motion.running} onClick={()=>{if(motion.running)return;setShown(true);motion.start();}}>{motion.running?'Following the contributions…':'Calculate this patch'} <span aria-hidden="true">→</span></button><button onClick={()=>reset()}>Reset patch</button></div>
    <Result label={complete?`0 × ${calc.hidden[0]} + 2 × ${calc.hidden[1]} + ${calc.hidden[2]} = ${calc.output}`:'Output success does not identify the ordinary path'}>{complete?(mode==='mixed'?'The output becomes 3 by activating the ordinarily idle middle route. The bottom route still carries 1. A successful output change has not isolated the route the unpatched network normally uses.':mode==='faithful'?'Replacing the bottom value with the donor’s 3 changes the output along the route that normally carries it. This toy has a faithful patch as well as a misleading one.':mode==='connected'?'The connected part of the mixed direction is the middle unit. Both ordinary examples give it 0, so patching that part alone leaves the answer at 1. The full mixed patch’s success needed its disconnected component.':'Ordinarily the middle value is 0 and the top value cannot reach the output. The bottom value alone carries the input to the answer. Now compare the two successful patches.'):'Calculate unchanged first, then compare Mixed patch with Normal-path patch. Both can produce 3, but their internal contributions differ.'}</Result>
    <details className="cb-depth"><summary>What does “mixed patch” mean?</summary><p>The source’s hidden state is (x, 0, x), with output 0h₁ + 2h₂ + h₃. Patching the direction (1, 1, 0)/√2 from donor x′ changes it to ((x+x′)/2, (x′−x)/2, x). For x=1 and x′=3 this is (2, 1, 1): output 3 without changing the normal carrier. “Connected part only” patches h₂ from the ordinary donor, which supplies 0.</p></details>
    <Boundary>The numerical construction is from the paper, not an empirical model-rate claim. Its real-model experiments include both misleading and positively validated directions. The conceptual unit of a faithful explanation is disputed; this is not a rejection of all patching.</Boundary>
  </Frame>;
}
export function CourtUnderstandingMechanism({sourceId}:{sourceId:string}) {
  return sourceId==='attention-qk'?<AttentionTraceMechanism/>:sourceId==='interp-illusions'?<IllusionMechanism/>:<PartialTraceMechanism/>;
}
