import {cloneSequenceModel,sequenceForward,type SequenceModel} from './sequence-model.ts';

/** A frozen inference comparison. The source model and its optimizer are untouched. */
export function sequencePositionProbe(model:SequenceModel,tokens:readonly number[],keepPositions=true,swapPairs=false){
  if(tokens.length!==5||tokens[4]!==tokens[0]&&tokens[4]!==tokens[2])throw Error('Use two distinct key–partner pairs followed by a repeated key.');
  const input=swapPairs?[tokens[2],tokens[3],tokens[0],tokens[1],tokens[4]]:[...tokens];
  const first=input[0]===input[4]?0:2,last=4,d=model.config.dim;
  const clean=sequenceForward(model,input),edited=cloneSequenceModel(model),position=model.index.position;
  if(!keepPositions)edited.weights.fill(0,position.offset,position.offset+position.rows*position.cols);
  const run=keepPositions?clean:sequenceForward(edited,input);
  const rows=[first,last].map(row=>({row,token:input[row],tokenValues:Array.from(model.weights.slice(model.index.token.offset+input[row]*d,model.index.token.offset+(input[row]+1)*d)),positionValues:Array.from(model.weights.slice(position.offset+row*d,position.offset+(row+1)*d)),initial:Array.from(run.embedding.slice(row*d,(row+1)*d))}));
  const distance=(values:ArrayLike<number>)=>Math.hypot(...Array.from({length:d},(_,i)=>values[first*d+i]-values[last*d+i]));
  return {input,rows,clean,run,target:input[first+1],distances:[distance(run.embedding),...run.blocks.map(block=>distance(block.y))]};
}
