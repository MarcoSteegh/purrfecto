import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  beginGradeTransition,
  cancelGradeTransition,
  GRADE_ANIMATION_MS,
  isGradeTransitionActive,
  restoreCancelledGradeTransition,
  scheduleGradeTransition,
} from './transition';
import { state } from './state';

describe('grade-transitie', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    state.settings = { ...state.settings, transitionMs: GRADE_ANIMATION_MS };
    state.gradeTimer = null;
    state.transition = 'idle';
    state.view = 'practice';
  });

  afterEach(() => {
    cancelGradeTransition();
    vi.useRealTimers();
  });

  it('meldt of er een pending kaartwissel was en voorkomt een oude timer', () => {
    beginGradeTransition();
    const onComplete = vi.fn();
    scheduleGradeTransition(onComplete);
    expect(isGradeTransitionActive()).toBe(true);

    expect(cancelGradeTransition()).toBe(true);
    expect(state.gradeTimer).toBeNull();
    expect(state.transition).toBe('idle');

    vi.advanceTimersByTime(GRADE_ANIMATION_MS);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('meldt geen pending wissel als er geen timer loopt', () => {
    expect(cancelGradeTransition()).toBe(false);
  });

  it('herstelt een geannuleerde wissel direct in de oefenview', () => {
    const onRestore = vi.fn();

    expect(restoreCancelledGradeTransition(true, onRestore)).toBe(true);
    expect(onRestore).toHaveBeenCalledTimes(1);
  });

  it('herstelt niet bij een render buiten de oefenview (bijv. Instellingen)', () => {
    state.view = 'settings';
    const onRestore = vi.fn();

    expect(restoreCancelledGradeTransition(true, onRestore)).toBe(false);
    expect(onRestore).not.toHaveBeenCalled();
  });

  it('herstelt niets als er geen wissel pending was', () => {
    const onRestore = vi.fn();

    expect(restoreCancelledGradeTransition(false, onRestore)).toBe(false);
    expect(onRestore).not.toHaveBeenCalled();
  });
});
