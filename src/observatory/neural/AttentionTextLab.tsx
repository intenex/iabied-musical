import {lazy,Suspense,useEffect,useId,useMemo,useRef,useState} from 'react';
import {AT_CONFIG,AT_CORPUS,AT_LIMITS,AT_SUBJECT_PROMPTS,AT_VOCAB,attentionTextDecode,attentionTextForward,attentionTextGenerate,attentionTextMetrics,attentionTextProbe,createAttentionTextTraining,trainAttentionTextChunk} from './attention-text-model.ts';
import type {SequenceTrace} from './sequence-model.ts';
import './attention-text.css';
import './word-investigation.css';

const TextFeatureLab=lazy(()=>import('./TextFeatureLab.tsx').then(module=>({default:module.TextFeatureLab})));

const pct=(n:number)=>`${(n*100).toFixed(1)}%`;
const word=(id:number)=>id===0?'start':id===1?'end':AT_VOCAB[id];
const firstPrompt=()=>AT_SUBJECT_PROMPTS.find(prompt=>prompt.text==='the key near the red bird')??AT_SUBJECT_PROMPTS[0];

function CoordinateStrip({values,scale,label}:{values:number[];scale:number;label:string}){
  return <div className="at-coordinates" role="img" aria-label={`${label}: ${values.map(value=>value.toFixed(3)).join(', ')}`}>
    {values.map((value,i)=><span key={i}><i className={value<0?'is-negative':''} style={{height:`${Math.max(1,Math.abs(value)/scale*23)}px`,bottom:value<0?undefined:'50%',top:value<0?'50%':undefined}}/></span>)}
  </div>;
}

function Distribution({trace,clean,erased}:{trace:SequenceTrace;clean:SequenceTrace;erased:boolean}){
  const ranked=trace.final.map((probability,token)=>({probability,token})).sort((a,b)=>b.probability-a.probability).slice(0,4);
  const remainder=Math.max(0,1-ranked.reduce((sum,item)=>sum+item.probability,0));
  return <div className="at-distribution" aria-label="Actual next-word distribution">
    {ranked.map(({token,probability})=><div key={token} className={token===trace.prediction?'is-top':''}><strong>{word(token)}</strong><span className="at-probability"><i style={{width:`${probability*100}%`}}/>{erased&&<b style={{left:`${clean.final[token]*100}%`}} title={`Clean: ${pct(clean.final[token])}`}/>}</span><output>{pct(probability)}</output></div>)}
    <p>Other {AT_VOCAB.length-ranked.length} tokens: {pct(remainder)}{erased?' · thin markers show the clean prediction':''}</p>
  </div>;
}

