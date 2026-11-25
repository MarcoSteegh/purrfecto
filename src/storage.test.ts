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
  mergeCardMaps,
  loadCardsWithFallback,
  loadSettingsWithFallback,
  saveCardsWithBackup,
  saveUndoRecord,
  clearUndoRecord,
  getStorageDiagnostics,
  clearLocalCache,
} from './storage';
import { LOCAL_CACHE_LIMIT_BYTES, toSrEntry } from './storageFootprint';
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
      level: 'A1',
      register: 'algemeen',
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
      expect(settings.queueFilter).toBe('due');
      // Legacy `typingMode: true` wordt 'type'; 'false' wordt 'reveal'.
      expect(settings.practiceMode).toBe('type');
      expect(settings.listenSubtitles).toBe(true);
    });

    it('migreert typingMode: false en ongeldige practiceMode-waarden', () => {
      localStorage.setItem(
        'conjugato.settings',
        JSON.stringify({ ...DEFAULT_SETTINGS, practiceMode: undefined, typingMode: false })
      );
      expect(loadSettings().practiceMode).toBe('reveal');

      localStorage.setItem(
        'conjugato.settings',
        JSON.stringify({ ...DEFAULT_SETTINGS, practiceMode: 'nonsense' })
      );
      expect(loadSettings().practiceMode).toBe('type');

      localStorage.setItem(
        'conjugato.settings',
        JSON.stringify({
          ...DEFAULT_SETTINGS,
          practiceMode: 'dictate',
          listenSubtitles: undefined,
        })
      );
      const settings = loadSettings();
      expect(settings.practiceMode).toBe('dictate');
      expect(settings.listenSubtitles).toBe(true);
    });

    it('normaliseert een ontbrekende of ongeldige queueFilter', () => {
      localStorage.setItem(
        'conjugato.settings',
        JSON.stringify({ ...DEFAULT_SETTINGS, queueFilter: undefined })
      );
      expect(loadSettings().queueFilter).toBe('due');

      localStorage.setItem(
        'conjugato.settings',
        JSON.stringify({ ...DEFAULT_SETTINGS, queueFilter: 'nonsense' })
      );
      expect(loadSettings().queueFilter).toBe('due');
    });

    it('vult een ontbrekende autoSpeakOnReveal aan met de standaardwaarde', () => {
      localStorage.setItem(
        'conjugato.settings',
        JSON.stringify({ ...DEFAULT_SETTINGS, autoSpeakOnReveal: undefined })
      );
      expect(loadSettings().autoSpeakOnReveal).toBe(true);

      localStorage.setItem(
        'conjugato.settings',
        JSON.stringify({ ...DEFAULT_SETTINGS, autoSpeakOnReveal: 'nonsense' })
      );
      expect(loadSettings().autoSpeakOnReveal).toBe(true);
    });

    it('migreert een ontbrekende of corrupte speechVoice naar auto', () => {
      localStorage.setItem(
        'conjugato.settings',
        JSON.stringify({ ...DEFAULT_SETTINGS, speechVoice: undefined })
      );
      expect(loadSettings().speechVoice).toEqual({ kind: 'auto' });

      localStorage.setItem(
        'conjugato.settings',
        JSON.stringify({
          ...DEFAULT_SETTINGS,
          speechVoice: { kind: 'named', name: 'Helvia', lang: 'en-US' },
        })
      );
      expect(loadSettings().speechVoice).toEqual({ kind: 'auto' });

      localStorage.setItem(
        'conjugato.settings',
        JSON.stringify({
          ...DEFAULT_SETTINGS,
          speechVoice: { kind: 'named', name: ' Helvia ', lang: ' es-ES ' },
        })
      );
      expect(loadSettings().speechVoice).toEqual({
        kind: 'named',
        name: 'Helvia',
        lang: 'es-ES',
      });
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

    it('persist de queueFilter', () => {
      saveSettings({ ...DEFAULT_SETTINGS, queueFilter: 'hardest' });
      expect(loadSettings().queueFilter).toBe('hardest');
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

describe('loadCards met corrupte cache', () => {
  let handler = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    handler = vi.fn();
    setStorageErrorHandler(handler);
  });

  afterEach(() => {
    resetStorageErrorHandler();
    localStorage.clear();
  });

  it('meldt een parseerfout in plaats van die stil te verzwijgen', () => {
    localStorage.setItem('conjugato.cards', 'not-json');

    expect(loadCards().size).toBe(0);
    expect(handler).toHaveBeenCalledWith(
      'LocalStorage-cache lezen mislukt',
      expect.any(Error),
      'localstorage'
    );
  });

  it('meldt een cache die geen lijst is', () => {
    localStorage.setItem('conjugato.cards', '{"key":"1:1:1"}');

    expect(loadCards().size).toBe(0);
    expect(handler).toHaveBeenCalledWith(
      'LocalStorage-cache bevat geen lijst met kaarten',
      expect.any(Error),
      'localstorage'
    );
  });

  it('laat geldige kaarten staan tussen ongeldige elementen', () => {
    const card = makeCard({ totalCorrect: 7 });
    localStorage.setItem('conjugato.cards', JSON.stringify([null, 42, [], { key: '' }, card]));

    const cards = loadCards();

    expect(cards.size).toBe(1);
    expect(cards.get(card.key)?.totalCorrect).toBe(7);
  });

  it('herkent een v1-migratie ook als het eerste element ongeldig is', () => {
    const card = makeCard({ totalCorrect: 5 });
    localStorage.setItem('conjugato.cards', JSON.stringify([null, card]));

    const cards = loadCards();

    expect(cards.size).toBe(1);
    expect(cards.get(card.key)?.totalCorrect).toBe(5);
    expect(cards.get(card.key)?.verb.infinitive).toBe('');
    const migrated = JSON.parse(localStorage.getItem('conjugato.cards')!) as unknown[];
    expect(migrated[0]).not.toHaveProperty('verb');
  });
});

describe('storage error reporting', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetStorageErrorHandler();
  });

  it('meldt opslagfouten via de geregistreerde handler, inclusief bron', () => {
    const handler = vi.fn();
    setStorageErrorHandler(handler);
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });

    saveSettings({ ...DEFAULT_SETTINGS });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(
      'Instellingen opslaan mislukt (quota?)',
      expect.any(Error),
      'localstorage'
    );
  });
});

