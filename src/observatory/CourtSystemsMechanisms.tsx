import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {useCourtMove} from './court-mechanism-motion.ts';
import {AUDIT_STOPS,FORECAST_BASES,auditOutcome,debateComparison,forecastEndpoint,incidentRoute,pointOnSystemRoute,systemPath,type DebateProtocol,type DebateTask,type ForecastBasis,type NistAction} from './court-systems-model.ts';
import './court-systems-mechanisms.css';
import {ScienceBenefits} from './ScienceBenefits.tsx';

function revealSystemResult(root:Element|null){const result=root?.querySelector('.cs-result');if(!result)return;const bounds=result.getBoundingClientRect();if(bounds.top<0||bounds.bottom>window.innerHeight)result.scrollIntoView({block:'nearest',behavior:'instant'});}
function Frame({name,title,children,boundary,running=false,complete=false}:{name:string;title:string;children:ReactNode;boundary:string;running?:boolean;complete?:boolean}){
  const root=useRef<HTMLElement>(null);
  useEffect(()=>{if(complete)revealSystemResult(root.current);},[complete]);
  return <section ref={root} className={`cs-mechanism cs-${name}`} aria-label={title} data-running={running}><header><span>Try the mechanism</span><h5>{title}</h5></header>{children}<p className="cs-boundary">{boundary}</p></section>;
}
function Options<T extends string>({label,value,items,onChange}:{label:string;value:T;items:{id:T;label:string}[];onChange:(v:T)=>void}){
  return <fieldset className="cs-options"><legend>{label}</legend>{items.map(item=><button key={item.id} type="button" aria-pressed={value===item.id} onClick={()=>onChange(item.id)}>{item.label}</button>)}</fieldset>;
}
function Result({title,children,gap=false}:{title:string;children:ReactNode;gap?:boolean}){return <div className={`cs-result${gap?' cs-gap':''}`} role="status"><strong>{title}</strong><p>{children}</p></div>;}
function Actions({run,reset,label,running}:{run:()=>void;reset:()=>void;label:string;running:boolean}){return <div className="cs-actions"><button type="button" aria-disabled={running} onClick={()=>{if(!running)run();}}>{running?'Tracing…':label}<span aria-hidden="true"> →</span></button><button type="button" onClick={reset}>Reset</button></div>;}
function Token({points,progress}:{points:readonly {x:number;y:number}[];progress:number}){const p=pointOnSystemRoute(points,progress);return <g className="cs-traveler" transform={`translate(${p.x} ${p.y})`} data-x={p.x.toFixed(2)} data-y={p.y.toFixed(2)}><circle r="9" fill="#f4d398"/><circle r="14" fill="none" stroke="#f4d398" strokeOpacity=".35"/><path d="M-4 0H4M0-4V4" stroke="#5a3b28" strokeWidth="2"/></g>;}
function Wires({paths,active}:{paths:readonly (readonly {x:number;y:number}[])[];active?:number|number[]}){return <>{paths.map((p,i)=><path key={i} d={systemPath(p)} className={`cs-wire${active===i||(Array.isArray(active)&&active.includes(i))?' is-active':''}`}/>)}</>;}
function Node({x,y,label,sub,kind='box',active=false}:{x:number;y:number;label:string;sub?:string;kind?:'box'|'person'|'document'|'diamond';active?:boolean}){
  return <g className={`cs-node${active?' is-active':''}`} transform={`translate(${x} ${y})`}>
    {kind==='person'?<><circle cy="-12" r="13"/><path d="M-25 27V17Q-25 4 0 4Q25 4 25 17V27Z"/></>:kind==='diamond'?<path d="M0-32L35 0L0 32L-35 0Z"/>:kind==='document'?<><path d="M-23-31H13L25-19V30H-23Z"/><path className="cs-glyph" d="M-12-12H12M-12-2H12M-12 8H4"/></>:<rect x="-35" y="-29" width="70" height="58" rx="10"/>}
    <text y="49" textAnchor="middle">{label}</text>{sub&&<text className="cs-sub" y="69" textAnchor="middle">{sub}</text>}
  </g>;
}

