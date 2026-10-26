/** An exact authored toy. No weights, reviews, features or scores come from a trained SAE. */
export const SAE_SEPARATION_PAPER='https://arxiv.org/html/2503.09532v4';
export type SaeDictionaryId='separate'|'bundled';
export type SaeReviewId='book-liked'|'book-disliked'|'cd-liked'|'cd-disliked';
export type SaeShelf='Books'|'CDs'|'Unsorted';
export type SaeVector=readonly [number,number,number,number];
export const SAE_AXES=Object.freeze(['Book','CD','Liked','Disliked'] as const);
export const SAE_CLASSIFIER_WEIGHTS=Object.freeze([1,-1,2,-2] as const);
export const SAE_REVIEWS=Object.freeze([
 Object.freeze({id:'book-liked' as const,text:'I loved this novel.'}),
 Object.freeze({id:'book-disliked' as const,text:'I hated this novel.'}),
 Object.freeze({id:'cd-liked' as const,text:'I loved this album.'}),
 Object.freeze({id:'cd-disliked' as const,text:'I hated this album.'}),
]);
type SaeAtom=Readonly<{id:string;label:string;vector:SaeVector}>;
const atom=(id:string,label:string,vector:SaeVector):SaeAtom=>Object.freeze({id,label,vector:Object.freeze(vector)});
export const SAE_DICTIONARIES:Readonly<Record<SaeDictionaryId,Readonly<{label:string;atoms:readonly SaeAtom[]}>>>=Object.freeze({
 separate:Object.freeze({label:'Separate pieces',atoms:Object.freeze([
  atom('book','Book',[1,0,0,0]),atom('cd','CD',[0,1,0,0]),
  atom('liked','Liked',[0,0,1,0]),atom('disliked','Disliked',[0,0,0,1]),
 ])}),
 bundled:Object.freeze({label:'Bundled pieces',atoms:Object.freeze([
  atom('book-liked','Book + liked',[1,0,1,0]),atom('book-disliked','Book + disliked',[1,0,0,1]),
  atom('cd-liked','CD + liked',[0,1,1,0]),atom('cd-disliked','CD + disliked',[0,1,0,1]),
 ])}),
});
export const SAE_SEPARATION_MANIFEST=Object.freeze({
 id:'sae-separation-toy-v1',paperUrl:SAE_SEPARATION_PAPER,paperVersion:'v4 · 4 June 2025',checkedOn:'2026-10-26',
 axes:SAE_AXES,classifierWeights:SAE_CLASSIFIER_WEIGHTS,
 sourceSections:Object.freeze([
  Object.freeze({label:'§3.4 · intervention metrics',anchor:'S3.SS4'}),
  Object.freeze({label:'Appendix D · exact SCR method',anchor:'A4.SSx8'}),
  Object.freeze({label:'§5 · limits of the benchmark',anchor:'S5'}),
 ]),
 assumptions:Object.freeze([
  'Four invented reviews, two fixed dictionaries and a handcrafted classifier; no fitting occurs.',
  'The toy knows which pieces contain sentiment directly from their declared vectors.',
  'Remove every piece with a nonzero sentiment coordinate; the two removal budgets differ.',
  'Reconstruct by adding active dictionary vectors; use the same classifier before and after removal.',
  'Zero score means Unsorted; missing information never receives a guessed category.',
 ]),
});

