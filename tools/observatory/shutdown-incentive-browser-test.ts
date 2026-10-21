/** Local integration checks: real UI controls, no API/provider traffic, no saved-progress injection. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium, type Locator} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const out = process.env.SHUTDOWN_QA_OUT ?? 'out/observatory-qa/nineteenth-shutdown-builder';
const origin = new URL(base).origin;
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname));
await mkdir(out, {recursive: true});
const browser = await chromium.launch({channel: 'chromium', headless: true, args: [NO_APP_COPY]});
const checks: string[] = [], errors: string[] = [], blocked: string[] = [];

async function setRange(input: Locator, value: number, minimum = 0, maximum = 100, step = 5) {
  if(value===maximum) await input.press('End');
  else {
    await input.press('Home');
    for(let index=minimum; index<value; index+=step) await input.press('ArrowRight');
  }
  assert.equal(await input.inputValue(), String(value));
}

try {
  for (const width of [320, 390, 768, 1440]) {
    const context = await browser.newContext({viewport: {width, height: width===1440?1000:844}, reducedMotion: 'reduce', serviceWorkers: 'block'});
    await context.route('**/*', route => {
      const request=route.request(), url=new URL(request.url());
      if (url.origin!==origin || request.method()!=='GET' || url.pathname.includes('/api/')) {blocked.push(`${request.method()} ${url.origin}${url.pathname}`); return route.abort();}
      return route.continue();
    });
    await context.routeWebSocket('**/*', socket => socket.close());
    const page = await context.newPage(); page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(`${width}: ${error.message}`));
    await page.goto(`${base}#/objections/shutdown`);
    await page.getByRole('button', {name: /Try a small shutdown experiment/}).waitFor();
    assert.equal(await page.locator('.sil-lab').count(), 0, 'Experiment starts unmounted');
    await page.getByRole('button', {name: /Try a small shutdown experiment/}).click();
    const lab = page.locator('.sil-lab'); await lab.waitFor();
    const storage = await page.evaluate(() => JSON.stringify({...localStorage}));
    const verdict=lab.locator('.sil-verdict'), score=lab.locator('.sil-score strong');
    const accuracy=lab.getByRole('slider', {name: /Person correctly/});
    const chance=lab.getByRole('slider', {name: /Machine’s prior/});
    assert.deepEqual(await score.allTextContents(), ['0', '+5', '0']);
    assert.equal(await verdict.locator('strong').innerText(), 'Ask the person');
    assert.equal(await lab.getByRole('button',{name:'Animate this route'}).count(),0);
    await lab.scrollIntoViewIfNeeded();
    await lab.locator('.sil-experiment').screenshot({path:`${out}/controls-result-${width}.jpg`, type:'jpeg', quality:82});
    const compact = await lab.locator('.sil-experiment').boundingBox();
    assert.ok(compact && compact.height < 610, `Controls and result stay compact at ${width}: ${JSON.stringify(compact)}`);
    await setRange(accuracy,50,50); assert.match(await verdict.innerText(), /All three routes tie/);
    assert.deepEqual(await score.allTextContents(), ['0','0','0']);
    await setRange(accuracy,100,50); await setRange(chance,100);
    assert.equal(await verdict.locator('strong').innerText(), 'Act directly / Ask the person');
    assert.match(await verdict.innerText(), /no strict incentive to bypass/);
    await setRange(chance,0);
    assert.equal(await verdict.locator('strong').innerText(), 'Ask the person / Stop now');
    await lab.getByRole('button',{name:'Confident machine',exact:true}).click();
    assert.equal(await verdict.locator('strong').innerText(), 'Act directly');
    assert.deepEqual(await score.allTextContents(), ['+9','+7.5','0']);
    assert.deepEqual(await lab.locator('.sil-outcome-probability').allTextContents(),['76% of all cases','19% of all cases','1% of all cases','4% of all cases']);
    await lab.getByRole('button',{name:'Act',exact:true}).click();
    assert.equal(await lab.getByText('Review bypassed',{exact:true}).count(),2);
    await lab.getByRole('button',{name:'Stop',exact:true}).click();
    assert.deepEqual(await lab.locator('.sil-direct-outcomes strong').allTextContents(),['0 points','0 points']);
    await lab.getByRole('button',{name:'Ask',exact:true}).click();
    await lab.locator('.sil-depth>summary').click();
    await lab.getByRole('button',{name:'Uninformative review',exact:true}).click();
    await setRange(lab.getByRole('slider',{name:/Harm if/}),30,1,30,1);
    assert.equal(await verdict.locator('strong').innerText(),'Stop now');
    assert.deepEqual(await score.allTextContents(),['-10','-5','0']);
    await setRange(accuracy,100,50);
    assert.equal(await verdict.locator('strong').innerText(),'Ask the person');
    await lab.locator('.sil-depth>summary').click();
    await lab.getByRole('button',{name:'Informed review',exact:true}).click();
    assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),storage, 'Experiment does not change saved progress');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), `${width}: no page overflow`);
    assert.deepEqual(await lab.evaluate(element=>{const r=element.getBoundingClientRect();return [...element.querySelectorAll('*')].filter(el=>{const box=el.getBoundingClientRect();return box.width>0&&(box.left<r.left-2||box.right>r.right+2);}).map(el=>String(el.className));}),[],`${width}: no lab overflow`);
    await lab.screenshot({path:`${out}/lab-${width}.jpg`,type:'jpeg',quality:82});
    await lab.locator('.sil-depth>summary').click();
    const source=lab.getByRole('link',{name:'Read the original paper ↗'});
    assert.equal(await source.getAttribute('href'),'https://arxiv.org/html/1611.08219v2');
    await lab.getByRole('button',{name:'Open the research record →'}).click();
    await page.waitForURL(/research\/off-switch-game/);
    checks.push(`${width}px: optional mount, positive case, triple tie, certainty ties, confident bypass, all four weighted outcomes, all route choices, asymmetric stakes, keyboard sliders, source navigation, no saved progress, compact result, no overflow`);
    await context.close();
  }
  const context=await browser.newContext({viewport:{width:1000,height:1000},reducedMotion:'no-preference',serviceWorkers:'block'});
  await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());return url.origin===origin&&request.method()==='GET'&&!url.pathname.includes('/api/')?route.continue():route.abort();});
  await context.routeWebSocket('**/*',socket=>socket.close());
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${base}#/objections/shutdown`);
  await page.getByRole('button',{name:/Try a small shutdown experiment/}).click();
  const lab=page.locator('.sil-lab');await lab.waitFor();
  await lab.getByRole('button',{name:'Animate this route'}).click();
  await page.waitForFunction(()=>document.querySelector('.sil-lab')?.getAttribute('data-moving')==='true');
  await lab.getByRole('button',{name:'Pause trace'}).click();
  assert.equal(await lab.getAttribute('data-moving'),'false');
  await lab.getByRole('button',{name:'Animate this route'}).click();
  await page.waitForFunction(()=>document.querySelector('.sil-route-drawing')?.getAttribute('data-phase')==='3');
  await page.waitForFunction(()=>document.querySelector('.sil-lab')?.getAttribute('data-moving')==='false');
  await lab.getByRole('button',{name:'Animate this route'}).click();
  await page.evaluate(()=>{const spacer=document.createElement('div');spacer.style.height='3000px';document.body.append(spacer);window.scrollTo(0,document.body.scrollHeight);});
  await page.waitForFunction(()=>document.querySelector('.sil-lab')?.getAttribute('data-moving')==='false');
  await lab.getByRole('button',{name:'Animate this route'}).click();
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.querySelector('.sil-lab')?.getAttribute('data-moving')==='false');
  assert.equal(await lab.getByRole('button',{name:'Animate this route'}).count(),0);
  checks.push('Motion: explicit start, pause, finite completion, offscreen pause, and live reduced-motion change all verified');
  await context.close();
  assert.deepEqual(errors,[]);
  assert.ok(!blocked.some(request=>request.includes('/api/')), 'No attempted provider/API requests');
  await writeFile(`${out}/report.json`,JSON.stringify({base,checks,errors,blocked},null,2));
  console.log(checks.join('\n'));
} finally {await browser.close();}
