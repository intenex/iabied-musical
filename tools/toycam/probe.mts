// usage: npx tsx tools/toycam/probe.mts <video> <t,t,...> <base> -> at each time, per actor: the head (headWorld), the face
// point (faceWorld), the look target and the hands, from the pose log (&toyposelog), one JSON line each (probepair.sh)
import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('../..', import.meta.url));
const { launch, openRenderPage } = await import(R + '/render/browser.ts');
const [video, tsArg, base] = process.argv.slice(2);
const ts = tsArg.split(',').map(Number);
const browser = await launch();
const { page } = await openRenderPage(browser, base, video, 384, 216, '&toyqa=1&toyposelog');
await page.evaluate(() => ((window as any).__toyQA.fast = true));
const rows: any[] = await page.evaluate(async (ts: number[]) => {
  const out: any[] = [];
  for (const t of ts) {
    (globalThis as any).__toyPoseLog = [];
    await (window as any).__render(t);
    const last: Record<string, any> = {};
    for (const r of (globalThis as any).__toyPoseLog) if (Math.abs(r.t - t) < 1e-6) last[r.id] = r;
    for (const [id, r] of Object.entries(last)) out.push({ t, id, hw: r.hw, fw: r.fw, look: r.look ?? null, hR: r.j?.handR, hL: r.j?.handL });
  }
  return out;
}, ts);
await browser.close();
for (const r of rows) console.log(JSON.stringify(r));
