import { expect, test } from '@playwright/test';
import {
  closeSettingsAndReturn,
  gradeCard,
  lastSpoken,
  openSettings,
  resetApp,
  stubSpeech,
  waitForPracticeReady,
} from './helpers';

async function setMode(page: import('@playwright/test').Page, mode: string): Promise<void> {
  await openSettings(page);
  await page.locator('#set-practice-mode').selectOption(mode);
  await closeSettingsAndReturn(page);
}

test.describe('Luistermodus', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page);
    await resetApp(page);
  });

  test('spreekt de opdracht uit, verbergt de tekst en onthult pas daarna het antwoord', async ({
    page,
  }) => {
    await setMode(page, 'listen');

    const prompt = page.locator('.listening-prompt .muted');
    const promptText = (await prompt.innerText()).trim();
    expect(promptText).toMatch(/^(yo|tú|él\/ella|nosotros|vosotros|ellos\/ellas) \S+/);
    expect(await lastSpoken(page)).toMatchObject({ text: promptText, lang: 'es-ES' });

    await expect(page.locator('#type-input')).toHaveCount(0);
    await expect(page.locator('.translation')).toHaveCount(0);
    await expect(page.locator('.listening-prompt b')).toHaveCount(0);
    const repeat = page.locator('#btn-repeat');
    await expect(repeat).toBeVisible();
    await expect(repeat).toHaveAttribute('aria-label', 'Luister de opdracht opnieuw (L)');

    // Zonder ondertiteling blijft de opdracht onzichtbaar, maar de herhaalknop werkt.
    await openSettings(page);
    await expect(page.locator('#set-listen-subtitles')).toBeChecked();
    await page.locator('#set-listen-subtitles').uncheck();
    await closeSettingsAndReturn(page);
    await expect(prompt).toHaveText('Luister naar de Spaanse vorm');
    await expect(prompt).not.toHaveText(promptText);

    await page.evaluate(() => {
      const target = window as unknown as { __spoken?: unknown };
      delete target.__spoken;
    });
    await repeat.click();
    expect(await lastSpoken(page)).toMatchObject({ text: promptText });

    await page.locator('#reveal').click();
    await expect(page.locator('.answer')).toBeVisible();
    await expect(page.locator('#btn-repeat')).toHaveCount(0);
    await expect(page.locator('[data-grade="3"]')).toBeVisible();
  });

  test('dictee: luisteren, typen, feedback en automatisch door naar een nieuwe opdracht', async ({
    page,
  }) => {
    await setMode(page, 'dictate');

    const input = page.locator('#type-input');
    await expect(input).toBeVisible();
    await expect(input).toHaveAttribute('placeholder', 'Typ wat je hoorde…');

    const promptText = (await page.locator('.listening-prompt .muted').innerText()).trim();
    expect(await lastSpoken(page)).toMatchObject({ text: promptText });

    await input.fill('definitief foutief antwoord');
    await input.press('Enter');
    await expect(page.locator('.feedback.wrong')).toBeVisible();
    const answer = (await page.locator('.answer').innerText()).trim();
    expect(answer.length).toBeGreaterThan(0);
    expect((await lastSpoken(page))?.text).toContain(answer);

    await gradeCard(page, 3);
    await expect(input).toBeVisible();
    const nextPrompt = (await page.locator('.listening-prompt .muted').innerText()).trim();
    expect(await lastSpoken(page)).toMatchObject({ text: nextPrompt });
  });

  test('modus en ondertiteling blijven bewaard; L herhaalt de opdracht', async ({ page }) => {
    await setMode(page, 'listen');
    const promptText = (await page.locator('.listening-prompt .muted').innerText()).trim();

    await openSettings(page);
    await page.locator('#set-listen-subtitles').uncheck();
    await closeSettingsAndReturn(page);

    await page.reload();
    await waitForPracticeReady(page);
    await openSettings(page);
    await expect(page.locator('#set-practice-mode')).toHaveValue('listen');
    await expect(page.locator('#set-listen-subtitles')).not.toBeChecked();
    await closeSettingsAndReturn(page);

    await expect(page.locator('#btn-repeat')).toHaveAttribute(
      'aria-label',
      'Luister de opdracht opnieuw (L)'
    );
    await page.locator('#btn-repeat').focus();
    await expect(page.locator('#btn-repeat')).toBeFocused();
    await page.evaluate(() => {
      const target = window as unknown as { __spoken?: unknown };
      delete target.__spoken;
    });
    await page.keyboard.press('l');
    expect(await lastSpoken(page)).toMatchObject({ text: promptText });
  });
});
