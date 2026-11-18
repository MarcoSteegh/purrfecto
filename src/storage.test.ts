import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  loadSettings,
  saveSettings,
  loadCards,
  saveCards,
  exportData,
  importData,
  setStorageErrorHandler,
  resetStorageErrorHandler,
} from './storage';
import { Card, Person, DEFAULT_SETTINGS, STORAGE_VERSION } from './types';

function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    key: 'test:1:1',
    verb: {
      id: 1,
      infinitive: 'hablar',
      translation_nl: 'spreken',
      group: 1,
      irregularity_type: null,
      frequency_rank: 1,
      is_pro: false,
    },
    tense: {
      id: 1,
      mood: 'indicativo',
      name_es: 'Presente',
      name_nl: 'Tegenwoordige tijd',
      sort_order: 1,
      is_pro_only: false,
    },
    person: Person.Yo,
    form: 'hablo',
    explanation: 'test',
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lastReviewed: null,
    nextReview: 0,
    totalCorrect: 0,
    totalIncorrect: 0,
    streakCorrect: 0,
    ...overrides,
  };
}

describe('storage migration', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('loadSettings', () => {
    it('returns defaults when no data exists', () => {
      const settings = loadSettings();
      expect(settings).toEqual(DEFAULT_SETTINGS);
      expect(settings.storageVersion).toBe(STORAGE_VERSION);
    });

    it('migrates settings without storageVersion to v1', () => {
      const oldSettings = {
        enabledTenseIds: [1, 2],
        includeReflexive: true,
        proOnly: false,
        dailyGoal: 10,
        theme: 'system',
        typingMode: true,
        audioEnabled: true,
        // geen storageVersion
      };
      localStorage.setItem('conjugato.settings', JSON.stringify(oldSettings));

      const settings = loadSettings();
      expect(settings.storageVersion).toBe(STORAGE_VERSION);
      expect(settings.enabledTenseIds).toEqual([1, 2]);
      expect(settings.dailyGoal).toBe(10);
    });

    it('keeps settings that already have storageVersion', () => {
      const settings = {
        ...DEFAULT_SETTINGS,
        storageVersion: STORAGE_VERSION,
        dailyGoal: 25,
      };
      localStorage.setItem('conjugato.settings', JSON.stringify(settings));

      const loaded = loadSettings();
      expect(loaded.storageVersion).toBe(STORAGE_VERSION);
      expect(loaded.dailyGoal).toBe(25);
    });

    it('falls back to defaults on invalid JSON', () => {
      localStorage.setItem('conjugato.settings', 'not-json{{{');

      const settings = loadSettings();
      expect(settings).toEqual(DEFAULT_SETTINGS);
      expect(settings.storageVersion).toBe(STORAGE_VERSION);
    });
  });

  describe('saveSettings', () => {
    it('sets storageVersion on save', () => {
      const settings = { ...DEFAULT_SETTINGS, storageVersion: 0 };
      saveSettings(settings);

      const raw = localStorage.getItem('conjugato.settings');
      expect(raw).not.toBeNull();
      const parsed = JSON.parse(raw as string);
      expect(parsed.storageVersion).toBe(STORAGE_VERSION);
    });
  });

  describe('loadCards', () => {
    it('returns empty map when no data exists', () => {
      const cards = loadCards();
      expect(cards.size).toBe(0);
    });

    it('loads cards without modification', () => {
      const card = makeCard();
      localStorage.setItem('conjugato.cards', JSON.stringify([card]));

      const cards = loadCards();
      expect(cards.size).toBe(1);
      const loaded = cards.get('test:1:1');
      expect(loaded).toBeDefined();
      expect(loaded!.easeFactor).toBe(card.easeFactor);
      expect(loaded!.totalCorrect).toBe(card.totalCorrect);
      expect(loaded!.verb.infinitive).toBe('');
    });

    it('returns empty map on invalid JSON', () => {
      localStorage.setItem('conjugato.cards', 'not-json');

      const cards = loadCards();
      expect(cards.size).toBe(0);
    });
  });

  describe('saveCards', () => {
    it('persists cards to localStorage', () => {
      const cards = new Map([['test:1:1', makeCard()]]);
      saveCards(cards);

      const raw = localStorage.getItem('conjugato.cards');
      expect(raw).not.toBeNull();
      const parsed = JSON.parse(raw as string);
      expect(parsed.length).toBe(1);
      expect(parsed[0].key).toBe('test:1:1');
    });
  });

  describe('SR-state person restore (regression)', () => {
    it('restores person from the card key when loading SR-state', () => {
      localStorage.setItem(
        'conjugato.cards',
        JSON.stringify([
          {
            key: '1:2:4',
            easeFactor: 2.5,
            intervalDays: 0,
            repetitions: 0,
            lastReviewed: null,
            nextReview: 0,
            totalCorrect: 0,
            totalIncorrect: 0,
            streakCorrect: 0,
          },
        ])
      );

      const cards = loadCards();
      expect(cards.get('1:2:4')!.person).toBe(Person.Nosotros);
    });

    it('uses person 0 for a malformed key (card will be filtered by the queue)', () => {
      localStorage.setItem(
        'conjugato.cards',
        JSON.stringify([{ key: 'invalid', easeFactor: 2.5 }])
      );

      const cards = loadCards();
      expect(cards.get('invalid')!.person).toBe(0);
    });
  });

  describe('importData', () => {
    it('round-trips an export and restores person + SR state', () => {
      const card = makeCard({ key: 'test:1:1', totalCorrect: 7, easeFactor: 2.7 });
      const settings = { ...DEFAULT_SETTINGS, dailyGoal: 42 };
      const json = exportData(new Map([[card.key, card]]), settings);

      const imported = importData(json);
      expect(imported.settings.dailyGoal).toBe(42);
      expect(imported.cards.size).toBe(1);
      const restored = imported.cards.get('test:1:1')!;
      expect(restored.person).toBe(Person.Yo);
      expect(restored.totalCorrect).toBe(7);
      expect(restored.easeFactor).toBe(2.7);
    });

    it('migrates settings from an older backup', () => {
      const json = JSON.stringify({
        version: 1,
        settings: { ...DEFAULT_SETTINGS, storageVersion: 1, dailyGoal: 15 },
        cards: [{ key: '1:1:2' }],
      });

      const imported = importData(json);
      expect(imported.settings.storageVersion).toBe(STORAGE_VERSION);
      expect(imported.cards.get('1:1:2')!.person).toBe(Person.Tu);
    });

    it('rejects invalid, missing or too-new backups', () => {
      expect(() => importData('not-json')).toThrow(/geldige JSON/);
      expect(() => importData('{}')).toThrow(/Geen kaarten/);
      expect(() => importData(JSON.stringify({ version: 99, cards: [] }))).toThrow(
        /niet ondersteund/
      );
    });
  });
});

describe('storage error reporting', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetStorageErrorHandler();
  });

  it('meldt opslagfouten via de geregistreerde handler', () => {
    const handler = vi.fn();
    setStorageErrorHandler(handler);
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });

    saveCards(new Map());

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith('Voortgang opslaan mislukt (quota?)', expect.any(Error));
  });
});
