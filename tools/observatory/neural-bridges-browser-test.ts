/** Manual integration check: real routes, cold progress reads, guide handoff, and trail prerequisites. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { LEARNING_KEY } from '../../src/observatory/learning-model.ts';
import { LEARNING_QUESTIONS } from '../../src/observatory/learning-questions.ts';
import { JOURNEYS } from '../../src/observatory/journey-model.ts';

const base = (process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/').split('#')[0];
const output = process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/neural-bridges';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const checks: string[] = [], errors: string[] = [], posts: string[] = [];
const chapters = ['neuron', 'network', 'training', 'generalization', 'text-loop', 'attention', 'transformer', 'superposition', 'dictionary', 'interventions'];
try {
  for (const width of [1440, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await context.route('**/api/**', route => {
      const request = route.request();
      if (request.method() === 'POST') posts.push(request.url());
      return request.method() === 'GET'
        ? route.fulfill({ contentType: 'application/json', body: '{"enabled":false}' })
        : route.abort('blockedbyclient');
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    async function room(route: string) {
      await page.goto(`${base}#/${route}`);
      await page.locator('.ob-loading').waitFor({ state: 'hidden' });
    }
    try {
      await room('learn');
      assert.deepEqual(await page.locator('#nw-chapter-picker option').evaluateAll(options => options.map(option => (option as HTMLOptionElement).value)), chapters);
      for (const [index, id] of chapters.entries()) {
        await page.locator('#nw-chapter-picker').selectOption(id);
        await page.waitForURL(`**/#/learn/${id}`);
        assert.match(await page.locator('.nw-chapter-head .nw-eyebrow').innerText(), new RegExp(`Experiment ${String(index + 1).padStart(2, '0')} / 10`, 'i'));
        assert.equal(await page.locator('.nw-chapter > .ob-checkpoint').count(), 1);
        const dimensions = await page.evaluate(() => [document.body.scrollWidth, document.documentElement.scrollWidth]);
        assert.ok(dimensions.every(size => size <= width + 1), `${id} overflows at ${width}px`);
      }
      assert.equal(await page.evaluate(key => localStorage.getItem(key), LEARNING_KEY), null, 'Browsing chapters must not award learning progress');
      checks.push(`${width}px: all ten chapters reachable, correct numbering, one checkpoint, no overflow or progress from browsing`);

      for (const id of ['text-loop', 'dictionary']) {
        await room(`learn/${id}`);
        await page.getByRole('button', { name: '03 · Math & research', exact: true }).click();
        assert.ok((await page.locator('.nw-depth-content').innerText()).length > 150);
        await page.getByRole('button', { name: '01 · Plain language', exact: true }).click();
        const plainExplanation = await page.locator('.nw-depth-content').innerText();
        assert.ok(plainExplanation.length > 150, `${id}: Plain language must explain the experiment`);
        assert.match(plainExplanation, id === 'text-loop' ? /twelve invented sentences/ : /patterns we invented/);
        await page.getByRole('link', { name: 'Explore this chapter with the guide', exact: false }).click();
        const input = page.getByLabel('Your question or objection');
        await input.waitFor();
        assert.equal(await input.inputValue(), LEARNING_QUESTIONS[`neural-${id}`]);
        await input.fill(`A synthetic edited question about ${id}.`);
        assert.equal(await input.inputValue(), `A synthetic edited question about ${id}.`);
        assert.ok(await page.getByRole('button', { name: 'Send to the guide', exact: false }).isDisabled());
      }
      checks.push(`${width}px: both new chapters expose optional mathematical depth and editable manual guide questions`);

      const inside = JOURNEYS.find(journey => journey.id === 'inside-networks')!;
      for (const id of ['text-loop', 'dictionary']) {
        const index = inside.stops.findIndex(stop => stop.prerequisite?.href === `#/learn/${id}`);
        assert.ok(index >= 0, `${id} has an explicit trail prerequisite`);
        await room('journey/inside-networks');
        await page.locator('.jy-stop').nth(index).click();
        await page.locator('.jy-prerequisite a').click();
        await page.waitForURL(`**/#/learn/${id}?**`);
        await page.locator(id === 'text-loop' ? '.tl-demo' : '.dl-lab').waitFor();
      }
      checks.push(`${width}px: both new instruments open from their actual guided-trail prerequisite`);

      const cases = [
        { id: 'text-loop', wrong: 'Its weights automatically learn from the token it just wrote.', correct: 'The context changes, while the same weights compute another distribution.' },
        { id: 'dictionary', wrong: 'Every latent is a complete human-readable concept.', correct: 'Its reconstruction matches the measured inputs closely; feature identity needs other tests.' },
      ];
      for (const item of cases) {
        await room(`learn/${item.id}`);
        await page.locator('.nw-deeper-checkpoint > summary').click();
        const checkpoint = page.locator('.nw-deeper-checkpoint .ob-checkpoint');
        await checkpoint.getByRole('radio', { name: item.wrong, exact: true }).check();
        await checkpoint.getByRole('button', { name: 'Check my prediction', exact: false }).click();
        assert.match(await checkpoint.locator('.ob-checkpoint-feedback').innerText(), /A useful distinction to revisit/);
        await checkpoint.getByRole('button', { name: 'Try again from memory', exact: false }).click();
        await checkpoint.getByRole('radio', { name: item.correct, exact: true }).check();
        await checkpoint.getByRole('button', { name: 'Check my prediction', exact: false }).click();
        assert.match(await checkpoint.locator('.ob-checkpoint-feedback').innerText(), /Your prediction holds/);
      }
      await room('progress');
      await page.reload(); // Cold-read registry must know both IDs before either chapter mounts.
      await page.locator('.pc-history > summary').click(); // Saved XP is inside optional practice history.
      assert.equal(await page.locator('.ob-learning-xp strong').innerText(), '20');
      const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}'), LEARNING_KEY);
      assert.equal(saved.records.length, 2);
      assert.deepEqual(saved.records.map((record: { id: string; attempts: number }) => [record.id, record.attempts]), [['neural-text-loop', 2], ['neural-dictionary', 2]]);
      await page.screenshot({ path: `${output}/progress-${width}.png` });
      checks.push(`${width}px: wrong answers, retries, and 20 unique XP survive a direct cold learning-map reload`);
    } finally { await context.close(); }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(posts, []);
  await writeFile(`${output}/result.json`, JSON.stringify({ base, checks, errors, posts, paidCalls: 0 }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, checks, errors, posts, output }, null, 2));
} finally { await browser.close(); }
