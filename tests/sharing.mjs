// Exercise release metadata without publishing, touching the active dist, or
// resolving a real host. All browser requests are fulfilled from local files.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../',import.meta.url));
const origin = 'https://veripower.example';
// Astro moves prerendered files with rename(), so keep output on this volume.
const scratch = mkdtempSync(join(realpathSync(root),'.vp-share-'));
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
const entries = ['', 'install/', 'demo/', 'zh/', 'zh/install/', 'zh/demo/', 'zh/blog/veripower/'];
const head = p=>p.evaluate(()=>({
  title:document.title,
  canonical:document.querySelector('link[rel=canonical]')?.href ?? null,
  alternates:Object.fromEntries([...document.querySelectorAll('link[rel=alternate]')].map(el=>[el.hreflang,el.href])),
  meta:Object.fromEntries([...document.head.querySelectorAll('meta[name],meta[property]')].map(el=>[el.name || el.getAttribute('property'),el.content])),
  structured:[...document.querySelectorAll('script[type="application/ld+json"]')].map(el=>JSON.parse(el.textContent)),
}));
async function check(name, site, prefix) {
  const dir=join(scratch,name);
  execFileSync(process.execPath,[join(root,'node_modules/astro/bin/astro.mjs'),'build','--outDir',dir],{
    cwd:root,env:{...process.env,SITE_URL:site,BASE_PATH:prefix,ASTRO_TELEMETRY_DISABLED:'1'},
  });
  const base=origin+prefix;
  const errors=[];
  async function tab(javaScriptEnabled) {
    const p=await browser.newPage({javaScriptEnabled,reducedMotion:'reduce',serviceWorkers:'block'});
    p.setDefaultTimeout(5000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',async route=>{
      const url=route.request().url();
      const local=resolve(dir,new URL(url).pathname.slice(prefix.length)+(url.endsWith('/')?'index.html':''));
      if (!url.startsWith(base)||!local.startsWith(dir+sep)||!existsSync(local)) {
        errors.push(url);return route.abort();
      }
      await route.fulfill({path:local});
    });
    return p;
  }
  const plain=await tab(false);
  const snapshots=new Map();
  for (const route of [...entries,'licenses/','zh/licenses/','404.html']) {
    await plain.goto(base+route);
    const h=await head(plain);
    snapshots.set(route,h);
    const m=h.meta;
    if (route.includes('/blog/')) {
      const byline = plain.locator('article h1 + .byline');
      assert.equal(m.author, 'Haocheng Ma');
      assert.equal(await byline.locator('span[lang=en]').innerText(), m.author);
      assert.equal(await byline.locator('time').getAttribute('datetime'),'2026-12-19');
      assert.equal(await byline.locator('time').innerText(),'2026年12月19日');
      assert.equal(await byline.locator('a').count(),0);
      assert(!m['article:author'] && !m['article:published_time']);
    } else assert(!m.author && !m['article:author']);
    const eligible=!!site && entries.includes(route);
    assert.equal(m.robots==='noindex', !eligible,route);
    if (!site || route==='404.html') {
      assert.equal(h.canonical,null);assert(!m['og:url'] && !m['og:image']);
      assert.deepEqual(h.alternates,{});assert.deepEqual(h.structured,[]);continue;
    }
    const article=route.includes('/blog/');
    const zh=route.startsWith('zh/');
    assert.equal(h.canonical,base+route);
    assert.equal(m['og:url'],h.canonical);
    assert.equal(m['og:locale'],zh?'zh_CN':'en_US');
    assert.equal(m['og:type'],article?'article':'website');
    assert.equal(m['twitter:card'],'summary_large_image');
    assert(m['og:image:alt'] && m['og:image'].startsWith(base));
    for (const key of ['title','description','image','image:alt']) assert.equal(m['og:'+key],m['twitter:'+key]);
    assert.equal(m['og:title'],h.title);assert.equal(m['og:description'],m.description);
    const file=m['og:image'].slice(base.length);
    const bytes=readFileSync(join(dir,file));
    const demo=route.endsWith('demo/');
    const expectedImage=article?'images/share-article.png':demo
      ? `media/cover${zh?'-zh':''}.webp` : `images/share-${zh?'zh':'en'}.png`;
    assert.equal(file,expectedImage);
    if (demo) assert.equal(m['og:image'],await plain.locator('video').evaluate(v=>v.poster));
    assert.equal(m['og:image:type'],demo?'image/webp':'image/png');
    assert(bytes.length<512*1024);
    assert.deepEqual([m['og:image:width'],m['og:image:height']],demo?['1920','1080']:['1200','630']);
    if (article) {
      assert.deepEqual(h.alternates,{});
    } else {
      const tail=route.replace(/^zh\//,'');
      assert.deepEqual(h.alternates,{'zh-Hans':base+'zh/'+tail,en:base+tail,'x-default':base+tail});
      if (eligible) {
        const project=h.structured.find(item=>item['@type']==='SoftwareSourceCode');
        assert.equal(project.url,base);assert.equal(project.contributor.length,3);
        assert.deepEqual(await plain.locator('.members li').allTextContents().then(ns=>ns.map(n=>n.trim())),project.contributor.map(c=>c.name));
        assert.equal(project.contributor[0].url,await plain.locator('.members a').getAttribute('href'));
      }
    }
  }
  await plain.close();
  assert.equal(existsSync(join(dir,'sitemap.xml')),!!site);
  assert.equal(existsSync(join(dir,'robots.txt')),!!site && prefix==='/');
  const p=await tab(true);
  if(site) {
    const xml=readFileSync(join(dir,'sitemap.xml'),'utf8');
    assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]).sort(),entries.map(x=>base+x).sort());
    if(prefix==='/') assert(readFileSync(join(dir,'robots.txt'),'utf8').includes('Sitemap: '+base+'sitemap.xml'));
    assert.equal(new Set(entries.map(x=>snapshots.get(x).title)).size,7);
    assert.equal(new Set(entries.map(x=>snapshots.get(x).meta.description)).size,7);
    await p.goto(base);
    for (const route of entries) {
      const {meta}=snapshots.get(route);
      const actual=await p.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();return [i.naturalWidth,i.naturalHeight]},meta['og:image']);
      assert.deepEqual(actual,[Number(meta['og:image:width']),Number(meta['og:image:height'])]);
    }
  }
  for(const lang of ['','zh/']) {
    await p.goto(base+lang);
    for(const [selector,page] of [['.platforms a[href$="#codex"]','install/'],['[data-demo]','demo/'],['.demo [data-overview]','']]) {
      await p.click(selector);
      await p.waitForFunction(page=>document.body.dataset.page===page,page.slice(0,-1)||'home');
      assert.deepEqual(await head(p),snapshots.get(lang+page));
    }
  }
  await p.close();assert.deepEqual(errors,[]);
  console.log(name, 'OK: static metadata, translations, cards, sitemap, history');
}
try {
  await check('private','','/');
  await check('domain',origin,'/');
  await check('project',origin,'/veripower/');
} finally {
  await browser.close();
  // Only clean the temporary build created above, never the active preview.
  assert.equal(dirname(scratch),realpathSync(root));
  assert(basename(scratch).startsWith('.vp-share-') && realpathSync(scratch)===scratch);
  rmSync(scratch,{recursive:true});
}
