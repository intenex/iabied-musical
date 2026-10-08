/**
 * The show's voice tool: book scenes (show/book/NN-slug.md) → voiced, timed,
 * mixed scene audio. Guide: show/README.md.
 *
 *   npx tsx tools/voice/voice.ts credits                       used / limit / remaining characters
 *   npx tsx tools/voice/voice.ts models                        text-to-speech models
 *   npx tsx tools/voice/voice.ts voices [--search q]           the account's voices
 *   npx tsx tools/voice/voice.ts audition JUNE --voices id1,id2 [--line "…"] [--yes] [--dry] [--force]
 *   npx tsx tools/voice/voice.ts scene <id|path|all> [--scratch] [--force] [--yes] [--dry]
 *   npx tsx tools/voice/voice.ts retake <id> <src line>[,<src line>…] [--yes] [--dry]
 *                                                              a new take of some lines (the old take goes to out/voice-takes/)
 *   npx tsx tools/voice/voice.ts check <id|all>                re-check written timing against its audio
 *
 * Credits guard: before any paid call it prints the characters it will spend
 * and what's left, refuses to leave fewer than MIN_LEFT, and wants --yes above
 * YES_OVER. Cached clips (show/voice/) cost nothing; `--dry` sends nothing.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { idFromFile, parseScript, splitLine } from '../../src/show/script.ts';
import type { SceneScript, SceneTiming, ScriptLine } from '../../src/show/types.ts';
import { assemble, checkTiming, clipName, OUT_AUDIO, OUT_TIMING, planClips, sceneLevel, MIX_DIR, type ClipPlan } from './assemble.ts';
import { loudness, probeDuration, SR } from './audio.ts';
import {
  cachedClip,
  clipKey,
  clipPaths,
  seedFor,
  fullSettings,
  loadCast,
  member,
  scratchVoice,
  ttsRequest,
  voicedFromCache,
  voiceJob,
  type ClipSpec,
  type Voiced,
  type VoiceJob,
} from './clips.ts';
import { apiKey, models, remaining, requestBody, requestPath, ROOT, subscription, voices, type Voice } from './eleven.ts';
import { loadVamp } from './underscore.ts';

/** never leave fewer than this many characters in the cycle */
const MIN_LEFT = 1000;
/** runs above this many characters need --yes */
const YES_OVER = 1500;
const BOOK = join(ROOT, 'show', 'book');
const AUDITION_DIR = join(ROOT, 'out', 'voice-audition');
const TAKES_DIR = join(ROOT, 'out', 'voice-takes');

// ---------------------------------------------------------------- args

const argv = process.argv.slice(2);
const cmd = argv[0];
const flags = new Set(argv.filter((a) => /^--[a-z]+$/.test(a) && !['--voices', '--line', '--search'].includes(a)));
const opt = (name: string) => {
  const k = argv.indexOf(name);
  return k >= 0 ? argv[k + 1] : undefined;
};
const positional = argv.slice(1).filter((a, k, all) => !a.startsWith('--') && !['--voices', '--line', '--search'].includes(all[k - 1] ?? ''));
const has = (f: string) => flags.has(f);

// ---------------------------------------------------------------- credits guard

async function guard(jobs: VoiceJob[], label: string): Promise<boolean> {
  const cost = jobs.reduce((s, j) => s + j.spec.tts.length, 0);
  const sub = await subscription();
  const left = remaining(sub);
  console.log(
    `[voice] ${label}: ${jobs.length} clip(s) to voice = ${cost} characters. ` +
      `Credits: ${sub.character_count} of ${sub.character_limit} used (${sub.tier}), ${left} remaining → ${left - cost} after this run.`,
  );
  if (left - cost < MIN_LEFT) {
    console.error(`[voice] refused: that would leave ${left - cost} characters (minimum ${MIN_LEFT}). Voice fewer lines, or use --scratch.`);
    return false;
  }
  if (cost > YES_OVER && !has('--yes')) {
    console.error(`[voice] refused: ${cost} characters is over ${YES_OVER}; re-run with --yes to spend them.`);
    return false;
  }
  if (has('--force') && !has('--yes')) {
    console.error('[voice] refused: --force pays again for clips that are already voiced; add --yes if you mean it.');
    return false;
  }
  return true;
}

function printDry(jobs: VoiceJob[]) {
  for (const j of jobs) {
    console.log(`\nPOST https://api.elevenlabs.io${requestPath(j.spec.voice)}   (${j.speaker ?? ''} ${j.voiceName ?? ''}, key ${j.key}, ${j.spec.tts.length} chars)`);
    console.log(JSON.stringify(requestBody(ttsRequest(j)), null, 1));
  }
}

