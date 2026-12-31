import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';

// Use an isolated volume and a random loopback port instead of the host data directory.
export async function verifyDeployment(compose, env) {
  const project = 'rdc-test-' + randomUUID().slice(0, 12);
  const input =
    compose.replace("'21114:80'", "'127.0.0.1::80'").replaceAll('./data:/data', 'test-data:/data') +
    '\n  test-data: {}\n';
  assert.ok(input.includes("'127.0.0.1::80'"));
  assert.ok(env.includes('DB_TYPE=sqlite') && /^COMPOSE_PROFILES=$/m.test(env));
  const vars = Object.fromEntries(
    env
      .trim()
      .split('\n')
      .map((line) => line.split('=')),
  );
  function run(...args) {
    return execFileSync('docker', ['compose', '-p', project, '-f', '-', ...args], {
      input,
      encoding: 'utf8',
      env: { ...process.env, ...vars },
      timeout: 90000,
    });
  }
  try {
    run('up', '-d', '--pull', 'never', 'rustdesk-console-web');
    const host = run('port', 'rustdesk-console-web', '80').trim();
    assert.match(host, /^127\.0\.0\.1:\d+$/);
    for (let i = 0; i < 40; i++) {
      const res = await fetch('http://' + host + '/api/settings/frontend', {
        signal: AbortSignal.timeout(3000),
      }).catch(() => null);
      if (res?.ok) {
        const settings = await res.json();
        assert.equal(settings.setupRequired, true);
        const page = await fetch('http://' + host + '/setup');
        assert.ok(page.ok && (await page.text()).includes('<html'));
        console.log('Isolated SQLite setup ready');
        return;
      }
      await delay(1000);
    }
    throw Error('Setup did not become ready');
  } finally {
    run('down', '--volumes');
  }
}
