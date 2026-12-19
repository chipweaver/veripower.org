import assert from 'node:assert/strict';
import { preview } from 'astro';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const server = await preview({ server: { host: '127.0.0.1', port: 4381 }, logLevel: 'error' });
const prefix = (process.env.BASE_PATH || '/').replace(/\/$/, '');
const origin = `http://127.0.0.1:${server.port}`;
const base = origin + prefix;
const widths = [320, 345, 360, 375, 376, 390, 400, 405, 406, 415, 430, 435, 436, 480, 540, 640, 740, 741, 768, 790, 791, 860, 980, 981, 1024, 1120, 1121, 1150, 1151, 1250, 1251, 1360, 1440, 1920];
const errors = [];
const targets = new Set();

async function open(route, width = 1360, javaScriptEnabled = true) {
  const p = await browser.newPage({
    viewport: { width, height: width < 741 ? 844 : 850 },
    javaScriptEnabled, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'],
  });
  p.setDefaultTimeout(5500);
  p.on('pageerror', e => errors.push(e.message));
  p.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
  p.on('request', req => { if (new URL(req.url()).origin !== origin) errors.push('External request: ' + req.url()); });
  await p.goto(base + route);
  await p.evaluate(() => document.fonts.ready);
  assert.equal(await p.locator('main h1:visible').count(), 1);
  assert.match(await p.title(), /VeriPower/);
  for (const link of await p.evaluate(() => Array.from(document.links, a => a.href))) {
    const url = new URL(link);
    if (url.origin === origin) {
      assert(url.pathname.startsWith(prefix + '/'), link);
      targets.add(url.pathname);
    }
  }
  return p;
}

async function fit(p, sizes = widths) {
  for (const width of sizes) {
    await p.setViewportSize({ width, height: width <= 740 ? 844 : 850 });
    await p.waitForFunction(w=>!document.querySelector('.east') || document.querySelector('.east').naturalWidth===(w<=740 ? 1560 : 1680),width);
    const issues = await p.evaluate(() => {
      const problems = [];
      if (document.documentElement.scrollWidth > innerWidth) problems.push('horizontal scroll');
      for (const el of document.querySelectorAll('main a, .bar, .actions, .platforms, .foot, .lead, .command, code, nav, .chapters, .article-table, .members, .publication')) {
        const r = el.getBoundingClientRect();
        if (!r.width || el.closest('details:not([open]) nav')) continue;
        if (r.left < -1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2)
          problems.push(`${el.tagName}.${el.className} ${el.scrollWidth}/${el.clientWidth}`);
      }
      if (document.querySelector('.opening .lead:not([hidden])')) {
        const box = s => document.querySelector(s).getBoundingClientRect();
        if (box('.install').right + 5 > box('.watch').left) problems.push('buttons too close');
        const people = Array.from(document.querySelectorAll('.members li'), item=>item.getBoundingClientRect());
        if (people.some(item=>item.top !== people[0].top)) problems.push('orphaned team member');
        if (innerWidth <= 740 && (box('.east').top < box('.watch').bottom + 10 || box('.west').width)) problems.push(`chip position ${box('.east').top} vs ${box('.watch').bottom}`);
      }
      return problems;
    });
    assert.deepEqual(issues, [], `${p.url()} ${width}px ${issues.join(', ')}`);
  }
}

