import { state } from './state';
import { Grade } from './types';
import { nextCard } from './queue';
import { renderSafe } from './renderer';
import * as storage from './storage';
import { localDateKey, recordGradeActivity, recordSessionStart } from './insights';
import { isBlockedByRemoteChange } from './tabSync';
import { announce } from './liveRegion';
import { startActiveTracking, stopActiveTracking } from './activeTime';

export function startSession(): void {
  // Flush eventuele actieve tijd van een vorige sessie vóórdat we die vervangen.
  stopActiveTracking();
  state.session = {
    answered: 0,
    correct: 0,
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
    startedAt: Date.now(),
    activeMs: 0,
    goalExtensions: 0,
  };
  state.showSummaryView = false;
  recordSessionStart();
  startActiveTracking();
}

/**
 * Registreer een beoordeling. `Again` en herhalingen uit de later-bucket tellen
 * niet mee voor het dagdoel (`answered`), maar blijven wel zichtbaar in de
 * sessiecijfers (`again`) en de SR-update.
 */
export function recordGrade(grade: Grade, countsTowardGoal = grade !== Grade.Again): void {
  if (!state.session) startSession();
  if (countsTowardGoal) state.session!.answered += 1;
  // "Juist" = alles behalve Again (dus ook Hard), dezelfde definitie als de
  // kaarttotalen in SR en de dagelijkse activiteit. Hard is een slagingsgrade
  // (SM-2 q=3); de strengere "vlot juist"-maat is Good/Easy en blijft zichtbaar
  // via de afzonderlijke `good`- en `easy`-tellers.
  if (grade !== Grade.Again) state.session!.correct += 1;
  switch (grade) {
    case Grade.Again:
      state.session!.again += 1;
      break;
    case Grade.Hard:
      state.session!.hard += 1;
      break;
    case Grade.Good:
      state.session!.good += 1;
      break;
    case Grade.Easy:
      state.session!.easy += 1;
      break;
  }
  recordGradeActivity(grade);
  updateStreak();
}

/** Update de daily streak (niet-opdringerig — geen straf bij missen). */
function updateStreak(): void {
  const today = localDateKey();
  if (state.settings.lastPracticeDate === today) return; // al geteld vandaag

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = localDateKey(yesterdayDate);
  if (state.settings.lastPracticeDate === yesterday) {
    state.settings.currentStreak += 1;
  } else {
    state.settings.currentStreak = 1; // nieuwe streak (geen straf, gewoon opnieuw beginnen)
  }
  state.settings.lastPracticeDate = today;
  if (state.settings.currentStreak > state.settings.longestStreak) {
    state.settings.longestStreak = state.settings.currentStreak;
  }
  storage.saveSettings(state.settings);
}

export function showSummary(): void {
  // De samenvatting is een pauze: de laatste seconden tellen mee, daarna stopt de klok.
  stopActiveTracking();
  state.showSummaryView = true;
  renderSafe();
  const answered = state.session?.answered ?? 0;
  announce(`Dagdoel gehaald! 🎉 Sessie klaar. Je hebt ${answered} kaarten geoefend.`);
}

/**
 * Ga verder na de samenvatting zonder de sessietellers te wissen. Het dagdoel
 * wordt met één ronde verhoogd, anders zou `nextCard()` direct opnieuw de
 * samenvatting tonen.
 */
export function continueSession(): void {
  if (isBlockedByRemoteChange()) return;
  if (!state.session) {
    startSession();
  } else {
    state.session.goalExtensions += 1;
    state.showSummaryView = false;
    startActiveTracking();
  }
  nextCard();
}
