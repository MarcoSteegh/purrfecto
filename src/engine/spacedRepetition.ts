import { Card, Grade } from '../types';

/** SM-2 — directe port van core/src/engine/spaced_repetition.rs */
export function updateSr(card: Card, grade: Grade, now = Date.now()): Card {
  // SM-2 gebruikt een 0-5 quality-schaal; onze grades zijn 0-3.
  // Again=0→q=0, Hard=1→q=3, Good=2→q=4, Easy=3→q=5.
  const q = [0, 3, 4, 5][grade as number] ?? 4;
  const c: Card = { ...card };

  switch (grade) {
    case Grade.Again:
      c.repetitions = 0;
      c.intervalDays = 0;
      c.nextReview = now;
      c.streakCorrect = 0;
      break;
    case Grade.Hard:
      c.intervalDays =
        c.repetitions === 0 ? 1 : c.repetitions === 1 ? 3 : Math.ceil(c.intervalDays * 1.2);
      c.repetitions += 1;
      c.streakCorrect = 0;
      break;
    case Grade.Good:
      c.intervalDays =
        c.repetitions === 0
          ? 1
          : c.repetitions === 1
            ? 3
            : Math.ceil(c.intervalDays * c.easeFactor);
      c.repetitions += 1;
      c.streakCorrect += 1;
      break;
    case Grade.Easy:
      c.intervalDays =
        c.repetitions === 0
          ? 3
          : c.repetitions === 1
            ? 7
            : Math.ceil(c.intervalDays * c.easeFactor * 1.3);
      c.repetitions += 1;
      c.streakCorrect += 1;
      break;
  }

  // SM-2 ease factor update
  c.easeFactor = Math.max(1.3, c.easeFactor + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  c.nextReview = now + c.intervalDays * 24 * 3600 * 1000;
  c.lastReviewed = now;

  // Canonieke definitie van "juist": alles behalve Again. Hard is SM-2 q=3 en
  // dus een slagingsgrade (q ≥ 3); het telt mee bij totalCorrect, net als Good
  // en Easy. De vloeiende per-kaartstreak reset wél bij Hard (zie hierboven):
  // alleen Good/Easy zijn "vlot juist". Daardoor gebruiken kaarttotalen,
  // sessietellers, dagactiviteit en stats-export dezelfde definitie.
  if (grade !== Grade.Again) c.totalCorrect += 1;
  else c.totalIncorrect += 1;

  return c;
}

export function isDue(card: Card, now = Date.now()): boolean {
  return card.nextReview <= now;
}
