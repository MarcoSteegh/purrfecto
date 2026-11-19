import { test, expect } from '@playwright/test';
import { resetApp, openSettings, closeSettingsAndReturn } from './helpers';

test.describe('Cloze-modus (invuloefening)', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
  });

  test('cloze-modus toont een zin met een gat en een invulveld', async ({ page }) => {
    await openSettings(page);
    await page.locator('#set-cloze').scrollIntoViewIfNeeded();
    await page.locator('#set-cloze').check();
    await closeSettingsAndReturn(page);

    // De eerste kaart is hablar/yo; daarvoor is een cloze-zin aanwezig.
    await expect(page.locator('#cloze-input')).toBeVisible();
    const prompt = page.locator('.cloze-prompt .sentence-es');
    await expect(prompt).toContainText('____');
    await expect(prompt).toContainText('español');

    // Cloze-modus weer uitzetten: het gewone typeveld komt terug.
    await openSettings(page);
    await page.locator('#set-cloze').uncheck();
    await closeSettingsAndReturn(page);
    await expect(page.locator('#type-input')).toBeVisible();
  });

  test('het cloze-antwoord kan worden ingetypt en gecontroleerd', async ({ page }) => {
    await openSettings(page);
    await page.locator('#set-cloze').check();
    await closeSettingsAndReturn(page);

    await expect(page.locator('#cloze-input')).toBeVisible();
    await page.locator('#cloze-input').fill('hablo');
    await page.locator('#cloze-form button[type="submit"]').click();

    await expect(page.locator('.feedback.correct')).toBeVisible();
    await expect(page.locator('[data-grade="3"]')).toBeVisible();
  });
});
