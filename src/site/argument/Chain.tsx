import type { CSSProperties } from 'react';
import { ARGUMENT } from '../copy/argument.ts';
import { sectionDomId, THREAD } from './data.ts';

const C = ARGUMENT.chain;

/**
 * The argument at a glance, under the claim: the thread as one line, the claim and the six steps as links on
 * it (each takes you to its step below), every song a dot between them (lit once watched), and dawn at the end.
 * `hot` is the step a doubt under the pointer or focus pushes back on, lit so "which part" is a part you can see.
 */
export function Chain({ hot, watched, onGo }: { hot: string | null; watched: Set<string>; onGo: (sectionId: string) => void }) {
  return (
    <nav className="ag-chain" aria-label={C.label}>
      <ol className="ag-chain-list">
        {THREAD.map((s, i) => (
          <li key={s.id} className={`ag-chain-step${hot === s.id ? ' is-hot' : ''}`}
            style={{ '--w': 1.4 + s.songs.length * 0.5, '--i': i } as CSSProperties}>
            <a href={`#${sectionDomId(s.id)}`} aria-label={C.go(s.short, s.n)}
              onClick={(e) => { e.preventDefault(); onGo(s.id); }}>
              <span className="ag-chain-mark" aria-hidden="true">{s.n ?? <span className="ag-chain-dot" />}</span>
              <span className="ag-chain-name" aria-hidden="true">{s.short}</span>
            </a>
            <span className="ag-chain-songs" aria-hidden="true">
              {s.songs.map((song) => <i key={song.id} className={watched.has(song.id) ? 'is-seen' : undefined} />)}
            </span>
          </li>
        ))}
        <li className="ag-chain-end" aria-hidden="true">
          <span className="ag-chain-sun" />
          <span className="ag-chain-name">{C.end}</span>
        </li>
      </ol>
    </nav>
  );
}
