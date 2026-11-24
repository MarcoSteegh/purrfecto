/** Automatische uitspraak van de opdracht in de luistermodi. */

import { speakEs } from './audio';
import { state } from './state';
import { isListeningMode, personEs, type Card } from './types';

/** De tekst die we uitspreken én (met ondertiteling) tonen. Nooit het antwoord. */
export function cardPromptText(card: Card): string {
  const person = card.tense.mood === 'gerundio' ? 'gerundio' : personEs(card.person);
  return `${person} ${card.verb.infinitive}`;
}

/**
 * Alleen in `listen`/`dictate`. Cloze-modus laat de zin het antwoord bevatten;
 * die spreken we vóór het onthullen niet uit.
 */
export function isListeningPromptActive(): boolean {
  const current = state.current;
  if (!current || !isListeningMode(state.settings.practiceMode)) return false;
  if (state.settings.clozeMode && current.sentence_es && current.cloze_answer) return false;
  return true;
}

/**
 * Spreek de huidige opdracht uit bij een nieuwe kaart. `force` wordt gebruikt
 * door de herhaalknop: die blijft werken als de globale uitspraak uit staat.
 */
export function speakCardPrompt(force = false): void {
  if (!isListeningPromptActive() || !state.current) return;
  if (!force && !state.settings.audioEnabled) return;
  speakEs(cardPromptText(state.current));
}
