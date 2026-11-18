import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  getInsights,
  markAppStart,
  markFirstCard,
  recordSessionEnd,
  recordSessionStart,
  recordView,
  resetInsights,
} from './insights';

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
});
