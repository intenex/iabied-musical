/** Manual local browser QA. Fresh contexts; no provider traffic or shared user progress. */
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { chromium, type BrowserContext, type Page } from 'playwright-core';
import { ARGUMENT_CLAIMS, OBJECTIONS } from '../../src/observatory/content.ts';
import { NOTEBOOK_KEY } from '../../src/observatory/notebook-model.ts';
import { NO_APP_COPY } from '../../render/browser.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/twentyfourth-argument-builder';
const origin = new URL(base).origin;
assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname));
await mkdir(output, { recursive: true });
const checks: string[] = [], errors: string[] = [], blocked: string[] = [];
const files = ['src/observatory/ArgumentAtlas.tsx', 'src/observatory/ArgumentInstrument.tsx', 'src/observatory/argument-inspector.css', 'src/observatory/ClaimSupportScene.tsx', 'src/observatory/claim-support-scene.css'];
const fingerprint = async () => Object.fromEntries(await Promise.all(files.map(async file => [file, createHash('sha256').update(await readFile(file)).digest('hex')])));
const source = await fingerprint();
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });

async function isolate(context: BrowserContext) {
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin || request.method() !== 'GET' || /(^|\/)api(\/|$)/.test(url.pathname)) {
      blocked.push(`${request.method()} ${url.origin}${url.pathname}`);
      return route.abort();
    }
    return route.continue();
  });
  await context.routeWebSocket('**/*', socket => socket.close());
}
async function claim(page: Page, id: string) {
  const url = base + '#/map/' + id;
  if (page.url() === url) await page.reload();
  else await page.goto(url);
  const item = ARGUMENT_CLAIMS.find(item => item.id === id)!;
  await page.waitForFunction(title => document.getElementById('ob-atlas-claim-title')?.textContent === title, item.title);
  await page.waitForFunction(() => document.activeElement?.id === 'ob-atlas-selected-claim');
  return page.locator('.ac-inspector');
}
async function fit(page: Page, width: number) {
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${width}px page fit`);
  const boxes = await page.locator('.ac-link :is(button,select)').evaluateAll(elements => elements.filter(element => element.getClientRects().length > 0).map(element => {
    const box = element.getBoundingClientRect();
    return { label: element.textContent?.slice(0, 60), width: box.width, height: box.height, left: box.left, right: box.right };
  }));
  for (const box of boxes) {
    assert(box.height >= 44 && box.width >= 44, `${width}px target: ${JSON.stringify(box)}`);
    assert(box.left >= 0 && box.right <= width + 1, `${width}px control fits: ${JSON.stringify(box)}`);
  }
}

try {
  for (const width of [1440, 768, 390, 320]) {
    console.log(`Checking argument clarity at ${width}px`);
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await isolate(context);
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    const inspector = await claim(page, 'conclusion');
    const notebookBefore = await page.evaluate(key => localStorage.getItem(key), NOTEBOOK_KEY);
    assert.equal(await inspector.locator('.ac-formulation').getAttribute('open'), null, 'Full formulation begins optional');
    assert.equal(await inspector.locator('.ac-evidence').getAttribute('open'), null, 'Research begins optional');
    const link = inspector.locator('.ac-link');
    assert.equal(await link.getAttribute('data-direction'), 'support');
    assert.equal(await link.locator('.cs-source').getAttribute('data-claim'), 'generalization');
    assert.equal(await link.locator('.cs-target').getAttribute('data-claim'), 'conclusion');
    const firstAction = await link.getByRole('button', { name: 'Set this support aside', exact: false }).boundingBox();
    assert(firstAction && firstAction.y >= 0 && firstAction.y + firstAction.height <= 900, `${width}px first intervention is visible at the direct claim landing`);
    await fit(page, width);
    await inspector.screenshot({ path: `${output}/${width}-claim.jpg`, type: 'jpeg', quality: 78 });
    const setAside = link.getByRole('button', { name: 'Set this support aside', exact: false });
    await setAside.press('Enter');
    assert.equal(await link.getAttribute('data-aside'), 'true');
    assert.match(await link.locator('[role=status]').innerText(), /other links stay visible/);
    assert.equal(await link.locator('.cs-target p').innerText(), ARGUMENT_CLAIMS.find(item => item.id === 'conclusion')!.summary, 'Questioning support never erases the authored conclusion');
    assert.equal(await link.locator('.cs-source').evaluate(element => getComputedStyle(element).borderTopStyle), 'dashed', 'Aside has a non-color visual cue');
    assert.equal(await link.getByRole('button', { name: 'Restore this support', exact: false }).getAttribute('aria-pressed'), 'true');
    await fit(page, width);
    await inspector.screenshot({ path: `${output}/${width}-aside.jpg`, type: 'jpeg', quality: 78 });
    await link.getByRole('button', { name: 'Restore this support', exact: false }).press('Space');
    assert.equal(await link.getAttribute('data-aside'), 'false');
    await link.getByRole('button', { name: 'What uses it?', exact: true }).press('Enter');
    assert.equal(await link.locator('.cs-support').count(), 0, 'Terminal claim invents no consequence');
    assert.match(await link.locator('.ac-end').innerText(), /No later claim/);
    await link.getByRole('button', { name: 'What supports it?', exact: true }).press('Enter');
    await link.getByLabel('Choose a supporting claim', { exact: false }).selectOption('power');
    await link.getByRole('button', { name: 'Set this support aside', exact: false }).click();
    await link.getByLabel('Choose a supporting claim', { exact: false }).selectOption('race');
    assert.equal(await link.getAttribute('data-aside'), 'false', 'Changing links restores the temporary intervention');
    await link.getByRole('button', { name: 'Examine claim 11', exact: false }).press('Enter');
    await page.waitForFunction(() => document.getElementById('ob-atlas-claim-title')?.textContent === 'Competition can reward taking the next uncertain step');
    assert.equal(await inspector.locator('.ac-link').getAttribute('data-aside'), 'false', 'Claim selection resets the local experiment');
    assert.equal(await page.locator('#ob-atlas-selected-claim').evaluate(element => element === document.activeElement), true, 'Neighbour inspection moves focus to its updated heading');
    assert.equal(await page.evaluate(key => localStorage.getItem(key), NOTEBOOK_KEY), notebookBefore, 'Link experiments never write a notebook judgment');
    const animations = await link.evaluate(element => element.getAnimations({ subtree: true }).filter(animation => animation.playState === 'running').length);
    assert.equal(animations, 0, 'Reduced motion stays static');
    await fit(page, width);
    checks.push(`${width}px: two authored statements, aside/restore by keyboard, non-color state, terminal boundary, reset, focus, optional depth, static reduced motion, 44px targets, no page overflow or notebook write`);
    await page.goto(base + '#/map');
    if (await page.locator('.ao-full-map').getAttribute('open') === null) await page.locator('.ao-full-map > summary').click();
    await page.locator('.ai-toolbar select').selectOption('agency');
    await page.locator('.ai-read-claim').getByRole('button', { name: 'Examine this claim', exact: false }).press('Enter');
    await page.waitForFunction(() => document.activeElement?.id === 'ob-atlas-selected-claim');
    assert.equal(await inspector.locator('#ob-atlas-claim-title').innerText(), ARGUMENT_CLAIMS.find(item => item.id === 'agency')!.title);
    await fit(page, width);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), NOTEBOOK_KEY), notebookBefore);
    checks.push(`${width}px: direct map entrance, select another claim, explicit focused inspection, no notebook write`);

    if (width === 1440) {
      for (const item of ARGUMENT_CLAIMS) {
        console.log(`Inspecting authored links for ${item.id}`);
        await claim(page, item.id);
        const stage = inspector.locator('.ac-link');
        for (const direction of ['support', 'consequences'] as const) {
          await stage.getByRole('button', { name: direction === 'support' ? 'What supports it?' : 'What uses it?', exact: true }).click();
          const neighbours = direction === 'support' ? item.dependsOn : ARGUMENT_CLAIMS.filter(candidate => candidate.dependsOn.includes(item.id)).map(candidate => candidate.id);
          if (!neighbours.length) { assert.equal(await stage.locator('.cs-support').count(), 0); continue; }
          for (const id of neighbours) {
            await stage.locator('select').selectOption(id);
            const from = direction === 'support' ? id : item.id, to = direction === 'support' ? item.id : id;
            assert.equal(await stage.locator('.cs-source').getAttribute('data-claim'), from);
            assert.equal(await stage.locator('.cs-target').getAttribute('data-claim'), to);
            assert.equal(await stage.locator('.cs-source p').innerText(), ARGUMENT_CLAIMS.find(candidate => candidate.id === from)!.summary);
            assert.equal(await stage.locator('.cs-target p').innerText(), ARGUMENT_CLAIMS.find(candidate => candidate.id === to)!.summary);
            await stage.getByRole('button', { name: 'Set this support aside', exact: false }).click();
            assert.equal(await stage.getAttribute('data-aside'), 'true');
            await stage.getByRole('button', { name: 'Restore this support', exact: false }).click();
          }
        }
        await inspector.locator('.ac-formulation>summary').press('Enter');
        assert.equal(await inspector.locator('.ob-atlas-claim-text').innerText(), item.claim);
        assert.deepEqual(await inspector.locator('.ac-formulation li').allTextContents(), item.premises);
        await inspector.locator('.ac-evidence>summary').press('Enter');
        assert(await inspector.getByText(item.uncertainty, { exact: true }).isVisible());
        assert(await inspector.getByText(item.evidenceWouldChange, { exact: true }).isVisible());
        await inspector.locator('.ob-atlas-evidence>summary').press('Enter');
        for (const source of item.sources) assert(await inspector.locator(`.ob-atlas-source-links a[href="${source.url}"]`).isVisible());
        const study = inspector.locator('.ob-source-peek-study').first();
        if (await study.count()) {
          assert.equal(await study.getAttribute('open'), null);
          await study.locator(':scope>summary').press('Enter');
          assert(await study.locator('.ob-source-peek-boundary').isVisible(), 'Research retains its evidence boundary');
          assert(await study.locator('a[href^="https://"]').count() > 0, 'Research retains an original source');
        }
      }
      checks.push('All 13 claims and every authored dependency inspected in both directions; full wording, assumptions, uncertainty, change-evidence and book source links retained');
      await claim(page, 'conclusion');
      await page.locator('.ai-toolbar select').selectOption('agency');
      await page.locator('.ai-read-claim').getByRole('button', { name: 'Examine this claim', exact: false }).press('Enter');
      await page.waitForFunction(() => document.activeElement?.id === 'ob-atlas-selected-claim');
      assert.equal(await page.locator('#ob-atlas-selected-claim').evaluate(element => element === document.activeElement), true);
      assert.equal(await page.locator('#ob-atlas-claim-title').innerText(), ARGUMENT_CLAIMS.find(item => item.id === 'agency')!.title);
      checks.push('Whole-map selection reaches the corresponding focused inspector through an explicit action');
      await claim(page, 'agency');
      await inspector.getByRole('button', { name: 'Still uncertain', exact: true }).click();
      await page.reload();
      await inspector.waitFor();
      assert.equal(await inspector.getByRole('button', { name: 'Still uncertain', exact: true }).getAttribute('aria-pressed'), 'true');
      const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), NOTEBOOK_KEY);
      assert.equal(saved.positions.agency, 'uncertain', 'Judgment persists on the deep-linked selected claim after reload');
      checks.push('Notebook judgment semantics persist in the disposable test context');
      await claim(page, 'conclusion');
      const objection = OBJECTIONS.find(item => item.claimIds.includes('conclusion'))!;
      await inspector.locator('.ob-atlas-next button').click();
      await page.waitForURL(base + '#/objections/' + objection.id);
      assert.equal(await page.locator(`#ob-objection-${objection.id} .ob-objection-toggle`).getAttribute('aria-expanded'), 'true');
      checks.push('Selected claim keeps its serious-objection deep link and expanded destination');
    }
    await context.close();
  }
  const motionContext = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: 'no-preference', serviceWorkers: 'block' });
  await isolate(motionContext);
  const motionPage = await motionContext.newPage();
  motionPage.on('pageerror', error => errors.push(error.message));
  const motionInspector = await claim(motionPage, 'generalization');
  await motionInspector.locator('.ac-link').getByRole('button', { name: 'What uses it?', exact: true }).click();
  await motionInspector.locator('.ac-link').getByRole('button', { name: 'Set this support aside', exact: false }).press('Space');
  assert.equal(await motionInspector.locator('.ac-link').getAttribute('data-aside'), 'true');
  await fit(motionPage, 390);
  await motionInspector.screenshot({ path: `${output}/390-consequence-normal-motion.jpg`, type: 'jpeg', quality: 78 });
  await motionContext.close();
  checks.push('390px regular-motion consequence direction: authored pair, keyboard intervention and fit');
  assert.deepEqual(errors, []);
  assert.deepEqual(blocked, [], 'No API, external or mutating request attempted');
  assert.deepEqual(await fingerprint(), source, 'Source stayed stable during QA');
  await writeFile(`${output}/verification.json`, JSON.stringify({ base, checks, errors, blocked, sourceSha256: source, contexts: 'Fresh disposable Playwright contexts; no persistent profile or user notebook access' }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, output }, null, 2));
} finally {
  await browser.close();
}