try {
  for (const [lang, route, other] of [['en','/','/zh/'], ['zh','/zh/','/']]) {
    for (const w of [1360,390]) {
      const p = await open(route,w);
      const { paths, size, text } = await p.evaluate(() => {
        const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
        return { paths:entries.map(r=>r.name), size:entries.reduce((n,r)=>n+r.encodedBodySize,0), text:document.querySelector('.lead p').innerText };
      });
      assert(size > 0 && size < 1024*1024);
      assert(!paths.some(path => /\/media\/|\/article\/|\.mp4|\.vtt/.test(path)));
      assert(!paths.some(path => w === 390 ? /\/(left|right)\.webp/.test(path) : /\/mobile\.webp/.test(path)));
      if (lang === 'en') {
        assert(!paths.some(path => path.includes('/han.')));
        assert(!text.includes('design.Agents'));
      }
      console.log(lang, w, 'initial resource bytes:',size);
      await p.locator('button#imprint').focus();
      await p.keyboard.press('Enter');
      assert.equal(await p.getAttribute('#imprint','aria-pressed'),'true');
      assert(await p.evaluate(() => {const c=document.querySelector('canvas');return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x>0)}));
      await p.keyboard.press('Escape');
      assert.equal(await p.getAttribute('#imprint','aria-pressed'),'false');
      if(w === 390){
        await p.click('.compact summary');await p.click('.compact a[href$="#projects"]');
        assert(!await p.locator('.compact[open]').count());
      }
      await p.click('.lang');
      assert.equal(p.url(),base+other+(w===390?'#projects':''));
      if(w===1360)await fit(p);
      await p.close();
    }
    const plain = await open(route,390,false);
    assert.deepEqual(await plain.locator('.members li').allTextContents().then(names=>names.map(n=>n.trim())), ['Haocheng Ma','Guanyuan Chen','Yier Jin']);
    assert.equal(await plain.locator('.members a').count(),1);
    assert.equal(await plain.locator('.members li:first-child a').getAttribute('href'),'https://mahaocheng.me/');
    assert.equal(await plain.locator('.publication').getAttribute('href'),'https://arxiv.org/abs/2612.01084');
    assert.equal(await plain.locator('#name').innerText(),'VeriPower');
    await plain.click('.compact summary');assert(await plain.isVisible('.compact nav'));
    await plain.click('.compact summary');await plain.click('.platforms a[href$="#codex"]');
    assert(await plain.isVisible('#codex code'));await plain.close();

    const install = await open(route+'install/');
    const commands = {
      'claude-code': 'claude plugin install veripower --marketplace chipweaver/veripower#release',
      codex: 'codex plugin marketplace add chipweaver/veripower --ref release\ncodex plugin add veripower@chipweaver',
      'deepseek-harness': 'dsh plugin --profile web add @chipweaver/veripower',
      opencode: 'opencode plugin add @chipweaver/veripower',
    };
    for (const [id, expected] of Object.entries(commands)) {
      await install.click(`.install nav a[href="#${id}"]`);
      assert.equal(await install.locator('.command:visible').count(),1);
      assert(await install.isVisible(`#${id} .command`));
      const cmd=await install.textContent(`#${id} .command code`);
      assert.equal(cmd, expected);
      const notes=install.locator(`#${id} .notes p`);
      assert.equal(await notes.count(),id==='codex'?3:2);
      if(id==='codex') {
        const gaps=await notes.evaluateAll(ps=>ps.slice(1).map((el,i)=>el.getBoundingClientRect().top-ps[i].getBoundingClientRect().bottom));
        assert.equal(gaps[0],gaps[1]);
      }
      const note=(await notes.allTextContents()).slice(0,-1).join('\n');
      assert(note.includes(lang==='zh'?'隔离环境':'isolated environment'));
      assert.doesNotMatch(note,/--enable|pnpm|profile/);
      if(id==='codex') assert(note.includes('multi_agent_v2') && note.includes('/hooks'));
      if(id==='deepseek-harness') assert(note.includes(lang==='zh'?'完全权限':'Full access'));
      if(id==='claude-code') assert(note.includes('claude --dangerously-skip-permissions'));
      if(id==='codex'||id==='opencode') assert(note.includes(`${id} --yolo`));
      await install.click(`#${id} button`);
      await install.waitForFunction(text=>navigator.clipboard.readText().then(c=>c===text),cmd);
      await fit(install,[320,390,741,801,980,1360]);
    }
    await install.click('.lang');assert.equal(install.url(),base+other+'install/#opencode');
    await install.reload();assert(await install.isVisible('#opencode .command'));
    await install.click('.install [data-demo]');
    assert.equal(install.url(), base+other+'demo/#opencode');
    await install.click('.lang');
    await install.click('.demo [data-install]');
    assert.equal(install.url(), base+route+'install/#opencode');
    assert(await install.isVisible('#opencode .command'));
    await install.close();

    const demo=await open(route+'demo/');
    assert.equal(await demo.getAttribute('track','srclang'),lang);
    assert.equal(await demo.getAttribute('video','src'),prefix+`/media/demo-${lang}.mp4`);
    await demo.click('[data-start="36"]');
    await demo.waitForFunction(()=>{const video=document.querySelector('video');return video.currentTime>=36 && video.textTracks[0].activeCues[0]?.id==='triage'});
    const movie=await demo.evaluate(()=>{const v=document.querySelector('video');v.pause();return [v.videoWidth,v.videoHeight,v.duration,v.textTracks[0].cues.length]});
    assert.deepEqual(movie,[1920,1080,63,6]);
    await demo.waitForFunction(()=>document.querySelector('.caption').textContent.includes('RTL'));
    await fit(demo,[320,390,768,1360]);
    for(const width of [320,390,768,1360]) {
      await demo.setViewportSize({width,height:844});
      const shifts=await demo.evaluate(async()=>{
        const video=document.querySelector('video'), track=video.textTracks[0];
        const y=()=>document.querySelector('.chapters').getBoundingClientRect().y;
        const before=y(),positions=[];
        for(const cue of track.cues){
          const ready=new Promise(resolve=>video.addEventListener('seeked',resolve,{once:true}));
          video.currentTime=(cue.startTime+cue.endTime)/2;await ready;
          await new Promise(requestAnimationFrame);
          if(document.querySelector('.caption').textContent!==cue.text)throw new Error('Caption mismatch');
          positions.push(Math.abs(before-y()));
        }
        return positions;
      });
      assert(Math.max(...shifts)<1,`${lang} ${width} chapter shift ${shifts}`);
    }
    await demo.close();
    const legal=await open(route+'licenses/');await legal.close();
  }
  const article=await open('/zh/blog/veripower/#evaluation',390,false);
  await article.reload();
  const y=(await article.locator('#evaluation').boundingBox()).y;
  assert(y>=64 && y<110, `Unexpected chapter position: ${y}`);
  assert.equal(await article.locator('article figure img').count(),8);
  assert.equal(await article.locator('article figcaption').count(),8);
  assert.equal(await article.locator('.task-result:visible').count(),3);
  const [wide,small]=await article.evaluate(()=>[
    [...document.querySelectorAll('#table-2 > table tbody tr')].map(row=>[...row.cells].map(c=>c.textContent)),
    [...document.querySelectorAll('.task-result')].map(t=>[t.caption.firstChild.textContent,t.caption.lastChild.textContent,...Array.from(t.querySelectorAll('td'),td=>td.textContent)])
  ]);
  assert.deepEqual(wide,small);
  await fit(article);
  await article.close();
  for (const width of [390,1360]) {
    const reader=await open('/zh/blog/veripower/#evaluation',width);
    // Scroll away from the deep-linked section before opening a diagram.
    await reader.locator('#fig-4').evaluate(el=>el.scrollIntoView({block:'center'}));
    await reader.locator('#fig-4 img').evaluate(el=>el.decode());
    const figure=reader.locator('#fig-4 a');
    const box=await figure.boundingBox();
    const where=await reader.evaluate(()=>scrollY);
    await reader.mouse.click(box.x+box.width*.78,box.y+box.height*.5);
    await reader.waitForSelector('#figure-view[open] img');
    const panel=reader.locator('#figure-view');
    assert.match(await panel.locator('#figure-caption').innerText(),/图 4/);
    if(width===390)assert(await panel.locator('.viewport').evaluate(el=>el.scrollLeft>el.clientWidth));
    const size=(await panel.locator('img').boundingBox()).width;
    await panel.locator('[data-in]').click();
    assert((await panel.locator('img').boundingBox()).width>size);
    await reader.goBack();await panel.waitFor({state:'hidden'});
    await reader.evaluate(()=>new Promise(requestAnimationFrame));
    assert(Math.abs(where-await reader.evaluate(()=>scrollY))<2);
    await reader.goForward();await panel.waitFor({state:'visible'});
    await reader.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
    for (let i=1;i<=8;i++) {
      const link=reader.locator(`#fig-${i} a`);
      await link.focus();await reader.keyboard.press('Enter');
      await panel.waitFor({state:'visible'});
      await panel.locator('img').evaluate(el=>el.decode());
      assert.match(await panel.locator('#figure-caption').innerText(), new RegExp(`图 ${i}`));
      await panel.locator('[data-return]').click();await panel.waitFor({state:'hidden'});
      assert(await link.evaluate(el=>document.activeElement===el));
    }
    await reader.close();
  }
  for (const path of targets) assert.equal((await fetch(origin+path,{method:'HEAD'})).status,200,path);
  assert.deepEqual(errors,[]);
  console.log('Passed: both languages, responsive layout, links, keyboard, no-JS, clipboard, video, captions, article.');
} finally {
  await browser.close();
  await server.stop();
}
