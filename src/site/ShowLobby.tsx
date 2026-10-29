import { useEffect, useState, type CSSProperties } from 'react';
import { SONGS } from '../content/catalog.ts';
import { LOBBY, MODES, STRIP } from './copy/show.ts';
import { SITE } from './copy/site.ts';
import { HeroLoop } from './kit/HeroLoop.tsx';
import { HOUR_MARKS, INTERMISSION_CLOCK, nightPos, SHOW_MINUTES, SKY_GRADIENT, SONG_HOURS } from './kit/night.ts';
import { Button, PlayIcon } from './kit/parts.tsx';
import { indexOfItem } from './ShowData.tsx';
import type { Mode } from './ShowSlot.tsx';
import { useWatched } from './state.ts';

const useWide = () => {
  const q = '(min-width: 761px)';
  const [wide, setWide] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
};

/**
 * The Show's lobby (/show before the first play): the silent hero film under a marquee, what the night
 * holds, Take your seat (or Resume where you left off), the plain choice of how to watch, and the night
 * strip: the running order from midnight to dawn, which draws itself once as the page opens.
 * Words: copy/show.ts. The overture is already loading underneath, so the seat starts it at once.
 */
export function ShowLobby(p: {
  mode: Mode;
  onMode: (m: Mode) => void;
  /** a saved place in the show: what it is, its story hour, its running-order index */
  place: { what: string; clock: string; idx: number } | null;
  onTake: () => void;
  onRestart: () => void;
  onChapters: () => void;
  onPick: (idx: number) => void;
}) {
  const facts = LOBBY.facts(SONGS.length, SHOW_MINUTES);
  return (
    <section className="house" aria-labelledby="lobby-title">
      <HeroLoop paused={false} className="lobby-film" />
      <div className="lobby-main">
        <p className="k-kicker lobby-k">{LOBBY.kicker}</p>
        <h1 id="lobby-title" className="lobby-title">
          {LOBBY.title.map((l) => <span key={l}>{l}</span>)}
        </h1>
        <p className="lobby-form">{LOBBY.form}</p>
        <p className="lobby-facts">{facts}</p>
        <div className="lobby-actions">
          {p.place ? (
            <>
              <Button onClick={p.onTake}>
                <PlayIcon />{LOBBY.resume(p.place.what)}<span className="k-btn-time">{SITE.clock(p.place.clock)}</span>
              </Button>
              <Button look="ghost" onClick={p.onRestart}>{LOBBY.restart}</Button>
            </>
          ) : (
            <Button onClick={p.onTake}><PlayIcon />{LOBBY.take}</Button>
          )}
          <Button look="ghost" onClick={p.onChapters}>{LOBBY.fromSong}</Button>
        </div>
        <fieldset className="lobby-mode">
          <legend>{LOBBY.modeLegend}</legend>
          {(['watch', 'play'] as Mode[]).map((m) => (
            <label key={m} className={p.mode === m ? 'on' : ''}>
              <input type="radio" name="lobby-mode" value={m} checked={p.mode === m} onChange={() => p.onMode(m)} />
              <span className="lobby-mode-t">{MODES[m].label}</span>
              <span className="lobby-mode-d">{MODES[m].line}</span>
            </label>
          ))}
        </fieldset>
      </div>
      <NightStrip here={p.place ? p.place.clock : null} onPick={p.onPick} />
    </section>
  );
}

/** The running order as one band of night: the songs at their story hours, the acts, the intermission, the hours. */
function NightStrip({ here, onPick }: { here: string | null; onPick: (idx: number) => void }) {
  const wide = useWide();
  const watched = useWatched();
  const acts: { act: string; from: number; to: number }[] = [];
  SONG_HOURS.forEach(({ song, pos }) => {
    const last = acts[acts.length - 1];
    if (last && last.act === song.act) last.to = pos;
    else acts.push({ act: song.act, from: acts.length ? pos : 0, to: pos });
  });
  acts.forEach((a, i) => { if (acts[i + 1]) a.to = acts[i + 1].from; else a.to = 1; });
  const pause = nightPos(INTERMISSION_CLOCK);
  return (
    <div className="night" role="group" aria-label={STRIP.label}>
      <div className="night-acts" aria-hidden="true">
        {acts.map((a) => {
          const edge = a.act === 'overture' ? 'start' : a.act === 'finale' ? 'end' : 'mid';
          const label = wide ? STRIP.acts[a.act] : STRIP.actsShort[a.act];
          if (!label) return null;
          const at = edge === 'start' ? 0 : edge === 'end' ? 1 : (a.from + a.to) / 2;
          return <span key={a.act} className={`night-act ${edge}`} style={{ '--x': at } as CSSProperties}>{label}</span>;
        })}
        {wide && <span className="night-int" style={{ '--x': pause } as CSSProperties}>{STRIP.intermission}</span>}
      </div>
      <div className="night-track">
        <div className="night-band" style={{ backgroundImage: SKY_GRADIENT }} />
        <span className="night-pause" style={{ '--x': pause } as CSSProperties} aria-hidden="true" />
        <span className="night-sun" aria-hidden="true" />
        {here && <span className="night-here" style={{ '--x': nightPos(here) } as CSSProperties} title={STRIP.here} aria-hidden="true" />}
        {SONG_HOURS.map(({ song, clock, pos }) => {
          const seen = watched.has(song.id);
          const style = { '--x': pos } as CSSProperties;
          const label = STRIP.tick(song.n, song.title, SITE.clock(clock), seen);
          return wide ? (
            <button key={song.id} className={'night-tick' + (seen ? ' seen' : '') + (pos < 0.1 ? ' l' : pos > 0.9 ? ' r' : '')} style={style} aria-label={label} data-tip={`${song.n} · ${song.title} · ${SITE.clock(clock)}`}
              onClick={() => onPick(indexOfItem(song.id) - 1)}>
              <b>{song.n}</b><i />
            </button>
          ) : (
            <span key={song.id} className={'night-tick' + (seen ? ' seen' : '')} style={style} aria-hidden="true"><i /></span>
          );
        })}
      </div>
      <div className="night-hours" aria-hidden="true">
        {HOUR_MARKS.map((h, i) => (
          <span key={h.label} className={i % 2 ? 'odd' : ''} style={{ '--x': h.pos } as CSSProperties}>{SITE.clock(h.label)}</span>
        ))}
      </div>
      {watched.size > 0 && <p className="night-legend">{STRIP.seen}</p>}
    </div>
  );
}
