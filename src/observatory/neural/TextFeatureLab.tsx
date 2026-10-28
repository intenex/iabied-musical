import {useEffect,useId,useMemo,useRef,useState,type CSSProperties} from 'react';
import {AT_VOCAB} from './attention-text-model.ts';
import type {SequenceModel} from './sequence-model.ts';
import {
  TEXT_FEATURE_LIMITS,captureTextFeatureSnapshot,createTextFeatureRun,
  stepTextFeatureTraining,textFeatureFitMetrics,textFeatureForward,textFeatureInput,
  textFeatureNormalize,textFeatureProbe,textFeatureReceipts,
  type TextFeatureSnapshot,type TextFeatureRun,
} from './text-feature-model.ts';
import './text-feature.css';

type Session={snapshot:TextFeatureSnapshot;run:TextFeatureRun};
const number=(value:number,digits=3)=>value.toFixed(digits).replace('-','−');
const percent=(value:number)=>`${(100*value).toFixed(1)}%`;
const word=(token:number)=>token===0?'〈start〉':token===1?'〈end〉':AT_VOCAB[token];
const COLORS=['#c0d1f0','#ebe6d9','#ebc486','#a2bcec','#dfaaa5','#c7d69c'];
const pieceColor=(piece:number)=>({'--tf-piece':COLORS[piece%COLORS.length]} as CSSProperties);

function Vector({values,scale,label}:{values:readonly number[];scale:number;label:string}){
  return <svg className="tf-vector" viewBox="0 0 288 86" role="img" aria-label={`${label}: ${values.map(value=>number(value,4)).join(', ')}`}>
    <path d="M4 33H284" stroke="#807a6c5b"/>
    {values.map((value,k)=>{const height=Math.abs(value)/scale*25;return <g key={k}><rect x={k*24+5} y={value<0?33:33-height} width="15" height={Math.max(.4,height)} rx="2" fill={value<0?'#e7e2d7':'#bccbe7'}/><text x={k*24+12} y="81" textAnchor="middle">{k+1}</text></g>;})}
  </svg>;
}

/** This instrument trains only its separate microscope. A captured language
 * model never changes, including after parent training resumes while closed. */
