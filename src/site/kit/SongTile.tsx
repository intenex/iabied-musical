import { useEffect, useRef, useState } from 'react';
import type { Song } from '../../content/catalog.ts';
import { lowBandwidth, preview } from '../home/media.ts';
import { songLength } from '../home/programme.ts';
import { SITE } from '../copy/site.ts';
import { hookLine } from './hook.ts';
import { PlayIcon } from './parts.tsx';

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;


/** One song as a live tile: its film plays silently while it's on screen (a still under reduced motion).
 * `feature` spans the whole row with a larger title. `seen`, when given, is the label of an amber mark on the
 * film (the Songs page marks the songs this visitor has watched). Words: the catalog (title, genre, hook, logline).
 * Its poster loads only as the tile comes near the screen (a video's poster can't be lazy by itself), so a page of
 * tiles costs nothing below the fold until the reader scrolls toward it. */
export function SongTile({ song, feature = false, watchLabel, seen }: { song: Song; feature?: boolean; watchLabel?: string; seen?: string }) {
  const li = useRef<HTMLLIElement>(null), v = useRef<HTMLVideoElement>(null);
  // (the larger cut once the tile is wider than the small one on this screen: a feature spans the row)
  const [large] = useState(() => !lowBandwidth() && (feature ? innerWidth * 0.8 : Math.max(420, innerWidth * 0.35)) * devicePixelRatio > 700);
  const media = preview(song.id, large);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = li.current;
    if (!el) return;
    // a screen and a half ahead of the reader, either way
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: '150% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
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
      <a className="k-tile-link" href={`/song/${song.id}`}>
        <span className="k-tile-film">
          <video ref={v} muted loop playsInline preload="none" poster={near ? media.poster : undefined} aria-hidden="true" tabIndex={-1} />
          {seen && <span className="k-tile-seen">{seen}</span>}
          <span className="k-tile-play" aria-hidden="true">
            <PlayIcon size={14} />
            {watchLabel ?? SITE.watch}
          </span>
        </span>
        <span className="k-tile-text">
          <span className="k-tile-meta"><span className="k-tile-n">{song.n}</span>{song.genre}<span className="k-tile-len">{songLength(song.id)}</span></span>
          <span className="k-tile-title">{song.title}</span>
          <span className="k-tile-hook">{SITE.quote(hookLine(song.hook))}</span>
          <span className="k-tile-line">{song.logline}</span>
        </span>
      </a>
    </li>
  );
}
