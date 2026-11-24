import { describe, expect, it } from 'vitest';
import { isListeningMode, normalizePracticeMode, PRACTICE_MODES, type PracticeMode } from './types';

describe('practiceMode', () => {
  it('herkent alle vier modi en alleen luistermodi als luisterend', () => {
    expect(PRACTICE_MODES).toEqual(['reveal', 'type', 'listen', 'dictate']);
    expect(isListeningMode('listen')).toBe(true);
    expect(isListeningMode('dictate')).toBe(true);
    expect(isListeningMode('type')).toBe(false);
    expect(isListeningMode('reveal')).toBe(false);
  });

  it('migreert de oude boolean en aanvaardt geldige modi', () => {
    expect(normalizePracticeMode(true)).toBe('type');
    expect(normalizePracticeMode(false)).toBe('reveal');
    for (const mode of PRACTICE_MODES) {
      expect(normalizePracticeMode(mode)).toBe(mode);
    }
  });

  it('valt terug bij corrupte waarden, met een optionele eigen fallback', () => {
    for (const invalid of [undefined, null, 0, 1, '', 'LISTEN', 'nonsense', {}, []]) {
      expect(normalizePracticeMode(invalid)).toBe('type');
      expect(normalizePracticeMode(invalid, 'reveal' as PracticeMode)).toBe('reveal');
    }
  });
});
