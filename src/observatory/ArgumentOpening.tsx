import {useEffect,useId,useRef,useState} from 'react';
import {ARGUMENT_CLAIMS} from './content.ts';
import './argument-opening.css';

const steps = [
  {label:'Ability',title:'Could a machine make better plans than us?',claim:'beyond-human',related:['feedback'],
    explanation:'The book starts with a possibility: AI could become better than people at solving a wide range of problems. That would give its plans more reach.',
    doubt:'There may be limits we have not found. Possibility alone gives us no arrival date.',
    aside:'If AI stays limited, the claim that it could outmaneuver humanity needs another argument.',
    captions:['Human problem-solving','More possible plans','A chosen outcome']},
  {label:'Goals',title:'Would being clever make it care about us?',claim:'values',related:['generalization','agency','opacity'],
    explanation:'A system could understand what people want while pursuing something else. Good answers during training may not reveal which goal it will follow later.',
    doubt:'Training might produce goals that reliably protect people. We need to test that, not assume either outcome.',
    aside:'If its goals reliably protect people in new situations, this route from capability to danger is weakened.',
    captions:['What we want','What training rewards','What it later pursues']},
  {label:'Control',title:'Could its plans reach beyond our control?',claim:'power',related:['resources','testing-gap'],
    explanation:'Software can act through tools, people and infrastructure. The book argues that a sufficiently capable system could use that access to gain power we cannot take back.',
    doubt:'Access limits, monitoring and other defenders could stop it. Their effectiveness is a central question.',
    aside:'If effective limits keep the system correctable, greater intelligence does not by itself mean lost control.',
    captions:['A capable system','Access to tools','People and the world']},
  {label:'The warning',title:'Does that mean everyone would die?',claim:'conclusion',related:['research','race','policy'],
    explanation:'The authors conclude that building superintelligence with our present understanding would end humanity. That conclusion combines all these claims—and goes much further than any single experiment.',
    doubt:'The near-certainty is strongly disputed. A plausible danger is not a measured probability; rejecting certainty does not establish safety.',
    aside:'A failure of this chain challenges the book’s conclusion. It does not rule out every other way AI could cause harm.',
    captions:['Goals and capability','Control and institutions','The disputed conclusion']},
] as const;