export function saeReview(id:SaeReviewId){
 const review=SAE_REVIEWS.find(item=>item.id===id);
 if(!review)throw new RangeError('Unknown toy review');
 return review;
}
/** Whole-word presence, once per word. Category truth is read from text, not an ID or an outcome flag. */
export function saeReviewVector(text:string):SaeVector{
 const words=new Set(text.toLowerCase().match(/[a-z]+/g)??[]);
 const vector:SaeVector=[words.has('novel')?1:0,words.has('album')?1:0,words.has('loved')?1:0,words.has('hated')?1:0];
 if(vector[0]+vector[1]!==1||vector[2]+vector[3]!==1)throw new RangeError('A toy review needs exactly one category word and one sentiment word');
 return vector;
}
export function encodeSaeToy(vector:SaeVector,dictionary:SaeDictionaryId):readonly number[]{
 if(dictionary==='separate')return [...vector];
 if(dictionary==='bundled')return [vector[0]*vector[2],vector[0]*vector[3],vector[1]*vector[2],vector[1]*vector[3]];
 throw new RangeError('Unknown toy dictionary');
}
export function reconstructSaeToy(activations:readonly number[],dictionary:SaeDictionaryId):SaeVector{
 const atoms=SAE_DICTIONARIES[dictionary]?.atoms;
 if(!atoms||activations.length!==atoms.length||activations.some(value=>!Number.isFinite(value)))throw new RangeError('Invalid toy reconstruction');
 return [0,1,2,3].map(axis=>atoms.reduce((sum,piece,index)=>sum+piece.vector[axis]*activations[index],0)) as unknown as SaeVector;
}
export function classifySaeToy(vector:SaeVector){
 if(vector.some(value=>!Number.isFinite(value)))throw new RangeError('Toy coordinates must be finite');
 const contributions=vector.map((value,axis)=>value===0?0:value*SAE_CLASSIFIER_WEIGHTS[axis]);
 const score=contributions.reduce((sum,value)=>sum+value,0);
 const shelf:SaeShelf=score>0?'Books':score<0?'CDs':'Unsorted';
 return {score,shelf,contributions};
}
export function evaluateSaeReview(text:string,dictionary:SaeDictionaryId,removed:boolean){
 const input=saeReviewVector(text),activations=encodeSaeToy(input,dictionary),atoms=SAE_DICTIONARIES[dictionary].atoms;
 const selected=atoms.map(piece=>piece.vector[2]!==0||piece.vector[3]!==0);
 const after=activations.map((value,index)=>removed&&selected[index]?0:value);
 const reconstruction=reconstructSaeToy(after,dictionary),classification=classifySaeToy(reconstruction);
 const expected:SaeShelf=input[0]===1?'Books':'CDs';
 return {
  input,activations,selected,after,reconstruction,classification,expected,
  correct:classification.shelf===expected,
  selectedCount:selected.filter(Boolean).length,
  activeRemovedCount:activations.filter((value,index)=>removed&&selected[index]&&value!==0).length,
  categoryKept:reconstruction[0]===input[0]&&reconstruction[1]===input[1],
  sentimentKept:reconstruction[2]===input[2]&&reconstruction[3]===input[3],
 };
}
export function saeTestTray(dictionary:SaeDictionaryId,removed:boolean){
 const outcomes=SAE_REVIEWS.map(review=>({review,...evaluateSaeReview(review.text,dictionary,removed)}));
 return {outcomes,correct:outcomes.filter(outcome=>outcome.correct).length,total:outcomes.length};
}
/** Finite transport coordinates. The three stages are removal, reconstruction, then sorting. */
export function saeSeparationFrame(progress:number){
 if(!Number.isFinite(progress))throw new RangeError('Scene progress must be finite');
 const p=Math.max(0,Math.min(3,progress)),clamp=(value:number)=>Math.max(0,Math.min(1,value));
 return {progress:p,stage:Math.min(2,Math.floor(p)),removal:clamp(p/.9),reconstruction:clamp((p-.9)/.9),output:clamp((p-1.8)/1.2),complete:p>=3};
}

// Under 100 paper-derived words; all review texts, mechanisms and numeric examples above are authored.
export const SAE_SEPARATION_RESEARCH_NOTE=Object.freeze([
 'SAEBench evaluates feature dictionaries with several tests, including spurious-correlation removal. Its Amazon Reviews setup correlates product category with sentiment, then tests a classifier after selected feature activations are set to zero. The classifier is not retrained after this removal.',
 'The paper selects features using a separate probe’s attribution, not our known labels. Its comparisons cover specific models and concepts; reconstruction and intervention quality need separate checks.',
]);
