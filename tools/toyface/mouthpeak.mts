// npx tsx tools/toyface/mouthpeak.mts <worktree> [films...]   (pixar-face, run 6; no browser; ffmpeg)
// The mouth against the clean voice: for every one-syllable word of the films' lines, the clean clip's energy peak inside the
// word (show/voice/<key>.mp3, mapped to scene time through the word's two ends) vs the middle of the word's vowel as the mouth
// plays it (its jaw key's open hold, tn..te, less the jaw's lead). Prints the offset's median (the shapes' lead) and its spread (mean
// |offset - median|, the share within one frame of the median): the spread is the timing's error. TOY_ALIGN=0 for the
// aligner's letters alone (lipsync.ts SPEECH_ALIGN off).
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const R = process.argv[2].replace(/\/$/, '');
const filmsA = process.argv.slice(3);
const { lipKeysOf, syllableSpans, voiceWordSpans, syllabicOf } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const films = filmsA.length ? filmsA : readdirSync(R + '/public/show/timing').filter((f) => /^book-\d/.test(f)).map((f) => f.replace(/\.json$/, ''));
const isL = (c: string) => /[a-z']/.test(c);
const offs: number[] = [];
for (const film of films) {
  const timing = JSON.parse(readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
  const scene = { timing } as Parameters<typeof lipKeysOf>[0];
  const kc = new Map<string, ReturnType<typeof lipKeysOf>>();
  const keysOf = (id: string) => { let k = kc.get(id); if (!k) kc.set(id, (k = lipKeysOf(scene, id))); return k; };
  for (const l of timing.lines ?? []) {
    const c = l.chars;
    if (!c || !l.clip || !existsSync(`${R}/${l.clip}`)) continue;
    const a = JSON.parse(readFileSync(`${R}/${l.clip.replace(/\.mp3$/, '.json')}`, 'utf8')).alignment;
    if (!a) continue;
    // the clip's characters without [tags], whitespace runs as one: each line character's clip index
    const plain: string[] = [], pIdx: number[] = [];
    let depth = 0;
    a.characters.forEach((x: string, i: number) => {
      if (x === '[') return void depth++;
      if (x === ']') return void depth--;
      if (depth > 0) return;
      const sp = /\s/.test(x);
      if (sp && (!plain.length || plain[plain.length - 1] === ' ')) return;
      plain.push(sp ? ' ' : x);
      pIdx.push(i);
    });
    const lin: string[] = [], lIdx: number[] = [];
    [...c.text].forEach((x: string, i: number) => {
      const sp = /\s/.test(x);
      if (sp && (!lin.length || lin[lin.length - 1] === ' ')) return;
      lin.push(sp ? ' ' : x);
      lIdx.push(i);
    });
    const ls = lin.join('').trimEnd(), at = plain.join('').indexOf(ls.trimStart());
    if (at < 0) continue;
    const lead = ls.length - ls.trimStart().length;
    const toClip = new Map<number, number>();
    for (let q = lead; q < ls.length; q++) toClip.set(lIdx[q], pIdx[at + q - lead]);
    const pcm = spawnSync('ffmpeg', ['-v', 'error', '-i', `${R}/${l.clip}`, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { maxBuffer: 1 << 28 }).stdout as Buffer;
    const x = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2));
    const H = 80, W = 320, nF = Math.max(0, Math.floor((x.length - W) / H));
    const db = new Float64Array(nF);
    for (let f = 0; f < nF; f++) {
      let s = 0;
      for (let k = f * H; k < f * H + W; k++) s += (x[k] / 32768) ** 2;
      db[f] = 20 * Math.log10(Math.sqrt(s / W) + 1e-9);
    }
    const text: string = c.text;
    // (pixar-lips r2: a word WORD_SPAN moved to the voice's time is looked for there, the clip at the line's true placement:
    // its second word's first letter keeps the aligner's time, tools/toyface/voicemap.mts)
    const vs = voiceWordSpans(l), toks = [...text.matchAll(/\S+/g)];
    const off = toks.length >= 2 && toClip.get(toks[1].index!) !== undefined ? c.t0[toks[1].index!] - a.character_start_times_seconds[toClip.get(toks[1].index!)!] : NaN;
    let k = 0;
    while (k < text.length) {
      while (k < text.length && !isL(text[k].toLowerCase())) k++;
      const s0 = k;
      while (k < text.length && (isL(text[k].toLowerCase()) || /[A-Z]/.test(text[k]))) k++;
      if (k <= s0) continue;
      const sp = syllableSpans(text.slice(s0, k));
      if (!sp || sp.length !== 1) continue;
      // (pixar-lips r2: not a word with a syllabic consonant, one syllable by its spelling and two by the voice, "people", "isn't")
      if (syllabicOf(text.slice(s0, k)) !== null) continue;
      const i0 = toClip.get(s0), i1 = toClip.get(k - 1);
      if (i0 === undefined || i1 === undefined) continue;
      let ta = a.character_start_times_seconds[i0], tb = a.character_end_times_seconds[i1];
      const ti = toks.findIndex((m: RegExpMatchArray) => s0 >= m.index! && s0 < m.index! + m[0].length);
      const moved = ti >= 0 && Number.isFinite(off) && (vs[ti][0] !== l.words[ti].t0 || vs[ti][1] !== l.words[ti].t1);
      if (moved) (ta = vs[ti][0] - off), (tb = vs[ti][1] - off);
      const f0 = Math.max(0, Math.ceil((ta - 0.01) / 0.005)), f1 = Math.min(nF - 1, Math.floor((tb - 0.01) / 0.005));
      if (f1 - f0 < 4) continue;
      let fm = f0;
      for (let f = f0; f <= f1; f++) if (db[f] > db[fm]) fm = f;
      if (db[fm] < -40) continue;
      const tp = fm * 0.005 + 0.01;
      const sa = moved ? vs[ti][0] : c.t0[s0], sb = moved ? vs[ti][1] : c.t1[k - 1];
      const peak = moved ? tp + off : tb > ta ? sa + ((tp - ta) * (sb - sa)) / (tb - ta) : sa;
      // this word's vowel as the mouth plays it: the jaw key (lipKeysOf) whose vowel starts inside the word's (led) span, the
      // middle of its open hold (tn..te) with the jaw's lead (LEAD.jaw 0.04) given back
      // (the key nearest the word's middle among those within 0.12 s of it: the aligner's span, so a word the fit moved is
      // still found and the pick doesn't lean toward the peak)
      const mid = (sa + sb) / 2, at = (j: { tn: number; te: number }) => (j.tn + j.te) / 2 + 0.04;
      const jk = keysOf(l.speaker).jaw.filter((j: { tn: number; te: number; syl?: boolean }) => !j.syl && at(j) >= sa - 0.12 && at(j) <= sb + 0.12).sort((p: { tn: number; te: number }, q: { tn: number; te: number }) => Math.abs(at(p) - mid) - Math.abs(at(q) - mid));
      if (!jk.length) continue;
      offs.push(at(jk[0]) - peak);
    }
  }
}
const s = [...offs].sort((p, q) => p - q), med = s[Math.floor(s.length / 2)];
const dev = offs.map((o) => Math.abs(o - med));
console.log(`${offs.length} one-syllable words: the jaw's open phase - the clean peak: median ${med.toFixed(3)} s; spread mean ${(dev.reduce((p, q) => p + q, 0) / dev.length).toFixed(3)} s, within 1 frame of the median ${(dev.filter((d) => d < 1 / 30).length / dev.length).toFixed(2)}, within 2 ${(dev.filter((d) => d < 2 / 30).length / dev.length).toFixed(2)}`);
