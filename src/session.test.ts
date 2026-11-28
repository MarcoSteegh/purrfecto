import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Renderen is in deze unit-tests niet nodig; voorkom DOM-afhankelijkheid via renderer/events.
vi.mock('./renderer', () => ({ renderSafe: vi.fn(), renderPracticeCardSafe: vi.fn() }));
vi.mock('./liveRegion', () => ({ announce: vi.fn() }));

import { announce } from './liveRegion';
import { dailyGoalTarget, sessionAccuracyPercent, state } from './state';
import { continueSession, recordGrade, showSummary, startSession } from './session';
import { gradeCurrent } from './queue';
import { cancelGradeTransition, GRADE_ANIMATION_MS } from './transition';
import { TENSES } from './data';
import { getInsights, localDateKey, resetInsights } from './insights';
import { stopActiveTracking } from './activeTime';
import { Card, DEFAULT_SETTINGS, Grade, Person } from './types';

afterEach(() => stopActiveTracking());

function makeCard(overrides: Partial<Card> = {}): Card {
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
    ...overrides,
  };
}

describe('recordGrade', () => {
  beforeEach(() => {
    localStorage.clear();
    resetInsights();
    state.session = null;
    state.settings = { ...DEFAULT_SETTINGS, dailyGoal: 100, autoBackupEnabled: false };
    state.cards = new Map();
    state.queue = [];
    state.laterQueue = [];
    state.currentFromLater = false;
    state.current = null;
  });

  it('starts a session when none exists and counts everything except Again as correct', () => {
    recordGrade(Grade.Good);
    recordGrade(Grade.Easy);
    recordGrade(Grade.Again);
    recordGrade(Grade.Hard);

    expect(state.session).toMatchObject({
      // Again telt niet mee voor het dagdoel, maar blijft zichtbaar als `again`.
      answered: 3,
      // Hard is een slagingsgrade (SM-2 q=3): wél juist, maar niet "vlot".
      correct: 3,
      good: 1,
      easy: 1,
      again: 1,
      hard: 1,
    });

    // trends tellen alle beoordelingen, ook Again; de dagdoel-teller doet dat niet
    // en gebruikt dezelfde "juist"-definitie als de sessietellers.
    expect(getInsights().dailyActivity[localDateKey()]).toMatchObject({
      answered: 4,
      correct: 3,
      again: 1,
      sessions: 1,
    });
  });

  it('telt 300+ antwoorden exact zonder het doel ongemerkt te verhogen', () => {
    state.settings.dailyGoal = 300;
    state.showSummaryView = false;

    for (let i = 0; i < 320; i++) recordGrade(Grade.Good);
    // Herhalingen uit de later-bucket tellen niet voor het dagdoel, maar wel
    // voor de totale activiteit en de again-teller.
    for (let i = 0; i < 40; i++) recordGrade(Grade.Again, false);

    expect(state.session).toMatchObject({
      answered: 320,
      correct: 320,
      good: 320,
      again: 40,
      goalExtensions: 0,
    });
    expect(getInsights().dailyActivity[localDateKey()]).toMatchObject({
      answered: 360,
      correct: 320,
      again: 40,
    });
    expect(dailyGoalTarget()).toBe(300);
    expect(state.showSummaryView).toBe(false);
  });
});

describe('showSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.session = {
      answered: 5,
      correct: 5,
      again: 0,
      hard: 0,
      good: 5,
      easy: 0,
      startedAt: Date.now(),
      activeMs: 0,
      goalExtensions: 0,
    };
    state.showSummaryView = false;
  });

  it('kondigt het bereikte dagdoel aan via de permanente live region', () => {
    showSummary();

    expect(state.showSummaryView).toBe(true);
    expect(announce).toHaveBeenCalledWith(
      'Dagdoel gehaald! 🎉 Sessie klaar. Je hebt 5 kaarten geoefend.'
    );
  });
});