/** Real local next-token learning. No automatic training or generation, persistence or provider. */
export function AttentionTextLab({active=true,guided=false}:{active?:boolean;guided?:boolean}){
  const [stage,setStage]=useState<0|1|2|3>(0),stageHeading=useRef<HTMLHeadingElement>(null);
  const [featureProvenance,setFeatureProvenance]=useState<{copy:number|null;pieces:number}>({copy:null,pieces:0});
  const [state]=useState(()=>createAttentionTextTraining()),training=useRef(state);
  const [revision,refresh]=useState(0),[tokens,setTokens]=useState<number[]>(()=>[...firstPrompt().tokens]);
  const [layer,setLayer]=useState(1),[source,setSource]=useState(()=>firstPrompt().tokens.length-1),[erased,setErased]=useState(false);
  const [running,setRunning]=useState(false),[frozen,setFrozen]=useState(false),[pulse,setPulse]=useState(false);
  const [featureOpen,setFeatureOpen]=useState(false),[featureVisited,setFeatureVisited]=useState(false);
  const [message,setMessage]=useState('Start with random weights. Train, then compare two beginnings with the same ending.');
  const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const root=useRef<HTMLElement>(null),frame=useRef<number|null>(null),ticket=useRef(0),pulseTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const activeRef=useRef(active),mounted=useRef(true),inView=useRef(true),reducedRef=useRef(reduced);
  activeRef.current=active;reducedRef.current=reduced;
  const id=`at-${useId().replace(/:/g,'')}`,n=tokens.length,row=n-1,selected=Math.min(source,row),route={layer,row,source:selected};
  const clean=useMemo(()=>attentionTextForward(training.current.model,tokens),[revision,tokens]);
  const probe=useMemo(()=>attentionTextProbe(training.current.model,tokens,route),[revision,tokens,layer,row,selected]);
  const trace=erased?probe.erased:clean,block=trace.blocks[layer],weights=clean.blocks[layer].attention;
  const vectors=[block.x,block.write,block.y].map(values=>Array.from(values.slice(row*AT_CONFIG.dim,(row+1)*AT_CONFIG.dim)));
  const scale=Math.max(.001,...vectors.flat().map(Math.abs));
  const metrics=useMemo(()=>attentionTextMetrics(training.current.model),[revision]);
  const prompt=AT_SUBJECT_PROMPTS.find(item=>item.tokens.length===tokens.length&&item.tokens.every((token,index)=>token===tokens[index]));
  const counterpart=prompt?AT_SUBJECT_PROMPTS.find(item=>item.tokens.length===tokens.length&&item.tokens[2]!==tokens[2]&&item.tokens.every((token,index)=>index===2||token===tokens[index])):undefined;
  const stop=()=>{ticket.current++;if(frame.current!==null)cancelAnimationFrame(frame.current);frame.current=null;setRunning(false);};
  const quiet=()=>{if(pulseTimer.current)clearTimeout(pulseTimer.current);setPulse(false);};
  const animate=()=>{quiet();if(!reducedRef.current&&activeRef.current&&inView.current&&!document.hidden){setPulse(true);pulseTimer.current=setTimeout(()=>setPulse(false),1700);}};
  useEffect(()=>{
    mounted.current=true;
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const preference=()=>{setReduced(media.matches);if(media.matches){stop();quiet();}};
    const visibility=()=>{if(document.hidden){stop();quiet();}};
    const observer=new IntersectionObserver(([entry])=>{inView.current=entry.isIntersecting;if(!entry.isIntersecting){stop();quiet();}});
    if(root.current)observer.observe(root.current);
    media.addEventListener('change',preference);document.addEventListener('visibilitychange',visibility);
    return()=>{mounted.current=false;ticket.current++;if(frame.current!==null)cancelAnimationFrame(frame.current);if(pulseTimer.current)clearTimeout(pulseTimer.current);observer.disconnect();media.removeEventListener('change',preference);document.removeEventListener('visibilitychange',visibility);};
  },[]);
  useEffect(()=>{if(!active){stop();quiet();}},[active]);
  function train(){
    if(!activeRef.current||document.hidden||(guided&&stage!==0))return;
    stop();setErased(false);setFrozen(false);training.current.frozen=false;
    const run=++ticket.current,end=Math.min(AT_LIMITS.steps,training.current.steps+100);setRunning(true);
    setMessage('Training uses the teaching sentences only. Every visible route and prediction is recalculated from the changing weights.');
    const chunk=()=>{
      if(!mounted.current||run!==ticket.current||!activeRef.current||!inView.current||document.hidden)return;
      try{
        const result=trainAttentionTextChunk(training.current,Math.min(AT_LIMITS.perCall,end-training.current.steps),()=>run!==ticket.current||!activeRef.current||document.hidden);
        refresh(value=>value+1);
        if(result.ran&&training.current.steps<end){frame.current=requestAnimationFrame(chunk);}
        else{frame.current=null;setRunning(false);setMessage(`Stopped at ${training.current.steps} updates. The predictions are this model’s actual answers; a wrong answer stays visible.`);animate();}
      }catch(error){setRunning(false);setMessage(error instanceof Error?error.message:'Training stopped. Reset to start again.');}
    };
    frame.current=requestAnimationFrame(chunk);
  }
  function changeTokens(next:number[],notice:string){stop();setTokens([...next]);setErased(false);setMessage(notice);animate();}
  function compare(){
    stop();setFrozen(true);training.current.frozen=true;
    if(counterpart)changeTokens(counterpart.tokens,'Only the first noun changed. The same frozen weights now process a different beginning; the final two words stayed the same.');
    else changeTokens(firstPrompt().tokens,'Returned to the subject comparison with frozen weights. Change the first noun without taking a training step.');
  }
  function append(){
    stop();setFrozen(true);training.current.frozen=true;
    const next=attentionTextGenerate(training.current.model,tokens);
    if(next.token!==null&&next.tokens.length>tokens.length){changeTokens(next.tokens,`Appended “${word(next.token)}” at ${pct(next.probability)}. That token is now input. The weights did not change.${next.reason==='start-marker'?' It predicted a start marker in the middle: an actual model failure. Restore the prefix to continue.':''}`);}
    else setMessage(next.reason==='end-token'?'The model already ended this sentence. Restore the prefix to try again.':'This run reached its length limit. Restore the prefix to try again.');
  }
  function reset(){stop();quiet();training.current=createAttentionTextTraining();setTokens([...firstPrompt().tokens]);setSource(firstPrompt().tokens.length-1);setLayer(1);setErased(false);setFrozen(false);refresh(value=>value+1);setMessage('Reset to the same random seed. Learned weights, generated words and training history were cleared.');}
  function changeStage(next:0|1|2|3){stop();quiet();setStage(next);if(next>0){setFrozen(true);training.current.frozen=true;setFeatureVisited(true);}requestAnimationFrame(()=>{stageHeading.current?.focus({preventScroll:true});stageHeading.current?.scrollIntoView({block:'start',behavior:'instant'});});}
  const ended=tokens.includes(1)||tokens.slice(1).includes(0)||tokens.length-1>=AT_LIMITS.generation;
  const fullView=<section ref={guided?undefined:root} className="at-lab" aria-labelledby={`${id}-title`} data-pulse={pulse&&!reduced&&active} data-training={running} data-erased={erased}>
    <header className="at-intro"><div><span className="at-eyebrow">A real model · a very small language</span><h3 id={`${id}-title`}>Same ending.<br/><em>A different beginning.</em></h3></div><p>“The key near the red bird…” should continue <b>opens</b>. A <b>bird</b> as the first noun should continue <b>sings</b>. Can training make earlier words matter?</p></header>
    <div className="at-toolbar"><button type="button" className="at-primary" disabled={!active||running||featureOpen||training.current.steps>=AT_LIMITS.steps} onClick={train}>Train 100 updates <span aria-hidden="true">↗</span></button>{running?<button type="button" onClick={()=>{stop();setMessage(`Stopped at ${training.current.steps} updates. Learned weights are preserved.`);}}>Stop training</button>:<button type="button" onClick={compare}>Freeze &amp; change first noun <span aria-hidden="true">⇄</span></button>}<button type="button" disabled={featureOpen} onClick={reset}>Reset</button><output>{training.current.steps} / {AT_LIMITS.steps}<span> weight updates{frozen?' · frozen':''}</span></output></div>
    <div className="at-flow">
      <div className="at-stage-heading"><span className="at-step">01</span><div><h4>The words so far</h4><p>Each word is one token here. Select a word to inspect its route.</p></div><button type="button" onClick={()=>changeTokens(firstPrompt().tokens,'Restored the first teaching prefix. Weights are unchanged.')}>Restore prefix</button></div>
      <label className="at-prefix-choice"><span>Try a sentence</span><select value={prompt?.text??''} onChange={event=>{const chosen=AT_SUBJECT_PROMPTS.find(item=>item.text===event.target.value);if(chosen)changeTokens(chosen.tokens,`${chosen.split==='heldout'?'Held-out wording: this whole sentence never supplies training updates.':'Teaching wording: this sentence is among the training examples.'} Weights are unchanged.`);}}>{!prompt&&<option value="">Generated continuation</option>}{AT_SUBJECT_PROMPTS.map(item=><option value={item.text} key={item.text}>{item.text} · {item.split==='heldout'?'held out':'training'}</option>)}</select></label>
      <div className="at-route-caption"><span>Actual routes into the final position</span><div role="group" aria-label="Inspect attention block">{[0,1].map(value=><button key={value} type="button" aria-pressed={layer===value} onClick={()=>{stop();setLayer(value);setErased(false);}}>Block {value+1}</button>)}</div></div>
      <p className="at-scroll-hint" id={`${id}-scroll`}>Scroll or swipe to follow the words and their routes together <span aria-hidden="true">↔</span></p><div className="at-route-rail" role="region" aria-label="Sentence tokens and their attention routes" aria-describedby={`${id}-scroll`} tabIndex={0}><div className="at-route-canvas">
      <div className="at-prefix" role="group" aria-label="Select an earlier word route">{tokens.map((token,index)=><button key={`${index}-${token}`} type="button" aria-pressed={selected===index} className={`${index===n-1?'is-reading':''} ${index===selected?'is-selected':''}`} onClick={()=>{stop();setSource(index);setErased(false);setMessage(`Inspecting position ${index+1}, “${word(token)}”, in block ${layer+1}. No weights changed.`);}}><small>{index+1}</small><strong>{word(token)}</strong><span>{pct(weights[row*n+index])}</span></button>)}</div>
      <svg className="at-routes" viewBox="0 0 700 135" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id={`${id}-route`} x2="0" y2="1"><stop stopColor="#b8b2a4"/><stop offset="1" stopColor="#bbcff6"/></linearGradient></defs>{tokens.map((_,index)=>{const x=(index+.5)*700/n,weight=weights[row*n+index];return <g key={index} className={erased&&selected===index?'is-erased':''}><path d={`M${x} 0C${x} 65 350 45 350 119`} fill="none" stroke={selected===index?'#ecc887':`url(#${id}-route)`} strokeWidth={1+weight*24} strokeOpacity={.2+weight*.65}/><path className="at-flow-signal" d={`M${x} 0C${x} 65 350 45 350 119`} fill="none" stroke="#f3f7ff" strokeWidth="2" pathLength="100"/></g>;})}<circle cx="350" cy="119" r="12" fill="#1d212b" stroke="#c5d6f6"/><path d="M344 119h12m-6-6v12" stroke="#f1f6ff"/></svg>
      </div></div>
      <p className="at-indirect-note">An earlier word can arrive indirectly: block 1 changes what each position carries into block 2.</p>
      <div className="at-write"><div className="at-stage-heading"><span className="at-step">02</span><div><h4>Attention writes into the stream</h4><p>Mix the routed values, transform them, then add the result to the numbers already here.</p></div></div><div className="at-vector-equation">{['Already here','Attention adds','After addition'].map((label,index)=><div key={label}><span>{label}</span><CoordinateStrip values={vectors[index]} scale={scale} label={label}/><small>{index===0?'original stream':index===1?`block ${layer+1} write`:layer===1?'word readout reads this':'next block reads this'}</small>{index<2&&<b aria-hidden="true">{index===0?'+':'='}</b>}</div>)}</div><p className="at-scale-note">Twelve actual coordinates · one shared height scale · above/below the line means positive/negative.</p></div>
      <div className="at-output"><div className="at-stage-heading"><span className="at-step">03</span><div><h4>Turn the final stream into word scores</h4><p>Both attention blocks run before this distribution is computed.</p></div></div><Distribution trace={trace} clean={clean} erased={erased}/><div className="at-append"><div><span>Highest probability</span><strong>{word(trace.prediction)}</strong></div><button type="button" className="at-primary" disabled={running||erased||ended} onClick={append}>Add this word to the input <span aria-hidden="true">↰</span></button></div><p className="at-generation-note">{erased?'Restore the route before generating, so the appended word matches the displayed clean model.':ended?'This run has reached its end or length bound. Restore the prefix to try again.':'Greedy generation chooses the largest probability. It can produce a wrong or unfinished sentence.'}</p></div>
    </div>
    <div className="at-status" role="status" aria-live="polite"><strong>{running?'Learning from examples':erased?'One route erased':frozen?'Frozen weights · changing input':'Weights stay fixed between training actions'}</strong><p>{message}</p>{prompt&&<p>Teaching target: <b>{word(prompt.target)}</b> · model predicts <b>{word(trace.prediction)}</b> · {prompt.split==='heldout'?'held-out sentence':'training sentence'} prefix</p>}</div>
    <details className="at-details"><summary>Does this route actually change the word?<span>Try an intervention +</span></summary><div><p>Keep this prefix and these weights. Erase just the weighted value arriving from <b>{word(tokens[selected])}</b> at position {selected+1} in block {layer+1}. The other route weights stay fixed.</p><div className="at-intervention-actions"><button type="button" aria-pressed={!erased} onClick={()=>{stop();setErased(false);setMessage('Restored every route. The learned weights are unchanged.');animate();}}>Restore route</button><button type="button" aria-pressed={erased} onClick={()=>{stop();setErased(true);setMessage(`Erased one weighted value from position ${selected+1}. The answer is recomputed; attention weights are not renormalized.`);animate();}}>Erase selected route</button></div><div className="at-probe-comparison">{[{label:'Clean routes',value:probe.clean},{label:'Selected route erased',value:probe.erased},{label:`Control: block 2, first-position query`,value:probe.control}].map(item=><div key={item.label}><span>{item.label}</span><strong>{word(item.value.prediction)}</strong><small>{pct(item.value.final[probe.clean.prediction])} for clean winner “{word(probe.clean.prediction)}”</small></div>)}</div><p>A wide route is a mixing weight, not a percentage of the answer. The locality control erases the start position’s own route in the final block; it cannot reach the final position because there is no later mixing block. Its unchanged answer is expected. A route into the final position can matter little, and another route can matter more. This intervention only tests this tiny model and prefix.</p></div></details>
    {!guided&&<details className="at-details" onToggle={event=>{if(event.target!==event.currentTarget)return;const open=event.currentTarget.open;setFeatureOpen(open);if(open){stop();quiet();setFrozen(true);training.current.frozen=true;setFeatureVisited(true);setMessage('Word-model training is paused while its optional feature microscope is open. Close it to train the word model again.');}else setMessage('The feature microscope is paused with its frozen copy retained. Training above is available again.');}}><summary>Can learned pieces explain a word?<span>Optional · fit a microscope to this model +</span></summary>{featureVisited&&<Suspense fallback={<p role="status">Opening the local feature microscope…</p>}><TextFeatureLab model={training.current.model} modelUpdates={training.current.steps} tokens={tokens} active={active&&featureOpen}/></Suspense>}</details>}
    <details className="at-details"><summary>What did it learn, and what are its limits?<span>Corpus, math &amp; sources +</span></summary><div><p>This locally trained, two-block, attention-only model learns token and position vectors, query/key/value projections, writes and a word readout. It has no MLP, normalization, pretrained knowledge, tools or understanding test. Its twelve tokens and short corpus are an authored classroom task.</p><div className="at-metrics"><span>Training prefixes <b>{pct(metrics.training.accuracy)}</b><small>{metrics.training.examples} examples</small></span><span>Prefixes from held-out sentences <b>{pct(metrics.heldout.accuracy)}</b><small>{metrics.heldout.examples} examples</small></span><span>Held-out subject choices <b>{pct(metrics.subjects.accuracy)}</b><small>{metrics.subjects.examples} examples</small></span></div><p>Only training sentences supply gradients. Four whole sentences are held out, but 20 of their 36 prefix/target pairs also occur in training: their beginnings overlap. The four complete subject-decision prompts are unseen in training. These scores test familiar-word recombinations, not open-ended language ability. Repeatedly checking them can influence your choices; these are teaching diagnostics.</p><p className="at-formula">A = softmax(QKᵀ / √12 + causal mask)<br/>write = A V Wₒ · stream′ = stream + write<br/>p(next word) = softmax(streamfinal Wreadout)</p><p>Displayed routes come from the last row of the chosen block. Each row totals one before intervention. Erasure removes one summand of A V without changing A. Block 1 interventions can also change block 2’s routes.</p><details><summary>See every authored sentence</summary><h5>Training</h5><ul>{AT_CORPUS.training.map(sentence=><li key={sentence}>{sentence}</li>)}</ul><h5>Held out of weight updates</h5><ul>{AT_CORPUS.heldout.map(sentence=><li key={sentence}>{sentence}</li>)}</ul></details><details><summary>Inspect the twelve numbers in this addition</summary><div className="at-number-scroll"><table><thead><tr><th scope="col">Coordinate</th><th scope="col">Already here</th><th scope="col">Attention adds</th><th scope="col">After addition</th></tr></thead><tbody>{vectors[0].map((_,index)=><tr key={index}><th scope="row">{index+1}</th>{vectors.map((values,j)=><td key={j}>{values[index].toFixed(4)}</td>)}</tr>)}</tbody></table></div></details><a href="https://arxiv.org/abs/1706.03762" target="_blank" rel="noopener noreferrer">Vaswani et al. · Attention Is All You Need ↗</a><p>The paper supplies the attention architecture reference. This tiny task is our teaching adaptation; it does not reproduce the paper or a production language model.</p><p>Current input: <q>{attentionTextDecode(tokens)}</q>. All work runs in this tab and stops when this instrument closes or leaves view.</p></div></details>
  </section>;
  if(!guided)return fullView;
  const names=['Train','Freeze','Inspect','Test'] as const;
  return <section ref={root} className="wi-investigation" aria-labelledby={`${id}-guided-title`} data-stage={stage} data-word-updates={training.current.steps} data-training={running}>
    <nav className="wi-steps" aria-label="Word-model investigation steps">{names.map((name,index)=><button key={name} type="button" aria-current={stage===index?'step':undefined} onClick={()=>changeStage(index as 0|1|2|3)}><span>{index+1}</span>{name}</button>)}</nav>
    <h3 id={`${id}-guided-title`} tabIndex={-1} ref={stageHeading}>{['Teach a model to choose a word.','Keep this version for the investigation.','Learn pieces of its internal numbers.','Change a piece. Test the same model.'][stage]}</h3>
    {stage===0&&<>
      <p className="wi-lede">A key <strong>opens</strong>; a bird <strong>sings</strong>. Can examples teach it to use the earlier noun?</p>
      <div className="wi-provenance"><span>Word model <b>{training.current.steps} updates</b></span><span>Frozen copy <b>{featureProvenance.copy===null?'not taken':featureProvenance.copy+' updates'}</b></span><span>Pieces <b>{featureProvenance.pieces} updates</b></span></div>
      <div className="wi-word-machine">
        <div className="wi-prefix" aria-label="Current input words">{tokens.filter(token=>token!==0).map((token,index)=><span key={index}>{word(token)}</span>)}</div>
        <div className="wi-machine-path" aria-hidden="true"><span>↓</span><b>Model weights</b><span>↓</span></div>
        <div className="wi-next-word"><span>Model’s next word</span><strong>{word(clean.prediction)}</strong><output>{pct(clean.final[clean.prediction])}</output><small>{prompt?`Given answer: ${word(prompt.target)}`:'Generated context'}</small></div>
        <div className="wi-actions"><button type="button" className="at-primary" disabled={!active||running||training.current.steps>=AT_LIMITS.steps} onClick={train}>Teach · {Math.min(100,AT_LIMITS.steps-training.current.steps)} updates</button>{running?<button type="button" onClick={stop}>Pause</button>:<button type="button" onClick={compare}>Change first noun</button>}</div>
      </div>
      <p className="wi-status" role="status">{running?'Only the word model is learning.':`${training.current.steps} word-model updates. Changing the noun changes input, not weights.`} {prompt&&clean.prediction!==prompt.target?'Its answer misses the given answer.':''}</p>
      <details className="wi-depth"><summary>See every word score, routes, generation &amp; sources</summary>{fullView}</details>
      <button type="button" className="wi-next" onClick={()=>changeStage(1)}>Keep a copy for inspection <span aria-hidden="true">→</span></button>
    </>}
    <div hidden={stage===0}>
      {featureVisited&&<Suspense fallback={<p role="status">Opening the same model’s microscope…</p>}><TextFeatureLab model={training.current.model} modelUpdates={training.current.steps} tokens={tokens} active={active&&stage>0} onProvenance={setFeatureProvenance} guidedStage={stage===0?'freeze':stage===1?'freeze':stage===2?'inspect':'test'} onGuidedStage={next=>changeStage(next==='freeze'?1:next==='inspect'?2:3)}/></Suspense>}
    </div>
    <p className="wi-local">One small attention-only word model, then a separate microscope. Local explicit updates; nothing is saved or sent.</p>
  </section>;
}
