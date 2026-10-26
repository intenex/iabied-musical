import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { TEXT_END, TEXT_VOCAB } from './text-loop-model.ts';
import { textFrameInputPositions, textFrameTokenRole, type TextSentenceFrame } from './text-sentence-workbench-model.ts';

const word = (id: number) => id === 0 ? 'start' : id === TEXT_END ? 'end' : TEXT_VOCAB[id];
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
type WordJourney = { x: number; y: number; toX: number; toY: number };

/** A finite replay of the words actually supplied. Its progress never alters a model or a choice. */
function useWordRead(scene: RefObject<HTMLDivElement | null>, inputKey: string) {
  const [progress, setProgress] = useState(1), [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const current = useRef(1), frame = useRef(0), visible = useRef(true);
  const previousInputKey = useRef(inputKey);
  function move(value: number) {
    cancelAnimationFrame(frame.current); setPlaying(false);
    current.current = Math.max(0, Math.min(1, value)); setProgress(current.current);
  }
  function watch() {
    if (document.hidden || !visible.current) return;
    current.current = reduced ? 1 : 0; setProgress(current.current); setPlaying(!reduced);
  }
  function resume() { if (!reduced && !document.hidden && visible.current && current.current < 1) setPlaying(true); }
  useEffect(() => {
    const changed = previousInputKey.current !== inputKey;
    previousInputKey.current = inputKey;
    cancelAnimationFrame(frame.current);
    const replay = changed && !reduced && !document.hidden && visible.current;
    current.current = replay ? 0 : 1; setProgress(current.current); setPlaying(replay);
  }, [inputKey, reduced]);
  useEffect(() => {
    if (!playing || reduced) return;
    let previous: number | undefined;
    function tick(now: number) {
      if (document.hidden || !visible.current) { setPlaying(false); return; }
      if (previous !== undefined) {
        current.current = Math.min(1, current.current + Math.min(100, now - previous) / 1800);
        setProgress(current.current);
        if (current.current === 1) { setPlaying(false); return; }
      }
      previous = now; frame.current = requestAnimationFrame(tick);
    }
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [playing, reduced, inputKey]);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const stop = () => { cancelAnimationFrame(frame.current); setPlaying(false); };
    const hidden = () => { if (document.hidden) stop(); };
    const change = () => { setReduced(media.matches); if (media.matches) { stop(); current.current = 1; setProgress(1); } };
    const observer = new IntersectionObserver(entries => { visible.current = entries[0].isIntersecting; if (!visible.current) stop(); });
    if (scene.current) observer.observe(scene.current);
    document.addEventListener('visibilitychange', hidden); media.addEventListener('change', change);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', hidden); media.removeEventListener('change', change); cancelAnimationFrame(frame.current); };
  }, [scene]);
  return { progress, playing, reduced, move, watch, resume, pause: () => move(current.current) };
}

