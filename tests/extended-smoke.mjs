import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
const url = process.env.TEST_URL || 'http://127.0.0.1:4489';
const child = process.env.TEST_URL
  ? null
  : spawn(process.execPath, ['dist/server/entry.mjs'], {
      stdio: 'inherit',
      env: { ...process.env, HOST: '127.0.0.1', PORT: '4489' },
    });
async function get(path, options = {}) {
  const res = await fetch(url + path, { signal: AbortSignal.timeout(10000), ...options });
  const body = await res.text();
  assert.ok(res.ok, path + ' ' + res.status + ' ' + body.slice(0, 180));
  return body;
}
let id = 0;
async function rpc(method, params) {
  const body = await get('/api/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
  });
  const reply = JSON.parse(body.match(/^data: *(.*)$/m)?.[1] ?? body);
  assert.ok(reply.result && !reply.result.isError, body.slice(0, 500));
  return JSON.stringify(reply.result);
}
const call = (name, args = {}) => rpc('tools/call', { name, arguments: args });
try {
  for (let i = 0; i < 50; i++) {
    if (await fetch(url + '/llms.txt').catch(() => null)) break;
    await delay(150);
  }
  await rpc('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'smoke', version: '1' },
  });
  assert.match(await rpc('tools/list', {}), /get_page/);
  const pages = await call('list_pages');
  for (const [lang, title, query] of [
    ['en', 'Quick start', 'device'],
    ['zh', '快速开始', '设备'],
  ]) {
    const path = '/' + lang + '/docs';
    const redirect = await fetch(url, { redirect: 'manual', headers: { 'Accept-Language': lang } });
    assert.equal(redirect.headers.get('location'), '/' + lang + '/');
    assert.ok((await get('/' + lang + '/')).includes('RustDesk'));
    for (const file of [path + '/', path + '.md', '/llms.txt', '/llms-full.txt'])
      assert.ok((await get(file)).includes(title), file);
    assert.ok(pages.includes(path));
    assert.ok((await call('get_page', { url: path })).includes(title));
    const found = await call('search', { locale: lang, query });
    assert.ok(found.includes(path), found.slice(0, 250));
    console.log(lang, 'HTML, Markdown, LLM, MCP read/search OK');
  }
  JSON.parse(await get('/api/search'));
} finally {
  child?.kill();
}
