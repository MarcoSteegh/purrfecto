import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { parseVerbs, TENSES } from './data';
import { ConjugationEngine, tenseKey } from './engine/conjugation';
import { STANDARD_TENSE_IDS } from './types';
import {
  PLACEMENT_QUESTIONS,
  newPlacementSession,
  placementAdviceText,
  scorePlacement,
} from './placement';

const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf-8'));
const engine = new ConjugationEngine();
const correctAnswers = PLACEMENT_QUESTIONS.map((question) => question.correct);
const sortIds = (ids: readonly number[]) => [...ids].sort((a, b) => a - b);

/** Antwoorden: goed waar de vraag voldoet aan `match`, anders een fout antwoord. */
function answersWhere(match: (index: number) => boolean): (string | null)[] {
  return PLACEMENT_QUESTIONS.map((question, index) =>
    match(index) ? question.correct : (question.options.find((o) => o !== question.correct) ?? null)
  );
}

describe('plaatsingstestvragen', () => {
  it('heeft precies één vraag per A1–B1-kerntijd', () => {
    expect(PLACEMENT_QUESTIONS).toHaveLength(STANDARD_TENSE_IDS.length);
    expect(sortIds(PLACEMENT_QUESTIONS.map((question) => question.tenseId))).toEqual(
      sortIds(STANDARD_TENSE_IDS)
    );
  });

  it('gebruikt het niveau van de bijbehorende tijd en unieke antwoordopties', () => {
    for (const question of PLACEMENT_QUESTIONS) {
      const tense = TENSES.find((t) => t.id === question.tenseId);
      expect(tense, `tijd ${question.tenseId}`).toBeDefined();
      expect(question.level, tense!.name_es).toBe(tense!.level);
      expect(new Set(question.options).size, tense!.name_es).toBe(question.options.length);
      expect(
        question.options.filter((option) => option === question.correct),
        tense!.name_es
      ).toHaveLength(1);
    }
  });

  it('gebruikt juiste vormen die de conjugatie-engine bevestigt', () => {
    for (const question of PLACEMENT_QUESTIONS) {
      const tense = TENSES.find((t) => t.id === question.tenseId)!;
      const verb = verbs.find((v) => v.infinitive === question.infinitive);
      expect(verb, question.infinitive).toBeDefined();
      const result = engine.conjugate(verb!, tenseKey(tense.mood, tense.name_es), question.person);
      expect(result?.form, `${question.infinitive} / ${tense.name_es}`).toBe(question.correct);
    }
  });
});

describe('scorePlacement', () => {
  it('geeft B1 bij alles goed, zonder zwakke tijden', () => {
    const result = scorePlacement(correctAnswers);

    expect(result.level).toBe('B1');
    expect(result.correct).toBe(9);
    expect(result.total).toBe(9);
    expect(result.accuracy).toBe(100);
    expect(result.levelScores.map((score) => score.passed)).toEqual([true, true, true]);
    expect(result.weakTenseIds).toEqual([]);
  });

  it('geeft A1 bij uitsluitend foute antwoorden', () => {
    const result = scorePlacement(answersWhere(() => false));

    expect(result.level).toBe('A1');
    expect(result.correct).toBe(0);
    expect(result.accuracy).toBe(0);
    expect(result.levelScores.map((score) => score.passed)).toEqual([false, false, false]);
    expect(result.weakTenseIds).toEqual(PLACEMENT_QUESTIONS.map((question) => question.tenseId));
  });

  it('telt een leeg antwoord als fout', () => {
    const unanswered: (string | null)[] = PLACEMENT_QUESTIONS.map(() => null);
    unanswered[0] = correctAnswers[0];

    const result = scorePlacement(unanswered);

    expect(result.correct).toBe(1);
    expect(result.level).toBe('A1');
    expect(result.weakTenseIds).toHaveLength(8);
    expect(result.weakTenseIds).not.toContain(PLACEMENT_QUESTIONS[0].tenseId);
  });

  it('laat B1 niet meetellen als A2 nog niet is gehaald', () => {
    // A1 en B1 volledig goed, maar 3 van de 5 A2-vragen: A2 is dan niet
    // gehaald (drempel 4), dus het advies blijft A1 ondanks het sterke B1.
    const wrongIndices = new Set([5, 6]);
    const answers = answersWhere((index) => !wrongIndices.has(index));
    const result = scorePlacement(answers);

    expect(result.levelScores.find((score) => score.level === 'A1')!.passed).toBe(true);
    expect(result.levelScores.find((score) => score.level === 'A2')!.passed).toBe(false);
    expect(result.levelScores.find((score) => score.level === 'B1')!.passed).toBe(true);
    expect(result.level).toBe('A1');
  });

  it('begint met een lege, niet-gepersisteerde sessie', () => {
    const session = newPlacementSession();
    const other = newPlacementSession();

    expect(session).toEqual({
      index: 0,
      answers: Array(PLACEMENT_QUESTIONS.length).fill(null),
      showFeedback: false,
      result: null,
    });
    other.answers[0] = 'aangepast';
    expect(session.answers[0]).toBeNull();
  });
});

describe('placementAdviceText', () => {
  it('bevat advies, score en niveau-regels', () => {
    const text = placementAdviceText(scorePlacement(correctAnswers));

    expect(text).toContain('Purrfecto plaatsingsadvies: B1');
    expect(text).toContain('9 van 9 goed (100%).');
    expect(text).toContain('A1: 2/2 goed — gehaald');
    expect(text).toContain('B1: 2/2 goed — gehaald');
    expect(text).toContain('Geen specifieke zwakke tijd');
    expect(text.split('\n')).toHaveLength(7);
  });

  it('noemt de zwakke tijden bij naam als het advies wordt gekopieerd', () => {
    const text = placementAdviceText(scorePlacement(answersWhere(() => false)));

    expect(text).toContain('Purrfecto plaatsingsadvies: A1');
    expect(text).toContain('0 van 9 goed (0%).');
    expect(text).toContain('Extra oefenen: Presente (A1)');
    expect(text).toContain('Afirmativo (A1)');
  });
});
