// npx tsx tools/toyface/mouthdip.mts <worktree> [films...]   (pixar-face, run 6; no browser; ffmpeg)
// The lips against the clean voice: every b/p between two vowels in a word, the clean clip's closure dip (the lowest energy
// within 0.1 s of the letter, 8 dB under both sides) vs the middle of the mouth's shut hold for it (its MBP key, its lead
// given back). Median and spread as mouthpeak.mts. TOY_ALIGN=0 for the aligner's letters alone.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const R = process.argv[2].replace(/\/$/, '');
const filmsA = process.argv.slice(3);
const { lipKeysOf, syllableSpans } = await import(R + '/src/cinema/look/toy/lipsync.ts');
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
    let k = 0;
    while (k < text.length) {
      while (k < text.length && !isL(text[k].toLowerCase())) k++;
      const s0 = k;
      while (k < text.length && (isL(text[k].toLowerCase()) || /[A-Z]/.test(text[k]))) k++;
      if (k <= s0) continue;
      const wd = text.slice(s0, k).toLowerCase();
      const qs = [...wd].map((ch, q) => q).filter((q) => q > 0 && q < wd.length - 1 && 'bp'.includes(wd[q]) && 'aeiouy'.includes(wd[q - 1]) && 'aeiouy'.includes(wd[q + 1]));
      if (qs.length !== 1) continue;
      const q = qs[0];
      const i0 = toClip.get(s0), i1 = toClip.get(k - 1), iq = toClip.get(s0 + q);
      if (i0 === undefined || i1 === undefined || iq === undefined) continue;
      const ta = a.character_start_times_seconds[i0], tb = a.character_end_times_seconds[i1];
      const tq = (a.character_start_times_seconds[iq] + a.character_end_times_seconds[iq]) / 2;
      // the clean dip: the lowest energy within 0.1 s of the letter, at least 8 dB under the loudest either side of it
      const fq = Math.round((tq - 0.01) / 0.005), fa = Math.max(1, fq - 20), fb = Math.min(nF - 2, fq + 20);
      let fm = fa;
      for (let f = fa; f <= fb; f++) if (db[f] < db[fm]) fm = f;
      let L = -99, Rr = -99;
      for (let f = Math.max(0, fm - 24); f < fm; f++) L = Math.max(L, db[f]);
      for (let f = fm; f < Math.min(nF, fm + 24); f++) Rr = Math.max(Rr, db[f]);
      if (L - db[fm] < 8 || Rr - db[fm] < 8) continue;
      const sa = c.t0[s0], sb = c.t1[k - 1];
      const dip = tb > ta ? sa + ((fm * 0.005 + 0.01 - ta) * (sb - sa)) / (tb - ta) : sa;
      // the mouth's closure: the MBP key nearest the letter's scene time, the middle of its shut hold with its lead given back
      const sq = c.t0[s0 + q];
      const ck = keysOf(l.speaker).lips.filter((x: { close?: boolean; t0: number }) => x.close && Math.abs(x.t0 + 0.045 - sq) < 0.15).sort((p: { t0: number }, r: { t0: number }) => Math.abs(p.t0 + 0.045 - sq) - Math.abs(r.t0 + 0.045 - sq));
      if (!ck.length) continue;
      const kk = ck[0];
      const hold = kk.holdTo !== undefined ? Math.max(kk.t1, Math.min(Math.max(kk.t1, kk.t0 + 0.085), kk.holdTo)) : Math.max(kk.t1, kk.t0 + 0.085);
      offs.push((kk.t0 + hold) / 2 + 0.045 - dip);
    }
  }
}
const s = [...offs].sort((p, q) => p - q), med = s[Math.floor(s.length / 2)];
const dev = offs.map((o) => Math.abs(o - med));
console.log(`${offs.length} b/p closures: the mouth's shut hold - the clean dip: median ${med.toFixed(3)} s; spread mean ${(dev.reduce((p, q) => p + q, 0) / dev.length).toFixed(3)} s, within 1 frame of the median ${(dev.filter((d) => d < 1 / 30).length / dev.length).toFixed(2)}, within 2 ${(dev.filter((d) => d < 2 / 30).length / dev.length).toFixed(2)}`);
