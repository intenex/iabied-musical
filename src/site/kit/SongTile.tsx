import { useEffect, useRef, useState } from 'react';
import type { Song } from '../../content/catalog.ts';
import { lowBandwidth, preview } from '../home/media.ts';
import { songLength } from '../home/programme.ts';
import { PlayIcon } from './parts.tsx';

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A song's hook as a pull-quote: without the stage directions in brackets. */
export const hookLine = (hook: string) => hook.replace(/\s*\([^)]*\)/g, '').replace(/\s+([.,!?])/g, '$1').trim();

/** One song as a live tile: its film plays silently while it's on screen (a still under reduced motion).
 * `feature` spans the whole row with a larger title. `seen`, when given, is the label of an amber mark on the
 * film (the Songs page marks the songs this visitor has watched). Words: the catalog (title, genre, hook, logline). */
export function SongTile({ song, feature = false, watchLabel = 'Watch', seen }: { song: Song; feature?: boolean; watchLabel?: string; seen?: string }) {
  const li = useRef<HTMLLIElement>(null), v = useRef<HTMLVideoElement>(null);
  const [large] = useState(() => !lowBandwidth() && (feature ? 600 : 420) * devicePixelRatio > 700);
  const media = preview(song.id, large);
  useEffect(() => {
    const el = li.current, vid = v.current;
    if (!el || !vid || reducedMotion()) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && e.intersectionRatio > 0.45) { if (!vid.src) vid.src = media.video; void vid.play().catch(() => {}); }
      else vid.pause();
    }, { threshold: [0, 0.45, 0.8] });
    io.observe(el);
    return () => io.disconnect();
  }, [media.video]);
  return (
    <li ref={li} className={`k-tile${feature ? ' k-tile-feature' : ''}`}>
      <a className="k-tile-link" href={`#/song/${song.id}/show`}>
        <span className="k-tile-film">
          <video ref={v} muted loop playsInline preload="none" poster={media.poster} aria-hidden="true" tabIndex={-1} />
          {seen && <span className="k-tile-seen">{seen}</span>}
          <span className="k-tile-play" aria-hidden="true">
            <PlayIcon size={14} />
            {watchLabel}
          </span>
        </span>
        <span className="k-tile-text">
          <span className="k-tile-meta"><span className="k-tile-n">{song.n}</span>{song.genre}<span className="k-tile-len">{songLength(song.id)}</span></span>
          <span className="k-tile-title">{song.title}</span>
          <span className="k-tile-hook">“{hookLine(song.hook)}”</span>
          <span className="k-tile-line">{song.logline}</span>
        </span>
      </a>
    </li>
  );
}
