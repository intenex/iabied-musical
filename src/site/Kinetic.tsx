import { useEffect, useMemo, useRef, useState } from 'react';

/**
 * Kinetic text for the guide's replies. Words are typeset as they arrive:
 * each grows in (blur → sharp, weight swelling then settling), and *marked*
 * phrases light up in Cherenkov blue with an underline that draws itself.
 * Reveal is paced to a steady reading rhythm regardless of network burstiness.
 */

interface Tok {
  text: string;
  em: boolean;
  space: boolean;
}

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let em = false;
  const parts = src.split(/(\*|\s+)/);
  for (const p of parts) {
    if (!p) continue;
    if (p === '*') {
      em = !em;
      continue;
    }
    if (/^\s+$/.test(p)) out.push({ text: p.includes('\n\n') ? '\n\n' : ' ', em: false, space: true });
    else out.push({ text: p, em, space: false });
  }
  return out;
}

export function Kinetic({ text, streaming, wordsPerSec = 26, onDone }: { text: string; streaming: boolean; wordsPerSec?: number; onDone?: () => void }) {
  const toks = useMemo(() => tokenize(text), [text]);
  const words = toks.filter((t) => !t.space).length;
  const [shown, setShown] = useState(0);
  const target = useRef(words);
  target.current = words;
  const doneRef = useRef(false);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setShown((s) => {
        const behind = target.current - s;
        if (behind <= 0) return s;
        // speed up when far behind so long answers don't drag
        acc += dt * wordsPerSec * (1 + Math.max(0, behind - 12) / 10);
        const n = Math.floor(acc);
        acc -= n;
        return Math.min(target.current, s + n);
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [wordsPerSec]);

  useEffect(() => {
    if (!streaming && shown >= words && !doneRef.current && words > 0) {
      doneRef.current = true;
      onDone?.();
    }
  }, [streaming, shown, words, onDone]);

  let wi = 0;
  return (
    <div className="kinetic" aria-live="polite">
      {toks.map((t, i) => {
        if (t.space) {
          if (wi > shown) return null;
          return t.text === '\n\n' ? <br key={i} /> : <span key={i}> </span>;
        }
        const idx = wi++;
        if (idx >= shown) return null;
        return (
          <span key={i} className={'w' + (t.em ? ' em' : '')}>
            {t.text}
          </span>
        );
      })}
      {(streaming || shown < words) && <span className="caret" />}
    </div>
  );
}
