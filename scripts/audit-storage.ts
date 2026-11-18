/**
 * Opslag-audit: worst-case footprint en acceptatiecriteria voor de opslag.
 * Draai met: npm run audit:storage
 */
import { readFileSync } from 'fs';
import { parseVerbs, TENSES } from '../src/data';
import {
  estimateWorstCaseBytes,
  GRADE_WRITE_BUDGET_MS,
  IDB_BUDGET_BYTES,
  jsonBytes,
  LOCAL_CACHE_LIMIT_BYTES,
  LOCAL_STORAGE_TYPICAL_LIMIT_BYTES,
  representativeSrEntry,
  STORAGE_AUDIT_BUDGET_BYTES,
  toSrEntry,
  worstCaseCardCount,
} from '../src/storageFootprint';
import { Person } from '../src/types';

const errors: string[] = [];
const checks: string[] = [];

function check(condition: boolean, message: string): void {
  if (condition) checks.push(message);
  else errors.push(message);
}

const verbs = parseVerbs(readFileSync('public/content/verbs_new.csv', 'utf-8'));
const cardCount = worstCaseCardCount(verbs.length, TENSES.length);
const worstCaseBytes = estimateWorstCaseBytes(verbs.length, TENSES.length);
const settingsBytes = jsonBytes({
  enabledTenseIds: TENSES.map((t) => t.id),
  storageVersion: 2,
});

const mb = (bytes: number): string => (bytes / 1048576).toFixed(2);

console.log(`Werkwoorden: ${verbs.length}`);
console.log(`Tijden: ${TENSES.length}`);
console.log(`Worst-case kaarten (6 personen): ${cardCount.toLocaleString('nl-NL')}`);
console.log(`Worst-case SR-state: ${mb(worstCaseBytes)} MB`);
console.log(`Typische localStorage-limiet: ${mb(LOCAL_STORAGE_TYPICAL_LIMIT_BYTES)} MB`);
console.log(`Cachelimiet: ${mb(LOCAL_CACHE_LIMIT_BYTES)} MB`);
console.log(`Graad-write-budget: ${GRADE_WRITE_BUDGET_MS} ms\n`);

const sample = toSrEntry({
  key: representativeSrEntry().key,
  verb: {
    id: 637,
    infinitive: 'hablar',
    translation_nl: 'spreken',
    group: 1,
    irregularity_type: null,
    frequency_rank: 637,
    is_pro: false,
  },
  tense: TENSES[0],
  person: Person.Yo,
  form: 'hablo',
  explanation: 'test',
  ...representativeSrEntry(),
});

check(
  !('verb' in sample) && !('tense' in sample) && !('form' in sample),
  'SR-state bevat geen verb/tense/vorm (alleen herleidbare state)'
);
check(
  worstCaseBytes > LOCAL_STORAGE_TYPICAL_LIMIT_BYTES,
  `Worst-case past niet in localStorage → IndexedDB is primair (${mb(worstCaseBytes)} MB)`
);
check(
  worstCaseBytes <= IDB_BUDGET_BYTES,
  `Worst-case past binnen IndexedDB-budget van ${mb(IDB_BUDGET_BYTES)} MB`
);
check(
  settingsBytes + LOCAL_CACHE_LIMIT_BYTES <= STORAGE_AUDIT_BUDGET_BYTES,
  `localStorage-footprint (settings + cache) blijft onder ${mb(STORAGE_AUDIT_BUDGET_BYTES)} MB`
);
check(
  GRADE_WRITE_BUDGET_MS > 0 && GRADE_WRITE_BUDGET_MS <= 50,
  `Acceptatiecriterium grade-write (${GRADE_WRITE_BUDGET_MS} ms) is gedefinieerd`
);

for (const ok of checks) console.log(`✓ ${ok}`);
for (const err of errors) console.error(`✗ ${err}`);
console.log(`\n${checks.length} checks geslaagd, ${errors.length} fouten.`);
if (errors.length > 0) process.exitCode = 1;
