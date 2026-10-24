/** Manual local preview QA. Never builds production or invokes a model/provider. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, type Locator } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { getStudy } from '../../src/observatory/research/index.ts';
import { RESEARCH_VISUALS } from '../../src/observatory/research-visual-model.ts';

/** Exercise the native disclosure before interacting with its optional controls. */
async function openAtlasChooser(page: import('playwright-core').Page) {
  if (await page.locator('.rc-chooser').getAttribute('open') === null) {
    await page.locator('.rc-chooser > summary').click();
  }
}

const base = process.env.RESEARCH_VISUAL_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = new URL('../../out/observatory-qa/research-visual-phone/', import.meta.url).pathname;
const defaultIds = ['othello-world-model', 'rome-editing', 'saebench', 'auditbench', 'agentic-misalignment-2026', 'international-safety-2026'];
const ids = process.env.RESEARCH_VISUAL_QA_IDS?.split(',') ?? defaultIds;
const widths = process.env.RESEARCH_VISUAL_QA_WIDTHS?.split(',').map(Number) ?? [1440, 768, 390, 320];
assert.ok(ids.every(id => defaultIds.includes(id)) && widths.every(width => [1440, 768, 390, 320].includes(width)));
const methods = new Set(defaultIds.slice(0, 4));
const checks: string[] = [], errors: string[] = [], apiRequests: string[] = [], externalRequests: string[] = [], records: unknown[] = [];
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [NO_APP_COPY] });
const context = await browser.newContext({ reducedMotion: 'reduce', hasTouch: true, deviceScaleFactor: 1 });
const origin = new URL(base).origin;
await context.route('**/*', route => {
  const url = new URL(route.request().url());
  if (url.pathname.startsWith('/api/')) { apiRequests.push(url.href); return route.abort('blockedbyclient'); }
  if (url.origin !== origin) { externalRequests.push(url.href); return route.abort('blockedbyclient'); }
  return route.continue();
});
const page = await context.newPage();
page.setDefaultTimeout(15000);
page.on('pageerror', error => errors.push(error.message));
const cdp = await context.newCDPSession(page);

