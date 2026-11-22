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
 *
 * Geeft terug of er écht een pending kaartwissel was. De renderer gebruikt dat
 * om in de oefenview direct alsnog naar de volgende kaart te gaan: een render
 * binnen de animatie mag nooit een bevroren kaart achterlaten.
 */
export function cancelGradeTransition(): boolean {
  const timer = state.gradeTimer;
  state.gradeTimer = null;
  state.transition = 'idle';
  if (timer === null) return false;
  clearTimeout(timer);
  return true;
}

/**
 * Herstel een kaartwissel die door een render werd geannuleerd. Alleen in de
 * oefenview: als de gebruiker naar Instellingen ging, is annuleren juist de
 * bedoeling en mag er geen nieuwe kaart opduiken. Geeft aan of de herstelactie
 * is uitgevoerd.
 */
export function restoreCancelledGradeTransition(
  wasPending: boolean,
  onRestore: () => void
): boolean {
  if (!wasPending || state.view !== 'practice') return false;
  onRestore();
  return true;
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
