import { test, expect } from '@playwright/test';
import { resetApp, waitForPracticeReady } from './helpers';

test.describe('Meerdere tabbladen', () => {
  test('een wijziging in een ander tabblad waarschuwt en blokkeert de oude tab', async ({
    context,
  }) => {
    const first = await context.newPage();
    await resetApp(first);

    const second = await context.newPage();
    await second.goto('/');
    await waitForPracticeReady(second);

    // Het laden van de tweede tab schrijft oefenstaat weg; de eerste tab moet
    // daardoor als verouderd worden gemarkeerd.
    await expect(first.locator('.status-toast')).toContainText('ander tabblad', {
      timeout: 15_000,
    });
    await expect(first.locator('.status-toast .status-action')).toHaveText('Opnieuw laden');

    // Beoordelen in de verouderde tab mag de gedeelde staat niet aanraken.
    await first.locator('#reveal').click();
    const before = await first.evaluate(() => localStorage.getItem('conjugato.sessionState'));
    await first.locator('[data-grade="3"]').click();
    await first.waitForTimeout(300);
    const after = await first.evaluate(() => localStorage.getItem('conjugato.sessionState'));
    expect(after).toBe(before);
  });
});
