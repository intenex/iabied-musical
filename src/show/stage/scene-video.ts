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

export async function loadScene(id: string): Promise<SceneInfo> {
  const file = Object.keys(scripts).find((f) => {
    const m = /\/(\d+[a-z]?)-[^/]*\.md$/.exec(f);
    return m && `book-${m[1]}` === id;
  });
  if (!file) throw new Error(`no script for ${id} in show/book/`);
  const script = parseScript(await scripts[file](), file);
  const r = await fetch(`/show/timing/${id}.json`);
  if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) throw new Error(`${id} isn't voiced yet (public/show/timing/${id}.json): run tools/voice`);
  const timing = (await r.json()) as SceneTiming;
  const speakers = new Set(timing.lines.map((l) => l.speaker));
  for (const e of timing.events) if (e.kind === 'do') speakers.add(e.text.split(/\s+/)[0]);
  const cast = [...speakers];
  // lamps are on unless a scene says otherwise; the kitchen opens with the window shut
  const blocking = new Blocking(timing, cast, { lamp: 'on', window: 'closed', door: 'closed', phone: 'down', laptop: 'on', icecube: 1 });
  return { id, meta: script.meta, script, timing, director: new Director(script, timing, cast.filter((c) => speakers.has(c) && timing.lines.some((l) => l.speaker === c))), blocking, cast, clock0: clockHours(script.meta.clock) };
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
