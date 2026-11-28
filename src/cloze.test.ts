import { describe, it, expect } from 'vitest';
import { clozeSentence } from './cloze';

/** De vorige implementatie, als orakel voor gelijk gedrag. */
function legacyCloze(sentence: string, answer: string): string {
  if (!answer) return sentence;
  const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?<![\\p{L}\\d])(${escapeRegExp(answer)})(?![\\p{L}\\d])`, 'iu');
  return re.test(sentence) ? sentence.replace(re, '____') : sentence;
}

describe('clozeSentence', () => {
  it('vervangt alleen het hele woord, niet een deel ervan', () => {
    expect(clozeSentence('Hablamos español.', 'habla')).toBe('Hablamos español.');
    expect(clozeSentence('No hablo.', 'hablo')).toBe('No ____.');
  });

  it('vervangt hoofdletterongevoelig en alleen de eerste overeenkomst', () => {
    expect(clozeSentence('Hablo y hablo.', 'HABLO')).toBe('____ y hablo.');
  });

  it('laat de zin ongewijzigd zonder match of met een leeg antwoord', () => {
    expect(clozeSentence('Hablo español.', 'comer')).toBe('Hablo español.');
    expect(clozeSentence('Hablo español.', '')).toBe('Hablo español.');
  });

  it('behandelt regex-metacharacters in het antwoord letterlijk', () => {
    expect(clozeSentence('Een a.b volgt.', 'a.b')).toBe('Een ____ volgt.');
    expect(clozeSentence('Een c+ volgt.', 'c+')).toBe('Een ____ volgt.');
  });

  it('blijft gelijk aan de regex-implementatie voor accenten, interpunctie en Unicode', () => {
    const cases: [string, string][] = [
      ['Hablo español todos los días.', 'hablo'],
      ['¿Habla usted?', 'habla'],
      ['El niño habla solo.', 'habla'],
      ['habló ayer', 'hablo'],
      ['Comí pan.', 'comí'],
      ['Jugué al fútbol.', 'jugué'],
      ['İstanbul', 'İSTANBUL'],
      ['', 'hablo'],
      ['Hablo.', ''],
    ];
    for (const [sentence, answer] of cases) {
      expect(clozeSentence(sentence, answer), `${sentence} / ${answer}`).toBe(
        legacyCloze(sentence, answer)
      );
    }
  });
});
