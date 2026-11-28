import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gradeCard, goToView, waitForPracticeReady } from './helpers';

const { version: appVersion } = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../package.json', import.meta.url)), 'utf8')
) as { version: string };

test.describe('Tabellen- en stats-view', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await waitForPracticeReady(page);
  });

  test('Tabellen en Statistieken hebben een verschillend icoon', async ({ page }) => {
    const tablesIcon = await page.locator('[data-view="tables"] svg').innerHTML();
    const statsIcon = await page.locator('[data-view="stats"] svg').innerHTML();
    expect(tablesIcon).not.toBe(statsIcon);
    expect(await page.locator('[data-view="tables"] svg rect').count()).toBeGreaterThan(0);
  });

  test('tables-view schakelt tussen tabs en vouwt accordions uit/in', async ({ page }) => {
    await page.click('[data-view="tables"]');
    await page.waitForTimeout(300);

    await expect(page.locator('[data-table-tab="indicativo"]')).toBeVisible();
    await expect(page.locator('[data-table-tab="subjuntivo"]')).toBeVisible();
    await expect(page.locator('[data-table-tab="imperativo"]')).toBeVisible();
    await expect(page.locator('[data-table-tab="participia"]')).toBeVisible();

    // Schakel naar subjuntivo
    await page.click('[data-table-tab="subjuntivo"]');
    await expect(page.locator('[data-table-tab="subjuntivo"]')).toHaveClass(/active/);

    // Vouw een accordion uit en weer in
    const toggle = page.locator('[data-table-toggle]').first();
    if ((await toggle.count()) > 0) {
      await toggle.click();
      await toggle.click();
    }

    await page.click('[data-view="practice"]');
    await expect(page.locator('#app')).toBeVisible();
  });

  test('werkwoord zoeken toont alle tijden van dat werkwoord', async ({ page }) => {
    await page.click('[data-view="tables"]');
    const search = page.locator('#verb-search');
    await expect(search).toBeVisible();

    await search.fill('spreken');
    await expect(page.locator('[data-verb-id="1"]')).toBeVisible();
    await search.press('Enter');

    await expect(page.locator('.lookup-detail h2')).toHaveText('hablar');
    await expect(page.locator('.lookup-detail')).toContainText('hablo');
    await expect(page.locator('.lookup-section')).toHaveCount(4);

    await page.click('#btn-lookup-clear');
    await expect(search).toHaveValue('');
    await expect(page.locator('.lookup-detail')).toHaveCount(0);
  });

  test('werkwoordzoeker is een combobox met een actieve optie', async ({ page }) => {
    await page.click('[data-view="tables"]');
    const search = page.locator('#verb-search');

    // Zonder zoekterm geen lijst met A-werkwoorden, alleen de typ-hint.
    await expect(page.locator('#verb-search-results [role="option"]')).toHaveCount(0);
    await expect(page.locator('.lookup-hint')).toContainText('Typ een infinitief');
    await expect(search).toHaveAttribute('aria-expanded', 'false');

    await search.fill('spreken');

    await expect(search).toHaveAttribute('role', 'combobox');
    await expect(search).toHaveAttribute('aria-autocomplete', 'list');
    await expect(search).toHaveAttribute('aria-expanded', 'true');
    await expect(search).toHaveAttribute('aria-controls', 'verb-search-results');
    await expect(page.locator('#verb-search-results')).toHaveAttribute('role', 'listbox');

    // Opties zijn geen tabstops en ook geen buttons met een option-rol.
    await expect(page.locator('#verb-search-results button')).toHaveCount(0);
    expect(
      await page.locator('#verb-search-results [role="option"]').first().getAttribute('tabindex')
    ).toBeNull();

    const activeId = await search.getAttribute('aria-activedescendant');
    expect(activeId).toBeTruthy();
    await expect(page.locator(`#${activeId}`)).toHaveAttribute('aria-selected', 'true');

    if ((await page.locator('#verb-search-results [role="option"]').count()) > 1) {
      await search.press('ArrowDown');
      await expect(search).toHaveAttribute('aria-activedescendant', 'verb-search-option-1');
    }
  });

  test('zoekresultaten groeperen Exact en Zoals … in ARIA-groepen', async ({ page }) => {
    await page.click('[data-view="tables"]');
    await page.locator('#verb-search').fill('spreken');

    const groups = page.locator('#verb-search-results [role="group"]');
    await expect(groups).toHaveCount(2);
    await expect(groups.nth(0)).toHaveAttribute('aria-label', 'Exact');
    await expect(groups.nth(1)).toHaveAttribute('aria-label', 'Zoals …');

    await expect(groups.nth(0).locator('[role="option"]').first()).toContainText('hablar');
    await expect(groups.nth(1).locator('[role="option"]').first()).toContainText('abordar');

    // De zichtbare koppen mogen niet dubbel worden voorgelezen.
    await expect(
      page.locator('#verb-search-results .lookup-group[aria-hidden="true"]')
    ).toHaveCount(2);
  });

  test('stats-view toont trends en oefenacties zonder fouten', async ({ page }) => {
    // "Opnieuw" maakt een zwakke kaart (data-grade is de enum-waarde 0).
    await page.click('#reveal');
    await page.click('[data-grade="0"]');
    await expect(page.locator('#reveal')).toBeVisible();

    await goToView(page, 'stats');
    await page.waitForTimeout(300);

    await expect(page.locator('#app')).toBeVisible();
    await expect(page.locator('#app')).toContainText('Lokale inzichten');
    await expect(page.locator('#app')).toContainText('sessies gestart');
    await expect(page.locator('#app')).toContainText('Bezoeken');
    await expect(page.locator('.trend-section')).toBeVisible();
    await expect(page.locator('.activity-day')).toHaveCount(14);
    await expect(page.locator('[data-practice-card]').first()).toBeVisible();

    await page.locator('[data-practice-card]').first().click();
    await expect(page.locator('[data-view="practice"]')).toHaveClass(/active/);
    await expect(page.locator('#reveal, #type-input, [data-grade]').first()).toBeVisible();
  });

  test('gerichte oefensessie herhaalt een goede kaart niet', async ({ page }) => {
    await page.click('#reveal');
    await page.click('[data-grade="0"]');
    await goToView(page, 'stats');

    const action = page.locator('[data-practice-card]').first();
    const focusedKey = await action.getAttribute('data-practice-card');
    await action.click();
    await waitForPracticeReady(page);

    const sessionState = () =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem('conjugato.sessionState') ?? '{}') as {
            currentKey: string | null;
            focusCardKeys: string[] | null;
          }
      );
    expect((await sessionState()).currentKey).toBe(focusedKey);

    await gradeCard(page, 2); // Good: de kaart is nu niet meer "due"

    const after = await sessionState();
    expect(after.currentKey).not.toBe(focusedKey);
    expect(after.focusCardKeys).toBeNull();
  });

  test('laatste-sessie-kaart past lange tekst binnen het kader', async ({ page }) => {
    await page.addInitScript(() => {
      const raw = localStorage.getItem('conjugato.insights');
      const insights = raw ? JSON.parse(raw) : {};
      localStorage.setItem(
        'conjugato.insights',
        JSON.stringify({
          ...insights,
          lastSessionEndedIn: 'settings',
          lastSessionAnswered: 10,
        })
      );
    });
    await page.reload();
    await waitForPracticeReady(page);
    await goToView(page, 'stats');

    const value = page.locator('.stat-text b');
    await expect(value).toHaveText('Instellingen na 10 antwoorden');

    const fontSize = await value.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(fontSize).toBeLessThanOrEqual(16);

    const width = await value.evaluate((el) => ({
      scroll: el.scrollWidth,
      client: el.clientWidth,
    }));
    expect(width.scroll).toBeLessThanOrEqual(width.client + 1);

    const card = (await page.locator('.stat-text').boundingBox())!;
    const text = (await value.boundingBox())!;
    expect(text.x).toBeGreaterThanOrEqual(card.x);
    expect(text.x + text.width).toBeLessThanOrEqual(card.x + card.width + 1);
    expect(text.y + text.height).toBeLessThanOrEqual(card.y + card.height + 1);
  });

  test('beste streak komt uit de opgeslagen oefenstreak', async ({ page }) => {
    // Zet de streak vóór het laden in localStorage; met geldige settings gebruikt
    // loadSettingsWithFallback localStorage en niet de IndexedDB-fallback.
    await page.evaluate(() => {
      const raw = localStorage.getItem('conjugato.settings');
      const settings = raw ? JSON.parse(raw) : {};
      settings.longestStreak = 7;
      settings.currentStreak = 3;
      localStorage.setItem('conjugato.settings', JSON.stringify(settings));
    });
    await page.reload();
    await waitForPracticeReady(page);

    await goToView(page, 'stats');

    const bestStreak = page.locator('.statgrid .stat').filter({ hasText: 'beste streak' });
    await expect(bestStreak.locator('b')).toHaveText('7');
    await expect(page.locator('.streak-best b')).toHaveText('7');
    await expect(page.locator('.streak-current b')).toHaveText('3');
  });

  test('about-view toont versie en credits', async ({ page }) => {
    await page.click('[data-view="about"]');
    await page.waitForTimeout(300);

    await expect(page.locator('#app')).toContainText('Purrfecto');
    await expect(page.locator('#app')).toContainText(appVersion);

    await page.click('[data-view="practice"]');
  });
});
