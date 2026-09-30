// Screenshot a local HTML file at phone + desktop widths (light/dark) for a quick check.
import { chromium } from 'playwright-core';
const [file, out] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true });
for (const [w, h, scheme] of [[400, 860, 'light'], [400, 860, 'dark']] as const) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: scheme });
  await p.goto('file://' + file);
  await p.waitForTimeout(1200);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth);
  console.log(scheme, 'scrollWidth', sw);
  await p.screenshot({ path: `${out}-${scheme}-top.png` });
  await p.evaluate(() => document.getElementById('s03')!.scrollIntoView());
  await p.screenshot({ path: `${out}-${scheme}-song.png` });
}
await b.close();
