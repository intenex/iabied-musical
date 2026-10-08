import type { CSSProperties } from 'react';
import type { SceneTiming, TimedDialogue } from '../show/types.ts';
import { clockLabel, clockMinutes, cueAt, isMachine, speakerName, SPEAKER_TONE, wordsAt, type ItemInfo } from './ShowData.tsx';

/**
 * The radio play: a voiced scene with no film yet, staged on the site's night
 * stock. The slate gives the scene and its kitchen clock (which runs with the
 * scene); the dialogue reads along word by word, like the songs' lyrics:
 * unspoken words dim, the spoken word lit, spoken words settled.
 */
export function RadioView({ timing, info, t, cc, speaking }: { timing: SceneTiming; info: ItemInfo; t: number; cc: boolean; speaking: boolean }) {
  const cue = cueAt(timing, t);
  const start = clockMinutes(info.clock);
  const now = start == null ? null : start + t / 60;
  // the window light: night blue until about 1 a.m., dawn by six
  const hours = now == null ? 0 : ((now / 60 + 12) % 24) - 12; // -12..12 around midnight
  const warm = Math.min(1, Math.max(0, (hours - 1) / 5));
  return (
    <div className="rp" style={{ '--warm': warm } as CSSProperties}>
      <div className="rp-window" aria-hidden />
      <header className="rp-slate">
        {now != null && <ClockFace minutes={now} />}
        <div className="rp-slug">
          {info.set ? `The ${info.set.split('-')[0]}` : 'Radio play'}
          {now != null && (
            <>
              <span className="sep" /> {clockLabel(now)}
            </>
          )}
        </div>
        <h2 className="rp-title">{info.title}</h2>
        <div className="rp-kicker">{info.kicker}</div>
      </header>
      <div className={'rp-stage' + (cc ? '' : ' nocc')} aria-live="off">
        {cue.dir && cc && (
          <p key={`d${cue.dir.src}`} className="rp-dir">
            {cue.dir.text}
          </p>
        )}
        {cue.prev && cc && <Line key={`l${cue.prev.i}`} line={cue.prev} t={t} past />}
        {cue.cur && <Line key={`l${cue.cur.i}`} line={cue.cur} t={t} hideText={!cc} speaking={speaking} />}
      </div>
    </div>
  );
}

function Line({ line, t, past, hideText, speaking }: { line: TimedDialogue; t: number; past?: boolean; hideText?: boolean; speaking?: boolean }) {
  const words = wordsAt(line, t);
  const live = !past && speaking && words.some((w) => w.state === 'now');
  const tone = SPEAKER_TONE[line.speaker] ?? 'var(--night-ink)';
  return (
    <div className={'rp-line' + (past ? ' past' : ' cur') + (isMachine(line.speaker) ? ' machine' : '') + (live ? ' live' : '')} style={{ '--tone': tone } as CSSProperties}>
      <div className="rp-who">
        <span className="dot" />
        {speakerName(line.speaker)}
        {!past && line.tags.length > 0 && <i>{line.tags.join(', ')}</i>}
      </div>
      {!hideText && (
        <p className="rp-text">
          {words.map((w, k) => (
            <span key={k}>
              <span className={'w ' + w.state + (w.em ? ' em' : '')} style={w.state === 'now' ? ({ '--p': `${(w.p * 100).toFixed(1)}%` } as CSSProperties) : undefined}>
                {w.text}
              </span>
              {k < words.length - 1 ? ' ' : ''}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/** the kitchen clock, in hairline: it keeps time with the scene */
function ClockFace({ minutes }: { minutes: number }) {
  const m = minutes % 60;
  const h = (minutes / 60) % 12;
  const hand = (deg: number, len: number, w: number, cls: string) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return <line className={cls} x1={0} y1={0} x2={Math.cos(a) * len} y2={Math.sin(a) * len} strokeWidth={w} strokeLinecap="round" />;
  };
  return (
    <svg className="rp-clock" viewBox="-30 -30 60 60" aria-hidden>
      <circle r={27} className="rim" />
      {Array.from({ length: 12 }, (_, k) => {
        const a = (k / 12) * Math.PI * 2;
        const r0 = k % 3 === 0 ? 21 : 23.5;
        return <line key={k} className="tick" x1={Math.cos(a) * r0} y1={Math.sin(a) * r0} x2={Math.cos(a) * 25.5} y2={Math.sin(a) * 25.5} />;
      })}
      {hand(h * 30, 13, 2, 'hh')}
      {hand(m * 6, 20, 1.2, 'mh')}
      {hand((minutes * 60 * 6) % 360, 22, 0.6, 'sh')}
      <circle r={1.6} className="hub" />
    </svg>
  );
}

/** subtitles over a scene that has a rendered film (the film shows the room; this shows the words) */
export function Subtitles({ timing, t, lift }: { timing: SceneTiming; t: number; lift: boolean }) {
  const cue = cueAt(timing, t);
  if (!cue.cur) return null;
  const line = cue.cur;
  const words = wordsAt(line, t);
  return (
    <div className={'subs' + (lift ? ' lift' : '')}>
      <div key={line.i} className={'subs-line' + (isMachine(line.speaker) ? ' machine' : '')} style={{ '--tone': SPEAKER_TONE[line.speaker] ?? 'var(--night-ink)' } as CSSProperties}>
        <div className="subs-who">{speakerName(line.speaker)}</div>
        <p>
          {words.map((w, k) => (
            <span key={k}>
              <span className={'w ' + w.state + (w.em ? ' em' : '')} style={w.state === 'now' ? ({ '--p': `${(w.p * 100).toFixed(1)}%` } as CSSProperties) : undefined}>
                {w.text}
              </span>
              {k < words.length - 1 ? ' ' : ''}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