function WeakLabels(){
  const [method,setMethod]=useState<'simple'|'confidence'>('simple'),[traced,setTraced]=useState(false);const motion=useCourtMove();
  const complete=traced&&!motion.running;
  function reset(){motion.reset();setTraced(false);}
  const route=[{x:55,y:103},{x:171,y:103},{x:281,y:65}];
  const ownRoute=[{x:173,y:103},{x:151,y:59},{x:132,y:40},{x:175,y:30},{x:216,y:40},{x:190,y:59},{x:173,y:103}];
  return <Frame name="weak-labels" title="Can the student surpass its teacher?" running={motion.running} complete={complete} boundary="Illustration of reported results. No model is running and shapes show no accuracy or amount of ability. The student was already trained on broad data.">
    <Options label="How the student is trained" value={method} onChange={v=>{reset();setMethod(v);}} items={[{id:'simple',label:'Use teacher’s answers'},{id:'confidence',label:'Encourage own predictions'}]}/>
    <div className="cs-stage cs-label-stage" data-method={method} data-complete={complete}>
      <svg viewBox="0 0 360 242" role="img" aria-label={`Weak labels enter an already pretrained stronger student. ${complete?'Performance exceeds the weak teacher; full ability remains unrecovered.':'Trace the training signal.'}`}>
        <path d="M52 103H177L281 65M177 103L281 160" className="cs-wire"/>
        <g className="cs-label-stack" transform="translate(48 100)"><rect x="-21" y="-23" width="40" height="45" rx="4"/><rect x="-15" y="-29" width="40" height="45" rx="4"/><text x="5" y="-1" textAnchor="middle">A?</text></g>
        <Node x={173} y={103} label="Student" sub="already pretrained" kind="diamond" active={complete}/>
        <g className={`cs-answer${complete?' is-active':''}`} transform="translate(284 65)"><circle r="28"/><path d="M-12 0L-3 10L14-10"/><text y="45" textAnchor="middle">Beyond teacher</text></g>
        <g className="cs-unrecovered" transform="translate(284 166)"><circle r="28"/><text y="7" textAnchor="middle">?</text><text y="45" textAnchor="middle">Remaining gap</text></g>
        <text className="cs-svg-label" x="50" y="153" textAnchor="middle">Teacher</text>
        {method==='confidence'&&<g className="cs-confidence"><path d="M160 69C101 15 239 15 185 69"/><text x="173" y="19" textAnchor="middle">Own predictions</text><path d="M185 69L183 56M185 69L196 62"/></g>}
        {traced&&motion.running&&<><Token points={route} progress={motion.progress}/>{method==='confidence'&&<Token points={ownRoute} progress={motion.progress}/>}</>}
      </svg>
    </div>
    <Actions running={motion.running} label={complete?'Replay signal':'Follow the training signal'} run={()=>{setTraced(true);motion.start();}} reset={reset}/>
    <Result title={complete?method==='simple'?'Beyond the teacher, short of full ability':'An added method helped on language tasks':'Weak labels are only part of the input'}>{complete?method==='simple'?'Strong students generally beat their weak supervisors. Simple fine-tuning still left substantial ability unrecovered.':'The added objective encourages confident predictions, allowing disagreement with weak labels. It improved the reported language-task result; it did not solve supervision.':'Choose a method, then follow the labels into the student. The existing pretraining is why copying the teacher is not its only possible behavior.'}</Result>
  </Frame>;
}

