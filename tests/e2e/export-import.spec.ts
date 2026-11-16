import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import { resetApp, gradeCard } from './helpers';

test.describe('Export van voortgang', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
  });

  test('export genereert een geldig JSON-bestand met versie, settings en kaarten', async ({
    page,
  }) => {
    await gradeCard(page, 3);
    await gradeCard(page, 2);
    await gradeCard(page, 1);

    await page.click('[data-view="settings"]');

    const downloadPromise = page.waitForEvent('download');
    await page.click('#btn-export');
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toContain('conjugato-backup');

    const filePath = await download.path();
    expect(filePath).toBeTruthy();

    const content = await fs.promises.readFile(filePath!, 'utf-8');
    const data = JSON.parse(content);

    expect(data.version).toBe(2);
    expect(data.exportedAt).toBeDefined();
    expect(data.settings).toBeDefined();
    expect(data.cards).toBeDefined();
    expect(Array.isArray(data.cards)).toBe(true);

    const gradedCards = data.cards.filter((c: any) => c.totalCorrect + c.totalIncorrect > 0);
    expect(gradedCards.length).toBeGreaterThan(0);

    await page.click('[data-view="practice"]');
  });
});
