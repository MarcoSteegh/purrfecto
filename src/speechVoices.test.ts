import { describe, expect, it } from 'vitest';
import {
  normalizeVoiceChoice,
  resolveVoice,
  spanishVoices,
  voiceKey,
  type VoiceOption,
} from './speechVoices';

const voices: VoiceOption[] = [
  { name: 'Microsoft Elvira', lang: 'es-ES' },
  { name: 'Google español', lang: 'es-ES' },
  { name: 'Microsoft Helvia', lang: 'es-ES' },
  { name: 'Spanish (Latin America)', lang: 'es-MX' },
  { name: 'English US', lang: 'en-US' },
];

describe('speechVoices', () => {
  it('filtert niet-Spaanse stemmen, dedupliceert en zet es-ES eerst', () => {
    expect(spanishVoices([...voices, voices[0]])).toEqual([
      { name: 'Google español', lang: 'es-ES' },
      { name: 'Microsoft Elvira', lang: 'es-ES' },
      { name: 'Microsoft Helvia', lang: 'es-ES' },
      { name: 'Spanish (Latin America)', lang: 'es-MX' },
    ]);
    expect(voiceKey(voices[0])).toBe('Microsoft Elvira::es-ES');
  });

  it('kiest bij auto de eerste stem uit de getoonde lijst (es-ES en natuurlijk eerst)', () => {
    expect(spanishVoices(voices)[0]).toEqual({ name: 'Google español', lang: 'es-ES' });
    expect(resolveVoice(voices, { kind: 'auto' })).toEqual(voices[1]);
    expect(resolveVoice([voices[3]], { kind: 'auto' })).toEqual(voices[3]);
    expect(resolveVoice([], { kind: 'auto' })).toBeNull();

    // Brave/Edge leveren soms eerst een oude systeemstem en pas later een
    // natuurlijke stem; automatisch moet dan de natuurlijke kiezen.
    const mixed: VoiceOption[] = [
      { name: 'Microsoft Helena', lang: 'es-ES' },
      { name: 'Microsoft Elvira Online (Natural)', lang: 'es-ES' },
    ];
    expect(spanishVoices(mixed)[0]).toEqual(mixed[1]);
    expect(resolveVoice(mixed, { kind: 'auto' })).toEqual(mixed[1]);
  });

  it('geeft bij auto zonder enige Spaanse stem null door aan espeak-ng (regressie)', () => {
    // Vroeger viel auto terug op voices[0], waardoor een Engelse Windows-stem
    // Spaanse vormen uitsprak ("yo hablo" met Engelse fonetiek).
    expect(resolveVoice([voices[4]], { kind: 'auto' })).toBeNull();
    expect(
      resolveVoice(
        [
          { name: 'Microsoft David', lang: 'en-US' },
          { name: 'Microsoft Colette', lang: 'nl-NL' },
        ],
        { kind: 'auto' }
      )
    ).toBeNull();
    // Een es-MX-stem is wél Spaans en blijft bruikbaar.
    expect(resolveVoice([voices[4], voices[3]], { kind: 'auto' })).toEqual(voices[3]);
  });

  it('kiest exact de opgeslagen naam + taal en valt terug als die verdwijnt', () => {
    const constChoice = { kind: 'named' as const, name: 'Microsoft Helvia', lang: 'es-ES' };
    expect(resolveVoice(voices, constChoice)).toEqual(voices[2]);
    expect(resolveVoice([voices[0]], constChoice)).toBeNull();
    expect(resolveVoice(voices, { kind: 'fallback' })).toBeNull();
  });

  it('normaliseert opgeslagen keuzes zonder stemindex of ongeldige data', () => {
    expect(normalizeVoiceChoice({ kind: 'auto' })).toEqual({ kind: 'auto' });
    expect(normalizeVoiceChoice({ kind: 'fallback' })).toEqual({ kind: 'fallback' });
    expect(
      normalizeVoiceChoice({ kind: 'named', name: '  Microsoft Helvia ', lang: ' es-ES ' })
    ).toEqual({ kind: 'named', name: 'Microsoft Helvia', lang: 'es-ES' });

    for (const invalid of [
      undefined,
      null,
      'Microsoft Helvia',
      { kind: 'named', name: 'Helvia' },
      { kind: 'named', name: '', lang: 'es-ES' },
      { kind: 'named', name: 'Helvia', lang: 'en-US' },
      { kind: 'named', name: 'x'.repeat(201), lang: 'es-ES' },
      { kind: 'other' },
    ]) {
      expect(normalizeVoiceChoice(invalid)).toEqual({ kind: 'auto' });
    }
  });
});
