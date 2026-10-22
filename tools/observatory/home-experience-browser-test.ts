/** Local home QA. Run with: npx tsx tools/observatory/home-experience-browser-test.ts */
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NO_APP_COPY } from '../../render/browser.ts';

const home = new URL(process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/');
home.hash = '/';
const artifacts = resolve(process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/home-experience');
await mkdir(artifacts, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const failures: string[] = [];
const browserErrors: string[] = [];
let checks = 0;
function check(condition: boolean, label: string) {
  checks++;
  if (!condition) failures.push(label);
}

try {
  for (const width of [1440, 768, 390, 320]) {
    // Each page has an isolated context: no user account, notes, or browser profile is opened.
    const page = await browser.newPage({ viewport: { width, height: width > 680 ? 1000 : 844 }, reducedMotion: 'reduce' });
    await page.route('**/api/**', route => route.fulfill({ contentType: 'application/json', body: '{"enabled":false}' }));
    page.on('pageerror', error => browserErrors.push(`${width}: ${error.message}`));
    await page.goto(home.href, { waitUntil: 'networkidle' });
    await page.locator('.oh-hero').waitFor();
    await page.evaluate(() => document.fonts.ready);
    check(await page.locator('.oh-hero').isVisible(), `${width}: home opens`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: no outer overflow`);
    await page.screenshot({ path: `${artifacts}/${width}-initial.png`, fullPage: true });
    await page.screenshot({ path: `${artifacts}/${width}-firstfold.png` });

    const watch = page.getByRole('link', {name:'Watch the musical'});
    check(await watch.count() === 1 && await watch.getAttribute('href') === '/#/show', `${width}: one primary musical entrance`);
    check(await watch.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight), `${width}: musical action in first viewport`);
    const experimentDisclosure = page.locator('.oh-experiment-disclosure');
    check(await experimentDisclosure.getAttribute('open') === null, `${width}: experiment waits for the visitor to open it`);
    await experimentDisclosure.locator(':scope > summary').click();

    // Scroll width misses clipped text inside an overflow-hidden parent. Check actual text ranges too.
    const clippedText = await page.locator('.oh-home').evaluate(root => {
      const clipped: string[] = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const element = node.parentElement;
        if (!node.textContent?.trim() || element?.closest('.ob-sr-only') || !element?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) {
          if (rect.width && (rect.left < -1 || rect.right > innerWidth + 1)) clipped.push(node.textContent.trim().slice(0, 60));
        }
      }
      return clipped;
    });
    check(!clippedText.length, `${width}: text stays inside viewport (${clippedText.join('; ')})`);
    check(await page.getByText('Three simple rules, not a trained model.', { exact: true }).isVisible(), `${width}: toy boundary visible`);

    const places = page.getByRole('button', { name: 'Swap the places', exact: true });
    const colors = page.getByRole('button', { name: 'Swap the colors', exact: true });
    const scene = page.locator('.oh-shortcut-scene');
    const result = page.locator('.oh-experiment-result');
    const initialScene = await scene.getAttribute('aria-label');
    check(initialScene?.includes('Program A chooses the star. Program B chooses the star. Program C chooses the star.') ?? false, `${width}: first example agrees`);
    await places.focus();
    await page.keyboard.press('Enter');
    check((await scene.getAttribute('aria-label'))?.includes('Choices are hidden') ?? false, `${width}: prediction precedes revealed choices`);
    check(await places.getAttribute('aria-pressed') === 'true', `${width}: pressed state follows places`);
    check(!await page.locator('.oh-rules').count(), `${width}: rules not disclosed by test selection`);
    await page.locator('.oh-predict-first > summary').click();
    for (const [letter, shape] of [['A', 'star'], ['B', 'circle'], ['C', 'star']]) {
      await page.getByRole('button', { name: `Predict program ${letter}: ${shape}`, exact: true }).focus();
      await page.keyboard.press('Enter');
    }
    await page.getByRole('button', { name: 'Run this test' }).click();
    check((await result.innerText()).includes('A and B choose the star; C chooses the circle'), `${width}: place swap separates C`);
    check((await result.innerText()).includes('1 of your 3 predictions matched'), `${width}: real prediction scoring`);
    await page.waitForFunction(() => document.activeElement?.classList.contains('oh-experiment-result'));
    check(await result.evaluate(el => el === document.activeElement), `${width}: feedback receives focus`);
    check(await result.evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), `${width}: full result visible after run`);
    await page.screenshot({ path: `${artifacts}/${width}-prediction-result.png` });
    await colors.focus();
    await page.keyboard.press('Space');
    check(await page.locator('.oh-prediction-grid button[aria-pressed=true]').count() === 0, `${width}: new trial clears guesses`);
    await page.getByRole('button', { name: 'Run this test' }).click();
    check((await result.innerText()).includes('A chooses the star; B and C choose the circle'), `${width}: both swaps compute actual outputs`);
    check((await result.innerText()).includes('Together, your examples distinguish all three rules'), `${width}: earlier place-only evidence retained in cumulative conclusion`);
    check(await page.locator('.oh-evidence-board').getAttribute('data-identified') === '3', `${width}: each candidate rule distinguished`);
    check((await scene.getAttribute('aria-label'))?.includes('Program A chooses the star. Program B chooses the circle. Program C chooses the circle.') ?? false, `${width}: combined outputs`);
    await page.getByRole('button', { name: 'Reveal the three rules' }).click();
    check(await page.getByText('Pick the gold object', { exact: true }).isVisible(), `${width}: rules inspectable`);
    check(await page.getByText('It isn’t a trained AI or a risk estimate.', { exact: false }).isVisible(), `${width}: explanation states limit`);
    await page.screenshot({ path: `${artifacts}/${width}-revealed.png`, fullPage: true });
    await places.click();
    await page.getByRole('button', { name: 'Run this test' }).click();
    check((await result.innerText()).includes('A and C choose the star; B chooses the circle'), `${width}: color swap separates B`);
    await colors.click();
    await page.getByRole('button', { name: 'Run this test' }).click();
    check((await result.innerText()).includes('All three choose the star again'), `${width}: reversible result`);
    check(await scene.getAttribute('aria-label') === initialScene, `${width}: original scene restored`);
    await page.locator('.oh-test-log summary').click();
    check(await page.locator('.oh-test-log tbody tr').count() === 4, `${width}: four unique observations retained`);
    check(await page.evaluate(() => localStorage.length === 0), `${width}: exploration creates no stored mastery or notes`);
    await page.getByRole('button', { name: 'Reset the same-answer experiment' }).click();
    // Reset restores focus on the next frame; wait before issuing another key.
    await page.waitForFunction(() => document.activeElement?.matches('.oh-experiment-controls > button:first-child'));
    check(await places.evaluate(element => element === document.activeElement), `${width}: reset restores experiment-control focus`);
    check((await result.innerText()).includes('One example. Three identical answers.'), `${width}: reset notice`);
    check(await page.getByRole('button', { name: 'Reveal the three rules' }).getAttribute('aria-expanded') === 'false', `${width}: reset closes disclosure`);
    check(await page.locator('.oh-test-log').count() === 0, `${width}: reset clears comparison`);

    const stops = page.locator('.oh-question-rail .oh-map-stop');
    const questions = ['How does a machine learn?', 'What did it actually learn?', 'What would you ask it to do?', 'Does the argument follow?', 'What is worth preserving?'];
    for (let index = 0; index < questions.length; index++) {
      await stops.nth(index).focus();
      await page.keyboard.press('Enter');
      await page.getByRole('heading', { name: questions[index], exact: true }).waitFor({ state: 'visible' });
      check(await page.getByRole('heading', { name: questions[index], exact: true }).isVisible(), `${width}: question ${index + 1} by keyboard`);
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: question ${index + 1} fits`);
    }
    await page.getByText('Every room, at a glance', { exact: false }).click();
    const directory = page.locator('.oh-directory > div > a');
    check(await directory.count() === 14, `${width}: every room in directory`);
    const routes = await directory.evaluateAll(links => links.map(link => link.getAttribute('href')));
    check(routes.includes('#/notebook') && routes.includes('#/court') && routes.includes('#/treaty'), `${width}: supplemental routes present`);
    check(await page.getByRole('link', { name: 'Take the guided journey' }).first().isVisible(), `${width}: journey discoverable`);

    await page.locator('.oh-deeper-workshop>summary').click();
    const slider = page.getByRole('slider', { name: 'Preview neuron input' });
    await slider.focus();
    await page.keyboard.press('Home');
    check(await slider.inputValue() === '0', `${width}: neuron Home key`);
    check((await page.locator('.wi-instrument > svg').getAttribute('aria-label'))?.includes('outputs 1 percent') ?? false, `${width}: low sigmoid output`);
    await page.keyboard.press('End');
    check(await slider.inputValue() === '100', `${width}: neuron End key`);
    check((await page.locator('.wi-instrument > svg').getAttribute('aria-label'))?.includes('outputs 99 percent') ?? false, `${width}: high sigmoid output`);
    const shortControls = await page.locator('.oh-home button:visible,.oh-home a:visible,.oh-home input:visible').evaluateAll(elements => elements.flatMap(element => {
      // A native checkbox is activated through its associated visible label.
      const target = element instanceof HTMLInputElement && ['checkbox', 'radio'].includes(element.type)
        ? element.labels?.[0] ?? element : element;
      const bounds = target.getBoundingClientRect();
      return bounds.height < 43.5 ? [`${element.textContent?.trim().slice(0, 45)}: ${bounds.height}px`] : [];
    }));
    check(!shortControls.length, `${width}: touch controls at least 44px (${shortControls.join('; ')})`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: expanded page fits`);
    await page.close();
  }
  check(!browserErrors.length, `No browser errors (${browserErrors.join('; ')})`);
  const summary = { url: home.href, checks, failures, browserErrors, browser: 'isolated Chromium', motion: 'reduced', scope: 'Local home interactions; no provider requests or physical-device acceptance.' };
  await writeFile(`${artifacts}/results.json`, `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify(summary, null, 2));
  if (failures.length) process.exitCode = 1;
} finally {
  await browser.close();
}
