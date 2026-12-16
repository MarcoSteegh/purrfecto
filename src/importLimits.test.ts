import { describe, expect, it } from 'vitest';
import { parseBackup } from './storage';
import {
  assertImportSize,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_CARDS,
  MAX_IMPORT_KEY_LENGTH,
} from './storageFootprint';
import { DEFAULT_SETTINGS } from './types';

describe('importlimieten', () => {
  it('accepteert een normale bestandsgrootte en blokkeert extreme bestanden', () => {
    expect(() => assertImportSize(1024)).not.toThrow();
    expect(() => assertImportSize(MAX_IMPORT_BYTES)).not.toThrow();
    expect(() => assertImportSize(MAX_IMPORT_BYTES + 1)).toThrow(/te groot/);
    expect(() => assertImportSize(Number.NaN)).toThrow(/te groot/);
  });

  it('weis backups boven het kaartmaximum af', () => {
    const tooMany = new Array(MAX_IMPORT_CARDS + 1).fill({ key: '1:1:1' });
    expect(() => parseBackup({ version: 2, cards: tooMany })).toThrow(/te veel kaarten/);
  });

  it('slaat kaarten met een ongeldige of te lange sleutel over', () => {
    const parsed = parseBackup({
      version: 2,
      cards: [
        { key: '' },
        { key: 'x'.repeat(MAX_IMPORT_KEY_LENGTH + 1) },
        { key: '12:1:1', totalCorrect: 7, easeFactor: 'fout' },
      ],
    });

    expect(parsed.cards.size).toBe(1);
    const card = parsed.cards.get('12:1:1')!;
    expect(card.totalCorrect).toBe(7);
    expect(card.easeFactor).toBe(2.5);
  });

  it('weigert niet-object instellingen in een backup', () => {
    for (const settings of ['tekst', [], 42, null]) {
      expect(() => parseBackup({ version: 2, cards: [], settings })).toThrow(/Instellingen/);
    }
  });

  it('normaliseert corrupte settings zonder te crashen', () => {
    const parsed = parseBackup({
      version: 2,
      cards: [],
      settings: {
        enabledTenseIds: 'geen-lijst',
        dailyGoal: -5,
        transitionMs: Number.NaN,
        queueRotation: -3,
        currentStreak: -2,
        lastPracticeDate: 'gisted',
      },
    });

    expect(parsed.settings.enabledTenseIds).toEqual(DEFAULT_SETTINGS.enabledTenseIds);
    expect(parsed.settings.dailyGoal).toBe(1);
    expect(parsed.settings.transitionMs).toBe(DEFAULT_SETTINGS.transitionMs);
    expect(parsed.settings.queueRotation).toBe(0);
    expect(parsed.settings.currentStreak).toBe(0);
    expect(parsed.settings.lastPracticeDate).toBe('');
  });

  it('beperkt tijden en inzichten tot veilige aantallen', () => {
    const manyDays = Object.fromEntries(
      Array.from({ length: 90 }, (_, i) => {
        const date = new Date(2026, 0, 1 + i);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        return [key, { answered: ' veel ', correct: 2, again: -1 }];
      })
    );
    expect(() =>
      parseBackup({
        version: 2,
        cards: [],
        settings: { enabledTenseIds: Array.from({ length: 500 }, (_, i) => i + 1) },
      })
    ).toThrow(/te veel tijden/);

    const parsed = parseBackup({
      version: 2,
      cards: [],
      settings: { enabledTenseIds: Array.from({ length: 64 }, (_, i) => i + 1) },
      insights: {
        viewCounts: { practice: '5', stats: -1 },
        dailyActivity: manyDays,
      },
    });

    expect(parsed.settings.enabledTenseIds).toHaveLength(64);
    expect(Object.keys(parsed.insights!.dailyActivity).length).toBeLessThanOrEqual(30);
    const first = Object.values(parsed.insights!.dailyActivity)[0];
    expect(first.answered).toBe(0);
    expect(first.again).toBe(0);
    expect(parsed.insights!.viewCounts.practice).toBe(0);
  });

  it('wijst onbekende versies en ontbrekende kaarten af', () => {
    expect(() => parseBackup({ version: 99, cards: [] })).toThrow(/niet ondersteund/);
    expect(() => parseBackup({ version: '2', cards: [] })).toThrow(/niet ondersteund/);
    expect(() => parseBackup({ version: 2 })).toThrow(/Geen kaarten/);
  });
});
