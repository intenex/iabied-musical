import { useId } from 'react';
import { TEXT_END, TEXT_VOCAB } from './text-loop-model.ts';
import type { TextPickMode, TextTokenPick } from './text-token-picker-model.ts';
import './text-token-picker.css';

const word = (id: number) => id === TEXT_END ? 'end' : TEXT_VOCAB[id];
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const colors = ['#ada9a0','#bbc5d8','#edb396','#b5c8eb','#e3bf75','#c2bdb0','#eda18e','#99b4e8','#c4d99b','#de9fca','#b8b0a0','#abb7cf'];

/** Optional inspection of the exact distribution consumed by the caller's next generation step. */
export function TextTokenPicker({ pick, lastAdded, onMode, onDraw, onNewDraw, onAdd }: {
  pick: TextTokenPick; lastAdded?: number; onMode: (mode: TextPickMode) => void; onDraw: (draw: number) => void; onNewDraw: () => void; onAdd: () => void;
}) {
  const uid = useId().replace(/:/g, '');
  const interval = pick.intervals.find(row => row.token === pick.token)!;
  return <details className="tp-picker" data-pick={JSON.stringify(pick)} onToggle={event => { if (event.target === event.currentTarget && event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'start', behavior: 'instant' }); }}>
    <summary>Why can the same input give different words?</summary>
    <div className="tp-body">
      {lastAdded !== undefined && <p className="tp-receipt">Added <strong>“{word(lastAdded)}”</strong> → next input <strong>“{pick.context.map(word).join(' ')}”</strong></p>}
      <p className="tp-question">After <strong>“{pick.context.map(word).join(' ')}”</strong>, the model gives every next word a chance. Choose how to turn those chances into one word.</p>
      <div className="tp-modes" role="group" aria-label="How to choose the next token"><button aria-pressed={pick.mode === 'likely'} onClick={() => onMode('likely')}>Most likely</button><button aria-pressed={pick.mode === 'sample'} onClick={() => onMode('sample')}>Draw from the chances</button></div>
      {pick.mode === 'sample' ? <>
        <p className="tp-explanation">Lay the chances end to end. Move the draw: the word under it will be added.</p>
        <div className="tp-strip-frame"><div className="tp-strip" aria-hidden="true">{pick.intervals.map((row, index) => <i key={row.token} data-token={row.token} data-selected={row.token === pick.token} style={{ width: `${row.probability * 100}%`, background: colors[index] }} />)}<b style={{ left: `${pick.draw * 100}%` }} /></div><div className="tp-scale"><span>0</span><span>1</span></div></div>
        <label className="tp-draw" htmlFor={`${uid}-draw`}><span>Draw <output>{pick.draw.toFixed(4)}</output></span><input id={`${uid}-draw`} type="range" min="0" max=".9999999999999998" step="any" value={pick.draw} aria-label="Move the draw" aria-valuetext={`${pick.draw.toFixed(4)}, selects ${word(pick.token)}`} onChange={event => onDraw(Number(event.target.value))}/></label>
        <button className="tp-new-draw" onClick={onNewDraw}>Try another seeded draw</button>
      </> : <p className="tp-explanation">Always take the highest chance. The same input and weights give the same word.</p>}
      <div className="tp-result" aria-live="polite"><span>{pick.mode === 'sample' ? 'The draw selects' : 'Highest chance'}</span><strong>{word(pick.token)}</strong><output>{pct(pick.probability)}</output></div>
      <button className="tp-add" onClick={onAdd}>Add this token <span aria-hidden="true">→</span></button>
      <p className="tp-frozen">Only this choice changes. The model’s chances and learned weights stay fixed. Adding the word changes the next input.</p>
      <details className="tp-intervals"><summary>See every word’s interval</summary><p>Each interval includes its left end and excludes its right end. A draw exactly on a boundary chooses the interval to its right. Shown numbers are rounded; selection uses full precision. “Try” places the draw inside that word’s interval.</p><div className="tp-interval-list">{pick.intervals.map(row => <div key={row.token} data-selected={row.token === pick.token}><strong>{word(row.token)}</strong><span>{row.lower.toPrecision(6)} ≤ draw &lt; {row.upper.toPrecision(6)}</span><button onClick={() => { onMode('sample'); onDraw((row.lower + row.upper) / 2); }} aria-label={`Try the interval for ${word(row.token)}`}>Try</button></div>)}</div><p>For the selected word: {interval.lower.toPrecision(12)} ≤ draw &lt; {interval.upper.toPrecision(12)}. Intervals follow token ID order; their order does not change each word’s chance. Seeded draws are repeatable pseudorandom numbers. Moving the slider is your controlled choice, rather than a random sample.</p></details>
    </div>
  </details>;
}
