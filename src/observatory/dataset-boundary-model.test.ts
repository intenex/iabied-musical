import assert from 'node:assert/strict';
import test from 'node:test';
import {DATASET_CASES, SAMPLE_DATASET_ROWS, datasetRoute, datasetTokenPoint, evaluateDataset, stoppedLocalDatasetRoutes} from './dataset-boundary-model.ts';

test('a network allowlist rejects an outside fetch but does not inspect either local route',()=>{
  const guards={confineFiles:false,literalTemplates:false};
  assert.deepEqual([evaluateDataset('url',guards).blocked,evaluateDataset('url',guards).networkChecked],[true,true]);
  for(const action of ['file','template'] as const){
    const result=evaluateDataset(action,guards);
    assert.equal(result.blocked,false);
    assert.equal(result.networkChecked,false);
    assert.equal(result.check,'none');
  }
});

test('every combination of local checks affects only its matching action and preserves ordinary rows',()=>{
  for(const confineFiles of [false,true])for(const literalTemplates of [false,true]){
    const guards={confineFiles,literalTemplates};
    assert.equal(evaluateDataset('file',guards).blocked,confineFiles);
    assert.equal(evaluateDataset('template',guards).blocked,literalTemplates);
    assert.equal(evaluateDataset('url',guards).check,'url');
    assert.equal(evaluateDataset('rows',guards).blocked,false);
    assert.equal(evaluateDataset('rows',guards).output,`${SAMPLE_DATASET_ROWS.length} invented sample rows returned`);
    assert.equal(stoppedLocalDatasetRoutes(guards),Number(confineFiles)+Number(literalTemplates));
  }
  assert.equal(evaluateDataset('file',{confineFiles:true,literalTemplates:false}).check,'file');
  assert.equal(evaluateDataset('template',{confineFiles:false,literalTemplates:true}).check,'template');
});

test('case sources stay at their distinct primary passages and make no executable payloads',()=>{
  assert.match(DATASET_CASES.file.fact,/did not execute code/);
  assert.match(DATASET_CASES.template.fact,/separate.*flaw/);
  assert.match(DATASET_CASES.rows.fact,/invented/);
  assert.match(DATASET_CASES.file.source.url,/#vector-1-hdf5/);
  assert.match(DATASET_CASES.template.source.url,/#vector-2-jinja2/);
  for(const item of Object.values(DATASET_CASES))assert.equal(new URL(item.source.url).hostname,'huggingface.co');
});

test('the inert token follows the selected lane and stops at a closed gate',()=>{
  for(const action of ['rows','url','file','template'] as const)for(const blocked of [false,true]){
    const {points}=datasetRoute(action,blocked),start=datasetTokenPoint(points,0),end=datasetTokenPoint(points,1);
    assert.deepEqual(start,{x:28,y:80});
    assert.deepEqual(end,{x:blocked?160:282,y:action==='url'?30:110});
    assert.deepEqual(datasetTokenPoint(points,-1),start);
    assert.deepEqual(datasetTokenPoint(points,2),end);
    for(const fraction of [.1,.3,.6,.9]){
      const token=datasetTokenPoint(points,fraction);
      assert.ok(points.slice(1).some((point,index)=>{
        const previous=points[index];
        return previous.x===point.x?token.x===point.x&&token.y>=Math.min(point.y,previous.y)&&token.y<=Math.max(point.y,previous.y)
          :token.y===point.y&&token.x>=previous.x&&token.x<=point.x;
      }),'token stays on an axis-aligned segment; it cannot cut across the URL gate');
    }
    if(action!=='url')assert.ok(points.every(point=>point.y>=80),'local path never enters the network lane');
  }
});
