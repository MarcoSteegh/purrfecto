import { describe, it, expect } from 'vitest';
import { normalize, levenshtein } from './typing';
import { ACCENT_KEYS, accentFromKeyboard, insertAccent, shortcutFor } from './accents';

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
