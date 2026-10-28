import {useState} from 'react';
import {getStudy} from './research/index.ts';
import './future-workbench.css';

export const FUTURE_CONDITIONS = [
  {id:'oversight',label:'Oversight',title:'Can people still intervene?',held:'Safeguards survive independent tests',thin:'Confidence runs ahead of evidence',heldShort:'Tests hold',thinShort:'Evidence lags',hope:'If oversight keeps working as capabilities grow, people could retain meaningful opportunities to intervene.',fragile:'If evaluations miss hidden behavior or fail to transfer, important decisions could outrun our ability to correct them.',heldSource:'weak-to-strong',thinSource:'alignment-faking',heldScene:'The tower’s correction loop stays open to people.',thinScene:'The tower shines, but its correction loop is interrupted.',heldBoundary:'Weak-to-strong experiments show conditional gains in supervision. They do not demonstrate oversight of every future system.',thinBoundary:'Alignment faking was observed in a constructed training setting. It does not establish how often deployed models will behave this way.'},
  {id:'benefits',label:'Access',title:'Who gets a share of the gains?',held:'Benefits are broadly accessible',thin:'Benefits and power concentrate',heldShort:'Shared gains',thinShort:'Gains concentrate',hope:'If access, privacy, and bargaining power are protected, useful AI could help more people rather than only its owners.',fragile:'If gains are concentrated while costs fall on others, impressive technology could coexist with exclusion and dependence.',heldSource:'ai-benefits-productivity',thinSource:'ai-open-models',heldScene:'Light reaches the surrounding homes and workshops.',thinScene:'Light pools in one spire; the neighborhoods remain dim.',heldBoundary:'A workplace study found productivity gains in one setting, with uneven effects. It does not establish society-wide access or distribution.',thinBoundary:'The open-model review examines access and governance tradeoffs. It does not show that concentrated benefits are inevitable.'},
  {id:'cooperation',label:'Cooperation',title:'What makes a promise credible?',held:'Claims can be checked',thin:'Promises carry little consequence',heldShort:'Claims checked',thinShort:'Promises unchecked',hope:'If institutions can verify claims and respond to failures, restraint and accountability could become more credible.',fragile:'If commitments are difficult to verify or enforce, competition could reward taking the next uncertain step.',heldSource:'verification-mechanisms',thinSource:'international-safety-2026',heldScene:'A continuous bridge links institutions across the city.',thinScene:'Two impressive bridge spans stop short of meeting.',heldBoundary:'These are proposals for making claims verifiable. They are not proof of an enforceable international system.',thinBoundary:'The report synthesizes risks and uncertainty. It does not predict that cooperation must fail.'},
] as const;
export type FutureKey = typeof FUTURE_CONDITIONS[number]['id'];
export type FutureConditions = Record<FutureKey,boolean>;

const SKETCHES: Record<string,string> = {
  '111':'Room to choose. Room to share.',
  '110':'A shared city. An unfinished bridge.',
  '101':'Checks endure. Access stays narrow.',
  '100':'One guarded tower. Few shared paths.',
  '011':'The city connects. Its brakes remain uncertain.',
  '010':'Light reaches homes. Accountability falls behind.',
  '001':'A bridge of promises. Gaps close to home.',
  '000':'Bright towers. Narrow choices.',
};

function Building({x,y,height,width=34,lit=false,color='#bad2fe'}:{x:number;y:number;height:number;width?:number;lit?:boolean;color?:string}) {
  const half=width/2;
  return <g transform={`translate(${x} ${y})`}>
    <path d={`M0 0l${half} -${half/2}L${width} 0v-${height}l-${half} -${half/2}L0 -${height}Z`} fill="#161b24" stroke="#9f998b4d" strokeWidth=".8"/>
    <path d={`M0 -${height}l${half} ${half/2}L${width} -${height}l-${half} -${half/2}Z`} fill={lit?color:'#3a4357'} opacity={lit?.8:1}/>
    <path d={`M${half} ${half/2}v-${height}L${width} -${height}V0Z`} fill="#0d111a" stroke="#9f998b2d" strokeWidth=".7"/>
    {[0,1,2].map(row=><path key={row} d={`M5 ${-(height-12-row*13)}l${half-9} ${half/2-4}m9 0l${half-10} ${-(half/2-4)}`} stroke={color} opacity={lit?.8:.14} strokeWidth="2.5"/>) }
    {lit&&<path d={`M0 -${height}v${height}l${half} ${half/2}L${width} 0v-${height}`} stroke={color} fill="none" opacity=".4"/>}
  </g>;
}

