import type { CinemaVideoDef } from '../../cinema/song.ts';
import type { Score } from '../../score/types.ts';
import { parseScript } from '../script.ts';
import type { SceneTiming } from '../types.ts';
import { rehearse } from './rehearsal.ts';
import type { SceneInfo } from './look.ts';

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
  return rehearse(id, script, await fetchTiming(id), side ? await fetchTiming(parentId) : undefined);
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
