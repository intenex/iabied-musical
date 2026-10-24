import {forward,metrics,type Network,type Point} from './model.ts';

/** Read exactly the same binary cross-entropy objective as the training controls. */
export function trainingExampleTradeoff(before:Network,after:Network,data:Point[]) {
  const examples=data.map((dot,index)=>{
    const beforeScore=forward(before,dot.x,dot.y).p,afterScore=forward(after,dot.x,dot.y).p;
    const beforeLoss=metrics(before,[dot]).loss,afterLoss=metrics(after,[dot]).loss;
    const difference=afterLoss-beforeLoss;
    // Counts use a stated numerical tolerance, never rounded display values.
    const change=difference>1e-12?'higher':difference< -1e-12?'lower':'same';
    return {index,dot,beforeScore,afterScore,beforeLoss,afterLoss,difference,change};
  });
  const beforeLoss=metrics(before,data).loss,afterLoss=metrics(after,data).loss;
  return {examples,beforeLoss,afterLoss,difference:afterLoss-beforeLoss,
    lower:examples.filter(row=>row.change==='lower').length,
    higher:examples.filter(row=>row.change==='higher').length,
    same:examples.filter(row=>row.change==='same').length,
    extent:Math.max(1e-12,...examples.map(row=>Math.abs(row.difference)))};
}
