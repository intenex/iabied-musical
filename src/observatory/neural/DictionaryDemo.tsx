import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {createDictionary,dictionaryData,dictionaryForward,dictionaryMetrics,trainDictionary,matchDictionary,DICTIONARY_MAX_UPDATES,DICTIONARY_BATCH,DICTIONARY_RATE,type DictionaryModel,type Vec3} from './dictionary-model.ts';
import {DictionaryRebuild} from './DictionaryRebuild.tsx';
import {DictionaryExamples} from './DictionaryExamples.tsx';
import {DictionarySignalBench} from './DictionarySignalBench.tsx';
import {DictionarySparsity} from './DictionarySparsity.tsx';
import './dictionary.css';

const COLORS=['#8ed8cb','#e3b56c','#c6b1ef','#e8a59a','#92b9ef','#c2d28d'];
const SHAPES=['◇','△','○','□','✧','⬡'];
const AXES=['x','y','z'];
const PROJECTIONS:Record<string,[number,number]>={xy:[0,1],xz:[0,2],yz:[1,2]};
const number=(n:number,d=3)=>n.toFixed(d);
const vector=(v:number[])=>`[${v.map(x=>number(x)).join(', ')}]`;
type Measurement={step:number;mse:number;loss:number;active:number};
type Run={model:DictionaryModel;updates:number;history:Measurement[]};
type Previous={seed:number;lambda:number;coupling:number;updates:number;mse:number;active:number};
function measurement(model:DictionaryModel,lambda:number,step:number,coupling:number):Measurement {
  const data=dictionaryData(coupling),m=dictionaryMetrics(model,data.heldout,lambda);
  return {step,mse:m.mse,loss:dictionaryMetrics(model,data.train,lambda).loss,active:m.active};
}
function initial(seed:number,lambda:number,coupling:number):Run {const model=createDictionary(seed);return {model,updates:0,history:[measurement(model,lambda,0,coupling)]};}

function History({history}:{history:Measurement[]}) {
  const max=Math.max(.001,...history.flatMap(m=>[m.mse,m.loss]));
  const line=(key:'mse'|'loss')=>history.map((v,i)=>`${i?'L':'M'}${38+v.step/DICTIONARY_MAX_UPDATES*310},${113-v[key]/max*88}`).join(' ');
  return <svg viewBox="0 0 380 152" className="dl-history" role="img" aria-label={`Measured history: ${history.length} measurements. Current training objective ${number(history.at(-1)!.loss)}, held-out MSE ${number(history.at(-1)!.mse)}. Lines have different meanings; the training objective includes the sparsity penalty.`}>
    <path d="M38 20V113H348" stroke="#587078" fill="none"/><path d={line('loss')} stroke="#e3b56c" fill="none" strokeWidth="2"/><path d={line('mse')} stroke="#8ed8cb" fill="none" strokeWidth="2"/>
    <text x="31" y="27" textAnchor="end">{number(max,2)}</text><text x="30" y="117" textAnchor="end">0</text><text x="38" y="136">0</text><text x="348" y="136" textAnchor="end">2,000 updates</text>
  </svg>;
}