async function spent(before: number) {
  try {
    const sub = await subscription();
    console.log(`[voice] credits: ${sub.character_count - before} characters spent this run; ${remaining(sub)} remaining.`);
  } catch {
    /* informational only */
  }
}

// ---------------------------------------------------------------- scenes

function sceneFiles(target: string): string[] {
  const all = existsSync(BOOK) ? readdirSync(BOOK).filter((f) => f.endsWith('.md')).sort().map((f) => join(BOOK, f)) : [];
  if (target === 'all') return all;
  const p = resolve(target);
  if (existsSync(p) && p.endsWith('.md')) return [p];
  const t = /^\d+$/.test(target) ? target.padStart(2, '0') : target;
  const hit = all.filter((f) => {
    const b = basename(f, '.md');
    return idFromFile(f) === target || b === target || b.startsWith(`${t}-`) || b.endsWith(`-${target}`);
  });
  if (!hit.length) throw new Error(`no scene "${target}" in show/book (have: ${all.map((f) => basename(f)).join(', ')})`);
  return hit;
}

function loadScene(file: string): SceneScript {
  const rel = relative(ROOT, file);
  return parseScript(readFileSync(file, 'utf8'), rel);
}

/** `retake`: the .md line numbers to voice again with a new seed */
async function sceneCmd(target: string, retake?: Set<number>) {
  const cast = loadCast();
  const scratch = has('--scratch') || !apiKey();
  if (!has('--scratch') && scratch) console.log('[voice] no ELEVENLABS_API_KEY: voicing with the scratch voices (macOS say)');
  const scenes = sceneFiles(target).map((f) => ({ file: relative(ROOT, f), scene: loadScene(f) }));
  const plans = new Map<SceneScript, ClipPlan[]>(scenes.map((s) => [s.scene, planClips(s.scene, s.file)]));
  const voiced = new Map<ScriptLine, Voiced>();
  if (retake) {
    if (scratch) throw new Error('retake re-voices with ElevenLabs (the scratch voices have no takes)');
    const srcs = [...plans.values()].flat().flatMap((p) => p.lines.map((l) => l.src));
    const bad = [...retake].filter((n) => !srcs.includes(n));
    if (bad.length) throw new Error(`no spoken line at ${bad.join(', ')} (lines: ${srcs.join(', ')})`);
  }

  if (scratch) {
    if (has('--dry')) {
      for (const [scene, ps] of plans) console.log(`[voice] ${scene.meta.id}: ${ps.reduce((s, p) => s + p.lines.length, 0)} lines (scratch: nothing to send)`);
      return;
    }
    for (const ps of plans.values())
      for (const p of ps)
        for (const line of p.lines) {
          const c = member(cast, line.speaker);
          voiced.set(line, scratchVoice(line.speaker, line.text, c.scratch, c.settings.speed ?? 1));
        }
  } else {
    // which clips are missing (or all of them, with --force)
    const jobs = new Map<string, VoiceJob>();
    const missingVoice = new Set<string>();
    let cachedN = 0;
    for (const ps of plans.values())
      for (const p of ps)
        for (const line of p.lines) {
          const c = member(cast, line.speaker);
          if (!c.voice) {
            missingVoice.add(line.speaker);
            continue;
          }
          const spec: ClipSpec = { model: cast.model, voice: c.voice, settings: fullSettings(c.settings), tts: line.tts };
          const key = clipKey(spec);
          const old = cachedClip(key);
          const again = retake?.has(line.src);
          if (!has('--force') && !again && old) {
            cachedN++;
            continue;
          }
          const ctx = p.context.get(line) ?? {};
          // a retake gets a fresh seed; the clip keeps its key, so the scene picks the new take up
          const seed = again ? ((old?.seed ?? seedFor(key)) + 7919) >>> 0 : undefined;
          if (!jobs.has(key)) jobs.set(key, { spec, key, speaker: line.speaker, voiceName: c.voiceName, previous_text: ctx.previous, next_text: ctx.next, seed });
        }
    if (missingVoice.size)
      throw new Error(`no ElevenLabs voice id in show/cast.json for ${[...missingVoice].join(', ')} (audition one, or run with --scratch)`);
    const list = [...jobs.values()];
    console.log(`[voice] ${cachedN} line(s) cached, ${list.length} to voice (${list.reduce((s, j) => s + j.spec.tts.length, 0)} characters)`);
    if (has('--dry')) {
      printDry(list);
      try {
        await guard(list, 'dry run (nothing sent)');
      } catch {
        /* no network: fine for a dry run */
      }
      return;
    }
    if (list.length) {
      if (!(await guard(list, scenes.map((s) => s.scene.meta.id).join(', ')))) process.exit(1);
      const before = (await subscription()).character_count;
      let k = 0;
      for (const j of list) {
        k++;
        const old = cachedClip(j.key);
        if (old) {
          // keep the take being replaced, in case the old one was better
          const keep = join(TAKES_DIR, `${j.key}-${old.seed}`);
          mkdirSync(TAKES_DIR, { recursive: true });
          copyFileSync(clipPaths(j.key).mp3, `${keep}.mp3`);
          copyFileSync(clipPaths(j.key).json, `${keep}.json`);
        }
        const meta = await voiceJob(j, cast.fallbackModel);
        const al = meta.alignment;
        const end = al ? al.character_end_times_seconds[al.character_end_times_seconds.length - 1] : 0;
        console.log(`  [${k}/${list.length}] ${j.speaker} ${meta.modelUsed} ${end.toFixed(2)} s  ${j.spec.tts.slice(0, 70)}${j.spec.tts.length > 70 ? '…' : ''}`);
      }
      await spent(before);
    }
    for (const ps of plans.values())
      for (const p of ps)
        for (const line of p.lines) {
          const c = member(cast, line.speaker);
          const key = clipKey({ model: cast.model, voice: c.voice, settings: fullSettings(c.settings), tts: line.tts });
          voiced.set(line, voicedFromCache(cachedClip(key)!));
        }
  }

  let problems = 0;
  for (const ps of plans.values()) {
    const level = sceneLevel(ps, voiced, scratch);
    for (const p of ps) {
      const out = assemble(p, voiced, level, scratch);
      const bad = checkTiming(out.timing, out.audioPath, out.barSec);
      const L = loudness(out.audioPath);
      console.log(
        `[voice] ${out.name}${scratch ? ' (scratch)' : ''}: ${out.timing.lines.length} lines, ${out.timing.duration.toFixed(2)} s ` +
          `(m4a ${probeDuration(out.audioPath).toFixed(3)} s), ${L.I.toFixed(1)} LUFS, peak ${L.peak.toFixed(1)} dBFS`,
      );
      for (const r of out.report) console.log(`         ${r}`);
      console.log(`         → ${relative(ROOT, out.audioPath)}\n         → ${relative(ROOT, out.timingPath)}`);
      if (bad.length) {
        problems += bad.length;
        for (const b of bad) console.log(`         ✗ ${b}`);
      } else console.log('         ✓ timing checks pass');
    }
  }
  if (problems) process.exitCode = 1;
}

