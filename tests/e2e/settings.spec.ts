import { test, expect } from '@playwright/test';
import { resetApp, openSettings, closeSettingsAndReturn } from './helpers';

test.describe('Instellingen en persistatie (localStorage)', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
  });

  test('thema en dagdoel blijven behouden na refresh', async ({ page }) => {
    await openSettings(page);

    await page.selectOption('#set-theme', 'dark');

    const goalInput = page.locator('#set-goal');
    await goalInput.fill('25');
    await goalInput.press('Enter');

    await closeSettingsAndReturn(page);

    await page.reload();
    await openSettings(page);

    await expect(page.locator('#set-theme')).toHaveValue('dark');
    await expect(page.locator('#set-goal')).toHaveValue('25');

    await closeSettingsAndReturn(page);
  });

  test('reflexieve werkwoorden aan/uit werkt', async ({ page }) => {
    await openSettings(page);

    await page.locator('#set-reflexive').uncheck();

    await closeSettingsAndReturn(page);

    await page.reload();
    await openSettings(page);

    await expect(page.locator('#set-reflexive')).not.toBeChecked();

    await closeSettingsAndReturn(page);
  });

  test('pro-werkwoorden aan/uit werkt', async ({ page }) => {
    await openSettings(page);

    await page.locator('#set-pro').check();

    await closeSettingsAndReturn(page);

    await page.reload();
    await openSettings(page);

    await expect(page.locator('#set-pro')).toBeChecked();

    await closeSettingsAndReturn(page);
  });

  test('typing-modus schakelt tussen type-veld en reveal-modus', async ({ page }) => {
    await openSettings(page);

    await page.locator('#set-typing').uncheck();
    await closeSettingsAndReturn(page);

    await expect(page.locator('#reveal')).toBeVisible();
    await expect(page.locator('#type-input')).toHaveCount(0);

    await openSettings(page);
    await page.locator('#set-typing').check();
    await closeSettingsAndReturn(page);

    await expect(page.locator('#type-input')).toBeVisible();
  });
});
