import test from 'node:test';
import assert from 'node:assert/strict';
import {WORKPLACE_RECEIPT,workplaceComparison,signedWorkplaceNumber} from './workplace-comparison-model.ts';
test('the same before/after improvement supports positive, zero or negative comparisons',()=>{
 for(const gain of [0,2,4,6]){const result=workplaceComparison(gain);assert.equal(result.before,8);assert.equal(result.accessAfter,12);assert.equal(result.accessGain,4);assert.equal(result.waitingAfter,8+gain);assert.equal(result.difference,4-gain);assert.equal(result.cancelled,Math.min(4,gain));}
 assert.equal(workplaceComparison(0).difference,4);assert.equal(workplaceComparison(4).difference,0);assert.equal(workplaceComparison(6).difference,-2);
 assert.match(workplaceComparison(4).explanation,/does not establish/);assert.match(workplaceComparison(6).explanation,/improved, but/);
});
test('invented whole-number settings cannot overwrite or calculate the frozen study receipt',()=>{
 const receipt=JSON.stringify(WORKPLACE_RECEIPT);for(let gain=0;gain<=6;gain++)workplaceComparison(gain);
 assert.equal(JSON.stringify(WORKPLACE_RECEIPT),receipt);assert.equal(WORKPLACE_RECEIPT.revision,'November 2023');assert.equal(WORKPLACE_RECEIPT.agents,5179);assert.equal(WORKPLACE_RECEIPT.averagePercent,14);assert.match(WORKPLACE_RECEIPT.subgroup,/minimal impact/);
 for(const gain of [-1,7,NaN,Infinity,1.5])assert.throws(()=>workplaceComparison(gain),RangeError);
 assert.equal(signedWorkplaceNumber(-2),'−2');assert.equal(signedWorkplaceNumber(0),'0');assert.equal(signedWorkplaceNumber(4),'+4');
});
