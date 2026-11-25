/** Pure selectie- en migratielogica voor de Spaanse uitspraakstem. */

import type { SpeechVoiceChoice } from './types';

export interface VoiceOption {
  name: string;
  lang: string;
}

const MAX_NAME_LENGTH = 200;
const MAX_LANG_LENGTH = 20;

export function voiceKey(voice: VoiceOption): string {
  return `${voice.name}::${voice.lang}`;
}

/** Español, in welke regionale variant de browser het ook aanbiedt. */
export function isSpanishVoice(voice: VoiceOption): boolean {
  return voice.lang.trim().toLowerCase().startsWith('es');
}

/**
 * Unieke Spaanse stemmen; `es-ES` eerst, daarna alfabetisch op taal en naam.
 * Browsers leveren soms meerdere identieke entries (ook na `voiceschanged`).
 */
export function spanishVoices<T extends VoiceOption>(voices: readonly T[]): T[] {
  const seen = new Set<string>();
  return voices
    .filter((voice) => isSpanishVoice(voice) && voice.name.trim() !== '')
    .filter((voice) => {
      const key = voiceKey(voice);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => {
      const exactA = a.lang.toLowerCase() === 'es-es' ? 0 : 1;
      const exactB = b.lang.toLowerCase() === 'es-es' ? 0 : 1;
      return exactA - exactB || a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name);
    });
}

/**
 * Resolve de opgeslagen keuze tegen de stemmen die de browser nú aanbiedt.
 * `auto` kiest de eerste es-ES-stem (in browservolgorde), anders de eerste
 * andere Spaanse stem. Een verdwenen stem — of géén Spaanse stem beschikbaar —
 * geeft `null`, zodat de app naar espeak-ng
 * teruggaat in plaats van Spaans door een Engelse/Nederlandse stem te laten
 * voorlezen.
 */
export function resolveVoice<T extends VoiceOption>(
  voices: readonly T[],
  choice: SpeechVoiceChoice
): T | null {
  if (choice.kind === 'fallback') return null;
  if (choice.kind === 'named') {
    return voices.find((voice) => voiceKey(voice) === voiceKey(choice)) ?? null;
  }
  return (
    voices.find((voice) => voice.lang.toLowerCase() === 'es-es') ??
    voices.find((voice) => isSpanishVoice(voice)) ??
    null
  );
}

/** Valideer opgeslagen/ingevoerde keuzes; corrupt of te lang wordt `auto`. */
export function normalizeVoiceChoice(value: unknown): SpeechVoiceChoice {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { kind: 'auto' };
  const choice = value as { kind?: unknown; name?: unknown; lang?: unknown };
  if (choice.kind === 'auto' || choice.kind === 'fallback') return { kind: choice.kind };
  if (
    choice.kind === 'named' &&
    typeof choice.name === 'string' &&
    typeof choice.lang === 'string'
  ) {
    const name = choice.name.trim();
    const lang = choice.lang.trim();
    if (
      name.length > 0 &&
      name.length <= MAX_NAME_LENGTH &&
      lang.length > 0 &&
      lang.length <= MAX_LANG_LENGTH &&
      isSpanishVoice({ name, lang })
    ) {
      return { kind: 'named', name, lang };
    }
  }
  return { kind: 'auto' };
}