describe('continueSession', () => {
  beforeEach(() => {
    localStorage.clear();
    resetInsights();
    state.session = null;
    state.settings = { ...DEFAULT_SETTINGS, dailyGoal: 5, autoBackupEnabled: false };
    state.cards = new Map();
    state.queue = [];
    state.laterQueue = [];
    state.current = null;
    state.currentFromLater = false;
    state.view = 'practice';
    state.showSummaryView = true;
  });

  it('behoudt de tellers en verhoogt het doel met één ronde', () => {
    startSession();
    recordGrade(Grade.Good);
    recordGrade(Grade.Good);
    state.session = { ...state.session!, answered: 5, correct: 4 };
    expect(dailyGoalTarget()).toBe(5);

    continueSession();

    expect(state.session).toMatchObject({
      answered: 5,
      correct: 4,
      good: 2,
      goalExtensions: 1,
    });
    expect(state.showSummaryView).toBe(false);
    expect(dailyGoalTarget()).toBe(15); // 5 + één vaste top-up van 10
  });

  it('houdt de top-up kort bij een hoog dagdoel', () => {
    state.settings.dailyGoal = 300;
    state.session = {
      answered: 300,
      correct: 300,
      again: 0,
      hard: 0,
      good: 300,
      easy: 0,
      startedAt: Date.now(),
      activeMs: 0,
      goalExtensions: 2,
    };
    expect(dailyGoalTarget()).toBe(320);

    continueSession();

    expect(state.session.goalExtensions).toBe(3);
    expect(dailyGoalTarget()).toBe(330); // geen 300 × 4 = 1200
  });

  it('groeit het doel lineair bij tientallen keren Verder oefenen', () => {
    state.settings.dailyGoal = 300;
    state.session = {
      answered: 300,
      correct: 300,
      again: 0,
      hard: 0,
      good: 300,
      easy: 0,
      startedAt: Date.now(),
      activeMs: 0,
      goalExtensions: 0,
    };

    for (let i = 0; i < 25; i++) continueSession();

    expect(state.session!.goalExtensions).toBe(25);
    expect(dailyGoalTarget()).toBe(550); // 300 + 25 × 10, geen vermenigvuldiging
    expect(state.session!.answered).toBe(300); // tellers blijven behouden
    expect(state.showSummaryView).toBe(false);
  });

  it('start alsnog een sessie als er geen tellers zijn', () => {
    continueSession();
    expect(state.session).toMatchObject({ answered: 0, goalExtensions: 0 });
    expect(state.showSummaryView).toBe(false);
  });
});

