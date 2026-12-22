import { loadFonts } from '../src/motion/fonts.ts';
import { Stage } from '../src/motion/stage.ts';
import { loadVideo, type LoadedVideo } from '../src/motion/video.ts';
import { VIDEOS } from '../src/videos/index.ts';
import { MODEL_MISSES } from '../src/cinema/kit/models.ts';
import { installTextAudit } from '../src/cinema/kit/fit.ts';
import { initFilmI18n } from '../src/cinema/kit/i18n.ts';

// Studio: live preview + scrubbing for development, and the deterministic
// render target for headless export (?mode=render&w=1920&h=1080).

const q = new URLSearchParams(location.search);
const mode = q.get('mode') ?? 'preview';
// ?qafit=1: report every piece of canvas text that overflows (render/qa-fit.ts; src/cinema/kit/fit.ts)
if (q.get('qafit')) installTextAudit();
const videoId = q.get('video') ?? 'grown-not-crafted';
const out = document.getElementById('out') as HTMLCanvasElement;
if (mode === 'render') document.body.classList.add('render');

declare global {
  interface Window {
    __ready: Promise<{ duration: number; errors?: string[] }>;
    __render: (t: number) => void | Promise<void>;
    __grab: (type?: string, quality?: number) => Promise<string>;
    __grabBytes: (type?: string, quality?: number) => Promise<Uint8Array>;
    /** Cinema films: the read-along's looks at t (tools/i18n/looks.ts exports them for lyrics drawn live) */
    __looks?: (t: number) => Promise<{ id: string; looks: [string, unknown][] }>;
    /** Cinema films: what the lyric layer reads besides the looks (the timed lines, section kinds, section modules) */
    /** Cinema films: every section error raised while frames rendered, with its time (src/cinema/song.ts) */
    __sectionErrors?: { t: number; id: string; phase: string; message: string }[];
    /** Cinema films: the error card the last frame drew, or null; a strict render refuses a frame with one (render/browser.ts) */
    __frameError?: () => string | null;
    __lens?: () => number[];
    __lyricData?: () => { lines: unknown[]; sections: { id: string; kind: string }[]; mods: string[]; W: number; H: number; portrait: boolean };
  }
}

/**
 * Resolves once the GPU has finished everything this WebGL context was asked to draw: a fence, polled from the
 * event loop, so neither the page nor Chrome's GPU process blocks while it waits. The Cinema pages' `__grab`
 * waits on it before reading the canvas; `__render` still returns as soon as the frame is queued.
 *
 * Why (2026-10-29, grown-3d at 3840x2160): a toBlob straight after a frame makes Chrome's readback wait for that
 * frame on the GPU, and macOS aborts GPU work that has kept something waiting for about 5 s (Console: "Caused GPU
 * Timeout Error (00000002:kIOGPUCommandBufferCallbackErrorTimeout)"), then drops the process's later work
 * ("Ignored (for causing prior/excessive GPU errors)"). Chrome reports neither: no GL error, no context loss. So a
 * frame with more than ~5 s of GPU work (Grown's raymarched creature with spp=3: 3-7 s at 1080p, 10-25 s at 4K)
 * came back as the previous frame or as pure black, and the page could hang after it. Waiting here first, on the
 * CPU side, leaves the readback nothing to wait for. Same pixels; only the timing changes.
 */
async function gpuDone(gl: WebGL2RenderingContext) {
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!sync) return;
  gl.flush();
  // a sync object's status only updates between tasks: poll on timers, 1 ms at first, backing off to 16 ms
  for (let ms = 1; gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost(); ms = Math.min(16, ms * 2)) {
    await new Promise((r) => setTimeout(r, ms));
  }
  gl.deleteSync(sync);
}

/** a Cinema page's `__grab`: the canvas as base64, read once the GPU has finished drawing it (gpuDone) */
function grabWhenDrawn(gl: WebGL2RenderingContext) {
  return async (type = 'image/png', quality = 0.95) => {
    await gpuDone(gl);
    return new Promise<string>((res) => out.toBlob((b) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result).split(',')[1]);
      fr.readAsDataURL(b!);
    }, type, quality));
  };
}

