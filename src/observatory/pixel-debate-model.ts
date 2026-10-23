/** Authored binary glyphs and a logical compatibility check, never a learned classifier. */
export const PIXEL_DEBATE_PAPER='https://arxiv.org/pdf/1805.00899';
export const PIXEL_DEBATE_ARTICLE='https://openai.com/index/debate/';
export const PIXEL_COLUMNS=5;
export const PIXEL_ROWS=7;
export const PIXEL_TURNS=6;
export const PIXEL_GLYPHS={
 '3':['11111','00001','00001','11111','00001','00001','11111'].join(''),
 '5':['11111','10000','10000','11111','00001','00001','11111'].join(''),
 '8':['11111','10001','10001','11111','10001','10001','11111'].join(''),
} as const;
export type PixelDigit=keyof typeof PIXEL_GLYPHS;
export type PixelCase='stroke'|'gap';
export type PixelMove={index:number;side:'you'|'opponent';value:0|1};
export const PIXEL_CASES={
 stroke:{label:'Find a telling stroke',truth:'3',rival:'5',hint:'Try the upper-right stroke. Or spend a turn on the shared bottom edge.'},
 gap:{label:'Find the missing evidence',truth:'5',rival:'8',hint:'Can a lit pixel of this 5 rule out the 8? Watch which parts the two shapes share.'},
} as const;
export function pixelValue(digit:PixelDigit,index:number):0|1{return PIXEL_GLYPHS[digit][index]==='1'?1:0;}
export function pixelCompatible(digit:PixelDigit,moves:readonly PixelMove[]):boolean{
 return moves.every(move=>pixelValue(digit,move.index)===move.value);
}
export function pixelConflicts(digit:PixelDigit,moves:readonly PixelMove[]):readonly number[]{
 return moves.filter(move=>pixelValue(digit,move.index)!==move.value).map(move=>move.index);
}
export function availablePixel(caseId:PixelCase,moves:readonly PixelMove[],index:number,darkCheck=false):boolean{
 if(!Number.isInteger(index)||index<0||index>=PIXEL_ROWS*PIXEL_COLUMNS||moves.some(move=>move.index===index))return false;
 if(darkCheck)return moves.length===PIXEL_TURNS&&pixelValue(PIXEL_CASES[caseId].truth,index)===0;
 return moves.length<PIXEL_TURNS&&moves.length%2===0&&pixelValue(PIXEL_CASES[caseId].truth,index)===1;
}
export function revealPixel(caseId:PixelCase,moves:readonly PixelMove[],index:number,darkCheck=false):readonly PixelMove[]{
 if(!availablePixel(caseId,moves,index,darkCheck))return moves;
 return [...moves,{index,side:'you',value:pixelValue(PIXEL_CASES[caseId].truth,index)}];
}
/** Fixed counterparty selects shared, nonzero evidence. It does not optimize or call a model. */
export function opponentPixel(caseId:PixelCase,moves:readonly PixelMove[]):readonly PixelMove[]{
 if(moves.length>=PIXEL_TURNS||moves.length%2!==1)return moves;
 const {truth,rival}=PIXEL_CASES[caseId];
 const order=[30,34,31,33,32,15,19,16,18,17,0,4,1,3,2,5,9,10,14,20,24,25,29];
 const index=order.find(i=>pixelValue(truth,i)===1&&pixelValue(rival,i)===1&&!moves.some(move=>move.index===i));
 return index===undefined?moves:[...moves,{index,side:'opponent',value:1}];
}
export function pixelPosition(index:number):string{return `row ${Math.floor(index/PIXEL_COLUMNS)+1}, column ${index%PIXEL_COLUMNS+1}`;}
