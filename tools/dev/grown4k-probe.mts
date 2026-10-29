// grown-3d frames at a size: npx tsx tools/dev/grown4k-probe.mts <w> <h> <t,t,t>  -> bytes per frame (PROBE_BASE: the studio server, default :5287)
import { chromium } from 'playwright-core';
const { NO_APP_COPY, openRenderPage, grab } = await import('../../render/browser.ts');
const [w, h] = [Number(process.argv[2]), Number(process.argv[3])];
const ts = process.argv[4].split(',').map(Number);
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--force-color-profile=srgb', '--autoplay-policy=no-user-gesture-required', NO_APP_COPY] });
const { page } = await openRenderPage(browser, process.env.PROBE_BASE ?? 'http://127.0.0.1:5287', 'grown-3d', w, h, '&hud=0&lyrics=0&grain=0.6&spp=3', true);
const info = await page.evaluate(() => { const c = document.querySelector('canvas') as HTMLCanvasElement; const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGL2RenderingContext | null;
  return { cw: c.width, ch: c.height, maxTex: gl?.getParameter(gl.MAX_TEXTURE_SIZE), maxRb: gl?.getParameter(gl.MAX_RENDERBUFFER_SIZE), maxVp: gl ? Array.from(gl.getParameter(gl.MAX_VIEWPORT_DIMS)) : null }; });
console.log(w, h, JSON.stringify(info));
for (const t of ts) {
  const a = Date.now();
  const b = await grab(page, t, 'image/jpeg', 0.9);
  console.log(t, 'bytes', b.length, 'secs', ((Date.now() - a) / 1000).toFixed(1));
}
await browser.close().catch(() => {});
process.exit(0);
