import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('./renderer', () => ({ renderSafe: vi.fn(), renderPracticeCardSafe: vi.fn() }));
vi.mock('./storage', () => ({
  persistSettings: vi.fn(),
  saveCard: vi.fn(),
  saveSettings: vi.fn(),
}));

import * as storage from './storage';
import { state } from './state';
import { QUEUE_REFILL_SIZE, refillQueue } from './queue';
import { scheduleGradeTransition } from './transition';
import { TENSES } from './data';
import { Card, DEFAULT_SETTINGS, Person, Verb } from './types';

function makeCard(verbIndex: number, person: number): Card {
  const verb: Verb = {
    id: verbIndex + 1,
    infinitive: `verb${verbIndex + 1}`,
    translation_nl: '',
    group: 1,
    irregularity_type: null,
    frequency_rank: verbIndex + 1,
    is_pro: false,
  };
  return {
    key: `${verb.id}:1:${person}`,
    verb,
    tense: TENSES[0],
    person: person as Person,
    form: 'hablo',
    explanation: '',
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

describe('refillQueue', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(storage.persistSettings).mockClear();
    state.settings = { ...DEFAULT_SETTINGS, dailyGoal: 5, autoBackupEnabled: false };
    state.settings.queueRotation = 0;
    state.queueFilter = 'all';
    state.queue = [];
    state.laterQueue = [];
    state.focusCardKeys = null;
    state.cards = new Map();
    for (let v = 0; v < 40; v++) {
      for (let p = 1; p <= 6; p++) {
        const card = makeCard(v, p);
        state.cards.set(card.key, card);
      }
    }
  });

  it('roteert over werkwoorden met een vaste buffer, onafhankelijk van het dagdoel', () => {
    // Meer werkwoorden dan de buffer, zodat de rotatie echt doorloopt.
    state.cards = new Map();
    for (let v = 0; v < 300; v++) {
      const card = makeCard(v, 1);
      state.cards.set(card.key, card);
    }

    refillQueue();
    const first = state.queue.map((c) => c.verb.id);
    expect(first).toHaveLength(QUEUE_REFILL_SIZE);
    expect(first[0]).toBe(1);

    state.settings.dailyGoal = 500; // heavy user: geen dailyGoal*3-buffer meer
    state.queue = [];
    refillQueue();
    expect(state.queue).toHaveLength(QUEUE_REFILL_SIZE);
    const second = state.queue.map((c) => c.verb.id);
    expect(second[0]).toBe(101); // 200 posities verder in de rotatie
    expect(state.settings.queueRotation).toBe(99); // (200 + 200) % 301
    // De cursor gaat via de lokale oefenstaat, niet via een settings-broadcast.
    expect(storage.persistSettings).not.toHaveBeenCalled();
  });

  it('laat hard/hardest als expliciete ranking ongeroteerd', () => {
    state.queueFilter = 'hardest';
    const card = state.cards.get('1:1:1')!;
    state.cards.set(card.key, { ...card, totalIncorrect: 3 });
    refillQueue();
    const firstKey = state.queue[0].key;
    const rotation = state.settings.queueRotation;
    refillQueue();
    expect(state.queue[0].key).toBe(firstKey);
    expect(state.settings.queueRotation).toBe(rotation);
  });

  it('sluit kaarten uit die al in de later-bucket zitten', () => {
    const later = state.cards.get('1:1:1')!;
    state.laterQueue = [later];
    refillQueue();
    expect(state.queue.some((c) => c.key === later.key)).toBe(false);
  });

  it('gebruikt een expliciete focus-selectie eenmalig, zwakste eerst', () => {
    const weak = state.cards.get('1:1:1')!;
    const middle = state.cards.get('2:1:1')!;
    const strong = state.cards.get('3:1:1')!;
    state.cards.set(weak.key, { ...weak, totalCorrect: 1, totalIncorrect: 5 });
    state.cards.set(middle.key, { ...middle, totalCorrect: 9, totalIncorrect: 1 });
    state.focusCardKeys = new Set([weak.key, middle.key, strong.key]);

    refillQueue();
    expect(state.queue.map((c) => c.key)).toEqual([weak.key, middle.key, strong.key]);
    expect(state.focusCardKeys).toBeNull();

    state.queue = [];
    refillQueue();
    expect(state.queue).toHaveLength(QUEUE_REFILL_SIZE); // terug naar de normale vulling
  });
});

describe('scheduleGradeTransition', () => {
  beforeEach(() => {
    state.settings = { ...DEFAULT_SETTINGS };
    state.transition = 'idle';
    state.gradeTimer = null;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    state.transition = 'idle';
    state.gradeTimer = null;
  });

  it('gebruikt de ingestelde overgangssnelheid', () => {
    state.settings.transitionMs = 50;
    const done = vi.fn();
    scheduleGradeTransition(done);
    vi.advanceTimersByTime(49);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('kan direct doorschakelen bij 0 ms', () => {
    state.settings.transitionMs = 0;
    const done = vi.fn();
    scheduleGradeTransition(done);
    vi.advanceTimersByTime(0);
    expect(done).toHaveBeenCalledTimes(1);
  });
});
