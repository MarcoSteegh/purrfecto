/**
 * Dekkingsrapport: hoeveel verb×tijd×persoon-kaarten hebben een bruikbare zin?
 *
 * Gebruikt dezelfde selectielogica als `pickSentence()` in `src/cards.ts`
 * (exacte tijd, anders tijdloos; persoonsspecifiek; cloze alleen bij een
 * daadwerkelijk gat), maar dan over alle 34 tijden en over curated + generated.
 * Draai met: npm run audit:coverage. De script faalt als de zinsdekking onder
 * 45% zakt (totaal, per PRO-status of per tijd); zie `coverageThreshold.ts`.
 */
import { existsSync, readFileSync } from 'node:fs';
import { clozeSentence } from '../src/cloze';
import { parseSentences, parseVerbs, TENSES, type ExampleSentence } from '../src/data';
import { ConjugationEngine, tenseKey } from '../src/engine/conjugation';
import { personsForTense } from '../src/sentenceFrames';
import { coverageFailures, MIN_SENTENCE_COVERAGE_PERCENT } from './coverageThreshold';

const CURATED_PATH = 'public/content/example_sentences.csv';
const GENERATED_PATH = 'public/content/example_sentences.generated.csv';

function load(path: string): Map<number, ExampleSentence[]> {
  if (!existsSync(path)) return new Map();
  return parseSentences(readFileSync(path, 'utf-8'));
}

function merge(...sources: Map<number, ExampleSentence[]>[]): Map<number, ExampleSentence[]> {
  const merged = new Map<number, ExampleSentence[]>();
  for (const source of sources) {
    for (const [verbId, list] of source) {
      merged.set(verbId, [...(merged.get(verbId) ?? []), ...list]);
    }
  }
  return merged;
}

/** Spiegel van `pickSentence()`: exacte tijd heeft prioriteit boven tijdloze zinnen. */
function poolFor(verbsSentences: ExampleSentence[], tenseId: number): ExampleSentence[] {
  const exact = verbsSentences.filter((s) => s.tense_id === tenseId);
  return exact.length ? exact : verbsSentences.filter((s) => s.tense_id === undefined);
}

interface Counts {
  total: number;
  sentence: number;
  cloze: number;
}

function newCounts(): Counts {
  return { total: 0, sentence: 0, cloze: 0 };
}

function pct(part: number, whole: number): string {
  return whole ? `${((part / whole) * 100).toFixed(1)}%` : '—';
}

const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf-8'));
const sentences = merge(load(CURATED_PATH), load(GENERATED_PATH));
const engine = new ConjugationEngine();

const overall = newCounts();
const byTense = new Map<number, Counts>();
const byPro = { free: newCounts(), pro: newCounts() };

for (const verb of verbs) {
  for (const tense of TENSES) {
    const key = tenseKey(tense.mood, tense.name_es);
    const counts = byTense.get(tense.id) ?? newCounts();
    const group = tense.is_pro_only ? byPro.pro : byPro.free;

    for (const person of personsForTense(tense)) {
      const form = engine.conjugate(verb, key, person)?.form;
      if (!form) continue;

      let hasSentence = false;
      let hasCloze = false;
      for (const s of poolFor(sentences.get(verb.id) ?? [], tense.id)) {
        if (s.person_id !== undefined && s.person_id !== person) continue;
        if (s.is_cloze) {
          if (clozeSentence(s.sentence_es, form) !== s.sentence_es) hasCloze = true;
        } else {
          hasSentence = true;
        }
      }

      for (const target of [overall, counts, group]) {
        target.total += 1;
        if (hasSentence || hasCloze) target.sentence += 1;
        if (hasCloze) target.cloze += 1;
      }
    }
    byTense.set(tense.id, counts);
  }
}

console.log(`Dekking over ${verbs.length} werkwoorden × ${TENSES.length} tijden`);
console.log(
  `Totaal: ${overall.total} kaarten — zin ${overall.sentence} (${pct(overall.sentence, overall.total)}), cloze ${overall.cloze} (${pct(overall.cloze, overall.total)})`
);
for (const [label, counts] of [
  ['Standaard (niet-PRO)', byPro.free],
  ['PRO', byPro.pro],
] as const) {
  console.log(
    `  ${label}: ${counts.sentence}/${counts.total} zin (${pct(counts.sentence, counts.total)}), cloze ${pct(counts.cloze, counts.total)}`
  );
}
console.log('\nPer tijd:');
for (const tense of TENSES) {
  const c = byTense.get(tense.id)!;
  console.log(
    `  ${String(tense.id).padStart(2)} ${tense.name_es.padEnd(38)} ${String(c.sentence).padStart(5)}/${String(c.total).padEnd(5)} zin ${pct(c.sentence, c.total).padStart(6)}  cloze ${pct(c.cloze, c.total).padStart(6)}`
  );
}

const failures = coverageFailures([
  { label: 'Totaal', counts: overall },
  { label: 'Standaard (niet-PRO)', counts: byPro.free },
  { label: 'PRO', counts: byPro.pro },
  ...TENSES.map((tense) => ({
    label: `Tijd ${tense.id} (${tense.name_es})`,
    counts: byTense.get(tense.id)!,
  })),
]);
if (failures.length) {
  for (const failure of failures) console.error(`✗ ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    `\n✓ Zinsdekking voldoet aan de drempel van ${MIN_SENTENCE_COVERAGE_PERCENT.toFixed(1).replace('.', ',')}% (totaal, per PRO-status en per tijd).`
  );
}
