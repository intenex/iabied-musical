import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { SONGS } from '../content/catalog.ts';
import type { SideQuestion } from '../show/types.ts';
import { CARDS } from './copy/show.ts';
import { SITE } from './copy/site.ts';
import { INTERMISSION_CLOCK, SCENES } from './kit/night.ts';
import { AFTER_CARD_S, fmt, type ItemInfo } from './ShowData.tsx';

/**
 * The show's cards: the title card (a scene's music-only stretch, or the timed card when its voice can't load),
 * the intermission, the play-along card after a scene, and the overlays (resume, tap to play, the end). All on
 * night stock, all calm.
 */

export type CardVariant = 'overture' | 'scene' | 'curtain' | 'side' | 'song';

/** a hairline that fills while a card counts down */
function Fuse({ progress }: { progress: number }) {
  return (
    <div className="card-fuse" aria-hidden>
      <i style={{ transform: `scaleX(${Math.max(0, Math.min(1, progress))})` }} />
    </div>
  );
}

function Typeset({ text, delay = 0.15, step = 0.03 }: { text: string; delay?: number; step?: number }) {
  return (
    <>
      {text.split('').map((ch, i) => (
        <span className="ch" key={i} style={{ animationDelay: `${delay + i * step}s` }}>
          {ch === ' ' ? ' ' : ch}
        </span>
      ))}
    </>
  );
}

export function TitleCard({ variant, info, next, progress }: { variant: CardVariant; info: ItemInfo; next?: ItemInfo; progress: number }) {
  if (variant === 'overture') {
    return (
      <div className="tcard overture">
        <div className="tcard-k">{CARDS.overtureKicker}</div>
        <h1 className="tcard-show">
          <span className="ln">
            <Typeset text={CARDS.overtureTitle[0]} />
          </span>
          <span className="ln">
            <Typeset text={CARDS.overtureTitle[1]} delay={0.75} />
          </span>
        </h1>
        <div className="tcard-sub">{CARDS.overture}</div>
        <div className="tcard-credit">{CARDS.credit}</div>
        <Fuse progress={progress} />
      </div>
    );
  }
  if (variant === 'curtain') {
    return (
      <div className="tcard">
        <div className="tcard-k">{CARDS.finale}</div>
        <h2 className="tcard-t">
          <Typeset text={CARDS.curtain} />
        </h2>
        <div className="tcard-note">{CARDS.thanks}</div>
        <Fuse progress={progress} />
      </div>
    );
  }
  return (
    <div className="tcard">
      <div className="tcard-k">{info.kicker}</div>
      <h2 className="tcard-t">
        <Typeset text={info.title} />
      </h2>
      {info.clock && <div className="tcard-clock">{SITE.clock(info.clock)}</div>}
      {next && next.title && (
        <div className="tcard-next">
          <span>{CARDS.next}</span> {next.kicker.split(' · ')[0]} · {next.title}
        </div>
      )}
      <Fuse progress={progress} />
    </div>
  );
}

export function IntermissionCard({
  mode,
  next,
  progress,
  onContinue,
  onLobby,
}: {
  mode: 'watch' | 'play';
  next?: ItemInfo;
  progress: number;
  onContinue: () => void;
  onLobby: (to: 'chapters' | 'map' | 'songs') => void;
}) {
  return (
    <div className="tcard intermission">
      <div className="tcard-k">{CARDS.intermissionKicker(SITE.clock(INTERMISSION_CLOCK))}</div>
      <h2 className="tcard-t big">
        <Typeset text={CARDS.intermission} step={0.045} />
      </h2>
      <div className="tcard-note">{CARDS.intermissionNote}</div>
      <div className="tcard-next">
        <span>{CARDS.intermissionNext}</span> <em>{SONGS.find((s) => s.act === 'act2')?.title ?? next?.title}</em>
      </div>
      {mode === 'play' ? (
        <div className="lobby">
          <button className="k-btn k-btn-primary" onClick={onContinue}>
            {CARDS.continueAct2}
          </button>
          <div className="lobby-links">
            <button onClick={() => onLobby('chapters')}>{CARDS.lobbyProgramme}</button>
            <button onClick={() => onLobby('map')}>{CARDS.lobbyMap}</button>
            <button onClick={() => onLobby('songs')}>{CARDS.lobbySongs}</button>
          </div>
        </div>
      ) : (
        <Fuse progress={progress} />
      )}
    </div>
  );
}

