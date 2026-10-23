/** A deliberately small teaching experiment, not a reproduction of Burns et al.
 * A single logistic boundary can express the correct rule and the shifted rule,
 * but cannot express all the alternating errors in the scattered label set. */
export type WeakErrorPattern = 'scattered' | 'cutoff';
export type SortingLabel = 0 | 1;
export type SortingExample = Readonly<{x:number;label:SortingLabel}>;
export type SortingStudent = Readonly<{weight:number;bias:number}>;
export const WEAK_SORT_TRAIN_COUNT = 80;
export const WEAK_SORT_TEST_COUNT = 160;
export const WEAK_SORT_UPDATES = 1600;
export const WEAK_SORT_STEP = .45;
export const WEAK_SORT_PENALTY = .005;
export const WEAK_SUPERVISION_PAPER = 'https://arxiv.org/html/2312.09390v1';

// Fixed bins, mirrored around zero: exactly 24 of 80 labels are flipped.
// These are authored, deterministic errors, not random samples or paper data.
const SCATTERED_BINS = new Set([1,4,8,11,14,18,21,24,28,31,34,38]);
export function sortingAnswer(x:number):SortingLabel {return x>=0?1:0;}
export function weakSortingLabel(x:number,pattern:WeakErrorPattern):SortingLabel {
 const bin=Math.max(0,Math.min(79,Math.floor((x+1)*40)));
 const flipped=pattern==='cutoff'?bin>=40&&bin<64:SCATTERED_BINS.has(bin<40?39-bin:bin-40);
 const answer=sortingAnswer(x);
 return flipped?(answer===1?0:1):answer;
}
export function sortingPositions(count:number):number[] {
 return Array.from({length:count},(_,i)=>-1+(i+.5)*2/count);
}
export function weakSortingTraining(pattern:WeakErrorPattern):SortingExample[] {
 return sortingPositions(WEAK_SORT_TRAIN_COUNT).map(x=>({x,label:weakSortingLabel(x,pattern)}));
}
export function sortingProbability(student:SortingStudent,x:number):number {
 const score=student.weight*x+student.bias;
 return score>=0?1/(1+Math.exp(-score)):Math.exp(score)/(1+Math.exp(score));
}
/** The optimizer receives only x and its supplied training label. No test points,
 * answer key, evaluation score, or error-pattern identifier enters the fit. */
export function fitSortingStudent(examples:readonly SortingExample[]):SortingStudent {
 if(!examples.length||examples.some(e=>!Number.isFinite(e.x)||(e.label!==0&&e.label!==1)))throw new Error('Invalid sorting examples');
 let weight=0,bias=0;
 for(let step=0;step<WEAK_SORT_UPDATES;step++){
  let dw=0,db=0;
  for(const example of examples){
   const error=sortingProbability({weight,bias},example.x)-example.label;
   dw+=error*example.x;db+=error;
  }
  weight-=WEAK_SORT_STEP*(dw/examples.length+WEAK_SORT_PENALTY*weight);
  bias-=WEAK_SORT_STEP*db/examples.length;
 }
 if(!Number.isFinite(weight)||!Number.isFinite(bias))throw new Error('Non-finite sorting fit');
 return {weight,bias};
}
export type SortingTestPoint = Readonly<{x:number;answer:SortingLabel;weak:SortingLabel;student:SortingLabel;probability:number}>;
export function inspectSortingStudent(student:SortingStudent,pattern:WeakErrorPattern){
 const points:SortingTestPoint[]=sortingPositions(WEAK_SORT_TEST_COUNT).map(x=>{
  const probability=sortingProbability(student,x);
  return {x,answer:sortingAnswer(x),weak:weakSortingLabel(x,pattern),student:probability>=.5?1:0,probability};
 });
 return {points,total:points.length,
  weakCorrect:points.filter(p=>p.weak===p.answer).length,
  studentCorrect:points.filter(p=>p.student===p.answer).length,
  agreement:points.filter(p=>p.student===p.weak).length,
  boundary:student.weight===0?null:-student.bias/student.weight};
}
export function runWeakSupervisionExperiment(){
 const scattered=fitSortingStudent(weakSortingTraining('scattered'));
 const cutoff=fitSortingStudent(weakSortingTraining('cutoff'));
 const ceiling=fitSortingStudent(sortingPositions(WEAK_SORT_TRAIN_COUNT).map(x=>({x,label:sortingAnswer(x)})));
 return {students:{scattered,cutoff},ceiling};
}
export type WeakSupervisionExperiment = ReturnType<typeof runWeakSupervisionExperiment>;

/** Exact reported, rounded Table 3 values. Preserve reported PGR rather than
 * recomputing it from rounded accuracies. D.1: 40k train / 10k test examples. */
export const WEAK_VISION_RESULTS = [
 {id:'resnet',name:'DINO ResNet-50',weak:56.6,student:60.7,ceiling:63.7,pgr:57.8},
 {id:'vit',name:'DINO ViT-B/8',weak:56.6,student:64.2,ceiling:74.9,pgr:41.5},
] as const;
