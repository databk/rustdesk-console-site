import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const dir = 'dist/client';
const files = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.html'));
const sitemap = readFileSync(join(dir, 'sitemap.xml'), 'utf8');
const links = new Set();
for (const f of files) {
  const html = readFileSync(join(dir, f), 'utf8');
  for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"?#]*)/g)) {
    if (url.startsWith('//')) continue;
    links.add(decodeURI(url));
  }
  if (process.env.SITE_URL) {
    assert.ok(html.includes('rel="canonical"'), f);
    assert.ok(html.includes('hreflang="zh-CN"') && html.includes('hreflang="en"'), f);
    const path = f.replaceAll('\\', '/').replace(/index.html$/, '');
    assert.ok(sitemap.includes(new URL('/' + path, process.env.SITE_URL).href), f);
  }
}
for (const path of links)
  assert.ok(existsSync(join(dir, path)) || existsSync(join(dir, path + '.html')), path);
console.log(files.length, 'pages verified,', links.size, 'internal targets');
