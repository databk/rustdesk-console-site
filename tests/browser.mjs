import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const base = process.env.TEST_URL ?? 'http://127.0.0.1:4491';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
const server = process.env.TEST_URL
  ? null
  : spawn(process.execPath, ['dist/server/entry.mjs'], {
      stdio: 'inherit',
      env: { ...process.env, HOST: '127.0.0.1', PORT: '4491' },
    });
let browser;
try {
  for (let i = 0; i < 50; i++) {
    if (await fetch(base + '/llms.txt').catch(() => null)) break;
    await delay(150);
  }
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    colorScheme: 'light',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  for (const [lang, query, title] of [
    ['zh', '设备', '快速开始'],
    ['en', 'device', 'Quick start'],
  ]) {
    await page.goto(base + '/' + lang + '/docs/', { waitUntil: 'networkidle' });
    console.log(
      lang,
      await page.evaluate(() => ({
        dom: Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd),
        bytes: performance.getEntriesByType('resource').reduce((a, b) => a + b.transferSize, 0),
      })),
    );
    await page.keyboard.press('Control+k');
    await page.locator('input:visible').fill(query);
    await page.getByRole('dialog').getByText(title, { exact: false }).first().waitFor();
    await page.keyboard.press('Escape');
    if (lang === 'zh') {
      await page.getByRole('button', { name: '切换主题' }).click();
      await page.waitForFunction(() => document.documentElement.classList.contains('dark'));
      await page.getByRole('button', { name: /选择语言/ }).click();
      await page.getByText('English', { exact: true }).first().click();
      await page.waitForURL(/\/en\/docs/);
      await page.locator('article h1').getByText('Quick start').waitFor();
    }
  }
  await page.evaluate(() => localStorage.setItem('theme', 'light'));
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const lang of ['zh', 'en']) {
      await page.goto(base + '/' + lang + '/', { waitUntil: 'networkidle' });
      await page.locator('#product').evaluate((img) => img.decode());
      if (width < 900) {
        await page.locator('#menu').click();
        await page.locator('#links a').first().waitFor();
        await page.locator('#menu').click();
      }
      if (process.env.SCREENSHOTS && lang === 'zh')
        await page.screenshot({ path: '.playwright/' + width + '.png', animations: 'disabled' });
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + lang + width,
      );
      await page.locator('[data-src]').nth(1).click();
      await page.locator('#preview').click();
      await page.locator('dialog[open] img').evaluate((img) => img.decode());
      assert.match(await page.locator('dialog img').getAttribute('src'), /Devices/);
      await page.keyboard.press('Escape');
      await page.locator('.primary').click();
      await page.waitForURL('**/' + lang + '/deploy/');
      await page.locator('#config').waitFor();
    }
  }

  for (const lang of ['zh', 'en']) {
    for (const path of ['features', 'download', 'changelog', 'community', 'deploy']) {
      await page.goto(base + '/' + lang + '/' + path + '/', { waitUntil: 'networkidle' });
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + lang + path,
      );
      if (path === 'features')
        for (const image of await page.locator('.showcase img').all()) {
          await image.scrollIntoViewIfNeeded();
          await image.evaluate((el) => el.decode());
        }
      if (path === 'download' || path === 'changelog') {
        await page.locator('[data-filter=web]').click();
        assert.equal(await page.locator('[data-component=backend]:visible').count(), 0);
        assert.ok(await page.locator('[data-component=web]:visible').count());
      }
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(base + '/zh/deploy/', { waitUntil: 'networkidle' });
  if (process.env.SCREENSHOTS) await page.screenshot({ path: '.playwright/wizard.png' });
  const submit = page.locator('#config button');
  const readDownload = async (name) => {
    const wait = page.waitForEvent('download');
    await page.getByRole('button', { name: '↓ ' + name, exact: true }).click();
    const file = await wait;
    assert.equal(file.suggestedFilename(), name);
    const data = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8');
    await file.delete();
    return data;
  };
  for (const scenario of ['existing', 'new']) {
    if (scenario === 'new') {
      await page.selectOption('[name=scenario]', 'new');
      assert.equal(await page.locator('.files').count(), 0);
      await page.fill('[name=relay]', 'relay.example.com');
      await page.fill('[name=port]', '21116');
      await submit.click();
      await page.locator('[role=alert]').waitFor();
      await page.fill('[name=port]', '24000');
      await page.check('[name=updater]');
      await page.selectOption('[name=db]', 'mariadb');
      await page.fill('[name=host]', 'db.example.com');
      await page.fill('[name=password]', 'test$test#test');
      await page.locator('input[type=checkbox][required]').check();
    }
    await submit.click();
    const compose = await readDownload('docker-compose.yml'),
      env = await readDownload('console.env');
    assert.match(env, /JWT_SECRET=[a-f0-9]{64}/);
    const images = compose
      .split('\n')
      .filter((line) => line.includes('image:') && line.includes('/databk/rustdesk-console'));
    assert.equal(images.length, 3);
    for (const image of images)
      assert.match(image.trim(), scenario === 'new' ? /:latest$/ : /:[0-9]+\.[0-9]+\.[0-9]+$/);
    if (process.env.TEST_DEPLOY && scenario === 'existing')
      await (await import('./deploy.mjs')).verifyDeployment(compose, env);
    if (process.env.TEST_COMPOSE) {
      const fs = await import('node:fs');
      const { execFileSync } = await import('node:child_process');
      fs.mkdirSync('.playwright', { recursive: true });
      const cwd = fs.mkdtempSync('.playwright/wizard-');
      let out;
      try {
        fs.writeFileSync(cwd + '/.env', env, { mode: 0o600 });
        if (scenario === 'new') {
          const vars = execFileSync(
            'docker',
            [
              'compose',
              '-p',
              'rdc-wizard-test',
              '--env-file',
              '.env',
              '-f',
              '-',
              'config',
              '--environment',
            ],
            { cwd, input: compose, encoding: 'utf8' },
          );
          assert.ok(vars.split(/\r?\n/).includes('DB_PASSWORD=test$test#test'));
        }
        out = execFileSync(
          'docker',
          [
            'compose',
            '-p',
            'rdc-wizard-test',
            '--env-file',
            '.env',
            '-f',
            '-',
            'config',
            '--format',
            'json',
          ],
          { cwd, input: compose, encoding: 'utf8' },
        );
      } finally {
        fs.unlinkSync(cwd + '/.env');
        fs.rmdirSync(cwd);
      }
      const { services } = JSON.parse(out);
      if (scenario === 'new')
        assert.equal(
          services['rustdesk-console'].environment.DB_PASSWORD.split('$$').join('$'),
          'test$test#test',
        );
      assert.equal(Object.keys(services).length, scenario === 'new' ? 5 : 2);
      assert.equal(
        services['rustdesk-console-web'].ports[0].published,
        scenario === 'new' ? '24000' : '21114',
      );
    }
  }
  assert.deepEqual(errors, []);
} finally {
  server?.kill();
  await browser?.close();
}
