import { describe, it, expect, vi, beforeEach } from 'vitest';
import { normalize, levenshtein, isWrongMood, submitTyped, submitCloze } from './typing';
import { ACCENT_KEYS, accentFromKeyboard, insertAccent, shortcutFor } from './accents';
import { state } from './state';
import { TENSES } from './data';
import { Card, Person, Verb } from './types';

const { announceMock, speakRevealedAnswerMock } = vi.hoisted(() => ({
  announceMock: vi.fn(),
  speakRevealedAnswerMock: vi.fn(),
}));
vi.mock('./renderer', () => ({ renderPracticeCardSafe: vi.fn() }));
vi.mock('./liveRegion', () => ({ announce: announceMock }));
vi.mock('./revealSpeech', () => ({ speakRevealedAnswer: speakRevealedAnswerMock }));

function keyEvent(
  key: string,
  mods: Partial<{ altKey: boolean; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }> = {}
) {
  return {
    key,
    altKey: mods.altKey ?? false,
    shiftKey: mods.shiftKey ?? false,
    ctrlKey: mods.ctrlKey ?? false,
    metaKey: mods.metaKey ?? false,
  };
}

describe('accent-sneltoetsen', () => {
  it('mapt elke Alt-combinatie op het juiste teken', () => {
    for (const accent of ACCENT_KEYS) {
      expect(
        accentFromKeyboard(keyEvent(accent.key, { altKey: true, shiftKey: accent.shift }))
      ).toBe(accent.char);
      expect(shortcutFor(accent.char)).toBe(accent.shortcut);
    }
  });

  it('laat gewoon typen en AltGr-combinaties met rust', () => {
    expect(accentFromKeyboard(keyEvent('a'))).toBeNull();
    expect(accentFromKeyboard(keyEvent('a', { altKey: true, shiftKey: true }))).toBeNull();
    expect(accentFromKeyboard(keyEvent('a', { altKey: true, ctrlKey: true }))).toBeNull();
    expect(accentFromKeyboard(keyEvent('e', { altKey: true, metaKey: true }))).toBeNull();
    expect(accentFromKeyboard(keyEvent('u', { altKey: true }))).toBe('ú');
    expect(accentFromKeyboard(keyEvent('U', { altKey: true, shiftKey: true }))).toBe('ü');
    expect(accentFromKeyboard(keyEvent('?', { altKey: true, shiftKey: true }))).toBe('¿');
    expect(accentFromKeyboard(keyEvent('/', { altKey: true, shiftKey: true }))).toBe('¿');
    expect(accentFromKeyboard(keyEvent('!', { altKey: true, shiftKey: true }))).toBe('¡');
    expect(accentFromKeyboard(keyEvent('1', { altKey: true, shiftKey: true }))).toBe('¡');
  });

  it('voegt een accent in op de caret en vervangt een selectie', () => {
    expect(insertAccent('hab', 3, 3, 'é')).toEqual({ value: 'habé', caret: 4 });
    expect(insertAccent('hablar', 3, 5, 'í')).toEqual({ value: 'habír', caret: 4 });
    expect(insertAccent('año', 99, 99, '¡')).toEqual({ value: 'año¡', caret: 4 });
    expect(insertAccent('hola', -5, -5, '¿')).toEqual({ value: '¿hola', caret: 1 });
  });
});

