import { test, expect } from '@playwright/test';
import { resetApp, openSettings, closeSettingsAndReturn, typeAnswer } from './helpers';

test.describe('Cloze-modus (invuloefening)', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
  });

  test('cloze-modus schakelt in en uit zonder crash', async ({ page }) => {
    // Cloze-modus aanzetten
    await openSettings(page);
    await page.locator('#set-cloze').scrollIntoViewIfNeeded();
    await page.locator('#set-cloze').check();
    await closeSettingsAndReturn(page);

    // Wacht even om te zien of er een cloze-kaart verschijnt
    await page.waitForTimeout(1000);
    await expect(page.locator('#app')).toBeVisible();

    // Cloze-modus weer uitzetten
    await openSettings(page);
    await page.locator('#set-cloze').uncheck();
    await closeSettingsAndReturn(page);

    await expect(page.locator('#type-input')).toBeVisible();
  });

  test('als er een cloze-kaart is, kan het antwoord worden ingetypt', async ({ page }) => {
    await openSettings(page);
    await page.locator('#set-cloze').check();
    await closeSettingsAndReturn(page);

    const clozeInput = page.locator('#cloze-input');
    if ((await clozeInput.count()) > 0) {
      await typeAnswer(page, 'hablo');
      await page.waitForTimeout(500);
      await expect(page.locator('#app')).toBeVisible();
    } else {
      // Geen cloze-kaart beschikbaar; app mag niet crashen
      await expect(page.locator('#app')).toBeVisible();
    }
  });
});
