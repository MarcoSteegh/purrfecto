import { beforeEach, describe, expect, it, vi } from 'vitest';

const { speakEsMock } = vi.hoisted(() => ({ speakEsMock: vi.fn() }));
vi.mock('./audio', () => ({ speakEs: speakEsMock }));

import { speakRevealedAnswer } from './revealSpeech';
import { state } from './state';
import { TENSES } from './data';
import { Card, DEFAULT_SETTINGS, Person } from './types';

function card(): Card {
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
  };
}

describe('speakRevealedAnswer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.settings = { ...DEFAULT_SETTINGS, audioEnabled: true, autoSpeakOnReveal: true };
    state.current = card();
  });

  it('spreekt persoon en correcte vorm uit', () => {
    speakRevealedAnswer();

    expect(speakEsMock).toHaveBeenCalledExactlyOnceWith('él/ella habla');
  });

  it('zwijgt als de master-schakelaar Uitspraak uit staat', () => {
    state.settings.audioEnabled = false;

    speakRevealedAnswer();

    expect(speakEsMock).not.toHaveBeenCalled();
  });

  it('zwijgt als automatische uitspraak bij onthullen uit staat', () => {
    state.settings.autoSpeakOnReveal = false;

    speakRevealedAnswer();

    expect(speakEsMock).not.toHaveBeenCalled();
  });

  it('zwijgt zonder huidige kaart', () => {
    state.current = null;

    speakRevealedAnswer();

    expect(speakEsMock).not.toHaveBeenCalled();
  });
});
