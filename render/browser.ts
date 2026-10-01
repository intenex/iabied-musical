import { chromium, type Browser, type Page } from 'playwright-core';

/** Launch headless Chrome with GPU so WebGL + canvas match live rendering. */
export async function launch(): Promise<Browser> {
  return chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--use-angle=metal',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-gpu-rasterization',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--force-color-profile=srgb',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
}

export async function openRenderPage(browser: Browser, base: string, video: string, w: number, h: number, extra = '', strict = false): Promise<{ page: Page; duration: number }> {
  const page = await browser.newPage({ viewport: { width: Math.ceil(w / 2), height: Math.ceil(h / 2) }, deviceScaleFactor: 2 });
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.type(), m.text());
  });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`${base}/studio/?mode=render&video=${video}&w=${w}&h=${h}${extra}`);
  const { duration, errors } = await page.evaluate(() => window.__ready);
  // a section that failed to load or set up renders as a red error card: a release
  // render (strict) refuses to ship that; stills just warn
  if (errors?.length && !strict) console.log('[sections failed]', errors.join(' | '));
  if (errors?.length && strict && process.env.ALLOW_SECTION_ERRORS !== '1') {
    await page.close();
    throw new Error(`sections failed on ${video} (${w}x${h}):\n  ${errors.join('\n  ')}\n(set ALLOW_SECTION_ERRORS=1 to render anyway)`);
  }
  return { page, duration };
}

export async function grab(page: Page, t: number, type = 'image/png', quality = 0.95): Promise<Buffer> {
  const b64 = await page.evaluate(
    async ([tt, ty, q]) => {
      await window.__render(tt as number);
      return window.__grab(ty as string, q as number);
    },
    [t, type, quality] as const,
  );
  return Buffer.from(b64, 'base64');
}