async function bootLab(name: string) {
  const { Cinema } = await import('../src/cinema/cinema.ts');
  const { LABS } = await import('../src/cinema/labs/index.ts');
  const lab = await LABS[name]();
  const cin = new Cinema(out, { preserve: true });
  const w = Number(q.get('w') ?? 1920);
  const h = Number(q.get('h') ?? 1080);
  out.style.width = w / devicePixelRatio + 'px';
  out.style.height = h / devicePixelRatio + 'px';
  cin.resize(w, h);
  await lab.setup(cin);
  window.__render = (t: number) => lab.frame(cin, t);
  window.__grab = grabWhenDrawn(cin.renderer.getContext() as WebGL2RenderingContext);
  if (mode !== 'render') {
    const t0 = performance.now();
    const loop = () => {
      lab.frame(cin, ((performance.now() - t0) / 1000) % lab.duration);
      requestAnimationFrame(loop);
    };
    loop();
  }
  return { duration: lab.duration };
}

async function bootCinema(def: import('../src/cinema/song.ts').CinemaVideoDef) {
  const { Cinema } = await import('../src/cinema/cinema.ts');
  const { loadCinemaVideo } = await import('../src/cinema/song.ts');
  const cin = new Cinema(out, { preserve: true });
  const w = Number(q.get('w') ?? 1920);
  const h = Number(q.get('h') ?? 1080);
  out.style.width = w / devicePixelRatio + 'px';
  out.style.height = h / devicePixelRatio + 'px';
  cin.resize(w, h);
  const lv = await loadCinemaVideo(def, cin);
  window.__looks = (t: number) => lv.looks(t);
  window.__sectionErrors = lv.sectionErrors;
  window.__frameError = lv.frameError;
  window.__lens = () => cin.taken;
  window.__lyricData = () => ({
    lines: lv.clock.lines,
    sections: def.score.sections.map((s) => ({ id: s.id, kind: s.kind })),
    mods: [...lv.mods.keys()],
    W: cin.W,
    H: cin.H,
    portrait: cin.portrait,
  });
  const spp = q.get('samples');
  // ?qafit=1 also checks 3D type printed on plates (src/cinema/kit/audit3d.ts)
  const audit3d = q.get('qafit') ? (await import('../src/cinema/kit/audit3d.ts')).audit3dText : null;
  window.__render = async (t: number) => {
    if (spp) (def as { samples?: number }).samples = Number(spp);
    await lv.frame(t);
    audit3d?.(cin.scene);
  };
  window.__grab = grabWhenDrawn(cin.renderer.getContext() as WebGL2RenderingContext);
  if (mode !== 'render') {
    const audio = new Audio(def.audio.src);
    let t = Number(q.get('t') ?? 0);
    audio.currentTime = t;
    addEventListener('click', () => (audio.paused ? audio.play() : audio.pause()));
    const loop = () => {
      if (!audio.paused) t = audio.currentTime;
      lv.frame(t);
      requestAnimationFrame(loop);
    };
    loop();
  }
  const errors = [...lv.mods].filter(([, m]) => m.error).map(([id, m]) => `${id}: ${m.error}`);
  // a section that fell back to a placeholder because a real model was missing
  for (const id of MODEL_MISSES) errors.push(`model missing: ${id} (assets/models/, docs/models.md)`);
  return { duration: lv.duration, errors };
}

