// npx tsx tools/toyface/speechalign.mts [worktree] [films...]   (pixar-face, run 6; no browser; ffmpeg)
// Writes src/show/speech-align.ts: every line's words' syllable centres fitted to the line's clean voice clip
// (show/voice/<key>.mp3 + .json), in final scene time, read by lipsync.ts (SPEECH_ALIGN). Run it again after a new take,
// a new mix or a retime (the line's key holds its first character's time, so a moved line falls back to the aligner).
//
// The fit, per word (FIT below): the clip's energy (RMS dB, 20 ms windows every 5 ms, smoothed) inside the word's span in
// the clip (the aligner's, which also places the word in the line); its local peaks within `range` dB of the word's loudest,
// at least `sep` s apart, the strongest one per syllable (lipsync.ts syllableSpans), in time order: each syllable's centre
// goes to its peak if every peak lies `edge` s inside the word, none moves more than `max` s, and the word is loud enough
// (`floor` dB). Clip time maps to scene time through the line's own characters (the timing's character times are the clip's
// less the tags and any retime cut, so the word's two ends give its offset). Prints, per film, how far the aligner's
// syllable centres were from the peaks (before) and how many words were fitted.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
const R = (process.argv[2] && !process.argv[2].startsWith('book') ? process.argv[2] : process.cwd()).replace(/\/$/, '');
const filmsA = process.argv.slice(process.argv[2] && !process.argv[2].startsWith('book') ? 3 : 2);
const { syllableSpans, speechWords, syllabicOf, lettersSaid, ALT, hiatusOf } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const { CMU_LEXICON } = await import(R + '/src/show/cmu-lexicon.ts');
// (PHONETIME, L7: the consonants' CTC letter times, tools/toyface/phonealign.py; FIT_CTC=0 without them)
const CT = { max: 0.1 };
const ctcPath = [`${R}/out/cache/phonealign/ctc.json`, `${R}/../cache/phonealign/ctc.json`].find((p) => existsSync(p));
const CTC: Record<string, Record<string, [number, number]>> | null = process.env.FIT_CTC !== '0' && ctcPath ? JSON.parse(readFileSync(ctcPath, 'utf8')) : null;
if (!CTC) console.log('no CTC letter times (tools/toyface/phonealign.py): the consonants keep the energy fit alone');
let nCt = 0, nCtFar = 0;
const ctChk: number[] = [], ctMove: number[] = [];
const FIT = { hop: 0.005, win: 0.02, range: 12, sep: 0.05, edge: 0.005, max: Number(process.env.FIT_MAX ?? 0.15), max1: 0.25, floor: -40, ext: 0.08, dip: 6, zcr: Number(process.env.FIT_ZCR ?? 2500), vlen: Number(process.env.FIT_VLEN ?? 3), borrow: Number(process.env.FIT_BORROW ?? 0.25), maxEnd: Number(process.env.FIT_MAXEND ?? 0), pause: 0.15, vowel: Number(process.env.FIT_VOWEL ?? 5), vmin: 0.06, shift: Number(process.env.FIT_SHIFT ?? 0), resid: Number(process.env.FIT_RESID ?? 0.1), lineMap: process.env.FIT_LINEMAP !== '0', hiss: process.env.FIT_HISS !== '0', loud: process.env.FIT_LOUD !== '0', r2: process.env.FIT_R2 !== '0', r2over: Number(process.env.FIT_R2OVER ?? 0.5), r2tail: Number(process.env.FIT_R2TAIL ?? 0.12), r2decay: Number(process.env.FIT_R2DECAY ?? 20), r2edge: Number(process.env.FIT_R2EDGE ?? 0.1), r2loud: Number(process.env.FIT_R2LOUD ?? 12), r2syl: Number(process.env.FIT_R2SYL ?? 0.08), r2back: Number(process.env.FIT_R2BACK ?? 0.1), r2fwd: Number(process.env.FIT_R2FWD ?? 0.15) };
// (round 2's alternative fits, counted: lipsync.ts ALT)
const nR2 = { S: 0, W: 0, SW: 0, N: 0, L: 0, H: 0, HS: 0, nFail: 0 };
const films = filmsA.length ? filmsA : readdirSync(R + '/public/show/timing').filter((f) => /^book-\d/.test(f)).map((f) => f.replace(/\.json$/, ''));
const out: Record<string, Record<number, number[]>> = {};
const isL = (c: string) => /[a-z']/.test(c);
let allBefore: number[] = [];
const vstat: [number, number][] = [];
const lstat: number[] = [];
for (const film of films) {
  const timing = JSON.parse(readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
  let nW = 0, nFit = 0;
  const why = { peaks1: 0, peaksN: 0, far1: 0, farN: 0 };
  const before: number[] = [];
  for (const l of timing.lines ?? []) {
    const c = l.chars;
    if (!c || !l.clip) continue;
    const jf = `${R}/${l.clip.replace(/\.mp3$/, '.json')}`, mp3 = `${R}/${l.clip}`;
    if (!existsSync(jf) || !existsSync(mp3)) continue;
    const a = JSON.parse(readFileSync(jf, 'utf8')).alignment;
    if (!a) continue;
    // the clip's characters without its [tags], whitespace runs as one space, each with its clip index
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
    // the line's characters the same way, each with its index in c.text
    const lin: string[] = [], lIdx: number[] = [];
    [...c.text].forEach((x: string, i: number) => {
      const sp = /\s/.test(x);
      if (sp && (!lin.length || lin[lin.length - 1] === ' ')) return;
      lin.push(sp ? ' ' : x);
      lIdx.push(i);
    });
    const ls = lin.join('').trimEnd();
    const at = plain.join('').indexOf(ls.trimStart());
    if (at < 0) continue;
    const lead = ls.length - ls.trimStart().length;
    // c.text index -> clip index
    const toClip = new Map<number, number>();
    for (let q = lead; q < ls.length; q++) toClip.set(lIdx[q], pIdx[at + q - lead]);
    const cs: number[] = a.character_start_times_seconds, ce: number[] = a.character_end_times_seconds;
    // the clip's energy
    const pcm = spawnSync('ffmpeg', ['-v', 'error', '-i', mp3, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { maxBuffer: 1 << 28 }).stdout as Buffer;
    const x = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2));
    const sr = 16000, H = Math.round(FIT.hop * sr), W = Math.round(FIT.win * sr);
    const nF = Math.max(0, Math.floor((x.length - W) / H));
    const raw = new Float64Array(nF);
    // (each frame's zero-crossing rate, Hz: a vowel's under ~1500, an s's, sh's or f's hiss 3000-7000; FIT.zcr)
    const zcr = new Float64Array(nF);
    for (let f = 0; f < nF; f++) {
      let s = 0, z = 0;
      for (let k = f * H; k < f * H + W; k++) {
        s += (x[k] / 32768) ** 2;
        if (k > f * H && x[k] >= 0 !== x[k - 1] >= 0) z++;
      }
      raw[f] = 20 * Math.log10(Math.sqrt(s / W) + 1e-9);
      zcr[f] = z / (W / sr) / 2;
    }
    const voiced1 = (f: number) => !(FIT.zcr > 0) || zcr[Math.max(0, Math.min(nF - 1, f))] < FIT.zcr;
    // (a vowel is voiced for `vlen` frames each side of its peak: a stop's release burst, one frame, isn't one; "six"'s k at 14)
    const voiced = (f: number) => { for (let g = f - FIT.vlen; g <= f + FIT.vlen; g++) if (!voiced1(g)) return false; return true; };
    const db = raw.map((v, f) => (raw[Math.max(0, f - 1)] + v + raw[Math.min(nF - 1, f + 1)]) / 3);
    const tOf = (f: number) => f * FIT.hop + FIT.win / 2;
    const fits: Record<number, number[]> = {};
    // the words, as lipsync.ts buildTrack cuts them from the characters (and their spans in the clip, for the neighbours)
    const text: string = c.text;
    const ws: { s0: number; k: number; ta: number; tb: number }[] = [];
    {
      let k = 0;
      while (k < text.length) {
        while (k < text.length && !isL(text[k].toLowerCase())) k++;
        const s0 = k;
        while (k < text.length && (isL(text[k].toLowerCase()) || /[A-Z]/.test(text[k]))) k++;
        if (k <= s0) continue;
        const i0 = toClip.get(s0), i1 = toClip.get(k - 1);
        ws.push({ s0, k, ta: i0 === undefined ? NaN : cs[i0], tb: i1 === undefined ? NaN : ce[i1] });
      }
    }
    // (clip -> scene for the whole line: piecewise through every word's two ends, slope 1 past the first and the last; a
    // word's own span maps through its own ends, a point between two words through theirs. Mapped through the word's own ends
    // alone, a peak outside its span (FIT.ext, FIT.borrow) took that word's stretch: "six" (14 38.45) is 0.31 s in the scene's
    // characters against 0.24 in the clip, and its borrowed vowel landed 0.04 s early, on the voice's s; FIT.lineMap)
    const knots: [number, number][] = [];
    for (const w of ws) {
      if (!Number.isFinite(w.ta) || !Number.isFinite(w.tb)) continue;
      for (const [tc, ts] of [[w.ta, c.t0[w.s0]], [w.tb, c.t1[w.k - 1]]] as [number, number][]) {
        const lk = knots[knots.length - 1];
        if (!lk || (tc > lk[0] && ts > lk[1])) knots.push([tc, ts]);
      }
    }
    const lineScene = (t: number) => {
      if (!knots.length) return NaN;
      if (t <= knots[0][0]) return knots[0][1] + (t - knots[0][0]);
      const L = knots[knots.length - 1];
      if (t >= L[0]) return L[1] + (t - L[0]);
      let q = 1;
      while (knots[q][0] < t) q++;
      const [a0, b0] = knots[q - 1], [a1, b1] = knots[q];
      return b0 + ((t - a0) * (b1 - b0)) / (a1 - a0);
    };
    // the k strongest separated peaks between wa and wb (s, clip), each `edge` inside, or null
    const peaksIn = (wa: number, wb: number, k: number) => {
      const f0 = Math.max(1, Math.ceil((wa - FIT.win / 2) / FIT.hop)), f1 = Math.min(nF - 2, Math.floor((wb - FIT.win / 2) / FIT.hop));
      if (f1 - f0 < 4) return null;
      // (FIT.zcr: only voiced frames: the loudest 20 ms of "us", "is", "it's" is often its s, and 262 syllables over the show
      // were fitted to a hiss, the vowel opening on the s; "eighty-six" 14 38.36 and 38.92)
      let top = -Infinity;
      for (let f = f0; f <= f1; f++) if (voiced(f)) top = Math.max(top, db[f]);
      if (top < FIT.floor) return null;
      const cand: number[] = [];
      for (let f = f0; f <= f1; f++) if (voiced(f) && db[f] >= db[f - 1] && db[f] >= db[f + 1] && db[f] > top - FIT.range) cand.push(f);
      cand.sort((p, q) => db[q] - db[p]);
      const pk: number[] = [];
      for (const f of cand) {
        if (pk.every((p) => Math.abs(p - f) * FIT.hop >= FIT.sep)) pk.push(f);
        if (pk.length === k) break;
      }
      if (pk.length !== k) return null;
      const pt = pk.sort((p, q) => p - q).map(tOf);
      return pt.some((p) => p < wa + FIT.edge || p > wb - FIT.edge) ? null : pt;
    };
    // (FIT.borrow: a one-syllable word with no voiced peak in its span or the silence round it takes the last voiced peak of the
    // word before when that word's span holds one more than its syllables, and the word before refits short of it: the
    // aligner ran "eighty"'s y over six's vowel, 14 38.24-38.56 against the voice's i at 38.47-38.63, and put "six" on its "ks")
    const borrow = new Map<number, number>(), endAt = new Map<number, number>();
    if (FIT.borrow > 0)
      for (let wi = 1; wi < ws.length; wi++) {
        const w = ws[wi], pw = ws[wi - 1];
        if (![w.ta, w.tb, pw.ta, pw.tb].every(Number.isFinite)) continue;
        const sp = syllableSpans(text.slice(w.s0, w.k)) as [number, number][] | null, spp = syllableSpans(text.slice(pw.s0, pw.k)) as [number, number][] | null;
        if (!sp || sp.length !== 1 || !spp || !spp.length) continue;
        // (not a word that starts on the lips, b p m f v: squeezed to the new boundary, the B of "But" (09~speed-limits 10.74)
        // never shut)
        if (/^[bpmfv]/i.test(text.slice(w.s0, w.k))) continue;
        const nw = ws[wi + 1];
        if (peaksIn(w.ta, w.tb, 1) || peaksIn(Math.max(w.ta - FIT.ext, pw.tb), Math.min(w.tb + FIT.ext, nw && Number.isFinite(nw.ta) ? nw.ta : Infinity), 1)) continue;
        const pp = peaksIn(pw.ta, Math.max(pw.tb, w.ta), spp.length + 1);
        if (!pp) continue;
        const b = pp[pp.length - 1];
        if (w.ta - b > FIT.borrow) continue;
        borrow.set(wi, b);
        if (process.env.BORROW) console.log(`  borrow: ${film} "${text.slice(pw.s0, pw.k)} ${text.slice(w.s0, w.k)}" ${(w.ta - b).toFixed(3)} s`);
        endAt.set(wi - 1, b - FIT.sep / 2);
      }
    const bound = new Map<number, number>();
    // (FIT.loud: each fitted syllable's peak loudness (dB), for its level against the line's own, written as code 5000 + q)
    const loud: [number, number, number][] = [];
    for (let wi = 0; wi < ws.length; wi++) {
      const { s0, k } = ws[wi];
      const word = text.slice(s0, k);
      const spans = syllableSpans(word) as [number, number][] | null;
      if (!spans || !spans.length) continue;
      const i0 = toClip.get(s0), i1 = toClip.get(k - 1);
      if (i0 === undefined || i1 === undefined) continue;
      nW++;
      const ta = cs[i0], tb = ce[i1];
      // clip -> scene for this word: through its two ends
      const sa = c.t0[s0], sb = c.t1[k - 1];
      const toWord = (t: number) => (tb > ta ? sa + ((t - ta) * (sb - sa)) / (tb - ta) : sa);
      const toScene = (t: number) => (FIT.lineMap && (t < ta || t > tb) && Number.isFinite(lineScene(t)) ? lineScene(t) : toWord(t));
      const cen = spans.map(([q0, q1]) => {
        const j0 = toClip.get(s0 + q0), j1 = toClip.get(s0 + q1);
        return j0 === undefined || j1 === undefined ? NaN : (cs[j0] + ce[j1]) / 2;
      });
      if (cen.some((v) => !Number.isFinite(v))) continue;
      // (inside the word; failing that, into the silence either side of it, `ext` s at most and not into the words round it: the
      // aligner squeezed or shifted some words off their syllables)
      const pw = ws[wi - 1], nw = ws[wi + 1];
      const bw = borrow.get(wi);
      let pt = bw !== undefined ? [bw] : peaksIn(ta, Math.min(tb, endAt.get(wi) ?? tb), spans.length);
      if (!pt) pt = peaksIn(Math.max(ta - FIT.ext, pw && Number.isFinite(pw.tb) ? pw.tb : -Infinity), Math.min(tb + FIT.ext, nw && Number.isFinite(nw.ta) ? nw.ta : Infinity, endAt.get(wi) ?? Infinity), spans.length);
      if (!pt) {
        why[spans.length === 1 ? 'peaks1' : 'peaksN']++;
        continue;
      }
      cen.forEach((v, q) => before.push(v - pt![q]));
      // (a one-syllable word's one peak may move further, `max1`: it lies inside the word, and the aligner's split of the word's
      // letters is the error; a longer word's peaks could be matched to the wrong syllables)
      // (a longer word whose peaks all sit off the aligner's centres by about one shift, `shift` s at most, each within `resid`
      // of it: the aligner placed the whole word late or early, its split inside the word is right)
      const offs = pt.map((p, q) => p - cen[q]);
      const sh = [...offs].sort((p, q) => p - q)[Math.floor(offs.length / 2)];
      const shifted = spans.length > 1 && FIT.shift > 0 && Math.abs(sh) <= FIT.shift && offs.every((o) => Math.abs(o - sh) <= FIT.resid);
      // (a phrase's last word, `pause` s or more before the next word or the line's end: the aligner runs its last letters into
      // the pause, so its last syllable may come `maxEnd` s earlier, "basement." 18 40.17's "-ment" 0.245 s)
      const last = spans.length > 1 && FIT.maxEnd > 0 && (!nw || !Number.isFinite(nw.ta) || nw.ta - tb >= FIT.pause || /[.,!?;:]/.test(text.slice(k, k + 1)));
      const lim = (q: number) => (spans.length === 1 ? FIT.max1 : last && q === spans.length - 1 && offs[q] < 0 ? FIT.maxEnd : FIT.max);
      // (and the word that lent its last peak refits as far as FIT.borrow: its aligner span ran over the next word's vowel)
      const lent = endAt.has(wi);
      if (bw === undefined && !shifted && offs.some((o, q) => Math.abs(o) > (lent ? Math.max(lim(q), FIT.borrow) : lim(q)))) {
        if (process.env.WHY) console.log(`  far: ${word} ${offs.map((o) => o.toFixed(3)).join(' ')} (span ${(tb - ta).toFixed(3)})`);
        why[spans.length === 1 ? 'far1' : 'farN']++;
        continue;
      }
      fits[s0] = pt.map((p) => Math.round(toScene(p) * 1000) / 1000);
      // (a b, p or m between two of its syllables: the clean dip between their peaks, `dip` dB under the softer, as the
      // letter's own time, appended as letter index, time)
      const lw = word.toLowerCase();
      for (let q = 1; q < lw.length - 1; q++) {
        if (!'bpm'.includes(lw[q]) || !'aeiouy'.includes(lw[q - 1]) || !'aeiouy'.includes(lw[q + 1])) continue;
        const g = spans.findIndex(([, q1], gi) => q1 < q && spans[gi + 1] && spans[gi + 1][0] > q);
        if (g < 0) continue;
        const fa = Math.round((pt[g] - FIT.win / 2) / FIT.hop), fb = Math.round((pt[g + 1] - FIT.win / 2) / FIT.hop);
        if (fb - fa < 4) continue;
        let fm = fa + 1;
        for (let f = fa + 1; f < fb; f++) if (db[f] < db[fm]) fm = f;
        if (Math.min(db[fa], db[fb]) - db[fm] < FIT.dip) continue;
        fits[s0].push(q, Math.round(toScene(tOf(fm)) * 1000) / 1000);
      }
      // (PHONETIME, L7: the consonants the lips make (b/p/m, f/v, w, th) at the voice's own time, each letter's CTC span's
      // middle (tools/toyface/phonealign.py), as code 6000 + its index, where the dictionary says the sound, the letter has no
      // closure anchor above and the CTC lies within CT.max of the aligner's letter; lipsync.ts fitWord takes them only where
      // they keep its warp in order)
      const ck = CTC?.[l.clip.replace(/^.*\//, '').replace(/\.mp3$/, '')];
      if (ck) {
        const ph = (CMU_LEXICON[lw.replace(/^'+|'+$/g, '')] ?? CMU_LEXICON[lw.replace(/'s$/, '')] ?? '').split('|')[0].split(' ');
        const has = (...ps: string[]) => ps.some((p) => ph.includes(p));
        const anchored = new Set<number>();
        for (let q = spans.length; q + 1 < fits[s0].length; q += 2) if (fits[s0][q] < 1000) anchored.add(fits[s0][q]);
        for (let q = 0; q < lw.length; q++) {
          const c0 = lw[q];
          const says = 'bpm'.includes(c0) ? has('B', 'P', 'M') : 'fv'.includes(c0) ? has('F', 'V') : c0 === 'w' ? has('W') : c0 === 't' && lw[q + 1] === 'h' ? has('TH', 'DH') : false;
          if (!says || (q > 0 && lw[q - 1] === c0)) continue;
          const ci = toClip.get(s0 + q), sp = ci === undefined ? undefined : ck[String(ci)];
          // (a check: where the energy dip already anchors a b/p/m, how far the CTC's time is from it)
          if (anchored.has(q)) {
            if (sp && ci !== undefined) {
              const ix = fits[s0].findIndex((x, z) => z >= spans.length && (z - spans.length) % 2 === 0 && x === q);
              if (ix >= 0) ctChk.push(toScene((sp[0] + sp[1]) / 2) - fits[s0][ix + 1]);
            }
            continue;
          }
          if (!sp || ci === undefined) continue;
          const tm = (sp[0] + sp[1]) / 2;
          if (Math.abs(tm - (cs[ci] + ce[ci]) / 2) > CT.max) { nCtFar++; continue; }
          fits[s0].push(6000 + q, Math.round(toScene(tm) * 1000) / 1000);
          ctMove.push(toScene(tm) - toScene((cs[ci] + ce[ci]) / 2));
          nCt++;
        }
      }
      // (FIT.vowel > 0: each syllable's vowel group as the voice holds it: round its peak the frames within `vowel` dB of it,
      // no further than halfway to the next peak or the word's edge, at least `vmin` s; written as the group's first letter's
      // index + 1000 and its start, then its last letter's + 2000 and its end, after the closures)
      if (FIT.vowel > 0) {
        const wa = Math.min(ta, pt[0] - FIT.vmin), wb = Math.max(tb, pt[pt.length - 1] + FIT.vmin);
        pt.forEach((p, q) => {
          const lo = q ? (pt[q - 1] + p) / 2 : wa, hi = q < pt.length - 1 ? (p + pt[q + 1]) / 2 : wb;
          const fp = Math.round((p - FIT.win / 2) / FIT.hop), lim = db[fp] - FIT.vowel;
          let f0 = fp, f1 = fp;
          while (f0 > 0 && tOf(f0 - 1) >= lo && db[f0 - 1] >= lim && voiced1(f0 - 1)) f0--;
          while (f1 < nF - 1 && tOf(f1 + 1) <= hi && db[f1 + 1] >= lim && voiced1(f1 + 1)) f1++;
          let v0 = tOf(f0), v1 = tOf(f1);
          if (v1 - v0 < FIT.vmin) { const m = (v0 + v1) / 2; v0 = m - FIT.vmin / 2; v1 = m + FIT.vmin / 2; }
          const [k0, k1] = spans[q];
          vstat.push([v1 - v0, ce[toClip.get(s0 + k1)!] - cs[toClip.get(s0 + k0)!]]);
          fits[s0].push(1000 + k0, Math.round(toScene(v0) * 1000) / 1000, 2000 + k1, Math.round(toScene(v1) * 1000) / 1000);
        });
      }
      // (FIT.borrow: the new boundary between the two words, written for both as code 3000 (the lender's end) and 4000 (the
      // borrower's start); lipsync.ts fitWord moves the word's ends there)
      if (endAt.has(wi) && borrow.has(wi + 1)) {
        // (FIT.hiss: when the lender ends on a vowel and the borrower starts on a voiceless fricative (s, f, sh, a soft c), the
        // boundary is where the hiss starts between the two peaks, not their midpoint: "eighty six" (14 38.3), the voice's s
        // 38.31-38.45 and the midpoint 38.37, so six's s was drawn for one frame)
        let tb2 = (pt[pt.length - 1] + borrow.get(wi + 1)!) / 2;
        const nxt = ws[wi + 1] ? text.slice(ws[wi + 1].s0, ws[wi + 1].k) : '';
        if (FIT.hiss && /[aeiouy]$/i.test(word) && /^(s|f|sh|c[eiy])/i.test(nxt)) {
          const fa = Math.round((pt[pt.length - 1] - FIT.win / 2) / FIT.hop), fb = Math.round((borrow.get(wi + 1)! - FIT.win / 2) / FIT.hop);
          for (let f = fa + Math.round(FIT.sep / 2 / FIT.hop); f < fb; f++)
            if (!voiced1(f) && db[f] > FIT.floor) {
              tb2 = tOf(f);
              break;
            }
        }
        const T = Math.round(toScene(tb2) * 1000) / 1000;
        fits[s0].push(3000, T);
        bound.set(wi + 1, T);
      }
      if (bw !== undefined && bound.has(wi)) fits[s0].push(4000, Math.round((bound.get(wi)! + 0.01) * 1000) / 1000);
      if (FIT.loud) pt.forEach((p, q) => loud.push([s0, q, db[Math.max(0, Math.min(nF - 1, Math.round((p - FIT.win / 2) / FIT.hop)))]]));
      nFit++;
    }
    // (FIT.loud: a syllable's peak against the line's median syllable peak, dB, as code 5000 + its syllable's index and the
    // difference; within one clip the levels compare (a take is level-matched as a whole, so across lines they don't): June's
    // "six" (14 38.5) is said 9 dB under the line, its "i" nearly whispered, and opened as wide as "EIGH"; lipsync.ts LOUD)
    if (FIT.loud && loud.length >= 3) {
      const med = [...loud.map((x) => x[2])].sort((p, q) => p - q)[Math.floor(loud.length / 2)];
      for (const [s0, q, d] of loud) {
        const rel = Math.round((d - med) * 10) / 10;
        if (Math.abs(rel) >= 0.5) fits[s0].push(5000 + q, rel);
        lstat.push(rel);
        if (process.env.LOUD) console.log(`  loud: ${film} ${text.slice(s0, s0 + 14).split(/[^A-Za-z']/)[0]} [${q}] ${rel.toFixed(1)} dB`);
      }
    }
    // ROUND 2 (pixar-lips r2; lipsync.ts ALT): the alternative fits, each under the word's first character + its key, read only
    // with their switches on (the fits above are as they were): S a word with its syllabic consonant one more syllable
    // (SYLLABIC), W a word the aligner misplaced moved to the CTC letters' span (WORD_SPAN), SW both, N a number's words
    // (NUMBERS), L letters said by name (LETTERS)
    if (FIT.r2) {
      const medL = loud.length >= 3 ? [...loud.map((x) => x[2])].sort((p, q) => p - q)[Math.floor(loud.length / 2)] : NaN;
      const r3 = (t: number) => Math.round(t * 1000) / 1000;
      const ck = CTC?.[l.clip.replace(/^.*\//, '').replace(/\.mp3$/, '')];
      // (the line's true placement, scene = clip + off: its interior words keep their aligned times (tools/voice/align.ts
      // fitToSpan fits only the first and the last word), else the last word's first letter, else the clip's own onset as
      // tools/voice/assemble.ts trim() finds it)
      let off = NaN;
      {
        const wsp = [...text.matchAll(/\S+/g)];
        const ref = wsp.length >= 2 ? wsp[1].index! : -1;
        const ci = ref >= 0 ? toClip.get(ref) : undefined;
        if (ci !== undefined) off = c.t0[ref] - cs[ci];
        else {
          const hop = 160, nf2 = Math.ceil(x.length / hop), rms = new Float64Array(nf2);
          let peak = 0;
          for (let f = 0; f < nf2; f++) { let s = 0; const a0 = f * hop, b0 = Math.min(x.length, a0 + hop); for (let i = a0; i < b0; i++) s += (x[i] / 32768) ** 2; rms[f] = Math.sqrt(s / Math.max(1, b0 - a0)); peak = Math.max(peak, rms[f]); }
          const thr = Math.max(peak * 10 ** (-45 / 20), 10 ** (-70 / 20));
          const lead0 = /^\s*\[/.test(a.characters.join(''));
          let s0c = 0;
          for (let i = 0, dp = 0; i < a.characters.length; i++) { const ch = a.characters[i]; if (ch === '[') dp++; else if (ch === ']') dp--; else if (dp === 0 && !/\s/.test(ch)) { s0c = cs[i]; break; } }
          const sounds: [number, number][] = [];
          for (let f = 0; f < nf2; f++) { if (!(rms[f] > thr)) continue; const L = sounds[sounds.length - 1]; if (L && (f - L[1]) * 0.01 <= 0.2) L[1] = f + 1; else sounds.push([f, f + 1]); }
          const keep = sounds.filter(([p0, p1]) => (p1 - p0) * 0.01 >= 0.08 && p1 * 0.01 > (lead0 ? 0 : s0c - 0.4));
          off = l.t0 - Math.max(0, (keep.length ? keep[0][0] * 0.01 : s0c) - 0.04);
        }
      }
      const dbAt = (t: number) => db[Math.max(0, Math.min(nF - 1, Math.round((t - FIT.win / 2) / FIT.hop)))];
      /** a word's alternative fit: `k` peaks inside [wa, wb] (or `ext` round it, not into [pw, nw]), each within `lim` of `cen`
       *  (the letters' syllable centres, clip time) if given; then a plain word's b/p/m dips and CTC consonants (`lw` its letters,
       *  `cli` a letter's clip character), the vowels' spans and the syllables' loudness (codes as above) */
      const altFit = (o: { wa: number; wb: number; pw: number; nw: number; spans: [number, number][]; cen?: number[]; lim: number; toSc: (t: number) => number; lw?: string; cli?: (q: number) => number | undefined; vwa?: number; vwb?: number }) => {
        const k = o.spans.length;
        let pt = peaksIn(o.wa, o.wb, k);
        if (!pt) pt = peaksIn(Math.max(o.wa - FIT.ext, o.pw), Math.min(o.wb + FIT.ext, o.nw), k);
        if (!pt || (o.cen && pt.some((p, q) => Math.abs(p - o.cen![q]) > o.lim))) return null;
        const f = pt.map((p) => r3(o.toSc(p)));
        if (o.lw)
          for (let q = 1; q < o.lw.length - 1; q++) {
            if (!'bpm'.includes(o.lw[q]) || !'aeiouy'.includes(o.lw[q - 1]) || !'aeiouy'.includes(o.lw[q + 1])) continue;
            const g = o.spans.findIndex(([, q1], gi) => q1 < q && o.spans[gi + 1] && o.spans[gi + 1][0] > q);
            if (g < 0) continue;
            const fa = Math.round((pt[g] - FIT.win / 2) / FIT.hop), fb = Math.round((pt[g + 1] - FIT.win / 2) / FIT.hop);
            if (fb - fa < 4) continue;
            let fm = fa + 1;
            for (let fr = fa + 1; fr < fb; fr++) if (db[fr] < db[fm]) fm = fr;
            if (Math.min(db[fa], db[fb]) - db[fm] < FIT.dip) continue;
            f.push(q, r3(o.toSc(tOf(fm))));
          }
        if (o.lw && o.cli && ck) {
          const ph = (CMU_LEXICON[o.lw.replace(/^'+|'+$/g, '')] ?? CMU_LEXICON[o.lw.replace(/'s$/, '')] ?? '').split('|')[0].split(' ');
          const has = (...ps: string[]) => ps.some((p) => ph.includes(p));
          const anchored = new Set<number>();
          for (let q = k; q + 1 < f.length; q += 2) if (f[q] < 1000) anchored.add(f[q]);
          for (let q = 0; q < o.lw.length; q++) {
            const c0 = o.lw[q];
            const says = 'bpm'.includes(c0) ? has('B', 'P', 'M') : 'fv'.includes(c0) ? has('F', 'V') : c0 === 'w' ? has('W') : c0 === 't' && o.lw[q + 1] === 'h' ? has('TH', 'DH') : false;
            if (!says || (q > 0 && o.lw[q - 1] === c0) || anchored.has(q)) continue;
            const ci = o.cli(q), sp = ci === undefined ? undefined : ck[String(ci)];
            if (!sp || ci === undefined) continue;
            const tm = (sp[0] + sp[1]) / 2;
            if (Math.abs(tm - (cs[ci] + ce[ci]) / 2) > CT.max && o.vwa === undefined) continue;
            f.push(6000 + q, r3(o.toSc(tm)));
          }
        }
        if (FIT.vowel > 0) {
          const wa = Math.min(o.vwa ?? o.wa, pt[0] - FIT.vmin), wb = Math.max(o.vwb ?? o.wb, pt[pt.length - 1] + FIT.vmin);
          pt.forEach((p, q) => {
            const lo = q ? (pt![q - 1] + p) / 2 : wa, hi = q < pt!.length - 1 ? (p + pt![q + 1]) / 2 : wb;
            const fp = Math.round((p - FIT.win / 2) / FIT.hop), lim = db[fp] - FIT.vowel;
            let f0 = fp, f1 = fp;
            while (f0 > 0 && tOf(f0 - 1) >= lo && db[f0 - 1] >= lim && voiced1(f0 - 1)) f0--;
            while (f1 < nF - 1 && tOf(f1 + 1) <= hi && db[f1 + 1] >= lim && voiced1(f1 + 1)) f1++;
            let v0 = tOf(f0), v1 = tOf(f1);
            if (v1 - v0 < FIT.vmin) { const m = (v0 + v1) / 2; v0 = m - FIT.vmin / 2; v1 = m + FIT.vmin / 2; }
            f.push(1000 + o.spans[q][0], r3(o.toSc(v0)), 2000 + o.spans[q][1], r3(o.toSc(v1)));
          });
        }
        if (Number.isFinite(medL))
          pt.forEach((p, q) => {
            const rel = Math.round((dbAt(p) - medL) * 10) / 10;
            if (Math.abs(rel) >= 0.5) f.push(5000 + q, rel);
          });
        return { f, pt };
      };
      const r2w: { a: number; k: number; text: string; say?: string[]; letters?: boolean }[] = speechWords(text);
      // (each word's span as the mouth plays it, clip time through the true placement; WORD_SPAN's moves replace theirs)
      const span = r2w.map((w) => [c.t0[w.a] - off, c.t1[w.k - 1] - off] as [number, number]);
      // (each word's CTC span, its first letter's start to its last's end, where its letters have them)
      const ctcSpan = r2w.map((w) => {
        if (!ck || w.say || w.letters) return null;
        const v = [...w.text].map((ch, q) => (/[A-Za-z]/.test(ch) ? ck[String(toClip.get(w.a + q))] : undefined)).filter((u): u is [number, number] => !!u);
        return v.length ? ([v[0][0], v[v.length - 1][1]] as [number, number]) : null;
      });
      for (let wi = 0; wi < r2w.length; wi++) {
        const w = r2w[wi];
        const pw = wi > 0 ? span[wi - 1][1] : -Infinity, nw = wi + 1 < r2w.length ? span[wi + 1][0] : Infinity;
        const toSc = (t: number) => t + off;
        if (w.say) {
          // NUMBERS: all the words' syllables in the digits' span, in turn; each word from half way between its first peak and
          // the word before's last to half way to the next's (its letters an even share of the digits' until then)
          const subs: [number, number][][] = w.say.map((s: string) => syllableSpans(s) as [number, number][]);
          const all = altFit({ wa: span[wi][0], wb: span[wi][1], pw, nw, spans: subs.flat(), lim: Infinity, toSc });
          if (!all) { nR2.nFail++; continue; }
          let q0 = 0;
          subs.forEach((sp, j) => {
            const pt = all.pt.slice(q0, q0 + sp.length);
            const ws = j === 0 ? span[wi][0] : (all.pt[q0 - 1] + pt[0]) / 2, we = j === subs.length - 1 ? span[wi][1] : (pt[pt.length - 1] + all.pt[q0 + sp.length]) / 2;
            const sub = altFit({ wa: ws, wb: we, pw: ws, nw: we, spans: sp, lim: Infinity, toSc });
            if (sub) fits[w.a + ALT.N + 10000 * j] = [...sub.f, 4000, r3(toSc(ws)), 3000, r3(toSc(we))];
            q0 += sp.length;
          });
          nR2.N++;
          continue;
        }
        if (w.letters) {
          // LETTERS: the names' vowels, one peak each, in the letters' span
          const S = lettersSaid(w.text);
          const f = altFit({ wa: span[wi][0], wb: span[wi][1], pw, nw, spans: S.spans, lim: Infinity, toSc });
          if (f) { fits[w.a + ALT.L] = f.f; nR2.L++; } else nR2.nFail++;
          continue;
        }
        const word = w.text, lw = word.toLowerCase();
        const sp0 = syllableSpans(word) as [number, number][] | null;
        if (!sp0 || !sp0.length) continue;
        const p = syllabicOf(word);
        const spS = p === null ? null : [...sp0, [p, p] as [number, number]].sort((u, v) => u[0] - v[0]);
        // (HIATUS, anim-r2: the word with its two side-by-side vowels split, one more syllable; null where it has none)
        const spH0 = hiatusOf?.(word) ? (syllableSpans(word, true) as [number, number][] | null) : null;
        const spH = spH0 && spH0.length > sp0.length ? spH0 : null;
        const cli = (q: number) => toClip.get(w.a + q);
        // WORD_SPAN: the CTC letters' span against the mouth's, where they disagree and the voice is there
        let moved: [number, number] | null = null;
        if (ck) {
          const ct = [...lw].map((ch, q) => (/[a-z]/.test(ch) ? ck[String(cli(q))] : undefined));
          const got = ct.filter((v): v is [number, number] => !!v);
          const letters = [...lw].filter((ch) => /[a-z]/.test(ch)).length;
          const mono = got.every((v, q) => q === 0 || v[0] >= got[q - 1][0]);
          if (got.length >= Math.max(1, Math.ceil(letters * 0.6)) && mono) {
            const c0 = got[0][0], c1 = Math.max(got[got.length - 1][1], c0 + 0.04);
            const [ma, mb] = span[wi];
            const fr = (t: number) => Math.max(0, Math.min(nF - 1, Math.round((t - FIT.win / 2) / FIT.hop)));
            const mx = (t0: number, t1: number) => {
              let m = -Infinity;
              for (let f = fr(t0); f <= fr(t1); f++) m = Math.max(m, db[f]);
              return m;
            };
            const top = mx(c0, c1);
            // (the voice's own onset of the word before the CTC's first letter (as far back as it stays within `r2decay` dB of the
            // word's loudest, not into the word before), and where its sound ends after the last (until it falls under that for
            // 0.05 s); the share of [a, b] that's quiet)
            // (the words round it: as the mouth plays them, and their CTC spans)
            const pc = ctcSpan[wi - 1]?.[1] ?? -Infinity, nc = ctcSpan[wi + 1]?.[0] ?? Infinity;
            // (at most `r2back` s before the CTC's first letter and `r2fwd` after its last: further, it ran through a breath or a
            // performed sigh round the word, "Even" 17 0.56 s early on Felix's sigh)
            const onsetBack = (t: number) => {
              let f = fr(t);
              while (f > 0 && tOf(f - 1) > Math.max(pw, pc, t - FIT.r2back) + 0.01 && db[f - 1] >= top - FIT.r2decay) f--;
              return tOf(f);
            };
            const decayEnd = (t: number, lim: number) => {
              let f = fr(t), quiet = 0, fe = f;
              for (; f <= fr(Math.min(lim, t + FIT.r2fwd)) && quiet * FIT.hop < 0.05; f++) if (db[f] >= top - FIT.r2decay) (fe = f), (quiet = 0); else quiet++;
              return tOf(fe);
            };
            const quietFrac = (a0: number, b0: number) => {
              let n = 0, q = 0;
              for (let f = fr(a0); f <= fr(b0); f++, n++) if (db[f] < top - FIT.r2decay) q++;
              return n ? q / n : 0;
            };
            const bf = fits[w.a] as number[] | undefined;
            // (the mouth's own start and end: the fit's moved ends (FIT.borrow's 4000, 3000), else its letters')
            const code = (cd: number, v: number) => (bf ? bf.slice(sp0.length).reduce((u, x, q, arr) => (q % 2 === 0 && x === cd ? arr[q + 1] - off : u), v) : v);
            const st = code(4000, ma), en = code(3000, mb);
            let na = st, nb = en;
            const why: string[] = [];
            const squeezed = mb - ma < 0.025 * letters && c1 - c0 > (mb - ma) * 1.5;
            const ov = Math.max(0, Math.min(en, c1) - Math.max(st, c0)) / (c1 - c0);
            // (each syllable's centre by the CTC's letters, against the fit's: a fit on a breath or the next word, "So," 09~speed-limits
            // on the "no"'s onset, "Something" 09 both syllables on its last 0.07 s)
            const ctSyl = sp0.map(([q0, q1]) => { const v = ct.slice(q0, q1 + 1).filter((u): u is [number, number] => !!u); return v.length ? (v[0][0] + v[v.length - 1][1]) / 2 : NaN; });
            const fitOff = bf ? bf.slice(0, sp0.length).some((t, q) => Number.isFinite(ctSyl[q]) && Math.abs(t - toSc(ctSyl[q])) > FIT.r2syl) : true;
            if ((ov < FIT.r2over || squeezed) && fitOff) {
              // (the whole word elsewhere: the mouth misses most of the CTC's span and its fit (if any) isn't on the CTC's syllables)
              (na = onsetBack(c0) - 0.02), (nb = Math.max(c1, decayEnd(c1, Math.min(nw, nc - 0.01, c1 + 0.3))) + 0.03);
              why.push('moved');
            } else {
              // (its start: earlier where the voice speaks before the mouth opens (loud from the CTC's first letter, after the word
              // before); later where the mouth opens in the silence before the voice (FIT.borrow's boundary half way between two
              // peaks: "It" 02 5.70, Felix's "Lincoln. It cited", 0.3 s before the voice's "It"))
              if (st - c0 >= FIT.r2edge && c0 >= pw - 0.005 && mx(c0, st - 0.03) >= top - FIT.r2loud) (na = onsetBack(c0) - 0.02), why.push('start earlier');
              else if (c0 - st >= FIT.r2edge && quietFrac(st, c0 - 0.05) >= 0.8) (na = Math.max(st, onsetBack(c0)) - 0.02), why.push('start later');
              // (its end: earlier where its last letter was given the pause after it ("no." 17 2.0-2.48 against the voice's
              // 1.52-1.72, the jaw held open through the silence), where the voice's sound of it ends: from the CTC's last letter until
              // it falls `r2decay` dB under the word's loudest for 0.05 s; later where the voice still says it after the mouth's end)
              if (en - c1 >= FIT.r2tail && nw >= en - 0.01) {
                const ve = Math.max(c1, decayEnd(c1, Math.min(en, nc - 0.01))) + 0.03;
                if (en - ve >= FIT.r2tail) (nb = ve), why.push('end earlier');
              } else if (c1 - en >= FIT.r2edge && c1 <= nw + 0.005 && mx(en + 0.03, c1) >= top - FIT.r2loud) (nb = c1 + 0.02), why.push('end later');
            }
            if (why.length) {
              na = Math.max(na, pw + 0.01);
              nb = Math.min(nb, nw - 0.01, nc + 0.01);
              // (the voice is there: the word is loud in its CTC span)
              if (nb - na >= 0.04 && top > (Number.isFinite(medL) ? medL : -30) - 15) {
                moved = [na, nb];
                if (process.env.R2) console.log(`  ${why.join(', ')}: ${film} ${l.speaker} "${word}" mouth ${toSc(st).toFixed(3)}-${toSc(en).toFixed(3)} -> ${toSc(na).toFixed(3)}-${toSc(nb).toFixed(3)} (ctc ${toSc(c0).toFixed(3)}-${toSc(c1).toFixed(3)})${squeezed ? ' (squeezed)' : ''}`);
              }
            }
          }
        }
        const base = { pw, nw, toSc, lw, cli };
        if (moved) {
          // (no peak per syllable in the new span: the word still moves, its letters as the aligner spread them, a fit whose
          // centres are NaN, which lipsync.ts fitWord never takes)
          const fW = altFit({ ...base, wa: moved[0], wb: moved[1], vwa: moved[0], vwb: moved[1], spans: sp0, lim: Infinity });
          fits[w.a + ALT.W] = [...(fW ? fW.f : sp0.map(() => NaN)), 4000, r3(toSc(moved[0])), 3000, r3(toSc(moved[1]))];
          span[wi] = moved;
          nR2.W++;
          if (!fW) nR2.nFail++;
          if (spS) {
            const fSW = altFit({ ...base, wa: moved[0], wb: moved[1], vwa: moved[0], vwb: moved[1], spans: spS, lim: Infinity });
            if (fSW) { fits[w.a + ALT.SW] = [...fSW.f, 4000, r3(toSc(moved[0])), 3000, r3(toSc(moved[1]))]; nR2.SW++; }
          }
          // (a syllabic word moved still gets its S fit below, for SYLLABIC with WORD_SPAN off)
          if (!spS) continue;
        }
        if (spS || (spH && !moved)) {
          // SYLLABIC: one more peak for the consonant, in the word's own span (as the fit above, by the aligner's letters)
          const i0 = toClip.get(w.a), i1 = toClip.get(w.k - 1);
          if (i0 === undefined || i1 === undefined) continue;
          const ta = cs[i0], tb = ce[i1], sa = c.t0[w.a], sb = c.t1[w.k - 1];
          const toWord = (t: number) => (tb > ta ? sa + ((t - ta) * (sb - sa)) / (tb - ta) : sa);
          const toScW = (t: number) => (FIT.lineMap && (t < ta || t > tb) && Number.isFinite(lineScene(t)) ? lineScene(t) : toWord(t));
          const pwc = wi > 0 ? (toClip.get(r2w[wi - 1].k - 1) !== undefined ? ce[toClip.get(r2w[wi - 1].k - 1)!] : -Infinity) : -Infinity;
          const nwc = wi + 1 < r2w.length ? (toClip.get(r2w[wi + 1].a) !== undefined ? cs[toClip.get(r2w[wi + 1].a)!] : Infinity) : Infinity;
          const own = (spans: [number, number][]) => altFit({ wa: ta, wb: tb, pw: pwc, nw: nwc, spans, lim: FIT.max, toSc: toScW, lw, cli, cen: spans.map(([q0, q1]) => { const j0 = cli(q0), j1 = cli(q1); return j0 === undefined || j1 === undefined ? NaN : (cs[j0] + ce[j1]) / 2; }) });
          if (spS) {
            const fS = own(spS);
            if (fS) { fits[w.a + ALT.S] = fS.f; nR2.S++; } else nR2.nFail++;
          }
          // HIATUS (anim-r2): the split's syllables on the voice's own peaks, in the word's own span, as SYLLABIC's (ALT.H; with
          // its syllabic consonant too, ALT.HS); no fit where the voice gives the split no peak of its own
          if (spH && !moved) {
            const fH = own(spH);
            if (fH) { fits[w.a + ALT.H] = fH.f; nR2.H++; } else nR2.nFail++;
            if (p !== null) {
              const fHS = own([...spH, [p, p] as [number, number]].sort((u, v) => u[0] - v[0]));
              if (fHS) { fits[w.a + ALT.HS] = fHS.f; nR2.HS++; } else nR2.nFail++;
            }
            if (process.env.HIATUS) console.log(`  hiatus: ${film} ${l.speaker} "${word}" ${fH ? fH.f.slice(0, spH.length).join(' ') : 'no fit'}`);
          }
        }
      }
    }
    if (Object.keys(fits).length) out[`${l.clip.replace(/^.*\//, '').replace(/\.mp3$/, '')}@${c.t0[0].toFixed(3)}`] = fits;
  }
  const v = before.map(Math.abs);
  const med = [...before].sort((p, q) => p - q)[Math.floor(before.length / 2)] ?? 0;
  console.log(`${film.padEnd(22)} words ${nW}, fitted ${nFit} (unfitted: no peak per syllable ${why.peaks1} one-syllable / ${why.peaksN} longer, too far ${why.far1} / ${why.farN}); the aligner's syllable centres vs the clean peaks: median ${med.toFixed(3)} s, mean |off| ${(v.reduce((s, x) => s + x, 0) / Math.max(1, v.length)).toFixed(3)}, within 1 frame ${(v.filter((x) => x < 1 / 30).length / Math.max(1, v.length)).toFixed(2)}`);
  allBefore = allBefore.concat(before);
}
if (lstat.length) {
  const so = [...lstat].sort((p, q) => p - q), at = (f: number) => so[Math.floor(f * (so.length - 1))].toFixed(1);
  console.log(`syllable loudness against its line (dB): ${so.length}; p5 ${at(0.05)}, p25 ${at(0.25)}, median ${at(0.5)}, p75 ${at(0.75)}, p95 ${at(0.95)}`);
}
if (vstat.length) {
  const med = (a: number[]) => [...a].sort((p, q) => p - q)[Math.floor(a.length / 2)];
  console.log(`vowel spans: ${vstat.length}; the voice's median ${med(vstat.map((v) => v[0])).toFixed(3)} s, the aligner's letters' ${med(vstat.map((v) => v[1])).toFixed(3)} s; the voice's longer in ${vstat.filter((v) => v[0] > v[1] + 0.02).length}, shorter in ${vstat.filter((v) => v[0] < v[1] - 0.02).length}`);
}
const body = Object.entries(out).map(([key, fits]) => `  '${key}': { ${Object.entries(fits).map(([i, f]) => `${i}: [${f.join(', ')}]`).join(', ')} },`).join('\n');
const head = `// generated by tools/toyface/speechalign.mts, don't edit by hand: npx tsx tools/toyface/speechalign.mts (after a new voice take, mix or retime)
/** each line's (\`<clip key>@<its first character's time>\`) words (by their first character's index in the line's chars): the
 *  syllables' centres in final scene time, fitted to the clean voice clip's energy, then any b/p/m between two syllables as its
 *  letter's index in the word and its closure's time, and the codes lipsync.ts fitWord reads (1000/2000 + a letter: a vowel's
 *  start/end; 3000/4000: the word's end/start; 5000 + a syllable: its loudness; 6000 + a letter: a b/p/m, f/v, w or th at the
 *  voice's own time from the CTC letters, PHONETIME) (lipsync.ts SPEECH_ALIGN) */
export const SPEECH_ALIGN: Record<string, Record<number, number[]>> = {
${body}
};
`;
if (!filmsA.length || process.env.WRITE === '1') writeFileSync(`${R}/src/show/speech-align.ts`, head);
if (CTC) {
  const q = (a: number[], f: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(f * (a.length - 1))] : NaN);
  const ab = (a: number[]) => a.map(Math.abs);
  console.log(`consonant anchors from the CTC letters (PHONETIME): ${nCt}; left out, over ${CT.max} s from the aligner's letter: ${nCtFar}; the CTC against the aligner's letter: median ${q(ctMove, 0.5).toFixed(3)} s, |off| median ${q(ab(ctMove), 0.5).toFixed(3)}, p90 ${q(ab(ctMove), 0.9).toFixed(3)}`);
  console.log(`  check: the CTC's b/p/m against the energy dip's closure (${ctChk.length} letters both have): median ${q(ctChk, 0.5).toFixed(3)} s, |off| median ${q(ab(ctChk), 0.5).toFixed(3)}, within a frame ${(ctChk.filter((x) => Math.abs(x) < 1 / 30).length / Math.max(1, ctChk.length)).toFixed(2)}`);
}
if (FIT.r2) console.log(`round 2's alternative fits (lipsync.ts ALT): syllabic ${nR2.S}, moved ${nR2.W} (and syllabic ${nR2.SW}), numbers ${nR2.N}, letters ${nR2.L}; anim-r2's hiatus ${nR2.H} (and syllabic ${nR2.HS}); not fitted ${nR2.nFail}`);
const v = allBefore.map(Math.abs);
console.log(`all: ${Object.keys(out).length} lines; mean |off| ${(v.reduce((s, x) => s + x, 0) / Math.max(1, v.length)).toFixed(3)} s over ${v.length} syllables${!filmsA.length || process.env.WRITE === '1' ? '; wrote src/show/speech-align.ts' : ' (not written: films given; WRITE=1 to write)'}`);
