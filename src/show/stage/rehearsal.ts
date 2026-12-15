import { Director } from '../director.ts';
import type { SceneScript, SceneTiming } from '../types.ts';
import { Blocking } from './blocking.ts';
import { clockHours, type SceneInfo } from './look.ts';

/** Identical cast, timing and side-question staging in the player and offline. */
export function rehearse(id: string, script: SceneScript, timing: SceneTiming, parent?: SceneTiming): SceneInfo {
  const [parentId, side] = id.split('~');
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
    if (!parent) throw new Error(`missing parent timing: ${parentId}`);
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
