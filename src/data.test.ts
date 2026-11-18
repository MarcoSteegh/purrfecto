import { describe, it, expect } from 'vitest';
import { errorCategory, IRREGULARITY_TYPES, parseVerbs } from './data';
import { readFileSync } from 'fs';

describe('errorCategory', () => {
  it('categoriseert de bekende irregularity-types correct', () => {
    expect(errorCategory('fully_irregular', 1)).toBe('Volledig onregelmatig');
    expect(errorCategory('go_verb', 1)).toBe('Go-verb (-go)');
    expect(errorCategory('regular', 1)).toBe('Regelmatig');
    expect(errorCategory('stem_change_e_ie', 1)).toBe('Stamverandering');
    expect(errorCategory('stem_change_o_u', 2)).toBe('Stamverandering');
  });

  it('herkent go_verb_zc en stem_change_e_i_gu (regressie)', () => {
    // conocer → conozco en seguir → sigo vielen vroeger onder "Regelmatig".
    expect(errorCategory('go_verb_zc', 1)).toBe('Go-verb (-go)');
    expect(errorCategory('stem_change_e_i_gu', 1)).toBe('Gu→g-stamverandering');
    expect(errorCategory('stem_change_e_ie_zc', 1)).toBe('Zc-stamverandering');
  });

  it('gebruikt de juiste terminologie (c→zc, niet z→c)', () => {
    expect(errorCategory('stem_change_e_ie_zc', 1)).not.toContain('z→c');
  });

  it('valt terug op een samengestelde tijd of regelmatig bij onbekende types', () => {
    expect(errorCategory('regular', 9)).toBe('Samengestelde tijd');
    expect(errorCategory(null, 1)).toBe('Regelmatig');
    expect(errorCategory('onbekend', 1)).toBe('Regelmatig');
  });
});

describe('IRREGULARITY_TYPES', () => {
  it('dekt alle irregularity-types in de echte data', () => {
    const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf-8'));
    const unknown = verbs.filter((v) => !IRREGULARITY_TYPES.has(v.irregularity_type ?? ''));
    expect(unknown).toEqual([]);
  });
});