async function checkCmd(target: string) {
  const files = existsSync(OUT_TIMING) ? readdirSync(OUT_TIMING).filter((f) => f.endsWith('.json')) : [];
  const pick = files.filter((f) => target === 'all' || f === `${target}.json` || f.startsWith(`${target}~`) || f.startsWith(`${target}.`));
  if (!pick.length) throw new Error(`no timing for "${target}" in ${relative(ROOT, OUT_TIMING)}`);
  let problems = 0;
  for (const f of pick) {
    const t = JSON.parse(readFileSync(join(OUT_TIMING, f), 'utf8')) as SceneTiming;
    const audio = join(OUT_AUDIO, `${clipName({ scene: { meta: { id: t.id, title: '' }, items: [], sides: [] }, side: t.side })}.m4a`);
    const barSec = t.music?.underscore ? (() => {
      const v = loadVamp(t.music.underscore.song, MIX_DIR);
      return v.loopLen / SR / v.bars;
    })() : undefined;
    const bad = checkTiming(t, audio, barSec);
    const L = loudness(audio);
    console.log(`[check] ${f}: ${t.duration} s, ${t.lines.length} lines, ${L.I.toFixed(1)} LUFS${t.scratch ? ', scratch' : ''}: ${bad.length ? bad.length + ' problem(s)' : 'ok'}`);
    for (const b of bad) console.log(`         ✗ ${b}`);
    problems += bad.length;
  }
  if (problems) process.exitCode = 1;
}

// ---------------------------------------------------------------- auditions

/** a characterful line of the character's from the book: has an [audio tag], close to 90 characters, at most 120 */
function bookLine(speaker: string): string | undefined {
  const files = existsSync(BOOK) ? readdirSync(BOOK).filter((f) => f.endsWith('.md')).sort() : [];
  let best: { tts: string; score: number } | undefined;
  for (const f of files) {
    let s: SceneScript;
    try {
      s = loadScene(join(BOOK, f));
    } catch {
      continue;
    }
    for (const it of s.items) {
      if (it.kind !== 'line' || it.speaker !== speaker || it.tts.length > 120 || it.tts.length < 30) continue;
      const score = (it.tags.length ? 2 : 0) + (it.emph.length ? 0.5 : 0) - Math.abs(it.tts.length - 90) / 40;
      if (!best || score > best.score) best = { tts: it.tts, score };
    }
  }
  return best?.tts;
}