/** A small actual SAE trained against synthetic 3D data, intentionally without semantic labels. */
export function DictionaryDemo(){
  const [seed,setSeed]=useState(21),[lambda,setLambda]=useState(.035),[coupling,setCoupling]=useState(0),[run,setRun]=useState(()=>initial(21,.035,0)),[playing,setPlaying]=useState(false);
  const [selected,setSelected]=useState(2),[sample,setSample]=useState(3),[projection,setProjection]=useState('xy'),[reveal,setReveal]=useState(false),[previous,setPrevious]=useState<Previous>();
  const [signalOpen,setSignalOpen]=useState(false),[sparsityOpen,setSparsityOpen]=useState(false);
  const inspectionOpen=signalOpen||sparsityOpen;
  const [inspected,setInspected]=useState(false),[answer,setAnswer]=useState('');
  const trainingControls=useRef<HTMLDivElement>(null),rebuild=useRef<HTMLDivElement>(null);
  const id=useId(),data=useMemo(()=>dictionaryData(coupling),[coupling]),m=useMemo(()=>dictionaryMetrics(run.model,data.heldout,lambda),[run.model,data,lambda]);
  const f=dictionaryForward(run.model,data.heldout[sample].h),axes=PROJECTIONS[projection],omitted=AXES.find((_,k)=>!axes.includes(k));
  const match=useMemo(()=>reveal?matchDictionary(run.model,data.directions):undefined,[reveal,run.model,data]);
  const activations=useMemo(()=>data.heldout.map(p=>dictionaryForward(run.model,p.h).z[selected]),[data,run.model,selected]);
  const scale=Math.max(1.35,...data.heldout.flatMap(p=>p.h.map(Math.abs)),...f.reconstructed.map(Math.abs))*1.1;
  // Equal pixel scale on both axes preserves geometry in the selected projection.
  const px=(v:Vec3)=>200+v[axes[0]]/scale*115,py=(v:Vec3)=>143-v[axes[1]]/scale*115;
  function advance(count:number){setRun(old=>{const next=trainDictionary(old.model,data.train,lambda,old.updates,count);return next.updates===old.updates?old:{...next,history:[...old.history,measurement(next.model,lambda,next.updates,coupling)]};});}
  useEffect(()=>{if(!playing||inspectionOpen)return;const timer=setInterval(()=>advance(8),60);return ()=>clearInterval(timer);},[playing,data,lambda,inspectionOpen]);
  useEffect(()=>{if(run.updates>=DICTIONARY_MAX_UPDATES)setPlaying(false);},[run.updates]);
  useEffect(()=>{const hidden=()=>{if(document.hidden)setPlaying(false);};const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)setPlaying(false);});if(trainingControls.current)observer.observe(trainingControls.current);document.addEventListener('visibilitychange',hidden);return()=>{observer.disconnect();document.removeEventListener('visibilitychange',hidden);};},[]);
  function restart(nextSeed=seed,nextLambda=lambda,nextCoupling=coupling){
    setPlaying(false);if(run.updates)setPrevious({seed,lambda,coupling,updates:run.updates,mse:m.mse,active:m.active});
    setSeed(nextSeed);setLambda(nextLambda);setCoupling(nextCoupling);setRun(initial(nextSeed,nextLambda,nextCoupling));
  }
  function selectLatent(j:number){setSelected(j);setInspected(true);}
  function inspectExample(index:number){setSample(index);requestAnimationFrame(()=>{const button=rebuild.current?.querySelector<HTMLButtonElement>('.dr-play');button?.scrollIntoView({block:'center',behavior:'instant'});button?.focus({preventScroll:true});});}
  return <section className="dl-lab" aria-label="Dictionary Lab" data-updates={run.updates} data-mse={m.mse} data-active={m.active}>
    <p className="dl-kicker">Six learned pieces · a small teaching model</p>
    <div className="dl-workbench">
      <div className="dl-actions" ref={trainingControls}><button className="dl-primary" disabled={inspectionOpen||run.updates>=DICTIONARY_MAX_UPDATES} onClick={()=>setPlaying(v=>!v)}>{playing?'Pause training':'Train dictionary'}</button><button disabled={inspectionOpen||playing||run.updates>=DICTIONARY_MAX_UPDATES} onClick={()=>advance(1)}>One update</button><button disabled={inspectionOpen||playing||run.updates>=DICTIONARY_MAX_UPDATES} onClick={()=>advance(100)}>100 updates</button><button disabled={inspectionOpen} onClick={()=>restart()}>Reset</button></div>
      <div ref={rebuild}><DictionaryRebuild model={run.model} input={data.heldout[sample].h} sample={sample} selected={selected} onSelect={selectLatent} onSample={setSample} training={playing}/></div>
      <DictionaryExamples model={run.model} examples={data.heldout} selected={selected} onSelect={selectLatent} onInspect={inspectExample} training={playing} updates={run.updates}/>
      <details className="dsp-disclosure" onToggle={event=>{if(event.target!==event.currentTarget)return;const open=event.currentTarget.open;setSparsityOpen(open);if(open){setPlaying(false);const panel=event.currentTarget;requestAnimationFrame(()=>panel.scrollIntoView({block:'start',behavior:'instant'}));}}}><summary>Why keep some blocks quiet?<small>Turn one strength · balance rebuild error against activity cost</small></summary>{sparsityOpen&&<DictionarySparsity model={run.model} input={data.heldout[sample].h} sample={sample} selected={selected} updates={run.updates} trainingLambda={lambda}/>}</details>
      <details className="ds-disclosure" onToggle={event=>{if(event.target!==event.currentTarget)return;const open=event.currentTarget.open;setSignalOpen(open);if(open){setPlaying(false);const panel=event.currentTarget;requestAnimationFrame(()=>panel.scrollIntoView({block:'start',behavior:'instant'}));}}}><summary>Can one learned block remove just one signal?<small>Build a mixture · test a proposed meaning</small></summary>{signalOpen&&<DictionarySignalBench model={run.model} directions={data.directions} updates={run.updates} coupling={coupling}/>}</details>
      <details className="dl-deep-inspection"><summary>Inspect every dot &amp; change the sparsity pressure<small>Activation cloud · learned directions · held-out measurements</small></summary>
      <div className="dl-metrics" aria-label="Measured on 96 held-out synthetic examples"><span>Reconstruction error<strong data-testid="dictionary-mse">{number(m.mse,4)}</strong><small>Mean squared error · 3D</small></span><span>Active latents / input<strong data-testid="dictionary-active">{number(m.active,2)} <i>/ 6</i></strong><small>{m.inactive} inactive on this set</small></span></div>
      <div className="dl-stage">
        <div className="dl-cloud-panel">
          <div className="dl-plot-controls"><label>View <select aria-label="Dictionary projection" value={projection} onChange={e=>setProjection(e.target.value)}><option value="xy">x / y</option><option value="xz">x / z</option><option value="yz">y / z</option></select></label><span>2D projection · {omitted} not shown</span></div>
          <svg className="dl-cloud" viewBox="0 0 400 286" role="img" aria-labelledby={`${id}-plot-title ${id}-plot-description`}>
            <title id={`${id}-plot-title`}>Actual activation cloud and learned decoder directions</title><desc id={`${id}-plot-description`}>Each dot is one of 96 held-out three-dimensional inputs, projected onto {projection}. Brighter teal dots activate latent {selected+1} more. Six solid arrows are current learned decoder vectors. The ring is input {sample+1}, the gold cross is its reconstruction, and the connecting line is projected error. The {omitted} coordinate is not shown; error measurements use all three coordinates.</desc>
            <defs><marker id={`${id}-arrow`} viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L8 4L0 8Z" fill="context-stroke"/></marker></defs>
            {[-1,0,1].map(k=><g key={k}><line x1={200+k/scale*115} x2={200+k/scale*115} y1="25" y2="258" stroke="#263b42" strokeDasharray={k?'3 5':undefined}/><line x1="40" x2="360" y1={143-k/scale*115} y2={143-k/scale*115} stroke="#263b42" strokeDasharray={k?'3 5':undefined}/></g>)}
            {data.heldout.map((p,j)=><circle key={j} cx={px(p.h)} cy={py(p.h)} r={j===sample?5:3.2} fill="#8ed8cb" fillOpacity={.14+Math.min(1,activations[j]/1.2)*.82} stroke={j===sample?'#efe9dd':'none'} strokeWidth="1.8" onClick={()=>setSample(j)}><title>Input {j+1}: {vector(p.h)}; latent {selected+1} activation {number(activations[j])}</title></circle>)}
            {reveal&&data.directions.map((v,j)=><g key={`source-${j}`}><line x1="200" y1="143" x2={px(v)} y2={py(v)} stroke="#d6d9cd" strokeWidth="1.5" strokeDasharray="4 4"/><text x={px(v)+6} y={py(v)-6} className="dl-source-label">{String.fromCharCode(65+j)}</text></g>)}
            {run.model.decoder.map((v,j)=><g key={j} opacity={j===selected?1:.4}><line x1="200" y1="143" x2={px(v)} y2={py(v)} stroke={COLORS[j]} strokeWidth={j===selected?3:1.5} markerEnd={`url(#${id}-arrow)`}/><text x={px(v)+(v[axes[0]]>=0?8:-8)} y={py(v)+4} textAnchor={v[axes[0]]>=0?'start':'end'} fill={COLORS[j]}>{j+1}</text></g>)}
            <line x1={px(data.heldout[sample].h)} y1={py(data.heldout[sample].h)} x2={px(f.reconstructed)} y2={py(f.reconstructed)} stroke="#e3b56c" strokeWidth="2"/>
            <path d={`M${px(f.reconstructed)-5} ${py(f.reconstructed)-5}l10 10m0-10l-10 10`} stroke="#e3b56c" strokeWidth="2"/>
            <text x="369" y="148">{AXES[axes[0]]}</text><text x="196" y="19">{AXES[axes[1]]}</text><text x="206" y="157" className="dl-zero">0</text><text x="42" y="280">Dots = inputs · arrows = learned directions</text>
          </svg>
          <p className="dl-consequence">A latent is a learned signal. Its arrow shows what one unit of that signal adds when rebuilding the input.</p>
          <p className="dl-cloud-key">Brightness = latent {selected+1} activity · display cap 1.2</p>
          <label className="dl-penalty">Sparsity pressure λ <output>{number(lambda)}</output><input aria-label="Sparsity pressure lambda" type="range" min="0" max=".8" step=".005" value={lambda} onChange={e=>restart(seed,Number(e.target.value),coupling)}/></label>
          <p className="dl-consequence">Changing λ starts a fresh run. Larger penalties encourage less activity; reconstruction can suffer.</p>
        </div>
        <div className="dl-inspector">
          <p className="dl-section-label">Open a learned latent</p>
          <div className="dl-latents" role="group" aria-label="Select a learned latent">{run.model.decoder.map((v,j)=><button key={j} aria-label={`Inspect latent ${j+1}`} aria-pressed={selected===j} onClick={()=>selectLatent(j)} style={{'--dl-latent':COLORS[j]} as React.CSSProperties}><svg viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="17"/><line x1="21" y1="21" x2={21+v[axes[0]]*16} y2={21-v[axes[1]]*16}/><circle cx={21+v[axes[0]]*16} cy={21-v[axes[1]]*16} r="2"/></svg><span>Latent {j+1}</span><strong>{number(f.z[j],2)}</strong><i style={{width:`${Math.min(1,f.z[j]/1.5)*100}%`}}/></button>)}</div>
          <div className="dl-latent-detail"><h4 style={{color:COLORS[selected]}}>Latent {selected+1} <span>{number(m.activity[selected]*100,0)}% of held-out inputs</span></h4><p>Decoder direction <code>{vector(run.model.decoder[selected])}</code></p><p>Current activation <strong>{number(f.z[selected],4)}</strong> <span>· {m.activity[selected]===0?'inactive on these 96 inputs':`mean ${number(m.meanActivation[selected])} on this set`}</span></p></div>
          <label className="dl-example-control">Inspect input <output>{sample+1} / 96</output><input type="range" aria-label="Dictionary input example" min="0" max="95" step="1" value={sample} onChange={e=>setSample(Number(e.target.value))}/></label>
          <div className="dl-reconstruction"><span><i/> Input <code>{vector(data.heldout[sample].h)}</code></span><span><b>×</b> Reconstructed <code>{vector(f.reconstructed)}</code></span><p>All three coordinates are shown here. The gold line on the plot shows only the projected error.</p></div>
        </div>
      </div>
      </details>
      <p className="dl-status" role="status">{playing?'Learning locally · ':run.updates===0?'Start with Train dictionary · ':run.updates>=DICTIONARY_MAX_UPDATES?'Run limit reached · ':'Paused · '}<strong>{run.updates.toLocaleString()} / 2,000 updates</strong></p>
    </div>
    {previous&&<p className="dl-previous">Previous run: seed {previous.seed}, λ {number(previous.lambda)}, A/B coupling {number(previous.coupling*100,0)}%, {previous.updates} updates. Held-out MSE <strong>{number(previous.mse,4)}</strong>; active latents <strong>{number(previous.active,2)}</strong>. Compare equal update counts and settings when testing a seed.</p>}
    <div className="dl-experiments"><div><p className="dl-kicker">The identifiability trap</p><h4>What if two signals always arrive together?</h4><p>A and B are synthetic generator directions. Coupling makes B copy A’s presence and strength. At 100%, the data contains their sum but never isolates either one.</p></div><div><label className="dl-penalty">A / B co-occurrence <output>{number(coupling*100,0)}%</output><input type="range" aria-label="Generator co-occurrence" min="0" max="1" step=".25" value={coupling} onChange={e=>restart(seed,lambda,Number(e.target.value))}/></label><p>Changes the data and resets training.</p><div className="dl-seeds"><span>Initialization seed {seed}</span><button onClick={()=>restart(seed===21?27:seed===27?66:21)}>Try another seed</button><button onClick={()=>restart(21)}>Restore seed 21</button></div></div></div>
    <details className="dl-evidence" onToggle={e=>setReveal(e.currentTarget.open)}><summary>Reveal the generator · test the learned directions</summary>
      <p>Dashed A–F arrows now reveal the six known synthetic directions. Solid 1–6 arrows were learned using only the mixed inputs. Shapes below are identifiers; no human concepts are being recovered.</p>
      {match&&<><div className="dl-matching-head"><span>Best one-to-one assignment <strong>{number(match.meanCosine,3)}</strong> mean signed cosine</span><p>Cosine compares direction in all 3D coordinates: +1 is aligned, 0 is perpendicular, −1 points the other way. Assignment maximizes the total; its arrows need not match your selected projection.</p></div><div className="dl-similarity" role="table" aria-label="Three dimensional signed cosine similarity between learned and generator directions"><div role="row"><span role="columnheader">Latent</span>{SHAPES.map((s,j)=><span key={s} role="columnheader">{s} {String.fromCharCode(65+j)}</span>)}</div>{match.similarity.map((row,j)=><div key={j} role="row"><span role="rowheader">{j+1}</span>{row.map((v,k)=><span key={k} role="cell" className={match.assignment[j]===k?'dl-assigned':''} style={{background:`rgba(142,216,203,${Math.max(0,v)*.22})`}}>{number(v,2)}{match.assignment[j]===k&&<small>paired</small>}</span>)}</div>)}</div><p className="dl-selected-match">Latent {selected+1} is assigned to {String.fromCharCode(65+match.assignment[selected])}: <code>{vector(data.directions[match.assignment[selected]])}</code>. Similarity {number(match.similarity[selected][match.assignment[selected]],4)}. A good angle is geometric evidence, not a complete recovery test.</p></>}
      <p>Even with low reconstruction error, latents may mix signals, split a signal, or go inactive. Compare which inputs activate them. At 100% A/B coupling, separate recovery is underdetermined from these examples.</p>
      <div className="dl-generator-input"><span>Known generator strengths for input {sample+1}</span>{data.heldout[sample].source.map((v,j)=><div key={j}><span>{SHAPES[j]} {String.fromCharCode(65+j)}</span><meter min="0" max="1.15" value={v}/><output>{number(v,2)}</output></div>)}</div>
    </details>
    <details className="dl-internals"><summary>Open the mathematics, learning curve, and exact calculation</summary><p className="dl-formula">z = ReLU(Wₑh + bₑ)<br/>ĥ = Dz + bᵈ<br/>L = meanᵢ [ ⅓ ∑ₖ (ĥᵢₖ − hᵢₖ)² + λ ∑ⱼ zᵢⱼ ]</p><p>The encoder maps 3 numbers to 6 nonnegative activations. Each decoder column is a unit vector in 3D; adding those columns weighted by z and the decoder bias reconstructs the input. The loss penalizes squared reconstruction error and total activation. It does not reward matching the hidden generator.</p><div className="dl-exact"><p>Selected latent {selected+1}:<br/>encoder <code>{vector(run.model.encoder[selected])}</code><br/>encoder bias <code>{number(run.model.encoderBias[selected],5)}</code><br/>preactivation <code>{number(f.pre[selected],5)}</code> → ReLU → <code>{number(f.z[selected],5)}</code><br/>decoder bias <code>{vector(run.model.decoderBias)}</code></p><div><p className="dl-curve-legend"><span>Training objective (gold)</span><span>Held-out MSE (teal)</span></p><History history={run.history}/></div></div><p>Training uses analytic gradients, cyclic batches of {DICTIONARY_BATCH} from 192 fixed synthetic examples, learning rate {DICTIONARY_RATE}, then projects each decoder column back to unit length. This prevents inflating decoder scale to make the activity penalty artificially small. The 96 held-out examples never supply gradients. “Inactive” means no activation above 0.000001 on this finite evaluation set, not dead for every possible input.</p><p>The seed changes model initialization, not the generator or held-out examples. Data has no noise. This small baseline has no dead-latent revival, optimizer momentum, language model, or semantic evaluation. Training is bounded and the plotted measurements can fluctuate.</p><p><a href="https://arxiv.org/html/2406.04093v1#S2.SS2" target="_blank" rel="noreferrer">Scaling and evaluating sparse autoencoders · §2.2</a> motivates the ReLU reconstruction-plus-sparsity objective; this teaching model uses an independent encoder input bias, uncentered inputs, and coordinate-mean error. <a href="https://arxiv.org/html/2406.04093v1#S4" target="_blank" rel="noreferrer">§4 separates training metrics from feature evaluation.</a> <a href="https://transformer-circuits.pub/2022/toy_model/index.html" target="_blank" rel="noreferrer">Toy Models of Superposition</a> supplies the broader geometric motivation. This is a new synthetic experiment, not a reproduction of either paper.</p></details>
    <div className="dl-challenge"><p className="dl-kicker">Field exercise</p><div className="dl-discoveries" aria-label="Experiment steps"><span data-complete={run.updates>=100}>{run.updates>=100?'✓':'○'} Train 100 updates</span><span data-complete={inspected}>{inspected?'✓':'○'} Inspect a latent</span><span data-complete={reveal}>{reveal?'✓':'○'} Reveal and compare</span></div><h4>If reconstruction error falls, what has been established?</h4><div className="dl-answer-options"><button aria-pressed={answer==='recovered'} onClick={()=>setAnswer('recovered')}>The hidden signals were recovered.</button><button aria-pressed={answer==='fit'} onClick={()=>setAnswer('fit')}>The inputs are reconstructed more closely.</button></div>{answer&&<p className="dl-answer" role="status">{answer==='fit'?'Exactly. Now test the directions and activation patterns separately. Lower error alone does not identify what a latent represents.':'That conclusion needs another test. Several decompositions can reconstruct the same inputs; compare known directions and activation patterns before claiming recovery.'}</p>}</div>
    <p className="dl-local">Local synthetic experiment · no API calls · 2,000-update limit per run · changing λ, coupling, or seed resets the run. Results clear when you leave this chapter.</p>
  </section>;
}
