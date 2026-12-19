// Verify the journey, not just the pages at either end. Optional file arguments
// exercise the same flow in a single HTML file or an extracted review package.
import { preview } from 'astro';
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const files = process.argv.slice(2);
const server = files.length ? null : await preview({server:{host:'127.0.0.1',port:4391},logLevel:'error'});
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
const base = server && `http://127.0.0.1:${server.port}${(process.env.BASE_PATH || '/').replace(/\/$/,'')}`;
const errors = [];
async function open(url,width,lang='zh',reduce=false) {
  const p = await browser.newPage({viewport:{width,height:width>740?850:844},offline:!!files.length,
    reducedMotion:reduce?'reduce':'no-preference',hasTouch:width<=740});
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('requestfailed',r=>{if (!r.failure()?.errorText.includes('ABORTED')) errors.push(r.url().slice(0,120))});
  p.on('request',r=>{if (files.length && /^https?:/.test(r.url())) errors.push(r.url())});
  await p.goto(url);
  if (lang==='en' && (await p.getAttribute('html','lang'))!=='en') await p.click('.lang');
  await p.waitForSelector(`html[lang|=${lang}] .platforms a`);
  await p.waitForLoadState('load');
  await p.evaluate(()=>document.fonts.ready);
  return p;
}
const finish = p=>p.evaluate(async()=>{
  await Promise.allSettled(document.getAnimations().filter(a=>a.timeline===document.timeline).map(a=>a.finished));
});
const view = (p,id)=>p.waitForSelector(`.stage[data-view="${id}"]`,{state:'attached'});
const started = p=>p.waitForFunction(()=>{const v=document.querySelector('video');return v && !v.paused && v.currentTime>0 && v.readyState>=2});
const position = p=>p.evaluate(()=>window.scrollY);

