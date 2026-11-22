import { test, expect } from '@playwright/test';
import {
  resetApp,
  gradeCard,
  goToView,
  waitForPracticeReady,
  storageDiagnostics,
  countStoredCards,
  readStoredSettings,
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

    // Diagnostics.cards is de in-memory kaarttel na buildCards(); de volledige
    // IDB-snapshot wordt asynchroon weggeschreven. Poll daarom de IDB-store
    // zelf, anders kan de directe count() nog een gedeeltelijke snapshot zien.
    await expect
      .poll(async () => countStoredCards(page), { timeout: 120_000 })
      .toBeGreaterThan(90_000);

    const build = await storageDiagnostics(page);
    expect(build?.mode).toBe('indexeddb');
    // De cache is bij deze omvang bewust leeg; localStorage blijft klein.
    expect(await page.evaluate(() => localStorage.getItem('conjugato.cards'))).toBeNull();
    expect(build!.localStorageBytes).toBeLessThan(4 * 1024 * 1024);

    await goToView(page, 'practice');
    await waitForPracticeReady(page);
    // Zolang IndexedDB werkt is er geen reden de gebruiker te waarschuwen.
    await expect(page.locator('.storage-banner')).toHaveCount(0);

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

    // localStorage is de snelle cache en wordt synchroon geschreven; de
    // primaire IndexedDB-write loopt asynchroon via de write-queue. Wacht tot
    // ook IDB het nieuwe doel bevat vóór we de cache corrumperen — anders
    // herstellen we bij de reload uit een oude (of nog ontbrekende) snapshot.
    await expect.poll(async () => (await readStoredSettings(page))?.dailyGoal ?? null).toBe(37);

    await page.evaluate(() => localStorage.setItem('conjugato.settings', '{geen-json'));
    await page.reload();
    await waitForPracticeReady(page);

    await expect
      .poll(async () =>
        page.evaluate(() => JSON.parse(localStorage.getItem('conjugato.settings')!).dailyGoal)
      )
      .toBe(37);
  });

  test('fallback-modus toont een permanente waarschuwing met exportactie', async ({ page }) => {
    // Forceer een onbereikbare primaire opslag vóór de app initialiseert.
    await page.addInitScript(() => {
      Object.defineProperty(indexedDB, 'open', {
        configurable: true,
        value: () => {
          throw new Error('IndexedDB geblokkeerd voor deze test');
        },
      });
    });
    await page.goto('/');
    await waitForPracticeReady(page);

    const banner = page.locator('.storage-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('IndexedDB');

    const download = page.waitForEvent('download');
    await banner.locator('#btn-storage-export').click();
    expect((await download).suggestedFilename()).toBe('conjugato-backup.json');

    // De waarschuwing blijft staan bij kaartwissels én volledige re-renders.
    await expect(banner).toBeVisible();
    await goToView(page, 'settings');
    await expect(banner).toBeVisible();
    await goToView(page, 'practice');
    await gradeCard(page, 3);
    await expect(banner).toBeVisible();
  });
});
