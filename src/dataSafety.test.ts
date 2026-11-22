import { beforeEach, describe, expect, it } from 'vitest';

import {
  createUndoSnapshot,
  currentSummary,
  finalizeUndoSnapshot,
  getUndoMeta,
  previewBackup,
  restoreUndoSnapshot,
} from './dataSafety';
import { state } from './state';
import { TENSES } from './data';
import { Card, DEFAULT_SETTINGS, Person, Verb } from './types';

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
    intervalDays: 3,
    repetitions: 1,
    lastReviewed: Date.now(),
    nextReview: Date.now(),
    totalCorrect: 2,
    totalIncorrect: 1,
    streakCorrect: 1,
  };
}

describe('veiligheid van import en reset', () => {
  beforeEach(() => {
    localStorage.clear();
    state.settings = { ...DEFAULT_SETTINGS };
    state.queueFilter = 'due';
    state.cards = new Map();
  });

  it('berekent een preview zonder de backup toe te passen', () => {
    const card = makeCard();
    const json = JSON.stringify({
      version: 2,
      exportedAt: '2026-01-01T00:00:00.000Z',
      settings: { ...DEFAULT_SETTINGS, dailyGoal: 7 },
      cards: [card],
    });

    const preview = previewBackup(json);
    expect(preview.summary).toMatchObject({
      cardCount: 1,
      reviewedCards: 1,
      answers: 3,
      dailyGoal: 7,
    });
    expect(preview.exportedAt).toBe('2026-01-01T00:00:00.000Z');
    expect(state.cards.size).toBe(0);
    expect(() => previewBackup('geen-json')).toThrow();
  });

  it('geeft een nette fout bij een backup die geen object is', () => {
    expect(() => previewBackup('null')).toThrow('Onbekend backupformaat.');
    expect(() => previewBackup('[]')).toThrow('Onbekend backupformaat.');
  });

  it('behandelt een ongeldige exportedAt als een backup zonder datum', () => {
    const basis = { version: 2, settings: { ...DEFAULT_SETTINGS }, cards: [] };
    expect(previewBackup(JSON.stringify({ ...basis, exportedAt: null })).exportedAt).toBeNull();
    expect(previewBackup(JSON.stringify({ ...basis, exportedAt: 123 })).exportedAt).toBeNull();
  });

  it('vat de huidige voortgang samen voor de reset-preview', () => {
    state.cards.set('1:1:1', makeCard());
    expect(currentSummary()).toMatchObject({ cardCount: 1, reviewedCards: 1, answers: 3 });
  });

  it('maakt een herstelpunt en zet settings, kaarten en filter terug', async () => {
    const card = makeCard();
    state.cards.set(card.key, card);
    state.settings.dailyGoal = 13;

    const meta = await createUndoSnapshot('reset');
    expect(meta).toMatchObject({ reason: 'reset', cardCount: 1 });
    expect(getUndoMeta()).toMatchObject({ reason: 'reset', cardCount: 1 });

    state.settings.dailyGoal = 99;
    state.queueFilter = 'hardest';
    state.cards = new Map();

    const restored = await restoreUndoSnapshot();
    expect(restored?.cardCount).toBe(1);
    expect(state.settings.dailyGoal).toBe(13);
    expect(state.queueFilter).toBe('due');
    expect(state.cards.has(card.key)).toBe(true);
    // Het herstelpunt blijft staan tot de caller de herbouw heeft afgerond.
    expect(getUndoMeta()).not.toBeNull();
    expect(await finalizeUndoSnapshot()).toBe(true);
    expect(getUndoMeta()).toBeNull();
  });

  it('negeert een corrupte undo-metadata', () => {
    localStorage.setItem('conjugato.undoMeta', '{geen-json');
    expect(getUndoMeta()).toBeNull();
    expect(localStorage.getItem('conjugato.undoMeta')).toBeNull();
  });

  it('geeft null als er geen herstelpunt is', async () => {
    expect(await restoreUndoSnapshot()).toBeNull();
  });
});
