import {useEffect,useId,useMemo,useRef,useState,type CSSProperties} from 'react';
import {DISCOVERY_SPEC,DISCOVERY_SOURCES,createDiscovery,discoveryDataset,discoveryMetrics,discoveryNeuronExamples,encodeDiscovery,inspectDiscovery,stepDiscovery,type DiscoveryVector} from './monosemantic-discovery-model.ts';
import './monosemantic-discovery.css';

const PENALTIES=[{label:'Keep detail',value:0},{label:'Sparse',value:DISCOVERY_SPEC.trainingPenalty},{label:'Very sparse',value:.4}];
const percent=(x:number)=>`${(x*100).toFixed(1)}%`;
const fixed=(x:number)=>Math.abs(x)<.0005?'0':x.toFixed(2);
function LightMap({values,label,residual=false,small=false,focus=false}:{values:DiscoveryVector;label:string;residual?:boolean;small?:boolean;focus?:boolean}){
 return <div className={`md-light-map${small?' md-light-map-small':''}${residual?' md-light-map-residual':''}`} role="img" aria-label={`${label}. Readings: ${values.map(fixed).join(', ')}.`}>
  {values.map((v,i)=><i key={i} className={focus&&i===0?'md-focus-light':undefined} style={{'--md-brightness':Math.min(1,Math.abs(v)/.9),'--md-sign':v<0?'-1':'1'} as CSSProperties} aria-hidden="true"/>)}
 </div>;
}
function MiniChart({history}:{history:number[]}){
 const max=Math.max(.001,...history),path=history.map((v,i)=>`${i===0?'M':'L'}${(i/Math.max(1,DISCOVERY_SPEC.epochs)*240).toFixed(2)},${(36-v/max*32).toFixed(2)}`).join(' ');
 return <svg className="md-loss-chart" viewBox="0 0 240 40" preserveAspectRatio="none" role="img" aria-label="Held-out reconstruction error after each actual learning step. Exact current values appear beside the chart."><path className="md-chart-guide" d="M0 36H240"/><path className="md-chart-line" d={path}/></svg>;
}
export function MonosemanticDiscoveryLab(){
 const uid=`md-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`,instrument=useRef<HTMLDivElement>(null);
 const data=useMemo(()=>discoveryDataset(),[]),training=useMemo(()=>data.train.map(s=>s.values),[data]),testing=useMemo(()=>data.test.map(s=>s.values),[data]);
 const [model,setModel]=useState(()=>createDiscovery()),[running,setRunning]=useState(false),[visible,setVisible]=useState(true),[hidden,setHidden]=useState(false),[reduced,setReduced]=useState(false),[motion,setMotion]=useState(true);
 const [sample,setSample]=useState(0),[penalty,setPenalty]=useState<number>(DISCOVERY_SPEC.trainingPenalty),[selected,setSelected]=useState(0);
 const metrics=useMemo(()=>discoveryMetrics(model.dictionary,testing),[model.dictionary,testing]);
 const [history,setHistory]=useState<number[]>(()=>[discoveryMetrics(createDiscovery().dictionary,testing).relativeError]);
 const fit=useMemo(()=>encodeDiscovery(model.dictionary,data.test[sample].values,penalty),[model.dictionary,data.test,sample,penalty]);
 const original=data.test[sample].values,energy=original.reduce((s,v)=>s+v*v,0),relativeError=fit.residual.reduce((s,v)=>s+v*v,0)/energy;
 const selectedContribution=model.dictionary[selected].map(v=>v*fit.code[selected]);
 const neuronExamples=useMemo(()=>discoveryNeuronExamples(),[]),inspection=useMemo(()=>inspectDiscovery(model.dictionary),[model.dictionary]);
 const finished=model.epoch===DISCOVERY_SPEC.epochs,paused=running&&(!visible||hidden);
 useEffect(()=>{
  const media=window.matchMedia('(prefers-reduced-motion: reduce)'),syncMotion=()=>setReduced(media.matches),syncHidden=()=>{setHidden(document.hidden);if(document.hidden)setRunning(false);};
  syncMotion();syncHidden();media.addEventListener('change',syncMotion);document.addEventListener('visibilitychange',syncHidden);
  const observer=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{const next=entries[0]?.isIntersecting??true;setVisible(next);if(!next)setRunning(false);},{threshold:0}):null;
  if(instrument.current)observer?.observe(instrument.current);
  return()=>{observer?.disconnect();media.removeEventListener('change',syncMotion);document.removeEventListener('visibilitychange',syncHidden);};
 },[]);
 function advance(){
  if(finished)return;
  const next=stepDiscovery(model,training,1);
  setModel(next);setHistory(h=>[...h,discoveryMetrics(next.dictionary,testing).relativeError]);
  if(next.epoch===DISCOVERY_SPEC.epochs)setRunning(false);
 }
 useEffect(()=>{
  if(!running||!visible||hidden||finished)return;
  const timer=window.setTimeout(()=>{
   const next=stepDiscovery(model,training,1);
   setModel(next);setHistory(h=>[...h,discoveryMetrics(next.dictionary,testing).relativeError]);
   if(next.epoch===DISCOVERY_SPEC.epochs)setRunning(false);
  },reduced||!motion?16:85);
  return()=>window.clearTimeout(timer);
 },[running,visible,hidden,finished,model,training,testing,reduced,motion]);
 function reset(){setRunning(false);const next=createDiscovery();setModel(next);setHistory([discoveryMetrics(next.dictionary,testing).relativeError]);setPenalty(DISCOVERY_SPEC.trainingPenalty);setSelected(0);}
 function changeSample(delta:number){setSample(i=>(i+delta+data.test.length)%data.test.length);}
 const learningLabel=finished?'Learning complete':model.epoch===0?'Random starting pieces':`Learning step ${model.epoch} of ${DISCOVERY_SPEC.epochs}`;
 return <section className="md-lab" data-epoch={model.epoch} data-running={running} data-visible={visible} data-motion={motion&&!reduced} data-trained={finished} aria-labelledby={`${uid}-title`}>
  <header className="md-heading"><p className="md-kicker">A real calculation · an invented miniature world</p><h2 id={`${uid}-title`}>One light.<br/><em>Many possible causes.</em></h2><p>Different patterns can light up the same square. Let this small learner try to separate them—without being told their names.</p></header>
  <div ref={instrument} className="md-instrument">
   <div className="md-instrument-title"><span><b aria-hidden="true">✳</b> THE UNMIXING DESK</span><span>9 readings → 12 pieces</span></div>
   <div className="md-action-row"><button className="md-primary" type="button" onClick={()=>finished?reset():setRunning(v=>!v)} aria-pressed={running&&!paused}>{finished?'Start over ↺':running?'Pause learning Ⅱ':model.epoch===0?'Discover the pieces →':'Continue learning →'}</button><button className="md-step" type="button" onClick={advance} disabled={running||finished}>One learning step</button></div>
   <div className="md-training-state" role="status" aria-live="polite" aria-atomic="true">{paused?'Paused while outside the visible page.':finished?'48 real learning steps complete. Try a new sample.':running?'Fitting recurring patterns. No names or answers supplied.':model.epoch===0?'The pieces below start as seeded random weights.':`Paused after ${model.epoch} real learning ${model.epoch===1?'step':'steps'}.`}</div>
   <div className="md-progress" role="progressbar" aria-label="Dictionary learning steps" aria-valuemin={0} aria-valuemax={DISCOVERY_SPEC.epochs} aria-valuenow={model.epoch}><i style={{width:`${model.epoch/DISCOVERY_SPEC.epochs*100}%`}}/></div>
   <div className="md-sample-toolbar"><div><span className="md-eyebrow">Unseen sample</span><strong>{String(sample+1).padStart(2,'0')} <small>/ {data.test.length}</small></strong></div><div className="md-sample-buttons"><button type="button" onClick={()=>changeSample(-1)} aria-label="Previous held-out sample">←</button><button type="button" onClick={()=>changeSample(1)} aria-label="Next held-out sample">Next sample →</button></div></div>
   <div className="md-rebuild-row">
    <div className="md-reading-card"><h3>Observed</h3><LightMap values={original} label={`Held-out sample ${sample+1}`} focus/><span>What came in</span></div>
    <div className="md-reading-card md-reconstructed"><h3>Rebuilt</h3><LightMap values={fit.reconstruction} label="Weighted sum of all twelve learned pieces" focus/><span>Pieces added up</span></div>
    <div className="md-reading-card md-residual"><h3>Difference</h3><LightMap values={fit.residual} label="Observed minus rebuilt, with absolute magnitudes shown in coral" residual/><span>{percent(relativeError)} energy missed</span></div>
   </div>
   <div className="md-inference"><span className="md-eyebrow">Re-read with the same pieces</span><div className="md-penalties" role="group" aria-label="Choose the sparsity penalty used to read this sample">{PENALTIES.map(p=><button type="button" key={p.value} aria-pressed={penalty===p.value} onClick={()=>setPenalty(p.value)}>{p.label}</button>)}</div><p>{penalty===0?'Extra pieces are free; a closer rebuild can use small contributions.':penalty===.4?'Stronger pressure for fewer pieces leaves more unexplained.':'A small penalty favors fewer pieces and shrinks their strength.'}</p></div>
   <div className="md-reading-key"><i aria-hidden="true"/><span>Each square is one reading. Brighter means a larger number. Every grid uses the same scale, capped at 0.90.</span></div>
   <div className="md-dictionary-title"><div><span className="md-eyebrow">{learningLabel}</span><h3>{finished?'Recurring pieces emerge.':'Watch the pieces take shape.'}</h3></div><span>{fit.active} <small>/ 12 active</small></span></div>
   <div className="md-pieces" role="group" aria-label="Inspect one learned piece and its coefficient for this sample">
    {model.dictionary.map((atom,j)=><button className="md-piece" type="button" key={j} aria-pressed={selected===j} data-active={fit.code[j]>.01} onClick={()=>setSelected(j)} aria-label={`Piece ${j+1}, coefficient ${fixed(fit.code[j])}. Inspect its contribution.`}><LightMap values={atom} label={`Learned piece ${j+1}`} small/><span>{String(j+1).padStart(2,'0')}</span><strong>×{fixed(fit.code[j])}</strong><i className="md-coefficient-track" aria-hidden="true"><b style={{width:`${Math.min(1,fit.code[j]/1.5)*100}%`}}/></i></button>)}
   </div>
   <div className="md-contribution" aria-live="polite"><LightMap values={selectedContribution} label={`Piece ${selected+1} weighted by its current coefficient`} small/><p><strong>Piece {String(selected+1).padStart(2,'0')} × {fixed(fit.code[selected])}</strong><span>adds {fixed(selectedContribution[0])} to the ringed reading. All twelve contributions make the rebuild above.</span></p></div>

   <div className="md-validation"><div><span className="md-eyebrow">48 held-out samples · fixed training penalty</span><MiniChart history={history}/></div><div><strong>{percent(metrics.relativeError)}</strong><span>total energy missed</span><small>{model.epoch} / {DISCOVERY_SPEC.epochs} steps</small></div></div>
   <p className="md-insight">{finished?'Shared readings did not have to become named neurons. A learned piece combines several readings, and several pieces can share one reading.':'A single bright reading cannot tell you which pattern caused it. Look across readings and across many examples.'}</p>
  </div>
  <details className="md-depth"><summary>Why can one light have several meanings?</summary><div><p>The ring marks reading 1. Each of these different invented source patterns lights it equally strongly. That one reading alone cannot distinguish them.</p><div className="md-ambiguity">{neuronExamples.map(ex=><div key={ex.id}><LightMap values={ex.values} label={`Invented source pattern ${ex.id+1}`} small focus/><strong>Source {String(ex.id+1).padStart(2,'0')}</strong><span>reading 1: {fixed(ex.response)}</span></div>)}</div><p>Source patterns generate the examples; they are never shown to the fitting algorithm. The dictionary sees only nine numbers per example. Real neurons can also respond to many unrelated contexts, but these geometric patterns are not language concepts.</p></div></details>
  <details className="md-depth"><summary>What actually learned? Inspect the experiment</summary><div>
   <p><strong>A tiny sparse dictionary, not a language model or a trained encoder.</strong> We invented twelve three-cell patterns on nine readings. Each example adds one or two patterns at varying strengths. There is no noise. This makes discovery much easier than interpreting a real model.</p>
   <div className="md-spec-grid"><p><strong>240 / 48</strong><span>training / held-out maps</span></p><p><strong>9 → 12</strong><span>readings / learned pieces</span></p><p><strong>48</strong><span>bounded fitting steps</span></p><p><strong>27</strong><span>dictionary random seed</span></p></div>
   <p>Each step first infers nonnegative coefficients for each training map, then updates the twelve dictionary vectors. Neither source identities nor the held-out maps are used to update the dictionary. Piece numbers are random slots, not supplied meanings.</p>
   <p className="md-equation">Minimize ½‖x − Dz‖² + λ∑z<br/><span>z ≥ 0 · D ≥ 0 · each dictionary vector has length ≤ 1</span></p>
   <p>Coefficient inference uses 32 coordinate-descent sweeps from zero, so it is a finite approximation. The dictionary update solves one vector at a time and projects it onto the nonnegative unit ball. Active means coefficient greater than 0.01; every nonzero coefficient contributes to the rebuild. Training always uses λ = 0.065. The buttons change only the selected sample’s inference penalty: 0, 0.065, or 0.4.</p>
   <p>“Energy missed” is ∑(observed − rebuilt)² / ∑observed². The chart pools these sums over all 48 held-out maps after each real step, using λ = 0.065 throughout. Current held-out mean squared error per reading: <strong>{metrics.mse.toFixed(6)}</strong>; average pieces above 0.01: <strong>{metrics.active.toFixed(2)}</strong>; unused on held-out maps: <strong>{metrics.activity.filter(n=>n===0).length} / 12</strong>.</p>
   <p>The data are seeded and deterministic. Another initialization or dataset can produce duplicates, unused pieces, or different decompositions. Low reconstruction error does not establish a feature’s meaning or a causal role in a model’s answer.</p>
   <details className="md-audit"><summary>Post-fit source comparison · inspection only</summary><p>Cosine similarity compares each learned direction with the closest invented source direction after fitting. Multiple units may match the same source. This is not a one-to-one recovery score or evidence of semantic understanding.</p><div className="md-audit-scroll"><table><caption>Current learned vectors · generator used only for this diagnostic</caption><thead><tr><th scope="col">Piece</th><th scope="col">Closest source</th><th scope="col">Cosine</th><th scope="col">Test maps active</th></tr></thead><tbody>{inspection.map((match,j)=><tr key={j}><th scope="row">{j+1}</th><td>{match.source+1}</td><td>{match.similarity.toFixed(4)}</td><td>{metrics.activity[j]} / 48</td></tr>)}</tbody></table></div></details>
  </div></details>
  <details className="md-depth md-paper"><summary>What did the 2023 paper actually show?</summary><div><p><strong>Towards Monosemanticity</strong> studied the 512-neuron MLP of a one-layer transformer. Its sparse autoencoders learned more features than there were neurons. The detailed A/1 analysis used 4,096 learned features.</p><p>The paper trained a ReLU encoder and a linear decoder with biases, reconstruction loss and an L1 activity penalty. Our toy instead iteratively infers coefficients and restricts the dictionary to nonnegative grid patterns. It illustrates dictionary learning; it does not reproduce their autoencoder, data, language features, scale, or evidence.</p><p>Researchers inspected activating text and tested selected features’ effects. Features could be more specific than individual neurons. Labels remain interpretations; larger dictionaries can split features, and readable features do not amount to a complete account of the model.</p><nav aria-label="Primary source sections for the discovery experiment">{DISCOVERY_SOURCES.map(s=><a key={s.anchor} href={`${DISCOVERY_SPEC.paper}#${s.anchor}`} target="_blank" rel="noreferrer">{s.label} ↗</a>)}</nav><small>Sections checked {DISCOVERY_SPEC.checkedOn}. All grids, data, fitting results and numbers in this instrument are our local toy.</small></div></details>
  <footer className="md-footer"><span>Local fitting · no AI calls · nothing saved</span><button type="button" aria-pressed={motion&&!reduced} onClick={()=>setMotion(v=>!v)} disabled={reduced}>{reduced?'Reduced motion respected':motion?'Turn motion off':'Turn motion on'}</button></footer>
 </section>;
}
