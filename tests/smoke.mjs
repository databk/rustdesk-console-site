import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const dir = 'dist/client/';
const pages = readdirSync(dir, { recursive: true }).filter((x) => x.endsWith('.html'));
assert.equal(pages.length, 4);
for (const lang of ['zh', 'en']) {
  for (const slug of ['', 'features/']) {
    const html = readFileSync(dir + lang + '/' + slug + 'index.html', 'utf8');
    assert.doesNotMatch(html, /href="\/(en|zh)\/(docs|community|changelog|deploy|download)/);
    assert.match(html, /README(\.zh-CN)?\.md#quick-start/);
  }
}
console.log('Launch scope verified');
