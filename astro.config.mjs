import { defineConfig } from 'astro/config';
import { writeFile } from 'node:fs/promises';

const site = process.env.SITE_URL || undefined;
const base = process.env.BASE_PATH || '/';
if (site) {
  const url = new URL(site);
  if (!/^https?:$/.test(url.protocol) || url.href !== url.origin + '/') {
    throw new Error('SITE_URL must be an HTTP(S) origin. Use BASE_PATH for a project directory.');
  }
}
if (!/^\/(?!\/)[^?#\\]*$/.test(base) || new URL(base,'https://base.invalid').pathname !== base) {
  throw new Error('BASE_PATH must be a site-relative directory, e.g. /veripower/');
}

// Only emit absolute canonical URLs once the public origin is known.
export default defineConfig({
  site,
  base,
  integrations: site ? [{
    name: 'veripower-index',
    hooks: {
      'astro:build:done': async ({pages,dir}) => {
        const home = new URL(base.replace(/\/?$/, '/'),site);
        const urls = pages.map(p=>p.pathname.replace(/^\//,''))
          .filter(p=>!/(^|\/)(404|licenses)(\.html|\/)?$/.test(p))
          .map(p=>new URL(p,home).href.replaceAll('&','&amp;')).sort();
        const xml = ['<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls.map(url=>`  <url><loc>${url}</loc></url>`),'</urlset>', ''].join('\n');
        await writeFile(new URL('sitemap.xml',dir),xml);
        // A project below a shared host cannot own the host's robots policy.
        if (home.pathname === '/') await writeFile(new URL('robots.txt',dir),`User-agent: *\nAllow: /\nSitemap: ${home}sitemap.xml\n`);
      },
    },
  }] : [],
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
});
