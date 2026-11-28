import { describe, it, expect } from 'vitest';
import {
  coverageFailures,
  coveragePercent,
  MIN_SENTENCE_COVERAGE_PERCENT,
  type CoverageCounts,
} from './coverageThreshold';

const current: CoverageCounts = { total: 4002, sentence: 1800, cloze: 1800 };

describe('dekkingsdrempel', () => {
  it('accepteert de gerapporteerde 45,0% van de huidige tijden', () => {
    expect(coveragePercent(current)).toBeCloseTo(44.9775, 3);
    expect(coverageFailures([{ label: 'Presente', counts: current }])).toEqual([]);
  });

  it('meldt per label welke groep onder de drempel zit', () => {
    expect(
      coverageFailures([
        { label: 'Totaal', counts: { total: 1000, sentence: 500, cloze: 500 } },
        { label: 'Tijd 9', counts: { total: 100, sentence: 40, cloze: 40 } },
      ])
    ).toEqual(['Tijd 9: zinsdekking 40,0% ligt onder de drempel van 45,0%.']);
  });

  it('faalt bij een lege selectie en gebruikt een drempel van 45%', () => {
    expect(MIN_SENTENCE_COVERAGE_PERCENT).toBe(45);
    expect(
      coverageFailures([{ label: 'Totaal', counts: { total: 0, sentence: 0, cloze: 0 } }])
    ).toEqual(['Totaal: geen kaarten gevonden (dekking 0%).']);
  });
});
