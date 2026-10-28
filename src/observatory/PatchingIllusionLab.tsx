import {useEffect,useId,useRef,useState} from 'react';
import {ILLUSION_PAPER,ILLUSION_REPLY,illusionNumber as number,illusionPatch,illusionTrace,type IllusionPatch} from './patching-illusion-model.ts';
import './patching-illusion.css';

const MODES: {id:IllusionPatch;label:string}[]=[{id:'none',label:'No patch'},{id:'h3',label:'Patch H3'},{id:'mixed',label:'Mix H1 + H2'}];
const ys=[55,137,219];
const colors=['#a7afbf','#efc282','#bccef0'];

export function PatchingIllusionLab(){
 const uid=`pi-${useId().replace(/[^\w-]/g,'')}`;
 const [mode,setMode]=useState<IllusionPatch>('none'),[angle,setAngle]=useState(45),[base,setBase]=useState(1),[donor,setDonor]=useState(5);
 const [playing,setPlaying]=useState(false),[progress,setProgress]=useState(1),[reduced,setReduced]=useState(true),[onScreen,setOnScreen]=useState(false),[hidden,setHidden]=useState(false);
 const viewport=useRef<HTMLElement>(null),progressRef=useRef(1);
 const result=illusionPatch(base,donor,mode,angle),trace=illusionTrace(progress),equalInputs=base===donor;
 const mixed=mode==='mixed',direct=mode==='h3';
 const patchLabel=mode==='none'?'No borrowing. The original input runs normally.':equalInputs?'Same inputs: there is no difference to borrow.':direct?`Borrow H3 from the run with input ${donor}.`:angle===0?'Borrow H1 only. H2 stays the same.':angle===90?'Try borrowing H2 only. Both runs give it 0.':`Borrow a mixture from the run with input ${donor}. H1 and H2 change together.`;
 const same=equalInputs?'Identical inputs: this test cannot distinguish the routes.':mode==='none'?'Only H3 carries the original answer.':direct?`H3 changes to ${number(donor)}. The ordinary route carries the other run’s answer.`:angle===0?'H1 changes, but its output weight is zero.':angle===90?'H2 can affect the output, but both runs give it zero to copy.':angle===45?`Output ${number(result.output)}, just as with H3. Here H3 stays at ${number(base)} and H2 contributes ${number(result.contributions[1])}.`:'The tilted patch wakes H2. Its contribution depends on the direction.';
 function stopAndUpdate(update:()=>void){setPlaying(false);progressRef.current=1;setProgress(1);update();}
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const sync=()=>{setReduced(media.matches);setHidden(document.hidden);};sync();
  media.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
  const observer=new IntersectionObserver(([entry])=>setOnScreen(entry.isIntersecting),{threshold:.15});if(viewport.current)observer.observe(viewport.current);
  return()=>{observer.disconnect();media.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync);};
 },[]);
 useEffect(()=>{if(reduced||!onScreen||hidden)setPlaying(false);},[reduced,onScreen,hidden]);
 useEffect(()=>{
  if(!playing||reduced||!onScreen||hidden)return;
  let frame=0;const from=progressRef.current,began=performance.now();
  function advance(now:number){const next=Math.min(1,from+(now-began)/2200);progressRef.current=next;setProgress(next);if(next<1)frame=requestAnimationFrame(advance);else setPlaying(false);}
  frame=requestAnimationFrame(advance);return()=>cancelAnimationFrame(frame);
 },[playing,reduced,onScreen,hidden]);
 function play(){
  if(playing){setPlaying(false);return;}
  // Reduced motion still exposes an explicit, useful static trace action.
  if(reduced){progressRef.current=progressRef.current<.5?1:0;setProgress(progressRef.current);return;}
  if(progressRef.current>=1){progressRef.current=0;setProgress(0);}setPlaying(true);
 }
 return <section className="pi-lab" aria-labelledby={`${uid}-title`} data-mode={mode} data-angle={angle}>
  <header><p className="pi-kicker">Interpretability · examine the route</p><h2 id={`${uid}-title`}>The same answer.<br/><em>A different way there.</em></h2><p>Changing an answer shows control. What does it tell us about the calculation?</p></header>
  <p className="pi-boundary">Exact published toy network · local calculation, no language model</p>
  <div className="pi-modes" role="group" aria-label="Choose an activation patch">{MODES.map(item=><button key={item.id} type="button" aria-pressed={mode===item.id} onClick={()=>stopAndUpdate(()=>{setMode(item.id);if(item.id==='mixed')setAngle(45);})}>{item.label}</button>)}</div>
  <p className="pi-orientation">H1, H2 and H3 are three internal numbers. A <strong>patch</strong> borrows from another run of this network, here using input {donor}.</p>
  <figure ref={viewport} className="pi-instrument" data-playing={playing} data-progress={progress.toFixed(3)} data-static-leg={reduced?(progress<.5?'outgoing':'all'):undefined} aria-label="Three-unit toy network and its output contributions">
   <div className="pi-inputs"><span>Original input <b>{number(base)}</b></span><span>Other run <b>{number(donor)}</b></span></div>
   <p className="pi-patch-label">{patchLabel}</p>
   <svg className="pi-network" viewBox="0 0 320 266" role="img" aria-labelledby={`${uid}-network-title ${uid}-network-desc`}>
    <title id={`${uid}-network-title`}>Three hidden units produce {number(result.output)}</title>
    <desc id={`${uid}-network-desc`}>Original hidden values are {base}, zero, {base}. Current values: H1 {number(result.hidden[0])}, H2 {number(result.hidden[1])}, H3 {number(result.hidden[2])}. Output weights are zero, two and one. Contributions: zero, {number(result.contributions[1])}, {number(result.contributions[2])}. Wider output wires show larger absolute contributions; dashed wires carry zero. Moving dots follow only the output routes from these fixed, already-patched values.</desc>
    <defs><marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="context-stroke"/></marker></defs>
    {ys.map((y,i)=>{
     const incoming=i!==1&&base!==0,contribution=result.contributions[i],active=contribution!==0,patched=direct?i===2:mixed&&i<2&&result.direction[i]!==0;
     const startX=49,startY=137,endX=129,endY=y;
     const outgoingStart={x:181,y},outgoingEnd={x:249,y:137};
     const packet={x:outgoingStart.x+(outgoingEnd.x-outgoingStart.x)*trace.fraction,y:outgoingStart.y+(outgoingEnd.y-outgoingStart.y)*trace.fraction};
     return <g key={i} className="pi-unit" data-patched={patched}>
      <path className="pi-incoming" d={`M${startX} ${startY}L${endX} ${endY}`} stroke={colors[i]} strokeWidth={incoming?3:1.5} strokeDasharray={incoming?undefined:'3 5'} opacity={incoming?.65:.3}/>
      {i===0?<><path d="M181 55H224" stroke={colors[i]} strokeWidth="2" strokeDasharray="3 5"/><path d="m224 48 12 14m0-14-12 14" stroke={colors[i]} strokeWidth="2"/><text x="260" y="62" className="pi-weight">×0</text></>:<><path className="pi-outgoing" d={`M181 ${y}L249 137`} fill="none" stroke={colors[i]} strokeWidth={active?2+Math.abs(contribution)*1.6:1.5} strokeDasharray={active?undefined:'3 5'} markerEnd={active?`url(#${uid}-arrow)`:undefined}/><text x={i===1?216:223} y={i===1?121:211} className="pi-weight">×{i===1?2:1}</text></>}
      {patched&&<circle className="pi-patch-ring" cx="155" cy={y} r="32"/>}
      <circle className="pi-unit-circle" cx="155" cy={y} r="26" stroke={colors[i]}/>
      <text x="155" y={y-5} textAnchor="middle" className="pi-unit-name">H{i+1}</text><text x="155" y={y+16} textAnchor="middle" className="pi-value" style={{fontSize:number(result.hidden[i]).length>=4?16:undefined}}>{number(result.hidden[i])}</text>
      {progress<1&&active&&<circle className="pi-packet" cx={packet.x} cy={packet.y} r="4.5" fill={colors[i]}/>}
     </g>;
    })}
    {mixed&&angle>0&&angle<90&&<path className="pi-mix-brace" d="M115 28q-11 0-11 11v104q0 11 11 11"/>}
    <circle className="pi-terminal" cx="29" cy="137" r="20"/><text className="pi-value" x="29" y="144" textAnchor="middle">{number(base)}</text><text className="pi-end-label" x="29" y="176" textAnchor="middle">Input</text>
    <circle className="pi-terminal pi-output" cx="279" cy="137" r="29"/><text className="pi-output-value" style={{fontSize:number(result.output).length>=5?16:undefined}} x="279" y="144" textAnchor="middle">{number(result.output)}</text><text className="pi-end-label" x="279" y="188" textAnchor="middle">Output</text>
    <text x="155" y="263" textAnchor="middle" className="pi-end-label">Hidden values</text>
   </svg>
   <div className="pi-contributions" aria-label="Exact signed output contributions"><span>H2 <b>{number(result.contributions[1])}</b></span><span aria-hidden="true">+</span><span>H3 <b>{number(result.contributions[2])}</b></span><span aria-hidden="true">=</span><strong>{number(result.output)}</strong></div>
   <div className="pi-transport"><button type="button" onClick={play} aria-pressed={playing}>{reduced?(progress<.5?'Show all wiring':'Highlight output routes'):playing?'Pause trace':progress<1?'Resume trace':'Trace output routes'}<span aria-hidden="true">{playing?'Ⅱ':'→'}</span></button><span>{reduced?(progress<.5?'Static output routes · values fixed':'Static complete network'):progress>=1?'Fixed values · finite output trace':'Already-patched values → output'}</span></div>
   <figcaption role="status" aria-live="polite" aria-atomic="true"><strong>{same}</strong>{mode==='none'&&<span>Try Patch H3, then Mix H1 + H2. Watch which unit changes.</span>}</figcaption>
  </figure>
  <p className="pi-nearby-limit">This toy exposes different routes to one result. It does not settle which subspace explanations are faithful; the authors show positive cases, and a reply disputes their diagnostic.</p>
  <details className="pi-options"><summary>Try other inputs or a tilted patch</summary><div>
   <div className="pi-input-controls"><label htmlFor={`${uid}-base`}>Original input <output>{base}</output><input id={`${uid}-base`} type="range" min="-4" max="6" step="1" value={base} onChange={event=>stopAndUpdate(()=>setBase(Number(event.target.value)))}/></label><label htmlFor={`${uid}-donor`}>Other run’s input <output>{donor}</output><input id={`${uid}-donor`} type="range" min="-4" max="6" step="1" value={donor} onChange={event=>stopAndUpdate(()=>setDonor(Number(event.target.value)))}/></label></div>
   <label className="pi-angle" htmlFor={`${uid}-angle`}>Direction within H1/H2 <output>{angle}°</output><input id={`${uid}-angle`} type="range" min="0" max="90" step="1" value={angle} onChange={event=>stopAndUpdate(()=>{setMode('mixed');setAngle(Number(event.target.value));})}/></label>
   <div className="pi-presets" role="group" aria-label="Direction controls">{[{angle:0,label:'H1 only'},{angle:45,label:'Equal mix'},{angle:90,label:'H2 only'}].map(item=><button key={item.angle} type="button" aria-pressed={mixed&&angle===item.angle} onClick={()=>stopAndUpdate(()=>{setMode('mixed');setAngle(item.angle);})}>{item.label}</button>)}</div>
   <p>H1 distinguishes the inputs, but its output weight is 0. H2 has output weight 2, but starts at 0 for every input. A tilted patch transfers part of the H1 difference into H2. When the inputs differ, only the equal mix transfers the whole output difference in this plane.</p>
   <PatchingGeometry result={result} uid={uid}/>
   <button className="pi-reset" type="button" onClick={()=>stopAndUpdate(()=>{setBase(1);setDonor(5);setAngle(45);setMode('none');})}>Restore 1 → 5 example</button>
  </div></details>
  <details className="pi-evidence"><summary>The exact model and the disagreement</summary><div>
   <p><strong>Published construction, not measured success rates.</strong> Section 3.3 specifies h = (x, 0, x), then y = 0h₁ + 2h₂ + h₃. This page computes that network with your inputs. The patch replaces one projection, retaining the perpendicular component. The angle control is an authored extension of the published equal mix.</p>
   <p><strong>Why stop at the arithmetic?</strong> The original paper includes both unsuccessful and better-supported explanations in GPT-2. Its discussion acknowledges that what counts as a meaningful component matters. The researchers argue that the proposed test can reject intuitive explanations and that multiple causal descriptions can be useful. This known toy circuit does not adjudicate their real-model disagreement.</p>
   <p className="pi-formula">h′ = h + ((donor − h) · v)v<br/>v = (cos θ, sin θ, 0) for the mixed patch.<br/>“Donor” means the other run’s hidden vector (d, 0, d).</p>
   <a href={ILLUSION_PAPER} target="_blank" rel="noreferrer">Original paper · §3.3 exact toy and §8 limits ↗</a><a href={ILLUSION_REPLY} target="_blank" rel="noreferrer">Primary reply · §3 revisits this same toy ↗</a>
  </div></details>
 </section>;
}

