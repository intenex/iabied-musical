// keys.mts <wt> film speaker t0 t1 (npx tsx tools/toyface/keys.mts $PWD book-01 FELIX 86.9 87.3) : the jaw and lip keys over [t0, t1], then per-frame (30 fps) jaw and shapes
const [R, film, spk, aS, bS] = process.argv.slice(2);
const a = Number(aS), b = Number(bS);
const fs = await import('node:fs');
const { lipsyncAt, lipKeysOf } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const timing = JSON.parse(fs.readFileSync(R + '/public/show/timing/' + film + '.json', 'utf8'));
const scene = { timing } as any;
for (const l of timing.lines) if (l.speaker === spk && l.t1 > a && l.t0 < b) {
  const ws = l.words.filter((w: any) => w.t1 > a && w.t0 < b);
  console.log(ws.map((w: any) => `${w.text}[${w.t0.toFixed(2)}-${w.t1.toFixed(2)}]`).join(' '));
  if (l.chars) { let s = ''; for (let k = 0; k < l.chars.text.length; k++) if (l.chars.t0[k] >= a - 0.01 && l.chars.t0[k] < b) s += `${l.chars.text[k]}${l.chars.t0[k].toFixed(3)} `; console.log(s); }
}
const tr = lipKeysOf(scene, spk);
for (const k of tr.jaw) if (k.t1 > a - 0.1 && k.t0 < b) console.log('JAW', k.t0.toFixed(3), k.tn.toFixed(3), k.te.toFixed(3), k.t1.toFixed(3), 'J', k.J.toFixed(2));
for (const k of tr.lips) if (k.t1 > a - 0.1 && k.t0 < b) console.log('LIP', k.shape.padEnd(6), k.t0.toFixed(3), k.t1.toFixed(3), k.close ? 'close' : '', k.vowel ? 'vowel' : '', k.holdTo !== undefined ? 'holdTo ' + k.holdTo.toFixed(3) : '', k.riseFrom !== undefined ? 'riseFrom ' + k.riseFrom.toFixed(3) : '', k.fall !== undefined ? 'fall ' + k.fall : '');
for (let t = Math.round(a * 30) / 30; t <= b; t += 1 / 30) {
  const r = lipsyncAt(scene, spk, t); const c = r.ch as Record<string, number>;
  const top = Object.entries(c).filter(([k, v]) => v > 0.2 && k !== 'jawOpen' && !k.endsWith('R') && k !== 'mouthSide' && !/RollIn|lipPress/.test(k)).map(([k, v]) => k.replace(/L$/, '').replace('lipCornerPull', 'smile').replace('upperLipRaise', 'ulr').replace('lipStretch', 'str').replace('mouthClose', 'CLOSE') + v.toFixed(2)).join(',');
  console.log(t.toFixed(3), 'jaw', (c.jawOpen ?? 0).toFixed(2), 'raw', r.jaw.toFixed(2), top);
}