export function TextSentenceWorkbench({ frame, promptLength, onToken, onLatest, onRead, selectedSlot, onSlot, probability, beforeProbability, best, bestProbability }: {
  frame: TextSentenceFrame; promptLength: number; onToken: (position: number) => void; onLatest: () => void;
  onRead: () => void;
  selectedSlot: 0 | 1; onSlot: (slot: 0 | 1) => void; probability: number; beforeProbability?: number; best: number; bestProbability: number;
}) {
  const uid = useId(), scene = useRef<HTMLDivElement>(null);
  const sourceWords = useRef(new Map<number, HTMLSpanElement>()), slotWords = useRef<(HTMLSpanElement | null)[]>([]);
  const [journeys, setJourneys] = useState<WordJourney[]>([]);
  const inputKey = `${frame.kind}:${frame.position}:${frame.tokens.join(',')}:${frame.context.join(',')}`;
  const read = useWordRead(scene, inputKey);
  const positions = textFrameInputPositions(frame), teaching = frame.kind === 'training';
  const historical = frame.kind === 'recorded', ended = frame.kind === 'ended', limited = frame.kind === 'limited';
  function measure() {
    const bounds = scene.current?.getBoundingClientRect();
    if (!bounds) return;
    const measured = positions.map((position, index) => {
      const from = sourceWords.current.get(position)?.getBoundingClientRect(), to = slotWords.current[index]?.getBoundingClientRect();
      if (!from || !to) return null;
      return { x: from.left - bounds.left, y: from.top - bounds.top, toX: to.left - bounds.left, toY: to.top - bounds.top };
    });
    setJourneys(measured.every((value): value is WordJourney => value !== null) ? measured : []);
  }
  useLayoutEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    if (scene.current) observer.observe(scene.current);
    return () => observer.disconnect();
  // The key describes every source position used by this finite replay.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputKey]);
  const travel = Math.min(1, read.progress / .72), moving = read.progress < 1 && journeys.length === 2;
  const resultLabel = teaching ? 'Given answer' : historical ? `Recorded word ${(frame.stepIndex ?? 0) + 1}` : ended ? 'Added: sentence ended' : limited ? 'Added: run limit reached' : 'Model’s next choice';
  return <div className="tsw-workbench" ref={scene} data-read-progress={read.progress} data-context={frame.context.join(',')} data-position={frame.position} data-kind={frame.kind}>
    <div className="tsw-tape-heading"><span>{teaching ? 'One sentence from the teaching text' : 'Your growing sentence'}</span><small>{teaching ? 'Choose a word to see what predicts it' : 'Choose an added word to inspect its recorded step'}</small></div>
    <div className="tsw-tape" role="group" aria-label={teaching ? 'Inspect a known next word in this training sentence' : 'Inspect a word already added to this sentence'}>
      {positions.filter(position => position < 0).map(position => <span className="tsw-padding" key={position}><small>padding</small><span ref={element => { if (element) sourceWords.current.set(position, element); else sourceWords.current.delete(position); }}>start</span></span>)}
      {frame.tokens.map((id, position) => {
        const role = textFrameTokenRole(frame, position), inspectable = teaching || position >= promptLength;
        const className = `tsw-token is-${role} ${!teaching && position < promptLength ? 'is-prompt' : ''} ${!teaching && position >= promptLength && position === frame.tokens.length - 1 ? 'is-new' : ''}`;
        const content = <><small>{role === 'input' ? 'in view' : role === 'target' ? teaching ? 'answer' : 'inspecting' : teaching ? position < frame.position ? 'earlier' : 'later' : position < promptLength ? 'prompt' : 'added'}</small><span ref={element => { if (element) sourceWords.current.set(position, element); else sourceWords.current.delete(position); }}>{word(id)}</span></>;
        return inspectable ? <button key={position} className={className} aria-pressed={role === 'target'} onClick={() => onToken(position)} aria-label={`${teaching ? 'Inspect given answer' : 'Inspect added word'} ${word(id)}, position ${position + 1}; ${role === 'input' ? 'currently in the two-word input window' : role === 'target' ? 'selected output' : 'outside the current input window'}`}>{content}</button> : <span key={position} className={className}>{content}</span>;
      })}
      {!teaching && frame.kind === 'next' && <span className="tsw-next-place" aria-label="Next word has not been added">?</span>}
    </div>
    <div className="tsw-calculation">
      <div className="tsw-input"><span className="tsw-label">Only these two words enter</span><div className="tsw-slots">{frame.context.map((id, index) => <button key={index} aria-pressed={selectedSlot === index} onClick={() => onSlot(index as 0 | 1)} aria-label={`Inspect input slot ${index + 1}: ${word(id)}`}><small>slot {index + 1}</small><span ref={element => { slotWords.current[index] = element; }} style={{ opacity: moving ? 0 : 1 }}>{word(id)}</span></button>)}</div></div>
      <span className="tsw-read-arrow" aria-hidden="true">→</span>
      <div className={`tsw-answer ${teaching ? 'is-given' : 'is-chosen'}`}><span className="tsw-label">{resultLabel}</span><strong>{word(frame.target)}</strong><span className="tsw-chance">{teaching ? 'Model’s chance for this answer' : historical || ended || limited ? 'Chance when added' : 'Chance now'} <output key={teaching ? probability : 'choice'}>{percent(probability)}</output></span></div>
    </div>
    {moving && journeys.map((journey, index) => <span key={index} className="tsw-travelling-word" aria-hidden="true" style={{ transform: `translate(${journey.x + (journey.toX - journey.x) * travel}px, ${journey.y + (journey.toY - journey.y) * travel}px)` }}>{word(frame.context[index])}</span>)}
    <div className="tsw-reading-note">{teaching ? <><span>Model would choose <strong>{word(best)}</strong> ({percent(bestProbability)}).</span><span>Chance of the given answer: <b>{percent(beforeProbability ?? probability)}</b> before learning → <b>{percent(probability)}</b> now.</span></> : historical ? <><span>Recorded input and choice. {frame.pickMode === 'sample' ? `Stored draw: ${frame.draw?.toFixed(6)}.` : 'The highest chance was selected.'}</span><button onClick={onLatest}>Return to the sentence’s end →</button></> : ended ? <span>“end” stops writing. A full stop “.” is an ordinary token; it does not stop the loop.</span> : limited ? <span>This classroom run stops after 24 added tokens. Its last choice and the input that produced it stay visible.</span> : <span>After adding “{word(frame.target)}”, the next input will be <strong>{word(frame.context[1])} · {word(frame.target)}</strong>. “{word(frame.context[0])}” leaves the window.</span>}</div>
    {!read.reduced && <button className="tsw-motion-control" onClick={() => { measure(); onRead(); read.playing ? read.pause() : read.progress < 1 ? read.resume() : read.watch(); }}>{read.playing ? 'Pause the two inputs' : read.progress < 1 ? 'Continue the two inputs' : 'Watch the two inputs'}</button>}
    <details className="tsw-replay" onToggle={event => { if (event.target !== event.currentTarget) return; if (event.currentTarget.open) onRead(); else read.pause(); }}><summary>Step through this input</summary><div><button onClick={() => read.move(read.progress >= 1 ? 0 : Math.min(1, read.progress + .25))}>Step words</button><label htmlFor={`${uid}-read`}>Read progress <output>{Math.round(read.progress * 100)}%</output><input id={`${uid}-read`} type="range" min="0" max="1" step=".01" value={read.progress} onChange={event => read.move(Number(event.target.value))} aria-label="Words entering the two input slots" aria-valuetext={`${Math.round(read.progress * 100)} percent; ${read.progress < .72 ? 'words moving into input slots' : 'both words supplied to the same model'}`}/></label></div><p>{read.reduced ? 'Reduced motion: use Step words or the progress control to inspect the read.' : 'Replay follows this already computed input.'} The two slots feed the same learned calculation; highlighted words show input positions, not importance.</p></details>
  </div>;
}
