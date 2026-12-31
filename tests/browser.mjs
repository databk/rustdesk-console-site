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
      await page.waitForURL('**/' + lang + '/docs/deploy/');
      await page.locator('article h1').waitFor();
    }
  }
  assert.deepEqual(errors, []);
} finally {
  server?.kill();
  await browser?.close();
}
