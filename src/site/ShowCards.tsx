import { useEffect, useState, type CSSProperties } from 'react';
import { ACTS } from '../content/catalog.ts';
import type { SideQuestion } from '../show/types.ts';
import { AFTER_CARD_S, fmt, type ItemInfo } from './ShowData.tsx';

/**
 * The show's cards: title cards for scenes that aren't voiced yet, the
 * intermission, the play-along card after a scene, and the overlays
 * (resume, tap to play, the end). All on night stock, all calm.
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

export function TitleCard({ variant, info, next, progress, voiced }: { variant: CardVariant; info: ItemInfo; next?: ItemInfo; progress: number; voiced?: boolean }) {
  if (variant === 'overture') {
    return (
      <div className="tcard overture">
        <div className="tcard-k">The Interactive Musical</div>
        <h1 className="tcard-show">
          <span className="ln">
            <Typeset text="If anyone builds it," />
          </span>
          <span className="ln">
            <Typeset text="everyone dies" delay={0.75} />
          </span>
        </h1>
        <div className="tcard-sub">Overture</div>
        <div className="tcard-credit">
          Based on the book by Eliezer Yudkowsky &amp; Nate Soares
        </div>
        <Fuse progress={progress} />
      </div>
    );
  }
  if (variant === 'curtain') {
    return (
      <div className="tcard">
        <div className="tcard-k">Finale</div>
        <h2 className="tcard-t">
          <Typeset text="Curtain Call" />
        </h2>
        <div className="tcard-note">Thank you for watching.</div>
        <Fuse progress={progress} />
      </div>
    );
  }
  const note =
    variant === 'song' ? 'This number’s film is still in production.' : variant === 'side' ? 'This question isn’t voiced yet. Back to the scene.' : 'This scene is still in rehearsal.';
  return (
    <div className="tcard">
      <div className="tcard-k">{info.kicker}</div>
      <h2 className="tcard-t">
        <Typeset text={info.title} />
      </h2>
      {info.clock && <div className="tcard-clock">{info.clock}</div>}
      {!voiced && <div className="tcard-note">{note}</div>}
      {next && next.title && (
        <div className="tcard-next">
          <span>Next</span> {next.kicker.split(' · ')[0]} · {next.title}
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
      <div className="tcard-k">End of {ACTS.act1}</div>
      <h2 className="tcard-t big">
        <Typeset text="Intermission" step={0.045} />
      </h2>
      <div className="tcard-note">Stretch. Refill the ice. The story picks up at the kitchen table.</div>
      <div className="tcard-next">
        <span>Up next</span> {ACTS.act2}
        {next?.title ? ` · ${next.title}` : ''}
      </div>
      {mode === 'play' ? (
        <div className="lobby">
          <button className="lobby-go" onClick={onContinue}>
            Continue to Act II <span>▸</span>
          </button>
          <div className="lobby-links">
            <button onClick={() => onLobby('chapters')}>The program</button>
            <button onClick={() => onLobby('map')}>The map of the argument</button>
            <button onClick={() => onLobby('songs')}>Replay a song</button>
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
        <div className="after-k">Before the song</div>
        <h3>
          Want to <em>ask</em> something?
        </h3>
        <div className="after-sides">
          {sides.map((s) => (
            <button key={s.id} className="side-chip big" onClick={() => onAsk(s.id)}>
              <span className="q">Ask</span> {s.label}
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

/** play along: the last seconds of a scene offer its side questions */
export function SideChips({ sides, onAsk, lift }: { sides: SideQuestion[]; onAsk: (id: string) => void; lift: boolean }) {
  return (
    <div className={'side-chips' + (lift ? ' lift' : '')} onClick={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <span className="side-k">Ask</span>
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
        <div className="ov-k">Welcome back</div>
        <h3>
          You were <em>here.</em>
        </h3>
        <div className="ov-where">
          <span className="mono-k">{info.kicker}</span>
          <span className="ov-title">{info.title}</span>
          {t > 1 && <span className="mono-k">at {fmt(t)}</span>}
        </div>
        <div className="ov-row">
          <button className="ov-go" onClick={onResume} autoFocus>
            ▶ Resume
          </button>
          <button className="ov-alt" onClick={onRestart}>
            Start from the overture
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
      <span className="tap-hint">Tap to play</span>
    </button>
  );
}

export function EndCard({ onAgain, onAct, onMap }: { onAgain: () => void; onAct: () => void; onMap: () => void }) {
  return (
    <div className="ov end" onClick={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <div className="ov-card">
        <div className="ov-k">The end</div>
        <h3>
          May we be <em>wrong.</em>
        </h3>
        <p className="ov-p">That’s the authors’ own closing hope. If even a quarter of the show rang true, there’s something calm, lawful and specific you can do.</p>
        <div className="ov-row">
          <button className="ov-go" onClick={onAct}>
            What you can do ▸
          </button>
          <button className="ov-alt" onClick={onMap}>
            The map of the argument
          </button>
          <button className="ov-alt" onClick={onAgain}>
            Watch again
          </button>
        </div>
      </div>
    </div>
  );
}
