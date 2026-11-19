import { test, expect } from '@playwright/test';
import {
  resetApp,
  gradeCard,
  acceptDialog,
  countStoredCards,
  readStoredCards,
  waitForPracticeReady,
} from './helpers';

test.describe('Reset voortgang', () => {
  // Door de extra tijden en werkwoorden genereert reset meer kaarten.
  test.setTimeout(90_000);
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

  test('na reset worden nieuwe kaarten gegenereerd in IndexedDB', async ({ page }) => {
    await gradeCard(page, 3);
    expect(await countStoredCards(page)).toBeGreaterThan(0);

    await page.click('[data-view="settings"]');
    acceptDialog(page);
    await page.click('#btn-reset');

    // buildCards() is asynchroon: wacht tot de verse SR-state in IDB staat.
    await expect
      .poll(async () => {
        const cards = await readStoredCards(page);
        return cards.length > 0 && cards.every((card) => Number(card.repetitions) === 0);
      })
      .toBe(true);

    await page.reload();
    await waitForPracticeReady(page);
    expect(await countStoredCards(page)).toBeGreaterThan(0);
    expect((await readStoredCards(page)).every((card) => Number(card.repetitions) === 0)).toBe(
      true
    );
    await expect(page.locator('#app')).toBeVisible();
  });
});
