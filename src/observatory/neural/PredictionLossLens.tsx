import {useId,useState} from 'react';
import {LOSS_PREVIEW_MAX,LOSS_PREVIEW_MIN,PREDICTION_LOSS_AXIS,PREDICTION_LOSS_CURVE,predictionLoss,predictionLossMarker,previewPredictionLoss} from './prediction-loss-model.ts';
import './prediction-loss.css';

const chance=(value:number)=>value===0?'≈0%':value===1?'≈100%':value<.00001?`${(value*100).toExponential(2)}%`:value>.99999?'≈100%':`${(value*100).toFixed(1)}%`;
const lossNumber=(value:number)=>value===0?'below numeric resolution':value<.000001?value.toExponential(3):value.toFixed(5);
const signed=(value:number)=>`${value<0?'−':'+'}${Math.abs(value).toFixed(5)}`;
const curve=PREDICTION_LOSS_CURVE.map((point,index)=>`${index?'L':'M'}${point.targetProbability*100} ${100-point.loss/PREDICTION_LOSS_AXIS*100}`).join(' ');

/** Only receives primitive snapshot values. Preview state has no path to training. */
export function PredictionLossLens({logit,label,example}:{logit:number;label:number;example:number}){
  const [open,setOpen]=useState(false);
  return <details className="pl-disclosure" onToggle={event=>{if(event.target===event.currentTarget)setOpen(event.currentTarget.open);}}>
    <summary>Why does a strongly wrong prediction cost more?</summary>
    {open&&<LossExperiment key={`${example}:${logit}:${label}`} logit={logit} label={label} example={example}/>}
  </details>;
}

