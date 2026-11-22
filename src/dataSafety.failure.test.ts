import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./storage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./storage')>();
  return {
    ...actual,
    saveUndoRecord: vi.fn(),
    clearUndoRecord: vi.fn(),
  };
});

import { createUndoSnapshot, finalizeUndoSnapshot, restoreUndoSnapshot } from './dataSafety';
import { TENSES } from './data';
import { getInsights } from './insights';
import { state } from './state';
import * as storage from './storage';
import { Card, DEFAULT_SETTINGS, Person, Verb } from './types';

const META_KEY = 'conjugato.undoMeta';
const FALLBACK_KEY = 'conjugato.undoBackup';

function makeCard(): Card {
  const verb: Verb = {
    id: 1,
    infinitive: 'hablar',
    translation_nl: 'spreken',
    group: 1,
    irregularity_type: null,
    frequency_rank: 1,
    is_pro: false,
  };
  return {
    key: '1:1:1',
    verb,
    tense: TENSES[0],
    person: Person.Yo,
    form: 'hablo',
    explanation: '',
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 1,
    lastReviewed: Date.now(),
    nextReview: Date.now(),
    totalCorrect: 2,
    totalIncorrect: 1,
    streakCorrect: 1,
  };
}

function fallbackRecord(card: Card, savedAt = 123): storage.UndoRecord {
  return {
    id: 'latest',
    savedAt,
    reason: 'reset',
    data: JSON.stringify({
      settings: state.settings,
      cards: [card],
      insights: getInsights(),
      sessionState: null,
    }),
  };
}

describe('foutinjectie bij herstelpunten', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    storage.setStorageErrorHandler(vi.fn());
    vi.mocked(storage.saveUndoRecord).mockResolvedValue(true);
    vi.mocked(storage.clearUndoRecord).mockResolvedValue(true);
    state.settings = {
      ...DEFAULT_SETTINGS,
      enabledTenseIds: [...DEFAULT_SETTINGS.enabledTenseIds],
    };
    state.queueFilter = state.settings.queueFilter;
    state.cards = new Map();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    storage.resetStorageErrorHandler();
    localStorage.clear();
  });

  it('blokkeert reset als het volledige herstelpunt niet kan worden weggeschreven', async () => {
    const previousMeta = JSON.stringify({ savedAt: 111, reason: 'reset', cardCount: 42 });
    localStorage.setItem(META_KEY, previousMeta);
    vi.mocked(storage.saveUndoRecord).mockResolvedValue(false);

    await expect(createUndoSnapshot('reset')).rejects.toThrow(
      /Herstelpunt kon niet worden gemaakt/
    );

    expect(localStorage.getItem(META_KEY)).toBe(previousMeta);
  });

  it('blokkeert import als de lichte metadata niet opgeslagen kan worden', async () => {
    const originalSetItem = localStorage.setItem.bind(localStorage);
    const spy = vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === META_KEY) throw new Error('quota');
      originalSetItem(key, value);
    });

    await expect(createUndoSnapshot('import')).rejects.toThrow(/herstelmetadata/i);

    expect(storage.saveUndoRecord).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('wist het herstelpunt niet vóór de herstelde staat is weggeschreven', async () => {
    const card = makeCard();
    state.cards.set(card.key, card);
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(fallbackRecord(card)));
    localStorage.setItem(META_KEY, JSON.stringify({ savedAt: 123, reason: 'reset', cardCount: 1 }));

    const restored = await restoreUndoSnapshot();

    expect(restored?.cardCount).toBe(1);
    expect(state.cards.has(card.key)).toBe(true);
    expect(storage.clearUndoRecord).not.toHaveBeenCalled();
    expect(localStorage.getItem(META_KEY)).not.toBeNull();

    expect(await finalizeUndoSnapshot()).toBe(true);
    expect(storage.clearUndoRecord).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(META_KEY)).toBeNull();
  });

  it('verwerpt een herstelpunt waarvan metadata en record uiteenlopen', async () => {
    const card = makeCard();
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(fallbackRecord(card)));
    localStorage.setItem(META_KEY, JSON.stringify({ savedAt: 999, reason: 'reset', cardCount: 1 }));

    expect(await restoreUndoSnapshot()).toBeNull();
    expect(storage.clearUndoRecord).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(META_KEY)).toBeNull();
  });

  it('verwerpt een herstelpunt zonder metadata', async () => {
    const handler = vi.fn();
    storage.setStorageErrorHandler(handler);
    const card = makeCard();
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(fallbackRecord(card)));

    expect(await restoreUndoSnapshot()).toBeNull();
    expect(storage.clearUndoRecord).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(
      'Herstelpunt zonder geldige metadata',
      expect.any(Error),
      'unknown'
    );
    expect(state.cards.size).toBe(0);
  });

  it('verwerpt een herstelpunt met corrupte metadata', async () => {
    const card = makeCard();
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(fallbackRecord(card)));
    localStorage.setItem(META_KEY, '{geen-json');

    expect(await restoreUndoSnapshot()).toBeNull();
    expect(storage.clearUndoRecord).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(META_KEY)).toBeNull();
    expect(state.cards.size).toBe(0);
  });

  it('houdt de undo-knop als het herstelpunt niet kan worden gewist', async () => {
    const meta = JSON.stringify({ savedAt: 123, reason: 'reset', cardCount: 1 });
    localStorage.setItem(META_KEY, meta);
    vi.mocked(storage.clearUndoRecord).mockResolvedValue(false);

    expect(await finalizeUndoSnapshot()).toBe(false);
    expect(localStorage.getItem(META_KEY)).toBe(meta);
  });
});