describe('gradeCurrent', () => {
  beforeEach(() => {
    localStorage.clear();
    resetInsights();
    state.session = null;
    state.settings = {
      ...DEFAULT_SETTINGS,
      dailyGoal: 100,
      autoBackupEnabled: false,
      practiceMode: 'reveal',
    };
    state.cards = new Map();
    state.queue = [];
    state.laterQueue = [];
    state.currentFromLater = false;
    state.current = null;
    state.focusCardKeys = null;
    state.view = 'practice';
    state.showSummaryView = false;
    state.queueFilter = 'due';
    state.app = {
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {},
      innerHTML: '',
    } as unknown as HTMLElement;
    state.transition = 'idle';
    state.gradeTimer = null;
  });

  afterEach(() => {
    vi.useRealTimers();
    state.transition = 'idle';
    state.gradeTimer = null;
  });

  /** Simuleer een gerenderde kaart, zodat gradeCurrent de animatiepad gebruikt. */
  function withCardElement(): string[] {
    const classes: string[] = [];
    state.app = {
      querySelector: (selector: string) =>
        selector === '.card' ? { classList: { add: (cls: string) => classes.push(cls) } } : null,
      querySelectorAll: () => [],
      addEventListener: () => {},
      innerHTML: '',
    } as unknown as HTMLElement;
    return classes;
  }

  it('zet een Again-kaart in de later-bucket zonder het dagdoel te tellen', async () => {
    const card = makeCard();
    state.cards.set(card.key, card);
    state.current = card; // kaart is al uit de queue gepopt, zoals in de echte app

    await gradeCurrent(Grade.Again);

    expect(state.session!.answered).toBe(0);
    expect(state.session!.again).toBe(1);
    expect(state.session!.correct).toBe(0);
    // Geen normale wachtrij meer → de later-kaart wordt direct weer aangeboden.
    expect(state.current?.key).toBe(card.key);
    expect(state.currentFromLater).toBe(true);
    expect(state.cards.get(card.key)!.nextReview).toBeLessThanOrEqual(Date.now());
  });

  it('telt een herhaling uit de later-bucket niet mee voor het dagdoel', async () => {
    const card = makeCard();
    state.cards.set(card.key, card);
    state.current = card;
    state.currentFromLater = true;

    await gradeCurrent(Grade.Good);

    expect(state.session!.answered).toBe(0);
    expect(state.session!.good).toBe(1);
    expect(state.laterQueue.length).toBe(0);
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

  it('herhaalt een enkele focuskaart niet na een goede beoordeling', async () => {
    const card = makeCard();
    state.cards.set(card.key, card);
    state.focusCardKeys = new Set([card.key]);
    state.current = card; // kaart is al uit de queue gepopt, zoals in de echte app

    await gradeCurrent(Grade.Good);

    expect(state.focusCardKeys).toBeNull();
    expect(state.current?.key).not.toBe(card.key);
    expect(state.queue.map((c) => c.key)).not.toContain(card.key);
    expect(state.laterQueue).toHaveLength(0);
    expect(JSON.parse(localStorage.getItem('conjugato.sessionState')!).focusCardKeys).toBeNull();
  });

  it('verwijdert alleen de beoordeelde kaart uit een grotere focus-selectie', async () => {
    const first = makeCard();
    const second = makeCard({ key: '1:1:2', person: Person.Tu });
    state.cards.set(first.key, first);
    state.cards.set(second.key, second);
    state.focusCardKeys = new Set([first.key, second.key]);
    state.current = first;
    state.queue = [second];

    await gradeCurrent(Grade.Good);

    expect([...(state.focusCardKeys ?? [])]).toEqual([second.key]);
    expect(state.current?.key).toBe(second.key);
  });

  it('houdt een Again-kaart in de later-bucket maar niet meer in de focus-selectie', async () => {
    const card = makeCard();
    state.cards.set(card.key, card);
    state.focusCardKeys = new Set([card.key]);
    state.current = card;

    await gradeCurrent(Grade.Again);

    expect(state.focusCardKeys).toBeNull();
    expect(state.current?.key).toBe(card.key);
    expect(state.currentFromLater).toBe(true);
  });

  it('blokkeert een tweede grade zolang de transitie loopt', async () => {
    vi.useFakeTimers();
    const card = makeCard();
    state.cards.set(card.key, card);
    state.current = card;
    const classes = withCardElement();

    await gradeCurrent(Grade.Good);
    expect(state.transition).toBe('grading');
    expect(classes).toEqual(['flash-ok']);
    expect(state.session!.answered).toBe(1);

    // Dubbele klik/time-out mag niets extra doen.
    await gradeCurrent(Grade.Good);
    expect(state.session!.answered).toBe(1);

    vi.advanceTimersByTime(GRADE_ANIMATION_MS);
    expect(state.transition).toBe('idle');
    expect(state.gradeTimer).toBeNull();
    expect(state.current).toBeNull();
  });

  it('annuleert de kaartwissel bij een view-wissel tijdens de animatie', async () => {
    vi.useFakeTimers();
    const card = makeCard();
    const next = makeCard({ key: '1:1:2' });
    state.cards.set(card.key, card);
    state.cards.set(next.key, next);
    state.current = card;
    state.queue = [next];
    withCardElement();

    await gradeCurrent(Grade.Good);
    expect(state.transition).toBe('grading');

    // renderSafe() doet dit in de echte app bij elke view-/state-wissel.
    state.view = 'settings';
    expect(cancelGradeTransition()).toBe(true);

    vi.advanceTimersByTime(GRADE_ANIMATION_MS);
    // De beoordeelde kaart blijft weg, ook al is de kaartwissel geannuleerd.
    expect(state.current).toBeNull();
    expect(state.queue.map((c) => c.key)).toEqual([next.key]);
    expect(JSON.parse(localStorage.getItem('conjugato.sessionState')!).currentKey).toBeNull();
    expect(state.transition).toBe('idle');
    expect(state.gradeTimer).toBeNull();
  });
});

describe('sessionAccuracyPercent', () => {
  it('rekent over alle beoordelingen, ook geslaagde herhalingen uit de later-bucket', () => {
    // 10 doelkaarten goed + 5 keer Again + 1 later-herhaling goed:
    // answered = 10, correct = 11, again = 5. Vroeger: 11/10 = 110%.
    expect(sessionAccuracyPercent(11, 5)).toBe(69);
  });

  it('komt nooit boven 100% en geeft 0% bij geen antwoorden', () => {
    expect(sessionAccuracyPercent(11, 5)).toBeLessThanOrEqual(100);
    expect(sessionAccuracyPercent(10, 0)).toBe(100);
    expect(sessionAccuracyPercent(0, 5)).toBe(0);
    expect(sessionAccuracyPercent(0, 0)).toBe(0);
  });
});
