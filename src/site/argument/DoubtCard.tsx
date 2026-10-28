import { forwardRef } from 'react';
import { songById } from '../../content/catalog.ts';
import { ARGUMENT, DOUBTS, type DoubtId } from '../copy/argument.ts';
import { preview } from '../home/media.ts';
import { PlayIcon } from '../kit/parts.tsx';
import { hookLine } from '../kit/SongTile.tsx';
import { cardId } from './data.ts';

const C = ARGUMENT.card;
const no = (n: number) => `No. ${String(n).padStart(2, '0')}`;

/** One doubt's answer: the doubt at its strongest, the book's answer, what it grants, and the song that answers it.
 * Always in the page (hidden when closed) so its chip's aria-controls points somewhere real. */
export const DoubtCard = forwardRef<HTMLHeadingElement, { id: DoubtId; open: boolean; onClose: () => void }>(function DoubtCard({ id, open, onClose }, heading) {
  const d = DOUBTS[id];
  const song = songById(d.song);
  const also = d.also ? songById(d.also) : undefined;
  const title = `ag-card-title-${id}`;
  return (
    <div
      id={cardId(id)}
      className="ag-card"
      role="region"
      aria-labelledby={title}
      hidden={!open}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
    >
      <div className="ag-card-top">
        <h4 id={title} ref={heading} tabIndex={-1} className="ag-card-q">“{d.label}”</h4>
        <button type="button" className="ag-card-close" onClick={onClose}>
          <span className="ag-card-close-t">{C.close}</span><span className="ag-x" aria-hidden="true" />
        </button>
      </div>
      <div className="ag-card-body">
        <section className="ag-card-part ag-card-strong">
          <h5>{C.strongest}</h5>
          <p>{d.strongest}</p>
        </section>
        <section className="ag-card-part ag-card-answer">
          <h5>{C.answer}</h5>
          <p>{d.answer}</p>
        </section>
        <section className="ag-card-part ag-card-open">
          <h5>{C.open}</h5>
          <p>{d.open}</p>
        </section>
      </div>
      {song && (
        <div className="ag-card-foot">
          <a className="ag-card-song" href={`#/song/${song.id}/show`}>
            <span className="ag-card-still" aria-hidden="true">
              <img src={preview(song.id).poster} alt="" loading="lazy" decoding="async" />
              <span className="ag-card-play"><PlayIcon size={13} /></span>
            </span>
            <span className="ag-card-song-text">
              <span className="ag-card-watch">{C.watch}</span>
              <span className="ag-card-song-title"><span className="ag-card-n">{song.n}</span>{song.title}</span>
              <span className="ag-card-hook">“{hookLine(song.hook)}”</span>
            </span>
          </a>
          <p className="ag-card-meta">
            {also && <><span>{C.also} </span><a href={`#/song/${also.id}/show`}>{no(also.n)}, {also.title}</a><span className="ag-dot" aria-hidden="true"> · </span></>}
            <span>{C.from} {d.source}</span>
          </p>
        </div>
      )}
    </div>
  );
});
