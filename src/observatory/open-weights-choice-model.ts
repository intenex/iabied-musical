/** An authored library exercise. These numbers are not measurements from the paper. */
export const OPEN_WEIGHTS_PAPER='https://arxiv.org/html/2403.07918v1';
export const OPEN_WEIGHTS_FEATURES=['moon','orbit','seed','soil','colour','sketch'] as const;
export const OPEN_WEIGHTS_SHELVES=['Space','Garden','Art'] as const;
export type OpenWeightsShelf=typeof OPEN_WEIGHTS_SHELVES[number];
export type OpenWeightsBookId='moon'|'garden'|'art';
export const OPEN_WEIGHTS_BOOKS=[
 {id:'moon',label:'Moon atlas',words:'moon orbit sketch'},
 {id:'garden',label:'Seed notebook',words:'seed soil'},
 {id:'art',label:'Colour studies',words:'colour sketch'},
] as const;
export const OPEN_WEIGHTS_PARAMETERS:Readonly<Record<OpenWeightsShelf,readonly number[]>>={Space:[2,1,0,0,0,0],Garden:[0,0,2,1,0,0],Art:[0,0,0,0,2,1]};
export function openWeightsBook(id:OpenWeightsBookId){
 const book=OPEN_WEIGHTS_BOOKS.find(item=>item.id===id);
 if(!book)throw new RangeError('Unknown example book');
 return book;
}
export function sortOpenWeightsBook(words:string){
 const tokens=new Set(words.toLowerCase().match(/[a-z]+/g)??[]);
 const features=OPEN_WEIGHTS_FEATURES.map(word=>tokens.has(word)?1:0);
 const scores=OPEN_WEIGHTS_SHELVES.map(shelf=>({shelf,score:OPEN_WEIGHTS_PARAMETERS[shelf].reduce((sum,weight,i)=>sum+weight*features[i],0)}));
 const highest=Math.max(...scores.map(item=>item.score)),winners=scores.filter(item=>item.score===highest);
 return {features,scores,shelf:highest>0&&winners.length===1?winners[0].shelf:'Unsorted' as const};
}
/** Access is withdrawn before a NEW request. Previously received outputs remain. */
export function openWeightsAccess(withdrawn:boolean,bookId:OpenWeightsBookId){
 const classification=sortOpenWeightsBook(openWeightsBook(bookId).words);
 const earlierLabel=sortOpenWeightsBook(openWeightsBook('moon').words).shelf;
 return {
  classification,
  hosted:{canRun:!withdrawn,result:withdrawn?null:classification.shelf,providerSeesNewRequest:!withdrawn},
  local:{canRun:true,result:classification.shelf,providerSeesNewRequest:false,copyHeld:true},
  newDownloadAllowed:!withdrawn,
  previousOutputsRemain:true,
  previousOutputs:{hosted:earlierLabel,local:earlierLabel},
 };
}
/** Finite, reversible animation coordinates; no autonomous or stochastic process. */
export function openWeightsFrame(progress:number,withdrawn:boolean){
 if(!Number.isFinite(progress))throw new RangeError('Scene progress must be finite');
 const p=Math.max(0,Math.min(4,progress)),clamp=(n:number)=>Math.max(0,Math.min(1,n));
 return {
  progress:p,
  stage:Math.min(4,Math.floor(p)),
  request:clamp(p/1.4),
  hostedRequest:withdrawn?clamp(p/.7)*.48:clamp(p/1.4),
  computing:clamp((p-1.4)/.7),
  output:clamp((p-2.2)/1.2),
  complete:p>=3.4,
  hostedBlocked:withdrawn&&p>=.7,
 };
}

// 60 paper-derived words. The library, numbers, mechanics and assumptions are authored.
export const OPEN_WEIGHTS_RESEARCH_NOTE=[
 'This 2024 position paper connects widely available weights with adaptation, scrutiny and local use, alongside limited developer monitoring and recall. Weights alone do not guarantee training-data access or transparency.',
 'Its misuse framework compares added risk with alternatives and defenses. Evidence gaps do not establish safety. It excludes AI-takeover scenarios, unknown risks, and a full balancing of release benefits and costs.',
] as const;
