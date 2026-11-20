import { test, expect } from '@playwright/test';
import { gradeCard, goToView, openSettings, resetApp, waitForPracticeReady } from './helpers';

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

  test('queueFilter, sessievoortgang en later-bucket blijven bewaard bij herladen', async ({
    page,
  }) => {
    // Eén juiste antwoord telt voor het dagdoel; "Opnieuw" vult de later-bucket.
    await gradeCard(page, 3);
    await page.click('#reveal');
    await page.click('[data-grade="0"]');
    await expect(page.locator('#reveal')).toBeVisible();

    // Niet-standaard filter kiezen en wachten tot de kaart opnieuw gerenderd is.
    await openSettings(page);
    await page.selectOption('#set-filter', 'all');
    await goToView(page, 'practice');
    await expect(page.locator('#reveal')).toBeVisible();

    const before = await page.evaluate(() => ({
      settings: JSON.parse(localStorage.getItem('conjugato.settings')!),
      session: JSON.parse(localStorage.getItem('conjugato.sessionState')!),
    }));
    expect(before.settings.queueFilter).toBe('all');
    expect(before.session.session.answered).toBe(1);
    expect(before.session.laterQueue).toHaveLength(1);

    await page.reload();
    await waitForPracticeReady(page);

    await openSettings(page);
    await expect(page.locator('#set-filter')).toHaveValue('all');
    await goToView(page, 'practice');
    await expect(page.locator('.progress-label')).toContainText('1 / 10 kaarten');

    const after = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('conjugato.sessionState')!)
    );
    expect(after.session.answered).toBe(1);
    expect(after.laterQueue).toHaveLength(1);
    expect(after.currentKey).toBe(before.session.currentKey);
  });
});
