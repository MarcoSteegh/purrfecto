import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ACTIVE_IDLE_MS,
  ACTIVE_MAX_DELTA_MS,
  ACTIVE_TICK_MS,
  flushActiveTime,
  formatActiveTime,
  noteActivity,
  startActiveTracking,
  stopActiveTracking,
  syncActiveTracking,
} from './activeTime';
import { getInsights, localDateKey, resetInsights } from './insights';
import { state } from './state';

const START = new Date('2026-01-01T12:00:00Z').getTime();

function session() {
  if (!state.session) throw new Error('Geen sessie in de test');
  return state.session;
}

describe('actieve oefentijd', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
    localStorage.clear();
    resetInsights();
    state.view = 'practice';
    state.showSummaryView = false;
    state.session = {
      answered: 0,
      correct: 0,
      again: 0,
      hard: 0,
      good: 0,
      easy: 0,
      startedAt: START,
      activeMs: 0,
      goalExtensions: 0,
    };
  });

  afterEach(() => {
    stopActiveTracking();
    state.session = null;
    vi.useRealTimers();
  });

  it('telt pas vanaf de eerste interactie, niet vanaf het starten van de sessie', () => {
    startActiveTracking();

    vi.advanceTimersByTime(ACTIVE_TICK_MS * 2);
    expect(session().activeMs).toBe(0);

    noteActivity();
    vi.advanceTimersByTime(ACTIVE_TICK_MS);
    expect(session().activeMs).toBe(ACTIVE_TICK_MS);
  });

  it('stopt bij inactiviteit en telt de idle-periode niet mee', () => {
    startActiveTracking();
    noteActivity();

    vi.advanceTimersByTime(ACTIVE_IDLE_MS);
    expect(session().activeMs).toBe(ACTIVE_IDLE_MS);

    vi.advanceTimersByTime(ACTIVE_TICK_MS * 4);
    expect(session().activeMs).toBe(ACTIVE_IDLE_MS);
  });

  it('herstart de klok bij nieuwe interactie zonder de pauze mee te tellen', () => {
    startActiveTracking();
    noteActivity();
    vi.advanceTimersByTime(ACTIVE_IDLE_MS + 60_000);
    expect(session().activeMs).toBe(ACTIVE_IDLE_MS);

    noteActivity();
    vi.advanceTimersByTime(ACTIVE_TICK_MS);
    expect(session().activeMs).toBe(ACTIVE_IDLE_MS + ACTIVE_TICK_MS);
  });

  it('begrenst een enkele grote sprong (bijvoorbeeld na een wake-up)', () => {
    startActiveTracking();
    noteActivity();

    vi.setSystemTime(START + 10 * 60_000);
    flushActiveTime();

    expect(session().activeMs).toBe(ACTIVE_MAX_DELTA_MS);
  });

  it('telt niet verder nadat de meting is gestopt', () => {
    startActiveTracking();
    noteActivity();
    vi.advanceTimersByTime(ACTIVE_TICK_MS);
    const before = session().activeMs;

    stopActiveTracking();
    vi.advanceTimersByTime(60_000);

    expect(session().activeMs).toBe(before);
  });

  it('telt dezelfde actieve tijd ook bij voor de dagelijkse inzichten', () => {
    startActiveTracking();
    noteActivity();
    vi.advanceTimersByTime(ACTIVE_TICK_MS * 3);

    expect(getInsights().dailyActivity[localDateKey()].activeMs).toBe(ACTIVE_TICK_MS * 3);
  });

  it('stopt bij navigatie weg van de oefenview en herstart bij terugkeer', () => {
    startActiveTracking();
    noteActivity();
    vi.advanceTimersByTime(ACTIVE_TICK_MS);
    const before = session().activeMs;

    state.view = 'stats';
    syncActiveTracking();
    vi.advanceTimersByTime(60_000);
    expect(session().activeMs).toBe(before);

    state.view = 'practice';
    syncActiveTracking();
    noteActivity();
    vi.advanceTimersByTime(ACTIVE_TICK_MS);
    expect(session().activeMs).toBe(before + ACTIVE_TICK_MS);
  });

  it('toont seconden voor korte sessies en uren alleen bij meer dan een uur', () => {
    expect(formatActiveTime(0)).toBe('0 s');
    expect(formatActiveTime(45_000)).toBe('45 s');
    expect(formatActiveTime(60_000)).toBe('1 min');
    expect(formatActiveTime(89_000)).toBe('1 min');
    expect(formatActiveTime(90_000)).toBe('2 min');
    expect(formatActiveTime(3_600_000)).toBe('1 u 0 min');
    expect(formatActiveTime(3_660_000)).toBe('1 u 1 min');
  });
});
