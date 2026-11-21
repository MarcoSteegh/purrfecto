import { test, expect } from '@playwright/test';
import {
  resetApp,
  gradeCard,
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
    await page.click('#btn-reset');
    await expect(page.locator('#confirm-dialog')).toBeVisible();
    await expect(page.locator('#confirm-details')).toContainText('kaarten met voortgang');
    await page.click('#btn-confirm-action');

    await page.click('[data-view="practice"]');
    await page.waitForTimeout(1000);

    await expect(page.locator('#app')).toBeVisible();
    await expect(page.locator('#type-input')).toBeVisible();
  });

  test('na reset worden nieuwe kaarten gegenereerd in IndexedDB', async ({ page }) => {
    await gradeCard(page, 3);
    expect(await countStoredCards(page)).toBeGreaterThan(0);

    await page.click('[data-view="settings"]');
    await page.click('#btn-reset');
    await expect(page.locator('#confirm-dialog')).toBeVisible();
    await page.click('#btn-confirm-action');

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

    // Het herstelpunt van vóór de reset bevat de beoordeelde kaart nog.
    await page.click('[data-view="settings"]');
    await expect(page.locator('#btn-undo')).toBeVisible();
    await page.click('#btn-undo');
    await expect(page.locator('#confirm-dialog')).toBeVisible();
    await page.click('#btn-confirm-action');
    await expect(page.locator('#btn-undo')).toHaveCount(0);
    await expect
      .poll(async () => {
        const cards = await readStoredCards(page);
        return cards.some((card) => Number(card.repetitions) > 0);
      })
      .toBe(true);
  });

  test('reset breekt af als de herstelmetadata niet opgeslagen kunnen worden', async ({ page }) => {
    await gradeCard(page, 3);
    expect((await readStoredCards(page)).some((card) => Number(card.repetitions) > 0)).toBe(true);

    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'conjugato.undoMeta') throw new Error('quota');
        return original.call(this, key, value);
      };
    });

    await page.click('[data-view="settings"]');
    await page.click('#btn-reset');
    await expect(page.locator('#confirm-dialog')).toBeVisible();
    await page.click('#btn-confirm-action');

    await expect(page.locator('#status-toasts')).toContainText('Voortgang niet gewist');
    await expect(page.locator('#btn-undo')).toHaveCount(0);
    expect((await readStoredCards(page)).some((card) => Number(card.repetitions) > 0)).toBe(true);
  });
});
