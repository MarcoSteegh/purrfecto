/** Diagnostische plaatsingstest over de negen A1–B1-kerntijden. */

import { TENSES } from './data';
import { APP_NAME, Person, TenseLevel } from './types';

export type PlacementLevel = Extract<TenseLevel, 'A1' | 'A2' | 'B1'>;

export interface PlacementQuestion {
  tenseId: number;
  level: PlacementLevel;
  person: Person;
  infinitive: string;
  /** De volgorde van `options` is vast, zodat de test reproduceerbaar blijft. */
  options: readonly string[];
  correct: string;
  /** Optionele didactische toelichting bij een fantoomantwoord. */
  note?: string;
}

export interface PlacementLevelScore {
  level: PlacementLevel;
  correct: number;
  total: number;
  passed: boolean;
}

export interface PlacementResult {
  level: PlacementLevel;
  correct: number;
  total: number;
  accuracy: number;
  levelScores: PlacementLevelScore[];
  /** Tijden met een fout of een leeg antwoord, in vragenvolgorde. */
  weakTenseIds: number[];
  advice: string;
}

/** Alleen in-memory: de test schrijft niets naar settings of storage. */
export interface PlacementSession {
  index: number;
  answers: (string | null)[];
  showFeedback: boolean;
  result: PlacementResult | null;
}

export function newPlacementSession(): PlacementSession {
  return {
    index: 0,
    answers: PLACEMENT_QUESTIONS.map(() => null),
    showFeedback: false,
    result: null,
  };
}

/** Per niveau moet ongeveer 70% goed zijn voordat we het hoger inschatten. */
const PASS_RATIO = 0.7;
const LEVELS: readonly PlacementLevel[] = ['A1', 'A2', 'B1'];

const ADVICE: Record<PlacementLevel, string> = {
  A1: 'Begin bij A1: oefen eerst het presente en de imperatief. Die vormen dragen de rest van de leerlijn.',
  A2: 'Je zit waarschijnlijk op A2: de verleden tijden, het futuro en het pretérito perfecto gaan grotendeels goed.',
  B1: 'Je zit waarschijnlijk op B1: ook het condicional en het subjuntivo presente klikken al.',
};

/**
 * Eén vraag per standaardtijd. De juiste antwoorden zijn met de
 * ConjugationEngine gecontroleerd in `src/placement.test.ts`.
 */
export const PLACEMENT_QUESTIONS: readonly PlacementQuestion[] = [
  {
    tenseId: 1,
    level: 'A1',
    person: Person.Yo,
    infinitive: 'hablar',
    options: ['hablé', 'hablaba', 'hablo', 'hablaré'],
    correct: 'hablo',
  },
  {
    tenseId: 8,
    level: 'A1',
    person: Person.Tu,
    infinitive: 'comer',
    options: ['come', 'comes', 'coma', 'comí'],
    correct: 'come',
    note: '`comes` is de tegenwoordige tijd; in de gebiedende wijs is het `come`.',
  },
  {
    tenseId: 2,
    level: 'A2',
    person: Person.Yo,
    infinitive: 'hablar',
    options: ['hablo', 'hablaba', 'hablaré', 'hablé'],
    correct: 'hablé',
  },
  {
    tenseId: 3,
    level: 'A2',
    person: Person.El,
    infinitive: 'comer',
    options: ['comió', 'comía', 'comerá', 'coma'],
    correct: 'comía',
    note: '`comió` is het pretérito indefinido; het imperfecto is `comía`.',
  },
  {
    tenseId: 4,
    level: 'A2',
    person: Person.Yo,
    infinitive: 'vivir',
    options: ['viví', 'vivo', 'viviré', 'vivía'],
    correct: 'viviré',
  },
  {
    tenseId: 9,
    level: 'A2',
    person: Person.Yo,
    infinitive: 'hablar',
    options: ['he hablado', 'había hablado', 'hablé', 'hablaré'],
    correct: 'he hablado',
  },
  {
    tenseId: 34,
    level: 'A2',
    person: Person.Yo,
    infinitive: 'comer',
    options: ['comeré', 'comí', 'comía', 'voy a comer'],
    correct: 'voy a comer',
    note: '`comeré` is het futuro simple; `voy a comer` is het futuro próximo.',
  },
  {
    tenseId: 5,
    level: 'B1',
    person: Person.Yo,
    infinitive: 'vivir',
    options: ['viviré', 'viviría', 'vivía', 'vivo'],
    correct: 'viviría',
  },
  {
    tenseId: 6,
    level: 'B1',
    person: Person.Yo,
    infinitive: 'hablar',
    options: ['habla', 'hablé', 'hable', 'hablaré'],
    correct: 'hable',
    note: '`habla` staat in de indicatief; hier vraagt het subjuntivo om `hable`.',
  },
];

/**
 * Bereken het advies. Een hoger niveau telt alleen mee als de lagere niveaus
 * ook zijn gehaald, anders zou iemand met een zwakke basis toch B1 krijgen.
 */
export function scorePlacement(answers: readonly (string | null)[]): PlacementResult {
  const evaluated = PLACEMENT_QUESTIONS.map((question, index) => ({
    question,
    isCorrect: answers[index] === question.correct,
  }));
  const correct = evaluated.filter((item) => item.isCorrect).length;
  const total = PLACEMENT_QUESTIONS.length;

  const levelScores = LEVELS.map((level) => {
    const items = evaluated.filter((item) => item.question.level === level);
    const levelCorrect = items.filter((item) => item.isCorrect).length;
    const threshold = Math.ceil(items.length * PASS_RATIO);
    return {
      level,
      correct: levelCorrect,
      total: items.length,
      passed: items.length > 0 && levelCorrect >= threshold,
    };
  });
  const byLevel = new Map(levelScores.map((score) => [score.level, score]));
  let level: PlacementLevel = 'A1';
  if (byLevel.get('A1')?.passed && byLevel.get('A2')?.passed) level = 'A2';
  if (level === 'A2' && byLevel.get('B1')?.passed) level = 'B1';

  return {
    level,
    correct,
    total,
    accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
    levelScores,
    weakTenseIds: evaluated.filter((item) => !item.isCorrect).map((item) => item.question.tenseId),
    advice: ADVICE[level],
  };
}

/** Tekst voor de knop "Kopieer advies": advies, scores en zwakke tijden. */
export function placementAdviceText(result: PlacementResult): string {
  const lines = [
    `${APP_NAME} plaatsingsadvies: ${result.level}`,
    result.advice,
    `${result.correct} van ${result.total} goed (${result.accuracy}%).`,
    ...result.levelScores.map(
      (score) =>
        `${score.level}: ${score.correct}/${score.total} goed — ${score.passed ? 'gehaald' : 'nog niet gehaald'}`
    ),
  ];
  if (result.weakTenseIds.length) {
    const names = result.weakTenseIds.map((id) => {
      const tense = TENSES.find((t) => t.id === id);
      return tense ? `${tense.name_es} (${tense.level})` : `tijd ${id}`;
    });
    lines.push(`Extra oefenen: ${names.join(', ')}.`);
  } else {
    lines.push('Geen specifieke zwakke tijd in deze korte test.');
  }
  return lines.join('\n');
}
