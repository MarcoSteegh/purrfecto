/**
 * Consistentie-audit voor data, tijden en formele regels.
 * Draai met: npx tsx scripts/audit.ts  (of npm run audit)
 */
import { readFileSync } from 'fs';
import { parseCsv, parseSentences, parseVerbs, TENSES } from '../src/data';
import { ConjugationEngine, tenseKey } from '../src/engine/conjugation';
import {
  EXAMPLE_CONJUGATION_TABLES,
  IRREGULAR_PARTICIPLE_TABLE,
  STEM_CHANGE_RULES,
  TENSE_RULES,
} from '../src/formalRules';
import { ALL_PERSONS, Person } from '../src/types';

const errors: string[] = [];
const checks: string[] = [];

function check(condition: boolean, message: string): void {
  if (condition) checks.push(message);
  else errors.push(message);
}

const verbsText = readFileSync('public/content/verbs_new.csv', 'utf-8');
const sentencesText = readFileSync('public/content/example_sentences.csv', 'utf-8');
const verbs = parseVerbs(verbsText);
const sentences = parseSentences(sentencesText);
const engine = new ConjugationEngine();

// ── Tijden ──
const ids = TENSES.map((t) => t.id);
check(new Set(ids).size === ids.length, 'TENSES: ids zijn uniek');
check(
  ids.every((id, i) => id === i + 1),
  'TENSES: ids zijn opeenvolgend (1..N)'
);
check(
  new Set(TENSES.map((t) => `${t.mood}|${t.name_es}`)).size === TENSES.length,
  'TENSES: (mood, naam) combinaties zijn uniek'
);
check(
  TENSES.every((t) => TENSE_RULES[tenseKey(t.mood, t.name_es)] !== undefined),
  'TENSE_RULES: elke tijd heeft een formele regel'
);
check(
  Object.keys(TENSE_RULES).length === TENSES.length,
  `TENSE_RULES: aantal regels (${Object.keys(TENSE_RULES).length}) == aantal tijden (${TENSES.length})`
);
check(Object.keys(STEM_CHANGE_RULES).length === 8, 'STEM_CHANGE_RULES: 8 stamveranderingstypes');

// ── Engine: elke tijd/persoon combinatie levert een vorm op ──
const sample = verbs.find((v) => v.infinitive === 'hablar') ?? verbs[0];
let missing = 0;
for (const t of TENSES) {
  for (const p of ALL_PERSONS) {
    if (t.mood === 'imperativo' && p === Person.Yo) continue;
    if (t.mood === 'gerundio' && p !== Person.Yo) continue;
    if (t.name_es.includes('con pronombre') && p !== Person.Tu) continue;
    if (!engine.conjugate(sample, tenseKey(t.mood, t.name_es), p)) missing += 1;
  }
}
check(missing === 0, `Engine: alle tijd/persoon combinaties hebben een vorm (${missing} missend)`);

// ── Werkwoorden ──
const verbIds = verbs.map((v) => v.id);
const infinitives = verbs.map((v) => v.infinitive);
check(new Set(verbIds).size === verbIds.length, 'Verbs: ids zijn uniek');
check(new Set(infinitives).size === infinitives.length, 'Verbs: infinitieven zijn uniek');
check(
  verbs.every((v) => [1, 2, 3, 4].includes(v.group)),
  'Verbs: group is 1, 2, 3 of 4'
);
const allowedIrregularity = new Set([
  'regular',
  'fully_irregular',
  'go_verb',
  'go_verb_zc',
  'stem_change_e_ie',
  'stem_change_e_ie_zc',
  'stem_change_o_ue',
  'stem_change_e_i',
  'stem_change_e_i_gu',
  'stem_change_u_ue',
  'stem_change_o_u',
]);
const badIrregularity = verbs.filter((v) => !allowedIrregularity.has(v.irregularity_type ?? ''));
check(
  badIrregularity.length === 0,
  `Verbs: irregularity_type is een bekende categorie (${badIrregularity.length} onbekend)`
);
check(
  verbs.every((v) => v.frequency_rank > 0),
  'Verbs: frequency_rank is positief'
);

// ── Voorbeeldzinnen ──
const verbIdsSet = new Set(verbIds);
const tenseIdsSet = new Set(ids);
const csvSentences = parseCsv(sentencesText);
check(
  csvSentences[0]?.join(',') === 'verb_id,infinitive,sentence_es,sentence_nl,tense_id,is_cloze',
  'Sentences: header is correct'
);
check(
  csvSentences.slice(1).every((r) => r.length === 6),
  'Sentences: elke rij heeft 6 velden'
);
const orphanSentences = [...sentences.values()].flat().filter((s) => !verbIdsSet.has(s.verb_id));
check(
  orphanSentences.length === 0,
  `Sentences: alle verb_ids bestaan (${orphanSentences.length} wees)`
);
const badTenseIds = csvSentences.slice(1).filter((r) => r[4] && !tenseIdsSet.has(Number(r[4])));
check(
  badTenseIds.length === 0,
  `Sentences: alle tense_ids bestaan (${badTenseIds.length} ongeldig)`
);
check(
  csvSentences.slice(1).every((r) => r[5] === 'true' || r[5] === 'false'),
  'Sentences: is_cloze is true/false'
);

// ── Formele tabellen ──
check(
  EXAMPLE_CONJUGATION_TABLES.every((t) => t.groups.every((g) => g.forms.length === 6)),
  'Example tables: elke groep heeft 6 vormen'
);
check(
  IRREGULAR_PARTICIPLE_TABLE.every((p) => p.infinitive && p.participle),
  'Participles: alle regels hebben infinitief en participio'
);
check(
  new Set(IRREGULAR_PARTICIPLE_TABLE.map((p) => p.infinitive)).size ===
    IRREGULAR_PARTICIPLE_TABLE.length,
  'Participles: infinitieven zijn uniek'
);

// ── Rapport ──
for (const ok of checks) console.log(`✓ ${ok}`);
for (const err of errors) console.error(`✗ ${err}`);
console.log(`\n${checks.length} checks geslaagd, ${errors.length} fouten.`);
if (errors.length > 0) process.exitCode = 1;