async function openStudy(id: string, compact: boolean) {
  const url = new URL(base);
  url.hash = compact ? '/research' : `/research/${id}`;
  await page.goto(url.href, { waitUntil: 'networkidle' });
  if (compact) {
    const study = getStudy(id)!;
    await page.getByLabel('Search the research', { exact: true }).fill(study.title);
    const card = page.locator('.ob-study-card').filter({ has: page.locator(`a[href="#/research/${id}"]`) });
    await card.waitFor();
    assert.equal(await card.count(), 1, `${id}: unique collection card`);
    await card.locator('.ob-study-preview>summary').click();
  }
  const widget = page.locator(`.rv-mechanism[data-study="${id}"]`).first();
  await widget.waitFor();
  return widget;
}
async function measure(widget: Locator) {
  return widget.evaluate(element => {
    const stage = element.querySelector<HTMLElement>('.rv-stage')!, svg = element.querySelector<SVGSVGElement>('.rv-scene')!;
    const stageBox = stage.getBoundingClientRect(), svgBox = svg.getBoundingClientRect();
    const labels = Array.from(svg.querySelectorAll('text')).map(label => ({ text: label.textContent, cssPixels: Number.parseFloat(getComputedStyle(label).fontSize) * (svg.getScreenCTM()?.a ?? 1) }));
    return { documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth, viewportWidth: innerWidth, stageWidth: stageBox.width, stageHeight: stageBox.height, drawingWidth: svgBox.width, drawingHeight: svgBox.height, scrollLeft: stage.scrollLeft, maximumScroll: stage.scrollWidth - stage.clientWidth, labels };
  });
}
async function atEnd(widget: Locator, end: boolean) {
  await page.waitForFunction(({ study, end }) => {
    const stage = document.querySelector<HTMLElement>(`.rv-mechanism[data-study="${study}"] .rv-stage`)!;
    return end ? stage.scrollLeft >= stage.scrollWidth - stage.clientWidth - 2 : stage.scrollLeft <= 1;
  }, { study: await widget.getAttribute('data-study'), end });
}
async function swipeLeft(widget: Locator) {
  const stage = widget.locator('.rv-stage');
  await stage.evaluate(element => element.scrollIntoView({ block: 'center' }));
  const box = (await stage.boundingBox())!;
  const startX = Math.min(box.x + box.width - 25, 365), endX = Math.max(box.x + 20, startX - 135), y = box.y + Math.min(120, box.height / 2);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: startX, y }] });
  for (let i = 1; i <= 7; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: startX + (endX - startX) * i / 7, y }] });
    await page.waitForTimeout(18);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(150);
}
async function bridgeConsumer(id: string, width: number) {
  const url = new URL(base); url.hash = '/research/connections';
  await page.goto(url.href, { waitUntil: 'networkidle' });
  await openAtlasChooser(page);
  await page.getByLabel('Inspect a study').selectOption(id);
  const claim = getStudy(id)!.claimIds[0];
  const card = page.locator('.rc-node-with-bridge').filter({ has: page.locator(`[data-claim-id="${claim}"]`) });
  for (let index = 0; !(await card.count()) && index < 12; index++) await page.getByRole('button', { name: 'Next premises', exact: true }).click();
  await card.locator('.rc-explain-edge').click();
  await page.locator('.rb-lenses').getByRole('button', { name: 'Methods', exact: true }).click();
  const widget = page.locator(`.rb-room .rv-mechanism[data-study="${id}"]`);
  await widget.waitFor();
  assert.equal(await widget.locator('.rv-stage').getAttribute('data-view'), 'fit');
  await widget.getByRole('button', { name: 'Full size', exact: false }).click();
  await page.waitForFunction(study => document.querySelector<SVGSVGElement>(`.rb-room .rv-mechanism[data-study="${study}"] .rv-scene`)!.getBoundingClientRect().width >= 560, id);
  for (let state = 1; state <= 3; state++) {
    await widget.locator('.rv-advance').click();
    assert.equal(await widget.getAttribute('data-state'), String(state % 3));
  }
  await widget.locator('.rv-view-details>summary').click();
  for (const legend of RESEARCH_VISUALS[id].legend) await widget.locator('.rv-legend').getByRole('button', { name: legend, exact: true }).click();
  const layout = await page.locator('.rb-room').evaluate(element => {
    const essential = Array.from(element.querySelectorAll('p,h4,button,summary,label,figcaption'));
    return {
      body: document.body.scrollWidth, document: document.documentElement.scrollWidth,
      clipped: essential.filter(item => item.getClientRects().length && item.scrollWidth > item.clientWidth + 2).map(item => item.textContent),
      smallText: essential.filter(item => item.getClientRects().length && Number.parseFloat(getComputedStyle(item).fontSize) < 12).map(item => ({ text: item.textContent, size: getComputedStyle(item).fontSize })),
      smallControls: Array.from(element.querySelectorAll('button,summary')).filter(item => item.getClientRects().length && item.getBoundingClientRect().height < 43.8).map(item => item.textContent),
    };
  });
  assert.ok(layout.body <= width && layout.document <= width, `Bridge Methods ${id} stays contained`);
  assert.deepEqual(layout.clipped, [], 'No clipped bridge text');
  assert.deepEqual(layout.smallText, [], 'Bridge Methods consumer preserves 12px minimum essentials');
  assert.deepEqual(layout.smallControls, [], 'Bridge Methods consumer preserves 44px controls');
  await widget.locator('.rv-view-details>summary').click();
  await widget.evaluate(element => element.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: `${output}${width}-${id}-bridge-methods-full.png` });
  records.push({ consumer: 'bridge-methods', width, id, layout, geometry: await measure(widget) });
  checks.push(`${width}px ${id} bridge Methods: custom drawing, fit/full, all states/lenses, 12px text, 44px controls, no clipping/overflow`);
}
try {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 1050 });
    for (const compact of process.env.RESEARCH_VISUAL_QA_CONSUMERS_ONLY ? [] : [false, true]) for (const id of ids) {
      const widget = await openStudy(id, compact), spec = RESEARCH_VISUALS[id];
      const storageBefore = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
      assert.equal(await widget.locator('.rv-stage').getAttribute('data-view'), 'fit', 'The complete process is the first view');
      assert.equal(await widget.getByRole('button', { name: 'Fit drawing', exact: true }).getAttribute('aria-pressed'), 'true');
      assert.equal(await widget.locator('.rv-view-details').getAttribute('open'), null, 'Optional channels do not occupy the primary reading flow');
      const fitted = await measure(widget);
      assert.ok(fitted.drawingWidth <= fitted.stageWidth && fitted.maximumScroll <= 1, `${id}: fit contains the whole drawing`);
      assert.ok(fitted.documentWidth <= width && fitted.bodyWidth <= width, `${id}: no fit document overflow`);
      if (methods.has(id)) assert.equal(await widget.locator(`[data-methods-scene="${id}"]`).count(), 1, 'Custom methods scene remains integrated');
      await widget.evaluate(element => element.scrollIntoView({ block: 'start' }));
      if (!compact || width <= 390) await page.screenshot({ path: `${output}${width}-${id}-${compact ? 'card' : 'dossier'}-fit.png` });
      await widget.getByRole('button', { name: 'Full size', exact: false }).click();
      await page.waitForFunction(study => document.querySelector<SVGSVGElement>(`.rv-mechanism[data-study="${study}"] .rv-scene`)!.getBoundingClientRect().width >= 560, id);
      const readable = await measure(widget);
      assert.ok(readable.drawingWidth >= 560 && readable.drawingHeight >= 252, `${id}: full size preserves readable geometry`);
      assert.ok(readable.labels.length && readable.labels.every(label => label.cssPixels >= 21.9), `${id}: scene labels render at 22px or larger`);
      assert.ok(readable.documentWidth <= width && readable.bodyWidth <= width, `${id}: no full-size document overflow ${JSON.stringify(readable)}`);
      const stage = widget.getByRole('region', { name: `Drawing viewport for ${getStudy(id)!.shortTitle}`, exact: true });
      if (readable.maximumScroll > 2) {
        await stage.focus(); await page.keyboard.press('ArrowRight');
        await page.waitForFunction(study => document.querySelector<HTMLElement>(`.rv-mechanism[data-study="${study}"] .rv-stage`)!.scrollLeft > 5, id);
        await page.keyboard.press('End'); await atEnd(widget, true);
        await page.waitForFunction(study => document.querySelector<HTMLButtonElement>(`.rv-mechanism[data-study="${study}"] button[aria-label="Pan drawing right"]`)?.disabled === true, id);
        assert.equal(await widget.getByRole('button', { name: 'Pan drawing right', exact: true }).isDisabled(), true);
        await page.keyboard.press('Home'); await atEnd(widget, false);
        if (width <= 390) { await swipeLeft(widget); assert.ok((await measure(widget)).scrollLeft > 8, `${id}: native touch swipe pans internally`); }
        await stage.focus(); await page.keyboard.press('End'); await atEnd(widget, true);
        await widget.getByRole('button', { name: 'Pan drawing left', exact: true }).click();
        assert.ok((await measure(widget)).scrollLeft < readable.maximumScroll - 5, `${id}: visible pan controls work`);
        await stage.focus(); await page.keyboard.press('Home'); await atEnd(widget, false);
      }
      const stateRecords: unknown[] = [];
      for (let state = 0; state < 3; state++) {
        if (compact) { if (state) await widget.locator('.rv-advance').click(); }
        else { const button = widget.locator('.rv-controls').getByRole('button', { name: spec.states[state].label, exact: true }); await button.focus(); await page.keyboard.press('Enter'); }
        assert.equal(await widget.getAttribute('data-state'), String(state));
        assert.equal(await widget.locator('.rv-scene').getAttribute('data-lens'), '-1', 'New illustration state restores every channel');
        assert.equal(await widget.locator('.rv-reading>p').innerText(), spec.states[state].detail, 'Study explanation is preserved');
        if (methods.has(id)) assert.equal(await widget.locator('[data-methods-scene]').getAttribute('data-methods-state'), String(state));
        const summary = widget.locator('.rv-view-details>summary');
        if (await widget.locator('.rv-view-details').getAttribute('open') === null) { await summary.focus(); await page.keyboard.press('Enter'); }
        for (let lens = 0; lens < 3; lens++) {
          const button = widget.locator('.rv-legend').getByRole('button', { name: spec.legend[lens], exact: true });
          await button.focus(); await page.keyboard.press('Space');
          assert.equal(await button.getAttribute('aria-pressed'), 'true');
          assert.equal(await widget.locator('.rv-scene').getAttribute('data-lens'), String(lens));
          assert.ok((await summary.innerText()).toLocaleLowerCase().includes(spec.legend[lens].toLocaleLowerCase()), 'Closed tools can disclose which optional lens remains active');
          stateRecords.push({ state, lens, detail: spec.states[state].detail });
        }
      }
      // Preserve an operated lens for the actual-pixel record, then close optional tools.
      await widget.locator('.rv-legend').getByRole('button', { name: spec.legend[1], exact: true }).click();
      await widget.locator('.rv-view-details>summary').click();
      if (readable.maximumScroll > 2) { await stage.focus(); await page.keyboard.press('End'); await atEnd(widget, true); }
      await stage.evaluate(element => element.scrollIntoView({ block: 'start' }));
      if (!compact || width <= 390) await page.screenshot({ path: `${output}${width}-${id}-${compact ? 'card' : 'dossier'}-full-state2-lens1.png` });
      const operated = await measure(widget);
      await widget.getByRole('button', { name: 'Fit drawing', exact: true }).focus(); await page.keyboard.press('Enter');
      await atEnd(widget, false);
      const refitted = await measure(widget);
      assert.ok(refitted.maximumScroll <= 1 && refitted.drawingWidth <= refitted.stageWidth, `${id}: fitting restores the complete drawing after pan`);
      assert.ok(refitted.documentWidth <= width && refitted.bodyWidth <= width, `${id}: no refit overflow`);
      await widget.locator('.rv-view-details>summary').click();
      await widget.getByRole('button', { name: 'Show all parts', exact: true }).click();
      assert.equal(await widget.locator('.rv-scene').getAttribute('data-lens'), '-1');
      const targetHeights = await widget.locator('button').evaluateAll(elements => elements.map(element => ({ text: element.textContent, height: element.getBoundingClientRect().height })));
      assert.ok(targetHeights.every(target => target.height >= 44), `${id}: 44px native buttons: ${JSON.stringify(targetHeights)}`);
      const undersized = await widget.locator('p,button,summary,figcaption,.rv-state-guide,.rv-view-details small').evaluateAll(elements => elements.filter(element => element.getClientRects().length && Number.parseFloat(getComputedStyle(element).fontSize) < 12).map(element => ({ text: element.textContent, size: getComputedStyle(element).fontSize })));
      assert.deepEqual(undersized, [], 'Shared body, help, controls and captions remain at least 12px');
      assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage))), storageBefore, 'Illustration navigation writes no storage');
      records.push({ width, compact, id, fitted, readable, operated, statesAndLenses: stateRecords.length });
      checks.push(`${width}px ${id} ${compact ? 'card' : 'dossier'}: fit/full, readable labels, internal keyboard/touch/pan, 3 states × 3 lenses, reset lens, methods preserved, overflow and storage`);
    }
    for (const id of ids.filter(id => methods.has(id))) await bridgeConsumer(id, width);
    console.log(`Verified ${width}px expanded and compact drawings.`);
  }
  assert.deepEqual(errors, []); assert.deepEqual(apiRequests, []); assert.deepEqual(externalRequests, []);
  await writeFile(`${output}verification.json`, JSON.stringify({ preview: base, widths, ids, checks, records, errors, apiRequests, externalRequests }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, output }, null, 2));
} catch (error) {
  await page.screenshot({ path: `${output}failure.png` });
  await writeFile(`${output}failure.json`, JSON.stringify({ error: String(error), url: page.url(), summaries: await page.locator('.rv-view-details>summary').evaluateAll(elements => elements.map(element => ({ width: element.clientWidth, scroll: element.scrollWidth, text: element.textContent, children: Array.from(element.children).map(child => ({ box: child.getBoundingClientRect().toJSON(), minWidth: getComputedStyle(child).minWidth, transform: getComputedStyle(child).transform })) }))) }, null, 2));
  throw error;
} finally {
  if (errors.length || apiRequests.length || externalRequests.length) console.error(JSON.stringify({ errors, apiRequests, externalRequests }));
  await cdp.detach(); await context.close(); await browser.close();
}