async function auditionCmd(speaker: string) {
  if (!speaker) throw new Error('usage: audition <CHARACTER> --voices id1,id2,… [--line "…"]');
  const cast = loadCast();
  const c = member(cast, speaker);
  const ids = (opt('--voices') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!ids.length) throw new Error('--voices id1,id2,… (find ids with the `voices` command)');
  const line = opt('--line') ? splitLine(opt('--line')!).tts : bookLine(speaker);
  if (!line) throw new Error(`no line of ${speaker}'s in show/book to audition with; pass --line "…"`);
  const known = new Map<string, Voice>((await voices()).map((v) => [v.voice_id, v]));
  const jobs: (VoiceJob & { out: { mp3: string; json: string } })[] = [];
  const outs: string[] = [];
  for (const id of ids) {
    const name = known.get(id)?.name.split(/\s+[-–—|:]\s*|\s*[|:]\s*/)[0].trim() ?? id;
    const safe = name.replace(/[^\w.-]+/g, '_');
    const spec: ClipSpec = { model: cast.model, voice: id, settings: fullSettings(c.settings), tts: line };
    const key = clipKey(spec);
    const out = { mp3: join(AUDITION_DIR, speaker, `${safe}.mp3`), json: join(AUDITION_DIR, speaker, `${safe}.json`) };
    outs.push(out.mp3);
    if (!has('--force') && existsSync(out.mp3) && existsSync(out.json)) {
      try {
        if ((JSON.parse(readFileSync(out.json, 'utf8')) as { key?: string }).key === key) continue;
      } catch {
        /* re-voice */
      }
    }
    jobs.push({ spec, key, speaker, voiceName: known.get(id)?.name ?? id, out });
  }
  console.log(`[voice] audition ${speaker}: "${line}" (${line.length} chars) × ${ids.length} voice(s), ${ids.length - jobs.length} already done`);
  if (has('--dry')) return printDry(jobs);
  if (jobs.length) {
    if (!(await guard(jobs, `audition ${speaker}`))) process.exit(1);
    const before = (await subscription()).character_count;
    for (const j of jobs) {
      await voiceJob(j, cast.fallbackModel, j.out);
      console.log(`  ${j.voiceName}: ${probeDuration(j.out.mp3).toFixed(2)} s`);
    }
    await spent(before);
  }
  for (const o of outs) console.log(`  ${relative(ROOT, o)}`);
}

// ---------------------------------------------------------------- account

async function main() {
  switch (cmd) {
    case 'credits': {
      const s = await subscription();
      const reset = s.next_character_count_reset_unix ? new Date(s.next_character_count_reset_unix * 1000).toISOString().slice(0, 10) : '?';
      console.log(`${s.tier}: ${s.character_count} of ${s.character_limit} characters used, ${remaining(s)} remaining (resets ${reset})`);
      return;
    }
    case 'models': {
      for (const m of await models())
        if (m.can_do_text_to_speech) console.log(`${m.model_id.padEnd(28)} ${m.name.padEnd(28)} ${m.maximum_text_length_per_request ?? ''} chars/request`);
      return;
    }
    case 'voices': {
      for (const v of await voices(opt('--search'))) {
        const l = v.labels ?? {};
        const tags = [l.gender, l.age, l.accent, l.descriptive, l.use_case].filter(Boolean).join(', ');
        console.log(`${v.voice_id}  ${v.name}  [${v.category ?? ''}; ${tags}]\n    ${(v.description ?? '').replace(/\s+/g, ' ').slice(0, 160)}`);
      }
      return;
    }
    case 'audition':
      return auditionCmd(positional[0]);
    case 'scene':
      if (!positional[0]) throw new Error('usage: scene <id | path | all> [--scratch] [--force] [--yes] [--dry]');
      return sceneCmd(positional[0]);
    case 'retake': {
      const lines = new Set((positional[1] ?? '').split(',').map(Number).filter((n) => n > 0));
      if (!positional[0] || !lines.size) throw new Error('usage: retake <scene id> <src line>[,<src line>…] [--yes] [--dry]   (src = the line number in the .md)');
      return sceneCmd(positional[0], lines);
    }
    case 'check':
      return checkCmd(positional[0] ?? 'all');
    default:
      console.log(readFileSync(import.meta.filename, 'utf8').split('*/')[0].replace(/^\/\*\*?/, '').replace(/^ \* ?/gm, ''));
      if (cmd) process.exitCode = 2;
  }
}

// keep going if stdout goes away (e.g. piped into head): a paid run must not stop half-way
process.stdout.on('error', () => {});
main().catch((e) => {
  console.error(`[voice] ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