/** An illustration of claims, never a simulated probability or a trained system. */
function ArgumentScene({step,aside,id,compact=false}:{step:number;aside:boolean;id:string;compact?:boolean}) {
  const width=compact?380:600,left=compact?55:90,middle=compact?185:300,right=compact?310:500;
  const beam=`url(#${id}-beam)`,glass=`url(#${id}-glass)`;
  return <svg viewBox={`0 0 ${width} 230`} className={`ao-scene ${compact?'ao-scene-compact':'ao-scene-wide'}`} aria-hidden="true" data-step={step} data-aside={aside}>
    <defs><linearGradient id={`${id}-glass`} x2=".7" y2="1"><stop stopColor="#ceeaf5" stopOpacity=".6"/><stop offset=".45" stopColor="#53778d" stopOpacity=".14"/><stop offset="1" stopColor="#142633" stopOpacity=".8"/></linearGradient><linearGradient id={`${id}-beam`}><stop stopColor="#8fe7dc"/><stop offset="1" stopColor="#c6b0ef"/></linearGradient><radialGradient id={`${id}-light`}><stop stopColor="#8fe7dc" stopOpacity=".17"/><stop offset="1" stopColor="#8fe7dc" stopOpacity="0"/></radialGradient></defs>
    <ellipse cx={width/2} cy="126" rx={width/2-20} ry="101" fill={`url(#${id}-light)`}/>
    <path d={`M18 190 ${width/2} 224 ${width-18} 190 ${width/2} 155Z`} fill="#0c1523" stroke="#506577" strokeOpacity=".4"/>
    <g className="ao-route" fill="none" stroke={beam} strokeWidth="2"><path d={`M${left+17} 128C${left+79} 128 ${middle-106} 109 ${middle-50} 109M${middle+50} 109C${right-94} 109 ${right-69} 128 ${right-7} 128`}/><path className="ao-signal" d={`M${left+17} 128C${left+79} 128 ${middle-106} 109 ${middle-50} 109M${middle+50} 109C${right-94} 109 ${right-69} 128 ${right-7} 128`} strokeWidth="4"/></g>
    {step===0&&<>
      <g transform={`translate(${left} 130)`} fill={glass} stroke="#9ebccb"><circle cy="-42" r="15"/><path d="M-24 15V-7q0-20 24-20t24 20v22M-36 20h72l-8 15h-56Z"/></g>
      <g stroke="#91dad3" fill="none">{[-50,-25,0,25,50].map((dy,i)=><path key={dy} className="ao-plan" style={{animationDelay:`${i*70}ms`}} d={`M${left+60} 126Q${middle-55} ${110+dy} ${middle} ${110+dy}T${right-60} 126`}/>)}</g>
      <g fill={glass} stroke="#c4b5ef">{[[-23,-30],[23,-30],[-40,0],[0,0],[40,0],[-23,30],[23,30]].map(([x,y],i)=><g key={i}><path d={`M${middle} 110l${x} ${y}`} opacity=".5"/><circle cx={middle+x} cy={110+y} r="9"/></g>)}</g>
      <g transform={`translate(${right} 126)`} fill="none" stroke="#d9c39a"><circle r="36"/><circle r="23"/><circle r="9"/><path d="m-24 4 17 16 34-40" strokeWidth="4"/></g>
    </>}
    {step===1&&<>
      <g transform={`translate(${left} 128)`} fill={glass} stroke="#9cddd2"><path d="M-35-51h70v92h-70Z"/><path d="M-20-30H20M-20-20H8M-18 20q0-20 18-20t18 20"/><circle cy="-7" r="9"/></g>
      <g transform={`translate(${middle} 110)`} fill={glass} stroke="#c8b6ee">{[-1,0,1].map(n=><g key={n} transform={`translate(${n*25} ${Math.abs(n)*13})`}><path d="M-28-30h56v65h-56Z"/><path d="m-12 2 9 9 17-23" strokeWidth="3"/></g>)}</g>
      <path className="ao-fork" d={`M${middle+65} 113Q${right-72} 47 ${right-1} 53M${middle+65} 113Q${right-72} 171 ${right-1} 169`} fill="none" stroke="#e9ba7a" strokeWidth="2"/>
      <g fill={glass} stroke="#9cddd2" transform={`translate(${right} 53)`}><circle r="24"/><circle cy="-6" r="7"/><path d="M-12 15q0-16 12-16t12 16"/></g>
      <g fill={glass} stroke="#e9ba7a" transform={`translate(${right} 169)`}><path d="m0-27 27 27-27 27-27-27Z"/><path d="m0-15 15 15-15 15-15-15Z"/></g>
    </>}
    {step===2&&<>
      <g transform={`translate(${left} 118)`} fill={glass} stroke="#b7b4ed"><path d="M-35-47 0-62 35-47v84L0 52-35 37ZM-35-47 0-31 35-47M0-31v83"/>{[-13,3,19].map(y=><path key={y} d={`M10 ${y}l17-7M-25 ${y-7}l16 7`}/>)}</g>
      <g transform={`translate(${middle} 111)`} fill={glass} stroke="#93d9d2"><path d="M-47-59h94v114h-94ZM-32-44h64v84h-64Z"/><path d={aside?'M-32-44V40h64v-84Z':'M-32-44 8-61v84l-40 17Z'} className="ao-door"/><circle cx={aside?23:0} cy="0" r="3"/></g>
      <g transform={`translate(${right} 155) scale(${compact?.8:1})`} fill={glass} stroke="#c4cadd"><path d="M-48 18v-60l27-15 25 15v60ZM6 18v-95l30-16 27 16v95ZM-48-42l27 13 25-13M6-77l30 14 27-14M-21-29v47M36-63v81"/>{[0,15,30].map(y=><path key={y} d={`M14 ${y-50}l12 6m-65 ${y+22} 10 5`}/>)}</g>
    </>}
    {step===3&&<>
      <g transform={`translate(${left} 118)`} fill={glass} stroke="#a7d8d6"><circle r="42"/><path d="m-23 16 13-42 17 37 20-12M-23 16 7 11l20 13"/>{[[-23,16],[-10,-26],[7,11],[27,-1],[27,24]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="5"/>)}</g>
      <g transform={`translate(${middle} 112)`} fill={glass} stroke="#c8b6ee"><path d="m0-57 48 19v46q0 33-48 57-48-24-48-57v-46Z"/><path d="M0-36v92M-27-12H27M-27 13H27" opacity=".7"/></g>
      <g transform={`translate(${right} 113)`} fill={glass} stroke="#e2c19b"><circle r="57"/><ellipse rx="26" ry="57"/><path d="M-54-18h108M-54 18h108"/><circle r="25" fill="#14202e"/><path d="M-9-9q0-14 11-14 15 0 12 13-2 9-13 12v9m0 8v3" strokeWidth="3"/></g>
    </>}
    {aside&&<g className="ao-aside-mark" transform={`translate(${(middle+right)/2} 112)`}><circle r="21" fill="#152737" stroke="#a4c8e8"/><path d="M-8 0H8" stroke="#dceaff" strokeWidth="3"/></g>}
  </svg>;
}

