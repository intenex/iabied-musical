export type PreviewIntent = 'auto' | 'play' | 'pause';
export type PreviewEnvironment = {
  inView: boolean;
  documentVisible: boolean;
  reducedMotion: boolean;
  intent: PreviewIntent;
};

/** Loading and motion share one gate. An explicit play is the only override
 * for reduced motion; neither a scroll nor a visibility event erases Pause. */
export function musicalPreviewPolicy(state: PreviewEnvironment) {
  const motionAllowed = !state.reducedMotion || state.intent === 'play';
  const eligible = state.inView && state.documentVisible && motionAllowed;
  return { motionAllowed, mayAttachSource: eligible && state.intent !== 'pause', shouldPlay: eligible && state.intent !== 'pause' };
}

/** A new OS preference receives a fresh poster-first choice. A user's Pause
 * remains authoritative when either the OS or page visibility changes. */
export function previewIntentAfterMotionChange(intent: PreviewIntent): PreviewIntent {
  return intent === 'pause' ? 'pause' : 'auto';
}

export type PreviewMedia = {
  attachSource(): void;
  detachSource(): void;
  play(): void;
  pause(): void;
};

/** One imperative media owner, usable by the component and tested without a
 * browser. Offscreen pauses retain the current frame; motion disallowance
 * restores the poster. No event may resume a user-paused preview. */
export function createMusicalPreviewLifecycle(media: PreviewMedia) {
  let attached = false, running = false, disposed = false;
  return {
    update(state: PreviewEnvironment, retry = false) {
      if (disposed) return;
      const policy = musicalPreviewPolicy(state);
      if (!policy.shouldPlay) {
        if (running) media.pause();
        running = false;
        if (!policy.motionAllowed && attached) { media.detachSource(); attached = false; }
        return;
      }
      if (!attached) { media.attachSource(); attached = true; }
      if (!running || retry) { running = true; media.play(); }
    },
    suspend() {
      if (disposed) return;
      media.pause();
      if (attached) media.detachSource();
      attached = false; running = false;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      media.pause();
      if (attached) media.detachSource();
      attached = false; running = false;
    },
  };
}

type TrailerVisibility = Pick<PreviewEnvironment, 'inView' | 'documentVisible'>;

/** Audible media has a deliberately different boundary: environment events
 * can only pause. Returning to the page must leave native Play to the user. */
export function createMusicalTrailerBoundary(media: Pick<PreviewMedia, 'pause'>) {
  let active = false, eligible = false, disposed = false;
  return {
    enter(state: TrailerVisibility) {
      if (disposed) return false;
      active = true; eligible = state.inView && state.documentVisible;
      return eligible;
    },
    update(state: TrailerVisibility) {
      if (disposed) return;
      const next = state.inView && state.documentVisible;
      if (active && eligible && !next) media.pause();
      eligible = next;
    },
    allowNativePlay() {
      if (disposed || !active || !eligible) { media.pause(); return false; }
      return true;
    },
    leave() { if (!disposed && active) media.pause(); active = false; },
    dispose() { if (disposed) return; disposed = true; active = false; media.pause(); },
  };
}

/** A play rejection from a retired source/mode must not mutate the current
 * UI. Each real request supersedes earlier requests; unmount closes all. */
export function createMusicalMediaRequestScope() {
  let revision = 0, disposed = false;
  return {
    begin() { const current = ++revision; return () => !disposed && revision === current; },
    invalidate() { revision++; },
    dispose() { disposed = true; revision++; },
  };
}
