import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { acquire, evalTimeoutMs, killBrowser, OWNER_ARG, pace, pacesItself, polite, release, SLOT_ARG, slotTag, takeReserved, whileHeld } from './load.ts';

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
 * The native renderers' lane (tools/dev/gpu-lane.sh, give-way.sh): a long Metal render pauses while a `quick-<pid>` file is
 * there. A page needs that: beside a native render it loses uploads WITHOUT an error (a whole sign missing from a panel, a
 * lamp dark for a frame: five fresh pages of five, 2026-12-22), and its frames are the same to the pixel once it is alone.
 * The lane is the main checkout's, also for a page opened from a release worktree: there is one GPU.
 * A browser the load gate has held for a while gives the lane back until it carries on (load.ts whileHeld): it draws nothing
 * meanwhile, and the native render would stand still beside an idle GPU.
 */
const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
function checkout(): string {
  try {
    return dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: HERE, encoding: 'utf8' }).trim());
  } catch {
    return HERE;
  }
}
const LANE = join(checkout(), 'out/.gpu-lane');
const TICKET = join(LANE, `quick-${process.pid}`);
const inLane = new Set<string>(); // the slots of this process's browsers that may draw now
const open = new Set<string>(); // and of all its open browsers
let clear: Promise<void> = Promise.resolve(); // the native render has finished the frame it was on
let cleans = false;
let opened = 0;
async function takeLane(slot: string): Promise<void> {
  if (process.env.GIVES_WAY) return; // (run under give-way.sh, this is the long render itself)
  inLane.add(slot);
  if (inLane.size === 1) {
    mkdirSync(LANE, { recursive: true });
    writeFileSync(TICKET, '');
    if (!cleans) process.once('exit', () => rmSync(TICKET, { force: true }));
    cleans = true;
    clear = existsSync(join(LANE, 'long')) ? new Promise((r) => setTimeout(r, 1200)) : Promise.resolve();
  }
  await clear;
}
function leaveLane(slot: string): void {
  if (inLane.delete(slot) && !inLane.size) rmSync(TICKET, { force: true });
}
whileHeld(leaveLane, async (slot) => {
  if (open.has(slot)) await takeLane(slot);
});

/**
 * Use Playwright's separate Chrome for Testing, never the user's Chrome app.
 * On macOS, a headless instance of the user's app can receive Dock/Finder opens
 * and leave normal Chrome launches without a window. The chromium channel keeps
 * the same full-browser headless mode while separating the app identity.
 */
export async function launch(): Promise<Browser> {
  // the machine's load gate (render/load.ts): low CPU priority for this process and what it starts, and a slot in the
  // machine-wide cap on live test browsers. It waits here, with no time limit, until the machine has room.
  polite();
  const slot = takeReserved() ?? (await acquire());
  const lane = slot || `off-${++opened}`; // (no slot when the gate is off)
  open.add(lane);
  await takeLane(lane);
  let browser: Browser;
  try {
    browser = await chromium.launch({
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
        // whose browser this is: the gate kills a test browser whose owner died without closing it
        `${OWNER_ARG}=${process.pid}`,
        `${SLOT_ARG}=${slotTag(slot)}`,
      ],
    });
  } catch (e) {
    release(slot);
    open.delete(lane);
    leaveLane(lane);
    throw e;
  }
  browser.on('disconnected', () => {
    release(slot);
    open.delete(lane);
    leaveLane(lane);
  });
  slotOf.set(browser, slot);
  // every page of a gated browser asks the gate before each evaluate (one frame, as a rule), so a browser over the cap
  // pauses between frames; a caller that times its frames paces itself instead (load.ts explicitPacing)
  const done = new WeakSet<Page>();
  const gated = (page: Page) => {
    // (browser.newPage makes its page through newContext: gate a page once)
    if (done.has(page)) return page;
    done.add(page);
    const evaluate = page.evaluate.bind(page) as (...a: unknown[]) => Promise<unknown>;
    // how long this page's last answers took: once it has a rhythm, a frame far outside it is a lost one
    const took: number[] = [];
    (page as unknown as { evaluate: (...a: unknown[]) => Promise<unknown> }).evaluate = async (...a) => {
      if (pacesItself()) await pace(slot);
      // a frame the GPU dropped (another app held it too long) blocks its page for good: never wait on it for ever.
      // The browser goes with it (its GPU process is the one that is stuck), so the caller retries on a fresh launch().
      // The limit is evalTimeoutS for a page's first answers (a load, a first frame's shaders), then 15 times its
      // slowest recent answer, at least a minute: a page drawing a frame a second is given up on in one minute, not four.
      const cap = evalTimeoutMs();
      if (!cap) return evaluate(...a);
      const ms = process.env.LOAD_EVAL_TIMEOUT_S || took.length < 6 ? cap : Math.min(cap, Math.max(60_000, 15 * Math.max(...took)));
      const t0 = Date.now();
      let timer: NodeJS.Timeout | undefined;
      const late = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          console.error(`[load] a page did not answer in ${ms / 1000} s (a frame lost on a busy GPU): its browser is closed; run it again on a fresh one`);
          killBrowser(slot);
          reject(new Error(`the page did not answer in ${ms / 1000} s; its browser was closed (LOAD_EVAL_TIMEOUT_S to change the limit)`));
        }, ms);
      });
      const answer = evaluate(...a).then((v) => {
        took.push(Date.now() - t0);
        if (took.length > 12) took.shift();
        return v;
      });
      return Promise.race([answer, late]).finally(() => clearTimeout(timer));
    };
    return page;
  };
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (...a: Parameters<Browser['newPage']>) => gated(await newPage(...a));
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...a: Parameters<Browser['newContext']>) => {
    const ctx: BrowserContext = await newContext(...a);
    const ctxPage = ctx.newPage.bind(ctx);
    ctx.newPage = async () => gated(await ctxPage());
    return ctx;
  };
  return browser;
}

