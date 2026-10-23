/**
 * Manual continuity regressions from the independent rendered-experience review.
 * Run: ./node_modules/.bin/tsx tools/observatory/continuity-browser-test.ts
 * Override OBSERVATORY_QA_URL for a built preview. No hosted or recurring job is added.
 * Browser storage is isolated; API transports are disabled; browsing earns no credit.
 */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { ARGUMENT_CLAIMS, OBJECTIONS } from '../../src/observatory/content.ts';
import { LEARNING_KEY } from '../../src/observatory/learning-model.ts';
import { NOTEBOOK_KEY } from '../../src/observatory/notebook-model.ts';
import { JOURNEYS } from '../../src/observatory/journey-model.ts';
import { RESEARCH_CATEGORIES, RESEARCH_STUDIES, findStudies } from '../../src/observatory/research/index.ts';

const base = (process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/').split('#')[0];
const output = process.env.CONTINUITY_QA_OUT ?? 'out/observatory-qa/continuity';
const checks: { width: number; name: string; passed: boolean; detail?: string }[] = [];
const errors: string[] = [], writes: string[] = [], blockedApi: { method: string; path: string }[] = [];
const overflow: { width: number; room: string; sizes: number[] }[] = [];
const journey = JOURNEYS.find(item => item.id === 'first-steps')!;
await mkdir(output, { recursive: true });
const totalStudies = RESEARCH_STUDIES.length;
assert.equal(new Set(RESEARCH_STUDIES.map(study => study.id)).size, totalStudies, 'Every record has a unique identity');
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
try {
  for (const width of [320, 390, 768, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 1000 }, reducedMotion: 'reduce' });
    await context.route('**/*', route => {
      const request = route.request(), method = request.method(), path = new URL(request.url()).pathname;
      if (/^\/api(?:\/|$)/.test(path)) {
        blockedApi.push({ method, path });
        if (method !== 'GET') writes.push(`${method} ${path}`);
        return method === 'GET' && path === '/api/observatory'
          ? route.fulfill({ contentType: 'application/json', body: '{"enabled":false}' })
          : route.abort('blockedbyclient');
      }
      if (method !== 'GET') {
        writes.push(`${method} ${path}`);
        return route.abort('blockedbyclient');
      }
      if(new URL(request.url()).origin!==new URL(base).origin)return route.abort('blockedbyclient');
      return route.continue();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(`${width}px: ${error.message}`));
    async function ready() {
      await page.waitForFunction(() => !!document.querySelector('main h1') && !document.querySelector('.ob-loading'));
      assert.equal(await page.locator('.ob-error').count(), 0, 'The requested room opened without an error boundary');
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    }
    const shot = async (name: string) => {
      await ready();
      return page.screenshot({ path: `${output}/${name}-${width}.png` });
    };
    async function room(route: string) {
      await page.goto(`${base}#/${route}`);
      // Start each independent case with fresh component state. Navigating to the
      // same research hash intentionally retains the previous library filters.
      // Back/reload/detour behavior inside each case is tested without this helper.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await ready();
    }
    async function noOverflow(roomName: string) {
      const sizes = await page.evaluate(() => [document.body.scrollWidth, document.documentElement.scrollWidth]);
      if (sizes.some(size => size > width + 1)) overflow.push({ width, room: roomName, sizes });
      assert.ok(sizes.every(size => size <= width + 1), `${roomName} overflows ${width}px: ${sizes}`);
    }
    async function check(name: string, run: () => Promise<void>) {
      if (process.env.CONTINUITY_QA_FILTER && !name.includes(process.env.CONTINUITY_QA_FILTER)) return;
      try { await run(); checks.push({ width, name, passed: true }); }
      catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        checks.push({ width, name, passed: false, detail });
        await shot(`FAIL-${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`).catch(() => {});
        console.error(`${width}px ${name}: ${detail}`);
      }
    }
    async function contextAt(path: string, index: number) {
      await page.waitForURL(url => url.hash.split('?')[0] === path);
      await ready();
      const hash = new URL(page.url()).hash, params = new URLSearchParams(hash.split('?')[1]);
      assert.equal(params.get('journey'), journey.id);
      assert.equal(params.get('stop'), journey.stops[index].id);
      assert.match(await page.locator('.tc-breadcrumb').innerText(), new RegExp(`${index + 1} / 5`));
      assert.match(await page.locator('.tc-continuation .ob-kicker').innerText(), new RegExp(`${index + 1} of 5`, 'i'));
      assert.match(await page.locator('.tc-breadcrumb a').getAttribute('href') ?? '', new RegExp(`journey/first-steps\\?stop=${journey.stops[index].id}$`));
      if (path !== journey.stops[index].href) {
        const resume = page.locator('.tc-continuation [data-trail-resume]');
        const href = await resume.getAttribute('href') ?? '';
        assert.equal(href.split('?')[0], journey.stops[index].href);
        assert.equal(new URLSearchParams(href.split('?')[1]).get('stop'), journey.stops[index].id);
        assert.equal(await page.locator('[data-trail-next]').count(), 0);
      } else if (index < 4) {
        const next = page.locator('.tc-continuation [data-trail-next]');
        assert.match(await next.innerText(), new RegExp(journey.stops[index + 1].title));
        const href = await next.getAttribute('href') ?? '';
        assert.equal(href.split('?')[0], journey.stops[index + 1].href);
        assert.equal(new URLSearchParams(href.split('?')[1]).get('stop'), journey.stops[index + 1].id);
      }
    }

    await check('All rooms links and Escape focus', async () => {
      await room('journey/first-steps');
      {
        if (width > 900) {
          const primary = page.getByRole('navigation', { name: 'Explore the Observatory', exact: true }).getByRole('link');
          assert.deepEqual(await primary.evaluateAll(elements => elements.map(element => element.getAttribute('href'))), ['#/learn', '#/research', '#/map']);
        }
        const menu = page.locator('.ob-room-menu'), trigger = menu.locator(':scope > summary');
        await trigger.click();
        const links = menu.getByRole('navigation', { name: 'All Observatory rooms' }).getByRole('link');
        assert.equal(await links.count(), 16);
        assert.equal(new Set(await links.evaluateAll(elements => elements.map(element => element.getAttribute('href')))).size, 16);
        await noOverflow('All rooms open');
        await shot('all-rooms');
        await links.last().focus(); await links.last().press('Escape');
        assert.equal(await menu.getAttribute('open'), null);
        assert.ok(await trigger.evaluate(element => element === document.activeElement), 'Escape restores the directory trigger focus');
        await trigger.click();
        await menu.getByRole('link', { name: /^Research\b/ }).click();
        await page.waitForURL('**/#/research');
        await ready();
        assert.equal(await menu.getAttribute('open'), null, 'Following a room closes the directory');
        assert.ok(await page.locator('main').evaluate(element => element === document.activeElement), 'Following a room focuses its main content');
      }
    });

    await check('Journey context survives source study map and Guide button', async () => {
      await room('journey/first-steps');
      await page.locator('.jy-quick-start').click();
      await contextAt('#/wish', 0);
      const peek = page.locator('.ob-source-peek-study').first();
      assert.equal(await peek.getAttribute('open'), null);
      await peek.locator(':scope > summary').click();
      await peek.getByRole('link', { name: 'Study & context', exact: false }).click();
      await contextAt('#/research/goal-misgeneralization', 0);
      await page.locator('.ob-dossier-connections a').first().click();
      const mapHash = new URL(page.url()).hash.split('?')[0];
      assert.ok(mapHash.startsWith('#/map/'));
      await contextAt(mapHash, 0);
      await page.getByRole('button', { name: 'Talk through this claim', exact: false }).click();
      const guideHash = new URL(page.url()).hash.split('?')[0];
      assert.ok(guideHash.startsWith('#/guide/'));
      await contextAt(guideHash, 0);
      await page.getByLabel('Your question or objection').waitFor();
      await page.reload();
      await contextAt(guideHash, 0);
      await shot('trail-guide');
      await page.goBack();
      await contextAt(mapHash, 0);
      await noOverflow('Journey detour map');
    });

    await check('Exact returned stop hero Next exit reload and browser back', async () => {
      await room('wish?journey=first-steps&stop=wish');
      await contextAt('#/wish', 0);
      await page.locator('.tc-continuation [data-trail-next]').click();
      await contextAt('#/learn/neuron', 1);
      await page.locator('.tc-breadcrumb a').click();
      await page.waitForURL('**/#/journey/first-steps?stop=neuron');
      await ready();
      assert.match(await page.locator('.jy-stop.is-selected').innerText(), /One calculation/);
      assert.match(await page.locator('.jy-quick-question').innerText(), /Resume stop 2 of 5/i);
      const heroHref = await page.locator('.jy-quick-start').getAttribute('href') ?? '';
      assert.equal(heroHref.split('?')[0], '#/learn/neuron', 'Returning to stop2 must resume stop2 in the hero');
      assert.equal(new URLSearchParams(heroHref.split('?')[1]).get('stop'), 'neuron');
      await page.reload();
      await ready();
      assert.equal((await page.locator('.jy-quick-start').getAttribute('href'))?.split('?')[0], '#/learn/neuron');
      await page.locator('.jy-quick-start').click();
      await contextAt('#/learn/neuron', 1);
      await page.locator('.tc-continuation [data-trail-next]').click();
      await contextAt('#/learn/network', 2);
      await page.goBack();
      await contextAt('#/learn/neuron', 1);
      await page.locator('.tc-exit').click();
      await ready();
      assert.equal(new URL(page.url()).hash, '#/learn/neuron');
      assert.equal(await page.locator('.tc-breadcrumb').count(), 0);
      assert.equal(await page.locator('.tc-continuation').count(), 0);
      await page.goBack();
      await contextAt('#/learn/neuron', 1);
      await shot('trail-restored');
      await noOverflow('Returned trail stop');
    });

    await check('Research starts bounded and visual previews are closed and interactive', async () => {
      await room('research');
      assert.equal(await page.locator('.ob-study-card').count(), 12);
      assert.equal(await page.locator('.ob-study-preview[open]').count(), 0);
      assert.equal(await page.locator('.ob-trail[open]').count(), 0);
      assert.match(await page.locator('#research-results').innerText(), new RegExp(`${totalStudies} of ${totalStudies} records · 12 shown`));
      const preview = page.locator('.ob-study-preview').filter({has:page.locator('.rv-scene')}).first();
      assert.ok(!(await preview.locator('.rv-scene').isVisible()));
      await preview.locator(':scope > summary').click();
      assert.ok(await preview.locator('.rv-scene').isVisible(), 'Disclosure exposes the real SVG mechanism');
      const mechanism = preview.locator('.rv-mechanism');
      const reading = await preview.locator('.rv-reading').innerText();
      await preview.locator('.rv-advance').click();
      assert.equal(await mechanism.getAttribute('data-state'), '1');
      assert.notEqual(await preview.locator('.rv-reading').innerText(), reading, 'The visual control changes the illustrated mechanism');
      await shot('research-preview');
      await noOverflow('Research preview');
    });

    await check('Research pagination focus and filter resets', async () => {
      await room('research');
      await page.getByRole('button', { name: 'Show 12 more records', exact: false }).click();
      assert.equal(await page.locator('.ob-study-card').count(), 24);
      assert.ok(await page.locator('.ob-study-title').nth(12).evaluate(element => element === document.activeElement), 'Show more focuses the first new study');
      await shot('research-first-new');
      await page.getByRole('button', { name: `Show all ${totalStudies} matching records`, exact: true }).click();
      assert.equal(await page.locator('.ob-study-card').count(), totalStudies);
      assert.ok(await page.locator('.ob-study-title').nth(24).evaluate(element => element === document.activeElement), 'Show all focuses its first new study');
      await page.getByLabel('Search research & incidents', { exact: true }).fill('deception');
      await page.waitForFunction(expected => document.querySelectorAll('.ob-study-card').length === expected, Math.min(12, findStudies({ query: 'deception' }).length));
      await page.getByLabel('Search research & incidents', { exact: true }).fill('');
      await page.waitForFunction(() => document.querySelectorAll('.ob-study-card').length === 12);
      await page.getByRole('button', { name: `Show all ${totalStudies} matching records`, exact: true }).click();
      await page.getByRole('combobox', { name: 'Reading order', exact: true }).selectOption('newest');
      await page.waitForFunction(() => document.querySelectorAll('.ob-study-card').length === 12);
      await page.getByRole('combobox', { name: 'What kind of result?', exact: true }).selectOption('progress');
      await page.waitForFunction(expected => document.querySelectorAll('.ob-study-card').length === expected, Math.min(12, findStudies({ signal: 'progress' }).length));
      await noOverflow('Research filtered');
    });

    await check('Research returns to the exact featured trail card or comparison origin', async () => {
      async function openAndReturn(origin: string, browserBack = false) {
        const link=page.locator(origin).first();
        const href=await link.getAttribute('href');
        await link.focus();await link.press('Enter');
        await page.waitForURL(url=>url.hash===href);await ready();
        if(browserBack)await page.goBack();
        else await page.locator('.ob-dossier>a').first().click();
        await page.waitForURL(url=>url.hash==='#/research');await ready();
        await page.waitForFunction(({selector,href})=>{
          const focused=document.activeElement;
          return !!focused&&focused.matches(selector)&&focused.getAttribute('href')===href;
        },{selector:origin,href});
        assert(await page.evaluate(()=>{
          const target=document.activeElement!,r=target.getBoundingClientRect();
          return target.checkVisibility()&&r.top>=-1&&r.top<innerHeight-40;
        }),'The invoking link is visible and focused after return');
      }
      await room('research');
      await openAndReturn('.ob-incident-featured>a',true);
      await shot('research-featured-return');
      const trail=page.locator('[data-research-trail="incidents"]');
      await trail.locator(':scope > summary').click();
      await openAndReturn('[data-research-trail="incidents"] a');
      assert.notEqual(await trail.getAttribute('open'),null,'Returning reopens the originating reading trail');
      await shot('research-trail-return');
      await page.getByLabel('Search research & incidents',{exact:true}).fill('hugging face');
      await openAndReturn('.ob-study-title');
      assert.equal(await page.getByLabel('Search research & incidents',{exact:true}).inputValue(),'hugging face');
      await page.getByLabel('Search research & incidents',{exact:true}).fill('');
      await page.getByRole('button',{name:/^Compare /}).first().click();
      await page.getByRole('button',{name:/^Compare /}).first().click();
      await page.getByRole('button',{name:'Compare studies',exact:false}).click();
      await openAndReturn('.ob-comparison-sources a[href^="#/research/"]');
      await noOverflow('Research return origins');
    });

    await check('Research premise and direct objection links reveal their chosen explanation', async () => {
      await room('research/hugging-face-agent-intrusion');
      const premise=page.locator('.ob-dossier-connections a').first();
      const href=await premise.getAttribute('href');
      const id=href!.split('/').at(-1)!;
      await premise.focus();await premise.press('Enter');
      await page.waitForURL(url=>url.hash===href);await ready();
      await page.waitForFunction(()=>document.activeElement?.id==='ob-atlas-selected-claim');
      assert.equal(await page.locator('#ob-atlas-claim-title').innerText(),ARGUMENT_CLAIMS.find(claim=>claim.id===id)!.title);
      const heading=await page.locator('#ob-atlas-claim-title').boundingBox();
      assert(heading&&heading.y>=0&&heading.y+heading.height<=page.viewportSize()!.height,'Chosen claim heading is in view immediately');
      await shot('source-to-premise');
      await page.reload();await ready();
      await page.waitForFunction(()=>document.activeElement?.id==='ob-atlas-selected-claim');
      await room(`objections/${OBJECTIONS[0].id}`);
      await page.waitForFunction(id=>document.activeElement?.id===`ob-objection-${id}`,OBJECTIONS[0].id);
      assert.notEqual(await page.locator(`#ob-objection-${OBJECTIONS[0].id} .ob-objection-body`).count(),0);
      await noOverflow('Deep-linked explanations');
    });

    await check('Optional research field map selects and focuses the actual results', async () => {
      await room('research');
      await page.locator('.ob-research-field-map > summary').click();
      for (const category of RESEARCH_CATEGORIES) {
        await page.locator('.ob-instrument-domains').getByRole('button', { name: category.label, exact: false }).click();
        await page.waitForFunction(label => document.querySelector('.ob-research-categories button[aria-pressed="true"]')?.textContent?.trim() === label, category.label);
        await page.waitForFunction(() => document.activeElement?.id === 'research-results');
        assert.match(await page.locator('#research-results').innerText(), new RegExp(category.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        assert.equal(await page.locator('.ob-study-card').count(), Math.min(12, findStudies({ category: category.id }).length));
        assert.equal(await page.getByRole('group', { name: 'Research subject', exact: true }).getByRole('button', { name: category.label, exact: true }).getAttribute('aria-pressed'), 'true');
      }
      await shot('research-lens-focus');
      await noOverflow('Research lens');
    });

    await check('Map keeps selected nodes horizontally visible and nearby selection works', async () => {
      await room('map');
      const selector = page.getByLabel('Select an argument premise', { exact: true });
      async function selectedIsVisible() {
        await page.waitForFunction(() => {
          const frame = document.querySelector('.ai-viewport')?.getBoundingClientRect();
          const node = document.querySelector('.ai-node.is-selected')?.getBoundingClientRect();
          return frame && node && node.left >= frame.left - 1 && node.right <= frame.right + 1;
        });
      }
      await selectedIsVisible();
      for (const id of ['beyond-human', 'conclusion']) { await selector.selectOption(id); await selectedIsVisible(); }
      await shot('map-selected');
      const selected = ARGUMENT_CLAIMS.find(claim => claim.id === 'conclusion')!;
      const neighbour = ARGUMENT_CLAIMS.find(claim => claim.id === selected.dependsOn[0])!;
      const nearby = page.locator('.ai-nearby').getByRole('button', { name: neighbour.title, exact: false });
      await nearby.focus();
      await nearby.press('Enter');
      assert.equal(await selector.inputValue(), neighbour.id);
      await selectedIsVisible();
      await page.waitForFunction(() => document.querySelector('.ai-node.is-selected') === document.activeElement);
      assert.equal(await page.locator('#ob-atlas-claim-title').innerText(), neighbour.title);
      await page.getByRole('button', { name: 'What draws on it?', exact: true }).click();
      await page.getByRole('button', { name: 'Withhold this premise', exact: false }).click();
      assert.equal(await page.locator('.ai-cut').count(), 1, 'Withholding is reflected on the selected graph node');
      assert.ok(await page.locator('.ai-node.is-questioned').count() > 0, 'The graph marks the affected authored premises');
      await page.getByRole('button', { name: 'Restore the premise', exact: false }).click();
      assert.equal(await page.locator('.ai-cut,.ai-node.is-questioned').count(), 0, 'Restoring removes the temporary withholding state');
      await shot('map-nearby');
      await noOverflow('Argument map');
    });

    await check('Objections precede closed optional practice', async () => {
      await room('objections');
      await page.locator('.dn-directory > summary').press('Enter');
      const list = page.locator('.ob-objection-list'), practice = page.locator('.ob-objection-practice');
      assert.equal(await list.locator('.ob-objection-card').count(), OBJECTIONS.length);
      assert.equal(await practice.getAttribute('open'), null);
      assert.ok(await list.evaluate((element, practiceSelector) => Boolean(element.compareDocumentPosition(document.querySelector(practiceSelector)!) & Node.DOCUMENT_POSITION_FOLLOWING), '.ob-objection-practice'));
      assert.ok((await list.boundingBox())!.y < (await practice.boundingBox())!.y);
      assert.equal(await practice.locator('.rw-bench').count(), 1, 'The actual optional practice is present');
      assert.ok(!(await practice.locator('.rw-bench').isVisible()), 'The optional practice starts closed');
      const search = page.getByRole('searchbox', { name: 'Find a question', exact: true });
      assert.equal(await search.getAttribute('placeholder'), 'Try “shutdown” or “evidence”');
      for (const query of ['shutdown', 'evidence']) {
        await search.fill(query);
        const count = Number((await page.locator('.ob-objection-count').innerText()).match(/^\d+/)?.[0]);
        assert.ok(count > 0, `The suggested query “${query}” must find an actual objection`);
        assert.equal(await list.locator('.ob-objection-card').count(), count);
      }
      await search.fill('');
      await practice.locator(':scope > summary').click();
      assert.ok(await practice.locator('.rw-bench').isVisible(), 'The optional practice opens when requested');
      await practice.locator(':scope > summary').click();
      await shot('objections-first');
      await noOverflow('Objections');
    });

    await check('Browsing creates no learning credit or room completion', async () => {
      assert.equal(await page.evaluate(key => localStorage.getItem(key), LEARNING_KEY), null);
      const notebook = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{"completed":[]}'), NOTEBOOK_KEY);
      assert.deepEqual(notebook.completed, []);
      await room('progress'); await page.reload();
      await page.locator('.pc-history>summary').click();
      assert.equal(await page.locator('.ob-learning-xp strong').innerText(), '0');
      assert.equal(await page.evaluate(key => localStorage.getItem(key), LEARNING_KEY), null);
    });
    await context.close();
  }
} finally { await browser.close(); }

const failures = checks.filter(check => !check.passed);
await writeFile(`${output}/result.json`, JSON.stringify({ base, passed: checks.length - failures.length, total: checks.length, checks, errors, writes, blockedApi, overflow, paidCalls: 0 }, null, 2));
console.log(JSON.stringify({ passed: checks.length - failures.length, total: checks.length, failures, errors, writes, overflow, output }, null, 2));
assert.deepEqual(errors, [], 'No browser runtime errors');
assert.deepEqual(writes, [], 'No API writes attempted');
assert.deepEqual(failures, [], 'Every continuity assertion must pass');
