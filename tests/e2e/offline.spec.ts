import { test, expect } from '@playwright/test';

test.describe('Offline-status en error boundary', () => {
  test('offline-banner verschijnt als de browser offline gaat', async ({ page, context }) => {
    await page.goto('/');
    await page.waitForSelector('#app', { state: 'visible', timeout: 60_000 });

    await context.setOffline(true);

    await expect(page.locator('.offline-banner')).toBeVisible({ timeout: 10_000 });

    // setOnline bestaat niet in Playwright; gebruik setOffline(false)
    await context.setOffline(false);
    await expect(page.locator('.offline-banner')).not.toBeVisible();
  });

  test('geen onbehandelde exceptions bij offline schakelen', async ({ page, context }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.waitForSelector('#app', { state: 'visible', timeout: 60_000 });

    await context.setOffline(true);
    await page.waitForTimeout(1000);
    await context.setOffline(false);
    await page.waitForTimeout(1000);

    expect(errors).toHaveLength(0);
  });
});
