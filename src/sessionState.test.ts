import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { localDateKey } from './insights';
import {
  resetStorageErrorHandler,
  resetStorageErrorReports,
  setStorageErrorHandler,
} from './storageErrors';
import { QUEUE_REFILL_SIZE } from './queue';
import { clearSessionState, restoreSessionState, saveSessionState } from './sessionState';
import { state } from './state';
import { TENSES } from './data';
import { Card, DEFAULT_SETTINGS, Person, Verb } from './types';

const SESSION_KEY = 'conjugato.sessionState';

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

function snapshot(): Record<string, unknown> {
  return JSON.parse(localStorage.getItem(SESSION_KEY)!) as Record<string, unknown>;
}

describe('herstelbare oefenstaat', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 2, 10));
    state.settings = { ...DEFAULT_SETTINGS };
    state.cards = new Map();
    for (let v = 0; v < 3; v++) {
      for (let p = 1; p <= 6; p++) {
        const card = makeCard(v, p);
        state.cards.set(card.key, card);
      }
    }
    state.queue = [];
    state.laterQueue = [];
    state.current = null;
    state.currentFromLater = false;
    state.revealed = false;
    state.typedAnswer = '';
    state.typingFeedback = 'none';
    state.session = null;
    state.showSummaryView = false;
    state.focusCardKeys = null;
    state.transition = 'idle';
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
    resetStorageErrorHandler();
    resetStorageErrorReports();
  });

  it('bewaart wachtrij, later-bucket, huidige kaart en sessietellers', () => {
    const first = state.cards.get('1:1:1')!;
    const second = state.cards.get('2:1:2')!;
    const current = state.cards.get('3:1:3')!;
    state.queue = [first, second];
    state.laterQueue = [state.cards.get('1:1:4')!];
    state.current = current;
    state.revealed = true;
    state.typedAnswer = 'habl';
    state.typingFeedback = 'close';
    state.session = {
      answered: 3,
      correct: 2,
      again: 1,
      hard: 1,
      good: 1,
      easy: 1,
      startedAt: Date.now(),
      activeMs: 0,
      goalExtensions: 1,
    };

    saveSessionState();
    expect(snapshot()).toMatchObject({
      version: 1,
      localDate: localDateKey(),
      queue: [first.key, second.key],
      laterQueue: ['1:1:4'],
      currentKey: current.key,
      revealed: true,
      typedAnswer: 'habl',
      typingFeedback: 'close',
    });

    state.queue = [];
    state.laterQueue = [];
    state.current = null;
    state.session = null;
    state.revealed = false;

    restoreSessionState();
    expect(state.queue.map((c) => c.key)).toEqual([first.key, second.key]);
    expect(state.laterQueue.map((c) => c.key)).toEqual(['1:1:4']);
    expect((state.current as Card | null)?.key).toBe(current.key);
    expect(state.revealed).toBe(true);
    expect(state.typedAnswer).toBe('habl');
    expect(state.typingFeedback).toBe('close');
    expect(state.session).toMatchObject({
      answered: 3,
      correct: 2,
      again: 1,
      goalExtensions: 1,
    });
  });

  it('bewaart en herstelt feedback over een verkeerde wijs', () => {
    state.current = state.cards.get('1:1:1')!;
    state.revealed = true;
    state.typedAnswer = 'habla';
    state.typingFeedback = 'wrongMood';

    saveSessionState();
    state.typingFeedback = 'none';
    restoreSessionState();

    expect(state.typingFeedback).toBe('wrongMood');
  });

  it('bewaart en herstelt de rotatiecursor zonder settings-write', () => {
    state.settings.queueRotation = 137;
    saveSessionState();
    expect(snapshot().queueRotation).toBe(137);

    state.settings.queueRotation = 0;
    restoreSessionState();
    expect(state.settings.queueRotation).toBe(137);
  });

  it('behoudt de settings-waarde als een oude snapshot de cursor mist', () => {
    state.settings.queueRotation = 42;
    saveSessionState();
    const raw = snapshot();
    delete raw.queueRotation;
    localStorage.setItem(SESSION_KEY, JSON.stringify(raw));

    // In een echte migratie staat de oude waarde nog in state.settings; met een
    // afwijkende sentinel zien we dat restore hem niet overschrijft.
    state.settings.queueRotation = 7;
    restoreSessionState();
    expect(state.settings.queueRotation).toBe(7);
  });

  it('bewaart de focus-selectie en de interleave-teller over een herladen', () => {
    state.focusCardKeys = new Set(['1:1:1', '2:1:2', 'bestaat-niet']);
    state.sinceLaterCard = 4;

    saveSessionState();
    expect(snapshot().focusCardKeys).toEqual(['1:1:1', '2:1:2', 'bestaat-niet']);
    expect(snapshot().sinceLaterCard).toBe(4);

    state.focusCardKeys = null;
    state.sinceLaterCard = 0;
    restoreSessionState();
    expect([...(state.focusCardKeys ?? [])]).toEqual(['1:1:1', '2:1:2']);
    expect(state.sinceLaterCard).toBe(4);
  });

  it('meldt een quota-fout bij het opslaan van de oefenstaat', () => {
    const handler = vi.fn();
    resetStorageErrorReports();
    setStorageErrorHandler(handler);
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });

    saveSessionState();

    expect(handler).toHaveBeenCalledWith(
      'Oefenstaat opslaan mislukt (quota?)',
      expect.any(Error),
      'localstorage'
    );
    setItem.mockRestore();
    resetStorageErrorHandler();
    resetStorageErrorReports();
  });

  it('behoudt extra doel-rondes na herladen', () => {
    state.settings.dailyGoal = 5;
    state.session = {
      answered: 5,
      correct: 4,
      again: 0,
      hard: 1,
      good: 3,
      easy: 1,
      startedAt: Date.now(),
      activeMs: 0,
      goalExtensions: 1,
    };
    state.showSummaryView = false;
    state.current = state.cards.get('1:1:1')!;
    saveSessionState();

    state.session = null;
    state.current = null;
    restoreSessionState();

    expect(state.session).toMatchObject({ answered: 5, goalExtensions: 1 });
    expect(state.showSummaryView).toBe(false); // doel is nu 10, niet 5

    state.session!.answered = 15; // doel 5 + top-up 10
    state.showSummaryView = true;
    saveSessionState();
    state.session = null;
    restoreSessionState();
    expect(state.showSummaryView).toBe(true);
  });

  it('negeert onbekende sleutels en duplicaten', () => {
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        version: 1,
        savedAt: Date.now(),
        localDate: localDateKey(),
        queue: ['1:1:1', '1:1:1', 'bestaat-niet', '2:1:2'],
        laterQueue: ['3:1:3', 'bestaat-niet'],
        currentKey: null,
        session: null,
      })
    );

    restoreSessionState();
    expect(state.queue.map((c) => c.key)).toEqual(['1:1:1', '2:1:2']);
    expect(state.laterQueue.map((c) => c.key)).toEqual(['3:1:3']);
  });

  it('verwijdert een corrupte snapshot', () => {
    localStorage.setItem(SESSION_KEY, '{geen-json');
    restoreSessionState();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();

    localStorage.setItem(SESSION_KEY, JSON.stringify({ version: 99, savedAt: Date.now() }));
    restoreSessionState();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('houdt de wachtrij maar start een nieuwe sessie op een andere dag', () => {
    const card = state.cards.get('1:1:1')!;
    state.queue = [card];
    state.laterQueue = [state.cards.get('2:1:2')!];
    state.current = state.cards.get('3:1:3')!;
    state.revealed = true;
    state.typedAnswer = 'habl';
    state.session = {
      answered: 5,
      correct: 4,
      again: 1,
      hard: 0,
      good: 2,
      easy: 2,
      startedAt: Date.now(),
      activeMs: 0,
      goalExtensions: 0,
    };
    saveSessionState();

    vi.setSystemTime(new Date(2026, 0, 3, 9));
    state.queue = [];
    state.laterQueue = [];
    state.current = null;
    state.session = null;
    restoreSessionState();

    expect(state.queue.map((c) => c.key)).toEqual([card.key]);
    expect(state.laterQueue).toHaveLength(1);
    expect(state.session).toBeNull();
    expect(state.revealed).toBe(false);
    expect(state.typedAnswer).toBe('');
  });

  it('bewaart geen huidige kaart tijdens een grade-transitie', () => {
    state.current = state.cards.get('1:1:1')!;
    state.queue = [state.cards.get('2:1:2')!];
    state.transition = 'grading';

    saveSessionState();
    state.current = null;
    state.queue = [];
    restoreSessionState();

    expect(state.current).toBeNull();
    expect(state.queue.map((c) => c.key)).toEqual(['2:1:2']);
  });

  it('blijft compact en volledig herstelbaar bij 300 kaarten en 320 antwoorden', () => {
    state.cards = new Map();
    for (let v = 0; v < 50; v++) {
      for (let p = 1; p <= 6; p++) {
        const card = makeCard(v, p);
        state.cards.set(card.key, card);
      }
    }
    const keys = [...state.cards.keys()];
    state.queue = keys.slice(0, QUEUE_REFILL_SIZE).map((key) => state.cards.get(key)!);
    state.laterQueue = keys.slice(200, 230).map((key) => state.cards.get(key)!);
    state.focusCardKeys = new Set(keys);
    state.session = {
      answered: 320,
      correct: 310,
      again: 10,
      hard: 20,
      good: 280,
      easy: 10,
      startedAt: Date.now(),
      activeMs: 0,
      goalExtensions: 2,
    };

    saveSessionState();

    const raw = localStorage.getItem(SESSION_KEY)!;
    // Alleen sleutels, geen kaartdata: ook een grote sessie past ruim in localStorage.
    expect(raw.length).toBeLessThan(100_000);
    expect(snapshot()).toMatchObject({
      queue: keys.slice(0, QUEUE_REFILL_SIZE),
      laterQueue: keys.slice(200, 230),
      focusCardKeys: keys,
      session: state.session,
    });

    state.queue = [];
    state.laterQueue = [];
    state.focusCardKeys = new Set<string>();
    state.session = null;

    restoreSessionState();
    expect(state.queue).toHaveLength(QUEUE_REFILL_SIZE);
    expect(state.laterQueue).toHaveLength(30);
    expect(state.focusCardKeys?.size).toBe(300);
    expect(state.session).toMatchObject({ answered: 320, goalExtensions: 2 });
  });

  it('clearSessionState verwijdert de opgeslagen oefenstaat', () => {
    saveSessionState();
    expect(localStorage.getItem(SESSION_KEY)).not.toBeNull();
    clearSessionState();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });
});
