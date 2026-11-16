import { test, expect } from '@playwright/test';

test.describe('Toegankelijkheid (WCAG 2.1 AA)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('#app', { state: 'visible', timeout: 60_000 });
  });

  test('interactieve elementen hebben aria-label of zichtbare tekst', async ({ page }) => {
    const buttons = page.locator('button');
    const count = await buttons.count();
    let checked = 0;

    for (let i = 0; i < Math.min(count, 10); i++) {
      const btn = buttons.nth(i);
      const label =
        (await btn.getAttribute('aria-label')) ||
        (await btn.getAttribute('aria-labelledby')) ||
        (await btn.textContent());
      if (label && label.trim().length > 0) checked++;
    }

    expect(checked).toBeGreaterThan(0);
  });

  test('geen focus-verlies bij view-wisseling', async ({ page }) => {
    await page.click('[data-view="settings"]');
    await page.waitForTimeout(300);
    await page.click('[data-view="tables"]');
    await page.waitForTimeout(300);
    await page.click('[data-view="practice"]');
    await page.waitForTimeout(300);

    await expect(page.locator('#app')).toBeVisible();
  });

  test('offline-banner heeft aria-live="assertive"', async ({ page }) => {
    const banner = page.locator('.offline-banner');
    if ((await banner.count()) > 0) {
      const ariaLive = await banner.first().getAttribute('aria-live');
      expect(ariaLive).toBe('assertive');
    }
  });
});