/** play along: after a scene, its side questions (or move on); moves on by itself after a while */
export function AfterCard({ sides, nextLabel, onAsk, onNext }: { sides: SideQuestion[]; nextLabel: string; onAsk: (id: string) => void; onNext: () => void }) {
  const [left, setLeft] = useState(AFTER_CARD_S);
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold) return;
    const t0 = performance.now();
    const start = left;
    const iv = setInterval(() => {
      const l = start - (performance.now() - t0) / 1000;
      setLeft(l);
      if (l <= 0) {
        clearInterval(iv);
        onNext();
      }
    }, 100);
    return () => clearInterval(iv);
  }, [hold]);
  return (
    <div className="after" onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)} onFocus={() => setHold(true)}>
      <div className="after-card" onClick={(e) => e.stopPropagation()}>
        <div className="after-k">{CARDS.afterKicker}</div>
        <h3>
          {CARDS.afterTitle[0]}<em>{CARDS.afterTitle[1]}</em>{CARDS.afterTitle[2]}
        </h3>
        <div className="after-sides">
          {sides.map((s) => (
            <button key={s.id} className="side-chip big" onClick={() => onAsk(s.id)}>
              <span className="q">{CARDS.ask}</span> {s.label}
            </button>
          ))}
        </div>
        <button className="after-next" onClick={onNext} style={{ '--left': Math.max(0, left / AFTER_CARD_S) } as CSSProperties}>
          {nextLabel} <span>▸</span>
          <i aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** play along: the last seconds of a scene offer its side questions. Somebody may still be speaking: the show gets the
    questions' height as --ask, and the subtitles step up by that much (show.css, .subs) */
export function SideChips({ sides, onAsk, lift }: { sides: SideQuestion[]; onAsk: (id: string) => void; lift: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current, show = el?.parentElement;
    if (!el || !show) return;
    const measure = () => show.style.setProperty('--ask', `${el.offsetHeight + 14}px`);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => { watch.disconnect(); show.style.removeProperty('--ask'); };
  }, []);
  return (
    <div ref={box} className={'side-chips' + (lift ? ' lift' : '')} onClick={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <span className="side-k">{CARDS.ask}</span>
      {sides.map((s) => (
        <button key={s.id} className="side-chip" onClick={() => onAsk(s.id)}>
          {s.label}
        </button>
      ))}
    </div>
  );
}

export function ResumeCard({ info, t, onResume, onRestart }: { info: ItemInfo; t: number; onResume: () => void; onRestart: () => void }) {
  return (
    <div className="ov" onClick={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <div className="ov-card">
        <div className="ov-k">{CARDS.resumeKicker}</div>
        <h3>
          {CARDS.resumeTitle[0]}<em>{CARDS.resumeTitle[1]}</em>
        </h3>
        <div className="ov-where">
          <span className="mono-k">{info.kicker}</span>
          <span className="ov-title">{info.title}</span>
          {t > 1 && <span className="mono-k">{CARDS.resumeAt(fmt(t))}</span>}
        </div>
        <div className="ov-row">
          <button className="k-btn k-btn-primary" onClick={onResume} autoFocus>
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5 3.5v13l11-6.5z" fill="currentColor" /></svg>
            {CARDS.resumeGo}
          </button>
          <button className="k-btn k-btn-ghost" onClick={onRestart}>
            {CARDS.resumeRestart}
          </button>
        </div>
      </div>
    </div>
  );
}

export function BlockedCard({ info, onPlay }: { info: ItemInfo; onPlay: () => void }) {
  return (
    <button
      className="ov tap"
      onClick={(e) => {
        e.stopPropagation();
        onPlay();
      }}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <span className="tap-ring">
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
        </svg>
      </span>
      <span className="tap-k">{info.kicker}</span>
      <span className="tap-t">{info.title}</span>
      <span className="tap-hint">{CARDS.tap}</span>
    </button>
  );
}

export function EndCard({ onAgain, onNow, onFinale }: { onAgain: () => void; onNow: () => void; onFinale: () => void }) {
  return (
    <div className="ov end" onClick={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <div className="ov-card">
        <div className="ov-k">{CARDS.endKicker(SITE.clock(SCENES['book-20'].clock))}</div>
        <h3>
          {CARDS.endTitle[0]}<em>{CARDS.endTitle[1]}</em>
        </h3>
        <p className="ov-p">{CARDS.endLine}</p>
        <div className="ov-row">
          <button className="k-btn k-btn-primary" onClick={onNow} autoFocus>
            {CARDS.endNow}
          </button>
          <button className="k-btn k-btn-ghost" onClick={onFinale}>
            {CARDS.endFinale}
          </button>
          <button className="k-btn k-btn-ghost" onClick={onAgain}>
            {CARDS.endAgain}
          </button>
        </div>
      </div>
    </div>
  );
}
