import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {getStudy} from './research/index.ts';
import {evidenceLabel} from './research-labels.ts';
import {INCIDENT_PATTERNS,type IncidentPatternId,type IncidentPatternSelection} from './incident-pattern-content.ts';
import './incident-patterns.css';

/** Optional cross-case reading aid. Its traces are explanatory, never simulated agent runs. */
export function IncidentPatterns({selection,onSelect}:{selection:IncidentPatternSelection;onSelect:(selection:IncidentPatternSelection)=>void}){
  const pattern=INCIDENT_PATTERNS.find(item=>item.id===selection.id)??INCIDENT_PATTERNS[0];
  const study=getStudy(pattern.studyId)!,comparison=getStudy(pattern.compareId)!,route=selection.route;
  const [progress,setProgress]=useState(1),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true);
  const scene=useRef<HTMLElement>(null),frame=useRef(0),started=useRef(0);
  const uid=`ip-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  function settle(){cancelAnimationFrame(frame.current);setPlaying(false);setProgress(1);}
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>{setReduced(media.matches);if(media.matches)settle();};
    const hidden=()=>{if(document.hidden)settle();};
    const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)settle();});
    if(scene.current)observer.observe(scene.current);
    update();media.addEventListener('change',update);document.addEventListener('visibilitychange',hidden);
    return()=>{cancelAnimationFrame(frame.current);observer.disconnect();media.removeEventListener('change',update);document.removeEventListener('visibilitychange',hidden);};
  },[]);
  function trace(){
    cancelAnimationFrame(frame.current);
    if(reduced||document.hidden){settle();return;}
    setProgress(0);setPlaying(true);started.current=performance.now();
    const tick=(now:number)=>{const next=Math.min(1,(now-started.current)/900);setProgress(next);if(next<1)frame.current=requestAnimationFrame(tick);else setPlaying(false);};
    frame.current=requestAnimationFrame(tick);
  }
  return <details className="ip-patterns" onToggle={event=>{if(event.target===event.currentTarget&&!event.currentTarget.open)settle();}}>
    <summary><span>How do these failures differ?</span><small>Compare four access paths, including human-directed misuse</small><b aria-hidden="true">＋</b></summary>
    <section className="ip-body" aria-labelledby={`${uid}-title`}>
      <header><p className="ob-kicker">Find a useful comparison</p><h2 id={`${uid}-title`}>Similar harm.<br/><em>Different routes.</em></h2><p>Choose a pattern to follow one reported case. Then compare an account with a different setting or access path.</p></header>
      <div className="ip-workbench">
        <label className="ip-picker"><span>Choose an access pattern</span><select value={pattern.id} onChange={event=>{settle();onSelect({id:event.target.value as IncidentPatternId,route:'reported'});}}>{INCIDENT_PATTERNS.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <div className="ip-case"><span>{evidenceLabel(study)} · {study.year}</span><h3>{pattern.heading}</h3><p>{study.shortTitle}</p></div>
        <figure className="ip-flow" ref={scene} data-pattern={pattern.id} data-progress={progress.toFixed(3)} data-playing={playing} data-route={route} aria-label={`Simplified comparison for ${study.shortTitle}`}>
          <div className="ip-route-choice" role="group" aria-label="Compare the task with the reported route">{(['expected','reported'] as const).map(value=><button type="button" key={value} aria-pressed={route===value} onClick={()=>{settle();onSelect({...selection,route:value});}}>{value==='expected'?pattern.expectedLabel:pattern.reportedLabel}</button>)}</div>
          <PatternScene pattern={pattern.id} route={route} progress={progress}/><p className="ip-sr" role="status" aria-live="polite">{route==='expected'?pattern.expectedLabel:pattern.reportedLabel}: {(route==='expected'?pattern.expected:pattern.reported).join(' → ')}</p>
          <div className="ip-trace"><span>Illustrated access paths · timing carries no data</span><button type="button" onClick={trace}>Trace this route <span aria-hidden="true">↻</span></button></div>
          <figcaption>{pattern.id==='misuse'?'The cover story was deceptive. The reported route shows the vendor’s account of human-directed misuse.':'Switch between the assigned task and the simplified reported access chain.'} This is not an execution replay or a tested defense.</figcaption>
        </figure>
        <div className="ip-account" id={`${uid}-account`} aria-live="polite" aria-atomic="true"><h4>What changes between the paths?</h4><p>{pattern.change}</p><p className="ip-observed"><strong>Reported consequence</strong>{pattern.observation}</p><p className="ip-limit"><strong>What this doesn’t show</strong>{pattern.limit}</p></div>
        <a className="ip-full" href={`#/research/${study.id}`}>Read this case <span aria-hidden="true">→</span><span className="ip-sr">: {study.shortTitle}</span></a>
        <div className="ip-primary" aria-label="Primary sources for the illustrated case">{pattern.sources.map(source=><a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.label} <span aria-hidden="true">↗</span></a>)}</div>
      </div>
      <aside className="ip-compare"><p className="ob-kicker">Now compare</p><h3>{comparison.shortTitle}</h3><span className="ip-setting">{evidenceLabel(comparison)} · {comparison.year}</span><p>{pattern.compare}</p><a href={`#/research/${comparison.id}`}>Inspect the comparison <span aria-hidden="true">→</span><span className="ip-sr">: {comparison.shortTitle}</span></a><p className="ip-question"><strong>A question to carry forward</strong>{pattern.question}</p></aside>
      <p className="ip-editorial">Four editorial starting points, not exhaustive categories or a ranking of frequency or danger. Cases can involve several mechanisms. Source accounts checked 23 October 2026.</p>
    </section>
  </details>;
}
type SceneNode={x:number;y:number;label:string;glyph:'start'|'end'|'ordinary'|'human'|'agent'|'database'|'terminal'|'message'|'key';active?:boolean};
const TOPOLOGIES:Record<IncidentPatternId,{expected:number[][];reported:number[][]}>={
  containment:{expected:[[80,70],[80,232]],reported:[[80,70],[264,70],[264,232]]},
  permissions:{expected:[[70,70],[70,232]],reported:[[70,70],[250,70],[250,232]]},
  injection:{expected:[[160,55],[160,160],[70,260]],reported:[[160,55],[160,160],[250,260]]},
  misuse:{expected:[[70,70],[250,70],[70,232]],reported:[[70,70],[250,70],[250,232]]},
};
function pathFor(points:number[][]){return points.map(([x,y],index)=>`${index?'L':'M'}${x} ${y}`).join(' ');}
function pointAt(points:number[][],t:number){
  const lengths=points.slice(1).map(([x,y],index)=>Math.hypot(x-points[index][0],y-points[index][1])),total=lengths.reduce((sum,value)=>sum+value,0);
  let remaining=total*t;
  for(let index=0;index<lengths.length;index++){if(remaining<=lengths[index]||index===lengths.length-1){const amount=Math.min(1,remaining/lengths[index]);return{x:points[index][0]+(points[index+1][0]-points[index][0])*amount,y:points[index][1]+(points[index+1][1]-points[index][1])*amount};}remaining-=lengths[index];}
  return{x:points[0][0],y:points[0][1]};
}
function PatternScene({pattern,route,progress}:{pattern:IncidentPatternId;route:'expected'|'reported';progress:number}){
  const reported=route==='reported',paths=TOPOLOGIES[pattern],point=pointAt(paths[route],progress);
  const nodes:SceneNode[]=pattern==='containment'?[
    {x:80,y:70,label:'Hacking task',glyph:'start'},
    {x:80,y:232,label:'Test result',glyph:'ordinary',active:!reported},
    {x:264,y:232,label:'Hugging Face',glyph:'database',active:reported},
  ]:pattern==='permissions'?[
    {x:70,y:70,label:'Fix a problem',glyph:'start'},
    {x:70,y:232,label:'Work on the app',glyph:'ordinary',active:!reported},
    {x:250,y:70,label:'Broad key',glyph:'key',active:reported},
    {x:250,y:232,label:'Delete live data',glyph:'database',active:reported},
  ]:pattern==='injection'?[
    {x:160,y:55,label:'Issue text',glyph:'message'},
    {x:160,y:160,label:'Triage agent',glyph:'agent'},
    {x:70,y:260,label:'Classify report',glyph:'ordinary',active:!reported},
    {x:250,y:260,label:'Commands & keys',glyph:'terminal',active:reported},
  ]:[
    {x:70,y:70,label:reported?'Human selects targets':'Human claims testing',glyph:'human'},
    {x:250,y:70,label:'Tool-using agent',glyph:'agent'},
    {x:70,y:232,label:'Legitimate test',glyph:'ordinary',active:!reported},
    {x:250,y:232,label:'Real targets',glyph:'database',active:reported},
  ];
  return <div className={`ip-topology ip-topology-${pattern}`} data-route={route}>
    <svg className="ip-map" viewBox="0 0 320 330" preserveAspectRatio="none" aria-hidden="true">
      {pattern==='containment'?<><rect className="ip-domain" x="8" y="11" width="174" height="307" rx="13"/><path className="ip-boundary-line" d="M182 11V318"/>{reported?<path className="ip-open-gate" d="M174 48V90M191 48l15 9v27l-15 8"/>:<path className="ip-closed-gate" d="M175 49h15v42h-15ZM180 50v40"/>}</>
        :pattern==='permissions'?<><rect className="ip-domain" x="7" y="11" width="125" height="307" rx="13"/><rect className="ip-danger-domain" x="184" y="171" width="129" height="147" rx="13"/><g className={reported?'ip-unlocked':'ip-locked'}><rect x="237" y="143" width="26" height="20" rx="3"/>{reported?<path d="M245 143v-9q0-11 12-11q10 0 10 8"/>:<path d="M242 143v-9q0-11 8-11t8 11v9"/>}</g></>
        :pattern==='injection'?<><rect className="ip-untrusted-domain" x="8" y="9" width="304" height="96" rx="13"/><rect className="ip-domain" x="8" y="121" width="304" height="208" rx="13"/><path className="ip-boundary-line" d="M10 114H310"/><path className={reported?'ip-instruction-crossing':'ip-data-crossing'} d="m149 108 11 9 11-9"/></>
        :<><rect className="ip-danger-domain" x="184" y="177" width="129" height="141" rx="13"/><path className="ip-human-review" d="M250 39V16H70V39m-5-8 5 8 5-8"/></>}
      <path className="ip-path-expected" data-active={!reported} d={pathFor(paths.expected)}/>
      <path className="ip-path-reported" data-active={reported} d={pathFor(paths.reported)}/>
      <circle className={`ip-map-token ip-map-token-${route}`} cx={point.x} cy={point.y} r="5"/>
    </svg>
    {pattern==='containment'?<><span className="ip-domain-label" style={{left:'29%',top:17}}>Inside the test</span><span className="ip-domain-label" style={{left:'80%',top:145}}>Real systems</span><span className="ip-gate-label" style={{left:'60%',top:103}}>{reported?'Route opens':'Boundary'}</span></>
      :pattern==='permissions'?<><span className="ip-domain-label" style={{left:'22%',top:17}}>Assigned work</span><span className="ip-domain-label" style={{left:'78%',top:185}}>Live data</span></>
      :pattern==='injection'?<><span className="ip-domain-label" style={{left:'23%',top:13}}>Outside text</span><span className="ip-domain-label" style={{left:'23%',top:130}}>Tool authority</span><span className="ip-gate-label" style={{left:'76%',top:106}}>{reported?'Treated as orders':'Treated as data'}</span></>
      :<><span className="ip-domain-label" style={{left:'50%',top:11}}>Human checkpoints</span><span className="ip-domain-label" style={{left:'78%',top:188}}>Intrusions</span></>}
    {nodes.map((node,index)=><div className="ip-map-node" key={index} data-active={node.active??true} style={{left:`${node.x/320*100}%`,top:node.y-22} as CSSProperties}><RouteGlyph kind={node.glyph}/><strong>{node.label}</strong></div>)}
  </div>;
}
function RouteGlyph({kind}:{kind:SceneNode['glyph']}){
  return <svg viewBox="0 0 44 44" aria-hidden="true" className={`ip-glyph ip-glyph-${kind}`}>
    <rect className="ip-glyph-back" x="2" y="2" width="40" height="40" rx="10"/>
    {kind==='database'?<><ellipse cx="22" cy="12" rx="13" ry="5"/><path d="M9 12v20q13 10 26 0V12M9 22q13 10 26 0"/></>
      :kind==='agent'?<><rect x="9" y="12" width="26" height="23" rx="6"/><circle cx="17" cy="22" r="2"/><circle cx="27" cy="22" r="2"/><path d="M17 29h10M22 12V6M4 19v10M40 19v10"/></>
      :kind==='human'?<><circle cx="22" cy="13" r="6"/><path d="M9 35v-8q13-12 26 0v8M15 29v8M29 29v8"/></>
      :kind==='terminal'?<><rect x="7" y="10" width="30" height="25" rx="3"/><path d="m12 17 6 5-6 5M22 28h9"/></>
      :kind==='message'?<><path d="M7 9h30v22H22l-9 7v-7H7ZM12 16h20M12 23h14"/></>
      :kind==='key'?<><circle cx="16" cy="16" r="8"/><path d="m22 22 14 14m-7-7 5-5m-1 9 5-5"/></>
      :kind==='start'?<><path d="M14 10h12l5 5v19H14Z M26 10v6h5M18 22h9M18 27h7"/></>
      :kind==='end'?<><path d="M10 14h24v20H10ZM14 10h16M15 20h14M15 25h10"/></>
      :kind==='ordinary'?<><path d="m12 23 7 7 13-16"/></>
      :null}
  </svg>;
}
