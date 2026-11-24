import { beforeEach, describe, expect, it, vi } from 'vitest';

const { speakEsMock } = vi.hoisted(() => ({ speakEsMock: vi.fn() }));
vi.mock('./audio', () => ({ speakEs: speakEsMock }));

import { cardPromptText, isListeningPromptActive, speakCardPrompt } from './listenSpeech';
import { state } from './state';
import { TENSES } from './data';
import { Card, DEFAULT_SETTINGS, Person, type PracticeMode } from './types';

function card(overrides: Partial<Card> = {}): Card {
  return {
    key: '1:1:3',
    verb: {
      id: 1,
      infinitive: 'hablar',
      translation_nl: 'spreken',
      group: 1,
      irregularity_type: null,
      frequency_rank: 1,
      is_pro: false,
    },
    tense: TENSES[0],
    person: Person.El,
    form: 'habla',
    explanation: '',
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lastReviewed: null,
    nextReview: 0,
    totalCorrect: 0,
    totalIncorrect: 0,
    streakCorrect: 0,
    ...overrides,
  };
}

function setMode(mode: PracticeMode): void {
  state.settings = { ...DEFAULT_SETTINGS, practiceMode: mode, audioEnabled: true };
}

describe('luisteropdracht', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.current = card();
    state.settings = { ...DEFAULT_SETTINGS };
  });

  it('spreekt persoon + infinitief uit, of "gerundio" bij het gerundium', () => {
    expect(cardPromptText(card())).toBe('él/ella hablar');
    const gerundio = TENSES.find((t) => t.mood === 'gerundio');
    expect(cardPromptText(card({ tense: gerundio ?? TENSES[0] }))).toBe('gerundio hablar');
  });

  it('is alleen actief in de luistermodi en niet bij een clozekaart met antwoord', () => {
    setMode('listen');
    expect(isListeningPromptActive()).toBe(true);
    setMode('dictate');
    expect(isListeningPromptActive()).toBe(true);
    setMode('type');
    expect(isListeningPromptActive()).toBe(false);
    setMode('reveal');
    expect(isListeningPromptActive()).toBe(false);

    setMode('listen');
    state.settings.clozeMode = true;
    state.current = card({ sentence_es: 'Cuando ___ ayer.', cloze_answer: 'hablé' });
    expect(isListeningPromptActive()).toBe(false);
    state.current = card();
    expect(isListeningPromptActive()).toBe(true);
  });

  it('spreekt de opdracht automatisch uit in beide luistermodi', () => {
    for (const mode of ['listen', 'dictate'] as const) {
      vi.clearAllMocks();
      setMode(mode);
      speakCardPrompt();
      expect(speakEsMock).toHaveBeenCalledExactlyOnceWith('él/ella hablar');
    }
  });

  it('zwijgt in type/reveal, zonder kaart of met Uitspraak uit', () => {
    setMode('type');
    speakCardPrompt();
    expect(speakEsMock).not.toHaveBeenCalled();

    setMode('listen');
    state.settings.audioEnabled = false;
    speakCardPrompt();
    expect(speakEsMock).not.toHaveBeenCalled();

    state.settings.audioEnabled = true;
    state.current = null;
    speakCardPrompt();
    expect(speakEsMock).not.toHaveBeenCalled();
  });

  it('laat de herhaalknop ook bij Uitspraak uit horen, maar niet buiten luistermodi', () => {
    setMode('dictate');
    state.settings.audioEnabled = false;
    speakCardPrompt(true);
    expect(speakEsMock).toHaveBeenCalledExactlyOnceWith('él/ella hablar');

    vi.clearAllMocks();
    setMode('type');
    speakCardPrompt(true);
    expect(speakEsMock).not.toHaveBeenCalled();
  });
});
