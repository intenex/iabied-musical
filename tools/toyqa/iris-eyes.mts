// eyes.mts <base> <film> <aspect land|port> <t,t,...>: the eye pass's raw counts at each time (__toyQA.eyes)
const { launch, openRenderPage } = await import((process.env.WT ?? new URL('../../out/wt-props', import.meta.url).pathname) + '/render/browser.ts');
const [base, v, asp, ts] = process.argv.slice(2);
const browser = await launch();
const [w, h] = asp === 'port' ? [360, 640] : [640, 360];
const { page } = await openRenderPage(browser, base, v, w, h, '&toyqa=1');
for (const t of ts.split(',').map(Number)) {
  const r = await page.evaluate((x: number) => window.__toyQA!.eyes(x), t);
  for (const e of r) console.log('EYE', t.toFixed(3), asp, e.eye, 'I', e.I, 'W', e.W, 'I0', e.I0, 'disc', e.px, 'I/I0', e.I0 ? (e.I / e.I0).toFixed(2) : '-', 'I/disc', (e.I / Math.max(1, e.px)).toFixed(2), 'I0/disc', (e.I0 / Math.max(1, e.px)).toFixed(2), 'yaw', e.yaw, 'pitch', e.pitch);
}
await browser.close();
process.exit(0);
