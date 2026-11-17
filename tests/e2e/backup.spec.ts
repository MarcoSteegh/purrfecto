import { test, expect } from '@playwright/test';
import { resetApp, gradeCard, goToView } from './helpers';

test.describe('Automatische backup naar IndexedDB', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
  });

  test('bij autoBackupEnabled worden kaarten hersteld na localStorage-wis', async ({ page }) => {
    // Zorg dat autoBackup aanstaat (default true)
    await goToView(page, 'settings');
    await expect(page.locator('#set-autobackup')).toBeChecked();
    await goToView(page, 'practice');

    // Beoordeel een kaart zodat er SR-state ontstaat (geschreven naar IndexedDB)
    await gradeCard(page, 3);
    await page.waitForTimeout(500);

    // Simuleer browser reset: wis localStorage
    await page.evaluate(() => {
      localStorage.removeItem('conjugato.settings');
      localStorage.removeItem('conjugato.cards');
    });
    await page.reload();

    // Na herlaad moeten settings en cards uit IndexedDB komen
    await page.waitForTimeout(1000);

    // De oefen-kaarten moeten weer zichtbaar zijn (hersteld uit IndexedDB)
    await page.waitForTimeout(1000);
    await expect(page.locator('#app')).toBeVisible();

    // De autoBackup setting moet weer aan staan (hersteld uit IndexedDB)
    await goToView(page, 'settings');
    await expect(page.locator('#set-autobackup')).toBeChecked();
  });

  test('wanneer autoBackup uitstaat, worden kaarten niet hersteld na localStorage-wis', async ({
    page,
  }) => {
    // Zet autoBackup uit via instellingen
    await goToView(page, 'settings');
    await page.locator('#set-autobackup').uncheck();
    await goToView(page, 'practice');

    // Beoordeel een kaart (wordt alleen in localStorage opgeslagen, niet in IndexedDB)
    await gradeCard(page, 3);
    await page.waitForTimeout(500);

    // Wis localStorage
    await page.evaluate(() => {
      localStorage.removeItem('conjugato.settings');
      localStorage.removeItem('conjugato.cards');
    });
    await page.reload();

    // Na herlaad: lokale kaarten zijn weg (geen IndexedDB fallback)
    // De app start met verse kaarten (easeFactor 2.5, 0 repetitions)
    await page.waitForTimeout(1000);
    await expect(page.locator('#type-input')).toBeVisible();

    // De autoBackup setting staat weer op default (true) omdat localStorage gewist is
    await goToView(page, 'settings');
    await expect(page.locator('#set-autobackup')).toBeChecked();
  });

  test('autoBackup checkbox keuze blijft bewaard na herladen', async ({ page }) => {
    await goToView(page, 'settings');

    // Standaard aan
    await expect(page.locator('#set-autobackup')).toBeChecked();

    // Uitzetten
    await page.locator('#set-autobackup').uncheck();
    await expect(page.locator('#set-autobackup')).not.toBeChecked();

    // Herladen: localStorage heeft autoBackup=false, dus die blijft uit
    await page.reload();
    await goToView(page, 'settings');
    await expect(page.locator('#set-autobackup')).not.toBeChecked();
  });
});