async function journey(url,width,lang) {
  const p = await open(url,width,lang);
  const mobile = width<=740;
  const home = p.url();
  assert.equal(await p.locator('video').count(),0);
  // Pause the actual animations in the click task. Check positions, delay,
  // outgoing vs incoming motion and final layout without depending on CPU speed.
  const frames = await p.evaluate(()=>{
    const rect = s=>document.querySelector(s).getBoundingClientRect();
    const center = s=>rect(s).top+rect(s).height/2;
    const first=center('.platforms a');
    document.querySelector('.actions .install').click();
    const motions=document.getAnimations().filter(a=>a.timeline===document.timeline);
    const flight=motions.filter(a=>a.effect.getTiming().duration===280 && a.effect.target.matches('.install nav a'));
    for(const a of motions) a.pause();
    const read = t=>{
      for(const a of motions) a.currentTime=t;
      return [rect('.west').x,rect('.east').x,center('.install nav a'),+getComputedStyle(document.querySelector('.install section:not([hidden])')).opacity];
    };
    const out=[flight.length,first,read(0),read(65),read(205),read(400)];
    motions.forEach(a=>a.finish());return out;
  });
  const [count,first,zero,mid,late,end]=frames;
  if (!mobile) {
    assert.equal(count,4);
    assert(Math.abs(first-zero[2])<1);
    assert(mid[0]<zero[0] && mid[1]>zero[1]);
    assert(first>mid[2] && mid[2]>late[2] && late[2]>end[2]);
    assert(mid[3]===0 && late[3]>0 && late[3]<1 && end[3]===1);
  } else {
    assert.equal(count,0);
    assert.equal(await p.locator('.east').evaluate(el=>getComputedStyle(el).opacity),'0');
  }
  await p.click('.install nav a[href="#codex"]');
  assert.equal(new URL(p.url()).hash,'#codex');
  assert(await p.isVisible('#codex code'));
  await p.click('.install [data-overview]');await view(p,'home');
  if (!mobile) {
    assert(await p.evaluate(()=>document.getAnimations().some(a=>a.effect.target.matches('.west') && a.effect.getTiming().duration===280)));
  }
  await finish(p);
  assert.equal(p.url(),home);
  assert(await p.evaluate(()=>document.activeElement.matches('.actions .install')));
  await p.click('.actions .install');await finish(p);
  assert(await p.isVisible('#codex code'));
  await p.click('[data-demo]');await started(p);await finish(p);
  assert.equal(await position(p),0);
  assert.equal(await p.locator('video').count(),1);
  await p.click('[data-start="36"]');
  await p.waitForFunction(()=>document.querySelector('video').currentTime>=36 && document.querySelector('.caption').textContent.includes('RTL'));
  await p.click('.toggle');
  await p.click('.subtitles');assert(!await p.isVisible('.caption'));
  await p.click('.subtitles');assert(await p.isVisible('.caption'));
  await p.keyboard.press('Escape');await view(p,'home');await finish(p);
  assert.match(await p.innerText('.watch'),lang==='zh'?/继续观看/:/Resume demo/);
  assert.match(await p.innerText('.watch time'),/0:3[6-9]/);
  await p.click('.watch');await started(p);await finish(p);
  assert(await p.evaluate(()=>document.querySelector('video').currentTime>=36));
  await p.click('[data-install]');await view(p,'install');await finish(p);
  assert(await p.isVisible('#codex code'));
  assert(await p.evaluate(()=>document.querySelector('video').paused));
  await p.goBack();await view(p,'home');await finish(p);
  await p.goForward();await view(p,'install');await finish(p);
  await p.reload();await view(p,'install');assert(await p.isVisible('#codex code'));
  await p.click('.lang');await view(p,'install');assert(await p.isVisible('#codex code'));
  await p.click('.install [data-overview]');await view(p,'home');await finish(p);
  await p.click('.story');await p.waitForSelector('article h1');
  await p.evaluate(()=>document.fonts.ready);
  assert.equal(await p.locator('video').count(),0);
  if (mobile) await p.click('.outline-slot summary');
  await p.click('.article-toc a[href="#verification"]:visible');
  assert.equal(await p.locator('details.article-toc[open]').count(),0);
  await p.waitForSelector('nav.article-toc [href="#verification"][aria-current]',{state:'attached'});
  const heading = await p.locator('#verification').boundingBox();
  assert(heading.y>=56 && heading.y<102, `heading: ${heading.y}`);
  if(mobile){
    const y=await position(p);
    // Do not let automation scroll a sticky header into the middle of the page.
    const toggle = await p.locator('.outline-slot summary').boundingBox();
    await p.touchscreen.tap(toggle.x+12,toggle.y+12);
    assert(await p.isVisible('details [href="#verification"][aria-current]'));
    await p.keyboard.press('Escape');assert.equal(await position(p),y);
  }
  await p.locator('.article-demo').evaluate(el=>el.scrollIntoView({block:'center'}));
  const y=await position(p);
  await p.click('.article-demo');await started(p);
  await p.click('[data-back-to-article]');await p.waitForSelector('dialog[open]',{state:'hidden'});
  await p.waitForFunction(top=>Math.abs(scrollY-top)<2 && document.activeElement.matches('.article-demo'),y);
  assert(await p.evaluate(()=>document.activeElement.matches('.article-demo')&&document.querySelector('video').paused));
  await p.goForward();await p.waitForSelector('#article-film[open]');
  await p.keyboard.press('Escape');await p.waitForSelector('#article-film[open]',{state:'hidden'});
  await p.locator('#fig-4 a').click();await p.waitForSelector('#figure-view[open]');
  assert.equal(new URL(p.url()).hash,'#fig-4');
  await p.click('[data-in]');await p.click('[data-fit]');
  assert(await p.locator('[data-fit]').isDisabled());
  await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'});
  await p.click('.article-back');await view(p,'home');
  assert.equal(await p.getAttribute('html','lang'),lang==='zh'?'en':'zh-CN');
  await p.waitForFunction(()=>document.activeElement.matches('.story'));
  await p.close();console.log('OK',new URL(url).protocol,width,lang,'install → return → watch → resume → reload → language → article → film → figure → home');
}
async function mobileReview(path) {
  const p=await open(path,390,'zh');
  await p.click('.watch');await started(p);await finish(p);
  await p.click('[data-start="36"]');
  await p.waitForFunction(()=>document.querySelector('video').textTracks[0].activeCues?.[0]?.id==='triage');
  await p.click('.toggle');
  await p.click('.expand');await p.waitForSelector('.magnify:visible');
  const top = await p.locator('.transport').boundingBox();
  await p.click('.magnify');
  const zoomed = await p.locator('video').boundingBox();
  assert(zoomed.width>900 && zoomed.x<0);
  assert.deepEqual(await p.locator('.transport').boundingBox(),top);
  assert(await p.isVisible('.caption'));
  await p.locator('.film-frame').evaluate(el=>el.scrollLeft=70);
  await p.click('.magnify');
  assert.deepEqual(await p.locator('.film-frame').evaluate(el=>[el.scrollLeft,el.scrollTop]),[0,0]);
  await p.click('.expand');await p.waitForFunction(()=>!document.fullscreenElement);
  for(const [width,height] of [[844,390],[740,360],[568,320],[915,412]]) {
    await p.setViewportSize({width,height});
    await p.evaluate(()=>window.scrollTo(0,0));
    for(const part of ['.transport','.caption','video']){
      const r=await p.locator(part).boundingBox();
      assert(r.y>=0 && r.y+r.height<=height && r.x>=0 && r.x+r.width<=width,`${part} outside ${width}×${height}`);
    }
  }
  await p.setViewportSize({width:390,height:844});
  await p.click('.story');await p.waitForSelector('article h1');
  const ending = p.locator('article > p').last();
  assert.match(await ending.innerText(),/欢迎试用、反馈/);
  assert.deepEqual(await ending.locator('a').allTextContents(),['已开源']);
  await p.click('.foot a[href="#top"]');await p.waitForFunction(()=>scrollY===0);
  await p.close();
  console.log('OK',new URL(path).protocol,'portrait zoom, landscape controls, article ending → back to top');
}
try {
  for(const path of files.length ? files.map(f=>pathToFileURL(f).href) : [base+'/zh/']) {
    await mobileReview(path);
    for(const [w,lang] of [[1360,'zh'],[390,'en']]) await journey(path,w,lang);
    const still=await open(path,390,'zh',true);
    await still.click('.actions .install');await view(still,'install');
    assert.equal(await still.evaluate(()=>document.querySelector('.stage').getAnimations({subtree:true}).length),0);
    await still.click('[data-demo]');await started(still);
    await still.reload();await view(still,'demo');
    assert(await still.evaluate(()=>document.querySelector('video').paused));
    await still.close();
  }
  if(server){
    const deep=await open(base+'/',320,'en');
    await deep.evaluate(()=>{sessionStorage.setItem('vp:demo:en','36');window.dispatchEvent(new CustomEvent('vp:playback'))});
    assert(await deep.locator('.actions').evaluate(el=>el.scrollWidth<=el.clientWidth));
    await deep.click('.platforms a[href$="#codex"]');await finish(deep);
    await deep.locator('.story').evaluate(el=>el.scrollIntoView({block:'center'}));
    const offset=await position(deep);
    await deep.click('.story');await deep.click('.article-back');await view(deep,'install');
    await deep.waitForFunction(y=>Math.abs(scrollY-y)<2 && document.activeElement.matches('.story'),offset);
    assert(await deep.isVisible('#codex .command'));
    await deep.close();
    const raw=await browser.newPage({javaScriptEnabled:false});
    await raw.goto(base+'/zh/demo/');
    assert(await raw.isVisible('video[controls]'));
    await raw.close();
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();await server?.stop()}