export function ArgumentOpening({onInspect,onAll}:{onInspect:(id:string)=>void;onAll:()=>void}) {
  const [index,setIndex]=useState(0),[aside,setAside]=useState(false);
  const [playing,setPlaying]=useState(false),[visible,setVisible]=useState(false),[reduced,setReduced]=useState(false);
  const root=useRef<HTMLDivElement>(null),id=useId().replace(/:/g,'');
  const step=steps[index];
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const preference=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};preference();media.addEventListener('change',preference);
    const observer=new IntersectionObserver(entries=>{const shown=entries.some(e=>e.isIntersecting);setVisible(shown);if(!shown)setPlaying(false);},{threshold:.25});if(root.current)observer.observe(root.current);
    const hidden=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hidden);
    return()=>{media.removeEventListener('change',preference);observer.disconnect();document.removeEventListener('visibilitychange',hidden);};
  },[]);
  useEffect(()=>{
    if(!playing||!visible||reduced)return;
    if(index===steps.length-1){setPlaying(false);return;}
    const timer=setTimeout(()=>{setIndex(n=>n+1);setAside(false);},6500);return()=>clearTimeout(timer);
  },[playing,visible,reduced,index]);
  function frameCurrent(part:'question'|'picture') {
    requestAnimationFrame(()=>{
      const card=root.current;
      const focus=card?.querySelector<HTMLElement>(part==='picture'?'.ao-aside-result':'.ao-question-title h2');
      focus?.focus({preventScroll:true});
      (part==='picture'?card?.querySelector('.ao-picture'):card)?.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  function select(n:number){setPlaying(false);setIndex(n);setAside(false);frameCurrent('question');}
  function challenge(){setPlaying(false);setAside(!aside);frameCurrent(aside?'question':'picture');}
  return <section className="ao-opening" aria-labelledby="ao-title" data-playing={playing} data-visible={visible}>
    <header><p className="ob-kicker">The book’s argument · start here</p><h1 id="ao-title">Why does the book<br/><em>warn about AI?</em></h1><p>Follow four questions behind the warning. You can challenge every step.</p></header>
    <div className="ao-steps" role="group" aria-label="Four questions behind the book’s argument">{steps.map((s,i)=><button key={s.label} aria-pressed={i===index} aria-controls="ao-current-step" onClick={()=>select(i)}><span>0{i+1}</span>{s.label}</button>)}</div>
    <div className="ao-current" id="ao-current-step" ref={root} data-aside={aside}>
      <div className="ao-question-title"><p className="ao-step-count">Question {index+1} of {steps.length}</p><h2 tabIndex={-1}>{step.title}</h2></div>
      <div className="ao-picture"><ArgumentScene key={`wide-${index}-${aside}`} step={index} aside={aside} id={`${id}-wide`}/><ArgumentScene key={`compact-${index}-${aside}`} step={index} aside={aside} id={`${id}-compact`} compact/><div className="ao-captions">{step.captions.map(c=><span key={c}>{c}</span>)}</div><p className="ao-picture-note">An illustration of the reasoning, not a forecast.</p>{aside&&<p role="status" tabIndex={-1} className="ao-aside-result">{step.aside} You are testing an assumption here, not recording a conclusion.</p>}</div>
      <div className="ao-copy"><p>{step.explanation}</p><div className="ao-transport"><button onClick={()=>select(Math.max(0,index-1))} disabled={index===0} aria-label="Previous question">←</button><button className="ao-next" onClick={()=>select(Math.min(steps.length-1,index+1))} disabled={index===steps.length-1}>Next question <span aria-hidden="true">→</span></button>{!reduced&&<button onClick={()=>{if(index===steps.length-1){setIndex(0);setAside(false);}setPlaying(v=>!v);}}>{playing?'Pause':'Play through'}</button>}</div></div>
    </div>
    <div className="ao-question"><div><strong>What could challenge this step?</strong><p>{step.doubt}</p></div><button aria-pressed={aside} onClick={challenge}>{aside?'Restore this step':'Suppose this step does not hold'}<span aria-hidden="true">{aside?'↶':'−'}</span></button></div>
    <div className="ao-reading"><button onClick={()=>onInspect(step.claim)}>Inspect this claim and its sources <span aria-hidden="true">↗</span></button><details><summary>Related parts of the argument</summary>{step.related.map(claimId=><button key={claimId} onClick={()=>onInspect(claimId)}>{ARGUMENT_CLAIMS.find(c=>c.id===claimId)?.title} <span aria-hidden="true">↗</span></button>)}</details><button className="ao-all" onClick={onAll}>Explore the full map of 13 claims <span aria-hidden="true">↓</span></button></div>
  </section>;
}
