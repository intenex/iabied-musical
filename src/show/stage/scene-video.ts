import type { CinemaVideoDef } from '../../cinema/song.ts';
import type { Score } from '../../score/types.ts';
import { Director } from '../director.ts';
import { parseScript } from '../script.ts';
import type { SceneTiming } from '../types.ts';
import { Blocking } from './blocking.ts';
import { clockHours, type SceneInfo } from './look.ts';

/**
 * A book scene as a Cinema video (id 'book-01' …), so the studio, frames.ts
 * and render.ts treat it exactly like a song film:
 *
 *   npx tsx render/frames.ts --video book-01 --at 5,20 --out <dir>
 *   npx tsx render/render.ts --video book-01 --audio public/show/audio/book-01.m4a …
 *
 * The script comes from show/book/*.md, the timing from public/show/timing/<id>.json
 * (tools/voice). One section, 'scene', runs the stage (./scene-section.ts).
 */

const scripts = import.meta.glob('/show/book/*.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

async function fetchTiming(id: string): Promise<SceneTiming> {
  const r = await fetch(`/show/timing/${id}.json`);
  if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) throw new Error(`${id} isn't voiced yet (public/show/timing/${id}.json): run tools/voice`);
  return (await r.json()) as SceneTiming;
}

/** a scene (`book-01`) or one of its play-along side questions (`book-01~why-quit`) */
export async function loadScene(id: string): Promise<SceneInfo> {
  const [parentId, side] = id.split('~');
  const file = Object.keys(scripts).find((f) => {
    const m = /\/(\d+[a-z]?)-[^/]*\.md$/.exec(f);
    return m && `book-${m[1]}` === parentId;
  });
  if (!file) throw new Error(`no script for ${parentId} in show/book/`);
  const script = parseScript(await scripts[file](), file);
  let timing = await fetchTiming(id);
  let clock0 = clockHours(script.meta.clock);
  if (side) {
    // a side question plays in the kitchen as it stands where the side sits in its scene: the
    // scene's staging up to the last line before it, replayed as the side's opening (t = 0) state
    // (glances and gestures are moments, so they don't carry over)
    // (the staging is the events before the side in the script, by their place in it, not by time: what comes after the side
    // is timed at the end of the line before it, the same instant, and by `t <= anchor` June held the spoon she only picks up
    // after it, 09~speed-limits; Felix had already walked to the table in 05~retrain and 08~air-gap and held the letter in 17~china)
    const first = script.items.find((it) => it.side === side);
    if (!first) throw new Error(`${parentId} has no side question "${side}"`);
    const parent = await fetchTiming(parentId);
    const before = parent.lines.filter((l) => l.src < first.src);
    const anchor = before.length ? before[before.length - 1].t1 : 0;
    const seed0 = parent.events.filter((e) => (e.kind === 'do' || e.kind === 'set') && e.src < first.src && !/^\S+\s+(look|gesture)\b/.test(e.text));
    // (a walk superseded by a later move of the same actor in the seed is left out: replayed at t = 0, the walk to the lamp
    // switch began a stand there and June's later sit played it out, dropping her into her chair over the side's first 0.6 s,
    // 13~ai-checks-ai, review r7)
    // (only where nothing the actor does before the next move needs the place the walk went to: June's box dropped at the
    // table in 01 lands where she stands, so 01~why-quit keeps her walk there)
    const MOVE = /^(\S+)\s+(go|exit|sit|at|enter)\b/;
    const seed = seed0
      .filter((e, i) => {
        const m = e.kind === 'do' ? /^(\S+)\s+(go|exit)\b/.exec(e.text) : null;
        if (!m) return true;
        const j = seed0.findIndex((x, k) => k > i && x.kind === 'do' && MOVE.exec(x.text)?.[1] === m[1]);
        if (j < 0) return true;
        return seed0.slice(i + 1, j).some((x) => x.kind === 'do' && x.text.split(/\s+/)[0] === m[1] && !/^\S+\s+(switch|face|stand)\b/.test(x.text));
      })
      .map((e) => ({ ...e, t: 0, line: 0 }));
    timing = { ...timing, events: [...seed, ...timing.events] };
    clock0 += anchor / 3600;
  }
  const speakers = new Set(timing.lines.map((l) => l.speaker));
  const cast = [...speakers];
  for (const e of timing.events) if (e.kind === 'do' && !cast.includes(e.text.split(/\s+/)[0])) cast.push(e.text.split(/\s+/)[0]);
  // lamps are on unless a scene says otherwise; the kitchen opens with the window shut
  const blocking = new Blocking(timing, cast, { lamp: 'on', window: 'closed', door: 'closed', phone: 'down', laptop: 'on', icecube: 1 });
  return { id, meta: script.meta, script, timing, director: new Director(script, timing, cast.filter((c) => speakers.has(c))), blocking, cast, clock0 };
}

export async function sceneVideo(id: string): Promise<CinemaVideoDef> {
  const scene = await loadScene(id);
  const dur = Math.max(1, scene.timing.duration);
  const bars = Math.ceil(dur / 4) + 1;
  const score: Score = {
    id,
    title: scene.meta.title,
    bpm: 60,
    beatsPerBar: 4,
    key: 'C',
    leadIn: 0,
    bars,
    sections: [{ id: 'scene', kind: 'verse', label: scene.meta.title, bar: 0, bars, energy: 0.5, chords: ['C'] }],
    lines: [],
  };
  return {
    kind: 'cinema',
    id,
    title: scene.meta.title,
    score,
    audio: { src: `/show/audio/${id}.m4a` },
    samples: 4,
    lyrics: false,
    shared(_cin, shared) {
      shared.scene = scene;
    },
    sections: { scene: () => import('./scene-section.ts') },
  };
}
