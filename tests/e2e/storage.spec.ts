import { test, expect } from '@playwright/test';
import {
  resetApp,
  gradeCard,
  goToView,
  waitForPracticeReady,
  storageDiagnostics,
  countStoredCards,
} from './helpers';

test.describe('Storage-acceptatiecriteria (CTO fase 0/1)', () => {
  test.setTimeout(180_000);

  test.beforeEach(async ({ page }) => {
    await resetApp(page);
  });

  test('alle tijden aan: geen quota-fout, snelle grade-write en herstel na reload', async ({
    page,
  }) => {
    const storageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && /opslaan|indexeddb|quota/i.test(msg.text())) {
        storageErrors.push(msg.text());
      }
    });

    // PRO aan, daarna alle tijden aan → worst-case aantal kaarten.
    await goToView(page, 'settings');
    await page.locator('#set-pro').check();
    await page.locator('[data-tense-preset="all"]').click();

    await expect
      .poll(async () => (await storageDiagnostics(page))?.cards ?? 0, { timeout: 120_000 })
      .toBeGreaterThan(90_000);

    const build = await storageDiagnostics(page);
    expect(build?.mode).toBe('indexeddb');
    expect(await countStoredCards(page)).toBeGreaterThan(90_000);
    // De cache is bij deze omvang bewust leeg; localStorage blijft klein.
    expect(await page.evaluate(() => localStorage.getItem('conjugato.cards'))).toBeNull();
    expect(build!.localStorageBytes).toBeLessThan(4 * 1024 * 1024);

    await goToView(page, 'practice');
    await waitForPracticeReady(page);

    const timings: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      await gradeCard(page, 3);
      await expect
        .poll(async () => (await storageDiagnostics(page))?.lastGradeWriteMs ?? null)
        .not.toBeNull();
      timings.push((await storageDiagnostics(page))!.lastGradeWriteMs!);
    }
    expect(Math.min(...timings)).toBeLessThan(50);
    expect(storageErrors).toEqual([]);
    expect(await page.locator('.status-action')).toHaveCount(0);

    // Herstel na reload: IDB blijft de source of truth.
    await page.reload();
    await waitForPracticeReady(page);
    expect((await storageDiagnostics(page))?.mode).toBe('indexeddb');
    expect(await countStoredCards(page)).toBeGreaterThan(90_000);
  });

  test('corrupte localStorage-settings komen terug uit IndexedDB', async ({ page }) => {
    await goToView(page, 'settings');
    await page.locator('#set-goal').fill('37');
    await page.locator('#set-goal').press('Tab');

    await expect
      .poll(async () =>
        page.evaluate(() => JSON.parse(localStorage.getItem('conjugato.settings')!).dailyGoal)
      )
      .toBe(37);

    await page.evaluate(() => localStorage.setItem('conjugato.settings', '{geen-json'));
    await page.reload();
    await waitForPracticeReady(page);

    await expect
      .poll(async () =>
        page.evaluate(() => JSON.parse(localStorage.getItem('conjugato.settings')!).dailyGoal)
      )
      .toBe(37);
  });
});
