import { test, expect } from '@playwright/test';
import {
  resetApp,
  gradeCard,
  goToView,
  waitForPracticeReady,
  readStoredCards,
  storageDiagnostics,
} from './helpers';

test.describe('IndexedDB als primaire opslag', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
  });

  test('voortgang staat in IndexedDB en komt terug na localStorage-wis', async ({ page }) => {
    await gradeCard(page, 3);

    const before = await readStoredCards(page);
    expect(before.some((card) => Number(card.repetitions) > 0)).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem('conjugato.cards'))).not.toBeNull();

    await page.evaluate(() => {
      localStorage.removeItem('conjugato.settings');
      localStorage.removeItem('conjugato.cards');
    });
    await page.reload();
    await waitForPracticeReady(page);

    expect((await storageDiagnostics(page))?.mode).toBe('indexeddb');
    const after = await readStoredCards(page);
    expect(after.some((card) => Number(card.repetitions) > 0)).toBe(true);

    await goToView(page, 'settings');
    await expect(page.locator('#set-autobackup')).toBeChecked();
  });

  test('zonder lokale cache blijft IndexedDB de source of truth', async ({ page }) => {
    // Meer standaardtijden betekent meer kaarten; onder volle suite-belasting
    // duurt het opbouwen en beoordelen langer dan de standaard 30 s.
    test.setTimeout(60_000);
    await goToView(page, 'settings');
    await page.locator('#set-autobackup').uncheck();
    await goToView(page, 'practice');

    await gradeCard(page, 3);

    // De schakelaar bepaalt alléén of de begrensde localStorage-cache wordt bijgehouden.
    expect(await page.evaluate(() => localStorage.getItem('conjugato.cards'))).toBeNull();
    const before = await readStoredCards(page);
    expect(before.some((card) => Number(card.repetitions) > 0)).toBe(true);

    await page.evaluate(() => {
      localStorage.removeItem('conjugato.settings');
      localStorage.removeItem('conjugato.cards');
    });
    await page.reload();
    await waitForPracticeReady(page);

    const after = await readStoredCards(page);
    expect(after.some((card) => Number(card.repetitions) > 0)).toBe(true);
    await goToView(page, 'settings');
    await expect(page.locator('#set-autobackup')).not.toBeChecked();
  });

  test('de cache-schakelaar blijft bewaard na herladen', async ({ page }) => {
    await goToView(page, 'settings');

    await expect(page.locator('#set-autobackup')).toBeChecked();

    await page.locator('#set-autobackup').uncheck();
    await expect(page.locator('#set-autobackup')).not.toBeChecked();

    await page.reload();
    await goToView(page, 'settings');
    await expect(page.locator('#set-autobackup')).not.toBeChecked();
  });
});
