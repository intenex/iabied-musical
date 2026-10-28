import { useId, useState } from 'react';
import { ALPHAFOLD_PROVENANCE as source } from './alphafold-specimen-data.ts';
import { ALPHAFOLD_CONFIDENCE, ALPHAFOLD_WINDOWS, alphaFoldConfidence, alphaFoldWindow, projectAlphaFold, type AlphaFoldWindow, type ProjectedResidue } from './alphafold-specimen-model.ts';
import './alphafold-specimen.css';

function ProteinTrace({points,start,end,detail=false}:{points:ProjectedResidue[];start:number;end:number;detail?:boolean}){
  const includes=(index:number)=>index>=start&&index<=end;
  const edges=points.slice(1).map((point,index)=>({a:points[index],b:point,selected:includes(point.index)&&includes(points[index].index)}));
  return <g className="afs-geometry" aria-hidden="true">
    {!detail&&edges.slice().sort((left,right)=>(left.a.depth+left.b.depth)-(right.a.depth+right.b.depth)).map(edge=><line className="afs-chain-edge" key={edge.b.index} x1={edge.a.px} y1={edge.a.py} x2={edge.b.px} y2={edge.b.py} stroke={alphaFoldConfidence(edge.b.confidence).color} strokeDasharray={Math.min(edge.a.confidence,edge.b.confidence)<70?'3 5':undefined} opacity={edge.selected?1:.4}/>)}
    {edges.filter(edge=>edge.selected).map(edge=><g key={edge.b.index}><line className="afs-selection-outline" x1={edge.a.px} y1={edge.a.py} x2={edge.b.px} y2={edge.b.py} strokeDasharray={Math.min(edge.a.confidence,edge.b.confidence)<70?'3 5':undefined}/><line className="afs-selection-edge" x1={edge.a.px} y1={edge.a.py} x2={edge.b.px} y2={edge.b.py} stroke={alphaFoldConfidence(edge.b.confidence).color} strokeDasharray={Math.min(edge.a.confidence,edge.b.confidence)<70?'3 5':undefined}/></g>)}
    {points.filter(point=>includes(point.index)).map(point=><circle className="afs-selected-position" key={point.index} cx={point.px} cy={point.py} r={detail?4.5:3.7} fill={alphaFoldConfidence(point.confidence).color}/>)}
  </g>;
}