function LossExperiment({logit,label,example}:{logit:number;label:number;example:number}){
  const id=useId(),actual=predictionLoss(logit,label);
  const startingChance=Math.max(LOSS_PREVIEW_MIN,Math.min(LOSS_PREVIEW_MAX,actual.targetProbability));
  const [trial,setTrial]=useState(startingChance);
  const preview=previewPredictionLoss(trial,label),actualMarker=predictionLossMarker(actual),trialMarker=predictionLossMarker(preview);
  const answer=label?'teal':'orange';
  return <section className="pl-lens" aria-labelledby={`${id}-title`} data-actual-logit={logit} data-actual-loss={actual.loss} data-preview-target-probability={trial} data-preview-loss={preview.loss}>
    <h5 id={`${id}-title`}>How much chance did it give the given answer?</h5>
    <p>The answer for dot {example+1} stays <strong>{answer}</strong>. Loss measures how little probability the model assigns to that answer. Move the preview: a prediction can stay wrong while its cost grows sharply.</p>
    <div className="pl-values"><div><span>Saved model · pinned ○</span><strong>{chance(actual.targetProbability)}</strong><small>assigned to {answer}</small><b>Loss {lossNumber(actual.loss)}</b></div><div><span>Your preview · ◆</span><strong>{chance(preview.targetProbability)}</strong><small>assigned to {answer}</small><b>Loss {lossNumber(preview.loss)}</b></div></div>
    <div className="pl-curve" role="img" aria-label={`Loss versus probability of the given answer. Fixed axes: 0 to 100 percent and loss 0 to 8. Saved model probability ${chance(actual.targetProbability)}, loss ${lossNumber(actual.loss)}${actualMarker.overflow?', above the chart window':''}. Preview probability ${chance(preview.targetProbability)}, loss ${lossNumber(preview.loss)}.`}>
      <span className="pl-y-title">Loss · lower is better</span>
      <div className="pl-chart"><div className="pl-y-ticks" aria-hidden="true"><span>8</span><span>4</span><span>0</span></div><div className="pl-plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path className="pl-grid" d="M0 0H100M0 50H100"/><path className="pl-line" d={curve}/></svg><i className="pl-actual" data-overflow={actualMarker.overflow} style={{left:`${actualMarker.x}%`,top:`${actualMarker.y}%`}} aria-hidden="true"/><i className="pl-trial" style={{left:`${trialMarker.x}%`,top:`${trialMarker.y}%`}} aria-hidden="true"/><div className="pl-x-ticks" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div></div></div>
      <p className="pl-x-title">Probability assigned to the given answer</p>
    </div>
    {actualMarker.overflow&&<p className="pl-overflow">↑ The saved loss is {lossNumber(actual.loss)}, above this fixed 0–8 window. Its marker sits at the upper edge; the full value is shown above.</p>}
    <label className="pl-slider" htmlFor={`${id}-chance`}>Preview chance of {answer} <output>{chance(trial)}</output><input id={`${id}-chance`} aria-label={`Preview probability assigned to ${answer}`} aria-valuetext={`${chance(trial)} assigned to ${answer}; loss ${lossNumber(preview.loss)}`} type="range" min={LOSS_PREVIEW_MIN} max={LOSS_PREVIEW_MAX} step=".001" value={trial} onChange={event=>setTrial(Number(event.target.value))}/></label>
    <div className="pl-presets" role="group" aria-label="Compare prediction costs"><button type="button" aria-pressed={trial===.51} onClick={()=>setTrial(.51)}>Barely right · 51%</button><button type="button" aria-pressed={trial===.99} onClick={()=>setTrial(.99)}>Strongly right · 99%</button><button type="button" aria-pressed={trial===.01} onClick={()=>setTrial(.01)}>Strongly wrong · 1%</button><button type="button" onClick={()=>setTrial(startingChance)}>Reset preview</button></div>
    <p className="pl-result" role="status">{preview.correct?'This preview counts as correct.':'This preview counts as wrong.'}{trial===.5?' At exactly 50/50, this classifier picks teal to break the tie.':''} Its loss is {lossNumber(preview.loss)}. Both 51% and 99% on the given answer count as correct, but 99% has lower loss.</p>
    <p className="pl-scope">Preview only. This saved example, network, weights and training update stay unchanged. The slider stops at 0.1% and 99.9%. Exactly zero chance would have infinite loss; exactly 100% would have zero loss. A finite raw sum only approaches those endpoints. Reset uses the saved chance, or the nearest slider endpoint when it falls outside this range.</p>
    <details className="pl-math"><summary>Open the loss rule and the backward slope</summary><div>
      <p>For one dot, write q for the probability assigned to its given answer. Its cross-entropy loss is <code>−log(q)</code>, using the natural logarithm. Halving q always adds log(2) ≈ 0.693 to the loss.</p>
      <p>For the preview: <code>−log({trial.toPrecision(7)}) ≈ {lossNumber(preview.loss)}</code>. Averaging this cost over all training dots gives the classifier’s mean loss.</p>
      <p>The backward trace needs a different slope: how loss changes with the <strong>raw output sum z before sigmoid</strong>. With binary cross-entropy, <code>dL/dz = p − label</code>, where p is the teal probability.</p>
      <dl><div><dt>Saved model · raw sum z</dt><dd>{logit.toPrecision(7)}</dd></div><div><dt>Saved model · slope passed backward</dt><dd>{signed(actual.logitSlope)}</dd></div><div><dt>Preview · teal probability p</dt><dd>{chance(preview.probability)}</dd></div><div><dt>Preview · dL/dz = p − {label}</dt><dd>{signed(preview.logitSlope)}</dd></div></dl>
      <p>That backward slope is <strong>not the slope of the probability chart</strong>. The chart’s horizontal axis is q, and its derivative is dL/dq = −1/q. The saved model’s loss is computed from its original raw sum with the same stable formula as training, without clipping probabilities or adding epsilon. A probability rounded to 0% or 100% does not make the saved loss infinite or exactly zero.</p>
      <a href="https://www.deeplearningbook.org/contents/mlp.html" target="_blank" rel="noreferrer">Deep Learning · §6.2.1.1, cross-entropy and maximum likelihood ↗</a>
    </div></details>
  </section>;
}