describe('normalize', () => {
  it('lowercases and trims', () => {
    expect(normalize('  HABLO  ')).toBe('hablo');
  });

  it('removes Spanish accents but keeps ü and ñ as distinct letters', () => {
    expect(normalize('áéíóú')).toBe('aeiou');
    expect(normalize('pienso')).toBe('pienso');
    expect(normalize('puedo')).toBe('puedo');
    expect(normalize('dormir')).toBe('dormir');

    //Regressie: ü en ñ zijn letters, geen accenten.
    expect(normalize('vergüenza')).toBe('vergüenza');
    expect(normalize('verguenza')).toBe('verguenza');
    expect(normalize('año')).toBe('año');
    expect(normalize('ano')).toBe('ano');
    expect(normalize('vergüenza')).not.toBe(normalize('verguenza'));
    expect(normalize('año')).not.toBe(normalize('ano'));
  });

  it('behandelt een los (decomposed) accent hetzelfde als de samengestelde vorm', () => {
    expect(normalize('a\u0301e\u0301i\u0301o\u0301u\u0301')).toBe('aeiou');
    expect(normalize('a\u0301')).toBe(normalize('á'));
    expect(normalize('e\u0301')).toBe(normalize('é'));
  });

  it('vouwt grave accenten en hoofdletters, ook decomposed', () => {
    expect(normalize('ÁÉÍÓÚ')).toBe('aeiou');
    expect(normalize('àèìòù')).toBe('aeiou');
    expect(normalize('A\u0300E\u0300I\u0300O\u0300U\u0300')).toBe('aeiou');
  });

  it('behoudt ü en ñ ook als die decomposed worden aangeleverd', () => {
    expect(normalize('u\u0308')).toBe('ü');
    expect(normalize('n\u0303')).toBe('ñ');
    expect(normalize('u\u0308')).not.toBe(normalize('u'));
    expect(normalize('n\u0303')).not.toBe(normalize('n'));
    expect(normalize('U\u0308')).toBe('ü');
    expect(normalize('N\u0303')).toBe('ñ');
  });

  it('collapses whitespace', () => {
    expect(normalize('hola   mundo')).toBe('hola mundo');
  });
});

describe('levenshtein', () => {
  it('identical strings have distance 0', () => {
    expect(levenshtein('hablo', 'hablo')).toBe(0);
    expect(levenshtein('', '')).toBe(0);
  });

  it('one substitution = 1', () => {
    expect(levenshtein('hablo', 'hablp')).toBe(1);
  });

  it('one insertion = 1', () => {
    expect(levenshtein('habl', 'hablo')).toBe(1);
    expect(levenshtein('hablo', 'habl')).toBe(1);
  });

  it('one deletion = 1', () => {
    expect(levenshtein('hablo', 'hallo')).toBe(1);
  });

  it('completely different strings', () => {
    expect(levenshtein('abc', 'xyz')).toBe(3);
  });

  it('empty vs non-empty = length of non-empty', () => {
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('abc', '')).toBe(3);
  });
});

const hablar: Verb = {
  id: 1,
  infinitive: 'hablar',
  translation_nl: 'spreken',
  group: 1,
  irregularity_type: null,
  frequency_rank: 1,
  is_pro: false,
};

function tenseOf(mood: string, nameEs: string) {
  const tense = TENSES.find((t) => t.mood === mood && t.name_es === nameEs);
  if (!tense) throw new Error(`Tijd niet gevonden: ${mood} ${nameEs}`);
  return tense;
}

