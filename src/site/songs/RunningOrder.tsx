import type { CSSProperties } from 'react';
import type { Act } from '../../content/catalog.ts';
import { SITE } from '../copy/site.ts';
import { SONGS_PAGE } from '../copy/songs-index.ts';
import { ACT_COPY, ACTS_IN_ORDER } from '../home/programme.ts';
import { songClock } from '../kit/night.ts';

const P = SONGS_PAGE;
/** the programme's two columns: the first half of the night, then the second (after the intermission) */
const COLUMNS: Act[][] = [['overture', 'act1'], ['act2', 'act3', 'finale']];

/**
 * The running order, the way a printed programme lists its musical numbers: every song with its number and
 * its hour of the night, the acts and the intermission, all on one screen. Seen songs carry the amber mark;
 * while a step of the argument is chosen, its songs stay lit and the rest dim. Each line opens the song.
 */
export function RunningOrder({ only, watched }: { only: Set<string> | null; watched: Set<string> }) {
  return (
    <nav className={'sg-ro' + (only ? ' is-filtered' : '')} aria-labelledby="sg-ro-title">
      <h2 id="sg-ro-title" className="sg-ro-title">{P.runningOrder}</h2>
      <div className="sg-ro-cols">
        {COLUMNS.map((acts) => (
          <div key={acts[0]} className="sg-ro-col">
            {acts.map((act) => {
              const songs = ACTS_IN_ORDER.find((a) => a.act === act)?.songs ?? [];
              return (
                <div key={act} className="sg-ro-act">
                  {act === 'act2' && <p className="sg-ro-int" aria-hidden="true">{P.intermission}</p>}
                  <h3 className="sg-ro-act-name">{ACT_COPY[act].name}</h3>
                  <ol className="sg-ro-list" start={songs[0]?.n}>
                    {songs.map((s, i) => {
                      const lit = !only || only.has(s.id);
                      const seen = watched.has(s.id);
                      return (
                        <li key={s.id} className={lit ? 'is-lit' : 'is-dim'} style={{ '--i': i } as CSSProperties}>
                          <a href={`/song/${s.id}`}>
                            <span className="sg-ro-n" aria-hidden="true">{s.n}</span>
                            <span className="sg-ro-t">
                              {s.title}
                              {seen && <span className="sg-ro-seen">{P.seen}</span>}
                            </span>
                            <span className="sg-ro-dots" aria-hidden="true" />
                            <span className="sg-ro-h">{SITE.clock(songClock(s.id))}</span>
                          </a>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </nav>
  );
}
