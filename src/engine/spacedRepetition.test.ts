import { describe, it, expect } from 'vitest';
import { Card, Grade } from '../types';
import { updateSr, isDue } from './spacedRepetition';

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
    person: 1,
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

describe('updateSr — Again (grade 0)', () => {
  it('resets repetitions and interval, sets nextReview to now, breaks streak', () => {
    const card = makeCard({
      repetitions: 5,
      intervalDays: 30,
      streakCorrect: 10,
      totalCorrect: 100,
      nextReview: 1000,
    });
    const now = 5000;
    const updated = updateSr(card, Grade.Again, now);

    expect(updated.repetitions).toBe(0);
    expect(updated.intervalDays).toBe(0);
    expect(updated.nextReview).toBe(now);
    expect(updated.lastReviewed).toBe(now);
    expect(updated.streakCorrect).toBe(0);
    expect(updated.totalIncorrect).toBe(1);
    expect(updated.totalCorrect).toBe(100); // unchanged
  });
});

describe('updateSr — Hard (grade 1)', () => {
  it('first repetition: interval 1', () => {
    const card = makeCard({ repetitions: 0 });
    const updated = updateSr(card, Grade.Hard, 1000);
    expect(updated.repetitions).toBe(1);
    expect(updated.intervalDays).toBe(1);
    expect(updated.streakCorrect).toBe(0);
  });

  it('second repetition: interval 3', () => {
    const card = makeCard({ repetitions: 1, intervalDays: 1 });
    const updated = updateSr(card, Grade.Hard, 1000);
    expect(updated.repetitions).toBe(2);
    expect(updated.intervalDays).toBe(3);
  });

  it('later repetition: interval * 1.2', () => {
    const card = makeCard({ repetitions: 3, intervalDays: 10 });
    const updated = updateSr(card, Grade.Hard, 1000);
    expect(updated.repetitions).toBe(4);
    expect(updated.intervalDays).toBe(12); // ceil(10 * 1.2)
  });

  it('telt als slagingsgrade maar verbreekt de vloeiende streak', () => {
    const card = makeCard({ streakCorrect: 4, totalCorrect: 7 });
    const updated = updateSr(card, Grade.Hard, 1000);
    expect(updated.totalCorrect).toBe(8);
    expect(updated.totalIncorrect).toBe(0);
    expect(updated.streakCorrect).toBe(0); // alleen Good/Easy zijn "vlot juist"
  });
});

describe('updateSr — Good (grade 2)', () => {
  it('first repetition: interval 1', () => {
    const card = makeCard({ repetitions: 0 });
    const updated = updateSr(card, Grade.Good, 1000);
    expect(updated.repetitions).toBe(1);
    expect(updated.intervalDays).toBe(1);
    expect(updated.streakCorrect).toBe(1);
    expect(updated.totalCorrect).toBe(1);
  });

  it('second repetition: interval 3', () => {
    const card = makeCard({ repetitions: 1, intervalDays: 1 });
    const updated = updateSr(card, Grade.Good, 1000);
    expect(updated.repetitions).toBe(2);
    expect(updated.intervalDays).toBe(3);
  });

  it('later repetition: interval * easeFactor', () => {
    const card = makeCard({ repetitions: 2, intervalDays: 10, easeFactor: 2.5 });
    const updated = updateSr(card, Grade.Good, 1000);
    expect(updated.repetitions).toBe(3);
    expect(updated.intervalDays).toBe(25); // ceil(10 * 2.5)
  });
});

describe('updateSr — Easy (grade 3)', () => {
  it('first repetition: interval 3', () => {
    const card = makeCard({ repetitions: 0 });
    const updated = updateSr(card, Grade.Easy, 1000);
    expect(updated.repetitions).toBe(1);
    expect(updated.intervalDays).toBe(3);
    expect(updated.streakCorrect).toBe(1);
  });

  it('second repetition: interval 7', () => {
    const card = makeCard({ repetitions: 1, intervalDays: 1 });
    const updated = updateSr(card, Grade.Easy, 1000);
    expect(updated.repetitions).toBe(2);
    expect(updated.intervalDays).toBe(7);
  });

  it('later repetition: interval * easeFactor * 1.3', () => {
    const card = makeCard({ repetitions: 2, intervalDays: 10, easeFactor: 2.5 });
    const updated = updateSr(card, Grade.Easy, 1000);
    expect(updated.repetitions).toBe(3);
    expect(updated.intervalDays).toBe(33); // ceil(10 * 2.5 * 1.3) = ceil(32.5)
  });
});

describe('updateSr — ease factor bounds', () => {
  it('ease factor never drops below 1.3', () => {
    const card = makeCard({ easeFactor: 1.3, repetitions: 0 });
    const updated = updateSr(card, Grade.Again, 1000);
    expect(updated.easeFactor).toBeGreaterThanOrEqual(1.3);
  });

  it('totalCorrect telt alles behalve Again (ook Hard)', () => {
    const good = updateSr(makeCard({ totalCorrect: 5 }), Grade.Good, 1000);
    expect(good.totalCorrect).toBe(6);
    const easy = updateSr(makeCard({ totalCorrect: 5 }), Grade.Easy, 1000);
    expect(easy.totalCorrect).toBe(6);
    const hard = updateSr(makeCard({ totalCorrect: 5 }), Grade.Hard, 1000);
    expect(hard.totalCorrect).toBe(6);
    const again = updateSr(makeCard({ totalCorrect: 5 }), Grade.Again, 1000);
    expect(again.totalCorrect).toBe(5); // unchanged
    expect(again.totalIncorrect).toBe(1);
  });
});

describe('isDue', () => {
  it('returns true when nextReview is in the past', () => {
    const card = makeCard({ nextReview: Date.now() - 1000 });
    expect(isDue(card)).toBe(true);
  });

  it('returns true when nextReview is now', () => {
    const card = makeCard({ nextReview: Date.now() });
    expect(isDue(card)).toBe(true);
  });

  it('returns false when nextReview is in the future', () => {
    const card = makeCard({ nextReview: Date.now() + 86400000 });
    expect(isDue(card)).toBe(false);
  });
});
