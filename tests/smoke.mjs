import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const dir = 'dist/client/';
const pages = readdirSync(dir, { recursive: true }).filter((x) => x.endsWith('.html'));
assert.equal(pages.length, 4);
const robots = readFileSync(dir + 'robots.txt', 'utf8');
const sitemap = readFileSync(dir + 'sitemap.xml', 'utf8');
const live = robots.includes('Sitemap:');
assert.equal((sitemap.match(/<loc>/g) ?? []).length, live ? 4 : 0);
if (live) assert.match(robots, /Allow: \//);
else assert.match(robots, /Disallow: \//);
for (const lang of ['zh', 'en']) {
  for (const slug of ['', 'features/']) {
    const html = readFileSync(dir + lang + '/' + slug + 'index.html', 'utf8');
    assert.doesNotMatch(html, /href="\/(en|zh)\/(docs|community|changelog|deploy|download)/);
    if (live) {
      const base = new URL(robots.match(/Sitemap: (\S+)/)[1]).origin;
      const canonical = base + '/' + lang + '/' + slug;
      assert.ok(html.includes('rel="canonical" href="' + canonical + '"'));
      assert.ok(sitemap.includes('<loc>' + canonical + '</loc>'));
      for (const [locale, folder] of [
        ['zh-CN', 'zh'],
        ['en', 'en'],
        ['x-default', 'en'],
      ])
        assert.ok(
          html.includes(
            'hreflang="' + locale + '" href="' + base + '/' + folder + '/' + slug + '"',
          ),
        );
      const json = JSON.parse(
        html.match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1],
      );
      assert.equal(json.url, canonical);
      assert.doesNotMatch(html, /name="robots" content="noindex"/);
    } else {
      assert.match(html, /name="robots" content="noindex"/);
      assert.doesNotMatch(html, /rel="canonical"/);
    }
    const repo = 'https://github.com/databk/rustdesk-console';
    const guide = lang === 'zh' ? 'README.zh-CN.md#部署方式怎么选' : 'README.md#-quick-start';
    const github = Array.from(html.matchAll(/href="(https:\/\/github\.com\/[^"]+)"/g), (m) =>
      decodeURI(m[1]),
    );
    assert.ok(github.includes(repo + '/blob/main/' + guide));
    assert.ok(github.includes(repo + '/blob/main/LICENSE'));
    assert.ok(github.every((url) => url === repo || url.startsWith(repo + '/blob/main/')));
  }
}
console.log('Launch scope verified');
