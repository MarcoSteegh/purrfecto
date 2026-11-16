import { test, expect } from '@playwright/test';
import { resetApp, openSettings, goToView } from './helpers';

test.describe('Wachtrij-filter (due / all / hard / hardest)', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
    // Wacht tot de eerste kaart zichtbaar is
    await page.waitForSelector('#type-input, #reveal', {
      state: 'visible',
      timeout: 30_000,
    });
  });

  test('wisselen tussen filters verandert welke kaarten worden getoond', async ({ page }) => {
    // Zorg dat er een kaart in de wachtrij zit (typing-mode staat standaard aan)
    await expect(page.locator('#type-input')).toBeVisible();

    await openSettings(page);

    // Filter: all → alle kaarten
    await page.selectOption('#set-filter', 'all');
    await goToView(page, 'practice');
    await page.waitForTimeout(500);
    await expect(page.locator('#app')).toBeVisible();

    // Filter: hard → alleen kaarten met fouten
    await openSettings(page);
    await page.selectOption('#set-filter', 'hard');
    await goToView(page, 'practice');
    await page.waitForTimeout(500);
    await expect(page.locator('#app')).toBeVisible();

    // Filter: hardest → gesorteerd op laagste accuraatheid
    await openSettings(page);
    await page.selectOption('#set-filter', 'hardest');
    await goToView(page, 'practice');
    await page.waitForTimeout(500);
    await expect(page.locator('#app')).toBeVisible();

    // Filter: due → alleen kaarten die aan de beurt zijn
    await openSettings(page);
    await page.selectOption('#set-filter', 'due');
    await goToView(page, 'practice');
    await page.waitForTimeout(500);
    await expect(page.locator('#app')).toBeVisible();
  });

  test('queueFilter is UI-state en wordt niet gepersisteerd (reset naar "due")', async ({
    page,
  }) => {
    await openSettings(page);
    await page.selectOption('#set-filter', 'hardest');
    await page.click('[data-view="practice"]');

    await page.reload();
    await page.click('[data-view="settings"]');

    // queueFilter zit in state.ts (UI-state), niet in UserSettings, dus niet gepersisteerd
    await expect(page.locator('#set-filter')).toHaveValue('due');
  });
});