function cardOf(mood: string, nameEs: string, form: string): Card {
  return {
    key: `1:${nameEs}:${Person.El}`,
    verb: hablar,
    tense: tenseOf(mood, nameEs),
    person: Person.El,
    form,
    explanation: 'test',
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

describe('feedback bij verkeerde wijs', () => {
  let typedInput: string;

  beforeEach(() => {
    vi.clearAllMocks();
    typedInput = '';
    state.app = {
      querySelector: () => ({ value: typedInput }),
      querySelectorAll: () => [],
    } as unknown as HTMLElement;
    state.current = null;
    state.typedAnswer = '';
    state.typingFeedback = 'none';
    state.revealed = false;
  });

  it('herkent habla als indicatief van het verwachte hable', () => {
    const card = cardOf('subjuntivo', 'Presente', 'hable');

    expect(isWrongMood(card, 'habla')).toBe(true);
  });

  it('herkent hable als subjuntivo van het verwachte habla', () => {
    const card = cardOf('indicativo', 'Presente', 'habla');

    expect(isWrongMood(card, 'hable')).toBe(true);
  });

  it('herkent de verkeerde wijs ook in het imperfecto', () => {
    const card = cardOf('subjuntivo', 'Pretérito imperfecto ra', 'hablara');

    expect(isWrongMood(card, 'hablaba')).toBe(true);
  });

  it('normaliseert rauwe invoer: hoofdletters en omringende spaties', () => {
    const card = cardOf('subjuntivo', 'Presente', 'hable');

    expect(isWrongMood(card, 'HABLA')).toBe(true);
    expect(isWrongMood(card, '  habla  ')).toBe(true);
  });

  it('herkent een decomposed accent in het getypte antwoord', () => {
    const estar: Verb = { ...hablar, id: 2, infinitive: 'estar' };
    const card = { ...cardOf('subjuntivo', 'Presente', 'esté'), verb: estar };

    // Tegenhanger van subjuntivo 'esté' is indicatief 'está'.
    expect(isWrongMood(card, 'está')).toBe(true);
    expect(isWrongMood(card, 'esta')).toBe(true);
    expect(isWrongMood(card, 'esta\u0301')).toBe(true);
  });

  it('laat een gewone typfout als "bijna" of "fout" staan', () => {
    const card = cardOf('subjuntivo', 'Presente', 'hable');

    expect(isWrongMood(card, 'hable')).toBe(false);
    expect(isWrongMood(card, 'hablex')).toBe(false);
    expect(isWrongMood(card, 'perro')).toBe(false);
  });

  it('geeft wrongMood bij submitTyped en kondigt dat aan', () => {
    state.current = cardOf('subjuntivo', 'Presente', 'hable');
    typedInput = 'habla';

    submitTyped();

    expect(state.typingFeedback).toBe('wrongMood');
    expect(announceMock).toHaveBeenCalledWith(
      'Verkeerde wijs. Jij typte: "habla". Juist is: hable.'
    );
  });

  it('geeft wrongMood bij submitCloze', () => {
    state.current = cardOf('subjuntivo', 'Presente', 'hable');
    typedInput = 'habla';

    submitCloze();

    expect(state.typingFeedback).toBe('wrongMood');
  });

  it('geeft close bij een typfout die geen wissel van wijs is', () => {
    state.current = cardOf('subjuntivo', 'Presente', 'hable');
    typedInput = 'hablex';

    submitTyped();

    expect(state.typingFeedback).toBe('close');
  });
});

describe('automatische uitspraak bij onthullen', () => {
  let typedInput: string;

  beforeEach(() => {
    vi.clearAllMocks();
    typedInput = '';
    state.app = {
      querySelector: () => ({ value: typedInput }),
      querySelectorAll: () => [],
    } as unknown as HTMLElement;
    state.current = null;
    state.typedAnswer = '';
    state.typingFeedback = 'none';
    state.revealed = false;
  });

  it('spreekt uit na een correct getypt antwoord', () => {
    state.current = cardOf('indicativo', 'Presente', 'habla');
    typedInput = 'habla';

    submitTyped();

    expect(speakRevealedAnswerMock).toHaveBeenCalledOnce();
  });

  it('spreekt uit na een fout getypt antwoord', () => {
    state.current = cardOf('indicativo', 'Presente', 'habla');
    typedInput = 'hablo';

    submitTyped();

    expect(speakRevealedAnswerMock).toHaveBeenCalledOnce();
  });

  it('spreekt ook uit na een correct cloze-antwoord', () => {
    state.current = cardOf('indicativo', 'Presente', 'habla');
    typedInput = 'habla';

    submitCloze();

    expect(speakRevealedAnswerMock).toHaveBeenCalledOnce();
  });

  it('spreekt uit na een fout cloze-antwoord', () => {
    state.current = cardOf('indicativo', 'Presente', 'habla');
    typedInput = 'hablo';

    submitCloze();

    expect(speakRevealedAnswerMock).toHaveBeenCalledOnce();
  });
});
