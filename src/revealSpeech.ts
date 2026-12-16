import { speakEs } from './audio';
import { state } from './state';
import { personEs } from './types';

/**
 * Spreek de correcte vorm van de huidige kaart uit zodra het antwoord wordt
 * onthuld. Eén gedeelde helper voor de reveal-knop, de sneltoetsen en het
 * indienen van een getypt/cloze-antwoord, zodat de instellingen en de
 * uitspraaktekst niet uit elkaar kunnen drijven.
 */
export function speakRevealedAnswer(): void {
  if (!state.settings.audioEnabled || !state.settings.autoSpeakOnReveal) return;
  if (!state.current) return;
  const subject =
    state.current.tense.mood === 'gerundio' ? 'gerundio' : personEs(state.current.person);
  speakEs(`${subject} ${state.current.form}`);
}