export function TextFeatureLab({model,modelUpdates,tokens:parentTokens,active=true,guidedStage,onGuidedStage,onProvenance}:{model:SequenceModel;modelUpdates:number;tokens:readonly number[];active?:boolean;guidedStage?:'freeze'|'inspect'|'test';onGuidedStage?:(stage:'freeze'|'inspect'|'test')=>void;onProvenance?:(value:{copy:number|null;pieces:number})=>void}){
  const [conclusion,setConclusion]=useState('');
  const [session,setSession]=useState<Session|null>(null),[tokens,setTokens]=useState<number[]>(()=>[...parentTokens]);
  const [feature,setFeature]=useState(0),[strength,setStrength]=useState(0),[running,setRunning]=useState(false);
  const [status,setStatus]=useState('First, take a frozen copy of the word model above. No second network has been trained yet.');
  const root=useRef<HTMLElement>(null),current=useRef(session),frame=useRef<number|null>(null),ticket=useRef(0),mounted=useRef(true),inView=useRef(true),activeRef=useRef(active);
  current.current=session;activeRef.current=active;
  const id=`tf-${useId().replace(/:/g,'')}`;
  const probe=useMemo(()=>session?textFeatureProbe(session.snapshot,session.run.dictionary,tokens,feature,strength):null,[session,tokens,feature,strength]);
  const input=useMemo(()=>session?textFeatureInput(session.snapshot,tokens):null,[session?.snapshot,tokens]);
  const fitMetrics=useMemo(()=>session?textFeatureFitMetrics(session.snapshot,session.run.dictionary):null,[session]);
  const receipts=useMemo(()=>session?textFeatureReceipts(session.snapshot,session.run.dictionary,feature):[],[session,feature]);

  function stop(notice?:string){ticket.current++;if(frame.current!==null)cancelAnimationFrame(frame.current);frame.current=null;setRunning(false);if(notice)setStatus(notice);}
  useEffect(()=>{
    mounted.current=true;
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const preference=()=>{if(media.matches)stop('Paused after the motion preference changed. Choose Teach pieces to resume explicitly.');};
    const hidden=()=>{if(document.hidden)stop('Paused while this tab was hidden. The frozen copy and learned pieces are retained.');};
    const observer=new IntersectionObserver(([entry])=>{inView.current=entry.isIntersecting;if(!entry.isIntersecting)stop();});
    if(root.current)observer.observe(root.current);
    media.addEventListener('change',preference);
    document.addEventListener('visibilitychange',hidden);
    return()=>{mounted.current=false;ticket.current++;if(frame.current!==null)cancelAnimationFrame(frame.current);observer.disconnect();media.removeEventListener('change',preference);document.removeEventListener('visibilitychange',hidden);};
  },[]);
  useEffect(()=>{if(!active)stop('Paused because this experiment closed. Reopening keeps the same frozen copy and learned pieces.');},[active]);

  useEffect(()=>{if(guidedStage)stop();},[guidedStage]);
  useEffect(()=>{onProvenance?.({copy:session?.snapshot.modelUpdates??null,pieces:session?.run.steps??0});},[session?.snapshot.modelUpdates,session?.run.steps,onProvenance]);

  function capture(){
    stop();setConclusion('');
    try{
      const snapshot=captureTextFeatureSnapshot(model,modelUpdates),run=createTextFeatureRun(),nextTokens=[...parentTokens];
      const input=textFeatureInput(snapshot,nextTokens),forward=textFeatureForward(run.dictionary,textFeatureNormalize(snapshot,input.residual));
      const next={snapshot,run};current.current=next;setSession(next);setTokens(nextTokens);setFeature(forward.strengths.indexOf(Math.max(...forward.strengths)));setStrength(0);
      setStatus(`Copied the word model at ${modelUpdates} updates. Its weights will stay fixed. Train the separate set of pieces below.`);
    }catch(error){setStatus(error instanceof Error?error.message:'Could not take this copy. Try again.');}
  }
  function resetPieces(){if(!session)return;stop();const next={snapshot:session.snapshot,run:createTextFeatureRun()};current.current=next;setSession(next);setStrength(0);setStatus('Reset the learned pieces. The frozen word-model copy and selected prefix are unchanged.');}
  function train(){
    const start=current.current;if(!start||!activeRef.current||document.hidden||!inView.current||!root.current?.getClientRects().length||start.run.steps>=TEXT_FEATURE_LIMITS.steps)return;
    stop();const runTicket=++ticket.current,end=Math.min(TEXT_FEATURE_LIMITS.steps,start.run.steps+100);setRunning(true);
    setStatus('Learning pieces from the frozen word model’s numbers. Only this second network changes.');
    const chunk=()=>{
      if(!mounted.current||runTicket!==ticket.current||!activeRef.current||document.hidden||!inView.current||!root.current?.getClientRects().length){if(mounted.current&&runTicket===ticket.current)stop();return;}
      const previous=current.current;if(!previous)return;
      try{
        const run=stepTextFeatureTraining(previous.run,previous.snapshot,Math.min(10,end-previous.run.steps),()=>runTicket!==ticket.current||!activeRef.current||document.hidden);
        const next={snapshot:previous.snapshot,run};current.current=next;setSession(next);
        if(run.steps<end&&run.steps>previous.run.steps)frame.current=requestAnimationFrame(chunk);
        else{frame.current=null;setRunning(false);setStatus(`Paused at ${run.steps} microscope updates. Select a piece and test what happens to the word prediction.`);}
      }catch(error){stop(error instanceof Error?error.message:'Training stopped. Reset the pieces to try again.');}
    };
    frame.current=requestAnimationFrame(chunk);
  }
  function selectFeature(next:number){stop();setFeature(next);setStatus(`Inspecting learned piece ${next+1}. The same frozen word model supplies every comparison.`);}
  function selectInput(key:string){if(!session)return;const example=[...session.snapshot.fit,...session.snapshot.check].find(item=>item.key===key);if(!example)return;stop();setTokens([...example.tokens]);setStatus(`${example.split==='fit'?'This prefix helped fit the pieces.':'This exact prefix was excluded from fitting both the word model and these pieces.'} The frozen weights are unchanged.`);}
  function erase(next:number){stop();setStrength(next);setStatus(next===0?'Restored the selected piece. This test now reproduces the original word distribution exactly.':`Removed ${percent(next)} of piece ${feature+1}’s contribution. The reconstruction error stays in the stream.`);}

  const stale=session&&modelUpdates!==session.snapshot.modelUpdates;
  const ranked=probe?AT_VOCAB.map((_,token)=>({token,maximum:Math.max(probe.original.final[token],probe.rebuild.final[token],probe.removed.final[token])})).sort((a,b)=>b.maximum-a.maximum||a.token-b.token).slice(0,4):[];
  const maxStrength=probe?Math.max(.001,...probe.strengths):1;
  const vectorScale=probe?Math.max(.001,...probe.residual.map(Math.abs),...probe.reconstructed.map(Math.abs),...probe.error.map(Math.abs)):1;
  const selectedInMenu=session&&input?[...session.snapshot.fit,...session.snapshot.check].some(example=>example.key===input.key):false;
  const versions=probe?[
    {id:'original',label:'Original',trace:probe.original},
    {id:'rebuild',label:'Rebuilt numbers',trace:probe.rebuild},
    {id:'erased',label:strength===0?'Piece restored':`Piece ${feature+1} removed`,trace:probe.removed},
  ]:[];

  const fullView=<section className="tf-lab" ref={guidedStage?undefined:root} aria-labelledby={`${id}-title`} data-testid="text-feature-lab" data-snapshot-updates={session?.snapshot.modelUpdates??''} data-sae-updates={session?.run.steps??0} data-training={running} data-feature={feature} data-strength={strength}>
    <header className="tf-intro"><span className="tf-kicker">A MICROSCOPE FOR THE MODEL YOU TRAINED</span><h3 id={`${id}-title`}>Can learned pieces<br/><em>explain the next word?</em></h3><p>The word model carries twelve numbers forward. Train a second network to rebuild those numbers from small learned pieces. Then test its effect on the word prediction.</p></header>
    <div className="tf-capture"><div><strong>{session?`Frozen word model · ${session.snapshot.modelUpdates} updates`:`Word model above · ${modelUpdates} updates`}</strong><p>{session?stale?'The model above has changed. This experiment still uses its earlier frozen copy.':'Every comparison below uses this same copy.':'Taking a copy starts this experiment. It does not train either network.'}</p></div><button type="button" className={session?'':'tf-primary'} disabled={!active||running} onClick={capture}>{session?'Take a new copy':'Take a frozen copy'}<span aria-hidden="true">↘</span></button></div>
    {session&&probe&&input&&fitMetrics?<>
      {session.snapshot.modelUpdates===0&&<p className="tf-notice">This copy has random, untrained word-model weights. Train the model above, then take a new copy to study its learned behavior.</p>}
      <div className="tf-stages">
        <section className="tf-stage" aria-labelledby={`${id}-words`}>
          <div className="tf-heading"><span>01</span><div><h4 id={`${id}-words`}>Start with the words</h4><p>These words produce the numbers we will inspect.</p></div></div>
          <label className="tf-prefix-select"><span>Choose a prefix</span><select value={input.key} onChange={event=>selectInput(event.target.value)}>{!selectedInMenu&&<option value={input.key}>{input.text} · current input</option>}<optgroup label="New prefixes · excluded from both fits">{session.snapshot.check.map(example=><option key={example.key} value={example.key}>{example.text}</option>)}</optgroup><optgroup label="Prefixes used to fit the pieces">{session.snapshot.fit.map(example=><option key={example.key} value={example.key}>{example.text}</option>)}</optgroup></select></label>
          <div className="tf-words" aria-label="Current prefix">{tokens.map((token,k)=><span key={k}>{word(token)}</span>)}</div>
          <div className="tf-carried"><div><span className="tf-kicker">WHAT THE WORD MODEL CARRIES</span><p>Twelve actual numbers, after attention block 2.</p></div><Vector values={probe.residual} scale={vectorScale} label="Original final-position residual"/></div>
          <p className="tf-split">{input.split==='fit'?'This exact prefix helped fit both networks.':'This exact prefix was excluded from both fits.'} Familiar words and shorter contexts can still overlap.</p>
        </section>

        <section className="tf-stage" aria-labelledby={`${id}-pieces`}>
          <div className="tf-heading"><span>02</span><div><h4 id={`${id}-pieces`}>Learn a set of pieces</h4><p>A separate network combines these pieces to rebuild the twelve numbers.</p></div></div>
          <div className="tf-training"><button type="button" className="tf-primary" disabled={!active||session.run.steps>=TEXT_FEATURE_LIMITS.steps} onClick={running?()=>stop('Paused. The learned pieces and frozen word model are retained.'):train}>{running?'Pause learning':'Train pieces · 100 updates'}<span aria-hidden="true">{running?'Ⅱ':'↗'}</span></button><button type="button" disabled={running} onClick={resetPieces}>Reset pieces</button><output>{session.run.steps} / {TEXT_FEATURE_LIMITS.steps}<small>microscope updates</small></output></div>
          <div className="tf-piece-grid" role="group" aria-label="Select a learned piece">{probe.strengths.map((activation,j)=><button type="button" key={j} aria-pressed={feature===j} aria-label={`Piece ${j+1}, strength ${number(activation)}${activation===0?', quiet on this prefix':''}`} style={pieceColor(j)} onClick={()=>selectFeature(j)}><span className="tf-piece-number">{String(j+1).padStart(2,'0')}</span><span className="tf-piece-gauge" aria-hidden="true"><i style={{height:`${activation/maxStrength*100}%`}}/></span><output>{number(activation,2)}</output></button>)}</div>
          <div className="tf-piece-caption"><p>Bars show actual strengths for this prefix. Numbers name the pieces; they are not supplied meanings.</p><button type="button" onClick={()=>selectFeature(probe.strengths.indexOf(Math.max(...probe.strengths)))}>Select strongest here</button></div>
          <div className="tf-rebuild-note"><div><span>Rebuild error here</span><strong>{number(probe.rmse)}</strong><small>RMSE in the word model’s coordinates</small></div><p>{probe.activation===0?`Piece ${feature+1} is quiet on this prefix. Removing it makes no change. Try a brighter piece.`:`Piece ${feature+1} has strength ${number(probe.activation)} here. Its learned direction tells us what that strength adds to the rebuild.`}</p></div>
          <details className="tf-details"><summary>Where does this piece become active?</summary><p>These are the strongest examples among the {session.snapshot.fit.length} unique prefixes used to fit the pieces. They suggest a hypothesis; they do not establish a meaning.</p><div className="tf-receipts">{receipts.slice(0,5).map(row=><button type="button" key={row.example.key} onClick={()=>selectInput(row.example.key)}><span>{row.example.text}</span><output>{number(row.activation)}</output></button>)}</div></details>
        </section>

        <section className="tf-stage tf-test" aria-labelledby={`${id}-word`}>
          <div className="tf-heading"><span>03</span><div><h4 id={`${id}-word`}>Test the next word</h4><p>Use the same word readout on the original numbers, their rebuild, and one controlled edit.</p></div></div>
          <div className="tf-erase-actions"><button type="button" className="tf-primary" onClick={()=>erase(strength===0?1:0)}>{strength===0?`Remove piece ${feature+1}`:'Restore the piece'}<span aria-hidden="true">{strength===0?'−':'+'}</span></button><p>{strength===0?'The third prediction currently matches the original.':'Only this piece’s contribution is removed from the original numbers.'} The leftover reconstruction error is retained.</p></div>
          <div className="tf-winners">{versions.map(version=><div key={version.id} className={`tf-version-${version.id}`}><span>{version.label}</span><strong>{word(version.trace.prediction)}</strong><output>{percent(version.trace.final[version.trace.prediction])}</output></div>)}</div>
          <div className="tf-predictions" aria-label="Actual word probabilities for each comparison">{ranked.map(({token})=><div className="tf-word-row" key={token}><strong>{word(token)}</strong><div>{versions.map(version=><div key={version.id} className={`tf-version-${version.id}`}><span className="tf-word-bar" aria-hidden="true"><i style={{width:`${version.trace.final[token]*100}%`}}/></span><output aria-label={`${version.label}, ${word(token)}`}>{percent(version.trace.final[token])}</output></div>)}</div></div>)}</div>
          <p className="tf-chart-note">Each group reads top to bottom: original, rebuilt, controlled edit. Four words are shown; every distribution still covers all twelve tokens.</p>
          <details className="tf-details"><summary>Adjust the edit &amp; inspect every probability</summary><label className="tf-strength"><span>Remove piece {feature+1}<output>{percent(strength)}</output></span><input type="range" min="0" max="1" step=".05" aria-label="Piece removal strength" value={strength} onChange={event=>erase(Number(event.target.value))}/></label><p>At 0%, the controlled edit equals the original. At 100%, it subtracts the selected strength times its learned direction. The other strengths and the leftover error stay fixed.</p><div className="tf-table-scroll" role="region" aria-label="All next-token probabilities" tabIndex={0}><table><thead><tr><th scope="col">Token</th>{versions.map(version=><th key={version.id} scope="col">{version.label}</th>)}</tr></thead><tbody>{AT_VOCAB.map((_,token)=><tr key={token}><th scope="row">{word(token)}</th>{versions.map(version=><td key={version.id}>{percent(version.trace.final[token])}</td>)}</tr>)}</tbody></table></div></details>
        </section>
      </div>
      <details className="tf-details tf-evidence"><summary>What did the microscope miss? · numbers, method &amp; sources</summary>
        <p>The original numbers equal the rebuild plus a leftover error. Replacing everything with the rebuild also discards that error. Our piece-removal test keeps the error, so it isolates the chosen contribution instead.</p>
        <div className="tf-vector-equation">{[{label:'Rebuild',values:probe.reconstructed},{label:'Leftover error',values:probe.error},{label:'Original',values:probe.residual}].map((part,index)=><div key={part.label}><span>{part.label}</span><Vector values={part.values} scale={vectorScale} label={part.label}/>{index<2&&<b aria-hidden="true">{index===0?'+':'='}</b>}</div>)}</div>
        <p>One shared vertical scale above. Reconstruction RMSE here: {number(probe.rmse,6)}. Fitting-set mean squared error in standardized coordinates: {number(fitMetrics.mse,6)}. Training objective: {number(fitMetrics.loss,6)}. Mean active pieces per fitting prefix: {number(fitMetrics.active,2)} / 18.</p>
        <p>Output change is measured separately. Original → rebuild: KL {number(probe.reconstructionChange.kl,7)} nats; total variation {number(probe.reconstructionChange.tv,7)}. Original → controlled edit: KL {number(probe.erasureChange.kl,7)} nats; total variation {number(probe.erasureChange.tv,7)}. KL compares the full original distribution with the changed one. Total variation is half the sum of the twelve absolute probability changes.</p>
        <p>The microscope is a 12 → 18 → 12 ReLU sparse autoencoder with 462 learned parameters. It fits {session.snapshot.fit.length} unique training prefixes, counted once each even when repeated across sentences. {session.snapshot.overlap} distinct prefixes shared with held-out sentences are excluded from checking. The {session.snapshot.check.length} remaining prefixes are new to both fits, but use familiar words and related sentence patterns. Once inspected, these are exploratory checks, not untouched confirmation data.</p>
        <p>Centering and a single RMS scale are fitted only on the fitting residuals, then fixed. SAE inputs are x = (h − center) / scale. The fit minimizes mean coordinate squared error + 0.004 × sum of strengths. Full-batch Adam uses learning rate 0.015, gradient clipping at norm 1, normalized decoder columns, and at most 1,200 updates per reset, ten per chunk. Language-model parameters never receive those gradients.</p>
        <p className="tf-formula">z = ReLU(Wₑx + bₑ)<br/>ĥ = center + scale × (Dz + bᵈ)<br/>error = h − ĥ<br/>controlled edit = h − amount × scale × zⱼDⱼ</p>
        <p>Every word distribution is recomputed by replacing the final position’s post-block-2 residual in the captured attention model. This is next-word readout behavior in a tiny attention-only model, not a recovered whole-model circuit. A piece may combine patterns, remain quiet, or remove useful information. Neither a good rebuild nor one changed word supplies a human-readable meaning, language understanding, or a safety result.</p>
        <a href="https://arxiv.org/html/2406.04093v1#S2.SS2" target="_blank" rel="noopener noreferrer">Gao et al. · ReLU sparse autoencoders, §2.2 ↗</a><a href="https://arxiv.org/html/2406.04093v1#S4.SS1" target="_blank" rel="noopener noreferrer">Gao et al. · downstream replacement tests, §4.1 ↗</a><a href="https://arxiv.org/html/2406.04093v1#S4.SS5" target="_blank" rel="noopener noreferrer">Gao et al. · latent ablation effects, §4.5 ↗</a><p>The paper motivates separate reconstruction and behavior tests. Our small ReLU experiment, corpus, controls and error-retaining edit are classroom choices; they do not reproduce its large-model evaluations or TopK results. No feature meanings are supplied. Everything stays in this tab and clears on reload.</p>
      </details>
    </>:null}
    <p className="tf-status" role="status" aria-live="polite">{status}</p>
  </section>;
  if(!guidedStage)return fullView;
  const inspect=guidedStage==='inspect';
  return <section ref={root} className="wi-microscope" data-testid="guided-text-feature" data-snapshot-updates={session?.snapshot.modelUpdates??''} data-sae-updates={session?.run.steps??0} data-feature={feature} data-strength={strength} data-training={running}>
    <div className="wi-provenance"><span>Word model <b>{modelUpdates} updates</b></span><span>Frozen copy <b>{session?session.snapshot.modelUpdates+' updates':'not taken'}</b></span><span>Pieces <b>{session?.run.steps??0} updates</b></span></div>
    {stale&&<p className="wi-notice">The word model has changed. These pieces still use its earlier frozen copy.</p>}
    {(!session||!probe||!input||guidedStage==='freeze')?<>
      <p className="wi-lede">Keep the word model’s weights fixed. A separate network will learn to rebuild the twelve numbers it carries.</p>
      <div className="wi-copy-diagram"><div><span>Word model now</span><b>{modelUpdates}</b><small>updates</small></div><span aria-hidden="true">→</span><div><span>Inspection copy</span><b>{session?session.snapshot.modelUpdates:'—'}</b><small>{session?'updates · fixed weights':'waiting for a copy'}</small></div></div>
      <div className="wi-actions"><button type="button" className="tf-primary" disabled={!active||running} onClick={capture}>{session?'Take a fresh copy':'Take this frozen copy'}</button></div>
      {session&&<p className="wi-status" role="status">Copied at {session.snapshot.modelUpdates} updates. The separate pieces have {session.run.steps} updates.{session.snapshot.modelUpdates===0?' This word model is still untrained.':''}</p>}
      {session&&<button type="button" className="wi-next" onClick={()=>onGuidedStage?.('inspect')}>Learn its pieces <span aria-hidden="true">→</span></button>}
    </>:<>
      <div className="wi-prefix" aria-label="Inspected input words">{tokens.filter(token=>token!==0).map((token,index)=><span key={index}>{word(token)}</span>)}</div>
      {session.snapshot.modelUpdates===0&&<p className="wi-notice">This copy still has random word-model weights. Return to Train to teach it, then take a fresh copy.</p>}
      {inspect?<>
        <p className="wi-lede">Only the microscope learns now. Its pieces try to rebuild this model’s numbers.</p>
        <div className="wi-piece-rebuild"><div><span>Original numbers</span><Vector values={probe.residual} scale={vectorScale} label="Original twelve-number residual"/></div><span aria-hidden="true">≈</span><div><span>Rebuilt from pieces</span><Vector values={probe.reconstructed} scale={vectorScale} label="Twelve numbers rebuilt from learned pieces"/></div></div>
        <div className="wi-actions"><button type="button" className="tf-primary" disabled={!active||session.run.steps>=TEXT_FEATURE_LIMITS.steps} onClick={running?()=>stop('Paused. Both networks are retained.'):train}>{running?'Pause pieces':'Teach pieces · 100 updates'}</button><button type="button" disabled={running} onClick={()=>selectFeature(probe.strengths.indexOf(Math.max(...probe.strengths)))}>Choose strongest here</button></div>
        <div className="wi-selected-piece"><span>Piece <b>{feature+1}</b></span><span>Strength <b>{number(probe.activation)}</b></span><span>Rebuild error <b>{number(probe.rmse)}</b></span></div>
        <details className="wi-depth"><summary>Choose any of the 18 pieces &amp; compare examples</summary><label className="wi-select">Piece<select value={feature} onChange={event=>selectFeature(Number(event.target.value))}>{probe.strengths.map((value,j)=><option value={j} key={j}>Piece {j+1} · {number(value)}</option>)}</select></label><p>The strongest fitting examples suggest a pattern; they do not supply a meaning.</p><div className="tf-receipts">{receipts.slice(0,3).map(row=><button type="button" key={row.example.key} onClick={()=>selectInput(row.example.key)}><span>{row.example.text}</span><output>{number(row.activation)}</output></button>)}</div></details>
        <p className="wi-status" role="status">{running?'Learning pieces. The copied word model stays fixed.':`${session.run.steps} microscope updates. Piece ${feature+1} ${probe.activation===0?'is quiet on this prefix.':'is active on this prefix.'}`} A small rebuild error alone does not explain a word.</p>
        <button type="button" className="wi-next" onClick={()=>onGuidedStage?.('test')}>Test piece {feature+1} in the word model <span aria-hidden="true">→</span></button>
      </>:<>
        <p className="wi-lede">Remove piece {feature+1}’s contribution from the original numbers. Keep the leftover rebuild error.</p>
        <div className="wi-edit-machine">
          <div className="wi-edit-piece"><span>Full contribution · piece {feature+1} (reference)</span><Vector values={probe.contribution} scale={Math.max(.001,...probe.contribution.map(Math.abs))} label={`Selected piece contribution at strength ${number(probe.activation)}`}/><small>Actual edit: {strength===0?'no contribution removed':`${percent(strength)} removed from the original stream`} · strength {number(probe.activation)}</small></div>
          <div className="wi-actions"><button type="button" className="tf-primary" onClick={()=>erase(strength===0?1:0)}>{strength===0?`Remove piece ${feature+1}`:'Restore piece'}</button></div>
          <div className="wi-comparison" aria-label="Actual original and edited word predictions">{[{name:'Original',trace:probe.original},{name:strength===0?'Restored':strength===1?'Piece removed':`${percent(strength)} removed`,trace:probe.removed}].map(row=><div key={row.name}><span>{row.name}</span><strong>{word(row.trace.prediction)}</strong><output>{percent(row.trace.final[row.trace.prediction])}</output><div className="wi-common-bar" aria-hidden="true"><i style={{width:row.trace.final[probe.original.prediction]*100+'%'}}/></div><small>{percent(row.trace.final[probe.original.prediction])} for original winner “{word(probe.original.prediction)}”</small></div>)}</div>
          <p className="wi-scale">Both bars: probability of the same original word · 0–100%.</p>
        </div>
        <p className="wi-status" role="status">{strength===0?'Piece restored: the edited distribution exactly matches the original.':probe.erasureChange.tv===0?'The edit leaves every word probability exactly unchanged.':probe.original.prediction===probe.removed.prediction?'The probabilities changed; the highest-probability word stayed the same.':'The probabilities changed, including the highest-probability word.'} This is one prefix and one copy.</p>
        <details className="wi-depth"><summary>Check another prefix with these same weights</summary><label className="wi-select">Prefix<select value={input.key} onChange={event=>selectInput(event.target.value)}>{!selectedInMenu&&<option value={input.key}>{input.text} · current input</option>}<optgroup label="Excluded from both fits">{session.snapshot.check.map(example=><option value={example.key} key={example.key}>{example.text}</option>)}</optgroup><optgroup label="Used to fit pieces">{session.snapshot.fit.map(example=><option value={example.key} key={example.key}>{example.text}</option>)}</optgroup></select></label><p>{input.split==='fit'?'This prefix helped fit both networks.':'This exact prefix was excluded from both fits.'} Familiar words and shorter contexts can overlap. Once inspected these are exploratory checks.</p></details>
        <details className="wi-depth"><summary>What does your observation support?</summary><p>Changing one learned piece tests this copy and prefix. Choose a conclusion; nothing is scored or saved.</p><div className="wi-conclusions">{[{id:'local',label:'A test of this piece’s effect here'},{id:'meaning',label:'The piece’s complete meaning'},{id:'whole',label:'The model’s full normal algorithm'}].map(choice=><button type="button" key={choice.id} aria-pressed={conclusion===choice.id} onClick={()=>setConclusion(choice.id)}>{choice.label}</button>)}</div>{conclusion&&<p role="status">{conclusion==='local'?strength===0?'Restore is the zero-edit control. Remove the piece to measure its effect.':`This is the supported scope. ${probe.erasureChange.tv===0?'No output effect was measured here.':'An output effect was measured here.'} Other prefixes may differ.`:'That stronger conclusion does not follow. A piece can mix patterns, and one intervention does not identify a complete meaning or whole algorithm.'}</p>}</details>
      </>}
    </>}
    <details className="wi-depth"><summary>Open the complete microscope, exact numbers &amp; primary sources</summary>{fullView}</details>
    <p className="wi-local">Pieces rebuild activations; the frozen word readout tests an edit. Neither score supplies a complete semantic explanation or safety result.</p>
  </section>;
}
