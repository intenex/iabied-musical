import type { SceneMeta, SceneScript, ScriptItem, SideQuestion } from './types.ts';

/**
 * Parses a book scene (show/book/NN-slug.md). The format is written to be
 * edited by hand — see show/README.md for the full guide:
 *
 *   ---
 *   title: Prologue
 *   clock: 11:52 PM
 *   set: kitchen
 *   before: easy-call
 *   underscore: easy-call 12        ← the next song's instrumental fades in 12 s before the end
 *   ambience: a quiet kitchen at night, fridge hum   ← room tone under the whole scene
 *   ---
 *   (FELIX at the table, reading a letter.)      ← stage direction
 *   FELIX: You're still in your work clothes.    ← a line
 *   JUNE: [tired] These aren't work clothes anymore.   ← [audio tag]: delivery + expression
 *   JUNE: It has a *bright* future.              ← *emphasis*: a gesture/camera hit
 *   FELIX: Wait, you--                           ← -- : cut off by the next line
 *   @beat 1.5                                    ← silence before the next line
 *   @shot close JUNE                             ← camera override for the next line
 *   @sfx 1.8 three hard knocks on a door         ← a sound effect that holds the timeline 1.8 s
 *   @sfx~ 6 a kettle starting to hiss            ← a sound effect UNDER what follows (doesn't hold it)
 *   @do FELIX go window                          ← blocking for the animation (src/show/stage/blocking.ts)
 *   @set lamp off                                ← a prop or light changes state
 *   ? side why-birds "Why birds?"                ← play-along side question, until ?end
 *   ?end
 *   <!-- comments are ignored -->
 *
 * Pure (no node or DOM APIs): the voice tool and the browser both use it.
 */
export function parseScript(src: string, file = 'scene'): SceneScript {
  const lines = src.replace(/\r/g, '').split('\n');
  const meta: SceneMeta = { id: idFromFile(file), title: '' };
  let i = 0;
  if (lines[0]?.trim() === '---') {
    i = 1;
    for (; i < lines.length && lines[i].trim() !== '---'; i++) {
      const m = /^\s*([a-z]+)\s*:\s*(.*?)\s*$/i.exec(lines[i]);
      if (!m) continue;
      const [, k, v] = m;
      if (k === 'underscore') {
        const [song, lead] = v.split(/\s+/);
        meta.underscore = { song, lead: Number(lead) || 10 };
      } else if (k === 'id' || k === 'title' || k === 'clock' || k === 'set' || k === 'before' || k === 'after' || k === 'ambience' || k === 'audio') meta[k] = v;
      else if (k === 'act') meta.act = v as SceneMeta['act'];
    }
    i++;
  }
  const items: ScriptItem[] = [];
  const sides: SideQuestion[] = [];
  let side: string | undefined;
  let inComment = false;
  for (; i < lines.length; i++) {
    const n = i + 1;
    let s = lines[i];
    // <!-- comments --> (may span lines)
    if (inComment) {
      const e = s.indexOf('-->');
      if (e < 0) continue;
      s = s.slice(e + 3);
      inComment = false;
    }
    s = s.replace(/<!--.*?-->/g, '');
    const open = s.indexOf('<!--');
    if (open >= 0) {
      s = s.slice(0, open);
      inComment = true;
    }
    s = s.trim();
    if (!s || s.startsWith('#')) continue;
    const sideM = /^\?\s*side\s+([\w-]+)\s+"([^"]+)"\s*$/.exec(s);
    if (sideM) {
      if (side) throw new Error(`${file}:${n}: side "${sideM[1]}" opens inside side "${side}" (close it with ?end)`);
      side = sideM[1];
      sides.push({ id: side, label: sideM[2] });
      continue;
    }
    if (/^\?\s*end\s*$/.test(s)) {
      if (!side) throw new Error(`${file}:${n}: ?end without an open side question`);
      side = undefined;
      continue;
    }
    if (s.startsWith('(') && s.endsWith(')')) {
      items.push({ kind: 'direction', text: s.slice(1, -1).trim(), side, src: n });
      continue;
    }
    const at = /^@(\w+)(~?)\s*(.*)$/.exec(s);
    if (at) {
      const [, word, tilde, rest] = at;
      if (word === 'beat') items.push({ kind: 'beat', seconds: Number(rest) || 1, side, src: n });
      else if (word === 'shot') items.push({ kind: 'shot', spec: rest.trim(), side, src: n });
      else if (word === 'do' || word === 'set') items.push({ kind: word, spec: rest.trim(), side, src: n });
      else if (word === 'sfx') {
        const m = /^([\d.]+)\s+(.+)$/.exec(rest.trim());
        if (!m) throw new Error(`${file}:${n}: @sfx needs a length and a description: @sfx 1.8 three knocks on a door`);
        items.push({ kind: 'sfx', seconds: Number(m[1]), prompt: m[2].trim(), under: tilde === '~', side, src: n });
      } else throw new Error(`${file}:${n}: unknown directive @${word} (use @beat, @shot, @sfx, @do or @set)`);
      continue;
    }
    const line = /^([A-Z][A-Z0-9_]*)\s*:\s*(.+)$/.exec(s);
    if (line) {
      items.push({ kind: 'line', speaker: line[1], ...splitLine(line[2]), side, src: n });
      continue;
    }
    throw new Error(`${file}:${n}: can't read "${s.slice(0, 60)}" (a line is NAME: text, a direction is (…))`);
  }
  if (side) throw new Error(`${file}: side "${side}" is never closed with ?end`);
  return { meta, items, sides };
}

/** "[tired] It has a *bright* future--" → tts, display text, tags, emphasis, interrupted */
export function splitLine(raw: string) {
  let body = raw.trim();
  const interrupted = /(--|—)\s*$/.test(body);
  if (interrupted) body = body.replace(/(--|—)\s*$/, '—');
  const tags = [...body.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1].trim().toLowerCase());
  const emph = [...body.matchAll(/\*([^*]+)\*/g)].map((m) => m[1].trim());
  const tts = body.replace(/\*([^*]+)\*/g, '$1').replace(/\s+/g, ' ').trim();
  const text = tts
    .replace(/\[[^\]]+\]/g, '')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return { tts, text, tags, emph, interrupted };
}

/** show/book/01-prologue.md → book-01, 09b-knock.md → book-09b; a bare id passes through */
export function idFromFile(file: string) {
  const base = file.split('/').pop()!.replace(/\.md$/, '');
  const m = /^(\d+[a-z]?)-/.exec(base);
  return m ? `book-${m[1]}` : base;
}
