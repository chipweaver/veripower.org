// Regenerate only when artwork changes. Static cards are served as ordinary
// images; the site build and the visitor's browser never need a renderer.
import { chromium } from 'playwright-core';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.resolve(process.argv[2] || path.join(root, 'public/images'));
const uri = async (name, mime) => `data:${mime};base64,${(await readFile(path.join(root,name))).toString('base64')}`;
const images = async name => uri(`public/images/${name}.webp`, 'image/webp');
const font = name => uri(`src/fonts/${name}.woff2`, 'font/woff2');
const [display,ui,han,left,right] = await Promise.all([font('manrope'),font('DM-Sans'),font('han'),images('left'),images('right')]);
const css = `
@font-face{font-family:Title;src:url(${display});font-weight:100 900}
@font-face{font-family:DM;src:url(${ui});font-weight:100 1000}
@font-face{font-family:Han;src:url(${han});font-weight:100 900;unicode-range:U+3000-9FFF,U+FF00-FFEF}
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;font:550 36px/1.4 DM,Han,sans-serif;color:#191a1b;text-align:center}
main{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;isolation:isolate}
strong{font:650 106px/1.1 Title;letter-spacing:-.045em;font-kerning:normal}strong span{margin-left:.013em}
.edge{position:absolute;top:50%;transform:translateY(-50%);width:408px;z-index:-1}.left{left:0}.right{right:0}
.home div{margin-top:27px;font-size:33px;letter-spacing:-.02em}.home:lang(en) div{font-size:27px}
.article{background:#f6f7f7}.matrix{position:absolute;inset:0;z-index:-1}.article strong{font-size:48px;margin-top:-8px}.article .pads{margin:52px 0 42px}.article div{font-weight:610;font-size:46px;letter-spacing:-.02em}
`;
const brand = '<strong class="mark">Veri<span>Power</span></strong>';
const cover = (await readFile(path.join(root,'src/components/Home.astro'),'utf8')).match(/<svg viewBox="0 0 344 252"[\s\S]*?<\/svg>/)[0];
const pads = cover.replace('<svg viewBox="0 0 344 252"','<svg class="pads" width="528" height="216" viewBox="40 72 264 108"').replace('fill="url(#contacts)"','fill="none"').replace('var(--ink)','#191a1b');
const card = (type,zh) => {
  switch(type){
    case 'home':return `<main class="home"><img class="left edge" src="${left}"><img class="right edge" src="${right}">${brand}<div>${zh?'让 Coding agents 自主开发芯片':'Autonomous chip design with coding agents'}</div></main>`;
    case 'article':return `<main class="article"><svg class="matrix" width="1200" height="630"><pattern id="field" width="24" height="24" patternUnits="userSpaceOnUse"><rect x="9" y="9" width="6" height="6" fill="#c9ccce"/></pattern><path fill="url(#field)" d="M0 0H1200V630H0ZM264 0V630H936V0Z"/></svg>${brand}${pads}<div>从写 RTL 到自主开发芯片</div></main>`;
  }
};
const b = await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  await mkdir(out,{recursive:true});
  const p=await b.newPage({viewport:{width:1200,height:630},offline:true});
  for (const [type,lang] of [['home','zh'],['home','en'],['article','zh']]) {
    const suffix=type==='home'?lang:type;
    await p.setContent(`<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${css}</style><body>${card(type,lang==='zh')}</body></html>`);
    await p.evaluate(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images,i=>i.decode()))});
    await p.screenshot({path:path.join(out,`share-${suffix}.png`)});
  }
} finally {await b.close()}