function FutureHorizon({conditions,active,overview}:{conditions:FutureConditions;active:FutureKey;overview:boolean}) {
  const {oversight,benefits,cooperation}=conditions;
  return <svg className={`fw-horizon fw-detail-${active}${overview?' is-overview':''}`} viewBox="0 0 820 540" role="img" aria-labelledby="future-city-title future-city-description">
    <title id="future-city-title">An imagined city with three independent conditions</title>
    <desc id="future-city-description">{FUTURE_CONDITIONS.map(item=>conditions[item.id]?item.heldScene:item.thinScene).join(' ')} These are visual metaphors, not measured effects.</desc>
    <defs>
      <radialGradient id="fw-atmosphere"><stop stopColor="#394d73" stopOpacity=".55"/><stop offset="1" stopColor="#080c15" stopOpacity="0"/></radialGradient>
      <linearGradient id="fw-deck" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#1e232c"/><stop offset=".5" stopColor="#151a24"/><stop offset="1" stopColor="#0e131c"/></linearGradient>
      <linearGradient id="fw-glass" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#bdd4ff" stopOpacity=".28"/><stop offset="1" stopColor="#475b82" stopOpacity=".06"/></linearGradient>
      <radialGradient id="fw-gold"><stop stopColor="#f7cb83" stopOpacity=".3"/><stop offset="1" stopColor="#f7cb83" stopOpacity="0"/></radialGradient>
      <pattern id="fw-grid" width="44" height="25.4" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><path d="M0 0H44V25.4" fill="none" stroke="#afbedb" strokeOpacity=".09" strokeWidth=".8"/></pattern>
    </defs>
    <g className="fw-city-content">
    <ellipse cx="410" cy="270" rx="385" ry="260" fill="url(#fw-atmosphere)"/>
    <g fill="#c7c1b2" opacity=".45">{[[106,102],[237,56],[640,81],[712,143],[83,236],[741,350],[544,43],[367,77]].map(([x,y])=><circle key={`${x}-${y}`} cx={x} cy={y} r="1.2"/>)}</g>
    <g fill="none" stroke="#bab4a5" opacity=".13"><ellipse cx="410" cy="298" rx="353" ry="202"/><ellipse cx="410" cy="298" rx="374" ry="216" strokeDasharray="3 13"/><path d="M28 300h40m684 0h40M410 44v27m0 435v24"/></g>
    <path d="M72 316L410 121l338 195v26L410 537 72 342Z" fill="#0a0e17" stroke="#5d677c4d"/>
    <path d="M72 316L410 121l338 195L410 511Z" fill="url(#fw-deck)" stroke="#9a948577"/>
    <path d="M72 316L410 121l338 195L410 511Z" fill="url(#fw-grid)"/>
    <path d="M72 329L410 524l338-195M410 511v26" fill="none" stroke="#7288b34d"/>
    <g stroke="#797365" strokeWidth="1.2" fill="none" opacity=".5"><path d="M152 330l258-149 259 149M259 423l259-150M337 468l259-150M160 265l337 195M235 222l336 194"/></g>

    <g className={`fw-district fw-oversight${active==='oversight'?' is-focused':''}`} data-held={oversight}>
      <ellipse className="fw-focus-ring" cx="248" cy="301" rx="116" ry="62"/>
      <path d="M166 307l82-47 80 47-80 47Z" fill="#b4ceff09" stroke="#b4ceff5e"/>
      <Building x={217} y={281} height={115} width={59} lit={oversight}/>
      <path d="M214 166l32-19 34 19v117l-34 20-32-20Z" fill="url(#fw-glass)" stroke="#c5daff" strokeOpacity={oversight?.7:.23}/>
      <path d="M246 147v156m-32-137 32 19 34-19" fill="none" stroke="#c8dbff" opacity=".4"/>
      {oversight?<g className="fw-correction-loop" fill="none" stroke="#cddeff"><ellipse cx="246" cy="208" rx="74" ry="26" strokeWidth="1.2"/><path d="M178 197l-8 12 15 2m127 9 8-13-15-2" strokeWidth="2.3"/><ellipse cx="246" cy="166" rx="43" ry="15" opacity=".45"/><path d="M246 120v20m-5-6 5 6 5-6" strokeWidth="1.5"/><path d="M186 307l24 14 17-10" opacity=".65"/><circle cx="186" cy="307" r="4" fill="#cddeff"/></g>:<g fill="none" stroke="#b6cdf7"><path d="M178 198a74 26 0 0 1 115-10m22 27a74 26 0 0 1-115 10" strokeWidth="1.2" strokeDasharray="5 5"/><path d="M190 223l10 11m-10 0 10-11M293 180l10 11m-10 0 10-11" strokeWidth="2"/><path d="M217 185l59-34m-59 53 59-34m-59 53 59-34" opacity=".5" strokeWidth="5"/></g>}
      <Building x={153} y={311} height={35} width={26} lit color="#bbd3ff"/>
    </g>

    <g className={`fw-district fw-cooperation${active==='cooperation'?' is-focused':''}`} data-held={cooperation}>
      <ellipse className="fw-focus-ring" cx="568" cy="277" rx="126" ry="66"/>
      <path d="M468 284l101-58 105 60-101 59Z" fill="#ebe4d208" stroke="#ebe4d24d"/>
      <Building x={475} y={282} height={103} width={38} lit color="#ece5d4"/>
      <Building x={616} y={278} height={103} width={38} lit color="#ece5d4"/>
      {cooperation?<g fill="none" stroke="#ece4d2"><path d="M494 216Q565 148 635 212" strokeWidth="3"/><path d="M494 227Q565 159 635 223" strokeWidth="1.2"/><path d="M510 204v13m17-24v12m19-20v12m20-14v12m20-8v12m19-4v12m16-1v12" opacity=".65"/><path d="M507 296l61 35 59-34" strokeDasharray="4 5"/><g transform="translate(565 169)"><circle r="12" fill="#121620"/><path d="m-5 0 4 4 7-8" strokeWidth="2"/></g></g>:<g fill="none" stroke="#ece4d2"><path d="M494 216Q522 188 548 183m36 0q27 5 51 29" strokeWidth="3"/><path d="M494 227q28-28 54-33m36 0q27 5 51 29" opacity=".5"/><path d="M553 175v22m25-22v22" strokeDasharray="2 3"/><path d="M507 296l28 16m60 3 32-18" opacity=".3" strokeDasharray="4 5"/></g>}
      <Building x={559} y={321} height={31} width={27} color="#ece5d4" lit={cooperation}/>
    </g>

    <g className={`fw-district fw-benefits${active==='benefits'?' is-focused':''}`} data-held={benefits}>
      <ellipse className="fw-focus-ring" cx="412" cy="399" rx="135" ry="73"/>
      <ellipse cx={benefits?412:409} cy={benefits?393:326} rx={benefits?133:65} ry={benefits?72:120} fill="url(#fw-gold)"/>
      <g stroke="#f5c982" fill="none" strokeWidth="1.7" opacity={benefits?.8:.1}><path d="M415 388l-83-8m83 8 64-29m-64 29-67 37m67-37 64 35m-64-35 2 72"/>{benefits&&<g fill="#ffe5b1" stroke="none">{[[332,380],[479,359],[348,425],[479,423],[417,460]].map(([x,y])=><circle key={`${x}-${y}`} cx={x} cy={y} r="3"/>)}</g>}</g>
      <Building x={310} y={376} height={40} width={34} lit={benefits} color="#f5c982"/>
      <Building x={458} y={359} height={36} width={31} lit={benefits} color="#f5c982"/>
      <Building x={393} y={388} height={benefits?53:145} width={42} lit color="#ffda91"/>
      {!benefits&&<g fill="none" stroke="#f5c982"><path d="M414 243v-21m-6 7 6-7 6 7"/><ellipse cx="414" cy="249" rx="34" ry="13" opacity=".6"/><path d="M373 382l41 24 42-24" strokeWidth="2" opacity=".8"/></g>}
      <Building x={328} y={425} height={39} width={35} lit={benefits} color="#f5c982"/>
      <Building x={457} y={423} height={44} width={34} lit={benefits} color="#f5c982"/>
      <Building x={397} y={462} height={29} width={32} lit={benefits} color="#f5c982"/>
    </g>
    <g className="fw-scene-labels" fontSize="11" fontFamily="var(--ob-mono)" letterSpacing="1.5"><text x="141" y="364" fill="#c5daff">01 / OVERSIGHT</text><text x="497" y="361" fill="#ede6d6">03 / COOPERATION</text><text x="334" y="499" fill="#f6d195">02 / ACCESS</text></g>
    </g>
  </svg>;
}

