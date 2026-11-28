import { describe, it, expect } from 'vitest';
import {
  byLearningOrder,
  errorCategory,
  IRREGULARITY_TYPES,
  parseVerbs,
  TENSES,
  tenseLabel,
  tenseLevelAria,
} from './data';
import { readFileSync } from 'fs';
import { STANDARD_TENSE_IDS, STORAGE_VERSION, TENSE_LEVELS, TENSE_REGISTERS } from './types';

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

  it('herkent de expliciete orthografie-tags (B2-B4)', () => {
    expect(errorCategory('zc_verb', 1)).toBe('Zc-vervanging (c→zc)');
    expect(errorCategory('gir_verb', 1)).toBe('g→j vóór a/o');
    expect(errorCategory('uir_verb', 1)).toBe('-uir: -uy- in pretérito');
    expect(errorCategory('ducir_verb', 1)).toBe('-ducir: -j-stam in pretérito');
    expect(errorCategory('guar_verb', 1)).toBe('gu→gü vóór e');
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

describe('frequency_rank in de echte data', () => {
  it('is uniek en aaneengesloten van 1 tot het aantal werkwoorden', () => {
    const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf-8'));
    const ranks = verbs.map((v) => v.frequency_rank).sort((a, b) => a - b);

    expect(ranks).toEqual(Array.from({ length: verbs.length }, (_, i) => i + 1));
  });
});

describe('didactische labels voor tijden', () => {
  it('geeft alle 34 tijden een geldig ERK-niveau en register', () => {
    expect(TENSES).toHaveLength(34);
    expect(
      TENSES.every((t) => TENSE_LEVELS.includes(t.level) && TENSE_REGISTERS.includes(t.register))
    ).toBe(true);
  });

  it('markeert precies de literaire en archaïsche vormen', () => {
    expect(TENSES.filter((t) => t.register === 'literair').map((t) => t.id)).toEqual([
      16, 17, 18, 25, 30, 32, 33,
    ]);
    expect(TENSES.find((t) => t.id === 25)?.level).toBe('C2');
    expect(TENSES.find((t) => t.id === 7)?.register).toBe('algemeen');
  });

  it('houdt de standaardset klein, A1–B1 en vrij van PRO-tijden', () => {
    expect(STANDARD_TENSE_IDS).toHaveLength(9);
    expect(STANDARD_TENSE_IDS).toEqual([1, 2, 3, 4, 5, 6, 8, 9, 34]);
    for (const id of STANDARD_TENSE_IDS) {
      const tense = TENSES.find((t) => t.id === id);
      expect(tense).toBeDefined();
      expect(tense?.is_pro_only).toBe(false);
      expect(['A1', 'A2', 'B1']).toContain(tense?.level);
    }
    // De standaardset is een preset, geen nieuwe instelling: geen migratie nodig.
    expect(STORAGE_VERSION).toBe(4);
  });

  it('toont niveau en alleen een niet-algemeen register in de badge', () => {
    expect(tenseLabel(TENSES.find((t) => t.id === 1)!)).toBe('A1');
    expect(tenseLabel(TENSES.find((t) => t.id === 6)!)).toBe('B1');
    expect(tenseLabel(TENSES.find((t) => t.id === 25)!)).toBe('C2 · literair');
  });

  it('beschrijft niveau, introductie en beheersing in de toelichting', () => {
    expect(tenseLevelAria(TENSES.find((t) => t.id === 19)!)).toBe(
      'niveau A2, introductie A1, beheersing A2'
    );
    expect(tenseLevelAria(TENSES.find((t) => t.id === 25)!)).toBe(
      'niveau C2, introductie C2, beheersing C2, literair'
    );
  });

  it('noemt bij alle tijden de introductie en beheersing', () => {
    for (const tense of TENSES) {
      const description = tenseLevelAria(tense);
      expect(description).toContain(`introductie ${tense.stage}`);
      expect(description).toContain(`beheersing ${tense.mastery}`);
      expect(description.startsWith(`niveau ${tense.level},`)).toBe(true);
    }
  });

  it('valt voor legacy-tijden terug op level in de toelichting', () => {
    const legacy = { ...TENSES[0], stage: undefined, mastery: undefined, level: 'B1' as const };
    expect(tenseLevelAria(legacy)).toBe('niveau B1');
  });

  it('geeft alle tijden een introductiefase en beheersingsniveau', () => {
    const levels: readonly string[] = TENSE_LEVELS;
    expect(TENSES.every((t) => levels.includes(t.stage ?? ''))).toBe(true);
    expect(TENSES.every((t) => levels.includes(t.mastery ?? ''))).toBe(true);
    for (const tense of TENSES) {
      expect(TENSE_LEVELS.indexOf(tense.stage!)).toBeLessThanOrEqual(
        TENSE_LEVELS.indexOf(tense.mastery!)
      );
    }
  });

  it('sorteert op leervolgorde zonder de catalogusvolgorde te wijzigen', () => {
    const indicativo = TENSES.filter((t) => t.mood === 'indicativo').sort(byLearningOrder);
    expect(indicativo.slice(0, 3).map((t) => t.id)).toEqual([1, 19, 34]);
    expect(indicativo.findIndex((t) => t.id === 4)).toBeLessThan(
      indicativo.findIndex((t) => t.id === 11)
    );
    // De bronarray blijft de stabiele catalogusvolgorde (id 34 staat laatst).
    expect(TENSES[TENSES.length - 1]?.id).toBe(34);
  });

  it('valt voor legacy-tijden terug op level', () => {
    const legacy = {
      ...TENSES[0],
      id: 99,
      stage: undefined,
      mastery: undefined,
      level: 'B1' as const,
    };
    const modern = { ...TENSES[0], stage: 'A1' as const, mastery: 'A1' as const };
    expect(byLearningOrder(legacy, modern)).toBeGreaterThan(0);
    expect(byLearningOrder(modern, legacy)).toBeLessThan(0);
  });
});
