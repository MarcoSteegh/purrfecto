import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  flushInsights,
  getDailyActivity,
  getInsights,
  localDateKey,
  markAppStart,
  markFirstCard,
  recordGradeActivity,
  recordSessionEnd,
  recordSessionStart,
  recordView,
  resetInsights,
} from './insights';
import {
  resetStorageErrorHandler,
  resetStorageErrorReports,
  setStorageErrorHandler,
} from './storageErrors';
import { Grade } from './types';

describe('lokale inzichten', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T10:00:00Z'));
    resetInsights();
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
    resetStorageErrorHandler();
    resetStorageErrorReports();
  });

  it('meldt een quota-fout bij het opslaan van inzichten', () => {
    const handler = vi.fn();
    resetStorageErrorReports();
    setStorageErrorHandler(handler);
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });

    recordView('practice');

    expect(handler).toHaveBeenCalledWith(
      'Lokale inzichten opslaan mislukt (quota?)',
      expect.any(Error),
      'localstorage'
    );
    setItem.mockRestore();
  });

  it('meet de tijd tot de eerste kaart slechts één keer per paginalading', () => {
    markAppStart();
    vi.setSystemTime(new Date('2026-01-01T10:00:01.250Z'));
    markFirstCard();
    expect(getInsights().timeToFirstCardMs).toBe(1250);

    vi.setSystemTime(new Date('2026-01-01T10:00:05Z'));
    markFirstCard();
    expect(getInsights().timeToFirstCardMs).toBe(1250);
  });

  it('telt view-bezoeken en geeft een kopie terug', () => {
    recordView('practice');
    recordView('stats');
    recordView('stats');

    const snapshot = getInsights();
    expect(snapshot.viewCounts).toMatchObject({
      practice: 1,
      settings: 0,
      stats: 2,
      tables: 0,
      about: 0,
    });

    snapshot.viewCounts.stats = 99;
    expect(getInsights().viewCounts.stats).toBe(2);
    expect(JSON.parse(localStorage.getItem('conjugato.insights')!).viewCounts.stats).toBe(2);
  });

  it('registreert één sessie-einde per sessie', () => {
    recordSessionStart();
    recordSessionEnd('practice', 7);
    recordSessionEnd('practice', 9);

    expect(getInsights()).toMatchObject({
      sessionsStarted: 1,
      sessionsEnded: 1,
      lastSessionEndedIn: 'practice',
      lastSessionAnswered: 7,
    });

    recordSessionStart();
    recordSessionEnd('stats', 2);
    expect(getInsights()).toMatchObject({
      sessionsStarted: 2,
      sessionsEnded: 2,
      lastSessionEndedIn: 'stats',
      lastSessionAnswered: 2,
    });
  });

  it('negeert een einde zonder sessie en wist alles bij reset', () => {
    recordSessionEnd('practice', 3);
    expect(getInsights().sessionsEnded).toBe(0);

    recordView('tables');
    recordSessionStart();
    resetInsights();

    expect(getInsights()).toMatchObject({
      timeToFirstCardMs: null,
      sessionsStarted: 0,
      sessionsEnded: 0,
      lastSessionEndedIn: null,
      lastSessionAnswered: 0,
      viewCounts: { practice: 0, settings: 0, stats: 0, tables: 0, about: 0 },
    });
  });

  it('telt beoordelingen per dag en vult lege dagen aan voor trends', () => {
    recordGradeActivity(Grade.Good);
    recordGradeActivity(Grade.Easy);
    recordGradeActivity(Grade.Hard);
    recordGradeActivity(Grade.Again);

    const days = getDailyActivity(3);
    expect(days).toHaveLength(3);
    expect(days[2].date).toBe(localDateKey());
    // Hard telt als juist (SM-2 slagingsgrade); alleen Again is fout.
    expect(days[2]).toMatchObject({ answered: 4, correct: 3, again: 1 });
    expect(days[0]).toMatchObject({ answered: 0, correct: 0, again: 0 });
  });

  it('buffert dagactiviteit tot flushInsights en bewaart maximaal 30 dagen', () => {
    recordGradeActivity(Grade.Good);
    expect(JSON.parse(localStorage.getItem('conjugato.insights')!).dailyActivity).toEqual({});

    flushInsights();
    expect(
      JSON.parse(localStorage.getItem('conjugato.insights')!).dailyActivity[localDateKey()]
    ).toMatchObject({ answered: 1, correct: 1 });

    for (let day = 0; day < 35; day++) {
      vi.setSystemTime(new Date(2026, 0, 2 + day, 10));
      recordGradeActivity(Grade.Good);
    }
    flushInsights();
    const stored = JSON.parse(localStorage.getItem('conjugato.insights')!);
    expect(Object.keys(stored.dailyActivity)).toHaveLength(30);
    expect(Object.keys(stored.dailyActivity)).not.toContain('2026-01-01');
    expect(Object.keys(stored.dailyActivity)).toContain('2026-02-05');
  });

  it('geeft een kopie van de dagactiviteit terug', () => {
    recordGradeActivity(Grade.Good);
    const snapshot = getInsights();
    snapshot.dailyActivity[localDateKey()].answered = 99;
    expect(getInsights().dailyActivity[localDateKey()].answered).toBe(1);
  });
});