async function boot() {
  await loadFonts('/fonts/');
  // ?lang=<id>: the film in another language, every word on screen (before any film module loads); English: nothing
  await initFilmI18n(videoId);
  const labName = q.get('lab');
  if (labName) return bootLab(labName);
  const any = (await VIDEOS[videoId]()) as unknown as { kind?: string };
  if (any.kind === 'cinema') return bootCinema(any as unknown as import('../src/cinema/song.ts').CinemaVideoDef);
  const def = await VIDEOS[videoId]();
  const lv: LoadedVideo = await loadVideo(def);
  const stage = new Stage(out, { preserve: mode === 'render' });
  stage.grainScale = Number(q.get('grain') ?? 1);

  const draw = (t: number) => {
    lv.clock.at(t);
    stage.begin(t);
    def.render(stage, lv.clock, lv.ctx);
    stage.end();
  };

  if (mode === 'render') {
    const w = Number(q.get('w') ?? 1920);
    const h = Number(q.get('h') ?? 1080);
    out.style.width = w / devicePixelRatio + 'px';
    out.style.height = h / devicePixelRatio + 'px';
    stage.resize(w, h);
    window.__render = (t: number) => draw(t);
    window.__grab = (type = 'image/png', quality = 0.95) =>
      new Promise((res) => out.toBlob((b) => {
        const fr = new FileReader();
        fr.onload = () => res(String(fr.result).split(',')[1]);
        fr.readAsDataURL(b!);
      }, type, quality));
    return { duration: lv.duration };
  }

  // ---------------- preview mode
  const audio = new Audio(def.audio.src);
  audio.preload = 'auto';
  let aspect = q.get('aspect') ?? '16:9';
  const aspectSel = document.getElementById('aspect') as HTMLSelectElement;
  aspectSel.value = aspect;
  aspectSel.onchange = () => {
    aspect = aspectSel.value;
    layout();
  };
  const hud = document.getElementById('hud')!;
  const tl = document.getElementById('tl')!;
  const timeEl = document.getElementById('time')!;
  const playBtn = document.getElementById('play')!;
  let t = Number(q.get('t') ?? 0);
  let playing = false;

  function layout() {
    const [aw, ah] = aspect.split(':').map(Number);
    const maxW = innerWidth - 24;
    const maxH = innerHeight - 56 - 24;
    let cw = maxW;
    let ch = (cw * ah) / aw;
    if (ch > maxH) {
      ch = maxH;
      cw = (ch * aw) / ah;
    }
    out.style.width = cw + 'px';
    out.style.height = ch + 'px';
    const dpr = Math.min(2, devicePixelRatio);
    stage.resize(cw * dpr, ch * dpr);
  }
  addEventListener('resize', layout);
  layout();

  // timeline
  const dur = lv.duration;
  for (const s of def.score.sections) {
    const el = document.createElement('div');
    el.className = 'sec';
    const t0 = lv.clock.T(s.bar);
    const t1 = lv.clock.T(s.bar + s.bars);
    el.style.left = (t0 / dur) * 100 + '%';
    el.style.width = ((t1 - t0) / dur) * 100 + '%';
    el.textContent = s.label;
    el.style.background = `rgba(61,123,255,${s.energy * 0.12})`;
    tl.appendChild(el);
  }
  const head = document.createElement('div');
  head.className = 'head';
  tl.appendChild(head);
  const seek = (nt: number) => {
    t = Math.max(0, Math.min(dur, nt));
    audio.currentTime = t;
  };
  tl.addEventListener('pointerdown', (e) => {
    const r = tl.getBoundingClientRect();
    seek(((e.clientX - r.left) / r.width) * dur);
    const move = (ev: PointerEvent) => seek(((ev.clientX - r.left) / r.width) * dur);
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  });
  const toggle = () => {
    playing = !playing;
    if (playing) {
      audio.currentTime = t;
      audio.play().catch(() => {});
    } else audio.pause();
    playBtn.textContent = playing ? '❚❚' : '▶';
  };
  playBtn.onclick = toggle;
  addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      toggle();
    }
    const spbar = (60 / def.score.bpm) * def.score.beatsPerBar;
    if (e.code === 'ArrowRight') seek(t + (e.shiftKey ? spbar * 8 : spbar));
    if (e.code === 'ArrowLeft') seek(t - (e.shiftKey ? spbar * 8 : spbar));
  });

  let last = performance.now();
  let fps = 60;
  const loop = (now: number) => {
    const dt = (now - last) / 1000;
    last = now;
    fps = fps * 0.95 + (1 / Math.max(0.001, dt)) * 0.05;
    if (playing) {
      t = audio.currentTime;
      if (audio.ended) toggle();
    }
    draw(t);
    head.style.left = (t / dur) * 100 + '%';
    const m = Math.floor(t / 60);
    timeEl.textContent = `${m}:${(t - m * 60).toFixed(1).padStart(4, '0')}`;
    const c = lv.clock;
    hud.textContent = `${def.title}\nbar ${c.bar.toFixed(2)}  ${c.section.label}\n${fps.toFixed(0)} fps  ${stage.pxW}×${stage.pxH}`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return { duration: dur };
}

window.__ready = boot();