describe('IndexedDB-primary storage', () => {
  beforeEach(() => {
    localStorage.clear();
    setStorageErrorHandler(vi.fn());
  });

  afterEach(() => {
    resetStorageErrorHandler();
    localStorage.clear();
  });

  it('toSrEntry bevat alleen herleidbare SR-state', () => {
    const entry = toSrEntry(makeCard()) as unknown as Record<string, unknown>;
    expect(Object.keys(entry)).toEqual([
      'key',
      'easeFactor',
      'intervalDays',
      'repetitions',
      'lastReviewed',
      'nextReview',
      'totalCorrect',
      'totalIncorrect',
      'streakCorrect',
    ]);
    expect(entry.verb).toBeUndefined();
    expect(entry.form).toBeUndefined();
  });

  it('mergeCardMaps behoudt de kaart met de meeste voortgang', () => {
    const stale = makeCard({ totalCorrect: 1, lastReviewed: 100 });
    const fresh = makeCard({ totalCorrect: 7, lastReviewed: 200 });

    const merged = mergeCardMaps(new Map([[stale.key, stale]]), new Map([[fresh.key, fresh]]));

    expect(merged.size).toBe(1);
    expect(merged.get(fresh.key)!.totalCorrect).toBe(7);
  });

  it('valt terug op de localStorage-cache als IndexedDB niet beschikbaar is', async () => {
    localStorage.setItem('conjugato.cards', JSON.stringify([toSrEntry(makeCard())]));

    const cards = await loadCardsWithFallback();

    expect(cards.size).toBe(1);
    expect(cards.get('test:1:1')!.person).toBe(Person.Yo);
    expect(getStorageDiagnostics().mode).toBe('localstorage');
  });

  it('verwijdert de cache zodra die boven de limiet uitkomt', () => {
    const cards = new Map<string, Card>();
    for (let i = 0; i < 15_000; i += 1) {
      const key = `1:${(i % 29) + 1}:${(i % 6) + 1}-${i}`;
      cards.set(key, makeCard({ key }));
    }
    expect(LOCAL_CACHE_LIMIT_BYTES).toBeLessThan(4 * 1024 * 1024);

    saveCards(cards);
    expect(localStorage.getItem('conjugato.cards')).toBeNull();

    clearLocalCache();
  });

  it('rapporteert de localStorage-bytegrootte in de diagnose', () => {
    saveSettings({ ...DEFAULT_SETTINGS });
    const diagnostics = getStorageDiagnostics();
    expect(diagnostics.localStorageBytes).toBeGreaterThan(0);
    expect(diagnostics.cacheBytes).toBe(0);
    expect(diagnostics.lastGradeWriteMs).toBeNull();
  });
});

