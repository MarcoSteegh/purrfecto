import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('./renderer', () => ({ renderSafe: vi.fn(), renderPracticeCardSafe: vi.fn() }));
vi.mock('./storage', () => ({
  persistSettings: vi.fn(),
  saveCard: vi.fn(),
  saveSettings: vi.fn(),
}));

import * as storage from './storage';
import { state } from './state';
import { LATER_INTERLEAVE_EVERY, QUEUE_REFILL_SIZE, nextCard, refillQueue } from './queue';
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

  it('blijft bij meer dan 200 kaarten en 300 wissels zonder duplicaten doorlopen', () => {
    state.cards = new Map();
    // Realistische grote set: 300 werkwoorden × 6 personen = 1800 kaarten.
    for (let v = 0; v < 300; v++) {
      for (let p = 1; p <= 6; p++) {
        const card = makeCard(v, p);
        state.cards.set(card.key, card);
      }
    }
    expect(state.cards.size).toBe(1800);

    const served = new Set<string>();
    for (let i = 0; i < 300; i++) {
      if (state.queue.length === 0) refillQueue();
      expect(state.queue.length).toBeLessThanOrEqual(QUEUE_REFILL_SIZE);
      const card = state.queue.shift()!;
      expect(new Set(state.queue.map((c) => c.key)).has(card.key)).toBe(false);
      expect(served.has(card.key)).toBe(false);
      served.add(card.key);
    }

    expect(served.size).toBe(300);
    expect(Number.isFinite(state.settings.queueRotation)).toBe(true);
  });

  it('varieert tijd en persoon in de eerste passage van nieuwe kaarten', () => {
    state.cards = new Map();
    const persons = [Person.Yo, Person.Tu, Person.El];
    for (let v = 0; v < 12; v += 1) {
      for (const tense of [TENSES[0], TENSES[1], TENSES[2]]) {
        for (const person of persons) {
          const card = makeCard(v, person);
          card.key = `${v + 1}:${tense.id}:${person}`;
          card.tense = tense;
          state.cards.set(card.key, card);
        }
      }
    }

    refillQueue();
    const firstPass = state.queue.slice(0, 12);

    // Eén kaart per werkwoord, maar wél een mix van tijden en personen.
    expect(new Set(firstPass.map((c) => c.verb.id)).size).toBe(12);
    expect(new Set(firstPass.map((c) => c.person)).size).toBe(3);
    expect(new Set(firstPass.map((c) => c.tense.id)).size).toBe(3);
  });

  it('houdt echt vervallen kaarten vóór nieuwe kaarten van hetzelfde werkwoord', () => {
    state.cards = new Map();
    const now = Date.now();
    const overdue = makeCard(0, Person.El);
    overdue.nextReview = now - 86_400_000;
    const fresh = makeCard(0, Person.Yo);
    fresh.nextReview = now + 86_400_000;
    state.cards.set(overdue.key, overdue);
    state.cards.set(fresh.key, fresh);

    refillQueue();

    expect(state.queue[0].key).toBe(overdue.key);
  });

  it('roteert hard/hardest over werkwoorden, met behoud van de ranking per werkwoord', () => {
    state.queueFilter = 'hardest';
    state.cards = new Map();
    // Meer dan QUEUE_REFILL_SIZE werkwoorden, anders is rotatie niet zichtbaar.
    for (let v = 0; v < 260; v++) {
      const card = makeCard(v, 1);
      state.cards.set(card.key, { ...card, totalCorrect: 1, totalIncorrect: 3 });
    }
    const veryWeak = makeCard(0, 2);
    state.cards.set(veryWeak.key, { ...veryWeak, totalCorrect: 0, totalIncorrect: 9 });

    refillQueue();
    // Binnen werkwoord 1 staat de zwakste kaart voorop.
    expect(state.queue[0].key).toBe(veryWeak.key);
    const firstVerb = state.queue[1].verb.id;
    const rotation = state.settings.queueRotation;

    state.queue = [];
    refillQueue();
    expect(state.queue[0].verb.id).not.toBe(firstVerb);
    expect(state.settings.queueRotation).not.toBe(rotation);
    expect(storage.persistSettings).not.toHaveBeenCalled();
  });

  it('sluit kaarten uit die al in de later-bucket zitten', () => {
    const later = state.cards.get('1:1:1')!;
    state.laterQueue = [later];
    refillQueue();
    expect(state.queue.some((c) => c.key === later.key)).toBe(false);
  });

  it('gebruikt een expliciete focus-selectie zwakste eerst', () => {
    const weak = state.cards.get('1:1:1')!;
    const middle = state.cards.get('2:1:1')!;
    const strong = state.cards.get('3:1:1')!;
    state.cards.set(weak.key, { ...weak, totalCorrect: 1, totalIncorrect: 5 });
    state.cards.set(middle.key, { ...middle, totalCorrect: 9, totalIncorrect: 1 });
    state.focusCardKeys = new Set([weak.key, middle.key, strong.key]);

    refillQueue();
    expect(state.queue.map((c) => c.key)).toEqual([weak.key, middle.key, strong.key]);
    expect(state.focusCardKeys).not.toBeNull();
  });

  it('houdt een focus-sessie intact over meerdere refills en zonder 200-kaartcap', () => {
    state.cards = new Map();
    const keys: string[] = [];
    for (let v = 0; v < 250; v++) {
      const card = makeCard(v, 1);
      state.cards.set(card.key, card);
      keys.push(card.key);
    }
    state.focusCardKeys = new Set(keys);

    refillQueue();
    expect(state.queue.map((c) => c.key)).toEqual(keys);

    state.queue = [];
    refillQueue();
    expect(state.queue.map((c) => c.key)).toEqual(keys);
    expect(state.focusCardKeys?.size).toBe(250);
  });

  it('vult geen kaarten opnieuw die al uit de focus-selectie zijn gevallen', () => {
    const answered = state.cards.get('1:1:1')!;
    const remaining = state.cards.get('2:1:1')!;
    state.focusCardKeys = new Set([answered.key, remaining.key]);
    state.focusCardKeys.delete(answered.key); // beoordeeld door gradeCurrent()

    refillQueue();
    expect(state.queue.map((c) => c.key)).toEqual([remaining.key]);
    expect(state.focusCardKeys?.has(answered.key)).toBe(false);
  });

  it('beeindigt de focus-selectie als er geen geselecteerde kaarten meer zijn', () => {
    const keys = ['1:1:1', '2:1:1', '3:1:1'];
    state.focusCardKeys = new Set(keys);
    refillQueue();
    expect(state.focusCardKeys).not.toBeNull();

    for (const key of keys) state.cards.delete(key);
    state.queue = [];
    refillQueue();
    expect(state.focusCardKeys).toBeNull();
    expect(state.queue).toHaveLength(QUEUE_REFILL_SIZE);
  });
});