const slotOf = new WeakMap<Browser, string>();
/** a browser's slot in the load gate, for a caller that paces its own frames: `await pace(browserSlot(browser))` */
export const browserSlot = (browser: Browser): string => slotOf.get(browser) ?? '';

/** ALLOW_SECTION_ERRORS=1: a strict render warns about section errors and missing patches instead of refusing them */
const ALLOW = () => process.env.ALLOW_SECTION_ERRORS === '1';
/**
 * A material's shader patch whose hook isn't in the shader (heroes log "<name>: patch <x> not found", "shader patch: '<x>'
 * not found", "shader chunks not found"): the material renders without its look. tools/mvqa/textaudit-page.ts dry-runs
 * onBeforeCompile hooks on an empty dummy shader and logs bursts of these during a text audit; that audit opens its own
 * page (not this one) and isn't strict, so it never trips this.
 */
const PATCH_MISS = /\bpatch\b.*\bnot found\b|shader chunks not found/i;

/** a section drew its red error card on a strict page (usually transient: an allocation failure under memory pressure) */
export class SectionError extends Error {}
/** a material patch was missing on a strict page (deterministic: a fresh page won't fix it) */
export class PatchMissing extends Error {}

const strictPages = new WeakMap<Page, { misses: string[]; name: string }>();

export async function openRenderPage(browser: Browser, base: string, video: string, w: number, h: number, extra = '', strict = false): Promise<{ page: Page; duration: number }> {
  const page = await browser.newPage({ viewport: { width: Math.ceil(w / 2), height: Math.ceil(h / 2) }, deviceScaleFactor: 2 });
  const st = { misses: [] as string[], name: `${video} ${w}x${h}` };
  if (strict) strictPages.set(page, st);
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.type(), m.text());
    if (strict && (m.type() === 'error' || m.type() === 'warning') && PATCH_MISS.test(m.text())) st.misses.push(m.text());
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
  if (strict) checkPatches(page, `${st.name} at load`);
  return { page, duration };
}

function checkPatches(page: Page, where: string) {
  const st = strictPages.get(page);
  if (!st?.misses.length) return;
  const misses = st.misses.splice(0);
  if (ALLOW()) return console.log(`[patch missing, ALLOW_SECTION_ERRORS=1] ${where}: ${misses.join(' | ')}`);
  throw new PatchMissing(`a material patch is missing on ${where}:\n  ${misses.join('\n  ')}\n(set ALLOW_SECTION_ERRORS=1 to render anyway)`);
}

/**
 * Render frame t and read it back. On a strict page (openRenderPage(..., strict)) a frame that drew a section's red error
 * card throws SectionError, and a material patch reported missing throws PatchMissing, unless ALLOW_SECTION_ERRORS=1; the
 * caller (render/render.ts) retries a SectionError on a fresh page. Other pages keep the card and the console warning.
 */
export async function grab(page: Page, t: number, type = 'image/png', quality = 0.95): Promise<Buffer> {
  const [b64, err] = await page.evaluate(
    async ([tt, ty, q]) => {
      await window.__render(tt as number);
      const e = window.__frameError?.() ?? null;
      return [await window.__grab(ty as string, q as number), e] as const;
    },
    [t, type, quality] as const,
  );
  const st = strictPages.get(page);
  if (st) {
    const where = `${st.name} at t=${t.toFixed(3)} s`;
    if (err) {
      if (ALLOW()) console.log(`[section error, ALLOW_SECTION_ERRORS=1] ${where}: ${err}`);
      else throw new SectionError(`${where}: ${err}`);
    }
    checkPatches(page, where);
  }
  return Buffer.from(b64, 'base64');
}
