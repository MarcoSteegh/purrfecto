/**
 * Drempel voor `npm run audit:coverage`: de zinsdekking mag niet onder 45% zakken.
 *
 * De vergelijking gebruikt de afgeronde waarde uit het rapport (één decimaal),
 * zodat een rapport van 45,0% niet faalt door een ruwe waarde van 44,98%.
 */
export const MIN_SENTENCE_COVERAGE_PERCENT = 45;

export interface CoverageCounts {
  total: number;
  sentence: number;
  cloze: number;
}

export interface NamedCoverage {
  label: string;
  counts: CoverageCounts;
}

/** Zinsdekking in procenten, of 0 als er geen kaarten zijn. */
export function coveragePercent(counts: CoverageCounts): number {
  return counts.total ? (counts.sentence / counts.total) * 100 : 0;
}

function dutchPercent(value: number): string {
  return `${value.toFixed(1).replace('.', ',')}%`;
}

/** Geeft voor elke groep onder de drempel een foutmelding terug. */
export function coverageFailures(entries: readonly NamedCoverage[]): string[] {
  const failures: string[] = [];
  for (const { label, counts } of entries) {
    if (!counts.total) {
      failures.push(`${label}: geen kaarten gevonden (dekking 0%).`);
      continue;
    }
    const percent = Number(coveragePercent(counts).toFixed(1));
    if (percent < MIN_SENTENCE_COVERAGE_PERCENT) {
      failures.push(
        `${label}: zinsdekking ${dutchPercent(percent)} ligt onder de drempel van ${dutchPercent(
          MIN_SENTENCE_COVERAGE_PERCENT
        )}.`
      );
    }
  }
  return failures;
}
