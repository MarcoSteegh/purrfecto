import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./renderer', () => ({ renderSafe: vi.fn(), renderPracticeCardSafe: vi.fn() }));

import { updateSr } from './engine/spacedRepetition';
import { getInsights, localDateKey, recordGradeActivity, resetInsights } from './insights';
import { exportStats } from './storage';
import { Card, DEFAULT_SETTINGS, Grade, Person, UserSettings } from './types';

function makeCard(key: string, lastReviewed: number): Card {
  return {
    key,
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
    lastReviewed,
    nextReview: lastReviewed,
    totalCorrect: 0,
    totalIncorrect: 0,
    streakCorrect: 0,
  };
}

function withDefaults(overrides: Partial<UserSettings> = {}): UserSettings {
  return {
    ...DEFAULT_SETTINGS,
    enabledTenseIds: [...DEFAULT_SETTINGS.enabledTenseIds],
    ...overrides,
  };
}

describe('statistieken-consistentie', () => {
  beforeEach(() => {
    localStorage.clear();
    resetInsights();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T10:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('gebruikt één juist-definitie voor kaarten, dagactiviteit en samenvatting', () => {
    const now = Date.now();
    const cards = new Map<string, Card>();
    for (const [index, grade] of [Grade.Hard, Grade.Good, Grade.Again].entries()) {
      const key = `test:${index}:1`;
      cards.set(key, updateSr(makeCard(key, now), grade, now));
      recordGradeActivity(grade);
    }

    const data = JSON.parse(exportStats(cards, withDefaults()));

    expect(data.summary.reviewedCards).toBe(3);
    expect(data.summary.correct).toBe(2); // Hard + Good, niet Again
    expect(data.summary.incorrect).toBe(1);
    expect(getInsights().dailyActivity[localDateKey()]).toMatchObject({
      answered: 3,
      correct: 2,
      again: 1,
    });
    expect(data.definities.correct).toContain('ook Hard');
  });

  it('neemt de langste streak uit de instellingen, niet van een losse kaart', () => {
    const now = Date.now();
    const key = 'test:1:1';
    const card = updateSr(makeCard(key, now), Grade.Good, now);
    card.streakCorrect = 99;
    const cards = new Map<string, Card>([[key, card]]);

    const data = JSON.parse(
      exportStats(cards, withDefaults({ currentStreak: 4, longestStreak: 6 }))
    );

    expect(data.summary.streakCurrent).toBe(4);
    expect(data.summary.streakLongest).toBe(6);
    expect(data.definities.streak).toContain('niet de per-kaart-streak');
  });
});
