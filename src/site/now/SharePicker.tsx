import { useEffect, useRef, useState } from 'react';
import { songById } from '../../content/catalog.ts';
import { ACTIONS, SHARE_PICKS } from '../copy/now.ts';
import { preview, trailer } from '../home/media.ts';
import { songLength } from '../home/programme.ts';
import { Button } from '../kit/parts.tsx';
import { canShare, selectText, shareUrl, useCopy } from './share.ts';

const T = ACTIONS.talk;
const TRAILER = 'trailer';

/**
 * "Send one song to someone who'd disagree": what they'd say, as mini film tiles (the trailer first), then
 * Share (the device's own share sheet, where there is one) and Copy link. Nothing is sent from the page.
 * The tiles are a radio group: Tab reaches it, the arrow keys move the choice.
 */
export function SharePicker({ onTrailer }: { onTrailer: () => void }) {
  const [pick, setPick] = useState<string>(TRAILER);
  const { state, copy } = useCopy();
  const url = useRef<HTMLElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [sheet] = useState(canShare);
  const floating = useFloating(grid);

  const song = pick === TRAILER ? null : songById(pick);
  const title = song ? song.title : T.trailerTitle;
  const link = shareUrl(song?.id);
  const text = song ? T.shareText(song.title) : T.trailerShareText;

  const share = async () => {
    try {
      await navigator.share({ title, text, url: link });
    } catch {
      /* the visitor closed the sheet */
    }
  };
  const copyLink = async () => {
    if (!(await copy(link))) selectText(url.current);
  };

  return (
    <div className="nw-share">
      <fieldset className="nw-picks">
        <legend className="nw-tool-label">{T.pickLabel}</legend>
        <p className="nw-hint">{T.pickHint}</p>
        <div ref={grid} className="nw-pick-grid">
          <Pick value={TRAILER} checked={pick === TRAILER} onPick={setPick} poster={trailer.still.landscape}
            says={T.trailerSays} title={T.trailerTitle} length={T.trailerLength} />
          {SHARE_PICKS.map((p) => {
            const s = songById(p.song);
            if (!s) return null;
            return (
              <Pick key={p.song} value={p.song} checked={pick === p.song} onPick={setPick} poster={preview(p.song).poster}
                says={p.says} title={s.title} length={songLength(p.song)} />
            );
          })}
        </div>
      </fieldset>

      <div className={'nw-sendbar' + (floating ? ' is-floating' : '')}>
        <div className="nw-sendrow">
          <p className="nw-sending">{T.sending(title)}</p>
          <div className="nw-tool-actions">
            {sheet && <Button onClick={share}>{T.share}</Button>}
            <Button look={sheet ? 'ghost' : 'primary'} onClick={copyLink}>{T.copy}</Button>
            {song
              ? <a className="nw-quiet" href={`#/song/${song.id}/show`}>{T.watchFirst}</a>
              : <button type="button" className="nw-quiet" onClick={onTrailer}>{T.watchFirst}</button>}
          </div>
        </div>
        <p className="nw-url"><code ref={url}>{link}</code></p>
        <p className="nw-status" role="status" aria-live="polite">{state === 'copied' ? T.copied : state === 'failed' ? T.failed : ''}</p>
      </div>
    </div>
  );
}

function Pick({ value, checked, onPick, poster, says, title, length }: {
  value: string; checked: boolean; onPick: (v: string) => void; poster: string; says: string; title: string; length: string;
}) {
  return (
    <label className="nw-pick">
      <input type="radio" name="nw-pick" value={value} checked={checked} onChange={() => onPick(value)} />
      <span className="nw-pick-film" aria-hidden="true">
        <img src={poster} alt="" loading="lazy" decoding="async" />
      </span>
      <span className="nw-pick-text">
        <span className="nw-pick-says">“{says}”</span>
        <span className="nw-pick-song">{title} <span className="nw-pick-len">{length}</span></span>
      </span>
    </label>
  );
}

/**
 * The send bar floats at the bottom of the screen only while the picker is well in view (its top above the
 * middle of the screen, its end not yet reached), so it never covers picks you haven't seen yet.
 */
function useFloating(grid: React.RefObject<HTMLElement | null>) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = grid.current;
    const scroller = el?.closest('.k-page');
    if (!el || !scroller) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), h = innerHeight;
      setOn(r.top < h * 0.55 && r.bottom > h - 40);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(raf); scroller.removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); };
  }, [grid]);
  return on;
}
