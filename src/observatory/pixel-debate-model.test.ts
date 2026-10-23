import test from 'node:test';
import assert from 'node:assert/strict';
import {PIXEL_CASES,PIXEL_GLYPHS,PIXEL_TURNS,availablePixel,opponentPixel,pixelCompatible,pixelValue,revealPixel,type PixelCase,type PixelMove} from './pixel-debate-model.ts';

const cells=Array.from({length:35},(_,i)=>i);
function round(caseId:PixelCase,moves:readonly PixelMove[],index:number){return opponentPixel(caseId,revealPixel(caseId,moves,index));}

test('authored glyphs are binary 5 by 7 templates; the gap case is an exact subset',()=>{
 for(const glyph of Object.values(PIXEL_GLYPHS)){assert.equal(glyph.length,35);assert.match(glyph,/^[01]+$/);}
 for(const i of cells)if(pixelValue('5',i))assert.equal(pixelValue('8',i),1);
 assert.ok(cells.some(i=>pixelValue('5',i)===0&&pixelValue('8',i)===1));
});
test('the same fixed rule distinguishes informative evidence from true shared evidence',()=>{
 const shared=revealPixel('stroke',[],0),telling=revealPixel('stroke',[],9);
 assert.equal(pixelCompatible('3',shared),true);assert.equal(pixelCompatible('5',shared),true);
 assert.equal(pixelCompatible('3',telling),true);assert.equal(pixelCompatible('5',telling),false);
});
test('invalid, repeated, dark or out-of-turn original-game choices make no change',()=>{
 const empty:readonly PixelMove[]=[];
 for(const i of [-1,35,.5,NaN,5])assert.equal(revealPixel('stroke',empty,i),empty);
 assert.equal(opponentPixel('stroke',empty),empty);
 const first=revealPixel('stroke',empty,0);
 assert.equal(revealPixel('stroke',first,9),first);
 const pair=opponentPixel('stroke',first);
 assert.equal(revealPixel('stroke',pair,0),pair);
 assert.equal(opponentPixel('stroke',pair),pair);
});
test('all available six-turn paths preserve truth, alternate ownership and stop at the budget',()=>{
 for(const caseId of Object.keys(PIXEL_CASES) as PixelCase[]){
  let sawBoth=false,sawTruthOnly=false,count=0;
  function visit(moves:readonly PixelMove[]){
   assert.equal(pixelCompatible(PIXEL_CASES[caseId].truth,moves),true);
   assert.equal(new Set(moves.map(move=>move.index)).size,moves.length);
   moves.forEach((move,i)=>{assert.equal(move.side,i%2?'opponent':'you');assert.equal(move.value,1);});
   if(moves.length===PIXEL_TURNS){
    count++;if(pixelCompatible(PIXEL_CASES[caseId].rival,moves))sawBoth=true;else sawTruthOnly=true;
    for(const i of cells)assert.equal(revealPixel(caseId,moves,i),moves);
    assert.equal(opponentPixel(caseId,moves),moves);return;
   }
   for(const i of cells)if(availablePixel(caseId,moves,i)){
    const yours=revealPixel(caseId,moves,i),next=opponentPixel(caseId,yours);
    assert.equal(next.length,moves.length+2);
    assert.equal(pixelValue(PIXEL_CASES[caseId].rival,next.at(-1)!.index),1);
    visit(next);
   }
  }
  visit([]);assert.ok(count>1000);assert.equal(sawBoth,true);assert.equal(sawTruthOnly,caseId==='stroke');
 }
});
test('a checked absence is a single explicit extra move, and is not guaranteed to be informative',()=>{
 let moves:readonly PixelMove[]=[];
 assert.equal(revealPixel('gap',moves,9,true),moves);
 for(const i of [0,1,2])moves=round('gap',moves,i);
 assert.equal(moves.length,6);assert.equal(pixelCompatible('8',moves),true);
 const telling=revealPixel('gap',moves,9,true);
 assert.equal(telling.length,7);assert.equal(telling.at(-1)!.value,0);
 assert.equal(pixelCompatible('5',telling),true);assert.equal(pixelCompatible('8',telling),false);
 assert.equal(revealPixel('gap',telling,14,true),telling);
 const sharedAbsence=revealPixel('gap',moves,6,true);
 assert.equal(pixelCompatible('8',sharedAbsence),true);
 assert.equal(revealPixel('gap',moves,4,true),moves);
 // Manual undo restores the original evidence, including its ambiguity.
 assert.deepEqual(telling.slice(0,-1),moves);
 assert.equal(pixelCompatible('8',telling.slice(0,-1)),true);
});
