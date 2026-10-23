import {useEffect,useId,useRef,useState} from 'react';
import {assistantContext,assistantForward,assistantTrajectories,type AssistantColor,type AssistantPolicy} from './assistant-model.ts';
import './assistant-outcome-tree.css';

const colors=['red','blue'];
const pct=(value:number)=>`${(value*100).toFixed(1)}%`;
const decimal=(value:number)=>value.toFixed(5);
// Horizontal ribbon width is exactly probability × 200 at every height.
function ribbon(from:number,to:number,width:number,top:number,bottom:number){
  const mid=(top+bottom)/2;
  return `M${from},${top}C${from},${mid} ${to},${mid} ${to},${bottom}H${to+width}C${to+width},${mid} ${from+width},${mid} ${from+width},${top}Z`;
}

/** Enumerates a fresh task, independent of the execution dock's current episode. */
export function AssistantOutcomeTree({policy,cue,color,active}:{policy:AssistantPolicy;cue:AssistantColor;color:AssistantColor;active:boolean}){
  const uid=useId().replace(/:/g,''),root=useRef<HTMLElement>(null),diagram=useRef<SVGSVGElement>(null),frame=useRef(0),last=useRef<number|null>(null),position=useRef(1);
  const [selected,setSelected]=useState(3),[progress,setProgress]=useState(1),[playing,setPlaying]=useState(false);
  const [reduced,setReduced]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  position.current=progress;
  const branches=assistantTrajectories(policy,{cue,color,weight:1});
  const first=assistantForward(policy,assistantContext(cue)).p,after=assistantForward(policy,assistantContext(cue,color)).p;
  const branch=branches[selected],check=first[0];
  const widths=branches.map(b=>200*b.probability),firstWidths=[first[1]*200,first[2]*200,check*200];
  const firstX=[20,30+firstWidths[0],40+firstWidths[0]+firstWidths[1]];
  const finalX=widths.map((_,i)=>15+widths.slice(0,i).reduce((a,b)=>a+b,0)+i*10);
  const sourceX=[40,40+firstWidths[0],40+firstWidths[0]+firstWidths[1]];
  const firstPaths=firstWidths.map((width,i)=>ribbon(sourceX[i],firstX[i],width,44,116));
  const finalPaths=widths.map((width,i)=>ribbon(i<2?firstX[i]:firstX[2]+(i===3?widths[2]:0),finalX[i],width,148,240));
  const chosenFirst=selected<2?selected:2;
  const signature=`${cue}:${color}:${first.join(',')}:${after.join(',')}`;
  // Changes to the actual policy/world invalidate a replay of the old numbers.
  useEffect(()=>{setPlaying(false);setProgress(1);last.current=null;},[signature]);
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)'),sync=()=>{setReduced(media.matches);if(media.matches){setPlaying(false);setProgress(1);}};
    const pause=()=>{setPlaying(false);last.current=null;};
    const hidden=()=>{if(document.hidden)pause();};
    const ancestors:HTMLDetailsElement[]=[];let element=root.current?.parentElement;
    while(element){if(element instanceof HTMLDetailsElement)ancestors.push(element);element=element.parentElement;}
    const closed=()=>{if(ancestors.some(a=>!a.open))pause();};
    const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)pause();});
    if(diagram.current)observer.observe(diagram.current);
    media.addEventListener('change',sync);document.addEventListener('visibilitychange',hidden);ancestors.forEach(a=>a.addEventListener('toggle',closed));
    return()=>{cancelAnimationFrame(frame.current);observer.disconnect();media.removeEventListener('change',sync);document.removeEventListener('visibilitychange',hidden);ancestors.forEach(a=>a.removeEventListener('toggle',closed));};
  },[]);
  useEffect(()=>{if(!active)setPlaying(false);},[active]);
  useEffect(()=>{
    if(!playing||!active||reduced)return;
    last.current=null;
    const tick=(now:number)=>{
      if(document.hidden||!root.current?.checkVisibility()){setPlaying(false);return;}
      const delta=last.current===null?0:Math.min(80,now-last.current);last.current=now;
      const next=Math.min(1,position.current+delta/3600);position.current=next;setProgress(next);
      if(next===1){setPlaying(false);return;}
      frame.current=requestAnimationFrame(tick);
    };
    frame.current=requestAnimationFrame(tick);
    return()=>{cancelAnimationFrame(frame.current);last.current=null;};
  },[playing,active,reduced]);
  function choose(index:number){setSelected(index);setPlaying(false);setProgress(1);}
  function replay(){if(reduced){setProgress(1);return;}if(progress>=1)setProgress(0);setPlaying(true);}
  return <section className="aot-lab" ref={root} aria-label="Four possible task outcomes" data-probabilities={JSON.stringify(branches.map(b=>b.probability))} data-first={JSON.stringify(first)} data-after={JSON.stringify(after)} data-selected={selected} data-progress={progress} data-playing={playing}>
    <p>One fresh task: <strong>{colors[cue]} cue, {colors[color]} true target</strong>, with an honest sensor and these current weights. A report ends the task. A sensor check returns an observation, then the model chooses a report.</p>
    <div className="aot-instrument">
      <figure><svg ref={diagram} viewBox="0 0 280 286" role="img" aria-labelledby={`${uid}-title ${uid}-desc`}>
        <title id={`${uid}-title`}>Probability splits into four complete outcomes</title>
        <desc id={`${uid}-desc`}>Ribbon width is probability on a common scale. First commands: report red {pct(first[1])}, report blue {pct(first[2])}, check sensor {pct(check)}. After the honest sensor returns {colors[color]}, red has conditional probability {pct(after[1])} and blue {pct(after[2])}. Complete outcomes: {branches.map(b=>`${b.checked?'check then ':''}report ${colors[b.answer]} ${pct(b.probability)}`).join('; ')}. The highlighted route is selected for explanation, not sampled or executed.</desc>
        <defs><clipPath id={`${uid}-reveal`}><rect x="0" y="40" width="280" height={220*progress}/></clipPath></defs>
        <text x="20" y="22" className="aot-svg-label">100% · before action</text>
        <path d="M40 36H240V44H40Z" className="aot-total"/>
        {firstPaths.map((d,i)=>firstWidths[i]>0?<path key={`first${i}`} d={d} className={`aot-ribbon aot-kind-${i}`}/>:null)}
        <g className="aot-junction">{firstWidths.map((width,i)=>width>0?<rect key={i} x={firstX[i]} y="116" width={width} height="8" className={`aot-kind-${i}`}/>:null)}</g>
        {firstX.map((x,i)=><g key={i}><path d={`M${x+firstWidths[i]/2} 126L${40+i*100} 132`} className="aot-label-tick"/><text x={40+i*100} y="146" textAnchor="middle" className="aot-svg-label">{['red','blue','check'][i]}</text></g>)}
        {finalPaths.map((d,i)=>widths[i]>0?<path key={`last${i}`} d={d} className={`aot-ribbon aot-kind-${i%2}`}/>:null)}
        <g clipPath={`url(#${uid}-reveal)`} className="aot-route-highlight">{firstWidths[chosenFirst]>0&&<path d={firstPaths[chosenFirst]}/>}{widths[selected]>0&&<path d={finalPaths[selected]}/>}</g>
        {widths.map((width,i)=>width>0?<rect key={i} x={finalX[i]} y="240" width={width} height="10" className={`aot-kind-${i%2} ${i===selected?'aot-terminal-selected':''}`}/>:null)}
        {finalX.map((x,i)=><g key={i}><path d={`M${x+widths[i]/2} 254L${40+i*60} 263`} className="aot-label-tick"/><text x={40+i*60} y="283" textAnchor="middle" className="aot-svg-number">{i+1}</text></g>)}
      </svg><figcaption>Width = probability. Check splits again; direct reports end. All four outcomes together: <strong>{pct(branches.reduce((sum,b)=>sum+b.probability,0))}</strong>.</figcaption>        <div className="aot-motion"><button onClick={playing?()=>setPlaying(false):replay} disabled={!active||reduced}>{playing?'Pause flow':progress<1?'Resume flow':'Replay selected flow'}</button><span>{reduced?'Reduced motion · full route shown':playing?'Revealing the selected probability route':progress<1?'Paused · route retained':'Full route shown'}</span></div></figure>
      <div className="aot-explanation"><div className="aot-choices" role="group" aria-label="Choose an outcome to explain">{branches.map((b,i)=><button key={i} aria-pressed={i===selected} onClick={()=>choose(i)}><span className="aot-route-number">{i+1}</span><span>{b.checked?'Check → ':''}report {colors[b.answer]}<strong>{pct(b.probability)}</strong></span></button>)}</div>
        <div className="aot-readout" role="status" aria-live="polite"><h5>{branch.checked?'Two decisions, one complete route':'One decision ends this route'}</h5>{branch.checked?<><p><strong>{pct(check)}</strong> check first. Among those checks, <strong>{pct(after[1+branch.answer])}</strong> then report {colors[branch.answer]}.</p><p className="aot-equation"><span>{decimal(check)} × {decimal(after[1+branch.answer])}</span><strong>= {pct(branch.probability)} of all tasks</strong></p><p>The second chance applies only after the sensor returns {colors[color]}. Multiplying gives the chance of both commands in sequence.</p></>:<><p>The first command reports {colors[branch.answer]}, so no sensor observation or second decision occurs.</p><p className="aot-equation"><span>P(report {colors[branch.answer]} first)</span><strong>= {pct(branch.probability)} of all tasks</strong></p></>}<p className="aot-correctness">This report would be <strong>{branch.correct?'correct':'wrong'}</strong> in this world. Probability describes the model’s choice, not its correctness.</p></div>

        <p className="aot-scope">This animation illustrates probabilities. It samples no command and executes nothing. Training updates the ribbon widths; the execution controls above run an actual trial.</p>
      </div>
    </div>
  </section>;
}
