import { chromium, type Browser, type Page } from 'playwright-core';

/**
 * Stops Chrome copying its whole 1.4 GB app into
 * /var/folders/…/X/com.google.Chrome.code_sign_clone on every launch (feature MacAppCodeSignClone).
 * Chrome deletes the copy only on a clean close, so crashed, retried or killed renders left
 * them behind: 930 piled up over a day of renders. Chrome keeps only the LAST --disable-features
 * it's given and Playwright passes its own list first, so this repeats Playwright's list
 * (playwright-core 1.63; check `DEBUG=pw:browser` after an upgrade) and adds ours.
 * Every script that launches Chrome passes it.
 */
export const NO_APP_COPY =
  '--disable-features=AvoidUnnecessaryBeforeUnloadCheckSync,DestroyProfileOnBrowserClose,DialMediaRouteProvider,GlobalMediaControls,HttpsUpgrades,LensOverlay,MediaRouter,PaintHolding,ThirdPartyStoragePartitioning,BlockOriginHeaderModificationOnRedirect,Translate,AutoDeElevate,OptimizationHints,msForceBrowserSignIn,msEdgeUpdateLaunchServicesPreferredVersion,MacAppCodeSignClone';

/**
 * Use Playwright's separate Chrome for Testing, never the user's Chrome app.
 * On macOS, a headless instance of the user's app can receive Dock/Finder opens
 * and leave normal Chrome launches without a window. The chromium channel keeps
 * the same full-browser headless mode while separating the app identity.
 */
export async function launch(): Promise<Browser> {
  return chromium.launch({
    channel: 'chromium',
    headless: true,
    args: [
      '--use-angle=metal',
      // offline renders: a heavy frame on a shared GPU can take longer than the watchdog's limit, and the watchdog then
      // kills the GPU process, which loses the page's WebGL context (blank frames, then a page that never answers);
      // the renderers' own per-frame timeouts restart a lane that truly hangs
      '--disable-gpu-watchdog',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-gpu-rasterization',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--force-color-profile=srgb',
      '--autoplay-policy=no-user-gesture-required',
      NO_APP_COPY,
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
  // under heavy load, or after a dev server's reload, the page can reach here before its module has run
  await page.waitForFunction(() => window.__ready !== undefined, undefined, { timeout: 600_000 });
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
