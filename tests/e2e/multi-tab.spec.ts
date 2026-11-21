import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { resetApp, waitForPracticeReady } from './helpers';

async function gradeIn(page: Page): Promise<void> {
  await page.locator('#reveal').click();
  await page.locator('[data-grade="3"]').click();
  // De grade-animatie (default 220 ms) moet afgerond zijn: pas daarna is de
  // nieuwe kaart én de bijbehorende oefenstaat weggeschreven.
  await page.waitForTimeout(500);
  await waitForPracticeReady(page);
}

/**
 * Opent twee tabbladen en maakt het eerste verouderd met een échte gedeelde
 * write in het tweede. Het laden van de tweede tab mag alléén locale
 * oefenstaat schrijven; pas een beoordeling telt als gedeelde voortgang.
 */
async function openStalePair(context: BrowserContext): Promise<{ first: Page; second: Page }> {
  const first = await context.newPage();
  await resetApp(first);

  const second = await context.newPage();
  await second.goto('/');
  await waitForPracticeReady(second);
  await gradeIn(second);

  await expect(first.locator('.status-toast')).toContainText('ander tabblad', {
    timeout: 15_000,
  });
  await expect(first.locator('.status-toast .status-action')).toHaveText('Opnieuw laden');
  return { first, second };
}

test.describe('Meerdere tabbladen', () => {
  test('het openen van een tweede tab markeert de eerste niet als verouderd', async ({
    context,
  }) => {
    const first = await context.newPage();
    await resetApp(first);

    const second = await context.newPage();
    await second.goto('/');
    await waitForPracticeReady(second);
    // BroadcastChannel-meldingen komen asynchroon binnen: geef de eerste tab
    // de kans een eventuele ongewilde waarschuwing alsnog te tonen.
    await first.waitForTimeout(500);
    await expect(first.locator('.status-toast')).toHaveCount(0);

    // De eerste tab is nog volledig bruikbaar: een échte beoordeling schrijft
    // gedeelde voortgang en verandert daardoor de opgeslagen oefenstaat.
    const before = await first.evaluate(() => localStorage.getItem('conjugato.sessionState'));
    await gradeIn(first);
    const after = await first.evaluate(() => localStorage.getItem('conjugato.sessionState'));
    expect(after).not.toBe(before);
  });

  test('een gedeelde wijziging waarschuwt en blokkeert de oude tab', async ({ context }) => {
    const { first } = await openStalePair(context);

    // Beoordelen in de verouderde tab mag de gedeelde staat niet aanraken.
    const before = await first.evaluate(() => localStorage.getItem('conjugato.sessionState'));
    await first.locator('#reveal').click();
    await first.locator('[data-grade="3"]').click();
    await first.waitForTimeout(300);
    const after = await first.evaluate(() => localStorage.getItem('conjugato.sessionState'));
    expect(after).toBe(before);
  });

  test('navigeren in een verouderde tab schrijft geen sessie en geeft geen ping-pong', async ({
    context,
  }) => {
    const { first, second } = await openStalePair(context);

    const before = await first.evaluate(() => localStorage.getItem('conjugato.sessionState'));
    await first.locator('[data-view="settings"]').click();
    await first.locator('[data-view="practice"]').click();
    await first.waitForTimeout(300);

    const after = await first.evaluate(() => localStorage.getItem('conjugato.sessionState'));
    expect(after).toBe(before);

    // De tweede tab is door het bladeren in de oude tab niet verouderd geraakt.
    await expect(second.locator('.status-toast')).toHaveCount(0);
    const beforeSecond = await second.evaluate(() =>
      localStorage.getItem('conjugato.sessionState')
    );
    await gradeIn(second);
    const afterSecond = await second.evaluate(() => localStorage.getItem('conjugato.sessionState'));
    expect(afterSecond).not.toBe(beforeSecond);
  });
});
