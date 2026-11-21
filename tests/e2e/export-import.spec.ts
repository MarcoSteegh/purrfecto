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
    const data = JSON.parse(content) as {
      version: number;
      exportedAt: string;
      settings: unknown;
      cards: { totalCorrect: number; totalIncorrect: number }[];
    };

    expect(data.version).toBe(2);
    expect(data.exportedAt).toBeDefined();
    expect(data.settings).toBeDefined();
    expect(data.cards).toBeDefined();
    expect(Array.isArray(data.cards)).toBe(true);

    const gradedCards = data.cards.filter((c) => c.totalCorrect + c.totalIncorrect > 0);
    expect(gradedCards.length).toBeGreaterThan(0);

    // Import toont eerst een preview en maakt een herstelpunt; undo werkt ook.
    await page.locator('#btn-import-input').setInputFiles(filePath!);
    await expect(page.locator('#confirm-dialog')).toBeVisible();
    await expect(page.locator('#confirm-details')).toContainText('Backup:');
    await expect(page.locator('#btn-undo')).toHaveCount(0);
    await page.click('#btn-confirm-action');
    await expect(page.locator('#btn-undo')).toBeVisible();
    await page.click('#btn-undo');
    await expect(page.locator('#confirm-dialog')).toBeVisible();
    await page.click('#btn-confirm-action');
    await expect(page.locator('#btn-undo')).toHaveCount(0);

    await page.click('[data-view="practice"]');
  });
});

test.describe('Export van statistieken', () => {
  test.beforeEach(async ({ page }) => {
    await resetApp(page);
  });

  test('exportStats genereert een geldig JSON-bestand met samenvatting en aggregaties', async ({
    page,
  }) => {
    await gradeCard(page, 3);
    await gradeCard(page, 2);
    await gradeCard(page, 1);
    await gradeCard(page, 0); // Again: het enige echte foute antwoord (0=Again, 1=Hard)

    await page.click('[data-view="stats"]');
    await page.waitForTimeout(300);

    const downloadPromise = page.waitForEvent('download');
    await page.click('#btn-export-stats');
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toContain('conjugato-stats');

    const filePath = await download.path();
    expect(filePath).toBeTruthy();

    const content = await fs.promises.readFile(filePath!, 'utf-8');
    const data = JSON.parse(content);

    expect(data.version).toBe(2);
    expect(data.exportedAt).toBeDefined();
    expect(data.summary).toBeDefined();
    expect(data.summary.totalCards).toBeGreaterThan(0);
    expect(data.summary.correct).toBeGreaterThanOrEqual(0);
    expect(data.summary.incorrect).toBeGreaterThan(0);
    expect(data.definities.correct).toContain('ook Hard');
    expect(data.hardestCards).toBeDefined();
    expect(Array.isArray(data.hardestCards)).toBe(true);
    expect(data.hardestVerbs).toBeDefined();
    expect(Array.isArray(data.hardestVerbs)).toBe(true);
    expect(data.errorCategories).toBeDefined();
    expect(Array.isArray(data.errorCategories)).toBe(true);
    expect(data.errorCategories.length).toBeGreaterThan(0);
    expect(data.insights).toBeDefined();
    expect(data.insights.collectedLocally).toBe(true);
    expect(data.insights.viewCounts).toBeDefined();
    expect(typeof data.insights.viewCounts.stats).toBe('number');
    expect(data.insights.sessionsStarted).toBeGreaterThan(0);
  });
});