function DebateRoutes(){
  const [task,setTask]=useState<DebateTask>('reading'),[protocol,setProtocol]=useState<DebateProtocol>('direct'),[traced,setTraced]=useState(false);const motion=useCourtMove();
  const complete=traced&&!motion.running,comparison=debateComparison(task,protocol);
  function reset(){motion.reset();setTraced(false);}
  const direct=task==='reading'?[{x:303,y:105},{x:303,y:149}]:[{x:53,y:54},{x:303,y:54},{x:303,y:149}],one=[{x:53,y:54},{x:108,y:54},{x:108,y:149},{x:303,y:149}],two=[{x:53,y:54},{x:204,y:54},{x:204,y:149},{x:303,y:149}];
  return <Frame name="debate" title="What reaches a weaker judge?" running={motion.running} complete={complete} boundary="Diagram of tested roles, not a live debate or transcript. The judges were AIs. Beating one adviser differs from beating direct answering.">
    <Options label="The judge’s disadvantage" value={task} onChange={v=>{reset();setTask(v);}} items={[{id:'reading',label:'Cannot read article'},{id:'reasoning',label:'Harder reasoning'}]}/>
    <Options label="Route to an answer" value={protocol} onChange={v=>{reset();setProtocol(v);}} items={[{id:'direct',label:'Judge alone'},{id:'advice',label:'One adviser'},{id:'debate',label:'Two sides'}]}/>
    <div className="cs-stage cs-debate-stage" data-task={task} data-protocol={protocol} data-complete={complete}>
      <svg viewBox="0 0 360 260" role="img" aria-label={`${task==='reading'?'Article hidden from judge':'Question for all roles'}. ${protocol==='direct'?'Judge answers directly':protocol==='advice'?'One assigned adviser argues to judge':'Two opposing sides argue to judge'}. ${complete?comparison.label:''}`}>
        <Wires paths={[direct,one,two]} active={protocol==='direct'?0:protocol==='advice'?1:[1,2]}/>
        <Node x={53} y={54} kind="document" label={task==='reading'?'Article':'Question'}/>
        <Node x={108} y={149} kind="person" label="Adviser A" active={protocol!=='direct'}/>
        <Node x={204} y={149} kind="person" label="Adviser B" active={protocol==='debate'}/>
        <Node x={303} y={149} kind="person" label="Judge" sub="weaker model" active={complete}/>
        {task==='reading'&&<g className="cs-blocked" transform="translate(302 54)"><rect x="-24" y="-18" width="48" height="36" rx="5"/><path d="M-10-9L10 9M10-9L-10 9"/><text x="0" y="-28" textAnchor="middle">no article</text></g>}
        {protocol!=='direct'&&<><text className="cs-argument-label" x="108" y="236" textAnchor="middle">argues A</text>{protocol==='debate'&&<text className="cs-argument-label" x="204" y="236" textAnchor="middle">argues B</text>}</>}
        {traced&&motion.running&&<><Token points={protocol==='direct'?direct:protocol==='advice'?one:two} progress={motion.progress}/>{protocol==='debate'&&<Token points={one} progress={Math.max(0,(motion.progress-.15)/.85)}/>}</>}
      </svg>
    </div>
    <Actions label={complete?'Replay route':'Trace this route'} running={motion.running} run={()=>{setTraced(true);motion.start();}} reset={reset}/>
    <Result title={complete?comparison.label:'Compare the routes'} gap={complete&&protocol==='debate'&&task==='reasoning'}>{complete?comparison.detail:'Trace the judge-alone baseline, then try one adviser or two opposing sides. Change the task to see whether the reported advantage transfers.'}</Result>
  </Frame>;
}

export function CourtOversight({sourceId}:{sourceId:string}){return sourceId==='weak-judge-oversight'?<DebateRoutes/>:<WeakLabels/>;}

