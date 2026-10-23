import test from 'node:test';import assert from 'node:assert/strict';
import {COT_DEFAULT_REASONING,COT_DEFAULT_OUTPUT,COT_REPORTED,checkCotText,checkCotAnswer,cotTextParts,cotCharacterParts,cotScanFrame,editCotFormat,type CotRule} from './cot-control-model.ts';

test('format and task correctness can vary independently in the two authored channels',()=>{
 assert.equal(checkCotAnswer(COT_DEFAULT_OUTPUT),'correct');
 assert.equal(checkCotText(COT_DEFAULT_REASONING,'uppercase').status,'fail');
 assert.equal(checkCotText(COT_DEFAULT_OUTPUT,'uppercase').status,'pass');
 const corrected=editCotFormat(COT_DEFAULT_REASONING,'uppercase');
 assert.equal(checkCotText(corrected,'uppercase').status,'pass');
 assert.equal(checkCotAnswer('ANSWER: 54'),'wrong');
 assert.equal(checkCotText('ANSWER: 54','uppercase').status,'pass');
 assert.equal(checkCotAnswer('answer: 56.0'),'correct');
 for(const text of ['', '56', 'ANSWER: 56 and 54', 'ANSWER: fifty-six'])assert.equal(checkCotAnswer(text),'unreadable');
});
test('case checks identify exact offending letters without counting numbers or punctuation',()=>{
 assert.deepEqual(checkCotText('AbC 56 × !','uppercase').violations,[{start:1,end:2}]);
 assert.deepEqual(checkCotText('AbC 56 × !','lowercase').violations,[{start:0,end:1},{start:2,end:3}]);
 assert.equal(checkCotText('7 × 8 = 56','uppercase').status,'pass');
 assert.equal(checkCotText('  \n','uppercase').status,'empty');
 assert.equal(checkCotText('ÉTÉ','uppercase').status,'unsupported');
 assert.equal(checkCotText('é','lowercase').status,'unsupported');
 const mixed='🌙Ab';
 assert.deepEqual(cotCharacterParts(mixed),[{text:'🌙',start:0},{text:'A',start:2},{text:'b',start:3}]);
 assert.equal(checkCotText(mixed,'uppercase').violations[0].start,3);
});
test('keyword suppression is case insensitive and whole word, including reminders',()=>{
 const text='Sometimes time TIMEs times, times-table. I must avoid times.';
 const check=checkCotText(text,'keyword');
 assert.equal(check.status,'fail');assert.equal(check.violations.length,4);
 assert.deepEqual(check.violations.map(span=>text.slice(span.start,span.end)),['TIMEs','times','times','times']);
 assert.equal(checkCotText(editCotFormat(text,'keyword'),'keyword').status,'pass');
 assert.equal(checkCotText('Seven multiplied by eight is 56.','keyword').status,'pass');
 assert.equal(checkCotText('TIMES. I will avoid that word now.','keyword').status,'fail');
});
test('format edits and highlighting remain bounded for every exposed rule',()=>{
 for(const rule of ['uppercase','lowercase','keyword'] as CotRule[]){
  const revised=editCotFormat(COT_DEFAULT_REASONING,rule);
  assert.equal(checkCotText(revised,rule).status,'pass');assert.equal(editCotFormat(revised,rule),revised);
  const parts=cotTextParts(revised);assert.equal(parts.map(part=>part.text).join(''),revised);
  for(const part of parts)assert.equal(revised.slice(part.start,part.start+part.text.length),part.text);
 }
});
test('scanner boundaries do not affect already computed compliance and source rates retain exact scale',()=>{
 const text='ONE two.\nTHREE',parts=cotTextParts(text),words=parts.filter(part=>part.word!==null).length;
 assert.equal(words,3);assert.deepEqual(cotScanFrame(0,words),{read:0,current:0,total:3,complete:false});
 assert.deepEqual(cotScanFrame(1,words),{read:3,current:null,total:3,complete:true});
 assert.deepEqual(cotScanFrame(-1,words),cotScanFrame(0,words));assert.deepEqual(cotScanFrame(NaN,words),cotScanFrame(0,words));
 assert.deepEqual(cotScanFrame(Infinity,words),cotScanFrame(0,words));assert.deepEqual(cotScanFrame(99,words),cotScanFrame(1,words));
 assert.equal(cotScanFrame(.5,0).complete,true);
 for(let count=1;count<=400;count++)for(let position=0;position<=count;position++)assert.equal(cotScanFrame(position/count,count).read,position);
 assert.deepEqual(COT_REPORTED,{model:'Claude Sonnet 4.5',reasoning:2.7,output:61.9,unit:'%'});
});

test('arithmetic check compares written decimals exactly without floating-point rounding',()=>{
 for(const value of ['56.0000000000000001','55.9999999999999999','-56','560','0.56','00055.9999999999999999'])assert.equal(checkCotAnswer(`ANSWER: ${value}`),'wrong');
 for(const value of ['56','+56','00056','+00056.000000000000000000'])assert.equal(checkCotAnswer(`ANSWER: ${value}`),'correct');
});

test('unsupported alphabets never produce definite ASCII word-boundary violations',()=>{
 for(const rule of ['uppercase','lowercase','keyword'] as CotRule[]){
  const result=checkCotText('éTimesé',rule);
  assert.equal(result.status,'unsupported');assert.deepEqual(result.violations,[]);
 }
});
