import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
const base = process.env.TEST_URL ?? 'http://127.0.0.1:4491';
const server = process.env.TEST_URL
  ? null
  : spawn(process.execPath, ['dist/server/entry.mjs'], {
      stdio: 'inherit',
      env: { ...process.env, HOST: '127.0.0.1', PORT: '4491' },
    });
let browser;
try {
  for (let i = 0; i < 50; i++) {
    if (await fetch(base + '/robots.txt').catch(() => null)) break;
    await delay(150);
  }
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
  const page = await browser.newPage({ colorScheme: 'light' });
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const width of [1440, 390, 320, 820]) {
    for (const lang of ['zh', 'en']) {
      for (const route of ['', 'features/']) {
        await page.setViewportSize({ width, height: width === 1440 ? 940 : 840 });
        await page.goto(base + '/' + lang + '/' + route, { waitUntil: 'load' });
        await page.waitForFunction(() => !!document.querySelector('#theme').onclick);
        const name = lang + '-' + width + (route ? 'features' : 'home');
        if (process.env.SCREENSHOTS && (width === 1440 || width === 390)) {
          await page.screenshot({ path: '.playwright/' + name + '.png', animations: 'disabled' });
        }
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'Overflow ' + name,
        );
        assert.equal(await page.locator('.pages a').count(), 2);
        if (!route) {
          for (const range of [1, 2, 0]) {
            const button = page.locator('[data-range="' + range + '"]');
            await button.click();
            assert.equal(await button.getAttribute('aria-pressed'), 'true');
            const bounds = await page.locator('.curve.chosen path[stroke]').evaluate((el) => {
              const { y, height } = el.getBBox();
              const view = el.ownerSVGElement.viewBox.baseVal;
              return { top: y - view.y, bottom: view.y + view.height - y - height };
            });
            assert.ok(
              bounds.top >= 4 && bounds.bottom >= 4,
              name + ' range ' + range + ' ' + JSON.stringify(bounds),
            );
          }
          await page.locator('.appbar [data-gallery]').click();
        } else {
          await page.locator('.shot').first().click();
        }
        await page.locator('dialog[open] img').evaluate((el) => el.decode());
        await page.locator('.zoom').click();
        assert.equal(await page.locator('.zoom').getAttribute('aria-pressed'), 'true');
        await page.keyboard.press('ArrowRight');
        assert.equal(await page.locator('.zoom').getAttribute('aria-pressed'), 'false');
        await page.locator('dialog[open] img').evaluate((el) => el.decode());
        await page.keyboard.press('Escape');
        if (width === 1440) {
          await page.locator('#theme').click();
          await page.waitForFunction(() => document.documentElement.classList.contains('dark'));
          if (process.env.SCREENSHOTS)
            await page.screenshot({
              path: '.playwright/' + name + '-dark.png',
              animations: 'disabled',
            });
          await page.locator('#theme').click();
        }
      }
    }
  }
  assert.deepEqual(errors, []);
  console.log('Bilingual launch pages, themes, galleries and layouts OK');
} finally {
  await browser?.close();
  server?.kill();
}
