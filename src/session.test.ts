import { describe, it, expect, beforeEach, vi } from 'vitest';

// Renderen is in deze unit-tests niet nodig; voorkom DOM-afhankelijkheid via renderer/events.
vi.mock('./renderer', () => ({ renderSafe: vi.fn() }));

import { state } from './state';
import { recordGrade } from './session';
import { gradeCurrent } from './queue';
import { TENSES } from './data';
import { Card, DEFAULT_SETTINGS, Grade, Person } from './types';

function makeCard(): Card {
  return {
    key: '1:1:1',
    verb: {
      id: 1,
      infinitive: 'hablar',
      translation_nl: 'spreken',
      group: 1,
      irregularity_type: null,
      frequency_rank: 1,
      is_pro: false,
    },
    tense: TENSES[0],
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
  };
}

describe('recordGrade', () => {
  beforeEach(() => {
    localStorage.clear();
    state.session = null;
    state.settings = { ...DEFAULT_SETTINGS, dailyGoal: 100, autoBackupEnabled: false };
    state.cards = new Map();
    state.queue = [];
    state.current = null;
  });

  it('starts a session when none exists and counts only Good/Easy as correct', () => {
    recordGrade(Grade.Good);
    recordGrade(Grade.Easy);
    recordGrade(Grade.Again);
    recordGrade(Grade.Hard);

    expect(state.session).toMatchObject({
      answered: 4,
      correct: 2,
      good: 1,
      easy: 1,
      again: 1,
      hard: 1,
    });
  });
});

describe('gradeCurrent', () => {
  beforeEach(() => {
    localStorage.clear();
    state.session = null;
    state.settings = {
      ...DEFAULT_SETTINGS,
      dailyGoal: 100,
      autoBackupEnabled: false,
      typingMode: false,
    };
    state.cards = new Map();
    state.queue = [];
    state.current = null;
    state.view = 'practice';
    state.showSummaryView = false;
    state.queueFilter = 'due';
    state.app = {
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {},
      innerHTML: '',
    } as unknown as HTMLElement;
  });

  it('requeues the card immediately on Again', async () => {
    const card = makeCard();
    state.cards.set(card.key, card);
    state.current = card; // kaart is al uit de queue gepopt, zoals in de echte app

    await gradeCurrent(Grade.Again);

    expect(state.session!.answered).toBe(1);
    expect(state.session!.again).toBe(1);
    expect(state.session!.correct).toBe(0);
    expect(state.current?.key).toBe(card.key);
    expect(state.cards.get(card.key)!.nextReview).toBeLessThanOrEqual(Date.now());
  });

  it('does not requeue a card graded Good', async () => {
    const card = makeCard();
    state.cards.set(card.key, card);
    state.current = card;

    await gradeCurrent(Grade.Good);

    expect(state.session!.answered).toBe(1);
    expect(state.session!.correct).toBe(1);
    expect(state.current).toBeNull();
    expect(state.queue.length).toBe(0);
    expect(state.cards.get(card.key)!.nextReview).toBeGreaterThan(Date.now());
  });
});