export function FutureWorkbench({conditions,onChange,onWrite,onStudyOpen}:{conditions:FutureConditions;onChange:(next:FutureConditions)=>void;onWrite:()=>void;onStudyOpen:(study:NonNullable<ReturnType<typeof getStudy>>,trigger:HTMLAnchorElement)=>void}) {
  const [active,setActive]=useState<FutureKey>('oversight');
  const [announcement,setAnnouncement]=useState('');
  const [overview,setOverview]=useState(false);
  const condition=FUTURE_CONDITIONS.find(item=>item.id===active)!;
  const held=conditions[active];
  const stateKey=FUTURE_CONDITIONS.map(item=>Number(conditions[item.id])).join('');
  const study=getStudy(held?condition.heldSource:condition.thinSource)!;
  function change(value:boolean) {
    onChange({...conditions,[active]:value});
    setAnnouncement(`${condition.label}: ${value?condition.held:condition.thin}. ${value?condition.heldScene:condition.thinScene}`);
  }
  return <section className="fw-workbench" aria-labelledby="future-workbench-title" data-world={stateKey}>
    <div className="fw-heading"><div><p className="ob-kicker">A city of conditions</p><h2 id="future-workbench-title">Change a condition.<br/><em>Look for what changes.</em></h2></div><p>Three choices, eight possible sketches.<br/><strong>Imagination, not a forecast.</strong></p></div>
    <div className="fw-instrument">
      <div className="fw-lenses" role="group" aria-label="Choose a condition to explore">{FUTURE_CONDITIONS.map((item,i)=><button key={item.id} className={`fw-lens fw-lens-${item.id}`} aria-pressed={active===item.id} aria-controls="future-condition-panel" onClick={()=>{setActive(item.id);setOverview(false);}}><span><i aria-hidden="true">0{i+1}</i>{item.label}<b aria-hidden="true">↗</b></span><small>{conditions[item.id]?item.heldShort:item.thinShort}</small></button>)}</div>
      <div className="fw-world"><div className="fw-world-caption"><span>Imagined tomorrow</span><h3>{SKETCHES[stateKey]}</h3></div><button className="fw-overview" aria-pressed={overview} onClick={()=>setOverview(value=>!value)}>{overview?'Focus detail':'Whole city'} <span aria-hidden="true">{overview?'⌖':'↗'}</span></button><FutureHorizon conditions={conditions} active={active} overview={overview}/><p className={`fw-scene-key fw-key-${active}`}><span aria-hidden="true">↳</span>{held?condition.heldScene:condition.thinScene}</p></div>
      <div className={`fw-panel fw-panel-${active}`} id="future-condition-panel"><div className="fw-panel-label"><span>0{FUTURE_CONDITIONS.indexOf(condition)+1} / {condition.label}</span><span>Change this condition ↓</span></div><h3>{condition.title}</h3>
        <div className="fw-choices" role="group" aria-label={condition.title}><button aria-pressed={held} onClick={()=>change(true)}><span className="fw-choice-dot" aria-hidden="true">{held?'●':'○'}</span><span>{condition.held}</span></button><button aria-pressed={!held} onClick={()=>change(false)}><span className="fw-choice-dot" aria-hidden="true">{!held?'●':'○'}</span><span>{condition.thin}</span></button></div>
        <div className="fw-consequence"><span>One possible consequence</span><p>{held?condition.hope:condition.fragile}</p></div>
        <details className="fw-evidence" key={`${active}-${held}`}><summary>What informs this question?<span aria-hidden="true">+</span></summary><div><p>{held?condition.heldBoundary:condition.thinBoundary}</p><a href={`#/research/${study.id}`} target="_blank" rel="noopener noreferrer" aria-haspopup="dialog" onClick={event=>{if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;event.preventDefault();onStudyOpen(study,event.currentTarget);}}>{study.title} <span aria-hidden="true">↗</span><span className="ob-sr-only"> (read here)</span></a></div></details>
      </div>
      <div className="fw-footnote"><span aria-hidden="true">◇</span><p>These structures are metaphors for possibilities, not measured effects. The research informs narrower questions; it does not validate this whole city. No choice here is a complete account of the future.</p><button onClick={onWrite}>Write from this world <span aria-hidden="true">↓</span></button></div>
    </div><p className="ob-reflection-sr" role="status">{announcement}</p>
  </section>;
}