describe('nextCard', () => {
  beforeEach(() => {
    localStorage.clear();
    state.settings = { ...DEFAULT_SETTINGS, practiceMode: 'reveal', autoBackupEnabled: false };
    state.settings.queueRotation = 0;
    state.queueFilter = 'all';
    state.session = null;
    state.queue = [];
    state.laterQueue = [];
    state.focusCardKeys = null;
    state.sinceLaterCard = 0;
    state.current = null;
    state.view = 'practice';
    state.cards = new Map();
    for (let v = 0; v < 20; v++) {
      const card = makeCard(v, 1);
      state.cards.set(card.key, card);
    }
  });

  it(`wisselt elke ${LATER_INTERLEAVE_EVERY} normale kaarten een later-kaart in`, () => {
    const normal = Array.from({ length: 8 }, (_, i) => state.cards.get(`${i + 4}:1:1`)!);
    const later = state.cards.get('1:1:1')!;
    state.queue = [...normal];
    state.laterQueue = [later];

    const served: string[] = [];
    for (let i = 0; i < 7; i++) {
      nextCard();
      served.push(state.current!.key);
    }

    expect(served.slice(0, LATER_INTERLEAVE_EVERY)).toEqual(
      normal.slice(0, LATER_INTERLEAVE_EVERY).map((c) => c.key)
    );
    expect(served[LATER_INTERLEAVE_EVERY]).toBe(later.key);
    expect(served[LATER_INTERLEAVE_EVERY + 1]).toBe(normal[LATER_INTERLEAVE_EVERY].key);
    expect(state.sinceLaterCard).toBe(1);
    expect(state.currentFromLater).toBe(false);
  });

  it('serveert later-kaarten direct als er geen normale kaarten beschikbaar zijn', () => {
    const later = state.cards.get('1:1:1')!;
    state.laterQueue = [later, state.cards.get('2:1:1')!];
    state.cards = new Map(state.laterQueue.map((card) => [card.key, card]));
    state.sinceLaterCard = 0;

    nextCard();
    expect(state.current?.key).toBe(later.key);
    expect(state.currentFromLater).toBe(true);
    expect(state.sinceLaterCard).toBe(0);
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
