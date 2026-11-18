import { describe, it, expect } from 'vitest';
import { normalize, levenshtein } from './typing';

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
