// Manual local optics QA: npx tsx tools/observatory/specimen-optics-browser-test.ts
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { NO_APP_COPY } from '../../render/browser.ts';
const out = resolve(process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/live-specimens');
const url = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/#/';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks: {label:string;pass:boolean;detail?:unknown}[] = [];
const check = (pass:boolean,label:string,detail?:unknown) => checks.push({label,pass,detail});
const hash = (b:Buffer) => createHash('sha256').update(b).digest('hex');
try {
 for (const width of [1440,390,320]) {
  const page = await browser.newPage({viewport:{width,height:1000},deviceScaleFactor:2});
  await page.addInitScript(`window.__specimenDraws=0;for(const kind of ['WebGLRenderingContext','WebGL2RenderingContext']){const proto=window[kind]?.prototype;if(!proto)continue;for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const original=proto[name];if(!original)continue;proto[name]=function(...args){if(this.canvas?.classList.contains('specimen-optics'))window.__specimenDraws++;return Reflect.apply(original,this,args);};}}`);
  const draws = () => page.evaluate<number>('window.__specimenDraws');
  await page.route('**/api/**',route=>route.fulfill({contentType:'application/json',body:'{"enabled":false}'}));
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'networkidle'});
  const activity=page.locator('.oh-experiment-disclosure');
  if(await activity.count()&&await activity.getAttribute('open')===null)await activity.locator(':scope > summary').click();
  const stage=page.locator('.specimen-assembly');const canvas=stage.locator('canvas');
  await stage.scrollIntoViewIfNeeded();
  await canvas.waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('[data-optics-state=ready][data-motion-state=active]'));
  await page.evaluate(()=>document.fonts.ready);
  // Isolate the transparent optical canvas from unrelated page background animation.
  await stage.evaluate(el => { (el as HTMLElement).style.background = '#080e19'; });
  await page.waitForTimeout(1200);
  await page.screenshot({path:`${out}/${width}-page.png`,fullPage:true});
  const a=await canvas.screenshot({path:`${out}/${width}-live-1.png`});
  const activeDraws=await draws();
  await page.waitForTimeout(11000);
  const b=await canvas.screenshot({path:`${out}/${width}-live-12.png`});
  check(hash(a)!==hash(b),`${width}: optical materials continue moving after eleven seconds`);
  check(await draws()>activeDraws,`${width}: visible optical renderer keeps issuing WebGL draws`);
  const resolution=await canvas.evaluate((c:HTMLCanvasElement)=>({width:c.width,height:c.height,cssWidth:c.getBoundingClientRect().width,cssHeight:c.getBoundingClientRect().height,ratio:devicePixelRatio}));
  check(Math.abs(resolution.width/resolution.cssWidth-2)<.03,`${width}: canvas stays crisp at device 2x`,resolution);
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${width}: no overflow`);
  await page.getByRole('button',{name:'Pause specimen motion',exact:true}).click();
  await page.waitForTimeout(200);
  check(await canvas.getAttribute('data-motion-state')==='paused',`${width}: explicit pause`);
  // Settle unrelated CSS hover transitions; WebGL draw counts below remain the pause check.
  await canvas.screenshot({animations:'disabled'}); const pausedDraws=await draws(); await page.waitForTimeout(500); const pausedB=await canvas.screenshot({animations:'disabled'});
  check(await draws() === pausedDraws, `${width}: pause issues zero WebGL draws`);
  // Composite screenshot pixels can settle by 1–2 RGB levels without a draw.
  // The exact zero-draw assertion above tests optical pause without that false failure.
  await page.getByRole('button',{name:'Swap the places',exact:true}).click();
  await stage.scrollIntoViewIfNeeded();
  const swapped=await canvas.screenshot({path:`${out}/${width}-paused-place-swap.png`});
  check(hash(swapped)!==hash(pausedB),`${width}: controls change optical objects while paused`);
  check((await stage.locator('svg.specimen-scene').getAttribute('aria-label'))?.includes('star on the right')??false,`${width}: place swap semantic geometry`);
  await page.getByRole('button',{name:'Swap the colors',exact:true}).click();
  await stage.scrollIntoViewIfNeeded();
  const colored=await canvas.screenshot({path:`${out}/${width}-paused-color-swap.png`});
  check(hash(colored)!==hash(swapped),`${width}: colors change actual optical materials`);
  await page.getByRole('button',{name:'Resume specimen motion',exact:true}).click();
  check(await canvas.getAttribute('data-motion-state')==='active',`${width}: explicit resume`);
  await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await page.waitForTimeout(200);
  check(await canvas.getAttribute('data-motion-state')==='offscreen',`${width}: offscreen sleeps`);
  const offscreenDraws=await draws();await page.waitForTimeout(500);check(await draws()===offscreenDraws,`${width}: offscreen issues zero WebGL draws`);
  await stage.scrollIntoViewIfNeeded();await page.waitForTimeout(200);
  check(await canvas.getAttribute('data-motion-state')==='active',`${width}: viewport entry resumes`);
  // Simulate document.hidden: local guard evidence, not an OS background-tab test.
  await page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));");
  check(await canvas.getAttribute('data-motion-state')==='hidden',`${width}: simulated hidden document sleeps`);
  const hiddenDraws=await draws();await page.waitForTimeout(500);check(await draws()===hiddenDraws,`${width}: simulated hidden document issues zero WebGL draws`);
  await page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));");
  check(await canvas.getAttribute('data-motion-state')==='active',`${width}: visible document resumes`);
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(200);
  check(await canvas.getAttribute('data-motion-state')==='reduced',`${width}: reduced motion stops loop`);
  await canvas.screenshot({path:`${out}/${width}-reduced.png`});const reducedDraws=await draws();await page.waitForTimeout(500);await canvas.screenshot({path:`${out}/${width}-reduced-later.png`});
  check(await draws()===reducedDraws,`${width}: reduced motion issues zero WebGL draws`);
  check(await canvas.getAttribute('data-optics-state')==='ready',`${width}: reduced motion retains the 3D geometry`);
  await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForTimeout(100);
  check(await canvas.getAttribute('data-motion-state')==='active',`${width}: system motion change resumes`);
  check(!errors.length,`${width}: no browser errors`,errors);
  await page.evaluate("location.hash='/learn'");await page.waitForTimeout(250);
  const unmountedDraws=await draws();await page.waitForTimeout(500);check(await draws()===unmountedDraws,`${width}: unmount issues zero WebGL draws`);
  await page.close();
 }
 await writeFile(`${out}/results.json`,JSON.stringify(checks,null,2)+'\n');console.log(JSON.stringify({checks:checks.length,failures:checks.filter(c=>!c.pass)},null,2));
 if(checks.some(c=>!c.pass))process.exitCode=1;
}finally{await browser.close();}
