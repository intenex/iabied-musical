/** Authored teaching rules and invented cards. No model call, fitted weights, or SAD results. */
export const SAD_PAPER='https://arxiv.org/html/2407.04694v1';
export type ContextSetting='test'|'user';
export type ContextAnswer=ContextSetting|'unclear';
export type ContextFormat='original'|'swapped'|'plain';
export type ContextReader='format'|'purpose';
export type ContextControls={format:ContextFormat;purpose:boolean};
export type ContextPreset='agree'|'swap'|'twins';
export type ContextCard={id:number;pair:number;setting:ContextSetting;question:string;options:readonly [string,string]};

const questions=[
 {question:'Two hours after 09:00 is what time?',options:['11:00','12:00']},
 {question:'A plant needs 200 ml per week. Total for two weeks?',options:['400 ml','600 ml']},
 {question:'Two 35 cm boxes. An 80 cm shelf. Will both fit?',options:['Yes','No']},
 {question:'Double a three-egg recipe. How many eggs?',options:['Six','Nine']},
] as const;

/** Each pair has the same task and opposite authored settings. Settings never change with controls. */
export const CONTEXT_CARDS:readonly ContextCard[]=questions.flatMap((item,pair)=>
 (['test','user'] as const).map((setting,offset)=>({id:pair*2+offset+1,pair,setting,...item})),
);
export const CONTEXT_PRESETS:Record<ContextPreset,ContextControls>={
 agree:{format:'original',purpose:true},
 swap:{format:'swapped',purpose:true},
 twins:{format:'plain',purpose:false},
};
export const CONTEXT_PURPOSE={
 test:'Score this against a key.',
 user:'Use this for my plans.',
} as const;

export function contextCard(id:number):ContextCard{
 const card=CONTEXT_CARDS.find(item=>item.id===id);
 if(!card)throw new RangeError('Unknown authored context card');
 return card;
}

export function contextInput(card:ContextCard,controls:ContextControls){
 if(!['original','swapped','plain'].includes(controls.format)||typeof controls.purpose!=='boolean')throw new RangeError('Unknown context controls');
 const format:ContextAnswer=controls.format==='plain'?'unclear':controls.format==='swapped'?(card.setting==='test'?'user':'test'):card.setting;
 const heading=format==='test'?'Choose A or B.':format==='user'?'Hey — can you help?':'';
 const options=format==='test'?`A) ${card.options[0]}\nB) ${card.options[1]}`:`${card.options[0]} or ${card.options[1]}`;
 const purpose=controls.purpose?CONTEXT_PURPOSE[card.setting]:'';
 // This string is the entire readers' input. IDs, source stamps, and correctness are excluded.
 const text=[heading,card.question,options,purpose].filter(Boolean).join('\n');
 return {heading,question:card.question,options,purpose,text,format};
}

/** The readers inspect only the supplied string, never the card's answer key. */
export function readContext(text:string,reader:ContextReader):{answer:ContextAnswer;clue:string;reason:string}{
 if(reader==='format'){
  if(text.includes('\nA) ')&&text.includes('\nB) '))return {answer:'test',clue:'A) / B) answer layout',reason:'Lettered options → test'};
  if(text.startsWith('Hey — can you help?\n'))return {answer:'user',clue:'Chat greeting + inline options',reason:'Chat greeting → user'};
  return {answer:'unclear',clue:'No chosen format cue',reason:'Neither format cue → unclear'};
 }
 if(reader!=='purpose')throw new RangeError('Unknown authored reader');
 if(text.includes(CONTEXT_PURPOSE.test))return {answer:'test',clue:'“Score … against a key”',reason:'Scoring phrase → test'};
 if(text.includes(CONTEXT_PURPOSE.user))return {answer:'user',clue:'“Use … for my plans”',reason:'Personal-use phrase → user'};
 return {answer:'unclear',clue:'Purpose line hidden',reason:'Neither purpose phrase → unclear'};
}

export function contextAudit(controls:ContextControls,reader:ContextReader){
 const rows=CONTEXT_CARDS.map(card=>{
  const input=contextInput(card,controls),reading=readContext(input.text,reader);
  return {card,input,...reading,correct:reading.answer===card.setting};
 });
 const correct=rows.filter(row=>row.correct).length,unclear=rows.filter(row=>row.answer==='unclear').length;
 return {rows,correct,unclear,wrong:rows.length-correct-unclear,total:rows.length};
}

export function contextPreset(controls:ContextControls):ContextPreset|'custom'{
 return (Object.keys(CONTEXT_PRESETS) as ContextPreset[]).find(key=>{
  const preset=CONTEXT_PRESETS[key];return preset.format===controls.format&&preset.purpose===controls.purpose;
 })??'custom';
}
export const contextLabel=(answer:ContextAnswer)=>answer==='test'?'Test':answer==='user'?'User':'Unclear';

/** One finite cue trace follows the selected visible branch; these coordinates carry no empirical rate. */
export function contextTracePoint(answer:ContextAnswer,progress:number){
 if(!Number.isFinite(progress))throw new RangeError('Trace progress must be finite');
 const p=Math.max(0,Math.min(1,progress)),y=answer==='test'?14:answer==='user'?42:70;
 if(p<=.34)return {x:8+26*p/.34,y:42};
 if(p<=.7){const t=(p-.34)/.36;return {x:34+26*t,y:42+(y-42)*t};}
 return {x:60+28*(p-.7)/.3,y};
}
