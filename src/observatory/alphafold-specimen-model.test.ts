import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ALPHAFOLD_PROVENANCE, ALPHAFOLD_RESIDUES } from './alphafold-specimen-data.ts';
import { alphaFoldConfidence, alphaFoldWindow, projectAlphaFold } from './alphafold-specimen-model.ts';

test('frozen specimen preserves every consecutive C-alpha position and confidence from its authentic source',()=>{
  const raw=readFileSync(new URL('./fixtures/alphafold/AF-P61626-F1-model_v6.pdb',import.meta.url));
  assert.equal(raw.length,98576);
  assert.equal(createHash('sha256').update(raw).digest('hex'),ALPHAFOLD_PROVENANCE.sourceSha256);
  const pdb=raw.toString('utf8');
  assert.match(pdb,/ALPHAFOLD MONOMER V2.0 PREDICTION FOR LYSOZYME C/);
  assert.match(pdb,/ORGANISM_SCIENTIFIC: HOMO SAPIENS/);
  const atoms=pdb.split('\n').filter(line=>line.startsWith('ATOM')&&line.slice(12,16).trim()==='CA');
  assert.equal(atoms.length,148);assert.equal(ALPHAFOLD_RESIDUES.length,atoms.length);
  const names='ALA ARG ASN ASP CYS GLN GLU GLY HIS ILE LEU LYS MET PHE PRO SER THR TRP TYR VAL'.split(' ');
  const letters='ARNDCQEGHILKMFPSTWYV';
  atoms.forEach((atom,index)=>{
    const residue=ALPHAFOLD_RESIDUES[index];
    assert.equal(atom[21],'A');assert.equal(atom[26],' ');
    assert.equal(residue.index,index+1);assert.equal(residue.index,Number(atom.slice(22,26)));
    assert.equal(residue.name,atom.slice(17,20).trim());
    assert.equal(residue.letter,letters[names.indexOf(residue.name)]);
    assert.equal(residue.x,Number(atom.slice(30,38)));assert.equal(residue.y,Number(atom.slice(38,46)));assert.equal(residue.z,Number(atom.slice(46,54)));
    assert.equal(residue.confidence,Number(atom.slice(60,66)));
  });
  assert.equal(ALPHAFOLD_RESIDUES.map(residue=>residue.letter).join(''),ALPHAFOLD_PROVENANCE.sequence);
  const seqres=pdb.split('\n').filter(line=>line.startsWith('SEQRES')).flatMap(line=>line.slice(19,70).trim().split(/\s+/));
  assert.deepEqual(seqres,ALPHAFOLD_RESIDUES.map(residue=>residue.name));
});

test('inspection windows have equal length and preserve the real mixed confidence at the selected end',()=>{
  const body=alphaFoldWindow('body'),end=alphaFoldWindow('end');
  assert.equal(body.residues.length,18);assert.equal(end.residues.length,18);
  assert.deepEqual(body.residues.map(residue=>residue.index),Array.from({length:18},(_,index)=>index+65));
  assert.deepEqual(end.residues.map(residue=>residue.index),Array.from({length:18},(_,index)=>index+1));
  assert.equal(body.min,96);assert.equal(body.max,98.88);
  assert.equal(end.min,45.06);assert.equal(end.max,84.31);
  assert.deepEqual([...new Set(end.residues.map(residue=>alphaFoldConfidence(residue.confidence).id))].sort(),['confident','low','very-low']);
  assert.equal(alphaFoldConfidence(90).id,'confident');assert.equal(alphaFoldConfidence(90.01).id,'very-high');
  assert.equal(alphaFoldConfidence(70).id,'confident');assert.equal(alphaFoldConfidence(50).id,'low');assert.equal(alphaFoldConfidence(49.99).id,'very-low');
});

test('view rotation preserves geometry, source values and bounded framing without rerunning a prediction',()=>{
  const snapshot=JSON.stringify(ALPHAFOLD_RESIDUES);
  const first=projectAlphaFold(-30),last=projectAlphaFold(135);
  const distance=(points:typeof first,a:number,b:number)=>Math.hypot(points[a].px-points[b].px,points[a].py-points[b].py,points[a].depth-points[b].depth);
  for(const [a,b] of [[0,147],[64,81],[13,14]])assert.ok(Math.abs(distance(first,a,b)-distance(last,a,b))<1e-9);
  assert.notEqual(first[0].px,last[0].px);
  for(const angle of [-180,-90,0,90,180])for(const point of projectAlphaFold(angle)){
    assert.ok(Number.isFinite(point.px)&&Number.isFinite(point.py));
    assert.ok(point.px>=84&&point.px<=336);assert.ok(point.py>=24&&point.py<=276);
    const source=ALPHAFOLD_RESIDUES[point.index-1];assert.equal(point.confidence,source.confidence);assert.equal(point.letter,source.letter);
  }
  assert.equal(JSON.stringify(ALPHAFOLD_RESIDUES),snapshot);
});

test('selected-region magnification preserves the original geometry and correspondence in both views',()=>{
  for(const id of ['body','end'] as const){
    const selected=alphaFoldWindow(id),view=projectAlphaFold(-30,undefined,selected),turned=projectAlphaFold(75,undefined,selected);
    const distance=(a:typeof view[number],b:typeof view[number])=>Math.hypot(a.px-b.px,a.py-b.py,a.depth-b.depth);
    const first=selected.start-1,last=selected.end-1;
    assert.ok(Math.abs(distance(view[first],view[last])-distance(turned[first],turned[last]))<1e-9);
    const scale=distance(view[first],view[last])/Math.hypot(view[first].x-view[last].x,view[first].y-view[last].y,view[first].z-view[last].z);
    for(let index=first;index<last;index++){
      const sourceDistance=Math.hypot(view[index].x-view[index+1].x,view[index].y-view[index+1].y,view[index].z-view[index+1].z);
      assert.ok(Math.abs(distance(view[index],view[index+1])/sourceDistance-scale)<1e-9);
      assert.equal(view[index].index,ALPHAFOLD_RESIDUES[index].index);
    }
    for(const point of view.filter(point=>point.index>=selected.start&&point.index<=selected.end)){
      assert.ok(point.px>=84&&point.px<=336);assert.ok(point.py>=24&&point.py<=276);
      assert.equal(point.confidence,ALPHAFOLD_RESIDUES[point.index-1].confidence);
    }
  }
});