export function AlphaFoldSpecimen(){
  const uid=`afs-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  const [windowId,setWindowId]=useState<AlphaFoldWindow>('body');
  const [angle,setAngle]=useState(-30);
  const selected=alphaFoldWindow(windowId),overview=projectAlphaFold(angle),detail=projectAlphaFold(angle,undefined,selected);
  return <section className="afs-specimen" aria-labelledby={`${uid}-title`} data-window={windowId} data-angle={angle}>
    <header className="afs-heading"><p className="afs-eyebrow">One real database prediction · AlphaFold</p><h3 id={`${uid}-title`}>A shape to investigate.</h3><p>Proteins are chains of building blocks. A predicted shape gives researchers a starting point. Inspect where this one is more—and less—certain.</p></header>
    <p className="afs-boundary">Display interaction only. No model runs here; turning the view does not show a protein folding.</p>
    <fieldset className="afs-window-choices"><legend>Inspect the same chain in two places</legend>{ALPHAFOLD_WINDOWS.map(window=><button type="button" key={window.id} aria-pressed={windowId===window.id} aria-controls={`${uid}-inspection`} onClick={()=>setWindowId(window.id)}><strong>{window.label}</strong><span>Positions {window.start}–{window.end}</span></button>)}</fieldset>
    <div className="afs-workbench" id={`${uid}-inspection`}>
      <figure className="afs-structure">
        <div className="afs-specimen-label"><strong>{source.protein}</strong><span>{source.species}</span></div>
        <div className="afs-detail-canvas">
          <svg viewBox="0 0 420 300" role="img" aria-labelledby={`${uid}-geometry-title ${uid}-geometry-desc`}>
            <title id={`${uid}-geometry-title`}>Enlarged AlphaFold prediction detail for human lysozyme C; positions {selected.start}–{selected.end}</title>
            <desc id={`${uid}-geometry-desc`}>The selected 18-position C-alpha trace is enlarged without changing its shape. Endpoints are numbered. Dashed links touch positions with local confidence below 70. A whole-chain overview shows the same selected stretch within all 148 positions. These are predicted coordinates, not all atoms or an experimental structure.</desc>
            <ProteinTrace points={detail} start={selected.start} end={selected.end} detail/>
          </svg>
          <span className="afs-detail-label" aria-hidden="true">Enlarged selection<br/>{selected.start}–{selected.end}</span>
          {detail.filter(point=>point.index===selected.start||point.index===selected.end).map(point=><span className="afs-detail-endpoint" key={point.index} aria-hidden="true" style={{left:`${point.px/4.2}%`,top:`${point.py/3}%`}}>{point.index}</span>)}
        </div>
        <div className="afs-overview" aria-hidden="true"><div><strong>Whole-chain context</strong><span>All 148 positions<br/>Same angle; selected stretch outlined</span></div><svg viewBox="0 0 420 300"><ProteinTrace points={overview} start={selected.start} end={selected.end}/></svg></div>
        <figcaption>Selected stretch enlarged · original Cα coordinates · not all atoms</figcaption>
        <label className="afs-rotation" htmlFor={`${uid}-rotation`}><span>Turn the prediction <output>{angle}°</output></span><input id={`${uid}-rotation`} type="range" min="-180" max="180" step="5" value={angle} onChange={event=>setAngle(Number(event.target.value))}/></label>
      </figure>
      <div className="afs-inspection">
        <div className="afs-observation" role="status" aria-live="polite" aria-atomic="true"><span className="afs-eyebrow">Selected positions {selected.start}–{selected.end}</span><h4>{windowId==='body'?'A useful structural hypothesis':'A shape with a warning attached'}</h4><p>{windowId==='body'?'The model is very confident about local structure along this stretch. That can help researchers choose what to investigate next.':'This end mixes very low, low and confident positions. Dashed links flag the less certain parts; a detailed-looking line does not establish a reliable fixed shape.'}</p></div>
        <div className="afs-sequence"><p>The same positions in the protein’s sequence</p><div className="afs-sequence-positions" role="group" aria-label={`Positions ${selected.start} to ${selected.end}: ${selected.residues.map(residue=>`${residue.index} ${residue.name}`).join(', ')}`}>{selected.residues.map(residue=><span key={residue.index} data-low={residue.confidence<70} aria-hidden="true"><b>{residue.letter}</b><small>{residue.index}</small></span>)}</div><p className="afs-sequence-note">Each letter is one building block. Outlined dots on the shape mark this same stretch; dashed links flag confidence below 70.</p></div>
      </div>
    </div>
    <div className="afs-confidence-key" aria-label="Source local-confidence scale from 0 to 100">{ALPHAFOLD_CONFIDENCE.map(band=><span key={band.id}><i style={{background:band.color}} aria-hidden="true"/>{band.label}<small>{band.range}</small></span>)}</div>
    <p className="afs-confidence-limit">Colors show the model’s local confidence, not a probability that the whole protein is correct. A prediction is a research hypothesis, not an experimentally solved structure or a patient outcome.</p>
    <details className="afs-depth"><summary>Inspect the actual values & source</summary><p>These equal-length inspection windows are editorial choices, not biological domain annotations. The overview retains all 148 consecutive positions in chain A; the enlarged view shows only the selected 18. One Cα coordinate per residue is drawn. Other atoms are omitted. Both views use the same rigid rotation. Each window has its own fixed magnification; coordinates, relative distances and confidence never change. Compare shape and confidence, not apparent size across windows.</p><p>Selected source pLDDT range: <strong>{selected.min.toFixed(2)}–{selected.max.toFixed(2)}</strong> out of 100. pLDDT estimates local structure confidence. It does not establish how separate regions are oriented, protein function, or treatment effects.</p><div className="afs-value-scroll"><table><caption>Exact source values for positions {selected.start}–{selected.end}</caption><thead><tr><th scope="col">Position</th><th scope="col">Residue</th><th scope="col">Local confidence</th></tr></thead><tbody>{selected.residues.map(residue=><tr key={residue.index}><th scope="row">{residue.index}</th><td>{residue.name} ({residue.letter})</td><td>{residue.confidence.toFixed(2)}</td></tr>)}</tbody></table></div><p>{source.entryId} · database model v{source.modelVersion} · created 1 August 2025 · retrieved {source.retrievedOn}. This database specimen is separate from the 2021 blind benchmark discussed below.</p><p className="afs-source-hash">Frozen PDB SHA-256: {source.sourceSha256}</p><p>Source: AlphaFold Protein Structure Database, Google DeepMind / EMBL-EBI. Data under <a href={source.licenseUrl} target="_blank" rel="noreferrer">{source.license}</a>. Adaptation: Cα extraction, projection and editorial selection windows.</p></details>
    <div className="afs-source-links"><a href={source.entryUrl} target="_blank" rel="noreferrer">Open this prediction ↗</a><a href={source.sourceUrl} target="_blank" rel="noreferrer">Original coordinate file ↗</a><a href={source.guidanceUrl} target="_blank" rel="noreferrer">How to read confidence ↗</a></div>
  </section>;
}