function PatchingGeometry({result,uid}:{result:ReturnType<typeof illusionPatch>;uid:string}){
 const X=(value:number)=>160+value*20,Y=(value:number)=>154-value*20;
 const p=result.mode==='none'?result.base*result.direction[0]:result.donor*result.direction[0];
 const projected={x:p*result.direction[0],y:p*result.direction[1]},patched={x:result.hidden[0],y:result.hidden[1]};
 const diagonal=result.mode==='mixed';
 return <figure className="pi-geometry"><svg viewBox="0 0 320 300" role="img" aria-labelledby={`${uid}-geometry-title ${uid}-geometry-desc`}>
  <title id={`${uid}-geometry-title`}>H1/H2 projection on fixed axes</title><desc id={`${uid}-geometry-desc`}>Both axes span minus six to six. Ring: original ({number(result.base)}, 0). Diamond: donor ({number(result.donor)}, 0). Filled dot: current ({number(patched.x)}, {number(patched.y)}). {diagonal?'The gold line is the patch direction. Dashed lines are perpendicular projections.':'H3 is outside this two-dimensional view.'}</desc>
  <g className="pi-geometry-grid">{[-6,-3,0,3,6].map(t=><g key={t}><path d={`M40 ${Y(t)}H280M${X(t)} 34V274`}/>{t!==0&&<><text x={X(t)} y="293" textAnchor="middle">{t}</text><text x="25" y={Y(t)+6} textAnchor="end">{t}</text></>}</g>)}</g>
  <path className="pi-geometry-axis" d="M40 154H280M160 34V274"/><text x="288" y="145" className="pi-geometry-axis-name">H1</text><text x="171" y="25" className="pi-geometry-axis-name">H2</text><text x="148" y="179" className="pi-geometry-axis-name">0</text>
  {diagonal&&<><path className="pi-direction" d={`M${X(-6*result.direction[0])} ${Y(-6*result.direction[1])}L${X(6*result.direction[0])} ${Y(6*result.direction[1])}`}/><path className="pi-projection" d={`M${X(result.donor)} ${Y(0)}L${X(projected.x)} ${Y(projected.y)}L${X(patched.x)} ${Y(patched.y)}`}/></>}
  <circle className="pi-original-point" cx={X(result.base)} cy={Y(0)} r="10"/><path className="pi-donor-point" d={`M${X(result.donor)} ${Y(0)-8}l8 8-8 8-8-8Z`}/><circle className="pi-patched-point" cx={X(patched.x)} cy={Y(patched.y)} r="4.5"/>
 </svg><figcaption><span>○ Original</span><span>◇ Other run</span><span>● Current</span>{diagonal&&<span>Gold line: mixed direction</span>}</figcaption><p>Fixed −6 to 6 axes. H3 is separate; this view shows only H1 and H2. Values always show the complete patch.</p></figure>;
}
