import { useEffect, useRef } from 'react';
import { songById } from '../content/catalog.ts';
import type { SceneScript } from '../show/types.ts';
import { DRAWER, MODES } from './copy/show.ts';
import { ACT_COPY } from './home/programme.ts';
import { SCENES } from './kit/night.ts';
import type { Mode } from './ShowSlot.tsx';
import { fmt, GROUP_LABEL, groupOf, ORDER, pad2, sceneNumber, type Group } from './ShowData.tsx';
import { useWatched } from './state.ts';

/**
 * The program: every item of the show by act (scenes and songs), the current
 * one marked. Click to jump. Also holds the Watch | Play along switch.
 */
export function ShowChapters({
  open,
  current,
  scripts,
  mode,
  onMode,
  onPick,
  onClose,
}: {
  open: boolean;
  current: number;
  scripts: Map<string, SceneScript>;
  mode: Mode;
  onMode: (m: Mode) => void;
  onPick: (idx: number) => void;
  onClose: () => void;
}) {
  const watched = useWatched();
  // keyboard: the programme takes focus when it opens (on the current item, else its close button), so it can be
  // used at once, and gives it back to what opened it when it closes (Esc, the scrim, the close button)
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const el = panel.current;
    const id = requestAnimationFrame(() => el?.querySelector<HTMLElement>('.chap.cur, .chap-x')?.focus({ preventScroll: false }));
    return () => {
      cancelAnimationFrame(id);
      const at = document.activeElement;
      if (opener?.isConnected && (!at || at === document.body || el?.contains(at))) opener.focus({ preventScroll: true });
    };
  }, [open]);
  const groups: { g: Group; items: number[] }[] = [];
  ORDER.forEach((it, i) => {
    const g = groupOf(it);
    if (!groups.length || groups[groups.length - 1].g !== g) groups.push({ g, items: [] });
    groups[groups.length - 1].items.push(i);
  });
  return (
    <>
      <div className={'chap-scrim' + (open ? ' open' : '')} onClick={onClose} />
      <aside ref={panel} className={'chapters' + (open ? ' open' : '')} aria-hidden={!open} role="dialog" aria-labelledby="chap-title"
        onClick={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
        <div className="chap-head">
          <div>
            <div className="chap-k">{DRAWER.kicker}</div>
            <h3 id="chap-title">{DRAWER.title}</h3>
          </div>
          <button className="chap-x" onClick={onClose} aria-label={DRAWER.close}>
            ✕
          </button>
        </div>
        <div className="chap-mode">
          <ModeSwitch mode={mode} onMode={onMode} />
          <p>{MODES[mode].line}</p>
        </div>
        <div className="chap-list">
          {groups.map(({ g, items }, gi) => (
            <div key={gi} className="chap-group">
              <div className="chap-act">
                {GROUP_LABEL[g]}
                {g !== 'intermission' && <span>{ACT_COPY[g].line}</span>}
              </div>
              {items.map((i) => {
                const it = ORDER[i];
                const cur = i === current;
                if (it.kind === 'song') {
                  const s = songById(it.id);
                  return (
                    <button key={i} className={'chap song' + (cur ? ' cur' : '')} onClick={() => onPick(i)} aria-current={cur ? 'true' : undefined}>
                      <span className="cn">No. {pad2(s?.n ?? 0)}</span>
                      <span className="ct">{s?.title}</span>
                      <span className={'cw' + (watched.has(it.id) ? ' done' : '')} title={watched.has(it.id) ? DRAWER.seen : undefined}>
                        {watched.has(it.id) && <span className="k-sr">{DRAWER.seen}, </span>}
                        {s ? fmt(s.minutes * 60) : ''}
                      </span>
                    </button>
                  );
                }
                if (it.kind === 'break') {
                  return (
                    <button key={i} className={'chap brk' + (cur ? ' cur' : '')} onClick={() => onPick(i)} aria-current={cur ? 'true' : undefined}>
                      <span className="cn">—</span>
                      <span className="ct">Intermission</span>
                      <span className="cw" />
                    </button>
                  );
                }
                const sc = scripts.get(it.id);
                const n = sceneNumber(it.id);
                const label = sc?.meta.title || SCENES[it.id]?.title || it.title;
                const clock = sc?.meta.clock || SCENES[it.id]?.clock;
                return (
                  <button key={i} className={'chap scene' + (cur ? ' cur' : '')} onClick={() => onPick(i)} aria-current={cur ? 'true' : undefined}>
                    <span className="cn" aria-label={n === 0 || n === 20 ? undefined : `Scene ${n}`}>
                      <i />
                    </span>
                    <span className="ct">
                      {label}
                      {clock && <span className="cc">{clock}</span>}
                    </span>
                    <span className="cw" />
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </aside>
    </>
  );
}

export function ModeSwitch({ mode, onMode }: { mode: Mode; onMode: (m: Mode) => void }) {
  return (
    <div className="mode-switch" role="radiogroup" aria-label="Mode">
      <button role="radio" aria-checked={mode === 'watch'} className={mode === 'watch' ? 'on' : ''} onClick={() => onMode('watch')}>
        {MODES.watch.label}
      </button>
      <button role="radio" aria-checked={mode === 'play'} className={mode === 'play' ? 'on' : ''} onClick={() => onMode('play')}>
        {MODES.play.label}
      </button>
      <i className={'knob ' + mode} aria-hidden />
    </div>
  );
}