/** Minimale IDB-stub: levert settings terug alsof IndexedDB beschikbaar is. */
function installSettingsIdb(settings: Record<string, unknown>): void {
  const db = {
    objectStoreNames: { contains: () => true },
    close: () => undefined,
    transaction: () => {
      const tx: {
        objectStore?: (name: string) => unknown;
        oncomplete?: () => void;
      } = {};
      tx.objectStore = () => ({
        get: (id: string) => {
          const req: { result?: unknown; onsuccess?: () => void } = {
            result: id === 'current' ? { id, ...settings } : undefined,
          };
          queueMicrotask(() => {
            req.onsuccess?.();
            queueMicrotask(() => tx.oncomplete?.());
          });
          return req;
        },
      });
      return tx;
    },
  };
  const request: { result: typeof db; onsuccess?: () => void } = { result: db };
  (globalThis as unknown as { indexedDB: unknown }).indexedDB = {
    open: () => {
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  };
}

describe('databetrouwbaarheid', () => {
  const originalIdb = (globalThis as unknown as { indexedDB?: unknown }).indexedDB;

  beforeEach(() => {
    localStorage.clear();
    setStorageErrorHandler(vi.fn());
  });

  afterEach(() => {
    (globalThis as unknown as { indexedDB?: unknown }).indexedDB = originalIdb;
    vi.restoreAllMocks();
    resetStorageErrorHandler();
    localStorage.clear();
  });

  it('herstelt corrupte localStorage-settings uit IndexedDB', async () => {
    localStorage.setItem('conjugato.settings', 'not-json{{{');
    installSettingsIdb({
      ...DEFAULT_SETTINGS,
      storageVersion: STORAGE_VERSION,
      dailyGoal: 31,
    });

    const loaded = await loadSettingsWithFallback();

    expect(loaded.dailyGoal).toBe(31);
    const repaired = JSON.parse(localStorage.getItem('conjugato.settings')!) as {
      dailyGoal: number;
    };
    expect(repaired.dailyGoal).toBe(31);
  });

  it('herstelt settings met een ongeldig veld uit IndexedDB', async () => {
    localStorage.setItem(
      'conjugato.settings',
      JSON.stringify({ ...DEFAULT_SETTINGS, enabledTenseIds: 'niet-een-lijst' })
    );
    installSettingsIdb({
      ...DEFAULT_SETTINGS,
      storageVersion: STORAGE_VERSION,
      dailyGoal: 27,
    });

    expect((await loadSettingsWithFallback()).dailyGoal).toBe(27);
  });

  it('laat een IDB-fout doorslaan zonder localStorage aan te raken bij strikte opslag', async () => {
    await expect(
      saveCardsWithBackup(new Map(), { ...DEFAULT_SETTINGS }, true)
    ).rejects.toBeDefined();
    expect(localStorage.getItem('conjugato.settings')).toBeNull();
    expect(localStorage.getItem('conjugato.cards')).toBeNull();

    await expect(saveCardsWithBackup(new Map(), { ...DEFAULT_SETTINGS })).resolves.toBeUndefined();
    expect(localStorage.getItem('conjugato.settings')).not.toBeNull();
  });

  it('meldt alleen succes voor een herstelpunt dat echt is weggeschreven', async () => {
    const record = {
      id: 'latest' as const,
      savedAt: 1,
      reason: 'reset' as const,
      data: '{}',
    };

    expect(await saveUndoRecord(record)).toBe(true);
    expect(localStorage.getItem('conjugato.undoBackup')).not.toBeNull();
    expect(await clearUndoRecord()).toBe(true);
    expect(localStorage.getItem('conjugato.undoBackup')).toBeNull();

    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(await saveUndoRecord(record)).toBe(false);
    setItem.mockRestore();
  });
});
