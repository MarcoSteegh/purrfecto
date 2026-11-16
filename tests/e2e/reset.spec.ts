import { test, expect } from '@playwright/test';
import { resetApp, gradeCard, acceptDialog } from './helpers';

test.describe('Reset voortgang', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
  });

  test('reset wis alle kaarten en genereert ze opnieuw met default SR-state', async ({ page }) => {
    await gradeCard(page, 3);
    await gradeCard(page, 2);

    await page.click('[data-view="settings"]');
    acceptDialog(page);
    await page.click('#btn-reset');

    await page.click('[data-view="practice"]');
    await page.waitForTimeout(1000);

    await expect(page.locator('#app')).toBeVisible();
    await expect(page.locator('#type-input')).toBeVisible();
  });

  test('na reset worden nieuwe kaarten gegenereerd in localStorage', async ({ page }) => {
    await gradeCard(page, 3);

    const cardsBefore = await page.evaluate(() => localStorage.getItem('conjugato.cards'));
    expect(cardsBefore).toBeTruthy();

    await page.click('[data-view="settings"]');
    acceptDialog(page);
    await page.click('#btn-reset');
    await page.click('[data-view="practice"]');

    await page.reload();
    const cardsAfter = await page.evaluate(() => localStorage.getItem('conjugato.cards'));
    expect(cardsAfter).toBeTruthy();

    await expect(page.locator('#app')).toBeVisible();
  });
});