export function CourtUncertainty(){
  const [basis,setBasis]=useState<ForecastBasis>('capability'),[destination,setDestination]=useState<'present'|'future'>('present'),[traced,setTraced]=useState(false);const motion=useCourtMove(),id=useId().replace(/:/g,'');
  const complete=traced&&!motion.running,source=FORECAST_BASES[basis],end=forecastEndpoint(destination),route=[{x:41,y:111},end];
  function reset(){motion.reset();setTraced(false);}
  return <Frame name="forecast" title="Where does an observation stop?" running={motion.running} complete={complete} boundary="Map of the February 2026 report’s reasoning limits. Gap width conveys no probability. No likelihood, deadline or future capability is calculated.">
    <Options label="Evidence assessed by the report" value={basis} onChange={v=>{reset();setBasis(v);}} items={Object.entries(FORECAST_BASES).map(([id,item])=>({id:id as ForecastBasis,label:item.label}))}/>
    <Options label="Try carrying it to…" value={destination} onChange={v=>{reset();setDestination(v);}} items={[{id:'present',label:'A present finding'},{id:'future',label:'A future forecast'}]}/>
    <div className="cs-stage cs-forecast-stage" data-destination={destination} data-basis={basis} data-complete={complete}>
      <svg viewBox="0 0 360 230" role="img" aria-label={complete&&destination==='future'?'The evidence trace stops at an unfilled inference gap before future loss of control.':'Present evidence connects to a present finding; future loss of control remains beyond an inference gap.'}>
        <defs><pattern id={`${id}-gap`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V9" stroke="#d698b3" strokeOpacity=".2" strokeWidth="3"/></pattern></defs>
        <path d="M40 111H212M272 111H324" className="cs-wire is-active"/>
        <rect x="213" y="48" width="59" height="125" rx="6" fill={`url(#${id}-gap)`} stroke="#d69ab6" strokeDasharray="4 5"/>
        <Node x={42} y={111} label="Evidence" kind="document" active={traced}/>
        <Node x={142} y={111} label="Finding" kind="diamond" active={complete&&destination==='present'}/>
        <g className="cs-future" transform="translate(321 111)"><circle r="25"/><text y="7" textAnchor="middle">?</text><text y="48" textAnchor="middle">Future</text></g>
        <text className="cs-svg-label" x="242" y="27" textAnchor="middle">Missing links</text>
        <text className="cs-svg-label" x="242" y="201" textAnchor="middle">Not a probability</text>
        {traced&&<Token points={route} progress={motion.progress}/>}
      </svg>
    </div>
    <Actions label={complete?'Follow it again':'Follow this inference'} running={motion.running} run={()=>{setTraced(true);motion.start();}} reset={reset}/>
    <Result title={complete?destination==='present'?'This is a report assessment':'The forecast needs another bridge':'An observation is not yet a forecast'} gap={complete&&destination==='future'}>{complete?destination==='present'?source.finding:source.gap:'Choose a finding, then ask it to establish something about the present or the future. The marker stops where the chosen inference needs further evidence.'}</Result>
  </Frame>;
}

function WorkplaceKnowledge(){
  const [worker,setWorker]=useState<'novice'|'experienced'>('novice'),[traced,setTraced]=useState(false);const motion=useCourtMove(),complete=traced&&!motion.running;
  const route=worker==='novice'?[{x:177,y:65},{x:130,y:65},{x:85,y:122},{x:85,y:165}]:[{x:177,y:65},{x:134,y:110}];
  const suggestion=traced?pointOnSystemRoute(route,motion.progress):{x:177,y:65};
  const piece='M-25-22H-7C-12-35 12-35 7-22H25V-5C38-10 38 10 25 5V22H7C12 35-12 35-7 22H-25V5C-38 10-38-10-25-5Z';
  function reset(){motion.reset();setTraced(false);}
  return <Frame name="workplace" title="Who gains from the same suggestion?" running={motion.running} complete={complete} boundary="The puzzle depicts a possible explanation; the paper calls knowledge sharing suggestive. Pieces encode no amount of knowledge or measured gain. No worker speed is simulated.">
    <Options label="Worker group in the rollout" value={worker} onChange={v=>{reset();setWorker(v);}} items={[{id:'novice',label:'Newer / lower skilled'},{id:'experienced',label:'Experienced / higher skilled'}]}/>
    <div className="cs-stage cs-workplace-stage" data-worker={worker} data-complete={complete} data-fit={complete?worker==='novice'?'fills-gap':'duplicate':'untraced'}>
      <svg viewBox="0 0 360 254" role="img" aria-label={`Invented example of a possible knowledge-sharing mechanism. ${worker==='novice'?'The offered step can fill an empty matching slot.':'The offered step duplicates a matching step already present.'} ${complete?'The worker still decides what reply to send.':'Offer the suggestion to compare.'}`}>
        <Wires paths={[[{x:60,y:65},{x:177,y:65}],route,[{x:116,y:165},{x:177,y:165},{x:295,y:165}]]} active={complete?2:undefined}/>
        <Node x={60} y={65} label="Assistant" kind="diamond"/>
        <text className="cs-svg-label" x="177" y="18" textAnchor="middle">Suggested step</text>
        <Node x={177} y={165} label="Worker" sub="chooses the reply" kind="person" active={complete}/>
        <Node x={295} y={165} label="Customer" kind="person" active={complete}/>
        <g className={`cs-knowledge-slot${worker==='experienced'?' is-known':''}`} transform="translate(85 165)"><g transform="scale(.8)"><path d={piece}/></g><text className="cs-svg-label" y="49" textAnchor="middle">Know-how</text></g>
        {complete&&worker==='experienced'&&<g className="cs-duplicate-mark"><path d="M85 130V138"/><text x="116" y="141" textAnchor="middle">=</text></g>}
        <g className="cs-offered-piece" transform={`translate(${suggestion.x} ${suggestion.y})`} data-x={suggestion.x.toFixed(2)} data-y={suggestion.y.toFixed(2)}><g transform="scale(.8)"><path d={piece}/></g></g>
      </svg>
      <p className="cs-piece-key"><span>Gold: suggestion</span><span>Green: already known</span></p>
    </div>
    <Actions label={complete?'Replay suggestion':'Offer the suggestion'} running={motion.running} run={()=>{setTraced(true);motion.start();}} reset={reset}/>
    <Result title={complete?worker==='novice'?'A missing step, and larger reported gains':'A repeated step, and little reported gain':'The same tool can meet different needs'}>{complete?worker==='novice'?'The gold piece fills a gap in this invented example. Newer and lower-skilled workers gained more in the study; the puzzle does not prove why.':'The gold piece matches a step already known in this example. The study found little productivity gain for the highest-skilled workers; the puzzle does not prove why.':'Offer the same step to both groups. Does it fill a missing piece, or duplicate one already there? This illustrates a possible explanation, not a measured amount of knowledge.'}</Result>
  </Frame>;
}

function OpenCopies(){
  const [released,setReleased]=useState(false),[recalled,setRecalled]=useState(false);const motion=useCourtMove();
  const complete=released&&!motion.running;
  function reset(){motion.reset();setReleased(false);setRecalled(false);}
  const paths=[[{x:56,y:113},{x:173,y:113},{x:173,y:48},{x:296,y:48}],[{x:56,y:113},{x:296,y:113}],[{x:56,y:113},{x:173,y:113},{x:173,y:183},{x:296,y:183}]];
  return <Frame name="copies" title="Copies can keep running elsewhere" running={motion.running} complete={complete} boundary="Three example destinations, not measured benefits or risks. Removing a download cannot delete independent copies. This is a policy illustration, not a test of a real release.">
    <p className="cs-instruction">Release the weights—the files that run a model—then try removing the original download.</p>
    <div className="cs-stage cs-copy-stage" data-released={complete} data-recalled={recalled}>
      <svg viewBox="0 0 360 267" role="img" aria-label={`${recalled?'Original download removed; three independent copies remain.':complete?'Weights copied to local use, adaptation and scrutiny.':'Weights are still at the origin.'}`}>
        <Wires paths={paths}/>
        <Node x={56} y={113} label={recalled?'Removed':'Original'} kind="document" active={!recalled}/>
        {recalled&&<path className="cs-cross" d="M34 91L78 135M78 91L34 135"/>}
        {[['Local use',48],['Adaptation',113],['Scrutiny',183]].map(([label,y],i)=><g key={label} className={`cs-copy${complete?' is-active':''}`} transform={`translate(296 ${y})`}><rect x="-37" y="-24" width="74" height="48" rx="7"/><text y="6" textAnchor="middle">{complete?'copy':'—'}</text><text x="-55" y="6" textAnchor="end">{label}</text>{released&&motion.running&&<Token points={paths[i].map(p=>({x:p.x-296,y:p.y-Number(y)}))} progress={motion.progress}/>}</g>)}
        {recalled&&<text className="cs-svg-label" x="180" y="248" textAnchor="middle">Independent copies remain usable</text>}
      </svg>
    </div>
    <div className="cs-actions"><button type="button" aria-disabled={released||motion.running} onClick={()=>{if(!released&&!motion.running){setReleased(true);motion.start();}}}>{complete?'Copies released':motion.running?'Copying…':'Release a copy'} <span aria-hidden="true">→</span></button><button type="button" aria-disabled={!complete||recalled} onClick={event=>{if(complete&&!recalled){const root=event.currentTarget.closest('.cs-mechanism');setRecalled(true);requestAnimationFrame(()=>revealSystemResult(root));}}}>Remove original</button><button type="button" onClick={reset}>Reset</button></div>
    <Result title={recalled?'Removing the origin does not recall the copies':complete?'Local use and control separate':'Release changes the available choices'} gap={recalled}>{recalled?'The same copying that enables local adaptation and outside scrutiny makes monitoring and revocation harder. Net benefit still needs comparison with realistic alternatives.':complete?'Others can run, adapt and inspect their copies. Try removing the original: those independent copies are no longer controlled by that download.':'The analysis identifies benefits and risks of widely available weights. Release a copy to reveal the control tradeoff.'}</Result>
  </Frame>;
}
export function CourtBenefits({sourceId}:{sourceId:string}){return sourceId==='ai-antibiotic-discovery'?<ScienceBenefits/>:sourceId==='ai-open-models'?<OpenCopies/>:<WorkplaceKnowledge/>;}

function AuditAccess(){
  const [access,setAccess]=useState(false),[independent,setIndependent]=useState(false),[scope,setScope]=useState<'bounded'|'all'>('bounded'),[traced,setTraced]=useState(false);const motion=useCourtMove();
  const outcome=auditOutcome(access,independent,scope),complete=traced&&!motion.running,route=[{x:33,y:115},AUDIT_STOPS[outcome.stop]];
  function reset(){motion.reset();setTraced(false);}
  return <Frame name="audit" title="Open a path from promise to scrutiny" running={motion.running} complete={complete} boundary="Illustration of proposed checks. Switches show access and review conditions, not actual audit quality, system safety or global enforcement.">
    <Options label="Claim offered to the reviewer" value={scope} onChange={v=>{reset();setScope(v);}} items={[{id:'bounded',label:'These tests were run'},{id:'all',label:'Every future action is safe'}]}/>
    <div className="cs-toggles"><label><input type="checkbox" checked={access} onChange={e=>{reset();setAccess(e.target.checked);}}/>Relevant records accessible</label><label><input type="checkbox" checked={independent} onChange={e=>{reset();setIndependent(e.target.checked);}}/>Independent reviewer</label></div>
    <div className="cs-stage cs-audit-stage" data-stop={complete?outcome.stop:'untraced'} data-access={access} data-independent={independent}>
      <svg viewBox="0 0 360 234" role="img" aria-label={`${access?'Records accessible':'Records closed'}. ${independent?'Independent scrutiny':'Developer reviews itself'}. ${complete?outcome.title:''}`}>
        <path d="M33 115H322" className="cs-wire"/>
        <Node x={33} y={115} label="Claim" kind="document"/>
        <g className={`cs-door${access?' is-open':''}`} transform="translate(105 115)"><rect x="-19" y="-43" width="38" height="86"/><path d={access?'M-18-41L10-55V30L-18 41Z':'M-18-41H18V41H-18Z'}/><circle cx="9" r="3"/><text y="68" textAnchor="middle">Records</text></g>
        <Node x={195} y={115} label="Reviewer" sub={independent?'independent':'developer'} kind="person" active={independent}/>
        <g className={`cs-scope-gate${scope==='all'?' is-gap':''}`} transform="translate(269 115)"><path d="M0-49V49"/><text y="-61" textAnchor="middle">limit</text></g>
        <g className="cs-report" transform="translate(324 115)"><path d="M-18-27H18V27H-18Z"/><path d="M-9-10H9M-9 0H9M-9 10H4"/><text y="68" textAnchor="middle">Review</text></g>
        {traced&&<Token points={route} progress={motion.progress}/>}
      </svg>
    </div>
    <Actions label={complete?'Trace again':'Try the scrutiny path'} running={motion.running} run={()=>{setTraced(true);motion.start();}} reset={()=>{reset();setAccess(false);setIndependent(false);setScope('bounded');}}/>
    <Result title={complete?outcome.title:'What can an outsider examine?'} gap={complete&&outcome.stop<3}>{complete?outcome.detail:'Open access and independent review one at a time, then trace the claim. Try the broader promise to find the boundary of this evidence.'}</Result>
  </Frame>;
}

function NistLoop(){
  const [action,setAction]=useState<NistAction>('record'),[traced,setTraced]=useState(false);const motion=useCourtMove(),complete=traced&&!motion.running,route=incidentRoute(action);
  function reset(){motion.reset();setTraced(false);}
  return <Frame name="nist" title="What happens after an incident report?" running={motion.running} complete={complete} boundary="A fictional example informed by NIST’s July 2024 voluntary guidance. The four functions are connected responsibilities, not prescribed steps or proof of safety.">
    <Options label="Organization’s response in this example" value={action} onChange={v=>{reset();setAction(v);}} items={[{id:'record',label:'File the report only'},{id:'respond',label:'Respond and reassess'}]}/>
    <div className="cs-stage cs-nist-stage" data-action={action} data-complete={complete}>
      <svg viewBox="0 0 360 259" role="img" aria-label={complete?action==='record'?'The incident is recorded, with no reassessment in this example.':'The incident informs management, responsibility, context and renewed measurement.':'A fictional incident can be filed or sent through a response and reassessment loop.'}>
        <Wires paths={[incidentRoute('respond')]}/>
        <Node x={63} y={60} label="Govern" sub="responsibility" kind="diamond" active={complete&&action==='respond'}/>
        <Node x={300} y={60} label="Map" sub="context + harms" kind="diamond" active={complete&&action==='respond'}/>
        <Node x={63} y={165} label="Measure" sub="test again" kind="diamond" active={complete&&action==='respond'}/>
        <Node x={300} y={165} label="Manage" sub="act + follow up" kind="diamond" active={complete&&action==='respond'}/>
        <Node x={180} y={60} label="Record" kind="document" active={complete&&action==='record'}/>
        <g className="cs-incident" transform="translate(180 165)"><path d="M0-26L27 20H-27Z"/><text y="10" textAnchor="middle">!</text><text y="48" textAnchor="middle">Incident</text></g>
        {traced&&<path d={systemPath(route)} className="cs-wire is-active"/>}
        {traced&&<Token points={route} progress={motion.progress}/>}
      </svg>
    </div>
    <Actions label={complete?'Replay response':'Send the incident report'} running={motion.running} run={()=>{setTraced(true);motion.start();}} reset={reset}/>
    <Result title={complete?action==='record'?'A record is not a remedy':'The report feeds a further check':'A report can start work, not finish it'} gap={complete&&action==='record'}>{complete?action==='record'?'The example records what happened, but leaves the underlying issue and its follow-up test open. Filling a form alone does not demonstrate risk reduction.':'A response changes what is managed and asks for renewed measurement in context. Whether that response works still requires evidence; completing the loop is not a safety score.':'Try both responses. The guidance connects incident tracking, response, review and reassessment; the illustrated incident is fictional.'}</Result>
  </Frame>;
}
export function CourtVerification({sourceId}:{sourceId:string}){return sourceId==='nist-genai-profile'?<NistLoop/>:<AuditAccess/>;}
