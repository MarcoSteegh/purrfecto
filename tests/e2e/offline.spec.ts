import { test, expect } from '@playwright/test';
import { waitForPracticeReady } from './helpers';

test.describe('Offline-status en error boundary', () => {
  test('offline-banner verschijnt als de browser offline gaat', async ({ page, context }) => {
    await page.goto('/');
    // Wacht tot de app écht klaar is: de offline-listener wordt bij module-load
    // geregistreerd, dus '#app' zichtbaar is alleen niet genoeg onder parallelle load.
    await waitForPracticeReady(page);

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
    await waitForPracticeReady(page);

    await context.setOffline(true);
    await page.waitForTimeout(1000);
    await context.setOffline(false);
    await page.waitForTimeout(1000);

    expect(errors).toHaveLength(0);
  });
});
