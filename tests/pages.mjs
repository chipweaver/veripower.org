// Audit the actual Pages artifact. No network access or deployment credentials.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const origin = 'https://veripower.org';
const routes = ['/', '/zh/', '/install/', '/zh/install/', '/demo/', '/zh/demo/', '/zh/blog/veripower/'];
const expected = new Set([
  ...routes.map(route => `${route.slice(1)}index.html`),
  'licenses/index.html', 'zh/licenses/index.html', '404.html', 'robots.txt', 'sitemap.xml',
]);

// Public assets are copied verbatim. Do not let an untracked file, link,
// source map, credential file or local review copy ride along in the upload.
const tracked = execFileSync('git', ['ls-files', '-z', '--', 'public'], {cwd:root,encoding:'utf8'});
const assets = new Set(tracked.split('\0').filter(Boolean).map(s => s.slice('public/'.length)));
const read = name => readFileSync(join(dist,name),'utf8');
let count = 0;
function inspect(prefix = '') {
  for (const name of readdirSync(join(dist,prefix))) {
    const rel = prefix + name;
    const path = join(dist,rel);
    const stat = lstatSync(path);
    assert(!name.startsWith('.') && !stat.isSymbolicLink(), `Hidden entry or symlink: ${rel}`);
    if (stat.isDirectory()) { inspect(`${rel}/`); continue; }
    assert(stat.isFile() && stat.nlink === 1 && stat.size > 0, `Invalid file: ${rel}`);
    count++;
    if (expected.delete(rel)) continue;
    if (/^_astro\/[\w.-]+\.(css|js|woff2)$/.test(rel)) continue;
    assert(/^(article\/[^/]+\.png|images\/[^/]+\.(png|svg|webp)|media\/[^/]+\.(mp4|vtt|webp)|licenses\/[^/]+\.txt)$/.test(rel) && assets.delete(rel), `Unexpected upload: ${rel}`);
    assert(readFileSync(path).equals(readFileSync(join(root,'public',rel))), `Asset differs: ${rel}`);
  }
}
assert(lstatSync(dist).isDirectory(), 'Build the site into dist/ first');
inspect();
assert.equal(expected.size,0,`Missing release files: ${[...expected].join(', ')}`);
assert.equal(assets.size,0,`Missing assets: ${[...assets].join(', ')}`);
assert(read('robots.txt').includes(`Sitemap: ${origin}/sitemap.xml`));
const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.deepEqual(urls.sort(), routes.map(route=>origin+route).sort());
for (const route of routes) {
  const head = read(`${route.slice(1)}index.html`).split('</head>')[0];
  assert(head.includes(`rel="canonical" href="${origin}${route}"`),`Wrong canonical for ${route}`);
  assert(!/noindex|localhost|127\.0\.0\.1|veripower\.example/i.test(head),`Preview metadata: ${route}`);
  const image = head.match(/property="og:image" content="([^"]+)"/)?.[1];
  assert(image?.startsWith(origin+'/'),`Wrong sharing origin: ${route}`);
  assert(lstatSync(join(dist,new URL(image).pathname)).isFile());
}
console.log(`Pages: ${count} files, ${routes.length} indexable URLs, ${origin}. No deployment performed.`);
