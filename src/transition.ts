import { state } from './state';

/** Duur van de feedback-animatie voordat de volgende kaart wordt getoond. */
export const GRADE_ANIMATION_MS = 220;

/** Markeer dat er een kaart wordt beoordeeld (dubbele klikken negeren). */
export function beginGradeTransition(): void {
  state.transition = 'grading';
}

export function isGradeTransitionActive(): boolean {
  return state.transition === 'grading';
}

/**
 * Annuleer een lopende transitie. `renderSafe()` roept dit aan bij elke
 * view-/state-wissel, zodat een timer van een oude kaart nooit alsnog
 * `nextCard()` afvuurt nadat de gebruiker bijvoorbeeld naar Instellingen ging.
 */
export function cancelGradeTransition(): void {
  if (state.gradeTimer !== null) {
    clearTimeout(state.gradeTimer);
    state.gradeTimer = null;
  }
  state.transition = 'idle';
}

/** Plan de kaartwissel na de feedback-animatie, met opruiming van de state. */
export function scheduleGradeTransition(onComplete: () => void): void {
  const delay = Number.isFinite(state.settings.transitionMs)
    ? state.settings.transitionMs
    : GRADE_ANIMATION_MS;
  state.gradeTimer = setTimeout(() => {
    state.gradeTimer = null;
    state.transition = 'idle';
    onComplete();
  }, delay);
}
